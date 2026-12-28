// Weekly opening hours of a business: read, save, and check that an appointment fits inside them
const pool = require('./db');

// "09:30" -> 570 (minutes since midnight), so times can be compared and added as plain numbers
function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// "2027-01-05" -> 2 (0 = Sunday). Date.UTC only finds the weekday, so time zones don't matter here.
function getWeekday(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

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

// Opening hours check algorithm
// Idea: turn the times into minutes since midnight. The appointment fits if it starts at or after
//   the opening time and ends at or before the closing time of that weekday.
// Steps: 1. load the open days of the business; no days at all = hours not set yet, so no limit
//        2. find the weekday of the appointment; if it isn't in the list the business is closed
//        3. check start >= open AND start + duration <= close. An appointment that passes midnight
//           gets an end above 1440 minutes, so it never fits
// Complexity: O(d) where d = number of open days, at most 7, so practically constant.
async function isInsideOpeningHours(db, businessId, startTime, duration) {
  const days = await getOpeningHours(db, businessId);
  if (days.length === 0) return true;

  const [date, time] = startTime.split(' ');
  const weekday = getWeekday(date);
  const day = days.find((d) => d.weekday === weekday);
  if (!day) return false;

  const start = toMinutes(time);
  return start >= toMinutes(day.open_time) && start + duration <= toMinutes(day.close_time);
}

module.exports = { getOpeningHours, saveOpeningHours, isInsideOpeningHours };
