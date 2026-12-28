// Weekly opening hours of the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { getOpeningHours, saveOpeningHours } = require('../openingHours');
const { isValidWeek } = require('../validation');
const router = express.Router();

router.use(requireAuth); // every route here needs a logged-in business

// GET /api/opening-hours - the open days (an empty list = not set yet)
router.get('/', async (req, res, next) => {
  try {
    res.json(await getOpeningHours(pool, req.businessId));
  } catch (err) { next(err); }
});

// PUT /api/opening-hours - replace the whole week with the open days that were sent
router.put('/', async (req, res, next) => {
  try {
    const { days } = req.body;
    if (!Array.isArray(days) || days.length === 0) {
      return res.status(400).json({ error: 'OPENING_HOURS_REQUIRED' });
    }
    if (!isValidWeek(days)) {
      return res.status(400).json({ error: 'OPENING_HOURS_INVALID' });
    }
    res.json(await saveOpeningHours(req.businessId, days));
  } catch (err) { next(err); }
});

module.exports = router;
