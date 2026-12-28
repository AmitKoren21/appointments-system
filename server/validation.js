// Small input helpers shared by several routes

// Text limits, matching the VARCHAR sizes in server/db/migrations/, so a long value is a clear 400 and not
// a database error (500)
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 100;
const MAX_NOTES_LENGTH = 500; // notes are TEXT (no limit in the database); 500 is plenty for a remark
const MAX_WEEKDAY = 6; // 0 = Sunday ... 6 = Saturday
const MAX_ID = 2147483647; // largest INTEGER in PostgreSQL

// Keep digits only, so "050-123 4567" and "0501234567" are the same customer
function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Israeli phone number: starts with 0, 9-10 digits in total
function isValidPhone(phone) {
  return /^0\d{8,9}$/.test(phone);
}

// Reads and checks the customer fields from a request, for the customers tab and the booking form.
// Returns { full_name, phone, email }, or { error } with the reason
function readCustomer(body) {
  const full_name = String(body.full_name || '').trim();
  const phone = normalizePhone(body.phone);
  const email = String(body.email || '').trim() || null;
  if (!full_name || !phone) return { error: 'CUSTOMER_FIELDS_REQUIRED' };
  if (full_name.length > MAX_NAME_LENGTH) return { error: 'NAME_TOO_LONG' };
  if (!isValidPhone(phone)) return { error: 'PHONE_INVALID' };
  if (email && email.length > MAX_EMAIL_LENGTH) return { error: 'EMAIL_TOO_LONG' };
  return { full_name, phone, email };
}

// Simple email shape: text@text.text with no spaces (the full email standard is far more complex)
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));
}

// Date as YYYY-MM-DD that exists in the calendar (rejects 2027-02-31).
// Date.UTC is used only to check the day exists, so time zones don't matter here.
function isValidDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Date and time as "YYYY-MM-DD HH:MM" (24h), the format the API accepts for start_time
function isValidDateTime(value) {
  const match = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):[0-5]\d$/.exec(String(value || ''));
  return Boolean(match) && isValidDate(match[1]);
}

// Time of day as "HH:MM" (24h), e.g. an opening hour
function isValidTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// Weekdays of a weekly break: at least one, each a real weekday, none twice
function isValidWeekdays(weekdays) {
  return Array.isArray(weekdays) && weekdays.length > 0
    && new Set(weekdays).size === weekdays.length
    && weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= MAX_WEEKDAY);
}

// One day of weekly hours: a real weekday, two valid times, and closing after opening.
// Both times are "HH:MM", so comparing them as text works.
function isValidDay(day) {
  return Boolean(day)
    && Number.isInteger(day.weekday) && day.weekday >= 0 && day.weekday <= MAX_WEEKDAY
    && isValidTime(day.open_time) && isValidTime(day.close_time)
    && day.open_time < day.close_time;
}

// Weekly hours (opening hours or working hours): every day is valid and no weekday appears twice
function isValidWeek(days) {
  const hasDuplicates = new Set(days.map((day) => day?.weekday)).size !== days.length;
  return !hasDuplicates && days.every(isValidDay);
}

// Row id from the URL or body: a positive whole number that fits in INTEGER.
// Without this check "abc" or "1.5" reaches SQL and fails as a server error.
function isValidId(value) {
  const isNumberOrText = typeof value === 'number' || typeof value === 'string'; // not [1] or true
  return isNumberOrText && /^[1-9]\d*$/.test(String(value)) && Number(value) <= MAX_ID;
}

// Booking link name: lowercase English letters, digits and dashes, 3-30 characters
function isValidSlug(slug) {
  return /^[a-z0-9-]{3,30}$/.test(String(slug || ''));
}

module.exports = {
  MAX_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NOTES_LENGTH,
  isValidId,
  normalizePhone,
  isValidPhone,
  readCustomer,
  isValidEmail,
  isValidDate,
  isValidDateTime,
  isValidTime,
  isValidWeekdays,
  isValidWeek,
  isValidSlug,
};
