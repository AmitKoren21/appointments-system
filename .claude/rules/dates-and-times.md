---
paths:
  - "server/**/*.js"
  - "client/**/*.{js,jsx}"
  - "server/db/**/*"
---

# Dates and times

The system works in Israel time only. The only conversion is in `nowDateTime()` (`server/dateTime.js`), which reads
Israel's clock because Vercel's clock is UTC. Never read the server's local time (`getHours()`, SQL `NOW()`) for a rule.

## Storage

- Appointment moments are `TIMESTAMP` (without time zone): `start_time`, `end_time`.
- Weekly working hours use `TIME` (`09:00`) and a weekday number `0-6` (0 = Sunday, like
  JavaScript's `getDay()`).
- Specific days off use `DATE`. A break has two `TIME`s and either a weekday or a `DATE`.
- `server/db.js` makes `pg` return `TIMESTAMP` as plain text (`"2027-01-05 10:00:00"`). Keep it that way.

## Formats

| Where | Format | Example |
| --- | --- | --- |
| API in (request) | `YYYY-MM-DD HH:MM` | `2027-01-05 10:00` |
| API out, database | `YYYY-MM-DD HH:MM:SS` | `2027-01-05 10:00:00` |
| Date only | `YYYY-MM-DD` | `2027-01-05` |
| Time only | `HH:MM` | `09:30` |
| Shown to the user | `DD/MM/YYYY`, `HH:MM` (24h) | `05/01/2027`, `09:30` |

## Calculations

- Do time math in **minutes since midnight** (integers), e.g. `09:30` → `570`. Convert with two small
  helpers in `server/dateTime.js` (`toMinutes('09:30')` and `toTime(570)`), not with `Date` objects.
  This avoids time zone and daylight-saving surprises and is easy to explain.
- In SQL, use `timestamp + make_interval(mins => $n)` for "start + duration".
- Free times are one service length apart, from the start of each free gap rounded up to :00, :15, :30 or :45
  (`ROUND_MINUTES = 15` in `server/slots.js`).
- An appointment fits a free gap when `slot_start + duration <= gap_end`.
- Compare `"HH:MM"` or `"YYYY-MM-DD HH:MM"` strings only when both have the exact same format;
  otherwise convert to minutes first.

## In the browser

- Today's date: build `YYYY-MM-DD` from local `getFullYear()/getMonth()/getDate()`, never from
  `toISOString()` (that's UTC and can give yesterday's date).
- Format for display by cutting the string (`value.slice(11, 16)` for the time) instead of
  `new Date(value)`.
- `PickerField` takes and returns text: `YYYY-MM-DD`, or `HH:MM` with `type="time"`. The MUI pickers inside it
  work with `dayjs` objects; keep `dayjs` there (and in `minDate`), not in the rest of the code.
- `react-big-calendar` works with `Date` objects; they are made only in `CalendarGrid.jsx`.

## Rules

- No bookings in the past (compare with the current Israel time on the server).
- Bookings must fit inside the business's opening hours (`server/openingHours.js`), if they are set.
- Bookings must also fit inside the employee's own working hours for that weekday, if they have any, and
  not fall on a day off (`checkWorkingTime()` in `server/workingHours.js`) or overlap a break (`isOnBreak()` in
  `server/breaks.js`).
