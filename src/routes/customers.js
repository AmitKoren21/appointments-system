// Customers management for the logged-in business: list, search, add, update and delete
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const {
  MAX_NAME_LENGTH, MAX_EMAIL_LENGTH, isValidId, normalizePhone, isValidPhone,
} = require('../validation');
const router = express.Router();

router.use(requireAuth); // every route here needs a logged-in business

// Reads and checks the customer fields from the request body
function readCustomer(body) {
  const full_name = String(body.full_name || '').trim();
  const phone = normalizePhone(body.phone);
  const email = String(body.email || '').trim() || null;
  if (!full_name || !phone) return { error: 'CUSTOMER_FIELDS_REQUIRED' };
  if (full_name.length > MAX_NAME_LENGTH) return { error: 'NAME_TOO_LONG' };
  if (!isValidPhone(phone)) return { error: 'PHONE_INVALID' };
  if (email && email.length > MAX_EMAIL_LENGTH) return { error: 'EMAIL_TOO_LONG' };
  return { full_name, phone, email };
}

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
