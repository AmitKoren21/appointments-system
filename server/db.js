// PostgreSQL database connection
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') }); // server/.env
const { Pool, types } = require('pg');

// Return TIMESTAMP columns as plain text ("2026-12-04 10:00:00")
// so they don't shift because of time zones when sent to the browser
types.setTypeParser(1114, (value) => value);

// Pool = a set of connections opened once and reused
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// A connection that waits in the pool can be cut from the other side (Neon goes to sleep, the network drops).
// The pool replaces it by itself, but without this listener Node would stop the whole server.
pool.on('error', (err) => console.error('Idle database connection closed:', err.message));

module.exports = pool;
