# API

All endpoints are under `/api`, accept and return JSON, and report errors as
`{ "error": "CODE" }` (translated in `client/locales/he.js`).
A request body may be at most 20kb (`express.json({ limit: '20kb' })` in `server/app.js`).

(auth) = requires `Authorization: Bearer <token>` (from signup or login). All (auth) data is limited to
the logged-in business.

## Auth

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/auth/signup` | `name, email, password, slug` | 201 `{ token, business }` | `AUTH_FIELDS_REQUIRED`, `NAME_TOO_LONG`, `EMAIL_TOO_LONG`, `EMAIL_INVALID`, `SLUG_INVALID`, `PASSWORD_TOO_SHORT`, 409 `EMAIL_EXISTS`, 409 `SLUG_EXISTS`, 429 `TOO_MANY_ATTEMPTS` |
| POST | `/auth/login` | `email, password` | 200 `{ token, business }` | `AUTH_FIELDS_REQUIRED`, `EMAIL_TOO_LONG`, 401 `INVALID_CREDENTIALS`, 429 `TOO_MANY_ATTEMPTS` |
| GET (auth) | `/auth/me` | | 200 `{ id, name, slug, email }` | 401 `UNAUTHORIZED` |
| PATCH (auth) | `/auth/password` | `current_password, new_password` | 204 | `AUTH_FIELDS_REQUIRED`, `PASSWORD_TOO_SHORT`, `CURRENT_PASSWORD_WRONG`, 401 `UNAUTHORIZED`, 429 `TOO_MANY_ATTEMPTS` |

Rules: password at least 6 characters; `slug` is 3-30 lowercase English letters, digits or `-`.

Limits per 15 minutes, counted by the visitor's IP address (`server/loginLimits.js`): 5 failed logins for one
email, 20 failed logins for all emails, 10 sign ups. A wrong `current_password` counts as a failed login. A 429 answer has a `Retry-After` header with the seconds
left; the client shows it in minutes.

## Public booking (no login)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/public/:slug` | | 200 `{ name, services: [{ id, name, duration_minutes, price }], employees: [{ id, full_name, service_ids, working_hours, days_off }], opening_hours: [{ weekday, open_time, close_time }] }` | 404 `BUSINESS_NOT_FOUND` |
| GET | `/public/:slug/slots?service_id=&date=YYYY-MM-DD` | | 200 `[{ id, full_name, slots: ["09:00", "09:45"] }]` | `SERVICE_ID_INVALID`, `DATE_REQUIRED`, `DATE_INVALID`, 404 `BUSINESS_NOT_FOUND`, 404 `SERVICE_NOT_FOUND`, 409 `SERVICE_INACTIVE` |
| POST | `/public/:slug/appointments` | `full_name, phone, service_id, employee_id, start_time, notes?` | 201 `{ id, start_time, end_time }` | `BOOKING_FIELDS_REQUIRED`, `NAME_TOO_LONG`, `PHONE_INVALID`, `SERVICE_ID_INVALID`, `EMPLOYEE_ID_INVALID`, `START_TIME_INVALID`, `NOTES_TOO_LONG`, `TIME_IN_PAST`, 404 `SERVICE_NOT_FOUND`, 404 `EMPLOYEE_NOT_FOUND`, 409 `SERVICE_INACTIVE`, 409 `EMPLOYEE_INACTIVE`, 409 `EMPLOYEE_SERVICE_MISMATCH`, 409 `OUTSIDE_OPENING_HOURS`, 409 `EMPLOYEE_DAY_OFF`, 409 `OUTSIDE_WORKING_HOURS`, 409 `EMPLOYEE_ON_BREAK`, 409 `APPOINTMENT_OVERLAP` |

