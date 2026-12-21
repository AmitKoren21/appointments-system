---
paths:
  - "client/**/*"
---

# Client standards

## Text and language

- **No Hebrew strings in HTML or JS.** Every visible text comes from `client/locales/he.js`:
  - HTML: `data-i18n="section.key"` (text) or `data-i18n-placeholder="section.key"`.
  - JS: `t('section.key')`, with parameters `t('common.minutes', { n: 30 })`.
- Pages are `lang="he" dir="rtl"`. Inputs for email, password, phone, links and slugs get `dir="ltr"`.
- Server errors arrive as codes; the `api()` helper turns them into Hebrew with `t('errors.CODE')`.
- Copy style: short, friendly, plural/neutral address for customers ("בחרו שירות"), no exclamation
  marks, no "בהצלחה" in toasts unless the action could plausibly fail silently.

## Safety

- Text from a user or the database goes through `escapeHtml()` before `innerHTML`.
  Prefer `textContent` for plain text.
- Never put the JWT anywhere except `localStorage` under `token` and the `Authorization` header.

## Structure

- No framework. Vite serves `client/` in dev and builds it into `dist/`. One JS file per page:
  `app.js` (business screen), `book.js` (customer booking page). Shared code: `i18n.js`. If a helper is needed on both pages, move it
  into a shared file (e.g. `client/common.js`) instead of copying it a third time.
- Talk to the server only through the `api()` helper (adds the JWT, handles 401).
- Pages served under a sub-path (`book.html` at `/book/<slug>`) use absolute asset paths (`/style.css`).
- Every JS file is an ES module: share with `export`, use with `import ... from './file.js'`.
  Each page loads one entry script: `<script type="module" src="/app.js">`.
- Modules don't create global variables, so no inline handlers (`onclick="..."`) in HTML or in
  `innerHTML` templates. Put `data-action` / `data-id` on the button and handle clicks with one
  listener on the table (event delegation).
- A new page needs its HTML file in `client/` and an entry in `rolldownOptions.input` in
  `vite.config.mjs`; a page under a sub-path also needs an Express route in `src/server.js` and
  the dev rewrite in `vite.config.mjs`.
- Group code in `app.js` by screen with `// ---------- Section ----------` headers.

## UI patterns

- **Forms:** use HTML validation (`required`, `type`, `min`, `pattern`) first; show server errors in
  the page's `.message` box. Disable the submit button while the request runs, re-enable in `finally`,
  so a double click can't send twice.
- **Feedback:** success → green `.message` that hides after a few seconds; error → red `.message`
  that stays until the next action.
- **Destructive actions** (delete, cancel) ask `confirm(t('...'))` first and use `button.danger`.
- **Empty lists** show a row with `.empty` and a friendly text, never a blank table.
- **Loading:** if a request can take a moment, show the empty state only after the data arrives.
- **Times** are shown as `HH:MM` (24h) and dates as `DD/MM/YYYY` (see dates-and-times rules).

## Mobile

- The booking page is used mainly on phones: it must work at 360px width with no horizontal scroll.
- Tap targets at least 40px high; inputs at least 16px font (prevents iOS zoom).
- Tables on the business screen may scroll horizontally on small screens (wrap in a container with
  `overflow-x: auto`).

## Styling

- Use the CSS variables (design tokens) at the top of `client/style.css`, documented in
  `docs/DESIGN.md`. Never hard-code a color in a rule (add a variable); use the `--space-*` and `--radius-*` scales for spacing and corners. The palette is Teal, chosen to suit all business types.
- Reuse existing classes (`.card`, `.message`, `.hidden`, `.empty`, `button.secondary`,
  `button.danger`, `button.small`, `form.stacked`, `.two-cols`, `.badge`, `header.hero`) before adding new ones.
- Use logical properties (`margin-inline-start`) or test in RTL when adding spacing on one side.
