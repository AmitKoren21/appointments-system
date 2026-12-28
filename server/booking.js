// Booking logic shared by the business screen and the public booking page
const pool = require('./db');
const { isOnBreak } = require('./breaks');
const { nowDateTime } = require('./dateTime');
const { isInsideOpeningHours } = require('./openingHours');
const { checkWorkingTime } = require('./workingHours');

// The service's duration in minutes, or null if it isn't a service of this business
async function getServiceDuration(client, businessId, serviceId) {
  const result = await client.query(
    'SELECT duration_minutes FROM services WHERE id = $1 AND business_id = $2',
    [serviceId, businessId]
  );
  return result.rowCount === 0 ? null : result.rows[0].duration_minutes;
}

// Checks that the employee belongs to this business, is active, and gives the service.
// Returns null if all is well, or { status, error }.
async function checkEmployee(client, businessId, employeeId, serviceId) {
  const result = await client.query(
    `SELECT active, EXISTS (
       SELECT 1 FROM employee_services WHERE employee_id = employees.id AND service_id = $3
     ) AS gives_service
     FROM employees WHERE id = $1 AND business_id = $2`,
    [employeeId, businessId, serviceId]
  );
  const employee = result.rows[0];
  if (!employee) return { status: 404, error: 'EMPLOYEE_NOT_FOUND' };
  if (!employee.active) return { status: 409, error: 'EMPLOYEE_INACTIVE' };
  if (!employee.gives_service) return { status: 409, error: 'EMPLOYEE_SERVICE_MISMATCH' };
  return null;
}

// Overlap check algorithm
// Idea: two time ranges overlap if and only if the new one starts before the existing one ends
//   AND ends after the existing one starts. This one condition covers partial overlap, a new
//   appointment inside an existing one, and an existing one inside the new one. Back-to-back
//   appointments (end == start) don't overlap. Cancelled appointments are ignored. Only the
//   appointments of the same employee count: two employees can work at the same time.
// Steps: 1. compute new_end = new_start + duration in SQL
//        2. look for any scheduled appointment of the employee with
//           new_start < existing_end AND new_end > existing_start
//        3. one match is enough to refuse the booking
// Complexity: one query. Without an index Postgres scans all the appointments, O(n) where
//   n = number of appointments in the table. The index on (employee_id, start_time) lets it
//   skip most of them in practice.
async function hasOverlap(client, employeeId, startTime, duration) {
  const result = await client.query(
    `SELECT id FROM appointments
     WHERE employee_id = $1
       AND status = 'scheduled'
       AND $2::timestamp < end_time
       AND ($2::timestamp + make_interval(mins => $3)) > start_time
     LIMIT 1`,
    [employeeId, startTime, duration]
  );
  return result.rowCount > 0;
}

// Finds the customer by phone in this business, or creates them. Returns the customer id.
// If they already exist, the name is updated to the latest one they typed.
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

// Saves the appointment; end_time = start_time + the service duration
async function insertAppointment(client, appointment) {
  const { businessId, employeeId, customerId, serviceId, startTime, duration, notes } = appointment;
  const result = await client.query(
    `INSERT INTO appointments (business_id, employee_id, customer_id, service_id, start_time, end_time, notes)
     VALUES ($1, $2, $3, $4, $5::timestamp, $5::timestamp + make_interval(mins => $6), $7)
     RETURNING *`,
    [businessId, employeeId, customerId, serviceId, startTime, duration, notes || null]
  );
  return result.rows[0];
}

// Cancels the open transaction and returns the reason the booking was refused
async function refuse(client, status, error) {
  await client.query('ROLLBACK');
  return { status, error };
}

// Books an appointment if the employee is free at that time.
// Pass either customerId (existing customer) or newCustomer: { fullName, phone }
// (booking page, or "new customer" on the business screen - the customer is saved only if the booking succeeds).
// startTime must already be a valid "YYYY-MM-DD HH:MM" (checked by the route).
// Returns { appointment } on success, or { error, status } if it can't be booked.
async function createAppointment({ businessId, employeeId, customerId, newCustomer, serviceId, startTime, notes }) {
  // No bookings in the past. Both strings have the same format, so comparing them as text works.
  if (startTime < nowDateTime()) return { status: 400, error: 'TIME_IN_PAST' };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Lock this employee's calendar until COMMIT, so two customers booking the same time at the
    // same moment can't both succeed. Bookings with other employees don't wait.
    await client.query('SELECT pg_advisory_xact_lock($1)', [employeeId]);

    const duration = await getServiceDuration(client, businessId, serviceId);
    if (duration === null) return refuse(client, 404, 'SERVICE_NOT_FOUND');
    const problem = await checkEmployee(client, businessId, employeeId, serviceId);
    if (problem) return refuse(client, problem.status, problem.error);
    if (!(await isInsideOpeningHours(client, businessId, startTime, duration))) {
      return refuse(client, 409, 'OUTSIDE_OPENING_HOURS');
    }
    const timeProblem = await checkWorkingTime(client, employeeId, startTime, duration);
    if (timeProblem) return refuse(client, timeProblem.status, timeProblem.error);
    if (await isOnBreak(client, employeeId, startTime, duration)) return refuse(client, 409, 'EMPLOYEE_ON_BREAK');
    if (await hasOverlap(client, employeeId, startTime, duration)) {
      return refuse(client, 409, 'APPOINTMENT_OVERLAP');
    }

    const finalCustomerId = newCustomer ? await upsertCustomer(client, businessId, newCustomer) : customerId;
    const appointment = await insertAppointment(client, {
      businessId, employeeId, customerId: finalCustomerId, serviceId, startTime, duration, notes,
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

module.exports = { createAppointment, getServiceDuration };
