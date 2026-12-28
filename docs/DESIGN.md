# Design system

The client uses **MUI (Material UI)** with one theme, `client/theme.js`. The theme holds the
**design tokens** (colors, font, spacing, shapes) and the default look of each MUI component, so
the whole app changes from one file. (Earlier the same tokens were CSS variables in `style.css`,
see `docs/CHALLENGES.md` #23 and #24.)

## Tokens (`theme.js`)

| Group | Where | Values |
| --- | --- | --- |
| Colors | `COLORS` -> `palette` | Teal palette. `primary` = accent `#1F8A84` (buttons, links, focus), `secondary` = deep teal `#134E52` (header, titles), `error` / `success` / `warning`, `background`, `text`, `divider` |
| Brand extras | `palette.brand` | `gradientEnd` (header gradient), `surfaceMuted` (table header), `accentMuted` (the second color of a chart), `chartColors` (six colors of a donut's slices, checked to differ also for color-blind people), `chartOther` (its grey slice) |
| Font | `typography.fontFamily` | Heebo (`@fontsource-variable/heebo`, bundled into `client/dist/`, works offline) |
| Headings | `typography.h1`, `h2` | 1.5rem page title, 1.2rem card titles |
| Spacing | `spacing: 8` | `sx={{ mt: 2 }}` = 16px. Use multiples, not pixel values |
| Shape | `shape.borderRadius: 10` | Buttons and fields; cards are rounder (16px) |
| Direction | `direction: 'rtl'` | Together with the RTL Emotion cache in `AppProviders.jsx` |

## Component defaults (`theme.components`)

| Component | Default |
| --- | --- |
| `MuiButton` | No shadow, 44px high (easy to tap), no capital letters; small buttons 32px for table rows |
| `MuiCard` | Outlined, 16px corners, soft shadow |
| `MuiTextField`, `MuiPickersTextField` | Small size; input text 16px (stops iOS zoom) |
| `MuiTableCell` | One line per row (the table scrolls on a phone); grey header |

## App components

| Component | Where | Look |
| --- | --- | --- |
| `PageHeader` | Both pages | Dark teal gradient with a CSS-drawn calendar logo. `isHero`: tall and centered, the card below rises over its edge |
| Tabs in `Dashboard` | Business screen | MUI `Tabs` on the header: white text, white underline |
| `AccountMenu` | Business screen header | Text button "החשבון שלי" that opens an MUI `Menu`: change password, log out |
| `ChangePasswordDialog` | `AccountMenu` | Small `Dialog`: the current password, and the new one twice |
| `ServicesTab` | Business screen and setup | Form, and a list with a green "פעיל" / outlined grey "לא פעיל" `Chip` |
| Booking link bar | Business screen | Dashed light-teal bar with a copy button |
| `SetupWizard` | After sign up | Title, MUI `Stepper` with a check mark on saved steps, the step's card, back / skip buttons |
| `SetupReminder` | Business screen | Blue `Alert` listing what is missing, with a button to the setup |
| `EmployeesTab` | Business screen and setup | Form with a checkbox per service; list with a green "פעיל" / outlined grey "לא פעיל" `Chip` |
| `EmployeeHoursDialog` | Employees tab | `Dialog` with the weekly hours, the breaks and the days off; full screen on a phone |
| `Breaks` | `EmployeeHoursDialog` | MUI `ToggleButtonGroup` for weekly / once and for the days of the week, two hours, and the list of breaks |
| `WeekHoursForm` | Opening hours, employee hours | A row per day: checkbox and two time lists |
| `PickerField` | Every date field, and the hours of a break (`type="time"`) | MUI X `DatePicker` / `TimePicker`, opened by a click anywhere in the field. Computer: a calendar or time lists under the field. Phone: a dialog with a calendar or a clock |
| `ListTable` | All lists | Framed table, grey header, friendly empty row |
| `CalendarGrid` | Calendar tab | `react-big-calendar` in our colors: light teal appointments, grey when they ended, orange when they are in a blocked time; grey background for breaks, days off and hours without work. 15 minutes = 18px. On a phone it scrolls sideways inside its card |
| `AppointmentDetailsDialog` | Calendar tab | Small `Dialog` with the details, an orange `Alert` if the time is blocked now, and the change and cancel buttons |
| `IncomeChart` | Reports tab | MUI X `BarChart`, right to left: a bar per month, income in the accent color and expected income above it in a lighter one, short month names, dashed grid lines. Details on hover, and the same numbers in a table under it |
| `ServicesChart` | Reports tab | MUI X `PieChart` as a donut, with the number of appointments in the middle and a list beside it (under it on a phone): color, name, count, percent. Six colors; the services after the first six share one grey slice, "שאר השירותים" |
| `OccupancyRings` | Reports tab | MUI X `Gauge`: a ring per employee, the percent in the middle, the name and the hours under it. Three in a row, two on a phone. No working hours: an empty ring with "–" |
| `ChangeAppointmentDialog` | Appointments tab | `Dialog` with service, employee, date, free times and notes; the price and length under the service; full screen on a phone |
| `CustomerHistoryDialog` | Customers tab | Wide `Dialog` with a `ListTable`, newest first; full screen on a phone |
| `StatusChip` | Appointments, customer history | Green "מתוכנן", grey "הסתיים" (the end time has passed), outlined grey "בוטל"; a cancelled row is struck through except the chip |
| Snackbar + `Alert` (`feedback.jsx`) | Everywhere | Top center, so it doesn't cover the buttons of a dialog. Green success hides after 4s; red error stays until closed or the next action |
| Confirm `Dialog` (`feedback.jsx`) | Delete / cancel | Title "לאשר את הפעולה?", the question, "חזרה" and a red action button |
| `TimeSlotPicker` | Both booking forms, `ChangeAppointmentDialog` | Free times as MUI `ToggleButton`s; the chosen one is filled. Four per row on the booking page and on a phone, up to 12 per row on the business screen (`slotSize`) |
| `SuccessCard` | Booking page | Green check circle, title and details |
