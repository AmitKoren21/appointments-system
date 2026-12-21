---
paths:
  - "server/db/**/*"
  - "server/initDb.js"
  - "server/db.js"
---

# Database standards

## Schema

- The schema lives only in `server/db/schema.sql`. Demo data lives in `server/initDb.js` (it needs bcrypt to
  hash the demo password).
- `pnpm db:init` drops and recreates everything. There are no migrations, so warn the user that a
  schema change means running `db:init` and losing local data.
- Add new tables to the `DROP TABLE IF EXISTS` list at the top, children before parents.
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
  with a few services and customers (and employees and working hours once those tables exist),
  so the app can be shown right away.
- Seed customers' phones are stored as digits only.

## After a schema change

Update `docs/DATABASE.md`, the seed in `server/initDb.js`, and the ERD in the proposal if the
tables or relationships changed.
