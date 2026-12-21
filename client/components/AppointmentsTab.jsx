// Appointments tab: book an appointment for a customer, and the appointments of a chosen day
import { useEffect, useState } from 'react';
import {
  Button, Card, CardContent, Chip, MenuItem, Stack, TableCell, TableRow, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { formatTime, today } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import ListTable from './ListTable.jsx';

const SLOT_SECONDS = 900; // the time field moves in 15-minute steps
const emptyForm = () => ({ customer_id: '', service_id: '', date: today(), time: '', notes: '' });

// Booking form. onBooked(date): called with the date of the new appointment.
function NewAppointmentForm({ customers, services, onBooked }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(emptyForm);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      await api('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: form.customer_id,
          service_id: form.service_id,
          start_time: `${form.date} ${form.time}`,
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
              {(customers ?? []).map((c) => <MenuItem key={c.id} value={c.id}>{c.full_name} ({c.phone})</MenuItem>)}
            </TextField>
            <TextField select label={t('appointments.service')} name="service_id" value={form.service_id} onChange={update} required fullWidth>
              {(services ?? []).map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name} ({t('common.minutes', { n: s.duration_minutes })})</MenuItem>
              ))}
            </TextField>
            <TextField
              type="date" label={t('appointments.date')} name="date" value={form.date} onChange={update} required fullWidth
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }} // no bookings in the past
            />
            <TextField
              type="time" label={t('appointments.time')} name="time" value={form.time} onChange={update} required fullWidth
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: SLOT_SECONDS } }}
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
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

// One row of the day table. Cancelled rows are grey and crossed out, except the status chip.
function AppointmentRow({ appointment: a, onCancel }) {
  const isScheduled = a.status === 'scheduled';
  const textStyle = isScheduled ? {} : { color: 'text.secondary', textDecoration: 'line-through' };

  return (
    <TableRow hover>
      <TableCell sx={textStyle}><span dir="ltr">{formatTime(a.start_time)}–{formatTime(a.end_time)}</span></TableCell>
      <TableCell sx={textStyle}>{a.full_name}</TableCell>
      <TableCell sx={textStyle}>{a.phone}</TableCell>
      <TableCell sx={textStyle}>{a.service_name}</TableCell>
      <TableCell sx={textStyle}>₪{Number(a.price)}</TableCell>
      <TableCell>
        <Chip
          size="small"
          label={isScheduled ? t('appointments.statusScheduled') : t('appointments.statusCancelled')}
          color={isScheduled ? 'success' : 'default'}
          variant={isScheduled ? 'filled' : 'outlined'}
        />
      </TableCell>
      <TableCell>
        {isScheduled && <Button size="small" color="error" onClick={() => onCancel(a.id)}>{t('common.cancel')}</Button>}
      </TableCell>
    </TableRow>
  );
}

// customers, services: lists for the form. version / onChange: see Dashboard.
function AppointmentsTab({ customers, services, version, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [day, setDay] = useState(today());
  const [appointments, setAppointments] = useState(null); // null until loaded

  // Load the day's appointments when the day changes or after a change
  useEffect(() => {
    api(`/api/appointments?date=${day}`)
      .then(setAppointments)
      .catch((err) => showMessage(err.message, 'error'));
  }, [day, version]);

  // Cancels an appointment after confirmation (the time becomes free again)
  const cancel = async (id) => {
    if (!(await confirm(t('appointments.confirmCancel'), t('appointments.confirmCancelButton')))) return;
    try {
      await api(`/api/appointments/${id}/cancel`, { method: 'PATCH' });
      showMessage(t('appointments.cancelled'));
      onChange();
    } catch (err) { showMessage(err.message, 'error'); }
  };

  // After booking, show the day of the new appointment
  const booked = (date) => { setDay(date); onChange(); };

  const headers = ['time', 'customer', 'phone', 'service', 'price', 'status'].map((key) => t(`appointments.${key}`));

  return (
    <>
      <NewAppointmentForm customers={customers} services={services} onBooked={booked} />
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Typography variant="h2">{t('appointments.dayTitle')}</Typography>
            <TextField type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </Stack>
          <ListTable headers={[...headers, '']} isEmpty={appointments?.length === 0} emptyText={t('appointments.empty')}>
            {appointments?.map((a) => <AppointmentRow key={a.id} appointment={a} onCancel={cancel} />)}
          </ListTable>
        </CardContent>
      </Card>
    </>
  );
}

export default AppointmentsTab;
