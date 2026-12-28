# Manual test plan

The detailed list of checks for each feature, for development. Add a row for each new feature.
The order to go through the whole system before the defense, with a place to mark pass or fail, is in
[the test flow (Hebrew)](https://claude.ai/artifact/96YygLe3oDGktqaiSjSgz4). It runs on the normal database and deletes nothing.

## Before testing: use a separate test database

**Never run `pnpm db:init` on the database you use.** It deletes everything in the database of `DATABASE_URL`,
including businesses that really signed up. The tables below expect an almost empty demo business, so they need a
database only for tests. Create an empty one in Postgres.app called `appointments_test`, and give its address in the
command itself. It wins over `server/.env`, so the file stays as it is:

```bash
export DATABASE_URL=postgresql://postgres:password@localhost:5432/appointments_test
pnpm db:init   # deletes and refills only appointments_test
pnpm dev       # the same terminal, so the app uses appointments_test too
```

Close that terminal when you finish. A new one uses `server/.env` again. Wherever a section below says
`pnpm db:init`, it means in that terminal. Open `http://localhost:5173`.

## Business account

| Test | Steps | Expected |
| --- | --- | --- |
| Sign up | Fill name, email, password (6+), link name → Sign up | The setup steps open ("ברוכים הבאים, בואו נכין את העסק לקבלת תורים") |
| Duplicate link name | Sign up with link name `demo` | "שם הקישור הזה כבר תפוס" |
| Short password | Password `123` | Browser or server rejects it |
| Log in | `demo@example.com` / `123456` | Business screen of "מספרת דוגמה" |
| Wrong password | `demo@example.com` / `wrong` | "אימייל או סיסמה שגויים" |
| Too many failed logins | `demo@example.com` with a wrong password 5 times, then the correct password | The 5 attempts show "אימייל או סיסמה שגויים". The next one, also with the correct password, shows "יותר מדי ניסיונות. אפשר לנסות שוב בעוד 15 דק'" without the blue hint |
| Allowed again | Wait 15 minutes (or run `DELETE FROM rate_limits;` in the test database), log in with the correct password | Business screen opens |
| A few mistakes | 4 wrong passwords, then the correct one, log out, 4 wrong passwords again | Never blocked: a successful login clears the failures |
| Other business not blocked | While the demo email is blocked, log in with another business from the same computer | Its business screen opens |
| Too many sign ups | Sign up 11 businesses within 15 minutes | The 11th shows "יותר מדי ניסיונות. אפשר לנסות שוב בעוד ... דק'" |
| Not registered yet | Log in with `new@example.com` / `123456` → click להרשמה in the blue hint | Red "אימייל או סיסמה שגויים", blue hint "עוד לא נרשמתם? אפשר לפתוח חשבון חדש עם האימייל הזה."; the sign-up card opens with `new@example.com` already filled in, and the red message disappears |
| Hint does not leak | Log in with `demo@example.com` / `wrong` | The same blue hint appears as for an unknown email (the server does not reveal which emails exist) |
| Hint only after failure | Open the login card, or switch to sign up and back | No blue hint until a login fails |
| Change the password | החשבון שלי → שינוי סיסמה: `123456`, then `abcdef` twice → שמירת הסיסמה | Green "הסיסמה שונתה"; after logging out `123456` shows "אימייל או סיסמה שגויים" and `abcdef` logs in. Change it back |
| Wrong current password | The same dialog with a wrong current password | "הסיסמה הנוכחית שגויה"; the dialog stays open and the business stays logged in |
| New passwords differ | Type two different new passwords | "שתי הסיסמאות החדשות לא זהות" |
| New password too short | New password `123` | The browser rejects it; the API answers 400 `PASSWORD_TOO_SHORT` ("הסיסמה צריכה להכיל לפחות 6 תווים") |
| Guessing the current password | A wrong current password 5 times, then the correct one | "יותר מדי ניסיונות. אפשר לנסות שוב בעוד 15 דק'"; the login screen is blocked too for this email from this computer |
| Log out | Click החשבון שלי → יציאה, refresh | Login screen stays |
| Invalid token | Set `localStorage.token` to garbage, refresh | Back to login screen |
| Data separation | Sign up a 2nd business | It sees no customers/services/appointments of the demo business |

## New business setup and opening hours

| Test | Steps | Expected |
| --- | --- | --- |
| Full setup | Sign up → שמירה והמשך → add a service → המשך → add an employee → המשך → העתקה → למסך הניהול | Each saved step gets a check mark, "הקישור הועתק", then the business screen with no blue reminder |
| Skip everything | Sign up → דילוג בינתיים three times → למסך הניהול | The last step notes "עוד לא הוספתם שירותים, ולכן לקוחות עדיין לא יכולים לקבוע תור."; the business screen shows "נשאר להשלים: שעות פתיחה, שירותים, עובדים" |
| Reminder stays | After skipping, refresh the page | The reminder is still there |
| Finish later | Click להשלמה, save the hours, skip the rest | The reminder shows only "נשאר להשלים: שירותים, עובדים"; להשלמה now opens the services step |
| Existing business | Log in as the demo business | No setup steps and no reminder |
| Closing before opening | Hours: opening 09:00, closing 08:00 → save | "שעת הסגירה צריכה להיות אחרי שעת הפתיחה" |
| No open day | Uncheck all days → save | "יש לבחור לפחות יום פתוח אחד" |
| Hours on the booking page | `/book/demo`, choose a Tuesday, then a Saturday | "פתוח ביום הזה בין 09:00 ל-19:00", then "העסק סגור ביום הזה, בחרו תאריך אחר" |
| Ends exactly at closing | Business screen, קביעת תור חדש: 45-minute service on a Friday | No free time is later than `13:15`, so every appointment ends by 14:00 |
| Business screen too | Choose a Saturday on the business screen | "אין שעות פנויות בתאריך הזה" |
| Outside the opening hours | Choose a time in the form, shorten the opening hours of that day in another window, then קבע תור | "התור לא נכנס בשעות הפתיחה של העסק"; the time disappears from the list |
| Hours not set | A business that skipped the hours: book at any future time | Allowed |

## Employees

The demo business has מאיה אברהם (all services) and רון ביטון (haircuts only).

| Test | Steps | Expected |
| --- | --- | --- |
| Add | עובדים tab: name, leave all services checked → הוסף | Green "העובד נוסף"; appears in the list as "פעיל" with all services |
| Add without a name | DevTools or curl: POST `/api/employees` with `{"full_name":" ","service_ids":[]}` | 400 `EMPLOYEE_NAME_REQUIRED` ("יש למלא את שם העובד") |
| Edit | עריכה on רון, check צבע → שמור | Green "פרטי העובד עודכנו"; צבע is in his list, and he can be chosen for it when booking |
| Same time, two employees | Book מאיה at 10:00, then רון at 10:00 | Both are booked |
| Same time, same employee | Book מאיה at 10:00, then choose מאיה again on the same date | 10:00 and 10:15 are not in the free times |
| Only employees who give the service | Booking form: choose צבע, then תספורת גברים | צבע chooses מאיה by itself (the only one); for the haircut both are offered and none is chosen |
| Employee filter | Appointments tab: עובד → רון ביטון | Only his appointments of that day; "כל העובדים" shows all |
| Deactivate | השבתה on רון → "השבתת העובד" | Green "העובד הושבת", grey "לא פעיל"; he isn't offered for new bookings, his existing appointments stay |
| Booking an employee who just became inactive | Open `/book/demo` and choose רון, deactivate him in another window, then book | "אי אפשר לקבוע תור אצל העובד הזה כרגע" |
| Employee doesn't give the service (API) | POST `/api/public/demo/appointments` with רון's id and the id of צבע | 409 `EMPLOYEE_SERVICE_MISMATCH` ("העובד שנבחר לא נותן את השירות הזה") |
| New service | Add a service | Every active employee has it |
| Skipped in setup | Sign up, add a service, skip the employees | Last step: "עוד לא הוספתם עובדים, ולכן לקוחות עדיין לא יכולים לקבוע תור."; the booking page shows "העסק עוד לא פתוח להזמנת תורים באתר." |
| Data separation | A second business: PUT `/api/employees/1` (an employee of the demo business) | 404 `EMPLOYEE_NOT_FOUND` |

## Working hours and days off

In the demo business רון works Sunday-Wednesday 12:00-19:00; מאיה has no hours of her own. Open the dialog
with עובדים → שעות וחופשים.

| Test | Steps | Expected |
| --- | --- | --- |
| Start of the working day | Choose רון on a Tuesday | The first free time is `12:00`, and it can be booked |
| Day the employee doesn't work | Choose רון on a Thursday | "אין שעות פנויות בתאריך הזה" |
| Hours changed in the meantime | Choose רון at 12:00 in the form, change his hours to start at 13:00 in another window, then קבע תור | "התור לא נכנס בשעות העבודה של העובד שנבחר"; 12:00 disappears from the list |
| No hours of their own | Book מאיה on a Thursday at 09:00 | Booked: she works in all the opening hours |
| Save hours | מאיה: uncheck "בכל שעות הפתיחה של העסק" | The week starts from the opening hours; after שמור green "שעות העבודה נשמרו" and the list shows "שעות אישיות" |
| Back to the opening hours | רון: check "בכל שעות הפתיחה של העסק" → שמור | "שעות העבודה נשמרו", the list shows "לפי שעות הפתיחה"; Thursday can be booked |
| End before start | Start 12:00, end 10:00 → שמור | "שעת הסיום צריכה להיות אחרי שעת ההתחלה" |
| No working day | Uncheck all days → שמור | "יש לבחור לפחות יום עבודה אחד" |
| Hours wider than the opening hours | רון on Wednesday 07:00-22:00, choose him on a Wednesday | The free times are only inside the opening hours |
| Add a day off | Choose a date → הוסף | "יום החופש נוסף", the date is in the list |
| Book on a day off | Choose רון on that date | "אין שעות פנויות בתאריך הזה" |
| Day off with appointments | Add a day off on a date that has an appointment | The appointment stays; the list shows "תורים שכבר נקבעו ליום הזה: 1" in red |
| Same date twice | Add the same date again | "התאריך הזה כבר מסומן כיום חופש" |
| Past date (API) | POST `/api/employees/2/days-off` with `{"day":"2026-12-01"}` | 400 `DAY_OFF_IN_PAST` ("אי אפשר להוסיף יום חופש בתאריך שעבר") |
| Remove a day off | הסרה → "הסרת יום החופש" | "יום החופש הוסר"; the date can be booked again |
| Hours on the booking page | `/book/demo`, a haircut with רון: a Tuesday, then a Thursday | "אפשר לקבוע אצל רון ביטון ביום הזה בין 12:00 ל-19:00", then "אין קבלת לקוחות אצל רון ביטון ביום הזה, בחרו תאריך אחר" |
| Data separation | A second business: PUT `/api/employees/2/working-hours`, POST `/api/employees/2/days-off` | 404 `EMPLOYEE_NOT_FOUND` |
| Phone width | Open the dialog at 360px | Full screen, no sideways scroll |

## Breaks

Run after `pnpm db:init`. Open the dialog with עובדים → שעות וחופשים, in the row of מאיה, part "הפסקות". 2027-01-05 is a Tuesday.

| Test | Steps | Expected |
| --- | --- | --- |
| Weekly break | "כל שבוע", choose א׳ to ה׳, 13:00 to 14:00 → הוסף | Green "ההפסקה נוספה"; five rows, "יום ראשון, 13:00 עד 14:00" and so on |
| Free times | `/book/demo`: "תספורת גברים" (30 minutes) with מאיה on 2027-01-05 | `12:30` and then `14:00`; `13:00` and `13:30` aren't there. The same in the business form |
| One-time break | "פעם אחת", 05/01/2027, 10:00 to 11:30 → הוסף | "05/01/2027, 10:00 עד 11:30" in the list; on that date `09:30` and then `11:30`. A week later 10:00 is free |
| Added in the meantime | Choose מאיה at 16:00 on `/book/demo`, add a one-time break 16:00-17:00 on that date, then הזמנת תור | "העובד שנבחר בהפסקה בשעה הזו"; the time disappears, the typed details stay, no customer is created |
| Break with appointments | Book מאיה on a Tuesday at 15:00, then add a weekly break on ג׳, 15:00 to 15:30 | The appointment stays; the row shows "תורים קרובים שכבר נקבעו בשעות האלה: 1" in red |
| No weekday | "כל שבוע" with no day → הוסף | "יש לבחור לפחות יום אחד להפסקה" |
| No hours | Choose a day and no hours → הוסף | "יש לבחור שעת התחלה ושעת סיום להפסקה" |
| End before start | 13:00 to 12:30 → הוסף | "שעת הסיום צריכה להיות אחרי שעת ההתחלה" |
| Overlapping break | With the weekly break, add ב׳ and ש׳, 13:30 to 14:30 | "כבר יש לעובד הפסקה שחופפת לשעות האלה"; nothing is added, not even on Saturday |
| Past break (API) | POST `/api/employees/1/breaks` with `{"day":"2026-12-01","start_time":"10:00","end_time":"11:00"}` | 400 `BREAK_IN_PAST` ("אי אפשר להוסיף הפסקה בזמן שכבר עבר") |
| Remove a break | הסרה → "הסרת ההפסקה" | "ההפסקה הוסרה"; the times are offered again |
| Data separation | A second business: POST `/api/employees/1/breaks`, DELETE `/api/employees/1/breaks/1` | 404 `EMPLOYEE_NOT_FOUND`, 404 `BREAK_NOT_FOUND` |
| Phone width | Open the dialog at 360px | No sideways scroll; the hours open as a dialog |

## Free slots (API)

These rows check the server alone (the booking page is tested below): open the address in the browser while `pnpm dev` is running. Run after `pnpm db:init`
(it deletes everything), or choose a day with no appointments. רון (employee 2) works Sunday-Wednesday 12:00-19:00, the
business is open Sunday-Thursday 09:00-19:00, and service 2 is "תספורת גברים", 30 minutes.

| Test | Steps | Expected |
| --- | --- | --- |
| Empty day | `http://localhost:5173/api/public/demo/slots?service_id=2&date=2027-01-05` (Tuesday) | The times are 30 minutes apart, the length of the service. מאיה: from `09:00` to `18:30`. רון: from `12:00` to `18:30` |
| Around an appointment | Book רון on that Tuesday at 14:00 for "תספורת גברים", open the address again | `13:30` and `14:30` are in his list, `14:00` isn't. מאיה's list didn't change |
| Counting from the gap | With the 14:00 appointment, open the address with `service_id=1` ("תספורת נשים", 45 minutes) | רון: `12:00`, `12:45`, then `14:30`, `15:15` and on to `18:15`: the count starts again when the appointment ends |
| Cancelled appointment | Cancel that appointment, open the first address again | `14:00` is back |
| Longer service | The same with `service_id=3` ("צבע", 90 minutes) | Only מאיה (רון doesn't give it): `09:00`, `10:30`, `12:00`, `13:30`, `15:00`, `16:30` |
| Day the employee doesn't work | `date=2027-01-07` (Thursday) | רון has `"slots":[]` |
| Day off | Add a day off for מאיה on 2027-01-05 | מאיה has `"slots":[]` on that date |
| Closed day | `date=2027-01-09` (Saturday) | Everyone has `"slots":[]` |
| Today | Today's date, during the opening hours | No slot before the current time |
| Past date | `date=2026-12-01` | Everyone has `"slots":[]` |
| No date | Leave out `date` | 400 `DATE_REQUIRED` ("יש לבחור תאריך") |
| Date that doesn't exist | `date=2027-02-31` | 400 `DATE_INVALID` ("התאריך לא תקין") |
| Bad service id | `service_id=abc` | 400 `SERVICE_ID_INVALID` ("יש לבחור שירות מהרשימה") |
| Unknown service | `service_id=999` | 404 `SERVICE_NOT_FOUND` ("השירות לא נמצא") |

## Booking from the business screen

| Test | Steps | Expected |
| --- | --- | --- |
| Nothing chosen yet | Open the תורים tab | Under "שעות פנויות": "בחרו שירות, עובד ותאריך כדי לראות את השעות הפנויות" |
| Free times | Choose a service, an employee and a date | The same times as on `/book/demo` for that choice; a time with an appointment isn't there |
| Book | Choose customer, service, employee, date, a free time → קבע תור | Green "התור נקבע בהצלחה"; appears in the day list. Choose the same service and employee again: the time is gone |
| No free times | Choose a Saturday | "אין שעות פנויות בתאריך הזה" |
| Taken in the meantime | Choose a time, book the same time on `/book/demo` in another window, then קבע תור | "השעה הזו תפוסה אצל העובד שנבחר - יש תור אחר שחופף לה"; the time disappears, the typed details stay |
| Cancel frees the time | With a service, employee and date chosen, cancel an appointment of that employee on that date | The free times load again without a refresh and include the time that was freed |
| New customer | לקוח → "+ לקוח חדש", fill name and phone and the rest → קבע תור | Green "התור נקבע בהצלחה"; the appointment is in the day list and the customer is in the לקוחות tab |
| New customer, taken time | "+ לקוח חדש", choose a time, book it on `/book/demo` in another window, then קבע תור | "השעה הזו תפוסה אצל העובד שנבחר - יש תור אחר שחופף לה"; the typed details stay, no customer is created |
| New customer, phone in the list | "+ לקוח חדש" with the phone of an existing customer | "כבר קיים לקוח עם מספר הטלפון הזה"; the existing customer's name doesn't change |
| New customer, bad phone | "+ לקוח חדש" with phone `123` | "מספר הטלפון לא תקין" |
| Date opens on click | Click the text of the date field (also the day filter and the days off) | A Hebrew calendar that starts on Sunday, on any browser |
| No time chosen | Fill everything except a time → קבע תור | "יש לבחור שעה מהרשימה" |
| Phone | The same at 360px on a phone | The date opens a dialog with a calendar and אישור saves it; the free times are four in a row |
| Overlap (API) | POST `/api/appointments` with the same employee, starting inside another appointment | 409 `APPOINTMENT_OVERLAP` |
| Back to back | Book right when the previous one ends | Allowed |
| Cancel | Cancel an appointment | Marked as cancelled, the time is free again |
| Past date blocked in form | Open the date picker | Days before today can't be chosen |
| Past time | Choose today, then leave a chosen time until it passes → קבע תור | No time before now is offered; after it passes: "אי אפשר לקבוע תור בזמן שכבר עבר" |
| Bad start time (API) | In DevTools console: `fetch('/api/appointments', { method: 'POST', headers: { Authorization: 'Bearer ' + localStorage.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_id: 1, service_id: 1, employee_id: 1, start_time: 'abc' }) }).then((r) => r.json())` (`api()` is inside a module, so it isn't global) | 400 `START_TIME_INVALID` ("מועד התור לא תקין"), not a server error |
| Bad date (API) | In DevTools console: `fetch('/api/appointments?date=2027-02-31', { headers: { Authorization: 'Bearer ' + localStorage.token } }).then((r) => r.json())` | 400 `DATE_INVALID` ("התאריך לא תקין") |
| Narrow window | Business screen at 360px width | The appointments table scrolls sideways inside its card; the page itself doesn't |
| Double click | Double-click קבע תור quickly | One appointment is created, no "השעה הזו תפוסה" message; the button is grey while sending |
| Error stays | קבע תור without choosing a time, and wait 10 seconds | "יש לבחור שעה מהרשימה" is still shown (a success message hides after 4 seconds) |

## Changing an appointment

Run after `pnpm db:init`. 2027-01-05 is a Tuesday. Book דנה כהן for "תספורת נשים" (45 minutes, ₪120) with מאיה on that date at 09:45.

| Test | Steps | Expected |
| --- | --- | --- |
| Open | תורים tab, 05/01/2027, שינוי in the row | "שינוי התור של דנה כהן" with the current details; `09:45` is chosen and is in the free times. Under the service: "התור שומר על המחיר והמשך שנקבעו לו: 120 ₪, 45 דק'" |
| Move | Choose `11:15` → שמירת השינוי | Green "התור עודכן"; the row shows 11:15–12:00, and 09:45 is free again |
| Another day | Choose another date and a time | The day table moves to that date and shows the appointment |
| Another service | Choose "צבע" | "המחיר והמשך יתעדכנו לפי השירות החדש: 250 ₪, 90 דק'"; after saving, the row shows ₪250 and 90 minutes |
| Another employee | Choose רון and one of his times | The appointment moves to רון, and the time is free at מאיה |
| No time | Choose a date on which the time isn't free → שמירת השינוי | "יש לבחור שעה מהרשימה" |
| Taken in the meantime | Choose a time, book it on `/book/demo` in another window, then שמירת השינוי | "השעה הזו תפוסה אצל העובד שנבחר - יש תור אחר שחופף לה"; the time disappears, the appointment stays at its old time |
| Only the notes | Add a day off for the employee on that date, then change only the notes | "התור עודכן"; the appointment stays at its time |
| Cancelled in the meantime | Open the dialog, cancel the appointment in another window, then save | "התור כבר בוטל, ולכן אי אפשר לשנות אותו" |
| Ended appointment | A past day with appointments (`pnpm db:demo`) | Grey "הסתיים" and no שינוי button. PUT `/api/appointments/:id` (API) answers 409 `APPOINTMENT_ENDED` ("התור כבר הסתיים, ולכן אי אפשר לשנות אותו") |
| Data separation | A second business: PUT `/api/appointments/1`, GET `/api/appointments/1/slots?service_id=1&date=2027-01-05` | 404 `APPOINTMENT_NOT_FOUND` |
| Phone width | Open the dialog at 360px | Full screen, no sideways scroll |

## Business calendar

Run after `pnpm db:init` and `pnpm db:demo`, so there are weeks of appointments.

| Test | Steps | Expected |
| --- | --- | --- |
| Opens first | Log in | The יומן tab is open on today, with a column for each active employee; during the opening hours a red line shows the current time |
| Hours without work | Go to a Tuesday | רון is grey until 12:00 and נועה from 14:00, with "לא עובד" |
| Week | Click שבוע, choose an employee | Sunday to Saturday of that employee; Saturday is grey. "כל העובדים" isn't in the list |
| Move | הקודם / הבא / היום, or choose a date | Moves a day in the day view and a week in the week view; the title shows the dates |
| Day from the week | Click a date above the week | The day view of that date |
| Break | עובדים tab: add a break to מאיה; back to יומן | A darker block with "הפסקה" in those hours |
| Day off with an appointment | Add a day off to מאיה on a date with appointments; open that date | The column is grey and her appointments are orange. A click shows "התור נקבע לזמן שכבר לא פנוי אצל העובד: יום חופש. אפשר לשנות אותו, לבטל אותו או להשאיר." |
| Details | Click an appointment (or Tab to it and press Enter) | "התור של ..." with date, time, service, employee, phone, price and status |
| Change | In the details: שינוי, choose another time → שמירת השינוי | Green "התור עודכן"; the appointment is at the new time |
| Cancel | In the details: ביטול התור, and confirm | Green "התור בוטל"; it disappears from the calendar, and is crossed out in the תורים tab |
| Ended appointment | Click an appointment from yesterday | Grey, "הסתיים", and no שינוי button |
| Booked by a customer | Book on `/book/demo`, then open another tab and come back to יומן | The new appointment is there |
| Inactive employee | Deactivate an employee who has appointments | Their column is shown only on dates with appointments |
| No employees | A new business, skip the setup | "עוד אין עובדים. אחרי שתוסיפו עובד, היומן שלו יופיע כאן." |
| Past midnight | A business without opening hours, a 120-minute service at 23:00 | The calendar shows the whole day; the rest of the appointment is on the next day |
| Server is down | Stop the server, click הבא | A red error message; no old appointments under the new date |
| Bad range (API) | GET `/api/calendar?from=2027-01-03&to=2027-01-10` with the token | 400 `DATE_RANGE_INVALID` ("אפשר להציג ביומן עד שבוע אחד") |
| Data separation | A second business opens its calendar | None of the first business's appointments or employees |
| Phone | 360px width | The grid scrolls sideways inside its card; the page doesn't |

## Reports

Run after `pnpm db:init` and `pnpm db:demo`, so there are weeks of appointments.

| Test | Steps | Expected |
| --- | --- | --- |
| Opens | Click the דוחות tab | "חצי שנה" is chosen; four totals, a bar for each of six months with a table under it, the services and the employees |
| Period | Click החודש, חודש שעבר, שנה | The two dates change to whole months, and all the numbers with them |
| Any dates | Choose "מתאריך" and "עד תאריך" | The numbers are of these dates only, and no period is marked |
| Bar details | Hover over a bar | The month, הכנסות and הכנסות צפויות, the same as in the table |
| Services | Look at "שירותים מבוקשים", hover over a slice | A donut with the number of appointments in the middle; the list beside it has the color, count and percent of each service, and the hover shows the same |
| Many services | A business with more than six services that have appointments | The six most booked have their own colors, and the rest are one grey slice, "שאר השירותים" |
| No appointments | Choose dates without appointments | "אין תורים בתאריכים האלה." in the services card |
| Occupancy | Look at "תפוסה לפי עובד" | A ring for each employee with the percent in it, and under it the name and "... מתוך ... שעות" |
| No working hours | A business without opening hours, with an employee | An empty ring with "–", and "אין שעות עבודה" under the name |
| Cancel | Cancel a future appointment, come back to דוחות | הכנסות צפויות goes down by its price, and שיעור ביטולים goes up |
| Changed price | Change the price of a service, come back to דוחות | The income doesn't change |
| Day off | Add a day off to an employee this month | The hours they could be booked go down, and their occupancy goes up |
| End before start | חודש שעבר, then choose a "מתאריך" in this month | Red message "תאריך הסיום צריך להיות אחרי תאריך ההתחלה, ועד שנה ממנו", and no old numbers |
| More than a year | Choose dates more than 366 days apart | The same message |
| New business | A new business, skip the setup, open דוחות | Zeros everywhere, "עוד אין שירותים." and "עוד אין עובדים." |
| Bad date (API) | GET `/api/reports?from=2026-02-31&to=2026-03-01` with the token | 400 `DATE_INVALID` |
| Data separation | A second business opens its reports | None of the first business's income, services or employees |
| Phone | 360px width | The totals are two in a row; only a table scrolls sideways, inside its frame |

## Public booking page (`/book/demo`)

| Test | Steps | Expected |
| --- | --- | --- |
| Book as a new customer | Service, employee, date, time, name, phone → book | Confirmation; customer appears on the business screen |
| Same phone again | Book with the same phone and a different name | Same customer, name updated |
| Nothing chosen yet | Open the page | Under "שעות פנויות": "בחרו שירות, עובד ותאריך כדי לראות את השעות הפנויות" |
| Free times | Choose a service, an employee and a date | Buttons with the free times only; a time with an appointment isn't there |
| No free times | Choose a Saturday | "העסק סגור ביום הזה, בחרו תאריך אחר" and "אין שעות פנויות בתאריך הזה" |
| No time chosen | Fill everything except a time → הזמנת תור | Red "יש לבחור שעה מהרשימה" |
| Change the date | Choose a time, then a date on which it isn't free | No time is chosen any more |
| Taken in the meantime | Choose the same time in two windows, book in the first, then in the second | Second window: "השעה הזו תפוסה אצל העובד שנבחר - יש תור אחר שחופף לה"; the time disappears from the list, the typed details stay, no new customer is created |
| Invalid phone | Choose a time, phone `12` → הזמנת תור | "מספר הטלפון לא תקין"; the chosen time stays |
| Past time | Book yesterday | "אי אפשר לקבוע תור בזמן שכבר עבר" |
| Bad start time (API) | POST `/api/public/demo/appointments` with `start_time: "abc"` | 400 `START_TIME_INVALID` |
| Impossible date or hour (API) | Same POST with `start_time: "2027-02-30 10:00"`, then `"2027-01-05 25:00"` | 400 `START_TIME_INVALID` (not 500) |
| Earlier today | Book today at a time that already passed | "אי אפשר לקבוע תור בזמן שכבר עבר" |
| Bad phone | Phone `123` | "מספר הטלפון לא תקין" |
| Double click | Double-click the book button quickly | One appointment and the confirmation card, no "השעה הזו תפוסה" |
| Unknown business | Open `/book/nosuch` | "העסק לא נמצא" |
| Mobile | Open on a phone-width window (360px) | No horizontal scroll, fields usable; buttons and fields are at least 40px high |

## Customers and services

| Test | Steps | Expected |
| --- | --- | --- |
| Add customer | Name + phone | Appears in the list |
| Duplicate phone | Add the same phone again | "כבר קיים לקוח עם מספר הטלפון הזה" |
| Search | Type part of a name or phone | List filters |
| Delete customer | Delete one with appointments | Customer and their appointments are gone |
| Add service | Name, duration, price | Appears in the list and in the booking forms |
| Edit service | עריכה on "תספורת נשים", 60 minutes and ₪150 → שמור | Green "השירות עודכן"; the list and the booking forms show the new values |
| Edited service, old appointment | After the row above, look at an appointment booked before it, and move it to another time | Still ₪120 and 45 minutes, before and after the move. A new booking gets ₪150 and 60 minutes |
| Edit service, bad price (API) | PUT `/api/services/1` with `{"name":"א","duration_minutes":30,"price":-1}` | 400 `SERVICE_FIELDS_INVALID` ("יש למלא שם, משך חיובי ומחיר תקין") |
| Service of another business (API) | A second business: PUT `/api/services/1` | 404 `SERVICE_NOT_FOUND` ("השירות לא נמצא") |
| Customer history | לקוחות tab: היסטוריה on a customer with appointments | "היסטוריית התורים של ..." with all the appointments, newest first: "מתוכנן", "הסתיים" or "בוטל", and the price of each one |
| Customer without appointments | היסטוריה on a new customer | "עוד אין תורים ללקוח הזה" |
| History of another business (API) | A second business: GET `/api/customers/1/appointments` | 404 `CUSTOMER_NOT_FOUND` ("הלקוח לא נמצא") |
| No services | Sign up a new business, open שירותים | The list shows "עוד אין שירותים", not an empty table |
| Hide a service | שירותים: השבתה on פן → "השבתת השירות" | Green "השירות הושבת", grey "לא פעיל"; פן isn't on `/book/demo` or in the new appointment form, and its existing appointments and the reports still show it |
| Hidden while chosen | Choose פן in the new appointment form, hide it in the services tab, go back | The service is empty again and has to be chosen |
| Hidden while a customer books | Open `/book/demo` and choose פן and a time, hide it in another window, then book | "אי אפשר לקבוע תור לשירות הזה כרגע" |
| Appointment of a hidden service | שינוי on an appointment of פן after hiding it | "פן (לא פעיל)" is chosen, and the appointment can move to another time; other appointments don't offer פן |
| Show it again | הפעלה on פן | Green "השירות פעיל"; it can be booked again, with the same employees |

## Server robustness

Run these in a terminal while `pnpm dev` is running.

| Test | Steps | Expected |
| --- | --- | --- |
| Broken JSON | `curl -X POST localhost:3002/api/auth/login -H 'Content-Type: application/json' -d '{bad'` | 400 `{"error":"INVALID_JSON"}` ("הבקשה לא תקינה"), not 500 |
| Body too large | `node -e "console.log(JSON.stringify({email:'a'.repeat(30000)}))" \| curl -X POST localhost:3002/api/auth/login -H 'Content-Type: application/json' -d @-` | 413 `{"error":"BODY_TOO_LARGE"}` ("הבקשה גדולה מדי") |
| Broken address | `curl localhost:3002/api/public/%E0%A4%A` | 400 `{"error":"INVALID_REQUEST"}` ("הבקשה לא תקינה"), not 500 |
| NUL character | `curl -X POST localhost:3002/api/auth/login -H 'Content-Type: application/json' -d '{"email":"a\u0000b","password":"x"}'` | 400 `{"error":"INVALID_REQUEST"}`, not 500 |
| No connection | `pnpm start`, open `/book/demo`, fill in the form, stop the server, click "הזמנת תור" | Red "לא ניתן להתחבר לשרת. בדקו את החיבור לאינטרנט ונסו שוב.", and what was typed stays |
| Normal login still works | Log in with `demo@example.com` / `123456` | Business screen opens |
| Service name not text | With the token: POST `/api/services` with `{"name":123,"duration_minutes":30,"price":50}` | 201, the service is saved with the name "123" (not 500) |
| Service name only spaces | Add a service with name `"   "` (DevTools or curl) | 400 `SERVICE_FIELDS_INVALID`, "יש למלא שם, משך חיובי ומחיר תקין" |

## Ids and text limits

With the token from a login (`TOKEN`), `-H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json'`.

| Test | Steps | Expected |
| --- | --- | --- |
| Normal edit still works | Customers tab: edit a customer → שמור | Green "פרטי הלקוח עודכנו" |
| Id that isn't a number | `curl -X DELETE localhost:3002/api/customers/abc` (with token) | 404 `CUSTOMER_NOT_FOUND`, not 500 |
| Cancel with a bad id | `curl -X PATCH localhost:3002/api/appointments/1.5/cancel` (with token) | 404 `APPOINTMENT_NOT_FOUND` |
| Bad customer id in a booking | POST `/api/appointments` with `{"customer_id":"abc","service_id":1,"employee_id":1,"start_time":"2027-06-01 10:00"}` | 400 `CUSTOMER_ID_INVALID` ("יש לבחור לקוח מהרשימה") |
| Bad service id on the booking page | POST `/api/public/demo/appointments` with `"service_id":"x"` and valid name, phone, employee and time | 400 `SERVICE_ID_INVALID` ("יש לבחור שירות מהרשימה") |
| Name too long | Add a customer with a name of 101 characters | Red "השם ארוך מדי (עד 100 תווים)" |
| Business name too long | Sign up with a business name of 101 characters | Red "השם ארוך מדי (עד 100 תווים)" |
| Email too long | Add a customer with an email over 100 characters | Red "כתובת האימייל ארוכה מדי (עד 100 תווים)" |
| Notes too long | Book (business screen or `/book/demo`) with notes of 501 characters | Red "ההערות ארוכות מדי (עד 500 תווים)", no appointment saved |
| Service duration not whole | POST `/api/services` with `"duration_minutes":1.5` | 400 `SERVICE_FIELDS_INVALID` ("יש למלא שם, משך חיובי ומחיר תקין"), not 500 |
| Service price too big | POST `/api/services` with `"price":10000000` | 400 `SERVICE_FIELDS_INVALID` |

## Database migrations

These run in the terminal, so the messages are in English.

| Test | Steps | Expected |
| --- | --- | --- |
| Existing database | A database with data from before the migrations → `pnpm db:migrate` | `Running 001_...`, `Running 002_...`, `Running 003_...`, `Running 004_...`, `Running 005_...`, `Database updated successfully`; all the data is still there |
| Upgrade to employees | A database after 002 with appointments → `pnpm db:migrate` | `Running 003_employees.sql`; the עובדים tab shows one employee named after the business, with all the services, and every old appointment is under them |
| Upgrade to working hours | A database after 003 with appointments → `pnpm db:migrate` | `Running 004_working_hours.sql`; all employees and appointments are unchanged, and every employee shows "לפי שעות הפתיחה" |
| Upgrade to breaks | A database after 004 with appointments → `pnpm db:migrate` | `Running 005_breaks.sql`; all employees and appointments are unchanged, and nobody has breaks |
| Run again | `pnpm db:migrate` once more | `Database is already up to date` |
| Empty database | New database in `DATABASE_URL` → `pnpm db:migrate` | All the tables are created, with no demo data |
| Upgrade to hidden services | A database after 007 with services → `pnpm db:migrate` | `Running 008_service_active.sql`; every service is "פעיל" |
| Bad migration | Add `999_bad.sql` with `CREATE TABLE oops (;` → `pnpm db:migrate`, then delete the file | `Migration failed, nothing was changed: syntax error at or near ";"`, and no new table |
| Start over | `pnpm db:init` (test database only) | All migrations run, then `Database created successfully`; the demo login works |

## Demo data (`pnpm db:demo`)

Run these last, or run `pnpm db:init` afterwards: the other tests expect an almost empty demo business.

| Test | Steps | Expected |
| --- | --- | --- |
| Fill the demo | After `pnpm db:init` → `pnpm db:demo` | `Added to the demo business: 1 employees, 80 customers, ... appointments`; the תורים tab is full on working days, half a year back and 4 weeks ahead |
| Old demo business | A database from before the employees → `pnpm db:migrate` → `pnpm db:demo` | 3 employees added; the employee named after the business and their appointments are unchanged |
| Older demo data | A demo business filled by the version that went 4 weeks back → `pnpm db:demo` | Only the missing older days are added, and the existing appointments don't change |
| Run again | `pnpm db:demo` once more | `0 employees, 0 customers, 0 appointments` |
| Other businesses | Sign up a second business, add a customer and an appointment → `pnpm db:demo` | Nothing changed in the second business |
| Taken time | `/book/demo`: מאיה, on a day she already has scheduled appointments | The times of those appointments aren't offered |
| Tables not updated | `pnpm db:demo` before `pnpm db:migrate` on an old database | `Failed to add demo data, nothing was changed: relation "employees" does not exist` |
| No demo business | A database with only real businesses → `pnpm db:demo` | `Failed to add demo data, nothing was changed: there is no demo business (link name "demo")` |

## Dev server and build (Vite)

| Test | Steps | Expected |
| --- | --- | --- |
| Dev starts | `pnpm dev` | `[api] Server running at http://localhost:3002` and `[web] VITE ... Local: http://localhost:5173/` |
| API through the proxy | On 5173, log in with `demo@example.com` / `123456` | Business screen of "מספרת דוגמה" |
| Booking page in dev | Open `http://localhost:5173/book/demo` | Booking page of "מספרת דוגמה" with its services |
| Hot update (Fast Refresh) | With the customer form half filled, change a color in `client/theme.js` or a text in a component and save | The change shows; the typed text stays (no reload) |
| JS reload | Save `client/dates.js` | The page reloads by itself |
| Server restart | Save a file in `server/` | `[api]` restarts; the next action on the page works without a refresh |
| Express down | Run only `pnpm exec vite` (no Express), log in on 5173 | Red message "שגיאה" under the login form, and `[vite] http proxy error` in the terminal |
| Edit / delete / cancel buttons | Customers tab: עריכה, מחיקה; appointments: ביטול | Each works (React `onClick` on each button) |
| Production run | Stop dev, `pnpm start`, open `http://localhost:3002` and `/book/demo` | Both pages work; `client/dist/` was rebuilt |
| Unknown booking link | `http://localhost:3002/book/nope` | "העסק לא נמצא" |

## Vercel

The first rows work before the deployment; the rest only on the public address.

| Test | Steps | Expected |
| --- | --- | --- |
| Israel time on a server abroad | `TZ=UTC pnpm start`, open `/book/demo` and choose today | No time that has passed in Israel is offered |
| Laptop without a secret | Remove `JWT_SECRET` from `server/.env`, `pnpm dev` | A warning in the terminal, and the app works |
| Vercel without a secret | `node -e "require('./api/index.js')"` without `JWT_SECRET` in the terminal | Stops with `JWT_SECRET is missing` |
| Business screen online | Open the Vercel address, log in with a real business | The business's own appointments |
| Wrong password online | Log in with a wrong password | "אימייל או סיסמה שגויים" |
| Booking online | Open `/book/<slug>` on a phone, not on the home Wi-Fi, and book | "התור נקבע", and it appears in the business screen |
| Unknown booking link online | `/book/nope` | "העסק לא נמצא" |
| Real visitor address | Fail to log in once from the phone, then read `rate_limits` in the database | The key holds the phone's address, different from the laptop's |

## Design and feedback (React + MUI)

| Test | Steps | Expected |
| --- | --- | --- |
| Font | Open the login screen | Text is in Heebo (rounded Hebrew font), not Arial |
| Font offline | `pnpm start`, turn off Wi-Fi, refresh | Same font: it comes from `client/dist/`, not from the internet |
| RTL | Open any screen | Labels, table columns and the select arrow are on the right side, text reads right to left |
| Login screen | Open `http://localhost:5173` | Tall dark header with the logo, the login card rises over its bottom edge, full-width "כניסה" button |
| Login error | Log in with a wrong password | Red message at the top: "אימייל או סיסמה שגויים"; it stays until closed with ✕ |
| Error hides on next try | After the error above, log in correctly | The red message disappears and the business screen opens |
| Tabs | Click each tab | The active tab has a white underline; a half-filled form keeps its text when you come back |
| Success message | Edit a customer → שמור | Green message "פרטי הלקוח עודכנו" at the top, gone after 4 seconds |
| Message over a dialog | עובדים → שעות וחופשים → add a break that overlaps another one | Red "כבר יש לעובד הפסקה שחופפת לשעות האלה" at the top, and "סגירה" at the end of the dialog can be clicked |
| Confirm dialog, back | Appointments: ביטול on a scheduled appointment → חזרה | The dialog "לאשר את הפעולה?" closes; the appointment stays scheduled |
| Confirm dialog, confirm | ביטול → "ביטול התור" | Green "התור בוטל"; the row is struck through with a grey "בוטל" chip |
| Delete customer | Customers: מחיקה → "מחיקת הלקוח" | Green "הלקוח נמחק"; the customer and their appointments are gone |
| Status chips | A day with a cancelled appointment | "מתוכנן" green chip, "בוטל" outlined grey chip |
| Booking success | Book on `/book/demo` | Card with a green check mark, "התור נקבע" and the details |
| Unknown booking link | `/book/nope` | Red box "העסק לא נמצא", no form |
| Phone width | Booking page and business screen at 360px | No sideways scroll of the page; form fields are one per row; tables scroll inside their frame |
