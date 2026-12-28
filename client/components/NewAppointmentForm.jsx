// Booking form of the business screen: customer (from the list or a new one), service, employee, date and a free time
import { useState } from 'react';
import dayjs from 'dayjs';
import { Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { api } from '../api.js';
import { today } from '../dates.js';
import { getDefaultEmployeeId, getServiceEmployees } from '../employees.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import useSlots from '../useSlots.js';
import PickerField from './PickerField.jsx';
import TimeSlotPicker from './TimeSlotPicker.jsx';

const NEW_CUSTOMER = 'new'; // value of the "new customer" option, in place of a customer id
const SLOT_SIZE = { xs: 3, sm: 2, md: 1 }; // free times per row: 4 on a phone, 6 on a tablet, 12 on a computer

const emptyForm = () => ({
  customer_id: '', full_name: '', phone: '', service_id: '', employee_id: '', date: today(), time: '', notes: '',
});

// slug: the booking link name, undefined until loaded. customers, services, employees: lists loaded by
// Dashboard, null until loaded. version: goes up after every change on the screen (see Dashboard).
// onBooked(date): called with the date of the new appointment.
function NewAppointmentForm({ slug, customers, services, employees, version, onBooked }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(emptyForm);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const isNewCustomer = form.customer_id === NEW_CUSTOMER;

  // Only active services can be booked. The form stays filled when the tab changes, so the chosen service (and
  // its employee) count only while it is active: it may have been hidden meanwhile in the services tab.
  const activeServices = (services ?? []).filter((s) => s.active);
  const serviceId = activeServices.some((s) => s.id === form.service_id) ? form.service_id : '';
  const employeeId = serviceId ? form.employee_id : '';

  // The same free times that customers see on the booking page
  const freeTimes = useSlots({ slug, serviceId, employeeId, date: form.date, version });
  // The chosen time counts only while it is free (after another date or employee it may not be)
  const time = freeTimes.slots?.includes(form.time) ? form.time : '';

  // Only active employees who give the chosen service can be booked
  const activeEmployees = (employees ?? []).filter((e) => e.active);
  const serviceEmployees = getServiceEmployees(activeEmployees, serviceId);
  const chooseService = (e) => {
    const newId = e.target.value;
    setForm({ ...form, service_id: newId, employee_id: getDefaultEmployeeId(activeEmployees, newId) });
  };

  // Send the booking. If it is refused, load the free times again: maybe the time was just taken.
  const book = async () => {
    // A new customer is saved by the server together with the appointment
    const customer = isNewCustomer
      ? { new_customer: { full_name: form.full_name, phone: form.phone } }
      : { customer_id: form.customer_id };
    const { date, notes } = form;
    try {
      await api('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ ...customer, service_id: serviceId, employee_id: employeeId, start_time: `${date} ${time}`, notes }),
      });
    } catch (err) {
      freeTimes.reload();
      throw err;
    }
  };

  // Check that a time was chosen, book, and clear the form
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      if (!time) throw new Error(t('booking.timeRequired')); // buttons have no HTML "required"
      await book();
      showMessage(t('appointments.created'));
      setForm({ ...emptyForm(), date: form.date }); // keep the date for the next booking
      onBooked(form.date);
    });
  };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>{t('appointments.newTitle')}</Typography>
        <Stack component="form" onSubmit={submit} spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField select label={t('appointments.customer')} name="customer_id" value={form.customer_id} onChange={update} required fullWidth>
              <MenuItem value={NEW_CUSTOMER} sx={{ color: 'primary.main', fontWeight: 600 }}>{t('appointments.newCustomer')}</MenuItem>
              {(customers ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.full_name} ({c.phone})</MenuItem>)}
            </TextField>
            <TextField select label={t('appointments.service')} name="service_id" value={serviceId} onChange={chooseService} required fullWidth>
              {activeServices.map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name} ({t('common.minutes', { n: s.duration_minutes })})</MenuItem>
              ))}
            </TextField>
            <TextField
              select label={t('appointments.employee')} name="employee_id" value={employeeId} onChange={update} required fullWidth
              disabled={!serviceId}
            >
              {serviceEmployees.map((e) => <MenuItem key={e.id} value={e.id}>{e.full_name}</MenuItem>)}
            </TextField>
            <PickerField
              label={t('appointments.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} required fullWidth
              minDate={dayjs()} // no bookings in the past
            />
          </Stack>
          {isNewCustomer && (
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField label={t('customers.fullName')} name="full_name" value={form.full_name} onChange={update} required fullWidth />
              <TextField
                label={t('customers.phone')} name="phone" type="tel" value={form.phone} onChange={update} required fullWidth
                slotProps={{ htmlInput: { dir: 'ltr' } }}
              />
            </Stack>
          )}
          <TimeSlotPicker
            slots={freeTimes.slots} hint={freeTimes.hint} value={time} slotSize={SLOT_SIZE}
            onChange={(slot) => setForm({ ...form, time: slot })}
          />
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              label={t('appointments.notes')} name="notes" value={form.notes} onChange={update}
              placeholder={t('appointments.notesPlaceholder')} fullWidth
            />
            <Button type="submit" variant="contained" disabled={isSending} sx={{ flexShrink: 0 }}>{t('appointments.submit')}</Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default NewAppointmentForm;
