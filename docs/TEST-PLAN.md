# Manual test plan

Run `pnpm db:init` and `pnpm dev` before testing. Add a row for each new feature.

## Business account

| Test | Steps | Expected |
| --- | --- | --- |
| Sign up | Fill name, email, password (6+), link name → Sign up | Business screen opens with the booking link |
| Duplicate link name | Sign up with link name `demo` | "שם הקישור הזה כבר תפוס" |
| Short password | Password `123` | Browser or server rejects it |
| Log in | `demo@example.com` / `123456` | Business screen of "מספרת דוגמה" |
| Wrong password | `demo@example.com` / `wrong` | "אימייל או סיסמה שגויים" |
| Log out | Click יציאה, refresh | Login screen stays |
| Invalid token | Set `localStorage.token` to garbage, refresh | Back to login screen |
| Data separation | Sign up a 2nd business | It sees no customers/services/appointments of the demo business |

## Booking from the business screen

| Test | Steps | Expected |
| --- | --- | --- |
| Book | Choose customer, service, date, time → קבע תור | Appears in the day list |
| Overlap | Book another appointment starting inside the first one | "השעה הזו תפוסה" |
| Back to back | Book right when the previous one ends | Allowed |
| Cancel | Cancel an appointment | Marked as cancelled, the time is free again |

## Public booking page (`/book/demo`)

| Test | Steps | Expected |
| --- | --- | --- |
| Book as a new customer | Service, date, time, name, phone → book | Confirmation; customer appears on the business screen |
| Same phone again | Book with the same phone and a different name | Same customer, name updated |
| Taken slot | Book a time that overlaps | "השעה הזו תפוסה"; no new customer is created |
| Past time | Book yesterday | "אי אפשר לקבוע תור בזמן שכבר עבר" |
| Bad phone | Phone `123` | "מספר הטלפון לא תקין" |
| Unknown business | Open `/book/nosuch` | "העסק לא נמצא" |
| Mobile | Open on a phone-width window (360px) | No horizontal scroll, fields usable |

## Customers and services

| Test | Steps | Expected |
| --- | --- | --- |
| Add customer | Name + phone | Appears in the list |
| Duplicate phone | Add the same phone again | "כבר קיים לקוח עם מספר הטלפון הזה" |
| Search | Type part of a name or phone | List filters |
| Delete customer | Delete one with appointments | Customer and their appointments are gone |
| Add service | Name, duration, price | Appears in the list and in the booking forms |
