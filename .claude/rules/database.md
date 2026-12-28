---
paths:
  - "server/db/**/*"
  - "server/initDb.js"
  - "server/addDemo.js"
  - "server/demoBusiness.js"
  - "server/migrate.js"
  - "server/db.js"
---

# Database standards

## Schema

- The schema lives only in the migrations, `server/db/migrations/NNN_short_name.sql`, run in order by
  `pnpm db:migrate` (`server/migrate.js`). Demo data lives in `server/initDb.js` (it needs bcrypt to
  hash the demo password).
- Every schema change is a **new** file with the next number. Never edit, rename or delete a migration
  that is already merged: databases that ran it won't run it again.
- A migration must keep existing data. A new `NOT NULL` column on a table with rows needs a `DEFAULT`,
  or an `UPDATE` that fills it before `SET NOT NULL`.
- No `BEGIN` / `COMMIT` inside a migration: `migrate()` wraps all of them in one transaction.
- `IF NOT EXISTS` is only in 001 and 002, for databases older than the migrations. Don't add it to new
  files: it would hide a mistake.
- `pnpm db:init` deletes everything and runs all migrations again. Add new tables to `TABLES` in
  `server/initDb.js`, children before parents.
- When a change adds a migration, tell the user to run `pnpm db:migrate` after `git pull`.
- Table names: plural `snake_case`. Columns: `snake_case`. Primary key: `id SERIAL PRIMARY KEY`.
- Foreign keys are named `<table_singular>_id` (`employee_id`).

## Multi-tenancy

- Every table that holds business data gets
  `business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE`.
- Child tables of a business resource (e.g. `working_hours` of an employee) still reference their
  parent with `ON DELETE CASCADE`; they may skip `business_id` when the parent already carries it,
  but then every query must join to the parent to check the business.
- Uniqueness that belongs to a business is scoped to it: `UNIQUE (business_id, phone)`.

## Integrity

- Use constraints so the database protects the data even if the server has a bug:
  `NOT NULL`, `CHECK` (positive duration, valid status, `end_time > start_time`,
  `weekday BETWEEN 0 AND 6`), `UNIQUE`, foreign keys.
- Prefer a `status` column or an `active BOOLEAN` over deleting rows that appointments point to
  (employees, services), so history stays intact.
- Index columns used to filter lists or check overlaps, e.g. `(business_id, start_time)`,
  `(employee_id, start_time)`.

## Seed data

- The demo business (`demo@example.com` / `123456`, slug `demo`) always exists after `db:init`,
  with a few services, customers and employees (and working hours once that table exists),
  so the app can be shown right away.
- Seed customers' phones are stored as digits only.

- `pnpm db:demo` (`server/addDemo.js`) adds employees, customers and weeks of appointments to the demo
  business. It must never delete or update a row, or touch another business: the user's database also
  holds a real business.

## After a schema change

Update `docs/DATABASE.md`, the seed in `server/initDb.js`, and the ERD in the proposal if the
tables or relationships changed.
