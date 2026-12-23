// Weekly opening hours of the logged-in business
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { getOpeningHours, saveOpeningHours } = require('../openingHours');
const { isValidTime } = require('../validation');
const router = express.Router();

const MAX_WEEKDAY = 6; // 0 = Sunday ... 6 = Saturday

router.use(requireAuth); // every route here needs a logged-in business

// One open day: a real weekday, two valid times, and closing after opening.
// Both times are "HH:MM", so comparing them as text works.
function isValidDay(day) {
  return Boolean(day)
    && Number.isInteger(day.weekday) && day.weekday >= 0 && day.weekday <= MAX_WEEKDAY
    && isValidTime(day.open_time) && isValidTime(day.close_time)
    && day.open_time < day.close_time;
}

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
    const hasDuplicates = new Set(days.map((day) => day?.weekday)).size !== days.length;
    if (hasDuplicates || !days.every(isValidDay)) {
      return res.status(400).json({ error: 'OPENING_HOURS_INVALID' });
    }
    res.json(await saveOpeningHours(req.businessId, days));
  } catch (err) { next(err); }
});

module.exports = router;
