# Roadmap and decisions

## Decisions

| Topic | Decision |
| --- | --- |
| Language | Plain JavaScript, no TypeScript |
| Client | HTML, CSS, JS (ES modules) without a framework; Vite for the dev server and the build |
| Who logs in | Business owner only (email + password). Employees have calendars but no login |
| Customers | No account. Book with full name + phone; phone identifies them per business |
| Picking a time | Customers choose from the available slots the system calculates |
| Working hours | Weekly hours per employee + specific days off; slots every 15 minutes |
| Cancellations | Only the business cancels. Customers call the business |
| Notifications | No SMS or email |
| Automated tests | None (not required). Manual test plan in `docs/TEST-PLAN.md` |
| Time zone | Israel only, no conversion |
| Demo | Runs locally on the laptop |
| Colors | Teal palette, suits all business types |
| Design | Design system in `client/style.css` (tokens + components), Heebo font. See `docs/DESIGN.md` |

## Done

- Customers, services and appointments management
- Overlap check inside a transaction with a lock
- Business sign up / log in (bcrypt + JWT), data separated per business
- Public booking page `/book/<slug>` (name + phone, no account)
- Hebrew UI through i18n; server returns error codes
- Vite: dev server with hot reload and `/api` proxy, production build served by Express
- Design system: tokens, components, Heebo font, status badges (`docs/DESIGN.md`)

## Next (in this order)

1. **Employees:** list per business, active/inactive, which services each employee gives.
2. **Working hours:** weekly hours per employee and days off.
3. **Free-slot algorithm:** for a service + date, list available start times per employee
   (the main algorithm for the defense). Overlap check becomes per employee.
4. **Booking page uses slots:** customer picks service → date → a slot (and optionally an employee).
5. **Business calendar:** daily and weekly view per employee.
6. **Reports:** income per month, popular services, cancellation rate, load per employee.
7. **Hardening:** login rate limit, input length limits (see backend rules).

## Possible extensions (only if time allows)

Customer self-cancellation by link, SMS/email reminders, waiting list, recurring appointments,
employee logins, online deployment.
