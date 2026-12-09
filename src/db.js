// PostgreSQL database connection
require('dotenv').config();
const { Pool, types } = require('pg');

// Return TIMESTAMP columns as plain text ("2026-12-04 10:00:00")
// so they don't shift because of time zones when sent to the browser
types.setTypeParser(1114, (value) => value);

// Pool = a set of connections opened once and reused
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = pool;
