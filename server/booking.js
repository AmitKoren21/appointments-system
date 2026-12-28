// Booking logic shared by the business screen and the public booking page
const pool = require('./db');
const { isOnBreak } = require('./breaks');
const { nowDateTime } = require('./dateTime');
const { isInsideOpeningHours } = require('./openingHours');
const { checkWorkingTime } = require('./workingHours');

// Finds an appointment of this business, or undefined. duration_minutes is its own length, which can be
// different from the service's if the service was edited after the booking.
// lock: true keeps the row locked until COMMIT, so it can't be changed or cancelled in the meantime.
// db: the pool, or the client of an open transaction.
async function findAppointment(db, businessId, appointmentId, { lock = false } = {}) {
  const result = await db.query(
    `SELECT id, service_id, employee_id, start_time, end_time, status, price,
            (EXTRACT(EPOCH FROM end_time - start_time) / 60)::int AS duration_minutes
     FROM appointments WHERE id = $1 AND business_id = $2 ${lock ? 'FOR UPDATE' : ''}`,
    [appointmentId, businessId]
  );
  return result.rows[0];
}

// The length and price for a booking: { duration_minutes, price }, or { status, error } if it isn't a service
// of this business or it is hidden. appointment: the one being changed, or null for a new booking. While it stays with the same
// service it keeps the length and price it was booked with, even if the service was edited or hidden since.
async function getLengthAndPrice(db, businessId, serviceId, appointment) {
  if (appointment && appointment.service_id === Number(serviceId)) return appointment;
  const result = await db.query(
    'SELECT duration_minutes, price, active FROM services WHERE id = $1 AND business_id = $2',
    [serviceId, businessId]
  );
  const service = result.rows[0];
  if (!service) return { status: 404, error: 'SERVICE_NOT_FOUND' };
  if (!service.active) return { status: 409, error: 'SERVICE_INACTIVE' };
  return service;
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
//   appointments of the same employee count: two employees can work at the same time. When an appointment
//   is changed it is ignored too (ignoredId), so it can move to a time that overlaps its own old time.
// Steps: 1. compute new_end = new_start + duration in SQL
//        2. look for any scheduled appointment of the employee with
//           new_start < existing_end AND new_end > existing_start
//        3. one match is enough to refuse the booking
// Complexity: one query. Without an index Postgres scans all the appointments, O(n) where
//   n = number of appointments in the table. The index on (employee_id, start_time) lets it
//   skip most of them in practice.
async function hasOverlap(client, employeeId, startTime, duration, ignoredId) {
  const result = await client.query(
    `SELECT id FROM appointments
     WHERE employee_id = $1
       AND status = 'scheduled'
       AND ($4::int IS NULL OR id <> $4)
       AND $2::timestamp < end_time
       AND ($2::timestamp + make_interval(mins => $3)) > start_time
     LIMIT 1`,
    [employeeId, startTime, duration, ignoredId]
  );
  return result.rowCount > 0;
}

// All the rules a booking must pass, for a new appointment and for a changed one.
// ignoredId: the appointment being changed, or null. Returns null if all is well, or { status, error }.
async function checkBooking(client, { businessId, employeeId, serviceId, startTime, duration, ignoredId }) {
  // No bookings in the past. Both strings have the same format, so comparing them as text works.
  if (startTime < nowDateTime()) return { status: 400, error: 'TIME_IN_PAST' };
  const employeeProblem = await checkEmployee(client, businessId, employeeId, serviceId);
  if (employeeProblem) return employeeProblem;
  if (!(await isInsideOpeningHours(client, businessId, startTime, duration))) {
    return { status: 409, error: 'OUTSIDE_OPENING_HOURS' };
  }
  const timeProblem = await checkWorkingTime(client, employeeId, startTime, duration);
  if (timeProblem) return timeProblem;
  if (await isOnBreak(client, employeeId, startTime, duration)) return { status: 409, error: 'EMPLOYEE_ON_BREAK' };
  if (await hasOverlap(client, employeeId, startTime, duration, ignoredId)) {
    return { status: 409, error: 'APPOINTMENT_OVERLAP' };
  }
  return null;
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

// Saves the appointment; end_time = start_time + the service duration, and the price is the service's price now
async function insertAppointment(client, appointment) {
  const { businessId, employeeId, customerId, serviceId, startTime, duration, price, notes } = appointment;
  const result = await client.query(
    `INSERT INTO appointments (business_id, employee_id, customer_id, service_id, start_time, end_time, price, notes)
     VALUES ($1, $2, $3, $4, $5::timestamp, $5::timestamp + make_interval(mins => $6), $7, $8)
     RETURNING *`,
    [businessId, employeeId, customerId, serviceId, startTime, duration, price, notes || null]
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
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Lock this employee's calendar until COMMIT, so two customers booking the same time at the
    // same moment can't both succeed. Bookings with other employees don't wait.
    await client.query('SELECT pg_advisory_xact_lock($1)', [employeeId]);

    const service = await getLengthAndPrice(client, businessId, serviceId, null);
    if (service.error) return refuse(client, service.status, service.error);
    const { duration_minutes: duration, price } = service;
    const problem = await checkBooking(client, {
      businessId, employeeId, serviceId, startTime, duration, ignoredId: null,
    });
    if (problem) return refuse(client, problem.status, problem.error);

    const finalCustomerId = newCustomer ? await upsertCustomer(client, businessId, newCustomer) : customerId;
    const appointment = await insertAppointment(client, {
      businessId, employeeId, customerId: finalCustomerId, serviceId, startTime, duration, price, notes,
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

// Checks and saves the change, inside the transaction of changeAppointment().
// Returns { appointment } or { error, status }.
async function applyChange(client, { businessId, appointmentId, employeeId, serviceId, startTime, notes }) {
  // The row is locked first, so two changes of the same appointment wait for each other
  const current = await findAppointment(client, businessId, appointmentId, { lock: true });
  if (!current) return { status: 404, error: 'APPOINTMENT_NOT_FOUND' };
  if (current.status !== 'scheduled') return { status: 409, error: 'APPOINTMENT_CANCELLED' };
  if (current.end_time.slice(0, 16) <= nowDateTime()) return { status: 409, error: 'APPOINTMENT_ENDED' };

  // Then the calendar the appointment moves to, exactly like a new booking
  await client.query('SELECT pg_advisory_xact_lock($1)', [employeeId]);
  const service = await getLengthAndPrice(client, businessId, serviceId, current);
  if (service.error) return service;
  const { duration_minutes: duration, price } = service;

  // Only the notes changed: the time was already approved, so a day off added since doesn't block it
  const isSameBooking = current.service_id === Number(serviceId) && current.employee_id === Number(employeeId)
    && current.start_time.slice(0, 16) === startTime;
  const problem = isSameBooking ? null : await checkBooking(client, {
    businessId, employeeId, serviceId, startTime, duration, ignoredId: current.id,
  });
  if (problem) return problem;

  const result = await client.query(
    `UPDATE appointments
     SET employee_id = $1, service_id = $2, start_time = $3::timestamp,
         end_time = $3::timestamp + make_interval(mins => $4), price = $5, notes = $6
     WHERE id = $7 RETURNING *`,
    [employeeId, serviceId, startTime, duration, price, notes || null, current.id]
  );
  return { appointment: result.rows[0] };
}

// Changes the service, employee, time or notes of an appointment, with the same checks as a new booking.
// The input is already checked by the route, like in createAppointment().
// Returns { appointment } on success, or { error, status }; then the appointment stays as it was.
async function changeAppointment(change) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await applyChange(client, change);
    if (result.error) return refuse(client, result.status, result.error);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createAppointment, changeAppointment, findAppointment, getLengthAndPrice };
