# API

All endpoints are under `/api`, accept and return JSON, and report errors as
`{ "error": "CODE" }` (translated in `public/locales/he.js`).
A request body may be at most 20kb (`express.json({ limit: '20kb' })` in `src/server.js`).

(auth) = requires `Authorization: Bearer <token>` (from signup or login). All (auth) data is limited to
the logged-in business.

## Auth

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/auth/signup` | `name, email, password, slug` | 201 `{ token, business }` | `AUTH_FIELDS_REQUIRED`, `EMAIL_INVALID`, `SLUG_INVALID`, `PASSWORD_TOO_SHORT`, 409 `EMAIL_EXISTS`, 409 `SLUG_EXISTS` |
| POST | `/auth/login` | `email, password` | 200 `{ token, business }` | `AUTH_FIELDS_REQUIRED`, 401 `INVALID_CREDENTIALS` |
| GET (auth) | `/auth/me` | | 200 `{ id, name, slug, email }` | 401 `UNAUTHORIZED` |

Rules: password at least 6 characters; `slug` is 3-30 lowercase English letters, digits or `-`.

## Public booking (no login)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/public/:slug` | | 200 `{ name, services: [{ id, name, duration_minutes, price }] }` | 404 `BUSINESS_NOT_FOUND` |
| POST | `/public/:slug/appointments` | `full_name, phone, service_id, start_time, notes?` | 201 `{ id, start_time, end_time }` | `BOOKING_FIELDS_REQUIRED`, `PHONE_INVALID`, `START_TIME_INVALID`, `TIME_IN_PAST`, 404 `SERVICE_NOT_FOUND`, 409 `APPOINTMENT_OVERLAP` |

The customer is matched by phone within the business; a new phone creates a new customer.

## Customers (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/customers?search=` | | 200 list (search by name or phone) | |
| POST | `/customers` | `full_name, phone, email?` | 201 customer | `CUSTOMER_FIELDS_REQUIRED`, `PHONE_INVALID`, 409 `PHONE_EXISTS` |
| PUT | `/customers/:id` | `full_name, phone, email?` | 200 customer | same as POST, 404 `CUSTOMER_NOT_FOUND` |
| DELETE | `/customers/:id` | | 204 (also deletes their appointments) | 404 `CUSTOMER_NOT_FOUND` |

## Services (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/services` | | 200 list | |
| POST | `/services` | `name, duration_minutes, price` | 201 service | `SERVICE_FIELDS_INVALID` |

## Appointments (auth)

| Method | Path | Body | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/appointments?date=YYYY-MM-DD` | | 200 list with customer and service details | `DATE_REQUIRED`, `DATE_INVALID` |
| POST | `/appointments` | `customer_id, service_id, start_time, notes?` | 201 appointment | `APPOINTMENT_FIELDS_REQUIRED`, `START_TIME_INVALID`, 404 `CUSTOMER_NOT_FOUND`, 404 `SERVICE_NOT_FOUND`, 409 `APPOINTMENT_OVERLAP` |
| PATCH | `/appointments/:id/cancel` | | 200 appointment | 404 `APPOINTMENT_NOT_FOUND` |

`start_time` format: `"YYYY-MM-DD HH:MM"` (`:SS` optional); `date` format: `"YYYY-MM-DD"`.
Both must be a real date and time (`2027-02-30` or `25:00` answer 400), checked in
`src/validation.js` before the value reaches the database. Times come back as `"YYYY-MM-DD HH:MM:SS"`
(no time zone).

## Status codes

400 invalid input · 401 not logged in / bad credentials · 404 not found (including other
businesses' records) · 409 conflict · 413 `BODY_TOO_LARGE` · 500 `SERVER_ERROR`.

Any endpoint with a body can also answer 400 `JSON_INVALID` (the body is not valid JSON) or
413 `BODY_TOO_LARGE` (over 20kb). The global error handler in `src/server.js` sends both.
