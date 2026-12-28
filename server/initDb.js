// Deletes everything, recreates the tables with the migrations and adds a demo business with sample data
const bcrypt = require('bcryptjs');
const pool = require('./db');
const { BCRYPT_ROUNDS } = require('./auth');
const { migrate } = require('./migrate');

const DEMO_EMAIL = 'demo@example.com';
const DEMO_PASSWORD = '123456';
// Children before parents. schema_migrations is dropped too, so all migrations run again.
const TABLES = [
  'appointments', 'employee_services', 'working_hours', 'days_off', 'employees', 'services', 'customers',
  'opening_hours', 'businesses', 'schema_migrations',
];

// Drops and recreates all tables, then adds the demo business with services, employees and their hours,
// opening hours and customers
async function init() {
  await pool.query(`DROP TABLE IF EXISTS ${TABLES.join(', ')}`);
  await migrate();

  // Demo business (passwords are never stored as plain text, only as a hash)
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS);
  const business = await pool.query(
    `INSERT INTO businesses (name, slug, email, password_hash)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    ['מספרת דוגמה', 'demo', DEMO_EMAIL, passwordHash]
  );
  const businessId = business.rows[0].id;

  await pool.query(
    `INSERT INTO services (business_id, name, duration_minutes, price) VALUES
       ($1, 'תספורת נשים', 45, 120),
       ($1, 'תספורת גברים', 30, 70),
       ($1, 'צבע', 90, 250),
       ($1, 'פן', 30, 80)`,
    [businessId]
  );

  await pool.query(
    `INSERT INTO employees (business_id, full_name) VALUES
       ($1, 'מאיה אברהם'),
       ($1, 'רון ביטון')`,
    [businessId]
  );
  // Maya gives all the services, Ron only haircuts
  await pool.query(
    `INSERT INTO employee_services (employee_id, service_id)
     SELECT e.id, s.id FROM employees e JOIN services s ON s.business_id = e.business_id
     WHERE e.business_id = $1 AND (e.full_name = 'מאיה אברהם' OR s.name LIKE 'תספורת%')`,
    [businessId]
  );

  // Open Sunday-Thursday 09:00-19:00 and Friday 09:00-14:00, closed on Saturday
  await pool.query(
    `INSERT INTO opening_hours (business_id, weekday, open_time, close_time) VALUES
       ($1, 0, '09:00', '19:00'),
       ($1, 1, '09:00', '19:00'),
       ($1, 2, '09:00', '19:00'),
       ($1, 3, '09:00', '19:00'),
       ($1, 4, '09:00', '19:00'),
       ($1, 5, '09:00', '14:00')`,
    [businessId]
  );

  // Ron works Sunday-Wednesday 12:00-19:00. Maya has no hours of her own: she works in all the opening hours.
  await pool.query(
    `INSERT INTO working_hours (employee_id, weekday, open_time, close_time)
     SELECT e.id, weekday, '12:00', '19:00' FROM employees e, generate_series(0, 3) AS weekday
     WHERE e.business_id = $1 AND e.full_name = 'רון ביטון'`,
    [businessId]
  );

  await pool.query(
    `INSERT INTO customers (business_id, full_name, phone, email) VALUES
       ($1, 'דנה כהן', '0501234567', 'dana@example.com'),
       ($1, 'יוסי לוי', '0527654321', NULL)`,
    [businessId]
  );

  console.log('Database created successfully');
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD} (booking page: /book/demo)`);
  await pool.end();
}

init().catch((err) => {
  console.error('Failed to create the database:', err.message);
  process.exit(1);
});
