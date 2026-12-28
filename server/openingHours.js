// Weekly opening hours of a business: read, save, and check that an appointment fits inside them
const pool = require('./db');
const { getWeekday, toMinutes } = require('./dateTime');

// The open days of the business, Sunday first. A day that isn't in the list is closed.
// db: the pool, or the client of an open transaction.
async function getOpeningHours(db, businessId) {
  const result = await db.query(
    `SELECT weekday, to_char(open_time, 'HH24:MI') AS open_time, to_char(close_time, 'HH24:MI') AS close_time
     FROM opening_hours WHERE business_id = $1 ORDER BY weekday`,
    [businessId]
  );
  return result.rows;
}

// Replaces the whole week: deletes the old days and adds the new ones in one transaction,
// so a failure in the middle can't leave half a week.
// days: [{ weekday, open_time, close_time }], already checked by the route.
async function saveOpeningHours(businessId, days) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Lock the hours of this business, so two saves at the same moment can't mix their days.
    // createAppointment() doesn't need this lock: it reads the hours in one query, so it sees either
    // the whole old week or the whole new one.
    await client.query('SELECT pg_advisory_xact_lock($1)', [businessId]);
    await client.query('DELETE FROM opening_hours WHERE business_id = $1', [businessId]);
    for (const day of days) {
      await client.query(
        'INSERT INTO opening_hours (business_id, weekday, open_time, close_time) VALUES ($1, $2, $3, $4)',
        [businessId, day.weekday, day.open_time, day.close_time]
      );
    }
    const saved = await getOpeningHours(client, businessId);
    await client.query('COMMIT');
    return saved;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Weekly hours check algorithm, used for the opening hours and for the working hours of an employee
// Idea: turn the times into minutes since midnight. The appointment fits if it starts at or after
//   the opening time and ends at or before the closing time of that weekday.
// Steps: 1. no days at all = hours not set, so no limit
//        2. find the weekday of the appointment; if it isn't in the list that day is closed
//        3. check start >= open AND start + duration <= close. An appointment that passes midnight
//           gets an end above 1440 minutes, so it never fits
// Complexity: O(d) where d = number of days in the list, at most 7, so practically constant.
function fitsWeek(days, startTime, duration) {
  if (days.length === 0) return true;

  const [date, time] = startTime.split(' ');
  const weekday = getWeekday(date);
  const day = days.find((d) => d.weekday === weekday);
  if (!day) return false;

  const start = toMinutes(time);
  return start >= toMinutes(day.open_time) && start + duration <= toMinutes(day.close_time);
}

// Checks that the whole appointment is inside the opening hours of the business, if they are set
async function isInsideOpeningHours(db, businessId, startTime, duration) {
  return fitsWeek(await getOpeningHours(db, businessId), startTime, duration);
}

module.exports = { getOpeningHours, saveOpeningHours, fitsWeek, isInsideOpeningHours };
