// Updates the database structure without deleting data: runs the migrations that haven't run yet
const fs = require('fs');
const path = require('path');
const pool = require('./db');

const MIGRATIONS_DIR = path.join(__dirname, 'db', 'migrations');

// The migration files in the order they must run (the number at the start of the name sets it)
function listMigrationFiles() {
  return fs.readdirSync(MIGRATIONS_DIR).filter((name) => name.endsWith('.sql')).sort();
}

// Runs one migration file and records its name, so it never runs again
async function runMigration(client, name) {
  console.log(`Running ${name}`);
  const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8');
  await client.query(sql);
  await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
}

// Migrations algorithm
// Idea: every change to the tables is a numbered SQL file, and the table schema_migrations remembers
//   which files already ran. The files that are missing from it are the ones to run now.
// Steps: 1. open a transaction and create schema_migrations if this is the first time
//        2. lock it, so two runs at the same moment can't apply the same file twice
//        3. read the names that already ran, and run every other file in order
//        4. COMMIT. If any file fails, ROLLBACK cancels all of them and the database stays as it was
// Complexity: O(n) where n = number of migration files (a Set finds each name in O(1)),
//   plus the time of the SQL commands themselves.
// Returns the names of the files that ran now.
async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name       VARCHAR(100) PRIMARY KEY,
         applied_at TIMESTAMP NOT NULL DEFAULT NOW()
       )`
    );
    await client.query('LOCK TABLE schema_migrations IN EXCLUSIVE MODE');

    const applied = await client.query('SELECT name FROM schema_migrations');
    const appliedNames = new Set(applied.rows.map((row) => row.name));
    const pending = listMigrationFiles().filter((name) => !appliedNames.has(name));
    for (const name of pending) await runMigration(client, name);

    await client.query('COMMIT');
    return pending;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// The pnpm db:migrate command
async function main() {
  const applied = await migrate();
  console.log(applied.length === 0 ? 'Database is already up to date' : 'Database updated successfully');
  await pool.end();
}

// Run only when started from the command line, not when initDb.js imports migrate()
if (require.main === module) {
  main().catch((err) => {
    console.error('Migration failed, nothing was changed:', err.message);
    process.exit(1);
  });
}

module.exports = { migrate };
