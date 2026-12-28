# Architecture

## Overview

A three-layer web app. In production one Node.js process serves both the API and the client
that Vite built into `client/dist/`. In development Vite serves the client and forwards `/api` to Express.

```
Browser (client/)  --HTTP/JSON-->  Express server (server/)  --SQL-->  PostgreSQL
  index.html + main.jsx (React)      routes -> logic -> pg            tables in server/db/migrations/
  book.html  + book.jsx (React)
```

PostgreSQL runs on Neon (online, free plan); a local Postgres.app is the offline backup. The
server only knows `DATABASE_URL`, so switching between them needs no code change.

There are two kinds of users:

| User | Logs in? | Page | What they do |
| --- | --- | --- | --- |
| Business | Yes (email + password) | `/` (`index.html`) | Manage services, customers and appointments |
| Customer | No | `/book/<slug>` (`book.html`) | Book an appointment with name + phone |

## Request flow

1. The browser calls the API with `fetch` through the `api()` helper.
2. `server/server.js` parses JSON and routes `/api/...` to a router in `server/routes/`.
3. Protected routers run `requireAuth` first. It verifies the JWT and sets `req.businessId`.
4. The handler validates input, runs parameterized SQL through the `pg` pool (`server/db.js`),
   and returns JSON, or `{ error: 'CODE' }` with a status code.
5. Unexpected errors reach the global error handler, which logs them and answers
   `500 { error: 'SERVER_ERROR' }`.

## Authentication

- **Sign up** (`POST /api/auth/signup`) stores a bcrypt hash of the password (never the password),
  with `BCRYPT_ROUNDS = 10` from `server/auth.js` (the demo seed in `server/initDb.js` uses the same value).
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
`createAppointment()` in `server/booking.js`:

1. `BEGIN` a transaction.
2. `pg_advisory_xact_lock(businessId)`: only one booking per business runs at a time, so two
   customers who pick the same slot at the same moment can't both succeed. The lock is released
   automatically at `COMMIT` / `ROLLBACK`.
3. Read the service duration (only from this business's services).
4. Check the opening hours (`isInsideOpeningHours()` in `server/openingHours.js`): the whole
   appointment must fit between opening and closing of that weekday. No hours set = no limit.
5. Look for an active appointment that overlaps:
   `new_start < existing_end AND new_end > existing_start`. Cancelled appointments are ignored.
   An appointment that starts exactly when another ends is allowed.
6. For the public page only: find the customer by `(business_id, phone)` or create them
   (`INSERT ... ON CONFLICT DO UPDATE`). This happens after the overlap check, so a failed booking
   doesn't leave a new customer behind.
7. Insert the appointment with `end_time = start_time + duration`, then `COMMIT`.

Steps 3 and 5-7 are small helpers in the same file (`getServiceDuration()`, `hasOverlap()`,
`upsertCustomer()`, `insertAppointment()`), so `createAppointment()` reads as the list above.
It never touches `req`/`res`: it returns `{ appointment }` or `{ error, status }`, and the route
turns that into the HTTP answer.

Complexity: with an index on `(business_id, start_time)`, the overlap query checks only that
business's appointments around the requested time: about O(log n + k), where n is the number of
the business's appointments and k the rows checked near the requested time.

## Setup of a new business

After sign up, `Dashboard` opens `SetupWizard` instead of the tabs: opening hours, services, booking
link. Every step can be skipped. The steps show the same components as the tabs, so there is one
form for each thing. No "setup finished" flag is stored: `SetupReminder` checks whether opening
hours and services exist, so it is always correct and disappears by itself.

## Internationalization (i18n)

- All visible text is in `client/locales/he.js` as nested keys.
- `client/i18n.js` exposes `t(key, params)`. Components call it inside JSX: `{t('booking.submit')}`.
- The server never returns display text, only error codes, which the client translates.
- Adding a language means adding a file like `en.js` with the same keys.

## Client build (Vite)

The client in `client/` is React with MUI, written in plain JavaScript with JSX (`.jsx` files).
Vite (`client/vite.config.mjs`) turns JSX into JavaScript with `@vitejs/plugin-react` and handles the rest:

| | `pnpm dev` | `pnpm start` |
| --- | --- | --- |
| Processes | Express on `PORT` (3002) + Vite on 5173, started together by `concurrently` | Express only |
| Open in the browser | `http://localhost:5173` | `http://localhost:3002` |
| Client files | Vite serves `client/` directly | Express serves `client/dist/` (built by `vite build`) |
| `/api/...` | Vite's proxy forwards it to Express | Express |
| `/book/<slug>` | small plugin in `client/vite.config.mjs` answers with `book.html` | route in `server/server.js` |

- **Hot reload:** a change in a component (`.jsx`) is applied in place and the component keeps its
  state (React Fast Refresh). A change in a plain `.js` module or HTML file reloads the page. A change in `server/` restarts Express
  (`node --watch`); the page doesn't need to reload because it only talks to the API.
- **Build:** `vite build` bundles each page's modules into one file with a hashed name
  (`client/dist/assets/main-<hash>.js`), so the browser never uses an old cached copy after a change.
  It has two entry points, `index.html` and `book.html`.
- Because the browser always talks to one origin (5173 in dev, 3002 in production), there is no
  CORS setup.

## Client structure (React + MUI)

Each page has a tiny entry file that draws one top component inside `<div id="root">`:

```
main.jsx  -> AppProviders -> BusinessApp -> AuthScreen  (no token)
                                         -> Dashboard   (logged in) -> AppointmentsTab, CustomersTab, ServicesTab, OpeningHoursTab
                                                         or SetupWizard (after sign up)
book.jsx  -> AppProviders -> BookingPage
```

| File | Role |
| --- | --- |
| `AppProviders.jsx` | Wraps every page: right-to-left styles (Emotion cache + `stylis-plugin-rtl`), the MUI theme, `CssBaseline`, and feedback |
| `theme.js` | Design tokens: colors, font, spacing, radius, component defaults (see `docs/DESIGN.md`) |
| `feedback.jsx` | `FeedbackProvider` + `useFeedback()`: `showMessage(text, type)` shows a Snackbar, `confirm(text, label)` opens a Dialog and returns a Promise of true/false |
| `useSending.js` | Hook for every form: disables the button while the request runs and turns errors into a red message |
| `api.js` | `api()` fetch helper for both pages, the login token, and the "token expired" handler |
| `dates.js` | `today()`, `formatTime()`, `formatDate()` |
| `components/*.jsx` | One component per screen or reusable part (`PageHeader`, `ListTable`) |

- **State:** each form keeps its fields in one `useState` object; `update(e)` copies the field by its `name`.
- **Data loading:** `useEffect` calls the API when a component opens or when its inputs change
  (search text, chosen day). After any change `Dashboard` raises a `version` number, and every list
  that depends on it loads again.
- **Safety:** React escapes all text it renders, so there is no `innerHTML` and no `escapeHtml()`.
