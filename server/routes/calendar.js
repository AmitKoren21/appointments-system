// Calendar of the logged-in business: appointments and blocked times of a day or a week
const express = require('express');
const { requireAuth } = require('../auth');
const { getCalendar } = require('../calendar');
const { addDays } = require('../dateTime');
const { isValidDate } = require('../validation');
const router = express.Router();

const MAX_DAYS = 7; // the longest view is a week

router.use(requireAuth); // every route here needs a logged-in business

// GET /api/calendar?from=2027-01-03&to=2027-01-09 - both dates are included
router.get('/', async (req, res, next) => {
  try {
    const { from, to } = req.query;
    if (!from || !to) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(from) || !isValidDate(to)) return res.status(400).json({ error: 'DATE_INVALID' });
    // Dates in the same format, so comparing them as text works
    if (to < from || to >= addDays(from, MAX_DAYS)) return res.status(400).json({ error: 'DATE_RANGE_INVALID' });
    res.json(await getCalendar(req.businessId, from, to));
  } catch (err) { next(err); }
});

module.exports = router;
