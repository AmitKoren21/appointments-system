# Architecture

## Overview

A three-layer web app. In production one Node.js process serves both the API and the client
that Vite built into `client/dist/`. In development Vite serves the client and forwards `/api` to Express.
On Vercel the API is a function and Vercel serves the client: see "Running on Vercel".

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
| Business | Yes (email + password) | `/` (`index.html`) | Manage services, employees, customers and appointments |
| Customer | No | `/book/<slug>` (`book.html`) | Book an appointment with name + phone |

## Request flow

1. The browser calls the API with `fetch` through the `api()` helper.
2. `server/app.js` parses JSON and routes `/api/...` to a router in `server/routes/`.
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
- **Attempts are limited** (`server/loginLimits.js`, with the package `rate-limiter-flexible`). In 15 minutes one
  IP address can fail 5 times on one email and 20 times on all emails, and can sign up 10 times. Then the
  answer is `429 TOO_MANY_ATTEMPTS`, until the 15 minutes end.
  - The attempt is counted before the password is checked, so requests sent together can't pass the limit. A
    correct password cancels the count.
  - The counters are in the table `rate_limits`, not in memory: on Vercel each request may run in another copy
    of the server.
  - An email is counted together with the address, so a stranger can't lock a business owner out from elsewhere.
  - `req.ip` is the visitor's address. On Vercel it comes from `X-Forwarded-For` (`trust proxy` in `api/index.js`).
- **Change password** (`PATCH /api/auth/password`) needs the current password too, so somebody who finds the screen open
  can't take over the account. Wrong tries use the same counters as the login. A wrong current password answers 400 and
  not 401, because the client logs out on every 401. Tokens already given stay valid until they expire (7 days).
- Customers never log in. The public routes (`/api/public/...`) don't use `requireAuth`.

## Multi-tenancy

Every business is a separate tenant. All business data (`services`, `employees`, `customers`, `appointments`)
carries `business_id`, and every protected query filters by it. A business can't read, change or
even confirm the existence of another business's records: they answer 404. `employee_services` has no
`business_id` of its own: `server/employees.js` checks both the employee and the services it links.

## Booking and the overlap check

All new bookings, from the business screen and from the public page, go through
`createAppointment()` in `server/booking.js`:

1. `BEGIN` a transaction.
2. `pg_advisory_xact_lock(employeeId)`: only one booking per employee runs at a time, so two
   customers who pick the same slot at the same moment can't both succeed. Bookings with other
   employees don't wait. The lock is released automatically at `COMMIT` / `ROLLBACK`.
