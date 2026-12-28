// Breaks of employees, weekly or on one date: read, add, delete, and check that an appointment isn't in one
const pool = require('./db');
const { nowDateTime, today, toMinutes, getWeekday } = require('./dateTime');

const BREAK_COLUMNS = `b.id, b.weekday, to_char(b.day, 'YYYY-MM-DD') AS day,
  to_char(b.start_time, 'HH24:MI') AS start_time, to_char(b.end_time, 'HH24:MI') AS end_time`;

// The breaks of all the employees of the business: the weekly ones by weekday, then the one-time ones from
// today on. appointments_count: appointments that haven't ended yet and overlap the break (booked before it
// was added), which the business still has to cancel or keep.
// db: the pool, or the client of an open transaction.
async function getBreaks(db, businessId) {
  const result = await db.query(
    `SELECT b.employee_id, ${BREAK_COLUMNS},
            (SELECT COUNT(*)::int FROM appointments a
             WHERE a.employee_id = b.employee_id AND a.status = 'scheduled'
               AND a.end_time > $3
               AND (a.start_time::date = b.day OR EXTRACT(DOW FROM a.start_time) = b.weekday)
               AND a.start_time < a.start_time::date + b.end_time
               AND a.end_time > a.start_time::date + b.start_time) AS appointments_count
     FROM breaks b
     JOIN employees e ON e.id = b.employee_id
     WHERE e.business_id = $1 AND (b.day IS NULL OR b.day >= $2)
     ORDER BY b.weekday, b.day, b.start_time`,
    [businessId, today(), nowDateTime()]
  );
  return result.rows;
}

// The breaks of these employees on one date, weekly and one-time together, as [{ employeeId, start, end }]
// in minutes since midnight. Used both to offer free times and to check a booking, so they always agree.
async function getBreaksOnDate(db, employeeIds, date) {
  const result = await db.query(
    `SELECT b.employee_id, to_char(b.start_time, 'HH24:MI') AS start_time, to_char(b.end_time, 'HH24:MI') AS end_time
     FROM breaks b
     WHERE b.employee_id = ANY($1::int[]) AND (b.weekday = $2 OR b.day = $3)`,
    [employeeIds, getWeekday(date), date]
  );
  return result.rows.map((b) => ({
    employeeId: b.employee_id, start: toMinutes(b.start_time), end: toMinutes(b.end_time),
  }));
}

// The breaks of all the employees on every date from one date to another, for the calendar, as
// [{ employeeId, date, start, end }]. generate_series makes a row for each date, so a weekly break is
// returned once for every date on its weekday.
async function getBreaksInRange(businessId, from, to) {
  const result = await pool.query(
    `SELECT b.employee_id, to_char(d, 'YYYY-MM-DD') AS date,
            to_char(b.start_time, 'HH24:MI') AS start_time, to_char(b.end_time, 'HH24:MI') AS end_time
     FROM generate_series($2::timestamp, $3::timestamp, '1 day') AS d
     JOIN breaks b ON b.day = d::date OR b.weekday = EXTRACT(DOW FROM d)
     JOIN employees e ON e.id = b.employee_id
     WHERE e.business_id = $1`,
    [businessId, from, to]
  );
  return result.rows.map((b) => ({
    employeeId: b.employee_id, date: b.date, start: toMinutes(b.start_time), end: toMinutes(b.end_time),
  }));
}

// Checks if an appointment overlaps a break of the employee: the same rule as hasOverlap() in booking.js.
// Like a day off, a break is checked on the date the appointment starts.
async function isOnBreak(client, employeeId, startTime, duration) {
  const [date, time] = startTime.split(' ');
  const start = toMinutes(time);
  const breaks = await getBreaksOnDate(client, [employeeId], date);
  return breaks.some((b) => start < b.end && start + duration > b.start);
}

// Checks if the employee already has a break of the same kind that overlaps the new one.
// A one-time break may overlap a weekly one, for example a longer lunch on one date.
async function hasBreakOverlap(client, employeeId, { weekdays, day, startTime, endTime }) {
  const result = await client.query(
    `SELECT id FROM breaks
     WHERE employee_id = $1 AND (weekday = ANY($2::int[]) OR day = $3)
       AND $4 < end_time AND $5 > start_time
     LIMIT 1`,
    [employeeId, weekdays, day, startTime, endTime]
  );
  return result.rowCount > 0;
}

// Saves one row per weekday, or one row for the date. unnest turns the array of weekdays into rows.
async function insertBreaks(client, employeeId, { weekdays, day, startTime, endTime }) {
  const result = await client.query(
    `INSERT INTO breaks AS b (employee_id, weekday, day, start_time, end_time)
     SELECT $1, weekday, $3::date, $4::time, $5::time FROM unnest($2::int[]) AS weekday
     RETURNING ${BREAK_COLUMNS}`,
    [employeeId, day ? [null] : weekdays, day, startTime, endTime]
  );
  return result.rows;
}

// Cancels the open transaction and returns the reason the break was refused
async function refuse(client, status, error) {
  await client.query('ROLLBACK');
  return { status, error };
}

// Adds a break, already checked by the route: { weekdays: [0, 1], day: null, startTime, endTime } every week,
// or { weekdays: [], day: '2027-01-05', startTime, endTime } once.
// Appointments already booked in these hours stay; the business decides what to do with them.
// Returns { breaks } (one for each weekday), or { error, status }. All the weekdays are added, or none.
async function addBreak(businessId, employeeId, newBreak) {
  const { day, endTime } = newBreak;
  // Both strings have the same format, so comparing them as text works
  if (day && `${day} ${endTime}` <= nowDateTime()) return { status: 400, error: 'BREAK_IN_PAST' };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // The same lock as createAppointment(): two breaks added together can't both pass the check, and a
    // break can't be added in the middle of a booking
    await client.query('SELECT pg_advisory_xact_lock($1)', [employeeId]);
    const employee = await client.query(
      'SELECT id FROM employees WHERE id = $1 AND business_id = $2',
      [employeeId, businessId]
    );
    if (employee.rowCount === 0) return refuse(client, 404, 'EMPLOYEE_NOT_FOUND');
    if (await hasBreakOverlap(client, employeeId, newBreak)) return refuse(client, 409, 'BREAK_OVERLAP');
    const breaks = await insertBreaks(client, employeeId, newBreak);
    await client.query('COMMIT');
    return { breaks };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Removes a break, so the employee can be booked at that time again. Returns false if it wasn't found.
async function deleteBreak(businessId, employeeId, breakId) {
  const result = await pool.query(
    `DELETE FROM breaks b USING employees e
     WHERE b.id = $1 AND b.employee_id = $2 AND e.id = b.employee_id AND e.business_id = $3`,
    [breakId, employeeId, businessId]
  );
  return result.rowCount > 0;
}

module.exports = { getBreaks, getBreaksOnDate, getBreaksInRange, isOnBreak, addBreak, deleteBreak };
