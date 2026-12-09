// Front end: talks to the server with fetch and displays the data

// ---------- Helpers ----------

// Send a request to the server and return the response. On error, throw it with the server's message
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ? t(`errors.${data.error}`) : t('common.error'));
  return data;
}

function showMessage(text, type = 'success') {
  const box = document.getElementById('message');
  box.textContent = text;
  box.className = `message ${type}`;
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => box.classList.add('hidden'), 4000);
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
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.remove('hidden');
  });
});

// ---------- Customers ----------
let customers = [];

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
            <button class="small secondary" onclick="editCustomer(${c.id})">${t('common.edit')}</button>
            <button class="small danger" onclick="deleteCustomer(${c.id})">${t('common.delete')}</button>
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

function resetCustomerForm() {
  document.getElementById('customer-form').reset();
  document.getElementById('cust-id').value = '';
  document.getElementById('customer-form-title').textContent = t('customers.addTitle');
  document.getElementById('cust-cancel').classList.add('hidden');
}

function editCustomer(id) {
  const c = customers.find((x) => x.id === id);
  document.getElementById('cust-id').value = c.id;
  document.getElementById('cust-name').value = c.full_name;
  document.getElementById('cust-phone').value = c.phone;
  document.getElementById('cust-email').value = c.email || '';
  document.getElementById('customer-form-title').textContent = t('customers.editTitle');
  document.getElementById('cust-cancel').classList.remove('hidden');
}

async function deleteCustomer(id) {
  if (!confirm(t('customers.confirmDelete'))) return;
  try {
    await api(`/api/customers/${id}`, { method: 'DELETE' });
    showMessage(t('customers.deleted'));
    await refreshAll();
  } catch (err) { showMessage(err.message, 'error'); }
}

document.getElementById('customer-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('cust-id').value;
  const body = JSON.stringify({
    full_name: document.getElementById('cust-name').value,
    phone: document.getElementById('cust-phone').value,
    email: document.getElementById('cust-email').value,
  });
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
  } catch (err) { showMessage(err.message, 'error'); }
});

document.getElementById('cust-cancel').addEventListener('click', resetCustomerForm);
document.getElementById('customer-search').addEventListener('input', (e) => loadCustomers(e.target.value));

// ---------- Services ----------
async function loadServices() {
  const services = await api('/api/services');
  document.getElementById('services-table').innerHTML = services.map((s) => `
    <tr>
      <td>${escapeHtml(s.name)}</td>
      <td>${t('common.minutes', { n: s.duration_minutes })}</td>
      <td>₪${Number(s.price)}</td>
    </tr>`).join('');
  document.getElementById('appt-service').innerHTML =
    `<option value="">${t('appointments.chooseService')}</option>` +
    services.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${t('common.minutes', { n: s.duration_minutes })})</option>`).join('');
}

document.getElementById('service-form').addEventListener('submit', async (e) => {
  e.preventDefault();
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
  } catch (err) { showMessage(err.message, 'error'); }
});

// ---------- Appointments ----------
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
          <td>${a.status === 'scheduled' ? t('appointments.statusScheduled') : t('appointments.statusCancelled')}</td>
          <td>${a.status === 'scheduled'
            ? `<button class="small danger" onclick="cancelAppointment(${a.id})">${t('common.cancel')}</button>`
            : ''}</td>
        </tr>`).join('')
    : `<tr><td colspan="7" class="empty">${t('appointments.empty')}</td></tr>`;
}

async function cancelAppointment(id) {
  if (!confirm(t('appointments.confirmCancel'))) return;
  try {
    await api(`/api/appointments/${id}/cancel`, { method: 'PATCH' });
    showMessage(t('appointments.cancelled'));
    await loadAppointments();
  } catch (err) { showMessage(err.message, 'error'); }
}

document.getElementById('appointment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const date = document.getElementById('appt-date').value;
  const time = document.getElementById('appt-time').value;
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
  } catch (err) { showMessage(err.message, 'error'); }
});

document.getElementById('day-filter').addEventListener('change', loadAppointments);

// ---------- Initial load ----------
async function refreshAll() {
  await Promise.all([
    loadCustomers(document.getElementById('customer-search').value),
    fillCustomerSelect(),
    loadAppointments(),
  ]);
}

applyTranslations();
document.getElementById('day-filter').value = today();
document.getElementById('appt-date').value = today();
Promise.all([loadServices(), refreshAll()])
  .catch((err) => showMessage(t('common.serverUnavailable', { message: err.message }), 'error'));
