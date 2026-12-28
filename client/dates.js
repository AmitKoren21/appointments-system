// Date and time helpers (Israel only, no time zones)

// Date -> "2027-01-05" (local time)
function toText(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Today's date as YYYY-MM-DD
function today() {
  return toText(new Date());
}

// "2027-01-05 10:30:00" -> "10:30"
function formatTime(value) {
  return String(value).slice(11, 16);
}

// "2027-01-05" -> "05/01/2027"
function formatDate(value) {
  const [y, m, d] = String(value).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

// "2027-01-05" -> 2 (0 = Sunday), the weekday number used in the opening hours
function getWeekday(value) {
  const [y, m, d] = String(value).split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

// ("2027-01-31", 1) -> "2027-02-01". A negative number goes back. JavaScript moves a day that is out of the
// month to the next or the previous month by itself.
function addDays(value, days) {
  const [y, m, d] = String(value).split('-').map(Number);
  return toText(new Date(y, m - 1, d + days));
}

// The first day of a month, counted from the current one: 0 = this month, -1 = the previous one, 1 = the next one
function getMonthStart(offset) {
  const d = new Date();
  return toText(new Date(d.getFullYear(), d.getMonth() + offset, 1));
}

// "2027-01" -> "ינואר 2027". length: 'short' = "ינו׳ 2027"
function formatMonth(value, length = 'long') {
  const [y, m] = value.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('he-IL', { month: length, year: 'numeric' });
}

// Is this moment ("2027-01-05 10:30:00") already over? Both texts have the same format, so they compare as text.
function hasPassed(value) {
  const d = new Date();
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return String(value).slice(0, 16) <= `${today()} ${time}`;
}

export { today, formatTime, formatDate, getWeekday, addDays, getMonthStart, formatMonth, hasPassed };
