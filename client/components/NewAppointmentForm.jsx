// Booking form of the business screen: customer (from the list or a new one), service, employee, date and time
import { useState } from 'react';
import dayjs from 'dayjs';
import { Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { api } from '../api.js';
import { SLOT_MINUTES, today } from '../dates.js';
import { getDefaultEmployeeId, getServiceEmployees } from '../employees.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import PickerField from './PickerField.jsx';

const NEW_CUSTOMER = 'new'; // value of the "new customer" option, in place of a customer id

const emptyForm = () => ({
  customer_id: '', full_name: '', phone: '', service_id: '', employee_id: '', date: today(), time: '', notes: '',
});

// customers, services, employees: lists loaded by Dashboard, null until loaded.
// onBooked(date): called with the date of the new appointment.
function NewAppointmentForm({ customers, services, employees, onBooked }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(emptyForm);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const isNewCustomer = form.customer_id === NEW_CUSTOMER;

  // Only active employees who give the chosen service can be booked
  const activeEmployees = (employees ?? []).filter((e) => e.active);
  const serviceEmployees = getServiceEmployees(activeEmployees, form.service_id);
  const chooseService = (e) => {
    const serviceId = e.target.value;
    setForm({ ...form, service_id: serviceId, employee_id: getDefaultEmployeeId(activeEmployees, serviceId) });
  };

  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      // A new customer is saved by the server together with the appointment
      const customer = isNewCustomer
        ? { new_customer: { full_name: form.full_name, phone: form.phone } }
        : { customer_id: form.customer_id };
      await api('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          ...customer,
          service_id: form.service_id,
          employee_id: form.employee_id,
          start_time: form.time && `${form.date} ${form.time}`, // no hour chosen: the server asks for it
          notes: form.notes,
        }),
      });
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
            <TextField select label={t('appointments.service')} name="service_id" value={form.service_id} onChange={chooseService} required fullWidth>
              {(services ?? []).map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name} ({t('common.minutes', { n: s.duration_minutes })})</MenuItem>
              ))}
            </TextField>
            <TextField
              select label={t('appointments.employee')} name="employee_id" value={form.employee_id} onChange={update} required fullWidth
              disabled={!form.service_id}
            >
              {serviceEmployees.map((e) => <MenuItem key={e.id} value={e.id}>{e.full_name}</MenuItem>)}
            </TextField>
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
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <PickerField
              type="date" label={t('appointments.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} required fullWidth
              minDate={dayjs()} // no bookings in the past
            />
            <PickerField
              type="time" label={t('appointments.time')} value={form.time} onChange={(time) => setForm({ ...form, time })} required fullWidth
              minutesStep={SLOT_MINUTES} timeSteps={{ minutes: SLOT_MINUTES }}
            />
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
