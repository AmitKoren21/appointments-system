# Architecture

## Overview

A three-layer web app. In production one Node.js process serves both the API and the client
that Vite built into `dist/`. In development Vite serves the client and forwards `/api` to Express.

```
Browser (client/)  --HTTP/JSON-->  Express server (src/)  --SQL-->  PostgreSQL
  index.html + app.js                routes -> logic -> pg            tables in db/schema.sql
  book.html  + book.js
```

There are two kinds of users:

| User | Logs in? | Page | What they do |
| --- | --- | --- | --- |
| Business | Yes (email + password) | `/` (`index.html`) | Manage services, customers and appointments |
| Customer | No | `/book/<slug>` (`book.html`) | Book an appointment with name + phone |

## Request flow

1. The browser calls the API with `fetch` through the `api()` helper.
2. `src/server.js` parses JSON and routes `/api/...` to a router in `src/routes/`.
3. Protected routers run `requireAuth` first. It verifies the JWT and sets `req.businessId`.
4. The handler validates input, runs parameterized SQL through the `pg` pool (`src/db.js`),
   and returns JSON, or `{ error: 'CODE' }` with a status code.
5. Unexpected errors reach the global error handler, which logs them and answers
   `500 { error: 'SERVER_ERROR' }`.

## Authentication

- **Sign up** (`POST /api/auth/signup`) stores a bcrypt hash of the password (never the password),
  with `BCRYPT_ROUNDS = 10` from `src/auth.js` (the demo seed in `src/initDb.js` uses the same value).
- **Log in** (`POST /api/auth/login`) reads only `id, name, slug, email, password_hash` of the
  business (never `SELECT *`), compares the password with `bcrypt.compare` and returns a JWT
  signed with `JWT_SECRET`. The token holds `{ businessId }` and expires after 7 days.
- The client keeps the token in `localStorage` and sends `Authorization: Bearer <token>` on every
  request. A 401 answer sends the user back to the login screen.
- Customers never log in. The public routes (`/api/public/...`) don't use `requireAuth`.

## Multi-tenancy

Every business is a separate tenant. All business data (`services`, `customers`, `appointments`)
carries `business_id`, and every protected query filters by it. A business can't read, change or
even confirm the existence of another business's records: they answer 404.

## Booking and the overlap check

All bookings, from the business screen and from the public page, go through
`createAppointment()` in `src/booking.js`:

1. `BEGIN` a transaction.
2. `pg_advisory_xact_lock(businessId)`: only one booking per business runs at a time, so two
   customers who pick the same slot at the same moment can't both succeed. The lock is released
   automatically at `COMMIT` / `ROLLBACK`.
3. Read the service duration (only from this business's services).
4. Look for an active appointment that overlaps:
   `new_start < existing_end AND new_end > existing_start`. Cancelled appointments are ignored.
   An appointment that starts exactly when another ends is allowed.
5. For the public page only: find the customer by `(business_id, phone)` or create them
   (`INSERT ... ON CONFLICT DO UPDATE`). This happens after the overlap check, so a failed booking
   doesn't leave a new customer behind.
6. Insert the appointment with `end_time = start_time + duration`, then `COMMIT`.

Steps 3-6 are small helpers in the same file (`getServiceDuration()`, `hasOverlap()`,
`upsertCustomer()`, `insertAppointment()`), so `createAppointment()` reads as the list above.
It never touches `req`/`res`: it returns `{ appointment }` or `{ error, status }`, and the route
turns that into the HTTP answer.

Complexity: with an index on `(business_id, start_time)`, the overlap query checks only that
business's appointments around the requested time: about O(log n + k), where n is the number of
the business's appointments and k the rows checked near the requested time.

## Internationalization (i18n)

- All visible text is in `client/locales/he.js` as nested keys.
- `client/i18n.js` exposes `t(key, params)` and `applyTranslations()`, which fills every element
  with `data-i18n` / `data-i18n-placeholder`.
- The server never returns display text, only error codes, which the client translates.
- Adding a language means adding a file like `en.js` with the same keys.

## Client build (Vite)

The client in `client/` is plain JavaScript split into ES modules
(`app.js` / `book.js` -> `i18n.js` -> `locales/he.js`). Vite (`vite.config.mjs`) handles it:

| | `pnpm dev` | `pnpm start` |
| --- | --- | --- |
| Processes | Express on `PORT` (3002) + Vite on 5173, started together by `concurrently` | Express only |
| Open in the browser | `http://localhost:5173` | `http://localhost:3002` |
| Client files | Vite serves `client/` directly | Express serves `dist/` (built by `vite build`) |
| `/api/...` | Vite's proxy forwards it to Express | Express |
| `/book/<slug>` | small plugin in `vite.config.mjs` answers with `book.html` | route in `src/server.js` |

- **Hot reload:** a change in `style.css` is applied in place (the page keeps its state).
  A change in a JS or HTML file reloads the page. A change in `src/` restarts Express
  (`node --watch`); the page doesn't need to reload because it only talks to the API.
- **Build:** `vite build` bundles each page's modules into one file with a hashed name
  (`dist/assets/main-<hash>.js`), so the browser never uses an old cached copy after a change.
  It has two entry points, `index.html` and `book.html`.
- Because the browser always talks to one origin (5173 in dev, 3002 in production), there is no
  CORS setup.
