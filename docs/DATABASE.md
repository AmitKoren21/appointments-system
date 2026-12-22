# Database

PostgreSQL. The tables are defined by the migrations in `server/db/migrations/`. This file describes the
result after all of them ran.

## Migrations

A migration is a numbered SQL file with one change to the tables (`002_opening_hours.sql`). The table
`schema_migrations` in each database remembers which files already ran there.

- `pnpm db:migrate` (`server/migrate.js`) runs only the files that haven't run yet, in order, and keeps
  the data. Everything runs in one transaction: if one file fails, nothing changes.
- `pnpm db:init` (`server/initDb.js`) **deletes everything**, runs all the migrations and adds a demo
  business.
- A database created before the migrations needs nothing special: 001 and 002 use `IF NOT EXISTS`, so
  they skip the tables it already has.

To change the tables:

1. Add a file with the next number, e.g. `003_employees.sql`, with the `CREATE TABLE` / `ALTER TABLE`.
2. Run `pnpm db:migrate`.
3. Add a new table to `TABLES` in `server/initDb.js`, and update this file.

Never change a file that already ran: databases that ran it won't run it again. Add a new one instead.

## Tables

```
businesses 1 ──< opening_hours
           1 ──< services
           1 ──< customers 1 ──< appointments >── 1 services
           1 ──< appointments
```

### businesses
The only users who log in.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| name | VARCHAR(100) | shown on the booking page |
| slug | VARCHAR(30) UNIQUE | booking link `/book/<slug>` |
| email | VARCHAR(100) UNIQUE | login, stored lowercase |
| password_hash | VARCHAR(100) | bcrypt hash, never the password |
| created_at | TIMESTAMP | |

### opening_hours
Weekly hours, one row per open day. A day without a row is closed; a business with no rows at all
hasn't set its hours yet, so its bookings aren't limited.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| business_id | FK → businesses | ON DELETE CASCADE |
| weekday | SMALLINT | 0-6, 0 = Sunday |
| open_time | TIME | |
| close_time | TIME | CHECK close > open |
| | UNIQUE (business_id, weekday) | one range per day |

### customers
No login; identified by phone within a business.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| business_id | FK → businesses | ON DELETE CASCADE |
| full_name | VARCHAR(100) | updated to the latest name on each public booking |
| phone | VARCHAR(20) | digits only (`0501234567`) |
| email | VARCHAR(100) | optional |
| | UNIQUE (business_id, phone) | the same person can be a customer of several businesses |

### services
| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| business_id | FK → businesses | |
| name | VARCHAR(100) | |
| duration_minutes | INTEGER | CHECK > 0 |
| price | NUMERIC(8,2) | CHECK >= 0 |

### appointments
| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| business_id | FK → businesses | |
| customer_id | FK → customers | ON DELETE CASCADE |
| service_id | FK → services | |
| start_time | TIMESTAMP | no time zone |
| end_time | TIMESTAMP | start_time + service duration; CHECK end > start |
| status | VARCHAR(20) | `scheduled` or `cancelled` |
| notes | TEXT | optional |

Index: `(business_id, start_time)` for the daily list and the overlap check.

### schema_migrations
Written by `server/migrate.js`. The only table that isn't part of the app's data.

| Column | Type | Notes |
| --- | --- | --- |
| name | VARCHAR(100) PK | file name, e.g. `002_opening_hours.sql` |
| applied_at | TIMESTAMP | when it ran |

## Demo data (`server/initDb.js`)

- Business "מספרת דוגמה", slug `demo`, login `demo@example.com` / `123456`
- 4 services and 2 customers
- Open Sunday-Thursday 09:00-19:00 and Friday 09:00-14:00

## Notes

- `server/db.js` makes `pg` return `TIMESTAMP` columns as plain text so times don't shift by time zone
  when sent to the browser.
- Booking writes run inside a transaction with `pg_advisory_xact_lock(business_id)`;
  see `docs/ARCHITECTURE.md`.
