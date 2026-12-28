# Development

## Requirements

- Node.js 20.19+ or 22.12+ (required by Vite 8)
- pnpm (`npm install -g pnpm`)
- PostgreSQL: a free [Neon](https://neon.tech) project (online, the default), or Postgres.app on the
  laptop as an offline backup. DBeaver or pgAdmin are handy for looking at the data in either one

## First-time setup

```bash
pnpm install
cp server/.env.example server/.env   # then edit the values
cp client/.env.example client/.env   # API_PORT = the same number as PORT in server/.env
pnpm db:init                         # first time only: DELETES everything in DATABASE_URL's database, then creates the tables + demo data
pnpm dev
```

## Database

**Neon (default, online).** Sign up at neon.tech, create a project in the Frankfurt region
(`eu-central-1`, closest to Israel), and copy its connection string into `DATABASE_URL` in
`server/.env`. Replace the end of the string with `?sslmode=verify-full`: `pg` warns about
`sslmode=require` on every start, and `verify-full` is the same check without the warning. Then
run `pnpm db:init` once. Free plan limits (per month, reset each billing period): 100 compute
hours, 5 GB transfer, 1 GB storage. The database sleeps after 5 idle minutes and wakes on the
next query, so the first request after a break is a little slower. Neon needs internet.

**Postgres.app (backup, offline).** Start the server in Postgres.app, create a database called
`appointments` (DBeaver: Databases -> Create New Database), put the local URL from
`server/.env.example` into `DATABASE_URL`, and run `pnpm db:init`. Switching between the two is
only a change of `DATABASE_URL` and a restart of `pnpm dev`. Each database has its own tables, so
run `pnpm db:migrate` on both after a schema change. Before the defense, prepare both, in
case there is no internet in the room.

## Environment variables

Each side has its own `.env`, next to its code. Neither is committed; new variables go into the
matching `.env.example` with a placeholder value.

| File | Variable | Example | Purpose |
| --- | --- | --- | --- |
| `server/.env` | `PORT` | `3002` | port the server listens on |
| `server/.env` | `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/appointments` | PostgreSQL connection |
| `server/.env` | `JWT_SECRET` | any long random text | signs login tokens; without it a weak default is used and a warning is printed. On Vercel it is required |
| `client/.env` | `API_PORT` | `3002` | where the Vite dev server sends `/api`; must equal `PORT` above. Only used by `pnpm dev` |

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Express (`[api]`) and Vite (`[web]`) in one terminal. Open `http://localhost:5173`. component changes apply in place (Fast Refresh), other JS/HTML changes reload the page, `server/` changes restart Express. Ctrl+C stops both |
| `pnpm build` | builds the client into `client/dist/` |
| `pnpm start` | builds, then runs Express alone on `PORT`, serving `client/dist/` (the way to run the demo) |
| `pnpm db:migrate` | runs the new files in `server/db/migrations/`, keeps the data. Run it after a `git pull` that adds a migration; running it again does no harm |
| `pnpm db:demo` | adds 3 employees, 80 customers and 7 months of appointments (half a year back, 4 weeks ahead) to the demo business. Deletes nothing and leaves other businesses alone. Run it again any time: it fills only empty days, so it adds just the new ones |
| `pnpm db:init` | **deletes all data**: drops and recreates all tables + demo data |

## Trying it out

1. Open `http://localhost:5173` (or `http://localhost:3002` after `pnpm start`) and log in with `demo@example.com` / `123456`,
   or sign up a new business.
2. Copy the booking link from the top of the business screen and open it in another tab to book
   as a customer.
3. The booking shows up on the business screen for that day.

## Deploying to Vercel

Not done yet. Only the owner of the GitHub and Vercel accounts can do it. **Never run `pnpm db:init` while `DATABASE_URL`
points to Neon: it deletes all the data, also of the online site.**

1. On the laptop: `git pull`, `pnpm install`, `pnpm db:migrate`.
2. Sign up at [vercel.com/signup](https://vercel.com/signup) with GitHub, on the free Hobby plan.
3. Open [vercel.com/new](https://vercel.com/new), let Vercel access the repository `appointments-system`, and press Import.
4. Leave the build settings as they are (they come from `vercel.json`). Under Environment Variables add two, for
   **Production** only, as type Secret:
   - `DATABASE_URL`: the value from `server/.env`. The host should contain `-pooler` (Neon: Connect → Connection pooling)
     and the end should be `?sslmode=verify-full`.
   - `JWT_SECRET`: a new random value. Create it with
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
5. Press Deploy. After that every merge to `main` deploys by itself.
6. Run the section "Vercel" in `docs/TEST-PLAN.md`.

A changed variable takes effect only after a new deployment (Deployments → ⋯ → Redeploy). A change that adds a migration
needs `pnpm db:migrate` from the laptop **before** the merge, because the new code goes online right after it. Every other
branch gets a preview address; its pages open, but the API answers 500 there, because the variables are for Production only.
That is on purpose: unfinished code must not touch the real data.

## Common problems

| Symptom | Cause / fix |
| --- | --- |
| `Cannot find module 'bcryptjs'` (or another package) | run `pnpm install` |
| `ECONNREFUSED ...:5432` | local PostgreSQL isn't running (Postgres.app: Start), or `DATABASE_URL` is wrong |
| `getaddrinfo ENOTFOUND ep-....neon.tech` | no internet, or a typo in the Neon host in `DATABASE_URL`; offline, switch to Postgres.app |
| `SECURITY WARNING: The SSL modes 'prefer', 'require'...` | end the Neon `DATABASE_URL` with `?sslmode=verify-full` |
| Error with SQLSTATE `53000` | the Neon free plan's monthly compute ran out; it resets next month. Switch to Postgres.app meanwhile |
| `password authentication failed` | username/password in `DATABASE_URL` don't match PostgreSQL |
| `relation "businesses" does not exist` | run `pnpm db:init` |
| `relation "opening_hours" does not exist` (or another table or column) | the code is newer than the database: run `pnpm db:migrate`. It keeps your data |
| `Migration failed, nothing was changed: ...` | the SQL error in the newest migration file, or no connection to the database. Fix it and run `pnpm db:migrate` again |
| `Failed to add demo data, nothing was changed: ...` | `relation ... does not exist`: run `pnpm db:migrate` first. `there is no demo business`: no business has the link name `demo` with the email `demo@example.com`; only `pnpm db:init` creates it |
| `EADDRINUSE` | the port is taken; change `PORT` in `server/.env` and `API_PORT` in `client/.env` (Vite picks the next free port for itself and prints it) |
| `[vite] http proxy error ... ECONNREFUSED` right after a port change | `API_PORT` in `client/.env` doesn't match `PORT` in `server/.env` |
| `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` | a package in `pnpm-lock.yaml` is less than a day old. Don't turn the rule off: pin the newest version that is at least a day old (`pnpm add -D vite@<version>`) and commit the new lockfile |
| `Cannot GET /` on port 3002 | `client/dist/` was not built: use `pnpm start`, or `pnpm dev` and port 5173 |
| Booking page in dev shows the business screen | open `/book/<slug>` on 5173 after restarting `pnpm dev` (the rewrite is in `client/vite.config.mjs`) |
| Old client version on port 3002 | run `pnpm build` again (or just `pnpm start`) |
| `[vite] http proxy error ... ECONNREFUSED` | Express isn't running or crashed: look at the `[api]` lines |
| Blank page, `404 /api.js` in the console | the proxy key in `client/vite.config.mjs` must be `'/api/'` (with the slash), otherwise the client file `api.js` is sent to Express |
| Vercel: every `/api` request answers 500, `FUNCTION_INVOCATION_FAILED` | open Logs in the Vercel project. `JWT_SECRET is missing`: add it and redeploy. A database error: check `DATABASE_URL` there |
| Logged out right away | the token is invalid (e.g. `JWT_SECRET` changed); log in again |

## Git

```bash
git add .
git commit -m "Short description of the change"
git push
```
Remote: `https://github.com/AmitKoren21/appointments-system` (private).
