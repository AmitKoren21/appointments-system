// Customers management: list, search, add, update and delete
const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/customers?search=...  - list customers (search by name or phone)
router.get('/', async (req, res, next) => {
  try {
    const search = `%${req.query.search || ''}%`;
    const result = await pool.query(
      `SELECT * FROM customers
       WHERE full_name ILIKE $1 OR phone ILIKE $1
       ORDER BY full_name`,
      [search]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/customers - add a new customer
router.post('/', async (req, res, next) => {
  try {
    const { full_name, phone, email } = req.body;
    if (!full_name || !phone) {
      return res.status(400).json({ error: 'CUSTOMER_FIELDS_REQUIRED' });
    }
    const result = await pool.query(
      'INSERT INTO customers (full_name, phone, email) VALUES ($1, $2, $3) RETURNING *',
      [full_name.trim(), phone.trim(), email || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') { // UNIQUE violation - phone already exists
      return res.status(409).json({ error: 'PHONE_EXISTS' });
    }
    next(err);
  }
});

// PUT /api/customers/:id - update a customer
router.put('/:id', async (req, res, next) => {
  try {
    const { full_name, phone, email } = req.body;
    if (!full_name || !phone) {
      return res.status(400).json({ error: 'CUSTOMER_FIELDS_REQUIRED' });
    }
    const result = await pool.query(
      'UPDATE customers SET full_name = $1, phone = $2, email = $3 WHERE id = $4 RETURNING *',
      [full_name.trim(), phone.trim(), email || null, req.params.id]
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
    const result = await pool.query('DELETE FROM customers WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
