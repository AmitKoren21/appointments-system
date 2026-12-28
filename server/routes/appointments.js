// Appointments management for the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { createAppointment, changeAppointment, findAppointment } = require('../booking');
const { findAvailableSlots } = require('../slots');
const {
  MAX_NOTES_LENGTH, isValidId, isValidDate, isValidDateTime, readCustomer,
} = require('../validation');
const router = express.Router();

router.use(requireAuth); // every route here needs a logged-in business

// Finds who the appointment is for: a customer from the list (customer_id) or a new one (new_customer).
// Returns { customerId } or { newCustomer } for createAppointment(), or { status, error }.
async function findCustomer(businessId, { customer_id, new_customer }) {
  if (new_customer) {
    const c = readCustomer(new_customer);
    if (c.error) return { status: 400, error: c.error };
    // A phone that is already in the list is refused, so a typing mistake can't rename another customer
    const existing = await pool.query(
      'SELECT id FROM customers WHERE business_id = $1 AND phone = $2',
      [businessId, c.phone]
    );
    if (existing.rowCount > 0) return { status: 409, error: 'PHONE_EXISTS' };
    return { newCustomer: { fullName: c.full_name, phone: c.phone } };
  }

  // Make sure the customer belongs to this business
  if (!isValidId(customer_id)) return { status: 400, error: 'CUSTOMER_ID_INVALID' };
  const result = await pool.query(
    'SELECT id FROM customers WHERE id = $1 AND business_id = $2',
    [customer_id, businessId]
  );
  if (result.rowCount === 0) return { status: 404, error: 'CUSTOMER_NOT_FOUND' };
  return { customerId: customer_id };
}

// Checks what a new booking and a change have in common. Returns an error code, or null if all is well.
function checkFields({ service_id, employee_id, start_time }, notes) {
  if (!isValidId(service_id)) return 'SERVICE_ID_INVALID';
  if (!isValidId(employee_id)) return 'EMPLOYEE_ID_INVALID';
  if (notes.length > MAX_NOTES_LENGTH) return 'NOTES_TOO_LONG';
  return isValidDateTime(start_time) ? null : 'START_TIME_INVALID';
}

// GET /api/appointments?date=2026-12-04 - all appointments on a given day
router.get('/', async (req, res, next) => {
  try {
    const date = req.query.date;
    if (!date) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'DATE_INVALID' });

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
       WHERE a.business_id = $1 AND a.start_time::date = $2
       ORDER BY a.start_time, e.full_name`,
      [req.businessId, date]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/appointments - book an appointment for a customer from the list, or for a new one.
// A new customer is saved together with the appointment, only if the time is free.
router.post('/', async (req, res, next) => {
  try {
    const { customer_id, new_customer, service_id, employee_id, start_time } = req.body;
    const notes = String(req.body.notes || '').trim();
    if ((!customer_id && !new_customer) || !service_id || !employee_id || !start_time) {
      return res.status(400).json({ error: 'APPOINTMENT_FIELDS_REQUIRED' });
    }
    const fieldsError = checkFields(req.body, notes);
    if (fieldsError) return res.status(400).json({ error: fieldsError });

    const customer = await findCustomer(req.businessId, req.body);
    if (customer.error) return res.status(customer.status).json({ error: customer.error });

    const result = await createAppointment({
      businessId: req.businessId,
      employeeId: employee_id,
      customerId: customer.customerId,
      newCustomer: customer.newCustomer,
      serviceId: service_id,
      startTime: start_time,
      notes,
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.appointment);
  } catch (err) { next(err); }
});

// GET /api/appointments/:id/slots?service_id=1&date=2027-01-05 - the free times to move this appointment to, per
// employee. Like the public slots, but the appointment's own time isn't counted as taken.
router.get('/:id/slots', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
    const { service_id, date } = req.query;
    if (!isValidId(service_id)) return res.status(400).json({ error: 'SERVICE_ID_INVALID' });
    if (!date) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'DATE_INVALID' });

    const appointment = await findAppointment(pool, req.businessId, req.params.id);
    if (!appointment) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
    const result = await findAvailableSlots(req.businessId, service_id, date, appointment);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.employees);
  } catch (err) { next(err); }
});

// PUT /api/appointments/:id - change the service, employee, time or notes. The customer stays the same.
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
    const notes = String(req.body.notes || '').trim();
    const fieldsError = checkFields(req.body, notes);
    if (fieldsError) return res.status(400).json({ error: fieldsError });

    const result = await changeAppointment({
      businessId: req.businessId,
      appointmentId: req.params.id,
      employeeId: req.body.employee_id,
      serviceId: req.body.service_id,
      startTime: req.body.start_time,
      notes,
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.appointment);
  } catch (err) { next(err); }
});

// PATCH /api/appointments/:id/cancel - cancel an appointment
router.patch('/:id/cancel', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
    const result = await pool.query(
      `UPDATE appointments SET status = 'cancelled'
       WHERE id = $1 AND business_id = $2 RETURNING *`,
      [req.params.id, req.businessId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
