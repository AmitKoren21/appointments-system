// Small input helpers shared by several routes

// Keep digits only, so "050-123 4567" and "0501234567" are the same customer
function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Israeli phone number: starts with 0, 9-10 digits in total
function isValidPhone(phone) {
  return /^0\d{8,9}$/.test(phone);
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

// Booking link name: lowercase English letters, digits and dashes, 3-30 characters
function isValidSlug(slug) {
  return /^[a-z0-9-]{3,30}$/.test(String(slug || ''));
}

module.exports = {
  normalizePhone,
  isValidPhone,
  isValidEmail,
  isValidDate,
  isValidDateTime,
  isValidSlug,
};
