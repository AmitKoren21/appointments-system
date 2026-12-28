// Deletes everything, recreates the tables with the migrations and adds a demo business with sample data
const bcrypt = require('bcryptjs');
const pool = require('./db');
const { BCRYPT_ROUNDS } = require('./auth');
const { migrate } = require('./migrate');
const { DEMO_SLUG, DEMO_EMAIL, MAYA, RON, addOpeningHours, addEmployee } = require('./demoBusiness');

const DEMO_PASSWORD = '123456';
// Children before parents. schema_migrations is dropped too, so all migrations run again.
const TABLES = [
  'appointments', 'employee_services', 'working_hours', 'days_off', 'breaks', 'employees', 'services',
  'customers', 'opening_hours', 'businesses', 'rate_limits', 'schema_migrations',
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
    ['מספרת דוגמה', DEMO_SLUG, DEMO_EMAIL, passwordHash]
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

  // Maya gives all the services in all the opening hours; Ron only haircuts, Sunday-Wednesday 12:00-19:00
  await addEmployee(pool, businessId, MAYA);
  await addEmployee(pool, businessId, RON);
  await addOpeningHours(pool, businessId);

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
