// Services management for the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const router = express.Router();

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
      `INSERT INTO services (business_id, name, duration_minutes, price)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.businessId, name.trim(), duration, cost]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
