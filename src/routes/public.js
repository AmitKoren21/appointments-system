// Public booking API: no login. Customers identify with full name + phone.
const express = require('express');
const pool = require('../db');
const { createAppointment } = require('../booking');
const { normalizePhone, isValidPhone, isValidDateTime } = require('../validation');
const router = express.Router();

// Current time as "YYYY-MM-DD HH:MM". The server runs in Israel (the student's laptop),
// so the local clock is Israel time and no time zone conversion is needed.
function nowString() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `${date} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

// Finds the business by the slug in the URL, or answers 404
async function findBusiness(slug) {
  const result = await pool.query('SELECT id, name FROM businesses WHERE slug = $1', [slug]);
  return result.rows[0];
}

// GET /api/public/:slug - business name and its services, for the booking page
router.get('/:slug', async (req, res, next) => {
  try {
    const business = await findBusiness(req.params.slug);
    if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND' });

    const services = await pool.query(
      'SELECT id, name, duration_minutes, price FROM services WHERE business_id = $1 ORDER BY name',
      [business.id]
    );
    res.json({ name: business.name, services: services.rows });
  } catch (err) { next(err); }
});

// POST /api/public/:slug/appointments - a customer books an appointment
router.post('/:slug/appointments', async (req, res, next) => {
  try {
    const business = await findBusiness(req.params.slug);
    if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND' });

    const fullName = String(req.body.full_name || '').trim();
    const phone = normalizePhone(req.body.phone);
    const { service_id, start_time, notes } = req.body;

    if (!fullName || !phone || !service_id || !start_time) {
      return res.status(400).json({ error: 'BOOKING_FIELDS_REQUIRED' });
    }
    if (!isValidPhone(phone)) return res.status(400).json({ error: 'PHONE_INVALID' });
    if (!isValidDateTime(start_time)) return res.status(400).json({ error: 'START_TIME_INVALID' });

    // No booking in the past. Both strings are "YYYY-MM-DD HH:MM", so comparing
    // them as text gives the same order as comparing the times.
    if (start_time.slice(0, 16) < nowString()) {
      return res.status(400).json({ error: 'TIME_IN_PAST' });
    }

    // The customer is saved together with the appointment, only if the time is free
    const result = await createAppointment({
      businessId: business.id,
      newCustomer: { fullName, phone },
      serviceId: service_id,
      startTime: start_time,
      notes,
    });
    if (result.error) return res.status(result.status).json({ error: result.error });

    const a = result.appointment;
    res.status(201).json({ id: a.id, start_time: a.start_time, end_time: a.end_time });
  } catch (err) { next(err); }
});

module.exports = router;
