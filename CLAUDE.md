# Appointments system

Appointment booking web app for small service businesses (clinics, barbers, aestheticians).
This is a final project for the Israeli Mahat (practical engineer) software track, so the student
must be able to explain every line at the oral defense. Prefer simple, readable code over clever code.

## Commands

```bash
pnpm install      # install dependencies
pnpm dev          # Express API + Vite dev server with hot reload (open http://localhost:5173)
pnpm build        # build the client into client/dist/ with Vite
pnpm start        # build, then run Express alone, serving client/dist/ (http://localhost:<PORT>)
pnpm db:migrate   # update the tables without deleting data (run after a git pull that adds a migration)
pnpm db:demo      # add employees, customers and months of appointments to the demo business (deletes nothing)
pnpm db:init      # DROP and recreate all tables + demo data (deletes everything)
```

Demo login after `pnpm db:init`: `demo@example.com` / `123456`, booking page `/book/demo`.
In dev, open Vite at `http://localhost:5173`; it forwards `/api` to Express on `API_PORT` (in
`client/.env`), which must equal `PORT` in `server/.env`. After `pnpm start` the whole app runs at `http://localhost:<PORT>`.

## Stack

- Server: Node.js + Express (plain JavaScript, CommonJS `require`), `pg` for PostgreSQL
- Auth: `bcryptjs` (password hashes) + `jsonwebtoken` (JWT in `Authorization: Bearer`)
- Client: React + MUI (Material UI) in `client/`, plain JavaScript with JSX (no TypeScript); dates
  are chosen with the MUI X pickers (`@mui/x-date-pickers` + `dayjs`); the calendar is `react-big-calendar`, the
  charts of the reports are `@mui/x-charts`
- Vite (+ `@vitejs/plugin-react`): dev server with hot reload (proxies `/api/` to Express) and the
  production build into `client/dist/`
- `pnpm start`: one Express server serves the API and the built client from `client/dist/`. On Vercel the same API
  runs as one function (`api/index.js`) and Vercel serves `client/dist/` itself (`vercel.json`)
- Package manager: **pnpm** (not npm)

## Layout

Each side keeps its own code, config and `.env`. The root holds only what both share.

```
package.json, pnpm-lock.yaml, pnpm-workspace.yaml   shared: one install, scripts for both sides
.editorconfig, .gitignore, CLAUDE.md, README.md, docs/, .claude/   shared tooling and docs

vercel.json              Vercel: build, output folder, region, where /api and /book/<slug> go
api/index.js             entry point on Vercel: runs server/app.js (Vercel requires the folder name api/)

server/.env(.example)    PORT, DATABASE_URL, JWT_SECRET (server only; .env never committed)
server/app.js            the Express app: middleware and API routes
server/server.js         entry point on the laptop: runs app.js and serves client/dist/
server/auth.js           createToken, requireAuth middleware
server/loginLimits.js    countLogin, clearFailedLogins, countSignup: limit on login, change password and sign up attempts
server/booking.js        createAppointment, changeAppointment: transaction + overlap check (core logic)
server/slots.js          findAvailableSlots: free start times per employee (the main algorithm)
server/calendar.js       getCalendar: appointments and blocked times of a day or a week (calendar tab)
server/employees.js      employees with their services: read, save
server/openingHours.js   weekly opening hours: read, save, check that a booking fits
server/workingHours.js   working hours and days off per employee: read, save, check that a booking fits
server/breaks.js         weekly and one-time breaks per employee: read, add, delete, check that a booking fits
server/reports.js        getReports: income by month, popular services, cancellations, occupancy per employee
server/dateTime.js       now and today by Israel's clock, minutes since midnight, weekday
server/validation.js     id / phone / email / slug / date helpers and text limits
server/db.js             PostgreSQL pool (TIMESTAMP returned as text)
server/routes/*.js       one router per resource (auth, public, customers, services, appointments,
                         employees, openingHours, calendar, reports)
server/db/migrations/    numbered SQL files, one per schema change; the tables are defined only here
server/migrate.js        runs the migrations that haven't run yet (pnpm db:migrate)
server/initDb.js         drops everything, runs all migrations and seeds demo data (pnpm db:init)
server/addDemo.js        adds more demo data to the demo business, deletes nothing (pnpm db:demo)
server/demoBusiness.js   the demo business's opening hours and employees, shared by the two above

client/.env(.example)    API_PORT for the dev proxy (= PORT in server/.env)
client/vite.config.mjs   Vite: client/ root, /api proxy, /book/<slug> in dev, two-page build
client/index.html        business screen, entry client/main.jsx -> components/BusinessApp.jsx
client/book.html         public customer booking page, entry client/book.jsx -> components/BookingPage.jsx
client/components/       React components (one per screen or reusable part)
client/AppProviders.jsx  RTL Emotion cache + theme + feedback, wraps every page
client/theme.js          MUI theme: colors, font, spacing (the design tokens)
client/feedback.jsx      Snackbar messages + confirm Dialog, used through useFeedback()
client/api.js            api() fetch helper and login token, shared by both pages
client/dates.js          today(), formatTime(), formatDate() (no time zones)
client/money.js          formatMoney() for the reports
client/percent.js        getPercent(), formatPercent() for the reports
client/services.js       getServiceLabel(): the name of a service, marked when it is hidden
client/password.js       the minimum password length (sign up, change password)
client/employees.js      which employees can be booked for a service (both booking forms)
client/useSlots.js        hook: loads the free times for a service on a date (booking forms, change dialog)
client/bookingHours.js   text with the hours a customer can book on a date (booking page)
client/useCancelAppointment.js  hook: cancels an appointment after confirmation (day table, calendar)
client/useSending.js     hook: disables a button while its request runs, shows errors
client/locales/he.js     ALL user-facing text (Hebrew), read through t() in client/i18n.js
client/dist/             build output (not committed)
```