GET returns only active employees, and only active services that at least one of them gives. Here `days_off` is
a list of dates (`["2027-01-05"]`). Breaks aren't sent; they are only missing from the free times.
`slots` returns every active employee who gives the service, with start times (`"HH:MM"`) that can be booked
on that date, one service length apart in each free gap. An employee who doesn't work that day, or is full, has an empty list, and so does everyone on a past date.
The customer is matched by phone within the business; a new phone creates a new customer.

## Customers (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/customers?search=` | | 200 list (search by name or phone) | |
| POST | `/customers` | `full_name, phone, email?` | 201 customer | `CUSTOMER_FIELDS_REQUIRED`, `NAME_TOO_LONG`, `PHONE_INVALID`, `EMAIL_TOO_LONG`, 409 `PHONE_EXISTS` |
| PUT | `/customers/:id` | `full_name, phone, email?` | 200 customer | same as POST, 404 `CUSTOMER_NOT_FOUND` |
| GET | `/customers/:id/appointments` | | 200 `[{ id, start_time, end_time, status, notes, price, service_name, employee_name }]`, newest first, also cancelled ones | 404 `CUSTOMER_NOT_FOUND` |
| DELETE | `/customers/:id` | | 204 (also deletes their appointments) | 404 `CUSTOMER_NOT_FOUND` |

## Services (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/services` | | 200 list, active first | |
| POST | `/services` | `name, duration_minutes, price, active?` (default `true`) | 201 service | `SERVICE_FIELDS_INVALID`, `NAME_TOO_LONG`, `SERVICE_ACTIVE_INVALID` |
| PUT | `/services/:id` | `name, duration_minutes, price, active` | 200 service | same as POST, 404 `SERVICE_NOT_FOUND` |

A new service is linked to all the active employees of the business.
PUT doesn't change appointments already booked: they keep their length and price.
A service with `active: false` is hidden: it can't be booked (409 `SERVICE_INACTIVE`), and appointments already booked keep it. There is no DELETE.

## Employees (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/employees` | | 200 `[{ id, full_name, active, service_ids, working_hours, days_off, breaks }]`, active first | |
| POST | `/employees` | `full_name, service_ids, active?` (default `true`) | 201 employee | `EMPLOYEE_NAME_REQUIRED`, `NAME_TOO_LONG`, `EMPLOYEE_ACTIVE_INVALID`, `SERVICE_ID_INVALID`, 404 `SERVICE_NOT_FOUND` |
| PUT | `/employees/:id` | `full_name, service_ids, active` | 200 employee | same as POST, 404 `EMPLOYEE_NOT_FOUND` |
| PUT | `/employees/:id/working-hours` | `days: [{ weekday, open_time, close_time }]` | 200 the saved list | `WORKING_HOURS_REQUIRED` (no days), `WORKING_HOURS_INVALID` (bad or repeated day, bad time, end not after start), 404 `EMPLOYEE_NOT_FOUND` |
| DELETE | `/employees/:id/working-hours` | | 204, the opening hours apply again | 404 `EMPLOYEE_NOT_FOUND` |
| POST | `/employees/:id/days-off` | `day` (`YYYY-MM-DD`) | 201 `{ id, day }` | `DATE_REQUIRED`, `DATE_INVALID`, `DAY_OFF_IN_PAST`, 404 `EMPLOYEE_NOT_FOUND`, 409 `DAY_OFF_EXISTS` |
| DELETE | `/employees/:id/days-off/:dayOffId` | | 204 | 404 `DAY_OFF_NOT_FOUND` |
| POST | `/employees/:id/breaks` | `start_time, end_time` (`HH:MM`), and `weekdays: [0, 1]` (every week) or `day` (`YYYY-MM-DD`, once) | 201 `[{ id, weekday, day, start_time, end_time }]`, one for each weekday | `BREAK_WEEKDAYS_INVALID` (none, bad or repeated), `DATE_REQUIRED`, `DATE_INVALID`, `BREAK_HOURS_REQUIRED`, `BREAK_HOURS_INVALID` (bad time, end not after start), `BREAK_IN_PAST`, 404 `EMPLOYEE_NOT_FOUND`, 409 `BREAK_OVERLAP` |
| DELETE | `/employees/:id/breaks/:breakId` | | 204 | 404 `BREAK_NOT_FOUND` |

