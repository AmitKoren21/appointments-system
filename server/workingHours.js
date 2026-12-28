// Working hours and days off of employees: read, save, and check that an appointment fits them
const pool = require('./db');
const { today } = require('./dateTime');
const { fitsWeek } = require('./openingHours');

// The working days of all the employees of the business, each row with its employee_id.
// An employee with no rows works in all the opening hours.
// db: the pool, or the client of an open transaction.
async function getWorkingHours(db, businessId) {
  const result = await db.query(
    `SELECT w.employee_id, w.weekday,
            to_char(w.open_time, 'HH24:MI') AS open_time, to_char(w.close_time, 'HH24:MI') AS close_time
     FROM working_hours w
     JOIN employees e ON e.id = w.employee_id
     WHERE e.business_id = $1
     ORDER BY w.employee_id, w.weekday`,
    [businessId]
  );
  return result.rows;
}

// The days off of all the employees of the business, from today on. appointments_count: appointments
// booked before the day off was added, which the business still has to cancel or keep.
async function getDaysOff(db, businessId) {
  const result = await db.query(
    `SELECT d.id, d.employee_id, to_char(d.day, 'YYYY-MM-DD') AS day,
            (SELECT COUNT(*)::int FROM appointments a
             WHERE a.employee_id = d.employee_id AND a.status = 'scheduled'
               AND a.start_time >= d.day AND a.start_time < d.day + 1) AS appointments_count
     FROM days_off d
     JOIN employees e ON e.id = d.employee_id
     WHERE e.business_id = $1 AND d.day >= $2
     ORDER BY d.day`,
    [businessId, today()]
  );
  return result.rows;
}

// The days off of all the employees between two dates, also past ones, for the calendar
async function getDaysOffInRange(businessId, from, to) {
  const result = await pool.query(
    `SELECT d.employee_id, to_char(d.day, 'YYYY-MM-DD') AS day
     FROM days_off d
     JOIN employees e ON e.id = d.employee_id
     WHERE e.business_id = $1 AND d.day BETWEEN $2 AND $3`,
    [businessId, from, to]
  );
  return result.rows;
}

// Replaces the whole week of the employee. days: [{ weekday, open_time, close_time }], already checked
// by the route; an empty list means no hours of their own, so the opening hours apply again.
// Returns { days } on success, or { error, status } if this business has no such employee.
async function saveWorkingHours(businessId, employeeId, days) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // The same lock as createAppointment(): two saves can't mix their days, and the hours can't
    // change in the middle of a booking
    await client.query('SELECT pg_advisory_xact_lock($1)', [employeeId]);
    const employee = await client.query(
      'SELECT id FROM employees WHERE id = $1 AND business_id = $2',
      [employeeId, businessId]
    );
    if (employee.rowCount === 0) {
      await client.query('ROLLBACK');
      return { status: 404, error: 'EMPLOYEE_NOT_FOUND' };
    }
    await client.query('DELETE FROM working_hours WHERE employee_id = $1', [employeeId]);
    for (const day of days) {
      await client.query(
        'INSERT INTO working_hours (employee_id, weekday, open_time, close_time) VALUES ($1, $2, $3, $4)',
        [employeeId, day.weekday, day.open_time, day.close_time]
      );
    }
    await client.query('COMMIT');
    return { days: days.map(({ weekday, open_time, close_time }) => ({ weekday, open_time, close_time })) };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Adds a day off. The SELECT adds a row only if the employee belongs to this business.
// Appointments already booked on that day stay; the business decides what to do with them.
// Returns { dayOff }, or { error, status }.
async function addDayOff(businessId, employeeId, day) {
  if (day < today()) return { status: 400, error: 'DAY_OFF_IN_PAST' };
  const result = await pool.query(
    `INSERT INTO days_off (employee_id, day)
     SELECT id, $3::date FROM employees WHERE id = $1 AND business_id = $2
     ON CONFLICT (employee_id, day) DO NOTHING
     RETURNING id`,
    [employeeId, businessId, day]
  );
  if (result.rowCount > 0) return { dayOff: { id: result.rows[0].id, day } };

  // Nothing was added: either there is no such employee, or the day was already there
  const employee = await pool.query(
    'SELECT id FROM employees WHERE id = $1 AND business_id = $2',
    [employeeId, businessId]
  );
  return employee.rowCount === 0
    ? { status: 404, error: 'EMPLOYEE_NOT_FOUND' }
    : { status: 409, error: 'DAY_OFF_EXISTS' };
}

// Removes a day off, so the employee works on that date again. Returns false if it wasn't found.
async function deleteDayOff(businessId, employeeId, dayOffId) {
  const result = await pool.query(
    `DELETE FROM days_off d USING employees e
     WHERE d.id = $1 AND d.employee_id = $2 AND e.id = d.employee_id AND e.business_id = $3`,
    [dayOffId, employeeId, businessId]
  );
  return result.rowCount > 0;
}

// Checks that the employee works at the time of the appointment: not on a day off, and inside their
// own weekly hours if they have any. The opening hours are checked separately, so in practice an
// appointment must fit both. Returns null if all is well, or { status, error }.
async function checkWorkingTime(client, employeeId, startTime, duration) {
  const date = startTime.slice(0, 10);
  const dayOff = await client.query('SELECT id FROM days_off WHERE employee_id = $1 AND day = $2', [employeeId, date]);
  if (dayOff.rowCount > 0) return { status: 409, error: 'EMPLOYEE_DAY_OFF' };

  const week = await client.query(
    `SELECT weekday, to_char(open_time, 'HH24:MI') AS open_time, to_char(close_time, 'HH24:MI') AS close_time
     FROM working_hours WHERE employee_id = $1`,
    [employeeId]
  );
  if (!fitsWeek(week.rows, startTime, duration)) return { status: 409, error: 'OUTSIDE_WORKING_HOURS' };
  return null;
}

module.exports = {
  getWorkingHours, getDaysOff, getDaysOffInRange, saveWorkingHours, addDayOff, deleteDayOff, checkWorkingTime,
};
