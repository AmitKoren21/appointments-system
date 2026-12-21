// Booking logic shared by the business screen and the public booking page
const pool = require('./db');

// Duration in minutes of one of this business's services, or null if it isn't theirs
async function getServiceDuration(client, businessId, serviceId) {
  const result = await client.query(
    'SELECT duration_minutes FROM services WHERE id = $1 AND business_id = $2',
    [serviceId, businessId]
  );
  return result.rowCount === 0 ? null : result.rows[0].duration_minutes;
}

// Overlap check
// Idea: two appointments overlap exactly when the new one starts before the existing one ends
//   AND ends after the existing one starts. This one condition covers partial overlap, full
//   overlap and one appointment inside the other. Back-to-back appointments don't overlap.
// Steps:
//   1. new_end = new_start + duration (computed in SQL with make_interval)
//   2. look for a scheduled (not cancelled) appointment of the same business where
//      new_start < existing_end AND new_end > existing_start
//   3. any row found = overlap
// Complexity: one query that uses the index on (business_id, start_time), about O(log n + k),
//   where n is the number of the business's appointments and k the number of rows it checks
//   around the requested time.
async function hasOverlap(client, businessId, startTime, duration) {
  const result = await client.query(
    `SELECT id FROM appointments
     WHERE business_id = $1
       AND status = 'scheduled'
       AND $2::timestamp < end_time
       AND ($2::timestamp + make_interval(mins => $3)) > start_time`,
    [businessId, startTime, duration]
  );
  return result.rowCount > 0;
}

// Finds the customer by phone in this business, or creates them, and returns their id.
// If they already exist, their name is updated to the latest one they typed.
async function upsertCustomer(client, businessId, { fullName, phone }) {
  const result = await client.query(
    `INSERT INTO customers (business_id, full_name, phone)
     VALUES ($1, $2, $3)
     ON CONFLICT (business_id, phone) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [businessId, fullName, phone]
  );
  return result.rows[0].id;
}

// Saves the appointment with end_time = start_time + duration and returns the new row
async function insertAppointment(client, { businessId, customerId, serviceId, startTime, duration, notes }) {
  const result = await client.query(
    `INSERT INTO appointments (business_id, customer_id, service_id, start_time, end_time, notes)
     VALUES ($1, $2, $3, $4::timestamp, $4::timestamp + make_interval(mins => $5), $6)
     RETURNING *`,
    [businessId, customerId, serviceId, startTime, duration, notes || null]
  );
  return result.rows[0];
}

// Books an appointment if the time is free.
// Pass either customerId (existing customer) or newCustomer: { fullName, phone }
// (public booking page - the customer is saved only if the booking succeeds).
// Returns { appointment } on success, or { error, status } if it can't be booked.
async function createAppointment({ businessId, customerId, newCustomer, serviceId, startTime, notes }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock this business's calendar until COMMIT, so two customers booking
    // the same time at the same moment can't both succeed
    await client.query('SELECT pg_advisory_xact_lock($1)', [businessId]);

    const duration = await getServiceDuration(client, businessId, serviceId);
    if (duration === null) {
      await client.query('ROLLBACK');
      return { status: 404, error: 'SERVICE_NOT_FOUND' };
    }
    if (await hasOverlap(client, businessId, startTime, duration)) {
      await client.query('ROLLBACK');
      return { status: 409, error: 'APPOINTMENT_OVERLAP' };
    }

    // The new customer is saved only after the time was found free
    const finalCustomerId = newCustomer
      ? await upsertCustomer(client, businessId, newCustomer)
      : customerId;
    const appointment = await insertAppointment(client, {
      businessId, customerId: finalCustomerId, serviceId, startTime, duration, notes,
    });
    await client.query('COMMIT');
    return { appointment };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createAppointment };
