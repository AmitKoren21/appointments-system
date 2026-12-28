// Adds employees, customers and months of appointments to the demo business only, and deletes nothing (pnpm db:demo)
const pool = require('./db');
const { getBreaks } = require('./breaks');
const { today, addDays, getWeekday, toMinutes, toTime } = require('./dateTime');
const { getOpeningHours } = require('./openingHours');
const { getWorkingHours } = require('./workingHours');
const { DEMO_SLUG, DEMO_EMAIL, MAYA, RON, NOA, addOpeningHours, addEmployee } = require('./demoBusiness');

const DEMO_EMPLOYEES = [MAYA, RON, NOA];
const DAYS_BACK = 184; // half a year, so every month of the half-year reports is full
const DAYS_AHEAD = 28;
const SLOT_MINUTES = 15;
const MAX_GAP_SLOTS = 8; // up to two free hours between appointments, so there is room to book more
const CANCELLED_RATE = 0.1;

// Every first name with every last name = 80 customers. The first names fit both men and women.
const FIRST_NAMES = ['טל', 'נועם', 'שחר', 'עדי', 'ליאור', 'יובל', 'עומר', 'שי', 'רוני', 'גל'];
const LAST_NAMES = ['מזרחי', 'פרץ', 'פרידמן', 'אזולאי', 'שפירא', 'דהן', 'גולן', 'ברק'];
const FIRST_PHONE = 500000100; // made-up numbers: 0500000100, 0500000101, ...

// A whole number from 0 to max, including both
function randomInt(max) {
  return Math.floor(Math.random() * (max + 1));
}

// Finds the demo business by link name AND email, so a real business can't be taken for it by mistake.
// FOR UPDATE locks the row: a second run at the same moment waits, and then finds nothing left to add.
async function findDemoBusiness(client) {
  const result = await client.query(
    'SELECT id, name FROM businesses WHERE slug = $1 AND email = $2 FOR UPDATE',
    [DEMO_SLUG, DEMO_EMAIL]
  );
  if (result.rowCount === 0) throw new Error(`there is no demo business (link name "${DEMO_SLUG}")`);
  return result.rows[0];
}

// Adds the demo employees that are missing. An existing one stays exactly as it is.
// Returns how many were added.
async function addMissingEmployees(client, businessId) {
  const existing = await client.query('SELECT full_name FROM employees WHERE business_id = $1', [businessId]);
  const existingNames = existing.rows.map((row) => row.full_name);
  const missing = DEMO_EMPLOYEES.filter((employee) => !existingNames.includes(employee.fullName));
  for (const employee of missing) await addEmployee(client, businessId, employee);
  return missing.length;
}

// Adds the demo customers; a phone that already exists is skipped. Returns how many were added,
// and the ids of all of them in a random order.
async function addCustomers(client, businessId) {
  const names = LAST_NAMES.flatMap((last) => FIRST_NAMES.map((first) => `${first} ${last}`));
  const phones = names.map((name, i) => `0${FIRST_PHONE + i}`);
  const added = await client.query(
    `INSERT INTO customers (business_id, full_name, phone)
     SELECT $1, full_name, phone FROM unnest($2::text[], $3::text[]) AS demo(full_name, phone)
     ON CONFLICT (business_id, phone) DO NOTHING`,
    [businessId, names, phones]
  );
  const all = await client.query(
    'SELECT id FROM customers WHERE business_id = $1 AND phone = ANY($2) ORDER BY random()',
    [businessId, phones]
  );
  return { added: added.rowCount, ids: all.rows.map((row) => row.id) };
}

// The active demo employees, each with the services they give, their own working days and their breaks.
// Locks their calendars like createAppointment() does, so nobody can book while we fill them.
async function loadEmployees(client, businessId) {
  const result = await client.query(
    `SELECT e.id, json_agg(json_build_object('id', s.id, 'duration', s.duration_minutes)) AS services
     FROM employees e
     JOIN employee_services es ON es.employee_id = e.id
     JOIN services s ON s.id = es.service_id AND s.active
     WHERE e.business_id = $1 AND e.active AND e.full_name = ANY($2)
     GROUP BY e.id ORDER BY e.id`,
    [businessId, DEMO_EMPLOYEES.map((employee) => employee.fullName)]
  );
  for (const employee of result.rows) {
    await client.query('SELECT pg_advisory_xact_lock($1)', [employee.id]);
  }
  const workingHours = await getWorkingHours(client, businessId);
  const breaks = await getBreaks(client, businessId);
  return result.rows.map((employee) => ({
    ...employee,
    workingDays: workingHours.filter((day) => day.employee_id === employee.id),
    breaks: breaks.filter((b) => b.employee_id === employee.id),
  }));
}

// The days we must not fill, as a Set of "<employee id> <date>": days that already have an
// appointment (even a cancelled one), and days off
async function loadTakenDays(client, businessId) {
  const result = await client.query(
    `SELECT employee_id, to_char(start_time, 'YYYY-MM-DD') AS day FROM appointments WHERE business_id = $1
     UNION
     SELECT d.employee_id, to_char(d.day, 'YYYY-MM-DD') FROM days_off d
     JOIN employees e ON e.id = d.employee_id WHERE e.business_id = $1`,
    [businessId]
  );
  return new Set(result.rows.map((row) => `${row.employee_id} ${row.day}`));
}

