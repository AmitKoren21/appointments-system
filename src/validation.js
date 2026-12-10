// Small input helpers shared by several routes

// Keep digits only, so "050-123 4567" and "0501234567" are the same customer
function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Israeli phone number: starts with 0, 9-10 digits in total
function isValidPhone(phone) {
  return /^0\d{8,9}$/.test(phone);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));
}

// Booking link name: lowercase English letters, digits and dashes, 3-30 characters
function isValidSlug(slug) {
  return /^[a-z0-9-]{3,30}$/.test(String(slug || ''));
}

module.exports = { normalizePhone, isValidPhone, isValidEmail, isValidSlug };
