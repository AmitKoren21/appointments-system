// Front end: talks to the server with fetch and displays the data
import { t, applyTranslations } from './i18n.js';

// ---------- Helpers ----------

// The login token is kept in the browser between visits
const TOKEN_KEY = 'token';
const MESSAGE_HIDE_MS = 4000; // success messages disappear after 4 seconds
const getToken = () => localStorage.getItem(TOKEN_KEY);

// Send a request to the server and return the response. On error, throw it with the server's message.
// Adds the login token to every request.
async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;

  const res = await fetch(url, { ...options, headers });
  if (res.status === 204) return null;
  // Not JSON (e.g. the dev proxy answers 502 when Express is down): fall back to a general error
  const data = await res.json().catch(() => ({}));

  // Token missing or expired: go back to the login screen
  if (res.status === 401 && getToken()) {
    logout();
  }
  if (!res.ok) throw new Error(data.error ? t(`errors.${data.error}`) : t('common.error'));
  return data;
}

// Shows a success or error text in a message box (the main one by default)
function showMessage(text, type = 'success', boxId = 'message') {
  const box = document.getElementById(boxId);
  box.textContent = text;
  box.className = `message ${type}`;
  clearTimeout(showMessage.timer);
  // Errors stay until the next message, so the user has time to read them
  if (type === 'success') {
    showMessage.timer = setTimeout(() => box.classList.add('hidden'), MESSAGE_HIDE_MS);
  }
}

// Disables a form's submit button while its request runs, so a double click can't send twice
function setSubmitting(form, isSubmitting) {
  form.querySelector('button[type="submit"]').disabled = isSubmitting;
}

// Prevent HTML injection when displaying text the user typed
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

// Return HH:MM from a time value sent by the server
function formatTime(value) {
  return String(value).slice(11, 16);
}

// ---------- Tab switching ----------
document.querySelectorAll('.tab[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab[data-tab]').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.remove('hidden');
  });
});

// ---------- Customers ----------
let customers = [];

// Loads the customers table, filtered by the search text
async function loadCustomers(search = '') {
  customers = await api(`/api/customers?search=${encodeURIComponent(search)}`);
  const tbody = document.getElementById('customers-table');
  tbody.innerHTML = customers.length
    ? customers.map((c) => `
        <tr>
          <td>${escapeHtml(c.full_name)}</td>
          <td>${escapeHtml(c.phone)}</td>
          <td>${escapeHtml(c.email || '')}</td>
          <td>
            <button class="small secondary" data-action="edit" data-id="${c.id}">${t('common.edit')}</button>
            <button class="small danger" data-action="delete" data-id="${c.id}">${t('common.delete')}</button>
          </td>
        </tr>`).join('')
    : `<tr><td colspan="4" class="empty">${t('customers.empty')}</td></tr>`;
}

// Customer list in the booking form (always all customers, no filter)
async function fillCustomerSelect() {
  const all = await api('/api/customers');
  document.getElementById('appt-customer').innerHTML =
    `<option value="">${t('appointments.chooseCustomer')}</option>` +
    all.map((c) => `<option value="${c.id}">${escapeHtml(c.full_name)} (${escapeHtml(c.phone)})</option>`).join('');
}

// Clears the customer form back to "add" mode
function resetCustomerForm() {
  document.getElementById('customer-form').reset();
  document.getElementById('cust-id').value = '';
  document.getElementById('customer-form-title').textContent = t('customers.addTitle');
  document.getElementById('cust-cancel').classList.add('hidden');
}

// Fills the customer form with an existing customer for editing
function editCustomer(id) {
  const c = customers.find((x) => x.id === id);
  document.getElementById('cust-id').value = c.id;
  document.getElementById('cust-name').value = c.full_name;
  document.getElementById('cust-phone').value = c.phone;
  document.getElementById('cust-email').value = c.email || '';
  document.getElementById('customer-form-title').textContent = t('customers.editTitle');
  document.getElementById('cust-cancel').classList.remove('hidden');
}

// Deletes a customer after confirmation (their appointments are deleted too)
async function deleteCustomer(id) {
  if (!confirm(t('customers.confirmDelete'))) return;
  try {
    await api(`/api/customers/${id}`, { method: 'DELETE' });
    showMessage(t('customers.deleted'));
    await refreshAll();
  } catch (err) { showMessage(err.message, 'error'); }
}

