// Public booking API: no login. Customers identify with full name + phone.
const express = require('express');
const pool = require('../db');
const { createAppointment } = require('../booking');
const { getEmployees } = require('../employees');
const { getOpeningHours } = require('../openingHours');
const { findAvailableSlots } = require('../slots');
const {
  MAX_NAME_LENGTH, MAX_NOTES_LENGTH, isValidId, normalizePhone, isValidPhone, isValidDate, isValidDateTime,
} = require('../validation');
const router = express.Router();

// Finds the business by the slug in the URL, or answers 404
async function findBusiness(slug) {
  const result = await pool.query('SELECT id, name FROM businesses WHERE slug = $1', [slug]);
  return result.rows[0];
}

// GET /api/public/:slug - business name, active services, active employees (with their hours and days off)
// and opening hours, for the booking page. A service that no active employee gives can't be booked, so it isn't sent.
router.get('/:slug', async (req, res, next) => {
  try {
    const business = await findBusiness(req.params.slug);
    if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND' });

    const allServices = await pool.query(
      'SELECT id, name, duration_minutes, price FROM services WHERE business_id = $1 AND active ORDER BY name',
      [business.id]
    );
    const allEmployees = await getEmployees(pool, business.id);
    const employees = allEmployees
      .filter((e) => e.active)
      .map(({ id, full_name, service_ids, working_hours, days_off }) => ({
        id, full_name, service_ids, working_hours, days_off: days_off.map((d) => d.day), // dates only
      }));
    const services = allServices.rows.filter((s) => employees.some((e) => e.service_ids.includes(s.id)));
    const openingHours = await getOpeningHours(pool, business.id);
    res.json({ name: business.name, services, employees, opening_hours: openingHours });
  } catch (err) { next(err); }
});

// GET /api/public/:slug/slots?service_id=1&date=2027-01-05 - the free start times for a service on a date,
// per employee. It returns only times, nothing about the appointments that take the other times.
router.get('/:slug/slots', async (req, res, next) => {
  try {
    const business = await findBusiness(req.params.slug);
    if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND' });

    const { service_id, date } = req.query;
    if (!isValidId(service_id)) return res.status(400).json({ error: 'SERVICE_ID_INVALID' });
    if (!date) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'DATE_INVALID' });

    const result = await findAvailableSlots(business.id, service_id, date);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.employees);
  } catch (err) { next(err); }
});

// POST /api/public/:slug/appointments - a customer books an appointment
router.post('/:slug/appointments', async (req, res, next) => {
  try {
    const business = await findBusiness(req.params.slug);
    if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND' });

    const fullName = String(req.body.full_name || '').trim();
    const phone = normalizePhone(req.body.phone);
    const notes = String(req.body.notes || '').trim();
    const { service_id, employee_id, start_time } = req.body;

    if (!fullName || !phone || !service_id || !employee_id || !start_time) {
      return res.status(400).json({ error: 'BOOKING_FIELDS_REQUIRED' });
    }
    if (fullName.length > MAX_NAME_LENGTH) return res.status(400).json({ error: 'NAME_TOO_LONG' });
    if (!isValidPhone(phone)) return res.status(400).json({ error: 'PHONE_INVALID' });
    if (!isValidId(service_id)) return res.status(400).json({ error: 'SERVICE_ID_INVALID' });
    if (!isValidId(employee_id)) return res.status(400).json({ error: 'EMPLOYEE_ID_INVALID' });
    if (!isValidDateTime(start_time)) return res.status(400).json({ error: 'START_TIME_INVALID' });
    if (notes.length > MAX_NOTES_LENGTH) return res.status(400).json({ error: 'NOTES_TOO_LONG' });

    // The customer is saved together with the appointment, only if the time is free
    const result = await createAppointment({
      businessId: business.id,
      employeeId: employee_id,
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
