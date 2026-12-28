// Dialog that changes the service, employee, date, time or notes of an appointment
import { useState } from 'react';
import dayjs from 'dayjs';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, useMediaQuery,
} from '@mui/material';
import { api } from '../api.js';
import { formatTime } from '../dates.js';
import { getDefaultEmployeeId, getServiceEmployees } from '../employees.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import { getServiceLabel } from '../services.js';
import useSending from '../useSending.js';
import useSlots from '../useSlots.js';
import PickerField from './PickerField.jsx';
import TimeSlotPicker from './TimeSlotPicker.jsx';

// The employees to choose from: the active ones who give the service. The employee of the appointment is
// also there with its own service, even if they became inactive, so the notes can still be changed.
function getEmployeeOptions(employees, appointment, serviceId) {
  const options = getServiceEmployees(employees.filter((e) => e.active), serviceId);
  const isMissing = serviceId === appointment.service_id && !options.some((e) => e.id === appointment.employee_id);
  return isMissing ? [...options, { id: appointment.employee_id, full_name: appointment.employee_name }] : options;
}

// Under the service: the price and length this appointment will have. With its own service it keeps those it
// was booked with, also if the service was edited since; another service brings its own.
function getPriceText(services, appointment, serviceId) {
  const isOwn = serviceId === appointment.service_id;
  const { price, duration_minutes } = isOwn ? appointment : services.find((s) => s.id === serviceId);
  return t(isOwn ? 'changeAppointment.keepsPrice' : 'changeAppointment.newPrice', { price: Number(price), minutes: duration_minutes });
}

// appointment: a row of the day table. services, employees: lists loaded by Dashboard. version: see Dashboard.
// onSaved(date): called with the date of the appointment after the change.
function ChangeAppointmentDialog({ appointment, services, employees, version, onSaved, onClose }) {
  const { showMessage } = useFeedback();
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [isSending, send] = useSending();
  const ownDate = appointment.start_time.slice(0, 10);
  const ownTime = formatTime(appointment.start_time);
  const [form, setForm] = useState({
    service_id: appointment.service_id, employee_id: appointment.employee_id,
    date: ownDate, time: ownTime, notes: appointment.notes ?? '',
  });
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const freeTimes = useSlots({
    appointmentId: appointment.id, serviceId: form.service_id, employeeId: form.employee_id, date: form.date, version,
  });
  // The appointment's own time can always stay as it is, even if a day off or a break was added since
  const isOwnPlace = form.service_id === appointment.service_id && form.employee_id === appointment.employee_id
    && form.date === ownDate;
  const slots = isOwnPlace && freeTimes.slots && !freeTimes.slots.includes(ownTime)
    ? [...freeTimes.slots, ownTime].sort() : freeTimes.slots;
  const time = slots?.includes(form.time) ? form.time : '';

  // The active services, and the appointment's own one even if it was hidden since
  const serviceOptions = services.filter((s) => s.active || s.id === appointment.service_id);

  // Another service keeps the employee, if they give it too
  const employeeOptions = getEmployeeOptions(employees, appointment, form.service_id);
  const chooseService = (e) => {
    const serviceId = e.target.value;
    const canStay = getEmployeeOptions(employees, appointment, serviceId).some((option) => option.id === form.employee_id);
    const defaultId = getDefaultEmployeeId(employees.filter((option) => option.active), serviceId);
    setForm({ ...form, service_id: serviceId, employee_id: canStay ? form.employee_id : defaultId });
  };

  // Save the change. If it is refused, load the free times again: maybe the time was just taken.
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      if (!time) throw new Error(t('booking.timeRequired')); // buttons have no HTML "required"
      const { service_id, employee_id, date, notes } = form;
      try {
        await api(`/api/appointments/${appointment.id}`, {
          method: 'PUT',
          body: JSON.stringify({ service_id, employee_id, start_time: `${date} ${time}`, notes }),
        });
      } catch (err) {
        freeTimes.reload();
        throw err;
      }
      showMessage(t('changeAppointment.saved'));
      onSaved(date);
    });
  };

  return (
    <Dialog open onClose={onClose} fullScreen={isPhone} maxWidth="sm" fullWidth>
      <DialogTitle>{t('changeAppointment.title', { name: appointment.full_name })}</DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack component="form" id="change-appointment" onSubmit={submit} spacing={2} sx={{ pt: 1 }}>
          <TextField
            select label={t('appointments.service')} value={form.service_id} onChange={chooseService} required fullWidth
            helperText={getPriceText(services, appointment, form.service_id)}
          >
            {serviceOptions.map((s) => <MenuItem key={s.id} value={s.id}>{getServiceLabel(s)}</MenuItem>)}
          </TextField>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField select label={t('appointments.employee')} name="employee_id" value={form.employee_id} onChange={update} required fullWidth>
              {employeeOptions.map((e) => <MenuItem key={e.id} value={e.id}>{e.full_name}</MenuItem>)}
            </TextField>
            <PickerField
              label={t('appointments.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} required fullWidth
              minDate={dayjs()} // no bookings in the past
            />
          </Stack>
          <TimeSlotPicker
            slots={slots} hint={freeTimes.hint} value={time} onChange={(slot) => setForm({ ...form, time: slot })}
          />
          <TextField
            label={t('appointments.notes')} name="notes" value={form.notes} onChange={update}
            placeholder={t('appointments.notesPlaceholder')} fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">{t('common.back')}</Button>
        {/* form: the button is outside the <form>, so it is connected by the id */}
        <Button type="submit" form="change-appointment" variant="contained" disabled={isSending}>{t('changeAppointment.submit')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default ChangeAppointmentDialog;
