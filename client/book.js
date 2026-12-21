// Customer booking page: /book/<slug>. No login - the customer gives a name and phone.
import { t, applyTranslations } from './i18n.js';

// The business slug is the last part of the address, e.g. /book/demo -> "demo"
const slug = location.pathname.split('/').filter(Boolean).pop();
let services = [];

// Shows a text in the message box (an error by default)
function showMessage(text, type = 'error') {
  const box = document.getElementById('message');
  box.textContent = text;
  box.className = `message ${type}`;
}

// Hides the message box before a new attempt
function hideMessage() {
  document.getElementById('message').classList.add('hidden');
}

// Same helper as in app.js: send a request and turn server error codes into Hebrew text
async function api(url, options = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  // Not JSON (e.g. the dev proxy answers 502 when Express is down): fall back to a general error
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ? t(`errors.${data.error}`) : t('common.error'));
  return data;
}

// Prevent HTML injection when displaying text from the database
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// Today's date as YYYY-MM-DD (local time)
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// "2027-01-05" -> "05/01/2027"
function formatDate(value) {
  const [y, m, d] = String(value).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

// Load the business name and its services
async function loadBusiness() {
  try {
    const business = await api(`/api/public/${encodeURIComponent(slug)}`);
    services = business.services;
    document.getElementById('business-title').textContent = business.name;
    document.title = `${t('booking.title')} - ${business.name}`;

    document.getElementById('book-service').innerHTML =
      `<option value="">${t('booking.chooseService')}</option>` +
      services.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${t('booking.priceAndDuration', {
        price: Number(s.price), minutes: s.duration_minutes,
      })})</option>`).join('');
  } catch (err) {
    document.getElementById('booking-card').classList.add('hidden');
    showMessage(err.message);
  }
}

// Send the booking and show the confirmation card
document.getElementById('booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  hideMessage();
  const submitButton = e.target.querySelector('button[type="submit"]');
  submitButton.disabled = true; // a double click can't book twice
  const serviceId = document.getElementById('book-service').value;
  const date = document.getElementById('book-date').value;
  const time = document.getElementById('book-time').value;

  try {
    const appointment = await api(`/api/public/${encodeURIComponent(slug)}/appointments`, {
      method: 'POST',
      body: JSON.stringify({
        service_id: serviceId,
        start_time: `${date} ${time}`,
        full_name: document.getElementById('book-name').value,
        phone: document.getElementById('book-phone').value,
        notes: document.getElementById('book-notes').value,
      }),
    });

    // Show the confirmation
    const service = services.find((s) => String(s.id) === serviceId);
    document.getElementById('success-text').textContent = t('booking.successText', {
      service: service ? service.name : '',
      date: formatDate(appointment.start_time),
      time: String(appointment.start_time).slice(11, 16),
    });
    document.getElementById('booking-card').classList.add('hidden');
    document.getElementById('success-card').classList.remove('hidden');
  } catch (err) {
    showMessage(err.message);
  } finally {
    submitButton.disabled = false;
  }
});

// Book another: keep the name and phone, clear the rest
document.getElementById('book-another').addEventListener('click', () => {
  ['book-service', 'book-time', 'book-notes'].forEach((id) => { document.getElementById(id).value = ''; });
  document.getElementById('success-card').classList.add('hidden');
  document.getElementById('booking-card').classList.remove('hidden');
});

applyTranslations();
document.getElementById('book-date').min = today();
document.getElementById('book-date').value = today();
loadBusiness();