`service_ids` is the full list of services the employee gives (may be empty); PUT replaces the old list.
`working_hours` has the shape of the opening hours; an empty list means the employee works in all the
opening hours. `days_off` is `[{ id, day, appointments_count }]` from today on, where `appointments_count`
is the number of scheduled appointments already booked on that day. They aren't cancelled automatically.
`breaks` is `[{ id, weekday, day, start_time, end_time, appointments_count }]`: a weekly break has `day: null`, a one-time
break has `weekday: null` and is listed from today on. Here `appointments_count` is the number of scheduled appointments
that haven't ended yet and overlap the break. If one of the `weekdays` overlaps an existing weekly break, none is added.
POST and PUT of an employee return only `id, full_name, active, service_ids`.
An employee has no DELETE: an employee who left is saved with `active: false`, which blocks new bookings and
keeps the existing appointments.

## Opening hours (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/opening-hours` | | 200 `[{ weekday, open_time, close_time }]`, only the open days | |
| PUT | `/opening-hours` | `days: [{ weekday, open_time, close_time }]` | 200 the saved list | `OPENING_HOURS_REQUIRED` (no days), `OPENING_HOURS_INVALID` (bad or repeated day, bad time, closing not after opening) |

`weekday` is 0-6 (0 = Sunday), times are `"HH:MM"`. PUT replaces the whole week: a day that isn't
sent is closed. An empty list from GET means the hours were never set, and bookings aren't limited.

## Calendar (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` | | 200 `{ appointments, blocked_times }` for all the employees | `DATE_REQUIRED`, `DATE_INVALID`, `DATE_RANGE_INVALID` (`to` before `from`, or more than 7 days) |

