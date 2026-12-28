// Customers management for the logged-in business: list, search, add, update, delete and appointment history
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { isValidId, readCustomer } = require('../validation');
const router = express.Router();

router.use(requireAuth); // every route here needs a logged-in business

// GET /api/customers?search=...  - list customers (search by name or phone)
router.get('/', async (req, res, next) => {
  try {
    const search = `%${req.query.search || ''}%`;
    const result = await pool.query(
      `SELECT * FROM customers
       WHERE business_id = $1 AND (full_name ILIKE $2 OR phone ILIKE $2)
       ORDER BY full_name`,
      [req.businessId, search]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/customers - add a new customer
router.post('/', async (req, res, next) => {
  try {
    const c = readCustomer(req.body);
    if (c.error) return res.status(400).json({ error: c.error });
    const result = await pool.query(
      `INSERT INTO customers (business_id, full_name, phone, email)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.businessId, c.full_name, c.phone, c.email]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') { // UNIQUE violation - phone already exists in this business
      return res.status(409).json({ error: 'PHONE_EXISTS' });
    }
    next(err);
  }
});

// PUT /api/customers/:id - update a customer
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    const c = readCustomer(req.body);
    if (c.error) return res.status(400).json({ error: c.error });
    const result = await pool.query(
      `UPDATE customers SET full_name = $1, phone = $2, email = $3
       WHERE id = $4 AND business_id = $5 RETURNING *`,
      [c.full_name, c.phone, c.email, req.params.id, req.businessId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'PHONE_EXISTS' });
    }
    next(err);
  }
});

// GET /api/customers/:id/appointments - the appointment history of a customer, newest first, also cancelled ones
router.get('/:id/appointments', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    const customer = await pool.query(
      'SELECT id FROM customers WHERE id = $1 AND business_id = $2',
      [req.params.id, req.businessId]
    );
    if (customer.rowCount === 0) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    const result = await pool.query(
      `SELECT a.id, a.start_time, a.end_time, a.status, a.notes, a.price,
              s.name AS service_name, e.full_name AS employee_name
       FROM appointments a
       JOIN services  s ON s.id = a.service_id
       JOIN employees e ON e.id = a.employee_id
       WHERE a.customer_id = $1 AND a.business_id = $2
       ORDER BY a.start_time DESC, a.id DESC`,
      [req.params.id, req.businessId]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// DELETE /api/customers/:id - delete a customer (their appointments are deleted too)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    const result = await pool.query(
      'DELETE FROM customers WHERE id = $1 AND business_id = $2',
      [req.params.id, req.businessId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
