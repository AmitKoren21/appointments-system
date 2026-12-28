---
paths:
  - "client/**/*"
---

# Client standards

## Text and language

- **No Hebrew strings in JSX or JS.** Every visible text comes from `client/locales/he.js`
  through `t('section.key')`, with parameters `t('common.minutes', { n: 30 })`.
- Pages are `lang="he" dir="rtl"`, and the MUI theme has `direction: 'rtl'`. Inputs for email,
  password, phone, links and slugs get `slotProps={{ htmlInput: { dir: 'ltr' } }}`.
- Server errors arrive as codes; the `api()` helper turns them into Hebrew with `t('errors.CODE')`.
- Copy style: short, friendly, plural/neutral address for customers ("בחרו שירות"), no exclamation
  marks, no "בהצלחה" in toasts unless the action could plausibly fail silently.

## Safety

- Render text from a user or the database as JSX text (`{c.full_name}`); React escapes it.
  Never use `dangerouslySetInnerHTML`.
- Never put the JWT anywhere except `localStorage` under `token` (`api.js`) and the
  `Authorization` header.

## Structure

- React + MUI, plain JavaScript with JSX. Components live in `client/components/`, one exported
  component per file (small helper components used only there may sit above it in the same file).
- Each page has an entry file (`main.jsx`, `book.jsx`) that renders `<AppProviders>` around its top
  component. A new page needs its HTML file, an entry file, and an entry in
  `rolldownOptions.input` in `client/vite.config.mjs`; a page under a sub-path also needs an Express route
  in `server/server.js`, the rewrite in `vercel.json` and the dev rewrite in `client/vite.config.mjs`.
- Shared code: `api.js` (server calls), `dates.js`, `i18n.js`, `feedback.jsx`, `useSending.js`.
  Don't copy a helper into a second component: move it into a shared file.
- Talk to the server only through `api()` (adds the JWT, handles 401).
- Function components and hooks only (`useState`, `useEffect`), no class components.
- Pages served under a sub-path (`book.html` at `/book/<slug>`) use absolute paths (`/book.jsx`).

## UI patterns

- **Forms:** HTML validation first (`required`, `type`, `min`, `pattern` through
  `slotProps.htmlInput`). Keep the fields in one `useState` object and run the request with
  `useSending()`, which disables the submit button while it runs and shows server errors.
- **Feedback:** `showMessage(text)` for success (green Snackbar, hides after 4 seconds);
  `showMessage(text, 'error')` for errors (red, stays until closed or the next action).
- **Destructive actions** (delete, cancel): `if (!(await confirm(text, buttonLabel))) return;`
  from `useFeedback()` (an MUI Dialog), never the browser's `confirm()`. Use `color="error"`.
- **Empty lists:** `ListTable` with `isEmpty` and a friendly `emptyText`, never a blank table.
- **Loading:** keep a list as `null` until it loads, so the empty text appears only after the data arrives.
- **Times** are shown as `HH:MM` (24h) and dates as `DD/MM/YYYY` (see dates-and-times rules).

## Mobile

- The booking page is used mainly on phones: it must work at 360px width with no horizontal scroll.
- Tap targets at least 40px high (the theme makes buttons 44px); inputs at least 16px font.
- Tables may scroll sideways on small screens (`ListTable` uses a `TableContainer`).
- Use responsive values (`direction={{ xs: 'column', sm: 'row' }}`) instead of media queries.

## Styling

- Colors, font, spacing and radius come from the theme (`client/theme.js`, documented in
  `docs/DESIGN.md`): use palette names (`'primary.main'`, `'text.secondary'`) and spacing numbers
  (`mt: 2` = 16px) in `sx`. Never hard-code a color in a component; add it to the theme.
  The palette is Teal, chosen to suit all business types.
- Change the look of an MUI component for the whole app in `theme.components`, not in every `sx`.
- In MUI 9 layout props go in `sx` (`<Stack sx={{ alignItems: 'center' }}>`), not as props.
- Look for an MUI component first (see "Use an existing component" in `general.md`), then reuse ours
  (`PageHeader`, `ListTable`, `PickerField`). Write a new one only when neither fits.
- Dates are chosen with `PickerField` (MUI X `DatePicker`), the hours of a break with `PickerField type="time"`
  (MUI X `TimePicker`), and appointment times with `TimeSlotPicker` (free times only), never with `<input type="date">` or `<input type="time">`.
