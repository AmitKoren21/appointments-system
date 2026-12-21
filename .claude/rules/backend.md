---
paths:
  - "src/**/*.js"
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
- Passwords: only `bcrypt.hash` / `bcrypt.compare`. Never log or return `password_hash`.
  `SELECT` only the columns you need from `businesses`.
- Login errors never reveal whether an email exists (`INVALID_CREDENTIALS` for both cases).
- Limit login and signup attempts per IP (simple in-memory counter is enough; answer 429
  `TOO_MANY_ATTEMPTS`).
- Limit input sizes: names ≤ 100 chars, notes ≤ 500, `express.json({ limit: '20kb' })`.
- Secrets only from `process.env`. Never hard-code them or print them.
- Logs may include ids and error messages, never phone numbers, emails or passwords.

## Routes

- One router file per resource in `src/routes/`, mounted in `src/server.js` under `/api/...`.
- Handler shape:
  1. read and normalize input (`trim`, `normalizePhone`, `Number(...)`)
  2. validate and return early with `res.status(400).json({ error: 'CODE' })`
  3. query / call a logic module
  4. respond
- Wrap each handler in `try { ... } catch (err) { next(err); }`; the global handler answers 500.
- Keep business logic out of routers when it's more than a query or two: put it in a module in
  `src/` (like `booking.js`) so it can be explained on its own.
- Response bodies and status codes follow `.claude/rules/api-design.md`.
- Add every new error code to `errors` in `public/locales/he.js` with a Hebrew message, and to
  `docs/API.md`.
- Postgres unique violation is `err.code === '23505'`: map it to a specific 409 code.
- Logic modules (like `booking.js`) don't touch `req`/`res`. They return `{ <result> }` on success
  or `{ error: 'CODE', status: 4xx }` when the action is refused, and throw only on real failures.
  The route turns that into the HTTP response.
- Validate the *format* of dates and times from the request (`YYYY-MM-DD`, `YYYY-MM-DD HH:MM`)
  with a helper in `src/validation.js` before they reach SQL. A bad value must answer 400 with a
  specific code, never fall through to a database cast error (500).
- Name the bcrypt cost: `const BCRYPT_ROUNDS = 10;`.

## Bookings and scheduling

- Never insert into `appointments` directly from a route. Use `createAppointment()` in
  `src/booking.js`: overlap check and insert in one transaction with an advisory lock.
- Overlap: `new_start < existing_end AND new_end > existing_start`, cancelled appointments ignored.
  Back-to-back appointments are allowed.
- Once employees exist, overlap and availability are **per employee**, and the lock is per
  employee (`pg_advisory_xact_lock(employeeId)`).
- A booking must fall inside the employee's working hours for that weekday, and not in the past.
- Time handling follows `.claude/rules/dates-and-times.md`.

## Transactions

- Use a dedicated client (`pool.connect()`) for transactions; always `ROLLBACK` on error and
  `client.release()` in `finally`.
- Any operation that checks something and then writes based on it (check-then-insert) runs in a
  transaction with a lock.