Both dates are included. `appointments` has the scheduled appointments only, with the same fields as `GET /appointments`.
`blocked_times` is `[{ employee_id, date, start_time, end_time, reason }]`, the times when the employee can't be booked.
`reason` is `not_working` (closed, or outside the employee's hours), `break` or `day_off`; `end_time` may be `"24:00"`.

## Reports (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/reports?from=YYYY-MM-DD&to=YYYY-MM-DD` | | 200 `{ totals, months, services, employees }` | `DATE_REQUIRED`, `DATE_INVALID`, `REPORT_RANGE_INVALID` (`to` before `from`, or more than 366 days) |

Both dates are included. An appointment belongs to the date it starts on.

- `months`: `[{ month: "YYYY-MM", income, expected_income, appointments_count, cancelled_count }]`, also months without
  appointments. `income` is from appointments that ended, `expected_income` from ones that haven't. `appointments_count`
  includes the cancelled ones; the cancellation rate is `cancelled_count / appointments_count`. `totals` has the same fields.
- `services`: `[{ id, name, appointments_count }]`, the most booked first, without cancelled appointments.
- `employees`: `[{ id, full_name, booked_minutes, available_minutes }]`; the occupancy is the first divided by the second.
  `available_minutes` is 0 when no working hours are known for these dates.

Here money is a number, not a string.

## Appointments (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/appointments?date=YYYY-MM-DD` | | 200 list with customer, service and employee details | `DATE_REQUIRED`, `DATE_INVALID` |
| POST | `/appointments` | `customer_id` or `new_customer: { full_name, phone }`, and `service_id, employee_id, start_time, notes?` | 201 appointment | `APPOINTMENT_FIELDS_REQUIRED`, `CUSTOMER_ID_INVALID`, `SERVICE_ID_INVALID`, `EMPLOYEE_ID_INVALID`, `NOTES_TOO_LONG`, `START_TIME_INVALID`, `TIME_IN_PAST`, 404 `CUSTOMER_NOT_FOUND`, 404 `SERVICE_NOT_FOUND`, 404 `EMPLOYEE_NOT_FOUND`, 409 `SERVICE_INACTIVE`, 409 `EMPLOYEE_INACTIVE`, 409 `EMPLOYEE_SERVICE_MISMATCH`, 409 `OUTSIDE_OPENING_HOURS`, 409 `EMPLOYEE_DAY_OFF`, 409 `OUTSIDE_WORKING_HOURS`, 409 `EMPLOYEE_ON_BREAK`, 409 `APPOINTMENT_OVERLAP`; for a new customer also `CUSTOMER_FIELDS_REQUIRED`, `NAME_TOO_LONG`, `PHONE_INVALID`, 409 `PHONE_EXISTS` |
| GET | `/appointments/:id/slots?service_id=&date=YYYY-MM-DD` | | 200 `[{ id, full_name, slots }]`, like the public slots, without counting this appointment as taken | `SERVICE_ID_INVALID`, `DATE_REQUIRED`, `DATE_INVALID`, 404 `APPOINTMENT_NOT_FOUND`, 404 `SERVICE_NOT_FOUND`, 409 `SERVICE_INACTIVE` |
| PUT | `/appointments/:id` | `service_id, employee_id, start_time, notes?` | 200 appointment | `SERVICE_ID_INVALID`, `EMPLOYEE_ID_INVALID`, `NOTES_TOO_LONG`, `START_TIME_INVALID`, `TIME_IN_PAST`, 404 `APPOINTMENT_NOT_FOUND`, 404 `SERVICE_NOT_FOUND`, 404 `EMPLOYEE_NOT_FOUND`, 409 `APPOINTMENT_CANCELLED`, 409 `APPOINTMENT_ENDED`, 409 `SERVICE_INACTIVE` (only when moving to another service), and the 409 codes of POST about the employee and the time |
| PATCH | `/appointments/:id/cancel` | | 200 appointment | 404 `APPOINTMENT_NOT_FOUND` |

A `new_customer` is saved together with the appointment, only if the time can be booked. A phone that is
already in the list is refused (`PHONE_EXISTS`); the booking page is different, there it means the same customer.

PUT keeps the customer. With the same service the appointment keeps the `price` and length it was booked with; another service
brings its current ones. If the service, employee and time are the same, only the notes are saved and the time isn't checked again.
The list has `price` and `duration_minutes` of the appointment itself, not of the service.

`start_time` format: `"YYYY-MM-DD HH:MM"` (checked; anything else is 400 `START_TIME_INVALID`).
A start time before the current Israel time is 400 `TIME_IN_PAST`, on both booking paths. Times come back as `"YYYY-MM-DD HH:MM:SS"`
(no time zone).

## Input limits

- Names (business, customer, service, employee) up to 100 characters, emails up to 100 (`NAME_TOO_LONG`,
  `EMAIL_TOO_LONG`), notes up to 500 (`NOTES_TOO_LONG`). The limits are in `server/validation.js`.
- Ids must be positive whole numbers. A bad id in the URL (`/customers/abc`) is 404 `..._NOT_FOUND`;
  a bad `customer_id` / `service_id` / `employee_id` in the body is 400 `CUSTOMER_ID_INVALID` /
  `SERVICE_ID_INVALID` / `EMPLOYEE_ID_INVALID`.
- A service's `duration_minutes` is a whole number from 1 to 1440 (a day), and `price` is 0 to
  999999.99; anything else is 400 `SERVICE_FIELDS_INVALID`.

## Status codes

400 invalid input · 401 not logged in / bad credentials · 404 not found (including other
businesses' records) · 409 conflict · 413 `BODY_TOO_LARGE` · 500 `SERVER_ERROR`.

Any endpoint: a body that isn't valid JSON is 400 `INVALID_JSON`; a body over 20kb is 413
`BODY_TOO_LARGE`; a broken % code in the address or a NUL character in a text is 400 `INVALID_REQUEST`.
