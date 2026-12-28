# General standards

## Project decisions (don't change without asking the user)

- Plain JavaScript (CommonJS on the server, ES modules with JSX on the client). No TypeScript.
- Client: React + MUI (decided with the user, replacing the earlier "no framework" rule, see
  `docs/CHALLENGES.md` #24). Vite with `@vitejs/plugin-react` is the dev server and build tool;
  don't add other Vite plugins, UI libraries or client tooling without asking.
- **Use an existing component before writing our own** (decided with the user): first look in
  `@mui/material`, then in MUI X (`@mui/x-date-pickers`, `@mui/x-charts`), then in the packages already installed. Write our
  own only when nothing there fits, and say why in `docs/CHALLENGES.md`. A small wrapper that sets the
  defaults of an MUI component in one place is fine.
- No automated tests (not required by Mahat). Verify changes by running the app; the manual
  test plan is in `docs/TEST-PLAN.md`.
- Every new feature or fixed bug adds rows to `docs/TEST-PLAN.md`: the main path and at least one
  error path, with the exact Hebrew message the user should see.
- Israel only: one time zone (Asia/Jerusalem). "Now" comes only from `nowDateTime()`.
- The app runs on the student's laptop during development and is deployed to Vercel at the end,
  after the features (see `docs/CHALLENGES.md` #32). The database is a free Neon project (online), with
  Postgres.app as the offline backup; both work by changing only `DATABASE_URL`. The Vercel config is
  `vercel.json` and `api/index.js` (see `docs/CHALLENGES.md` #51).
- Planned scope and open items are in `docs/ROADMAP.md`. Check it before building a feature.
- New dependencies: only when they clearly save work, with the reason in `docs/CHALLENGES.md`.
  `pnpm-workspace.yaml` accepts only versions published at least a day ago; don't turn that off
  (see `docs/CHALLENGES.md` #22).

## Code style

- ES2020+, 2-space indentation, single quotes, semicolons, trailing commas in multi-line literals.
- `const` by default, `let` only when the value changes, never `var`.
- `async`/`await`, not `.then()` chains (except tiny one-liners in the browser).
- Functions do one thing and stay short (roughly under 40 lines). Extract helpers instead of nesting.
  React components are measured without their JSX: keep the logic short, and move a part of the
  JSX into a small component when the file passes ~150 lines.
- Early returns for invalid input instead of deep `if`/`else`.
- No magic numbers: name them (`const SLOT_MINUTES = 15;`) at the top of the file.
- Remove unused code, variables and `console.log` debugging before finishing.

## File layout

- The repo has two sides, `server/` and `client/`. Each keeps its own code, config and `.env`
  (with a `.env.example` next to it). The root holds only what both share: `package.json`, the
  lockfile, `pnpm-workspace.yaml`, `.editorconfig`, `.gitignore`, the docs and `.claude/`.
  A value both sides need (the server port) lives in both `.env` files, documented in both examples.
- Every code file (`.js`, `.jsx`, `.mjs`, `.sql`) starts with a one-line comment that says what it is for
  (`// Appointments management for the logged-in business`).
- Order inside a file: requires/imports, constants, helper functions (or small helper components),
  routes or the main code/component, then the exports.
- Server (CommonJS): one `module.exports` at the bottom. A file that shares several things exports
  an object listing all of them (`module.exports = { createToken, requireAuth };`); a file that
  shares a single thing (a router, the database pool) may export it directly
  (`module.exports = router;`).
- Client (ES modules): one export statement at the bottom, `export default AppointmentsTab;` for a
  component or hook, `export { api, getToken };` for a file of helpers. No `export` in front of
  each function.
- `.editorconfig` sets UTF-8, 2-space indentation and LF line endings for every editor.

## Comments

- A one-line comment above every route, exported function and non-obvious block.
- Explain *why*; explain *what* only for SQL, regex and algorithms.
- **Every algorithm** (e.g. free-slot search, overlap check) gets a comment block with:
  the idea in 1-3 sentences, the steps, and the time complexity with what `n` is.
  The student copies these into the project book and explains them at the defense.

## Naming

- Files: `camelCase.js` for modules and hooks (`useSending.js`), `PascalCase.jsx` for React
  components (`AppointmentsTab.jsx`), lowercase resource names for routers (`routes/employees.js`).
- Database columns and API JSON fields: `snake_case` (`full_name`, `start_time`).
- JavaScript variables and functions: `camelCase`; booleans read as questions (`isDev`, `hasOverlap`).
- Constants: `UPPER_SNAKE_CASE`.
- Error codes: `UPPER_SNAKE_CASE` (`APPOINTMENT_OVERLAP`).
- i18n keys: `section.camelCase` (`booking.successTitle`).

## Workflow

- Make the smallest change that does the job; don't refactor unrelated code in the same change.
- Before calling a change done: run `pnpm dev`, try the main path and one error path in the browser
  at `http://localhost:5173`. For client changes, also run `pnpm build` once to check the build.
- After a feature changes behavior, update the matching file in `docs/` and, if it changes the
  scope, mention that the proposal doc should be updated too.
- Suggest a commit after each working step, with a short English message in the imperative
  (`Add working hours`, `Fix overlap check for cancelled appointments`).
- Never commit `server/.env`, `client/.env`, `node_modules` or `client/dist`.

## Problems and decisions log (`docs/CHALLENGES.md`)

The student uses this file for the project book ("problems that came up and how they were solved")
and for the defense presentation, so keep it complete and honest.

- Add an entry **in the same change** whenever one of these happens:
  - a bug was found and fixed (not typos or trivial slips)
  - a design decision was made with real alternatives
  - a conflict came up: between requirements, between the proposal and the code, between the
    user's request and these standards, or between two features
  - a security, performance or concurrency issue was identified (even if it was prevented in time)
- Append at the end of the file with the next number, using the template at the top of the file.
- Write entries in **Hebrew** (it goes straight into the book); file names, functions and code stay
  in English.
- Be concrete: what happened, why, which alternatives were considered and why they lost, the fix,
  and the exact files. Include complexity when an algorithm is involved.
- Don't rewrite old entries; if a later change replaces a solution, add a new entry that refers
  to the old one by number.
- When finishing a task, tell the user if you added an entry.

## Explaining to the user

- The user is a student preparing for an oral defense. When explaining, answer in Hebrew, simply,
  and point to the exact file and function.
