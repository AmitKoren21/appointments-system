# Development

## Requirements

- Node.js 20.19+ or 22.12+ (required by Vite 8)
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
| `pnpm dev` | Express (`[api]`) and Vite (`[web]`) in one terminal. Open `http://localhost:5173`. component changes apply in place (Fast Refresh), other JS/HTML changes reload the page, `src/` changes restart Express. Ctrl+C stops both |
| `pnpm build` | builds the client into `dist/` |
| `pnpm start` | builds, then runs Express alone on `PORT`, serving `dist/` (the way to run the demo) |
| `pnpm db:init` | drops and recreates all tables + demo data |

## Trying it out

1. Open `http://localhost:5173` (or `http://localhost:3002` after `pnpm start`) and log in with `demo@example.com` / `123456`,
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
| `EADDRINUSE` | the port is taken; change `PORT` in `.env` (Vite picks the next free port by itself and prints it) |
| `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` | a package in `pnpm-lock.yaml` is less than a day old. Don't turn the rule off: pin the newest version that is at least a day old (`pnpm add -D vite@<version>`) and commit the new lockfile |
| `Cannot GET /` on port 3002 | `dist/` was not built: use `pnpm start`, or `pnpm dev` and port 5173 |
| Booking page in dev shows the business screen | open `/book/<slug>` on 5173 after restarting `pnpm dev` (the rewrite is in `vite.config.mjs`) |
| Old client version on port 3002 | run `pnpm build` again (or just `pnpm start`) |
| `[vite] http proxy error ... ECONNREFUSED` | Express isn't running or crashed: look at the `[api]` lines |
| Blank page, `404 /api.js` in the console | the proxy key in `vite.config.mjs` must be `'/api/'` (with the slash), otherwise the client file `api.js` is sent to Express |
| Logged out right away | the token is invalid (e.g. `JWT_SECRET` changed); log in again |

## Git

```bash
git add .
git commit -m "Short description of the change"
git push
```
Remote: `https://github.com/AmitKoren21/appointments-system` (private).