3. Read the length and price of the service (only from this business's active services).
4. Check the employee (`checkEmployee()`): belongs to this business, is active, and gives the service.
5. Check the opening hours (`isInsideOpeningHours()` in `server/openingHours.js`): the whole
   appointment must fit between opening and closing of that weekday. No hours set = no limit.
6. Check the employee's own time (`checkWorkingTime()` in `server/workingHours.js`): not a day off, and
   inside their weekly hours if they have any. Then their breaks (`isOnBreak()` in `server/breaks.js`).
7. Look for an active appointment **of the same employee** that overlaps:
   `new_start < existing_end AND new_end > existing_start`. Cancelled appointments are ignored.
   An appointment that starts exactly when another ends is allowed.
8. For the public page only: find the customer by `(business_id, phone)` or create them
   (`INSERT ... ON CONFLICT DO UPDATE`). This happens after the overlap check, so a failed booking
   doesn't leave a new customer behind.
9. Insert the appointment with `end_time = start_time + duration` and the price of the service, then `COMMIT`.

The steps are small helpers in the same file (`getLengthAndPrice()`, `checkEmployee()`, `hasOverlap()`,
`upsertCustomer()`, `insertAppointment()`), and steps 4-7, with the check that the time hasn't passed, are together in `checkBooking()`, so `createAppointment()` reads as the list above.
It never touches `req`/`res`: it returns `{ appointment }` or `{ error, status }`, and the route
turns that into the HTTP answer.

Complexity: with an index on `(employee_id, start_time)`, the overlap query checks only that
employee's appointments around the requested time: about O(log n + k), where n is the number of
appointments and k the rows checked near the requested time.

## Changing an appointment

`changeAppointment()` in `server/booking.js` changes the service, employee, time or notes. The customer stays the
same. It uses the same `checkBooking()` as a new booking, so the two can't have different rules:

1. Lock the appointment's row (`SELECT ... FOR UPDATE`), so two changes of the same appointment, or a change and a
   cancellation, wait for each other. A cancelled appointment, or one that already ended, is refused.
2. Lock the calendar of the employee it moves to, like a new booking.
3. Find the length and price (`getLengthAndPrice()`): with the same service the appointment keeps its own; another
   service brings its current ones.
4. `checkBooking()`, without counting the appointment itself as an overlap. If only the notes changed, the checks are
   skipped: the time was already approved, and a day off added since shouldn't block a note.
5. `UPDATE` and `COMMIT`. A refused change leaves the appointment as it was.

The dialog asks `GET /api/appointments/:id/slots` for the free times. It runs the same algorithm, but ignores the
appointment itself, and adds its current time wherever it still fits, even if it isn't one of the round times.

## Business calendar

The calendar tab shows a day with a column for each employee, or a week of one employee. `getCalendar()` in
`server/calendar.js` returns everything for the shown dates in one answer:

- The scheduled appointments. Cancelled ones aren't shown, because their time is free and may be booked again.
- The blocked times of each employee (`findBlockedTimes()`): outside the working hours, breaks and days off. It uses
  `findWorkRange()` of the free-slot search, so the calendar and the offered times follow the same rules.

It runs six queries, whatever the number of employees and dates. Weekly breaks are turned into dates in SQL with
`generate_series`. For each employee and date the blocked times take O(b), where b is the number of breaks.

In the client, `CalendarTab` loads the data and `CalendarGrid` draws it with `react-big-calendar`. Only `CalendarGrid`
works with `Date` objects; the rest keeps our text dates. A click on an appointment opens `AppointmentDetailsDialog`, and
from there the same change dialog and cancellation as in the appointments tab. An appointment in a blocked time
(booked before the break or the day off was added) is orange (`findConflict()`).

The calendar loads again when the dates change, after every change on the screen, and each time its tab opens.

## Reports

The reports tab shows a ready period or any two dates, up to a year. `getReports()` in `server/reports.js` returns:

- **Income by month** (`getMonths()`): one `GROUP BY` query. The price is `appointments.price`, never the current price of
  the service. The system has no payments, so an appointment counts as income once it ended, and as expected income
  until then. A cancelled one counts as neither.
- **Cancellation rate**: cancelled appointments out of all the appointments of the range.
- **Popular services** (`getPopularServices()`): how many appointments each service had, without the cancelled ones.
- **Occupancy per employee** (`getOccupancy()`): booked minutes out of the minutes that could be booked. The second
  number uses `findWorkRange()` and `findGaps()` of the free-slot search, with the breaks and without the appointments.
  Overlapping breaks are counted once, because `findGaps()` merges them. O(d + b log b) per employee, where d is the
  number of dates and b the number of breaks in them.

Occupancy starts at the first appointment of the employee, so someone who joined later isn't shown as empty before that.
For an inactive employee it ends at the last one. Past dates use the working hours that are set now, because older hours
aren't kept.

In the client, `ReportsTab` chooses the dates and loads, and `Reports` shows the cards. The charts are of
`@mui/x-charts`: `IncomeChart` (`BarChart`, the months), `ServicesChart` (`PieChart` as a donut, the part of each service)
and `OccupancyRings` (a `Gauge` per employee, because their percentages don't add up to 100%).

## Editing a service

An appointment saves what was agreed when it was booked: its end time (so its length) and its price. Editing a service
changes only the bookings from now on; existing appointments, and the reports, keep their values. The name is not
copied, so a corrected name shows everywhere.

## Hiding a service

A service is never deleted, because past appointments point to it. It becomes inactive (`services.active`), like an
employee. `getLengthAndPrice()` in `server/booking.js` refuses a hidden service, and both the booking and the free-slot
search use it, so they can't disagree. An appointment already booked keeps its hidden service and can still move to another
time, but no appointment can move to a hidden service. The booking forms list only active services; the employees tab
marks a hidden one with "(לא פעיל)", because the employee will give it again when it is activated.

## Employees

Each employee has their own calendar and gives some of the services (`employee_services`, many to
many). Employees don't log in. `saveEmployee()` in `server/employees.js` saves the employee and
replaces their services in one transaction. An employee who left becomes inactive and isn't deleted,
because past appointments point to them. A new service is linked to all the active employees, so it can
be booked right away.

On both booking forms the user picks a service first, and then one of the active employees who give it
(`client/employees.js`). If only one gives it, they are chosen automatically.

## Working hours and days off

An appointment must fit both the opening hours of the business and the hours of the employee. Both are a
week of open days with the same shape, so one function, `fitsWeek()` in `server/openingHours.js`, checks both.

- An employee with no rows in `working_hours` works in all the opening hours. They aren't copied, so when
  the business changes its opening hours these employees follow. Hours are saved only for an employee who
  is different, and the form then starts from the opening hours.
- `days_off` holds single dates. Appointments booked before the day off was added stay, and the business
  sees how many there are.
- `saveWorkingHours()` takes the same lock as a booking (`pg_advisory_xact_lock(employeeId)`), so hours
  can't change in the middle of a booking of that employee.
- The booking page shows the hours for the chosen employee and date (`client/bookingHours.js`). This is only
  a hint; the server makes the decision.

## Breaks

An employee can have weekly breaks (13:00-14:00 every Monday) and one-time breaks (10:00-11:30 on one date). Both are in
the table `breaks`; a row has either a weekday or a date. The code is in `server/breaks.js`.

- `getBreaksOnDate()` returns the breaks of a date, both kinds together. The free-slot search and `isOnBreak()`, which
  checks a booking, both use it, so a time that is offered is never refused because of a break.
- An appointment overlaps a break by the same rule as two appointments: `start < break_end AND end > break_start`. An
  appointment may end exactly when the break starts. Like a day off, a break is checked on the date the appointment starts.
- Appointments booked before the break was added stay, and the business sees how many there are.
- `addBreak()` takes the same lock as a booking and refuses a break that overlaps another of the same kind. A one-time
  break may overlap a weekly one, for example a longer lunch on one date.

## Free slots

`findAvailableSlots(businessId, serviceId, date)` in `server/slots.js` returns the times that can be booked for a
service on a date, for each employee who gives it. For every employee:

1. `findWorkRange()`: the time inside both the opening hours and the employee's own hours, from now on if the date
   is today. A closed day, a day off or a past date gives no slots.
2. `getBusyTimes()`: the employee's scheduled appointments and breaks on that date, in one list sorted by start time.
3. `findGaps()`: one pass finds the free gaps before, between and after the busy times.
4. `findSlotsInGap()`: in each gap, start times one service length apart, while the service still ends inside
   the gap. The first one is the start of the gap, rounded up to :00, :15, :30 or :45 (`ROUND_MINUTES = 15`).

Example: work 09:00-14:00, an appointment 10:00-10:45 and a break 12:00-12:30, a 45-minute service. The gaps are 09:00-10:00,
10:45-12:00 and 12:30-14:00, so the slots are 09:00 · 10:45 · 12:30, 13:15.

The list is a choice of good times, not every possible one: 11:00 is also free here, and `createAppointment()` would
accept it.

Complexity: O(n log n + k) per employee, where n is the employee's appointments and breaks that day and k the slots
returned. The O(n log n) is the sort of the two kinds of busy time into one list; the pass after it is O(n + k).

The search takes no lock, because it only shows times. `createAppointment()` checks everything again when booking,
so a slot that was taken in the meantime is refused with `APPOINTMENT_OVERLAP`.

In both booking forms (the booking page and the new appointment form of the business) the user chooses one of these
times instead of typing an hour. Both use the same public route, so the business sees exactly what its customers see.
`useSlots()` loads the times when the service or the date changes, and `TimeSlotPicker` shows the times of the chosen employee as MUI toggle buttons:

- The answer has all the employees, so changing the employee needs no new request.
- An answer is used only for the service and date it was asked for, so a slow old answer can't replace a newer one.
- The chosen time counts only while it is in the list. After a refused booking the list loads again; if the time
  was taken it is gone from the list, and the user has to choose another.
- On the business screen the times also load again when `version` changes, for example after a cancellation.

## Setup of a new business

After sign up, `Dashboard` opens `SetupWizard` instead of the tabs: opening hours, services, employees,
booking link. Every step can be skipped. The steps show the same components as the tabs, so there is one
form for each thing. No "setup finished" flag is stored: `SetupReminder` checks whether opening
hours, services and employees exist, so it is always correct and disappears by itself.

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

## Running on Vercel

The same API code runs in both places. Only the entry point differs:

| | Laptop (`pnpm start`) | Vercel |
| --- | --- | --- |
| Entry point | `server/server.js` | `api/index.js` |
| API | `server/app.js`, one process that keeps running | `server/app.js`, a function that starts when a request arrives and freezes when idle |
| Client files | Express, from `client/dist/` | Vercel's own network (`outputDirectory` in `vercel.json`) |
| `/book/<slug>` | route in `server/server.js` | rewrite in `vercel.json` |
| `/api/...` | goes straight to Express | rewrite in `vercel.json` sends all of it to `api/index.js` |
| Secrets | `server/.env` | Environment Variables of the Vercel project |

What `api/index.js` adds, because only Vercel needs it:

- **`JWT_SECRET` is required.** Without it the function stops with an error. On the laptop there is a default, for
  convenience; online, anyone who read the code could sign a login token with that default.
- **`trust proxy`**, so `req.ip` is the visitor's address. Vercel overwrites `X-Forwarded-For`, so it can't be faked.
- **`attachDatabasePool(pool)`** (package `@vercel/functions`): closes unused database connections before the function
  freezes. `server/db.js` also listens to the pool's `error` event, so a connection cut by the database doesn't stop
  the server.

"Now" is always Israel's: `nowDateTime()` in `server/dateTime.js` asks for the time zone `Asia/Jerusalem`, summer time
included, so the server's own clock setting doesn't matter (Vercel's is UTC). The function runs in Frankfurt
(`"regions": ["fra1"]`), next to the Neon database. The steps for deploying are in `docs/DEVELOPMENT.md`.

## Client structure (React + MUI)

Each page has a tiny entry file that draws one top component inside `<div id="root">`:

```
main.jsx  -> AppProviders -> BusinessApp -> AuthScreen  (no token)
                                         -> Dashboard   (logged in) -> CalendarTab, AppointmentsTab, CustomersTab, ServicesTab, EmployeesTab, OpeningHoursTab, ReportsTab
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
| `dates.js` | `today()`, `formatTime()`, `formatDate()`, `addDays()`, `getMonthStart()`, `formatMonth()`, `hasPassed()` |
| `money.js` | `formatMoney()`: an amount with ₪ and thousands separators, for the reports |
| `percent.js` | `getPercent()`, `formatPercent()`: a part of a whole in percent, 0 when the whole is 0 |
| `useCancelAppointment.js` | Hook that cancels an appointment after confirmation, for the day table and the calendar |
| `employees.js` | Which employees can be booked for a service, used by the booking forms and the change dialog |
| `services.js` | `getServiceLabel()`: the name of a service, with a note when it is hidden |
| `password.js` | `MIN_PASSWORD_LENGTH`, for sign up and for changing the password |
| `useSlots.js` | Hook that loads the free times for a service and an employee on a date, for the booking forms and the change dialog |
| `bookingHours.js` | Text with the hours that can be booked for an employee on a date |
| `components/*.jsx` | One component per screen or reusable part (`PageHeader`, `ListTable`) |

- **State:** each form keeps its fields in one `useState` object; `update(e)` copies the field by its `name`.
- **Data loading:** `useEffect` calls the API when a component opens or when its inputs change
  (search text, chosen day). After any change `Dashboard` raises a `version` number, and every list
  that depends on it loads again.
- **Safety:** React escapes all text it renders, so there is no `innerHTML` and no `escapeHtml()`.
