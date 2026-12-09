// Services management
const express = require('express');
const pool = require('../db');
const router = express.Router();

// GET /api/services - list all services
router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM services ORDER BY name');
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/services - add a service
router.post('/', async (req, res, next) => {
  try {
    const { name, duration_minutes, price } = req.body;
    const duration = Number(duration_minutes);
    const cost = Number(price);
    if (!name || !(duration > 0) || !(cost >= 0)) {
      return res.status(400).json({ error: 'SERVICE_FIELDS_INVALID' });
    }
    const result = await pool.query(
      'INSERT INTO services (name, duration_minutes, price) VALUES ($1, $2, $3) RETURNING *',
      [name.trim(), duration, cost]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
