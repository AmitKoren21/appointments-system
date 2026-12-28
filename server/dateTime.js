// Date and time helpers for the scheduling code (Israel time only)

// Writes a moment as Israel's clock shows it, summer time included, wherever the server runs (Vercel's clock
// is UTC). Swedish ('sv-SE') is used only because it writes dates as "2027-01-05 10:30", our own format.
const israelClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jerusalem',
  dateStyle: 'short',
  timeStyle: 'short',
});

// The current time in Israel as "YYYY-MM-DD HH:MM"
function nowDateTime() {
  return israelClock.format(new Date());
}

// Today's date as "YYYY-MM-DD"
function today() {
  return nowDateTime().slice(0, 10);
}

// "09:30" -> 570 (minutes since midnight), so times can be compared and added as plain numbers
function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// 570 -> "09:30", the opposite of toMinutes()
function toTime(minutes) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

// ("2027-01-31", 1) -> "2027-02-01". A negative number goes back. The date is read and written in UTC,
// which has no daylight saving, so no day is skipped or repeated.
function addDays(date, days) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

// "2027-01-05" -> 2 (0 = Sunday). Date.UTC only finds the weekday, so time zones don't matter here.
function getWeekday(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// The dates from the first to the last, including both
function listDates(from, to) {
  const dates = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

module.exports = { nowDateTime, today, toMinutes, toTime, addDays, getWeekday, listDates };
