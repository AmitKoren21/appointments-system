// Business reports for a range of dates: income by month, popular services, cancellations and how busy each employee is
const pool = require('./db');
const { getBreaksInRange } = require('./breaks');
const { nowDateTime, getWeekday, listDates } = require('./dateTime');
const { getOpeningHours } = require('./openingHours');
const { findGaps, findWorkRange } = require('./slots');
const { getDaysOffInRange, getWorkingHours } = require('./workingHours');

// One row for each month in the range, also a month without appointments (generate_series makes the months, and
// LEFT JOIN keeps the empty ones). FILTER lets one pass over the appointments count several things:
// income = appointments that already ended, expected_income = booked and not over yet. Cancelled ones bring no income.
// The price is the one saved in the appointment, so editing a service doesn't change past reports.
async function getMonths(businessId, from, to) {
  const result = await pool.query(
    `SELECT to_char(m, 'YYYY-MM') AS month,
            COALESCE(SUM(a.price) FILTER (WHERE a.status = 'scheduled' AND a.end_time <= $4), 0)::float AS income,
            COALESCE(SUM(a.price) FILTER (WHERE a.status = 'scheduled' AND a.end_time > $4), 0)::float AS expected_income,
            COUNT(a.id)::int AS appointments_count,
            (COUNT(*) FILTER (WHERE a.status = 'cancelled'))::int AS cancelled_count
     FROM generate_series(date_trunc('month', $2::timestamp), $3::timestamp, '1 month') AS m
     LEFT JOIN appointments a ON a.business_id = $1
       AND a.start_time >= $2::timestamp AND a.start_time < $3::timestamp + interval '1 day'
       AND date_trunc('month', a.start_time) = m
     GROUP BY m ORDER BY m`,
    [businessId, from, to, nowDateTime()]
  );
  return result.rows;
}

// The totals of the whole range, summed from the months so the two always agree
function sumMonths(months) {
  const sum = (field) => months.reduce((total, month) => total + month[field], 0);
  return {
    income: sum('income'),
    expected_income: sum('expected_income'),
    appointments_count: sum('appointments_count'),
    cancelled_count: sum('cancelled_count'),
  };
}

// All the services, the most booked first. Cancelled appointments don't count.
async function getPopularServices(businessId, from, to) {
  const result = await pool.query(
    `SELECT s.id, s.name, COUNT(a.id)::int AS appointments_count
     FROM services s
     LEFT JOIN appointments a ON a.service_id = s.id AND a.status = 'scheduled'
       AND a.start_time >= $2::timestamp AND a.start_time < $3::timestamp + interval '1 day'
     WHERE s.business_id = $1
     GROUP BY s.id ORDER BY appointments_count DESC, s.name`,
    [businessId, from, to]
  );
  return result.rows;
}

// The booked minutes of each employee in the range, and the days of their first and last appointment ever
async function getBookedTime(businessId, from, to) {
  const result = await pool.query(
    `SELECT e.id, e.full_name, e.active,
            to_char(MIN(a.start_time), 'YYYY-MM-DD') AS first_day,
            to_char(MAX(a.start_time), 'YYYY-MM-DD') AS last_day,
            COALESCE(SUM(EXTRACT(EPOCH FROM a.end_time - a.start_time) / 60)
              FILTER (WHERE a.start_time >= $2::timestamp AND a.start_time < $3::timestamp + interval '1 day'), 0)::int
              AS booked_minutes
     FROM employees e
     LEFT JOIN appointments a ON a.employee_id = e.id AND a.status = 'scheduled'
     WHERE e.business_id = $1
     GROUP BY e.id ORDER BY e.full_name, e.id`,
    [businessId, from, to]
  );
  return result.rows;
}

// The dates that count for an employee: not before their first appointment (they may have joined later), and for
// one who left, not after their last. Dates in the same format compare as text.
function isEmployed(employee, date) {
  if (employee.first_day && date < employee.first_day) return false;
  return employee.active || (employee.last_day !== null && date <= employee.last_day);
}

// The breaks of each employee on each date: a Map from "<employee id> <date>" to a list of { start, end }
function groupByDay(breaks) {
  const breaksByDay = new Map();
  for (const b of breaks) {
    const key = `${b.employeeId} ${b.date}`;
    if (!breaksByDay.has(key)) breaksByDay.set(key, []);
    breaksByDay.get(key).push(b);
  }
  return breaksByDay;
}

// Occupancy algorithm
// Idea: occupancy = booked minutes / minutes the employee could have been booked. The second number is found with the
//   gaps of the free-slot search: the gaps between the breaks alone, without the appointments.
// Steps, for each date that counts for the employee:
//   1. a day off or a day without work adds nothing
//   2. findWorkRange() gives the hours they work, inside the opening hours
//   3. findGaps() removes the breaks; add the length of the gaps that are left
// Complexity per employee: O(d + b log b), where d = dates in the range (366 at most) and b = their breaks in the
//   range. breaksByDay and daysOff are a Map and a Set, so finding the breaks of a date is O(1), not a search.
// Without any weekly hours the whole day would count as work, so such an employee gets 0, "unknown".
function getAvailableMinutes(employee, dates, { openingHours, workingHours, breaksByDay, daysOff }) {
  const ownHours = workingHours.filter((w) => w.employee_id === employee.id);
  if (openingHours.length === 0 && ownHours.length === 0) return 0;

  let minutes = 0;
  for (const date of dates) {
    const key = `${employee.id} ${date}`;
    if (!isEmployed(employee, date) || daysOff.has(key)) continue;
    const range = findWorkRange(openingHours, ownHours, getWeekday(date), 0);
    if (!range) continue;
    const breaks = (breaksByDay.get(key) ?? []).sort((a, b) => a.start - b.start);
    for (const gap of findGaps(range, breaks)) minutes += gap.end - gap.start;
  }
  return minutes;
}

// How busy each employee is: [{ id, full_name, booked_minutes, available_minutes }].
// An inactive employee is listed only if they had appointments in the range.
async function getOccupancy(businessId, from, to) {
  const [employees, openingHours, workingHours, daysOffRows, breaks] = await Promise.all([
    getBookedTime(businessId, from, to),
    getOpeningHours(pool, businessId),
    getWorkingHours(pool, businessId),
    getDaysOffInRange(businessId, from, to),
    getBreaksInRange(businessId, from, to),
  ]);
  const daysOff = new Set(daysOffRows.map((d) => `${d.employee_id} ${d.day}`));
  const breaksByDay = groupByDay(breaks);
  const dates = listDates(from, to);

  return employees
    .filter((e) => e.active || e.booked_minutes > 0)
    .map((e) => ({
      id: e.id,
      full_name: e.full_name,
      booked_minutes: e.booked_minutes,
      available_minutes: getAvailableMinutes(e, dates, { openingHours, workingHours, breaksByDay, daysOff }),
    }));
}

// Everything the reports tab shows between two dates ("YYYY-MM-DD", already checked by the route)
async function getReports(businessId, from, to) {
  const [months, services, employees] = await Promise.all([
    getMonths(businessId, from, to),
    getPopularServices(businessId, from, to),
    getOccupancy(businessId, from, to),
  ]);
  return { totals: sumMonths(months), months, services, employees };
}

module.exports = { getReports };
