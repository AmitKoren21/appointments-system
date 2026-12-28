// Employees of a business: read the list (with services, working hours, days off and breaks), and save an employee together with the services they give
const pool = require('./db');
const { getBreaks } = require('./breaks');
const { getDaysOff, getWorkingHours } = require('./workingHours');

// The employees of the business, each with:
//   service_ids   - the ids of the services they give
//   working_hours - their own weekly hours (empty = works in all the opening hours)
//   days_off      - dates from today on
//   breaks        - weekly breaks, and one-time breaks from today on
// The hours, days off and breaks are read for all the employees together (4 queries, not 3 per employee).
// The LEFT JOIN keeps employees with no services; FILTER gives them an empty list instead of [null].
// db: the pool, or the client of an open transaction.
async function getEmployees(db, businessId) {
  const result = await db.query(
    `SELECT e.id, e.full_name, e.active,
            COALESCE(array_agg(es.service_id) FILTER (WHERE es.service_id IS NOT NULL), '{}') AS service_ids
     FROM employees e
     LEFT JOIN employee_services es ON es.employee_id = e.id
     WHERE e.business_id = $1
     GROUP BY e.id
     ORDER BY e.active DESC, e.full_name`,
    [businessId]
  );
  const workingHours = await getWorkingHours(db, businessId);
  const daysOff = await getDaysOff(db, businessId);
  const breaks = await getBreaks(db, businessId);
  const withoutEmployeeId = ({ employee_id, ...row }) => row;
  return result.rows.map((employee) => ({
    ...employee,
    working_hours: workingHours.filter((w) => w.employee_id === employee.id).map(withoutEmployeeId),
    days_off: daysOff.filter((d) => d.employee_id === employee.id).map(withoutEmployeeId),
    breaks: breaks.filter((b) => b.employee_id === employee.id).map(withoutEmployeeId),
  }));
}

// Adds the employee, or updates the existing one if there is an employeeId.
// Returns the id, or null if this business has no such employee.
async function writeEmployee(client, businessId, employeeId, { fullName, active }) {
  const result = employeeId
    ? await client.query(
      'UPDATE employees SET full_name = $1, active = $2 WHERE id = $3 AND business_id = $4 RETURNING id',
      [fullName, active, employeeId, businessId]
    )
    : await client.query(
      'INSERT INTO employees (full_name, active, business_id) VALUES ($1, $2, $3) RETURNING id',
      [fullName, active, businessId]
    );
  return result.rowCount === 0 ? null : result.rows[0].id;
}

// Replaces the services of the employee. Only services of this business are inserted, so if fewer rows
// were added than ids sent, one of the ids isn't ours. Returns false in that case.
async function replaceServices(client, businessId, employeeId, serviceIds) {
  await client.query('DELETE FROM employee_services WHERE employee_id = $1', [employeeId]);
  const result = await client.query(
    `INSERT INTO employee_services (employee_id, service_id)
     SELECT $1, id FROM services WHERE business_id = $2 AND id = ANY($3::int[])`,
    [employeeId, businessId, serviceIds]
  );
  return result.rowCount === serviceIds.length;
}

// Saves an employee and their services in one transaction, so a failure can't save only half.
// employeeId: null = a new employee. serviceIds: valid ids without repeats, checked by the route.
// Returns { employee } on success, or { error, status } if it can't be saved.
async function saveEmployee(businessId, employeeId, { fullName, active, serviceIds }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const savedId = await writeEmployee(client, businessId, employeeId, { fullName, active });
    if (savedId === null) {
      await client.query('ROLLBACK');
      return { status: 404, error: 'EMPLOYEE_NOT_FOUND' };
    }
    if (!(await replaceServices(client, businessId, savedId, serviceIds))) {
      await client.query('ROLLBACK');
      return { status: 404, error: 'SERVICE_NOT_FOUND' };
    }
    await client.query('COMMIT');
    return { employee: { id: savedId, full_name: fullName, active, service_ids: serviceIds } };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { getEmployees, saveEmployee };
