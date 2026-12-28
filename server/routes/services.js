// Services management for the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { MAX_NAME_LENGTH } = require('../validation');
const router = express.Router();

const MAX_DURATION_MINUTES = 24 * 60; // a service can't be longer than a day
const MAX_PRICE = 999999.99; // the largest value NUMERIC(8,2) can hold

router.use(requireAuth); // every route here needs a logged-in business

// GET /api/services - list this business's services
router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM services WHERE business_id = $1 ORDER BY name',
      [req.businessId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/services - add a service. All the active employees give it at first (so it can be booked
// right away), and the owner removes it from an employee who doesn't. One SQL command does both
// inserts, so either both are saved or neither.
router.post('/', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const duration = Number(req.body.duration_minutes);
    const cost = Number(req.body.price);
    // duration_minutes is INTEGER in the database, so 1.5 would fail there as a server error
    const isDurationValid = Number.isInteger(duration) && duration > 0 && duration <= MAX_DURATION_MINUTES;
    const isPriceValid = cost >= 0 && cost <= MAX_PRICE;
    if (!name || !isDurationValid || !isPriceValid) {
      return res.status(400).json({ error: 'SERVICE_FIELDS_INVALID' });
    }
    if (name.length > MAX_NAME_LENGTH) return res.status(400).json({ error: 'NAME_TOO_LONG' });
    const result = await pool.query(
      `WITH new_service AS (
         INSERT INTO services (business_id, name, duration_minutes, price)
         VALUES ($1, $2, $3, $4) RETURNING *
       ), links AS (
         INSERT INTO employee_services (employee_id, service_id)
         SELECT e.id, s.id FROM employees e JOIN new_service s ON s.business_id = e.business_id
         WHERE e.active
       )
       SELECT * FROM new_service`,
      [req.businessId, name, duration, cost]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
