// Reports of the logged-in business
const express = require('express');
const { requireAuth } = require('../auth');
const { addDays } = require('../dateTime');
const { getReports } = require('../reports');
const { isValidDate } = require('../validation');
const router = express.Router();

const MAX_DAYS = 366; // a year, also a leap year

router.use(requireAuth); // every route here needs a logged-in business

// GET /api/reports?from=2027-01-01&to=2027-01-31 - both dates are included
router.get('/', async (req, res, next) => {
  try {
    const { from, to } = req.query;
    if (!from || !to) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(from) || !isValidDate(to)) return res.status(400).json({ error: 'DATE_INVALID' });
    // Dates in the same format, so comparing them as text works
    if (to < from || to >= addDays(from, MAX_DAYS)) return res.status(400).json({ error: 'REPORT_RANGE_INVALID' });
    res.json(await getReports(req.businessId, from, to));
  } catch (err) { next(err); }
});

module.exports = router;
