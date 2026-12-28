// Date and time helpers for the scheduling code (Israel only, no time zones)

// The current local time as "YYYY-MM-DD HH:MM". The server runs in Israel, so local time is Israel time.
function nowDateTime() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

// "2027-01-05" -> 2 (0 = Sunday). Date.UTC only finds the weekday, so time zones don't matter here.
function getWeekday(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

module.exports = { nowDateTime, today, toMinutes, getWeekday };
