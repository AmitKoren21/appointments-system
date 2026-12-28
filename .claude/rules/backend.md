---
paths:
  - "server/**/*.js"
---

# Server standards

## Security

- **Always** use parameterized queries (`$1`, `$2`). Never put user input into SQL with string
  concatenation or template literals. Dynamic column names (e.g. sorting) come from a fixed
  allow-list, never from the request.
- Every route that manages business data uses `requireAuth` (`router.use(requireAuth)` at the top
  of the router) and filters every query by `business_id = req.businessId`, including UPDATE,
  DELETE and lookups of related ids (an `employee_id` or `service_id` in the body must belong to
  the same business). A record of another business behaves as "not found" (404).
- Passwords: only `bcrypt.hash` / `bcrypt.compare`, with the cost in the constant `BCRYPT_ROUNDS`.
  Never log or return `password_hash`, and `SELECT` only the columns you need from `businesses`.
- Login errors never reveal whether an email exists (`INVALID_CREDENTIALS` for both cases).
- Request bodies are limited with `express.json({ limit: MAX_BODY_SIZE })` (20kb, done).
- Check text lengths in the route with the limits in `server/validation.js` (`MAX_NAME_LENGTH` 100
  and `MAX_EMAIL_LENGTH` 100, matching `VARCHAR(100)`; `MAX_NOTES_LENGTH` 500) and answer 400
  (`NAME_TOO_LONG`, `EMAIL_TOO_LONG`, `NOTES_TOO_LONG`). Without the check a longer value reaches
  Postgres and fails as a 500.
- Login and signup attempts are limited in `server/loginLimits.js` (429 `TOO_MANY_ATTEMPTS`). Count an attempt
  **before** checking the password, also the current password in `PATCH /api/auth/password`. Never keep counters or other state in the server's memory: on Vercel it isn't shared.
- Settings only Vercel needs (`trust proxy`, the check for `JWT_SECRET`, `attachDatabasePool`) are in `api/index.js`.
- Secrets only from `process.env`. Never hard-code them or print them.
- Logs may include ids and error messages, never phone numbers, emails or passwords.

## Routes

- One router file per resource in `server/routes/`, mounted in `server/app.js` under `/api/...`.
- Handler shape:
  1. read and normalize input (`trim`, `normalizePhone`, `Number(...)`)
  2. validate and return early with `res.status(400).json({ error: 'CODE' })`
  3. query / call a logic module
  4. respond
- Wrap each handler in `try { ... } catch (err) { next(err); }`; the global handler answers 500.
- Keep business logic out of routers when it's more than a query or two: put it in a module in
  `server/` (like `booking.js`) so it can be explained on its own.
- Response bodies and status codes follow `.claude/rules/api-design.md`.
- Add every new error code to `errors` in `client/locales/he.js` with a Hebrew message, and to
  `docs/API.md`.
- Postgres unique violation is `err.code === '23505'`: map it to a specific 409 code.
- Logic modules (like `booking.js`) don't touch `req`/`res`. They return `{ <result> }` on success
  or `{ error: 'CODE', status: 4xx }` when the action is refused, and throw only on real failures.
  The route turns that into the HTTP response.
- Ids from the URL or body (`:id`, `customer_id`, `service_id`) are checked with `isValidId()`
  before they reach SQL; otherwise `'abc'` fails as a Postgres cast error (500). A bad id in the
  URL answers 404 (`..._NOT_FOUND`), a bad id in the body answers 400 (`SERVICE_ID_INVALID`).
- Numbers going into a typed column must fit it: a whole number for `INTEGER`, at most
  999999.99 for `NUMERIC(8,2)`.
- Validate the *format* of dates and times from the request (`YYYY-MM-DD`, `YYYY-MM-DD HH:MM`)
  with the helpers in `server/validation.js` before they reach SQL. A bad value answers 400 with a
  specific code, never falls through to a database cast error (500).

## Bookings and scheduling

- Never insert into `appointments` or change its time directly from a route. Use `createAppointment()` or
  `changeAppointment()` in `server/booking.js`: checks and write in one transaction with an advisory lock.
- Overlap: `new_start < existing_end AND new_end > existing_start`, cancelled appointments ignored.
  Back-to-back appointments are allowed.
- A booking must fit inside the business's opening hours, if they are set (`isInsideOpeningHours()`).
- A booking may not start in the past (checked in `checkBooking()`).
- The price and length of an appointment are its own columns (`price`, `end_time`). Read them from `appointments`,
  never from `services`, for lists and reports.
- Overlap is **per employee**, and so is the lock (`pg_advisory_xact_lock(employeeId)`). The employee
  must be active and give the service (`checkEmployee()`), and the service must be active (`getLengthAndPrice()`).
- A booking must also fall inside the employee's own working hours for that weekday, if they have any,
  and not on one of their days off (`checkWorkingTime()` in `server/workingHours.js`) or during one of their
  breaks (`isOnBreak()` in `server/breaks.js`).
- Free times come only from `findAvailableSlots()` in `server/slots.js`. A new booking rule in
  `checkBooking()` must be added there too, so a time that is offered can always be booked.
- Time handling follows `.claude/rules/dates-and-times.md`.

## Transactions

- Use a dedicated client (`pool.connect()`) for transactions; always `ROLLBACK` on error and
  `client.release()` in `finally`.
- Any operation that checks something and then writes based on it (check-then-insert) runs in a
  transaction with a lock.
