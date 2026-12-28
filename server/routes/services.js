// Services management for the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { MAX_NAME_LENGTH, isValidId } = require('../validation');
const router = express.Router();

const MAX_DURATION_MINUTES = 24 * 60; // a service can't be longer than a day
const MAX_PRICE = 999999.99; // the largest value NUMERIC(8,2) can hold

router.use(requireAuth); // every route here needs a logged-in business

// Reads and checks the service fields of a request. Returns { name, duration, price, active }, or { error }.
function readService(body) {
  const name = String(body.name || '').trim();
  const duration = Number(body.duration_minutes);
  const price = Number(body.price);
  // duration_minutes is INTEGER in the database, so 1.5 would fail there as a server error
  const isDurationValid = Number.isInteger(duration) && duration > 0 && duration <= MAX_DURATION_MINUTES;
  const isPriceValid = price >= 0 && price <= MAX_PRICE;
  if (!name || !isDurationValid || !isPriceValid) return { error: 'SERVICE_FIELDS_INVALID' };
  if (name.length > MAX_NAME_LENGTH) return { error: 'NAME_TOO_LONG' };
  if (typeof body.active !== 'boolean') return { error: 'SERVICE_ACTIVE_INVALID' };
  return { name, duration, price, active: body.active };
}

// GET /api/services - all the services of this business, active first
router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM services WHERE business_id = $1 ORDER BY active DESC, name',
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
    const service = readService({ active: true, ...req.body }); // a new service is active unless sent otherwise
    if (service.error) return res.status(400).json({ error: service.error });
    const result = await pool.query(
      `WITH new_service AS (
         INSERT INTO services (business_id, name, duration_minutes, price, active)
         VALUES ($1, $2, $3, $4, $5) RETURNING *
       ), links AS (
         INSERT INTO employee_services (employee_id, service_id)
         SELECT e.id, s.id FROM employees e JOIN new_service s ON s.business_id = e.business_id
         WHERE e.active
       )
       SELECT * FROM new_service`,
      [req.businessId, service.name, service.duration, service.price, service.active]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/services/:id - update a service, also active / hidden. Appointments already booked keep their length (end_time) and
// price, because both are saved in the appointment. Only the new name shows on them.
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'SERVICE_NOT_FOUND' });
    const service = readService(req.body);
    if (service.error) return res.status(400).json({ error: service.error });
    const result = await pool.query(
      `UPDATE services SET name = $1, duration_minutes = $2, price = $3, active = $4
       WHERE id = $5 AND business_id = $6 RETURNING *`,
      [service.name, service.duration, service.price, service.active, req.params.id, req.businessId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'SERVICE_NOT_FOUND' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
