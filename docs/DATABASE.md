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

1. Add a file with the next number, e.g. `008_short_name.sql`, with the `CREATE TABLE` / `ALTER TABLE`.
2. Run `pnpm db:migrate`.
3. Add a new table to `TABLES` in `server/initDb.js`, and update this file.

Never change a file that already ran: databases that ran it won't run it again. Add a new one instead.

## Tables

```
businesses 1 ──< opening_hours
           1 ──< services  1 ──< employee_services >── 1 employees
           1 ──< employees 1 ──< appointments
                           1 ──< working_hours
                           1 ──< days_off
                           1 ──< breaks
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
| active | BOOLEAN | default TRUE; FALSE = hidden, no new bookings. Services are never deleted |

Migration 008 added `active`; all the existing services stayed active.

### employees
No login. Each employee has their own calendar.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| business_id | FK → businesses | ON DELETE CASCADE |
| full_name | VARCHAR(100) | |
| active | BOOLEAN | default TRUE; FALSE = no new bookings. Employees are never deleted |

Index: `(business_id)` for the list. Migration 003 gave every business that already existed a first
employee, named after the business, with all its services and all its appointments.

### employee_services
Which employee gives which service (many to many).

| Column | Type | Notes |
| --- | --- | --- |
| employee_id | FK → employees | ON DELETE CASCADE |
| service_id | FK → services | ON DELETE CASCADE |
| | PRIMARY KEY (employee_id, service_id) | the same pair can't repeat |

### working_hours
Weekly hours of one employee, in the same shape as `opening_hours`: one row per working day, and a day
without a row is a day they don't work. An employee with no rows at all has no hours of their own and
works in all the opening hours. `business_id` isn't here: the employee carries it.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| employee_id | FK → employees | ON DELETE CASCADE |
| weekday | SMALLINT | 0-6, 0 = Sunday |
| open_time | TIME | start of the working day |
| close_time | TIME | CHECK close > open |
| | UNIQUE (employee_id, weekday) | one range per day; also the index for the lookup |

### days_off
Specific dates on which an employee doesn't work, one row per date.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| employee_id | FK → employees | ON DELETE CASCADE |
| day | DATE | |
| | UNIQUE (employee_id, day) | the same date can't be added twice |

### breaks
Hours inside the working day in which an employee can't be booked. One table for both kinds: a weekly break has a
`weekday` (one row per weekday), a one-time break has a `day`.

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| employee_id | FK → employees | ON DELETE CASCADE |
| weekday | SMALLINT | 0-6, 0 = Sunday; NULL for a one-time break |
| day | DATE | NULL for a weekly break |
| start_time | TIME | |
| end_time | TIME | CHECK end > start |
| | CHECK ((weekday IS NULL) <> (day IS NULL)) | exactly one of the two is set |

Index: `(employee_id)`. Migration 005 creates the table empty, so existing employees and appointments don't change.

### appointments
| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| business_id | FK → businesses | |
| customer_id | FK → customers | ON DELETE CASCADE |
| service_id | FK → services | |
| employee_id | FK → employees | NOT NULL; whose calendar it is in |
| start_time | TIMESTAMP | no time zone |
| end_time | TIMESTAMP | start_time + service duration when booked; CHECK end > start |
| price | NUMERIC(8,2) | NOT NULL; the service's price when booked, CHECK >= 0 |
| status | VARCHAR(20) | `scheduled` or `cancelled` |
| notes | TEXT | optional |

Indexes: `(business_id, start_time)` for the daily list, `(employee_id, start_time)` for the overlap check,
`(customer_id, start_time)` for a customer's history.

The length and price are saved in the appointment, so editing a service doesn't change appointments already booked.
Migration 006 added `price` and filled it for the existing appointments with the price of their service at that moment.

### rate_limits
Counters of recent login and sign up attempts. Not connected to the other tables. The package
`rate-limiter-flexible` reads and writes it, and decides the columns (see `server/loginLimits.js`).

| Column | Type | Notes |
| --- | --- | --- |
| key | VARCHAR(255) PK | `login:<ip>:<email>`, `login_ip:<ip>` or `signup_ip:<ip>` |
| points | INTEGER | attempts in the current window |
| expire | BIGINT | when the window ends, milliseconds since 1970 |

Rows whose window is over are deleted at the next successful login. Migration 007 creates the table empty.

### schema_migrations
Written by `server/migrate.js`. Like `rate_limits`, it isn't part of the business data.

| Column | Type | Notes |
| --- | --- | --- |
| name | VARCHAR(100) PK | file name, e.g. `002_opening_hours.sql` |
| applied_at | TIMESTAMP | when it ran |

## Demo data (`server/initDb.js`)

- Business "מספרת דוגמה", slug `demo`, login `demo@example.com` / `123456`
- 4 services and 2 customers
- 2 employees: מאיה אברהם gives all the services, רון ביטון only the two haircuts
- Open Sunday-Thursday 09:00-19:00 and Friday 09:00-14:00
- רון works Sunday-Wednesday 12:00-19:00; מאיה has no hours of her own, so she works in all the opening hours

`pnpm db:demo` (`server/addDemo.js`) adds to this business, without deleting or changing anything:

- The employees that are missing out of מאיה, רון and נועה שלו (color and blow-dry, Monday-Friday 09:00-14:00)
- 80 customers with made-up phones (`0500000100` to `0500000179`)
- Appointments from half a year ago to 4 weeks ahead, about 1 in 10 cancelled, inside each employee's hours and
  outside their breaks
- The opening hours above, only if the business has none

It fills only days on which the employee has no appointment and no day off, so running it twice adds
nothing. The other businesses are never touched.

## Notes

- `server/db.js` makes `pg` return `TIMESTAMP` columns as plain text so times don't shift by time zone
  when sent to the browser.
- Booking writes run inside a transaction with `pg_advisory_xact_lock(employee_id)`;
  see `docs/ARCHITECTURE.md`.
