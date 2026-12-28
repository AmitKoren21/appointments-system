// Customer booking page: /book/<slug>. No login - the customer gives a name and phone.
import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  Alert, Box, Button, Card, CardContent, Container, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { getHoursText } from '../bookingHours.js';
import { formatDate, formatTime, today } from '../dates.js';
import { getDefaultEmployeeId, getServiceEmployees } from '../employees.js';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import useSlots from '../useSlots.js';
import PageHeader from './PageHeader.jsx';
import PickerField from './PickerField.jsx';
import TimeSlotPicker from './TimeSlotPicker.jsx';

// The business slug is the last part of the address, e.g. /book/demo -> "demo"
const slug = location.pathname.split('/').filter(Boolean).pop();
const CHECK_SIZE = 56;
const EMPTY_FORM = { service_id: '', employee_id: '', date: today(), time: '', full_name: '', phone: '', notes: '' };

// Shown after a successful booking: a green check mark and the details
function SuccessCard({ text, onBookAnother }) {
  return (
    <Card>
      <CardContent sx={{ p: 4, textAlign: 'center' }}>
        <Box
          sx={{ width: CHECK_SIZE, height: CHECK_SIZE, mx: 'auto', mb: 2, borderRadius: '50%',
            bgcolor: 'success.main', color: 'common.white', fontSize: 28, lineHeight: `${CHECK_SIZE}px` }}
        >
          ✓
        </Box>
        <Typography variant="h1" sx={{ mb: 1, color: 'success.main' }}>{t('booking.successTitle')}</Typography>
        <Typography sx={{ mb: 3 }}>{text}</Typography>
        <Button variant="outlined" onClick={onBookAnother}>{t('booking.bookAnother')}</Button>
      </CardContent>
    </Card>
  );
}

function BookingPage() {
  const [business, setBusiness] = useState(null);   // { name, services, employees, opening_hours }
  const [loadError, setLoadError] = useState('');   // e.g. unknown booking link
  const [form, setForm] = useState(EMPTY_FORM);
  const [successText, setSuccessText] = useState(''); // not empty = show the success card
  const [isSending, send] = useSending();
  const freeTimes = useSlots(slug, form.service_id, form.date);
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Choosing a service also chooses the employee, if only one gives it
  const chooseService = (e) => {
    const serviceId = e.target.value;
    setForm({ ...form, service_id: serviceId, employee_id: getDefaultEmployeeId(business.employees, serviceId) });
  };

  // Load the business name, its services and its employees
  useEffect(() => {
    api(`/api/public/${encodeURIComponent(slug)}`)
      .then((data) => {
        setBusiness(data);
        document.title = `${t('booking.title')} - ${data.name}`;
      })
      .catch((err) => setLoadError(err.message));
  }, []);

  // The free times of the chosen employee, or null while they load
  const employee = business?.employees.find((e) => e.id === form.employee_id);
  const slots = freeTimes.employees && (freeTimes.employees.find((e) => e.id === form.employee_id)?.slots ?? []);
  // The chosen time counts only while it is free: after another date or employee is chosen, or after
  // someone else took it, it is no longer in the list and the customer has to choose again
  const time = slots?.includes(form.time) ? form.time : '';
  const slotsHint = form.employee_id && form.date ? freeTimes.error : t('booking.chooseFirst');

  // Send the booking. If it is refused, load the free times again: maybe the time was just taken.
  const book = async () => {
    try {
      return await api(`/api/public/${encodeURIComponent(slug)}/appointments`, {
        method: 'POST',
        body: JSON.stringify({ ...form, start_time: `${form.date} ${time}` }),
      });
    } catch (err) {
      freeTimes.reload();
      throw err;
    }
  };

  // Check that a time was chosen, book, and show the confirmation
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      if (!time) throw new Error(t('booking.timeRequired')); // buttons have no HTML "required"
      const appointment = await book();
      const service = business.services.find((s) => s.id === form.service_id);
      setSuccessText(t('booking.successText', {
        service: service ? service.name : '',
        employee: employee ? employee.full_name : '',
        date: formatDate(appointment.start_time),
        time: formatTime(appointment.start_time),
      }));
    });
  };

  // Book another: keep the name, phone and date, clear the rest
  const bookAnother = () => {
    setForm({ ...form, service_id: '', employee_id: '', time: '', notes: '' });
    setSuccessText('');
  };

  const ltr = { htmlInput: { dir: 'ltr' } };

  // Text under the date: when the chosen employee (or the business) can be booked on that date
  const hoursText = business ? getHoursText(business.opening_hours, employee, form.date) : '';

  return (
    <>
      <PageHeader title={business?.name ?? ''} subtitle={t('booking.title')} isHero />
      <Container maxWidth="xs" sx={{ mt: -6, mb: 4 }}>
        {loadError && <Alert severity="error" variant="filled">{loadError}</Alert>}
        {successText && <SuccessCard text={successText} onBookAnother={bookAnother} />}
        {business && !successText && (
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Stack component="form" spacing={2} onSubmit={submit}>
                {business.services.length === 0 && <Alert severity="info">{t('booking.notReady')}</Alert>}
                <TextField select label={t('booking.service')} name="service_id" value={form.service_id} onChange={chooseService} required>
                  {business.services.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name} ({t('booking.priceAndDuration', { price: Number(s.price), minutes: s.duration_minutes })})
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select label={t('booking.employee')} name="employee_id" value={form.employee_id} onChange={update} required
                  disabled={!form.service_id}
                >
                  {getServiceEmployees(business.employees, form.service_id).map((e) => (
                    <MenuItem key={e.id} value={e.id}>{e.full_name}</MenuItem>
                  ))}
                </TextField>
                <PickerField
                  type="date" label={t('booking.date')} value={form.date} onChange={(date) => setForm({ ...form, date })} required fullWidth
                  minDate={dayjs()}
                />
                {hoursText && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{hoursText}</Typography>}
                <TimeSlotPicker slots={slots} value={time} onChange={(slot) => setForm({ ...form, time: slot })} hint={slotsHint} />
                <TextField label={t('booking.fullName')} name="full_name" value={form.full_name} onChange={update} required autoComplete="name" />
                <TextField
                  label={t('booking.phone')} name="phone" type="tel" value={form.phone} onChange={update} required
                  autoComplete="tel" placeholder={t('booking.phonePlaceholder')} slotProps={ltr}
                />
                <TextField label={t('booking.notes')} name="notes" value={form.notes} onChange={update} placeholder={t('booking.notesPlaceholder')} />
                <Button type="submit" variant="contained" size="large" disabled={isSending}>{t('booking.submit')}</Button>
              </Stack>
            </CardContent>
          </Card>
        )}
      </Container>
    </>
  );
}

export default BookingPage;
