# Database

PostgreSQL. The schema is in `server/db/schema.sql`; `pnpm db:init` (`server/initDb.js`) drops all tables,
recreates them and adds a demo business. There are no migrations yet.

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

## Demo data (`server/initDb.js`)

- Business "מספרת דוגמה", slug `demo`, login `demo@example.com` / `123456`
- 4 services and 2 customers
- Open Sunday-Thursday 09:00-19:00 and Friday 09:00-14:00

## Notes

- `server/db.js` makes `pg` return `TIMESTAMP` columns as plain text so times don't shift by time zone
  when sent to the browser.
- Booking writes run inside a transaction with `pg_advisory_xact_lock(business_id)`;
  see `docs/ARCHITECTURE.md`.
