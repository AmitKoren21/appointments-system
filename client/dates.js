// Date and time helpers (Israel only, no time zones)

// Today's date as YYYY-MM-DD (local time)
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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

// Is this moment ("2027-01-05 10:30:00") already over? Both texts have the same format, so they compare as text.
function hasPassed(value) {
  const d = new Date();
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return String(value).slice(0, 16) <= `${today()} ${time}`;
}

export { today, formatTime, formatDate, getWeekday, hasPassed };
