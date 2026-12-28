# Roadmap and decisions

## Decisions

| Topic | Decision |
| --- | --- |
| Language | Plain JavaScript, no TypeScript |
| Client | React + MUI, plain JavaScript with JSX; Vite (+ `@vitejs/plugin-react`) for the dev server and the build |
| Who logs in | Business owner only (email + password). Employees have calendars but no login |
| Customers | No account. Book with full name + phone; phone identifies them per business |
| Picking a time | Customers and the business choose from the available slots the system calculates |
| Opening hours | Weekly hours per business, one range per day. Limit every booking, also from the business screen |
| New business setup | Four steps after sign up (hours, services, employees, link), each can be skipped; a reminder stays until done |
| Employees | Each has their own calendar and gives some of the services. Never deleted, only inactive. A business that works alone adds its owner as an employee |
| Spacing of the free times | By the length of the chosen service, from the start of each free gap (rounded up to :00, :15, :30, :45) |
| Working hours | Weekly hours per employee + specific days off. An employee without hours of their own works in all the opening hours. A booking must fit both |
| Breaks | Per employee, weekly (on chosen weekdays) or once on a date. Never offered as free times and refused when booking. Appointments already booked stay, and the business sees how many. Not in the original proposal, added on 2026-12-28 |
| Editing a service | A new length or price applies only to bookings from then on. An appointment keeps the length and price it was booked with, also when it moves to another time; choosing another service brings that service's current ones |
| Hiding a service | A service is never deleted, only inactive: not offered for new bookings; booked appointments and reports keep it. Not in the original proposal, added on 2026-12-28 |
| Changing the password | Needs the current password; wrong tries count as failed logins. No "forgot my password", because it needs an email service. Not in the original proposal, added on 2026-12-28 |
| Changing an appointment | The business changes service, employee, time or notes, with the checks of a new booking. Not the customer, and not after it ended |
| Calendar | Day view: a column per employee. Week view: one employee. Only scheduled appointments; a click opens the details, and from there change or cancel |
| Reports | For any dates up to a year. Income is from appointments that ended, by the price saved in each one; later ones are shown as expected income. There are no payments in the system |
| Login limit | 5 failures per email and address, 20 per address, 10 sign ups per address, in 15 minutes. Counted in PostgreSQL, so it also works on Vercel |
| Cancellations | Only the business cancels. Customers call the business |
| Notifications | No SMS or email |
| Automated tests | None (not required). Manual test plan in `docs/TEST-PLAN.md` |
| Time zone | Israel only. "Now" is read by Israel's clock, also when the server runs abroad |
| Hosting | The laptop during development; deployed to Vercel at the end, after the features (public HTTPS address, as in the project proposal) |
| Database | Neon free plan (online). Postgres.app on the laptop is the offline backup |
| Schema changes | Numbered SQL migrations, run with `pnpm db:migrate`, no data loss |
| Colors | Teal palette, suits all business types |
| Design | MUI theme in `client/theme.js` (tokens + component defaults), Heebo font, RTL. See `docs/DESIGN.md` |

## Done

- Customers, services and appointments management
- Overlap check inside a transaction with a lock
- Business sign up / log in (bcrypt + JWT), data separated per business
- Public booking page `/book/<slug>` (name + phone, no account)
- Hebrew UI through i18n; server returns error codes
- Vite: dev server with hot reload and `/api` proxy, production build served by Express
- Client moved to React + MUI: theme, Snackbar messages, confirm Dialog, status chips (`docs/DESIGN.md`)
- Input checks: ids, text lengths, service duration and price (no more 500 on bad input)
- New business setup after sign up, and weekly opening hours per business
- Database migrations (`pnpm db:migrate`), so a schema change keeps the data
- Employees: list, active/inactive, which services each one gives, a setup step, and choosing the
  employee when booking. Overlap check and lock per employee
- Working hours per employee and days off, limiting every booking
- Breaks per employee, weekly and one-time, left out of the free times
- Free-slot algorithm (`server/slots.js`, `GET /api/public/:slug/slots`): the free start times for a service
  and a date, per employee
- Booking page shows the free times: the customer picks service → employee → date → a free time
- The new appointment form of the business shows the same free times, also for a new customer
- Changing an appointment, editing a service, and a customer's appointment history
- Business calendar: a day with all the employees, or a week of one employee, with working hours, breaks and days off
- Reports: income by month, popular services, cancellation rate and occupancy per employee
- Limit on failed logins and on sign ups (`server/loginLimits.js`), counted in the database
- Hiding a service (active / inactive), and changing the password from the account menu
- Code ready for Vercel: Israel time on any server, required `JWT_SECRET`, database connections closed when idle

## Next (in this order)

1. **Deployment to Vercel (not done yet):** the code is ready (`vercel.json`, `api/index.js`). What is left is signing in to
   Vercel, importing the repository and entering the two secrets: steps in `docs/DEVELOPMENT.md`. Then run the section
   "Vercel" in `docs/TEST-PLAN.md`, including the check that `rate_limits` holds the visitor's real address.

## Possible extensions (only if time allows)

Customer self-cancellation by link, SMS/email reminders, waiting list, recurring appointments,
employee logins.
