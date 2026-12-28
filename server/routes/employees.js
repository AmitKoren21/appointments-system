// Employees management for the logged-in business: list, add, update (also active / inactive),
// working hours, days off and breaks
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { addBreak, deleteBreak } = require('../breaks');
const { getEmployees, saveEmployee } = require('../employees');
const { saveWorkingHours, addDayOff, deleteDayOff } = require('../workingHours');
const {
  MAX_NAME_LENGTH, isValidId, isValidDate, isValidTime, isValidWeek, isValidWeekdays,
} = require('../validation');
const router = express.Router();

router.use(requireAuth); // every route here needs a logged-in business

// Reads and checks the employee fields from the request body
function readEmployee(body) {
  const fullName = String(body.full_name || '').trim();
  const { active, service_ids } = body;
  if (!fullName) return { error: 'EMPLOYEE_NAME_REQUIRED' };
  if (fullName.length > MAX_NAME_LENGTH) return { error: 'NAME_TOO_LONG' };
  if (typeof active !== 'boolean') return { error: 'EMPLOYEE_ACTIVE_INVALID' };
  if (!Array.isArray(service_ids) || !service_ids.every(isValidId)) return { error: 'SERVICE_ID_INVALID' };
  const serviceIds = [...new Set(service_ids.map(Number))]; // a Set removes repeated ids
  return { fullName, active, serviceIds };
}

// Reads and checks a break from the request body: every week on some weekdays, or once on a day.
// A break has either weekdays or a day; if a day was sent, the weekdays are ignored.
function readBreak({ weekdays, day, start_time, end_time }) {
  if (day === undefined && !isValidWeekdays(weekdays)) return { error: 'BREAK_WEEKDAYS_INVALID' };
  if (day !== undefined && !day) return { error: 'DATE_REQUIRED' };
  if (day && !isValidDate(day)) return { error: 'DATE_INVALID' };
  if (!start_time || !end_time) return { error: 'BREAK_HOURS_REQUIRED' };
  // Both times are "HH:MM", so comparing them as text works
  if (!isValidTime(start_time) || !isValidTime(end_time) || start_time >= end_time) return { error: 'BREAK_HOURS_INVALID' };
  return { weekdays: day ? [] : weekdays, day: day || null, startTime: start_time, endTime: end_time };
}

// GET /api/employees - all employees, active first, each with their services, hours, days off and breaks
router.get('/', async (req, res, next) => {
  try {
    res.json(await getEmployees(pool, req.businessId));
  } catch (err) { next(err); }
});

// POST /api/employees - add an employee
router.post('/', async (req, res, next) => {
  try {
    const fields = readEmployee({ active: true, ...req.body }); // a new employee is active unless sent otherwise
    if (fields.error) return res.status(400).json({ error: fields.error });
    const result = await saveEmployee(req.businessId, null, fields);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.employee);
  } catch (err) { next(err); }
});

// PUT /api/employees/:id - update the name, the services, and active / inactive
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
    const fields = readEmployee(req.body);
    if (fields.error) return res.status(400).json({ error: fields.error });
    const result = await saveEmployee(req.businessId, req.params.id, fields);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.employee);
  } catch (err) { next(err); }
});

// PUT /api/employees/:id/working-hours - replace the whole week with the working days that were sent
router.put('/:id/working-hours', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
    const { days } = req.body;
    if (!Array.isArray(days) || days.length === 0) {
      return res.status(400).json({ error: 'WORKING_HOURS_REQUIRED' });
    }
    if (!isValidWeek(days)) return res.status(400).json({ error: 'WORKING_HOURS_INVALID' });
    const result = await saveWorkingHours(req.businessId, req.params.id, days);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.days);
  } catch (err) { next(err); }
});

// DELETE /api/employees/:id/working-hours - back to working in all the opening hours
router.delete('/:id/working-hours', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
    const result = await saveWorkingHours(req.businessId, req.params.id, []);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(204).end();
  } catch (err) { next(err); }
});

// POST /api/employees/:id/days-off - add one date on which the employee doesn't work
router.post('/:id/days-off', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
    const { day } = req.body;
    if (!day) return res.status(400).json({ error: 'DATE_REQUIRED' });
    if (!isValidDate(day)) return res.status(400).json({ error: 'DATE_INVALID' });
    const result = await addDayOff(req.businessId, req.params.id, day);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.dayOff);
  } catch (err) { next(err); }
});

// DELETE /api/employees/:id/days-off/:dayOffId - the employee works on that date again
router.delete('/:id/days-off/:dayOffId', async (req, res, next) => {
  try {
    const { id, dayOffId } = req.params;
    const wasDeleted = isValidId(id) && isValidId(dayOffId) && (await deleteDayOff(req.businessId, id, dayOffId));
    if (!wasDeleted) return res.status(404).json({ error: 'DAY_OFF_NOT_FOUND' });
    res.status(204).end();
  } catch (err) { next(err); }
});

// POST /api/employees/:id/breaks - add a break, every week or on one date
router.post('/:id/breaks', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(404).json({ error: 'EMPLOYEE_NOT_FOUND' });
    const newBreak = readBreak(req.body);
    if (newBreak.error) return res.status(400).json({ error: newBreak.error });
    const result = await addBreak(req.businessId, req.params.id, newBreak);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.breaks);
  } catch (err) { next(err); }
});

// DELETE /api/employees/:id/breaks/:breakId - the employee can be booked at that time again
router.delete('/:id/breaks/:breakId', async (req, res, next) => {
  try {
    const { id, breakId } = req.params;
    const wasDeleted = isValidId(id) && isValidId(breakId) && (await deleteBreak(req.businessId, id, breakId));
    if (!wasDeleted) return res.status(404).json({ error: 'BREAK_NOT_FOUND' });
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
