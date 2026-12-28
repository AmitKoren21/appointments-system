// Appointments management for the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { createAppointment } = require('../booking');
const {
  MAX_NOTES_LENGTH, isValidId, isValidDate, isValidDateTime,
} = require('../validation');
const router = express.Router();

router.use(requireAuth); // every route here needs a logged-in business

// GET /api/appointments?date=2026-12-04 - all appointments on a given day
router.get('/', async (req, res, next) => {
  try {
    const date = req.query.date;
    if (!date) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'DATE_INVALID' });

    const result = await pool.query(
      `SELECT a.id, a.start_time, a.end_time, a.status, a.notes,
              c.full_name, c.phone,
              s.name AS service_name, s.price,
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

// POST /api/appointments - book an appointment for an existing customer
router.post('/', async (req, res, next) => {
  try {
    const { customer_id, service_id, employee_id, start_time } = req.body;
    const notes = String(req.body.notes || '').trim();
    if (!customer_id || !service_id || !employee_id || !start_time) {
      return res.status(400).json({ error: 'APPOINTMENT_FIELDS_REQUIRED' });
    }
    if (!isValidId(customer_id)) return res.status(400).json({ error: 'CUSTOMER_ID_INVALID' });
    if (!isValidId(service_id)) return res.status(400).json({ error: 'SERVICE_ID_INVALID' });
    if (!isValidId(employee_id)) return res.status(400).json({ error: 'EMPLOYEE_ID_INVALID' });
    if (notes.length > MAX_NOTES_LENGTH) return res.status(400).json({ error: 'NOTES_TOO_LONG' });
    if (!isValidDateTime(start_time)) return res.status(400).json({ error: 'START_TIME_INVALID' });

    // Make sure the customer belongs to this business
    const customer = await pool.query(
      'SELECT id FROM customers WHERE id = $1 AND business_id = $2',
      [customer_id, req.businessId]
    );
    if (customer.rowCount === 0) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });

    const result = await createAppointment({
      businessId: req.businessId,
      employeeId: employee_id,
      customerId: customer_id,
      serviceId: service_id,
      startTime: start_time,
      notes,
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.appointment);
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