// Save the customer form: update when editing, otherwise add
document.getElementById('customer-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('cust-id').value;
  const body = JSON.stringify({
    full_name: document.getElementById('cust-name').value,
    phone: document.getElementById('cust-phone').value,
    email: document.getElementById('cust-email').value,
  });
  setSubmitting(e.target, true);
  try {
    if (id) {
      await api(`/api/customers/${id}`, { method: 'PUT', body });
      showMessage(t('customers.updated'));
    } else {
      await api('/api/customers', { method: 'POST', body });
      showMessage(t('customers.added'));
    }
    resetCustomerForm();
    await refreshAll();
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    setSubmitting(e.target, false);
  }
});

// Edit / delete buttons in the customers table.
// One listener on the table instead of one per button: the rows are redrawn on every load.
document.getElementById('customers-table').addEventListener('click', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.dataset.action === 'edit') editCustomer(id);
  if (button.dataset.action === 'delete') deleteCustomer(id);
});

document.getElementById('cust-cancel').addEventListener('click', resetCustomerForm);
document.getElementById('customer-search').addEventListener('input', (e) => loadCustomers(e.target.value));

// ---------- Services ----------
// Loads the services table and the service list in the booking form
async function loadServices() {
  const services = await api('/api/services');
  document.getElementById('services-table').innerHTML = services.length
    ? services.map((s) => `
        <tr>
          <td>${escapeHtml(s.name)}</td>
          <td>${t('common.minutes', { n: s.duration_minutes })}</td>
          <td>₪${Number(s.price)}</td>
        </tr>`).join('')
    : `<tr><td colspan="3" class="empty">${t('services.empty')}</td></tr>`;
  document.getElementById('appt-service').innerHTML =
    `<option value="">${t('appointments.chooseService')}</option>` +
    services.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${t('common.minutes', { n: s.duration_minutes })})</option>`).join('');
}

// Add a new service
document.getElementById('service-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  setSubmitting(e.target, true);
  try {
    await api('/api/services', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('srv-name').value,
        duration_minutes: document.getElementById('srv-duration').value,
        price: document.getElementById('srv-price').value,
      }),
    });
    e.target.reset();
    showMessage(t('services.added'));
    await loadServices();
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    setSubmitting(e.target, false);
  }
});

// ---------- Appointments ----------
// Loads the appointments of the day chosen in the day filter
async function loadAppointments() {
  const date = document.getElementById('day-filter').value;
  const list = await api(`/api/appointments?date=${date}`);
  document.getElementById('appointments-table').innerHTML = list.length
    ? list.map((a) => `
        <tr class="${a.status}">
          <td dir="ltr">${formatTime(a.start_time)}–${formatTime(a.end_time)}</td>
          <td>${escapeHtml(a.full_name)}</td>
          <td>${escapeHtml(a.phone)}</td>
          <td>${escapeHtml(a.service_name)}</td>
          <td>₪${Number(a.price)}</td>
          <td><span class="badge ${a.status}">${a.status === 'scheduled' ? t('appointments.statusScheduled') : t('appointments.statusCancelled')}</span></td>
          <td>${a.status === 'scheduled'
            ? `<button class="small danger" data-action="cancel" data-id="${a.id}">${t('common.cancel')}</button>`
            : ''}</td>
        </tr>`).join('')
    : `<tr><td colspan="7" class="empty">${t('appointments.empty')}</td></tr>`;
}

// Cancels an appointment after confirmation (the time becomes free again)
async function cancelAppointment(id) {
  if (!confirm(t('appointments.confirmCancel'))) return;
  try {
    await api(`/api/appointments/${id}/cancel`, { method: 'PATCH' });
    showMessage(t('appointments.cancelled'));
    await loadAppointments();
  } catch (err) { showMessage(err.message, 'error'); }
}

// Book an appointment, then show the day of the new appointment
document.getElementById('appointment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const date = document.getElementById('appt-date').value;
  const time = document.getElementById('appt-time').value;
  setSubmitting(e.target, true);
  try {
    await api('/api/appointments', {
      method: 'POST',
      body: JSON.stringify({
        customer_id: document.getElementById('appt-customer').value,
        service_id: document.getElementById('appt-service').value,
        start_time: `${date} ${time}`,
        notes: document.getElementById('appt-notes').value,
      }),
    });
    showMessage(t('appointments.created'));
    e.target.reset();
    document.getElementById('appt-date').value = date;
    document.getElementById('day-filter').value = date; // show the day of the new appointment
    await loadAppointments();
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    setSubmitting(e.target, false);
  }
});

// Cancel buttons in the appointments table (same idea as the customers table)
document.getElementById('appointments-table').addEventListener('click', (e) => {
  const button = e.target.closest('button[data-action="cancel"]');
  if (button) cancelAppointment(Number(button.dataset.id));
});

document.getElementById('day-filter').addEventListener('change', loadAppointments);

// ---------- Login and sign up ----------
// Hides the business screen and shows login / sign up
function showAuthScreen() {
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
}

// Forgets the token and goes back to the login card
function logout() {
  localStorage.removeItem(TOKEN_KEY);
  showAuthCard('login');
  showAuthScreen();
}

// Show the login card or the sign up card
function showAuthCard(name) {
  document.getElementById('login-card').classList.toggle('hidden', name !== 'login');
  document.getElementById('signup-card').classList.toggle('hidden', name !== 'signup');
  document.getElementById('auth-message').classList.add('hidden');
}

document.getElementById('to-signup').addEventListener('click', (e) => { e.preventDefault(); showAuthCard('signup'); });
document.getElementById('to-login').addEventListener('click', (e) => { e.preventDefault(); showAuthCard('login'); });
document.getElementById('logout').addEventListener('click', logout);

// Both forms get back { token, business }: save the token and open the business screen
async function handleAuth(form, url, body) {
  setSubmitting(form, true);
  try {
    const result = await api(url, { method: 'POST', body: JSON.stringify(body) });
    localStorage.setItem(TOKEN_KEY, result.token);
    document.getElementById('login-form').reset();
    document.getElementById('signup-form').reset();
    await startApp();
  } catch (err) {
    showMessage(err.message, 'error', 'auth-message');
  } finally {
    setSubmitting(form, false);
  }
}

document.getElementById('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  handleAuth(e.target, '/api/auth/login', {
    email: document.getElementById('login-email').value,
    password: document.getElementById('login-password').value,
  });
});

document.getElementById('signup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  handleAuth(e.target, '/api/auth/signup', {
    name: document.getElementById('signup-name').value,
    email: document.getElementById('signup-email').value,
    password: document.getElementById('signup-password').value,
    slug: document.getElementById('signup-slug').value,
  });
});

// Typing the booking link name: keep it lowercase, no spaces
document.getElementById('signup-slug').addEventListener('input', (e) => {
  e.target.value = e.target.value.toLowerCase().replace(/\s+/g, '-');
});

// Copy the booking link to the clipboard
document.getElementById('copy-link').addEventListener('click', async () => {
  await navigator.clipboard.writeText(document.getElementById('booking-link').href);
  showMessage(t('auth.copied'));
});

// ---------- Initial load ----------
// Reloads everything that changes when customers or appointments change
async function refreshAll() {
  await Promise.all([
    loadCustomers(document.getElementById('customer-search').value),
    fillCustomerSelect(),
    loadAppointments(),
  ]);
}

// Open the business screen: show the business name and booking link, then load its data
async function startApp() {
  try {
    const business = await api('/api/auth/me');
    document.getElementById('business-name').textContent = business.name;
    const link = document.getElementById('booking-link');
    link.href = `${location.origin}/book/${business.slug}`;
    link.textContent = link.href;

    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app-screen').classList.remove('hidden');
    await Promise.all([loadServices(), refreshAll()]);
  } catch (err) {
    if (getToken()) showMessage(t('common.serverUnavailable', { message: err.message }), 'error');
  }
}

applyTranslations();
document.getElementById('day-filter').value = today();
document.getElementById('appt-date').value = today();
document.getElementById('appt-date').min = today(); // no bookings in the past
if (getToken()) startApp();
else showAuthScreen();
