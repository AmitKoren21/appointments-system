---
paths:
  - "server/routes/**/*.js"
  - "server/server.js"
  - "docs/API.md"
---

# API design

## URLs

- Resources are plural nouns under `/api`: `/api/employees`, `/api/services`.
- Child resources go under their parent: `/api/employees/:id/working-hours`.
- Actions that aren't plain CRUD use a verb sub-path with POST or PATCH:
  `PATCH /api/appointments/:id/cancel`.
- Public (no login) endpoints live only under `/api/public/:slug/...`.
- Query parameters for filters: `?date=YYYY-MM-DD`, `?search=...`, `?employee_id=...`.

## Methods and responses

| Action | Method | Success |
| --- | --- | --- |
| List | GET `/things` | 200 array (empty array, never 404) |
| Get one | GET `/things/:id` | 200 object |
| Create | POST `/things` | 201 the created object |
| Update | PUT `/things/:id` (all fields) | 200 the updated object |
| Action | PATCH `/things/:id/action` | 200 the updated object |
| Delete | DELETE `/things/:id` | 204 no body |

- JSON fields are `snake_case`, matching the database columns.
- Never return secret or internal columns (`password_hash`).
- Times are sent as `"YYYY-MM-DD HH:MM"` and returned as `"YYYY-MM-DD HH:MM:SS"`; dates
  `"YYYY-MM-DD"`.
- Money is in shekels. It is stored as `NUMERIC(8,2)`, and `pg` returns `NUMERIC` as a string
  (`"120.00"`), so the client shows it with `Number(price)`.
- Public endpoints (`/api/public/...`) return only the fields the booking page needs, not the
  whole row (no customer ids, phones or notes of others).

## Errors

- Body is always `{ "error": "UPPER_SNAKE_CODE" }`, nothing else. No Hebrew, no stack traces.
- 400 invalid or missing input · 401 not logged in · 404 not found or belongs to another business
  · 409 conflict (duplicate, overlap, outside working hours) · 413 `BODY_TOO_LARGE` · 429 too many attempts
  · 500 `SERVER_ERROR` (from the global handler only).
- One specific code per reason (`PHONE_INVALID`, not a generic `INVALID_INPUT`), so the client
  can show a precise Hebrew message.

## Checklist: adding a new resource

1. New migration in `server/db/migrations/` that creates the table, with `business_id` (see database rules) + seed rows in `server/initDb.js`.
2. Router `server/routes/<resource>.js` with `router.use(requireAuth)` and business filtering.
3. Mount it in `server/server.js`.
4. Error codes in `client/locales/he.js`.
5. UI: a component in `client/components/` (or a new tab in `Dashboard.jsx`), texts in `he.js`.
6. Document in `docs/API.md` and `docs/DATABASE.md`.