// The hours the employee works on this date, in minutes since midnight: inside the opening hours and
// also inside their own hours, if they have any. Returns null if they don't work.
function getShift(openingDays, workingDays, date) {
  const weekday = getWeekday(date);
  const business = openingDays.find((day) => day.weekday === weekday);
  const own = workingDays.length === 0 ? business : workingDays.find((day) => day.weekday === weekday);
  if (!business || !own) return null;
  return {
    start: Math.max(toMinutes(business.open_time), toMinutes(own.open_time)),
    end: Math.min(toMinutes(business.close_time), toMinutes(own.close_time)),
  };
}

// The breaks of the employee on this date, in minutes since midnight
function getDayBreaks(breaks, date) {
  return breaks
    .filter((b) => b.day === date || b.weekday === getWeekday(date))
    .map((b) => ({ start: toMinutes(b.start_time), end: toMinutes(b.end_time) }));
}

// Fill a day algorithm
// Idea: walk along the working day from start to end. Each appointment starts after the previous one
//   ended, so two appointments can never overlap and no overlap check is needed.
// Steps: 1. start at the beginning of the shift
//        2. pick a random service of the employee; if it doesn't end inside the shift, stop
//        3. if it would overlap a break, move to the end of the break and go back to step 2
//        4. add the appointment, and move to its end plus a random gap, rounded up to a full slot
//        5. go back to step 2
// Complexity: O(k * b) where k = number of appointments in the day and b = number of breaks in it.
// Returns [{ employee_id, service_id, start_time, status }].
function fillDay(employee, date, shift) {
  const appointments = [];
  const breaks = getDayBreaks(employee.breaks, date);
  let start = shift.start;
  while (true) {
    const service = employee.services[randomInt(employee.services.length - 1)];
    const end = start + service.duration;
    if (end > shift.end) return appointments;
    const breakInTheWay = breaks.find((b) => start < b.end && end > b.start);
    if (breakInTheWay) {
      start = breakInTheWay.end;
      continue;
    }
    appointments.push({
      employee_id: employee.id,
      service_id: service.id,
      start_time: `${date} ${toTime(start)}`,
      status: Math.random() < CANCELLED_RATE ? 'cancelled' : 'scheduled',
    });
    start = (Math.ceil(end / SLOT_MINUTES) + randomInt(MAX_GAP_SLOTS)) * SLOT_MINUTES;
  }
}

// Plans the appointments of all the employees from DAYS_BACK days ago to DAYS_AHEAD days from now.
// Only empty days are filled, so a second run adds nothing, and a run next week adds only the new days.
// The customers take turns, so nobody is booked twice at the same time.
function planAppointments({ employees, openingDays, takenDays, customerIds }) {
  const appointments = [];
  for (let offset = -DAYS_BACK; offset <= DAYS_AHEAD; offset++) {
    const date = addDays(today(), offset);
    for (const employee of employees) {
      const shift = getShift(openingDays, employee.workingDays, date);
      if (!shift || takenDays.has(`${employee.id} ${date}`)) continue;
      appointments.push(...fillDay(employee, date, shift));
    }
  }
  return appointments.map((appointment, i) => ({
    ...appointment, customer_id: customerIds[i % customerIds.length],
  }));
}

// Saves all the appointments in one query, because hundreds of separate queries to Neon are slow.
// Not through createAppointment(): it refuses times in the past, and the demo needs a history.
async function insertAppointments(client, businessId, appointments) {
  await client.query(
    `INSERT INTO appointments (business_id, employee_id, customer_id, service_id, start_time, end_time, price, status)
     SELECT $1, a.employee_id, a.customer_id, s.id,
            a.start_time, a.start_time + make_interval(mins => s.duration_minutes), s.price, a.status
     FROM json_to_recordset($2::json)
       AS a(employee_id int, customer_id int, service_id int, start_time timestamp, status text)
     JOIN services s ON s.id = a.service_id`,
    [businessId, JSON.stringify(appointments)]
  );
}

// Adds everything that is missing. Runs inside the transaction of main().
async function addDemoData(client) {
  const business = await findDemoBusiness(client);
  if ((await getOpeningHours(client, business.id)).length === 0) await addOpeningHours(client, business.id);
  const employeesAdded = await addMissingEmployees(client, business.id);
  const customers = await addCustomers(client, business.id);

  const appointments = planAppointments({
    employees: await loadEmployees(client, business.id),
    openingDays: await getOpeningHours(client, business.id),
    takenDays: await loadTakenDays(client, business.id),
    customerIds: customers.ids,
  });
  await insertAppointments(client, business.id, appointments);
  return { employees: employeesAdded, customers: customers.added, appointments: appointments.length };
}

// The pnpm db:demo command: all or nothing, in one transaction
async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const added = await addDemoData(client);
    await client.query('COMMIT');
    console.log(`Added to the demo business: ${added.employees} employees, ${added.customers} customers, ${added.appointments} appointments`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  await pool.end();
}

main().catch((err) => {
  console.error('Failed to add demo data, nothing was changed:', err.message);
  process.exit(1);
});
