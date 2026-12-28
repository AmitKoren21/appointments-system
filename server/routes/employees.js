// Employees management for the logged-in business: list, add and update (also active / inactive)
const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth');
const { getEmployees, saveEmployee } = require('../employees');
const { MAX_NAME_LENGTH, isValidId } = require('../validation');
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

// GET /api/employees - all employees, active first, each with the ids of their services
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

module.exports = router;
