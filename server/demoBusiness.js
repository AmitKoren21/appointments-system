// The demo business: who it is, and its opening hours and employees. Shared by initDb.js and addDemo.js.

const DEMO_SLUG = 'demo';
const DEMO_EMAIL = 'demo@example.com';

// services: the names of the services the employee gives, null = all of them.
// hours: the working days and times, null = no hours of their own, works in all the opening hours.
const MAYA = { fullName: 'מאיה אברהם', services: null, hours: null };
const RON = {
  fullName: 'רון ביטון',
  services: ['תספורת נשים', 'תספורת גברים'],
  hours: { weekdays: [0, 1, 2, 3], open: '12:00', close: '19:00' },
};
const NOA = {
  fullName: 'נועה שלו',
  services: ['צבע', 'פן'],
  hours: { weekdays: [1, 2, 3, 4, 5], open: '09:00', close: '14:00' },
};

// Opens the business Sunday-Thursday 09:00-19:00 and Friday 09:00-14:00, closed on Saturday
async function addOpeningHours(db, businessId) {
  await db.query(
    `INSERT INTO opening_hours (business_id, weekday, open_time, close_time) VALUES
       ($1, 0, '09:00', '19:00'),
       ($1, 1, '09:00', '19:00'),
       ($1, 2, '09:00', '19:00'),
       ($1, 3, '09:00', '19:00'),
       ($1, 4, '09:00', '19:00'),
       ($1, 5, '09:00', '14:00')`,
    [businessId]
  );
}

// Adds one of the employees above with their services and working hours.
// db: the pool, or the client of an open transaction.
async function addEmployee(db, businessId, { fullName, services, hours }) {
  const result = await db.query(
    'INSERT INTO employees (business_id, full_name) VALUES ($1, $2) RETURNING id',
    [businessId, fullName]
  );
  const employeeId = result.rows[0].id;

  await db.query(
    `INSERT INTO employee_services (employee_id, service_id)
     SELECT $1, id FROM services
     WHERE business_id = $2 AND ($3::text[] IS NULL OR name = ANY($3::text[]))`,
    [employeeId, businessId, services]
  );
  if (!hours) return;
  // unnest turns the array of weekdays into rows, one per working day
  await db.query(
    `INSERT INTO working_hours (employee_id, weekday, open_time, close_time)
     SELECT $1, weekday, $3::time, $4::time FROM unnest($2::int[]) AS weekday`,
    [employeeId, hours.weekdays, hours.open, hours.close]
  );
}

module.exports = { DEMO_SLUG, DEMO_EMAIL, MAYA, RON, NOA, addOpeningHours, addEmployee };