## Core concepts

- **Multi-tenant**: every business sees only its own data. Every table except `businesses` has
  `business_id`, and every query in a protected route filters by `req.businessId`.
- **Businesses log in; customers don't.** Customers book on `/book/<slug>` with full name + phone.
  The phone (digits only) identifies a customer within a business.
- **No overlapping appointments** per employee; two employees can be booked at the same time. All
  bookings go through `createAppointment()` (and changes through `changeAppointment()`) in `server/booking.js`, which locks the employee's
  calendar inside a transaction.
- **An appointment keeps what was agreed**: its end time and price are saved in it, so editing a service never
  changes appointments already booked.
- **Services and employees are never deleted**, only inactive (`active = false`): no new bookings, and the history stays.
- **Errors are codes, not text.** The server returns `{ error: 'SOME_CODE' }`; the client translates
  it with `t('errors.SOME_CODE')`.

## Always

- Write code, comments, logs and commit messages in English. User-facing text is Hebrew and lives
  only in `client/locales/he.js`.
- Plain JavaScript only (JSX allowed in `.jsx` files): no TypeScript or automated tests (decided with
  the user). The client uses React + MUI (decided with the user, see `docs/CHALLENGES.md` #24);
  Vite with `@vitejs/plugin-react` is the client tooling (#21).
- Use an existing MUI component before writing our own (see `.claude/rules/general.md`).
- Add a dependency only when it clearly saves work, and say why.
- Before building a feature, check `docs/ROADMAP.md` for the agreed scope and decisions.
- After a change that affects behavior, update the matching file in `docs/`.
- Every fixed bug, design decision with alternatives, or conflict gets an entry in `docs/CHALLENGES.md`
  (Hebrew, for the project book and the defense).
- Never edit `server/.env` or `client/.env` (they hold secrets and local settings). Document new
  variables in the matching `.env.example` instead.
- When the user asks to explain something, explain it in Hebrew, simply, as for an exam.

Detailed standards are in `.claude/rules/` (general always; server, client, database, API and
dates/times rules load with matching files). Background docs: `docs/ARCHITECTURE.md`, `docs/API.md`,
`docs/DATABASE.md`, `docs/DESIGN.md`, `docs/DEVELOPMENT.md`, `docs/ROADMAP.md`, `docs/TEST-PLAN.md`,
`docs/CHALLENGES.md`.
