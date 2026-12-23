// Weekly opening hours form: used in the opening hours tab and in the first setup step
import { useState } from 'react';
import {
  Alert, Button, Card, CardContent, Checkbox, FormControlLabel, Stack, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]; // 0 = Sunday
const LAST_DEFAULT_DAY = 4; // before anything is saved, suggest Sunday-Thursday
const DEFAULT_OPEN = '09:00';
const DEFAULT_CLOSE = '17:00';
const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
// '00:00', '00:15' ... '23:45'. A list and not <input type="time">, which shows AM/PM on an
// English computer and is cut off on a narrow phone.
const TIME_OPTIONS = HOURS.flatMap((hour) => ['00', '15', '30', '45'].map((minute) => `${hour}:${minute}`));

// The server sends only the open days; the form needs all seven, each with an isOpen checkbox
function toFormDays(openingHours) {
  const isFirstTime = openingHours.length === 0;
  return WEEKDAYS.map((weekday) => {
    const saved = openingHours.find((d) => d.weekday === weekday);
    return {
      weekday,
      isOpen: isFirstTime ? weekday <= LAST_DEFAULT_DAY : Boolean(saved),
      open_time: saved ? saved.open_time : DEFAULT_OPEN,
      close_time: saved ? saved.close_time : DEFAULT_CLOSE,
    };
  });
}

// One day: a checkbox with the day's name, and its two times (or "closed").
// onChange(changes): called with the fields that changed.
function DayRow({ day, onChange }) {
  const timeField = (name, label) => (
    <TextField
      select label={label} value={day[name]} onChange={(e) => onChange({ [name]: e.target.value })}
      sx={{ flex: 1, maxWidth: 130 }} slotProps={{ select: { native: true } }} // native: the phone's own picker
    >
      {TIME_OPTIONS.map((time) => <option key={time} value={time}>{time}</option>)}
    </TextField>
  );

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 44 }}>
      <FormControlLabel
        control={<Checkbox checked={day.isOpen} onChange={(e) => onChange({ isOpen: e.target.checked })} />}
        label={t(`hours.days.${day.weekday}`)}
        sx={{ width: 92, flexShrink: 0, mx: 0 }}
      />
      {day.isOpen ? (
        <>
          {timeField('open_time', t('hours.open'))}
          {timeField('close_time', t('hours.close'))}
        </>
      ) : <Typography sx={{ color: 'text.secondary' }}>{t('hours.closed')}</Typography>}
    </Stack>
  );
}

// openingHours: the saved open days. onSaved: called after saving.
// submitLabel: the setup step shows "save and continue" instead of "save".
function OpeningHoursTab({ openingHours, onSaved, submitLabel = t('common.save') }) {
  const { showMessage } = useFeedback();
  const [days, setDays] = useState(() => toFormDays(openingHours));
  const [isSending, send] = useSending();

  // Change one day and keep the others
  const updateDay = (weekday, changes) => {
    setDays(days.map((day) => (day.weekday === weekday ? { ...day, ...changes } : day)));
  };

  // Send only the open days; the server replaces the whole week
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      const openDays = days
        .filter((day) => day.isOpen)
        .map(({ weekday, open_time, close_time }) => ({ weekday, open_time, close_time }));
      await api('/api/opening-hours', { method: 'PUT', body: JSON.stringify({ days: openDays }) });
      showMessage(t('hours.saved'));
      onSaved();
    });
  };

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h2">{t('hours.title')}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5, mb: 2, color: 'text.secondary' }}>{t('hours.subtitle')}</Typography>
        {openingHours.length === 0 && <Alert severity="info" sx={{ mb: 2 }}>{t('hours.notSaved')}</Alert>}
        <Stack component="form" onSubmit={submit} spacing={1.5}>
          {days.map((day) => (
            <DayRow key={day.weekday} day={day} onChange={(changes) => updateDay(day.weekday, changes)} />
          ))}
          <Button type="submit" variant="contained" disabled={isSending} sx={{ alignSelf: 'start' }}>{submitLabel}</Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default OpeningHoursTab;
