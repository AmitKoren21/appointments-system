// Booking logic shared by the business screen and the public booking page
const pool = require('./db');

// The current local time as "YYYY-MM-DD HH:MM". The server runs in Israel, so local time is Israel time.
function nowDateTime() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Books an appointment if the time is free.
// Pass either customerId (existing customer) or newCustomer: { fullName, phone }
// (public booking page - the customer is saved only if the booking succeeds).
// startTime must already be a valid "YYYY-MM-DD HH:MM" (checked by the route).
// Returns { appointment } on success, or { error, status } if it can't be booked.
async function createAppointment({ businessId, customerId, newCustomer, serviceId, startTime, notes }) {
  // No bookings in the past. Both strings have the same format, so comparing them as text works.
  if (startTime < nowDateTime()) return { status: 400, error: 'TIME_IN_PAST' };

  const client = await pool.connect();
  try {
    // Everything below runs in one transaction
    await client.query('BEGIN');

    // Lock this business's calendar until COMMIT, so two customers booking
    // the same time at the same moment can't both succeed
    await client.query('SELECT pg_advisory_xact_lock($1)', [businessId]);

    // 1. Get the service duration (only this business's services)
    const service = await client.query(
      'SELECT duration_minutes FROM services WHERE id = $1 AND business_id = $2',
      [serviceId, businessId]
    );
    if (service.rowCount === 0) {
      await client.query('ROLLBACK');
      return { status: 404, error: 'SERVICE_NOT_FOUND' };
    }
    const duration = service.rows[0].duration_minutes;

    // 2. Overlap check: two appointments overlap if the new one starts before
    //    the existing one ends, and ends after the existing one starts.
    //    Cancelled appointments are ignored.
    const overlap = await client.query(
      `SELECT id FROM appointments
       WHERE business_id = $1
         AND status = 'scheduled'
         AND $2::timestamp < end_time
         AND ($2::timestamp + make_interval(mins => $3)) > start_time`,
      [businessId, startTime, duration]
    );
    if (overlap.rowCount > 0) {
      await client.query('ROLLBACK');
      return { status: 409, error: 'APPOINTMENT_OVERLAP' };
    }

    // 3. From the booking page: find the customer by phone in this business, or create them.
    //    If they already exist, update the name to the latest one they typed.
    if (newCustomer) {
      const customer = await client.query(
        `INSERT INTO customers (business_id, full_name, phone)
         VALUES ($1, $2, $3)
         ON CONFLICT (business_id, phone) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [businessId, newCustomer.fullName, newCustomer.phone]
      );
      customerId = customer.rows[0].id;
    }

    // 4. Save the appointment
    const result = await client.query(
      `INSERT INTO appointments (business_id, customer_id, service_id, start_time, end_time, notes)
       VALUES ($1, $2, $3, $4::timestamp, $4::timestamp + make_interval(mins => $5), $6)
       RETURNING *`,
      [businessId, customerId, serviceId, startTime, duration, notes || null]
    );
    await client.query('COMMIT');
    return { appointment: result.rows[0] };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createAppointment };
