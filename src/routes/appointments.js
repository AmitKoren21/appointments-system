// Appointments management - including the overlap check
const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/appointments?date=2026-12-04 - all appointments on a given day
router.get('/', async (req, res, next) => {
  try {
    const date = req.query.date;
    if (!date) return res.status(400).json({ error: 'DATE_REQUIRED' });

    const result = await pool.query(
      `SELECT a.id, a.start_time, a.end_time, a.status, a.notes,
              c.full_name, c.phone,
              s.name AS service_name, s.price
       FROM appointments a
       JOIN customers c ON c.id = a.customer_id
       JOIN services  s ON s.id = a.service_id
       WHERE a.start_time::date = $1
       ORDER BY a.start_time`,
      [date]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/appointments - book a new appointment
router.post('/', async (req, res, next) => {
  try {
    const { customer_id, service_id, start_time, notes } = req.body;
    if (!customer_id || !service_id || !start_time) {
      return res.status(400).json({ error: 'APPOINTMENT_FIELDS_REQUIRED' });
    }

    // 1. Get the service duration to calculate when the appointment ends
    const serviceResult = await pool.query(
      'SELECT duration_minutes FROM services WHERE id = $1',
      [service_id]
    );
    if (serviceResult.rowCount === 0) {
      return res.status(404).json({ error: 'SERVICE_NOT_FOUND' });
    }
    const duration = serviceResult.rows[0].duration_minutes;

    // 2. Overlap check:
    //    two appointments overlap if the new one starts before the existing one ends,
    //    and ends after the existing one starts.
    //    Cancelled appointments are ignored.
    const overlap = await pool.query(
      `SELECT id FROM appointments
       WHERE status = 'scheduled'
         AND $1::timestamp < end_time
         AND ($1::timestamp + make_interval(mins => $2)) > start_time`,
      [start_time, duration]
    );
    if (overlap.rowCount > 0) {
      return res.status(409).json({ error: 'APPOINTMENT_OVERLAP' });
    }

    // 3. Save the appointment
    const result = await pool.query(
      `INSERT INTO appointments (customer_id, service_id, start_time, end_time, notes)
       VALUES ($1, $2, $3::timestamp, $3::timestamp + make_interval(mins => $4), $5)
       RETURNING *`,
      [customer_id, service_id, start_time, duration, notes || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PATCH /api/appointments/:id/cancel - cancel an appointment
router.patch('/:id/cancel', async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE appointments SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
