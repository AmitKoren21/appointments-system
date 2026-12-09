// Runs schema.sql to create the tables and sample data
const fs = require('fs');
const path = require('path');
const pool = require('./db');

async function init() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Database created successfully');
  await pool.end();
}

init().catch((err) => {
  console.error('Failed to create the database:', err.message);
  process.exit(1);
});
