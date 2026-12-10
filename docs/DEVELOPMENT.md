# Development

## Requirements

- Node.js 18 or later (for `node --watch`)
- pnpm (`npm install -g pnpm`)
- PostgreSQL running locally (DBeaver or pgAdmin are handy for looking at the data)

## First-time setup

```bash
pnpm install
cp .env.example .env          # then edit the values
# create an empty database called "appointments" (DBeaver: Databases -> Create New Database)
pnpm db:init
pnpm dev
```

## Environment variables (`.env`)

| Variable | Example | Purpose |
| --- | --- | --- |
| `PORT` | `3002` | port the server listens on |
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/appointments` | PostgreSQL connection |
| `JWT_SECRET` | any long random text | signs login tokens; without it a weak default is used and a warning is printed |

`.env` is not committed. New variables go into `.env.example` with a placeholder value.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | server restarts on `src/` changes; browser reloads on any change |
| `pnpm start` | normal run, no auto-reload |
| `pnpm db:init` | drops and recreates all tables + demo data |

## Trying it out

1. Open `http://localhost:3002` and log in with `demo@example.com` / `123456`,
   or sign up a new business.
2. Copy the booking link from the top of the business screen and open it in another tab to book
   as a customer.
3. The booking shows up on the business screen for that day.

## Common problems

| Symptom | Cause / fix |
| --- | --- |
| `Cannot find module 'bcryptjs'` (or another package) | run `pnpm install` |
| `ECONNREFUSED ...:5432` | PostgreSQL isn't running, or `DATABASE_URL` is wrong |
| `password authentication failed` | username/password in `DATABASE_URL` don't match PostgreSQL |
| `relation "businesses" does not exist` | run `pnpm db:init` |
| `EADDRINUSE` | the port is taken; change `PORT` in `.env` |
| Logged out right away | the token is invalid (e.g. `JWT_SECRET` changed); log in again |

## Git

```bash
git add .
git commit -m "Short description of the change"
git push
```
Remote: `https://github.com/AmitKoren21/appointments-system` (private).
