# Appointments system

Appointment booking web app for small service businesses (clinics, barbers, aestheticians).
This is a final project for the Israeli Mahat (practical engineer) software track, so the student
must be able to explain every line at the oral defense. Prefer simple, readable code over clever code.

## Commands

```bash
pnpm install      # install dependencies
pnpm dev          # dev server: restarts on src/ changes, reloads the browser on any change
pnpm start        # run normally
pnpm db:init      # DROP and recreate all tables + demo data (deletes everything)
```

Demo login after `pnpm db:init`: `demo@example.com` / `123456`, booking page `/book/demo`.
The app runs at `http://localhost:<PORT>` (PORT is in `.env`, currently 3002).

## Stack

- Server: Node.js + Express (plain JavaScript, CommonJS `require`), `pg` for PostgreSQL
- Auth: `bcryptjs` (password hashes) + `jsonwebtoken` (JWT in `Authorization: Bearer`)
- Client: plain HTML, CSS and JavaScript in `public/`, no framework and no build step
- The same Express server serves the API and the static client
- Package manager: **pnpm** (not npm)

## Layout

```
src/server.js          entry point: middleware, routes, static files
src/auth.js            createToken, requireAuth middleware
src/booking.js         createAppointment: transaction + overlap check (core logic)
src/validation.js      phone / email / slug helpers
src/routes/*.js        one router per resource (auth, public, customers, services, appointments)
src/devReload*.js      dev-only browser auto-reload
db/schema.sql          tables; src/initDb.js runs it and seeds demo data
public/index.html      business screen (login/signup + management), logic in public/app.js
public/book.html       public customer booking page, logic in public/book.js
public/locales/he.js   ALL user-facing text (Hebrew), read through t() in public/i18n.js
docs/                  architecture, API, database and development docs
```

## Core concepts

- **Multi-tenant**: every business sees only its own data. Every table except `businesses` has
  `business_id`, and every query in a protected route filters by `req.businessId`.
- **Businesses log in; customers don't.** Customers book on `/book/<slug>` with full name + phone.
  The phone (digits only) identifies a customer within a business.
- **No overlapping appointments** per business. All bookings go through `createAppointment()` in
  `src/booking.js`, which locks the business calendar inside a transaction.
- **Errors are codes, not text.** The server returns `{ error: 'SOME_CODE' }`; the client translates
  it with `t('errors.SOME_CODE')`.

## Always

- Write code, comments, logs and commit messages in English. User-facing text is Hebrew and lives
  only in `public/locales/he.js`.
- Plain JavaScript only: no TypeScript, frameworks, bundlers or automated tests (decided with the user).
- Add a dependency only when it clearly saves work, and say why.
- Before building a feature, check `docs/ROADMAP.md` for the agreed scope and decisions.
- After a change that affects behavior, update the matching file in `docs/`.
- Every fixed bug, design decision with alternatives, or conflict gets an entry in `docs/CHALLENGES.md`
  (Hebrew, for the project book and the defense).
- Never edit `.env` (it holds secrets). Document new variables in `.env.example` instead.
- When the user asks to explain something, explain it in Hebrew, simply, as for an exam.

Detailed standards are in `.claude/rules/` (general always; server, client, database, API and
dates/times rules load with matching files). Background docs: `docs/ARCHITECTURE.md`, `docs/API.md`,
`docs/DATABASE.md`, `docs/DEVELOPMENT.md`, `docs/ROADMAP.md`, `docs/TEST-PLAN.md`,
`docs/CHALLENGES.md`.
