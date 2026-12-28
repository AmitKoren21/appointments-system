// The business calendar: the appointments of a range of dates, and the times when each employee can't be booked
const pool = require('./db');
const { getBreaksInRange } = require('./breaks');
const { addDays, getWeekday, toTime } = require('./dateTime');
const { getOpeningHours } = require('./openingHours');
const { MINUTES_PER_DAY, findWorkRange } = require('./slots');
const { getDaysOffInRange, getWorkingHours } = require('./workingHours');

// The scheduled appointments that touch these dates, with everything the calendar and its dialogs show.
// Cancelled ones are left out: their time is free, and another appointment may already be there.
// A service lasts a day at most, so the lower limit on start_time lets the index skip the older appointments.
async function getCalendarAppointments(businessId, from, to) {
  const result = await pool.query(
    `SELECT a.id, a.start_time, a.end_time, a.status, a.notes, a.price,
            (EXTRACT(EPOCH FROM a.end_time - a.start_time) / 60)::int AS duration_minutes,
            c.full_name, c.phone,
            a.service_id, s.name AS service_name,
            a.employee_id, e.full_name AS employee_name
     FROM appointments a
     JOIN customers c ON c.id = a.customer_id
     JOIN services  s ON s.id = a.service_id
     JOIN employees e ON e.id = a.employee_id
     WHERE a.business_id = $1
       AND a.status = 'scheduled'
       AND a.start_time >= $2::date - 1
       AND a.start_time < $3::date + 1
       AND a.end_time > $2::date
     ORDER BY a.start_time`,
    [businessId, from, to]
  );
  return result.rows;
}

// Blocked times algorithm (minutes since midnight)
// Idea: the calendar shows the opposite of the free-slot search. findWorkRange() says when the employee works
//   on the date, so everything before it, after it, and the breaks inside it is blocked.
// Steps: 1. a day off, a closed day or a day without work = the whole day is one block
//        2. otherwise a block before the work range and a block after it, if there is time there
//        3. a block for each break, cut to the work range
// Complexity: O(b) for one employee on one date, where b = their breaks on that date.
// openingHours, workingHours: weekly lists. breaks: [{ start, end }]. Returns [{ start, end, reason }].
function findBlockedTimes({ openingHours, workingHours, breaks, isDayOff, weekday }) {
  if (isDayOff) return [{ start: 0, end: MINUTES_PER_DAY, reason: 'day_off' }];
  const range = findWorkRange(openingHours, workingHours, weekday, 0);
  if (!range) return [{ start: 0, end: MINUTES_PER_DAY, reason: 'not_working' }];

  const breakBlocks = breaks.map((b) => ({
    start: Math.max(b.start, range.start), end: Math.min(b.end, range.end), reason: 'break',
  }));
  return [
    { start: 0, end: range.start, reason: 'not_working' },
    { start: range.end, end: MINUTES_PER_DAY, reason: 'not_working' },
    ...breakBlocks,
  ].filter((block) => block.start < block.end);
}

// The dates from the first to the last, including both
function listDates(from, to) {
  const dates = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

// Everything the calendar shows between two dates ("YYYY-MM-DD", already checked by the route).
// Returns { appointments, blocked_times: [{ employee_id, date, start_time, end_time, reason }] }.
// end_time may be "24:00", the end of the day. All the employees are read together, in six queries for any number of employees and dates.
async function getCalendar(businessId, from, to) {
  const [appointments, employees, openingHours, workingHours, daysOff, breaks] = await Promise.all([
    getCalendarAppointments(businessId, from, to),
    pool.query('SELECT id FROM employees WHERE business_id = $1', [businessId]),
    getOpeningHours(pool, businessId),
    getWorkingHours(pool, businessId),
    getDaysOffInRange(businessId, from, to),
    getBreaksInRange(businessId, from, to),
  ]);

  const getDayBlocks = (employeeId, date) => findBlockedTimes({
    openingHours,
    workingHours: workingHours.filter((w) => w.employee_id === employeeId),
    breaks: breaks.filter((b) => b.employeeId === employeeId && b.date === date),
    isDayOff: daysOff.some((d) => d.employee_id === employeeId && d.day === date),
    weekday: getWeekday(date),
  }).map(({ start, end, reason }) => ({
    employee_id: employeeId, date, start_time: toTime(start), end_time: toTime(end), reason,
  }));

  const dates = listDates(from, to);
  const blockedTimes = employees.rows.flatMap((e) => dates.flatMap((date) => getDayBlocks(e.id, date)));
  return { appointments, blocked_times: blockedTimes };
}

module.exports = { getCalendar };
