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
| Cancellations | Only the business cancels. Customers call the business |
| Notifications | No SMS or email |
| Automated tests | None (not required). Manual test plan in `docs/TEST-PLAN.md` |
| Time zone | Israel only, no conversion |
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

## Next (in this order)

1. **Promised in the project proposal**, small features after the algorithm:
   - **Change an appointment** (time, service or employee), with the same checks as a new booking.
   - **Edit a service** (name, duration, price).
   - **Customer's appointment history** on the business screen.
2. **Business calendar:** daily and weekly view per employee, including their breaks.
3. **Reports:** income per month, popular services, cancellation rate, load per employee.
4. **Hardening:** login rate limit (see backend rules).
5. **Deployment to Vercel:** public HTTPS address, database stays on Neon. Check that "now"
   (`nowDateTime()` in `server/dateTime.js`) uses Israel time, because it reads the server clock.

## Possible extensions (only if time allows)

Customer self-cancellation by link, SMS/email reminders, waiting list, recurring appointments,
employee logins.
