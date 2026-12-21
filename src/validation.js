// Small input helpers shared by several routes

// Keep digits only, so "050-123 4567" and "0501234567" are the same customer
function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Israeli phone number: starts with 0, 9-10 digits in total
function isValidPhone(phone) {
  return /^0\d{8,9}$/.test(phone);
}

// Simple email shape: something@something.something, no spaces
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));
}

// Booking link name: lowercase English letters, digits and dashes, 3-30 characters
function isValidSlug(slug) {
  return /^[a-z0-9-]{3,30}$/.test(String(slug || ''));
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Number of days in a month (1-12); February has 29 in a leap year
function daysInMonth(year, month) {
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (month === 2 && isLeapYear) return 29;
  return DAYS_IN_MONTH[month - 1];
}

// Real calendar date in the format YYYY-MM-DD ("2027-02-30" is rejected)
function isValidDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

// Real date and time in the format YYYY-MM-DD HH:MM (seconds :SS are optional)
function isValidDateTime(value) {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || ''));
  if (!match) return false;
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  const seconds = Number(match[4] || 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return false;
  return isValidDate(match[1]);
}

module.exports = {
  normalizePhone,
  isValidPhone,
  isValidEmail,
  isValidSlug,
  isValidDate,
  isValidDateTime,
};
