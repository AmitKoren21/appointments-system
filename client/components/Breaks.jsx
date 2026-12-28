// Breaks of one employee: add a break (every week or once), and the list of breaks with a remove button
import { useState } from 'react';
import dayjs from 'dayjs';
import {
  Button, Divider, Stack, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { formatDate } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import PickerField from './PickerField.jsx';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]; // 0 = Sunday
const MINUTES_STEP = 5; // minutes to choose from in the time lists: 00, 05, 10...
const EMPTY_FORM = { isWeekly: true, weekdays: [], day: '', start_time: '', end_time: '' };

// "יום שלישי, 13:00 עד 14:00" for a weekly break, "05/01/2027, 10:00 עד 11:30" for a one-time break
function getBreakText({ weekday, day, start_time, end_time }) {
  const when = day ? formatDate(day) : t('breaks.weekday', { day: t(`hours.days.${weekday}`) });
  return t('breaks.when', { when, start: start_time, end: end_time });
}

// One break. If appointments were booked before it was added, their number is shown,
// because the business has to decide what to do with them.
function BreakRow({ item, onRemove }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      <div>
        <Typography>{getBreakText(item)}</Typography>
        {item.appointments_count > 0 && (
          <Typography variant="body2" color="error">
            {t('breaks.hasAppointments', { n: item.appointments_count })}
          </Typography>
        )}
      </div>
      <Button size="small" color="error" onClick={() => onRemove(item)}>{t('breaks.remove')}</Button>
    </Stack>
  );
}

// The days of the week as buttons; several can be chosen, so a daily lunch break is added once
function WeekdayButtons({ value, onChange }) {
  return (
    <ToggleButtonGroup value={value} onChange={(e, weekdays) => onChange(weekdays)} color="primary" fullWidth aria-label={t('breaks.weekdays')}>
      {WEEKDAYS.map((weekday) => (
        <ToggleButton key={weekday} value={weekday} aria-label={t(`hours.days.${weekday}`)}>
          {t(`breaks.shortDays.${weekday}`)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

// The form. onAdd(newBreak): async, sends the break to the server.
function BreakForm({ onAdd }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSending, send] = useSending();
  const update = (changes) => setForm({ ...form, ...changes });

  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      const { isWeekly, weekdays, day, start_time, end_time } = form;
      await onAdd({ ...(isWeekly ? { weekdays } : { day }), start_time, end_time });
      setForm({ ...EMPTY_FORM, isWeekly });
    });
  };

  const timeField = (name, label) => (
    <PickerField
      type="time" label={label} value={form[name]} onChange={(time) => update({ [name]: time })} required fullWidth
      minutesStep={MINUTES_STEP} timeSteps={{ minutes: MINUTES_STEP }}
    />
  );

  return (
    <Stack component="form" onSubmit={submit} spacing={1.5} sx={{ mb: 1 }}>
      {/* MUI sends null for a click on the chosen button, and one of the two must stay chosen */}
      <ToggleButtonGroup
        exclusive value={form.isWeekly} onChange={(e, isWeekly) => isWeekly !== null && update({ isWeekly })}
        color="primary" fullWidth aria-label={t('breaks.kind')}
      >
        <ToggleButton value>{t('breaks.weekly')}</ToggleButton>
        <ToggleButton value={false}>{t('breaks.once')}</ToggleButton>
      </ToggleButtonGroup>
      {form.isWeekly
        ? <WeekdayButtons value={form.weekdays} onChange={(weekdays) => update({ weekdays })} />
        : (
          <PickerField
            label={t('breaks.date')} value={form.day} onChange={(day) => update({ day })} required fullWidth
            minDate={dayjs()}
          />
        )}
      <Stack direction="row" spacing={1.5}>
        {timeField('start_time', t('breaks.start'))}
        {timeField('end_time', t('breaks.end'))}
        <Button type="submit" variant="outlined" disabled={isSending}>{t('common.add')}</Button>
      </Stack>
    </Stack>
  );
}

// employee: with breaks, the one-time ones from today on. onChange: reload the employees after a change.
function Breaks({ employee, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [, send] = useSending();
  const url = `/api/employees/${employee.id}/breaks`;

  const add = async (newBreak) => {
    await api(url, { method: 'POST', body: JSON.stringify(newBreak) });
    showMessage(t('breaks.added'));
    onChange();
  };

  const remove = async (item) => {
    const text = t('breaks.confirmRemove', { text: getBreakText(item) });
    if (!(await confirm(text, t('breaks.confirmRemoveButton')))) return;
    send(async () => {
      await api(`${url}/${item.id}`, { method: 'DELETE' });
      showMessage(t('breaks.removed'));
      onChange();
    });
  };

  return (
    <>
      <Typography variant="h2">{t('breaks.title')}</Typography>
      <Typography variant="body2" sx={{ mt: 0.5, mb: 2, color: 'text.secondary' }}>{t('breaks.text')}</Typography>
      <BreakForm onAdd={add} />
      {employee.breaks.length === 0
        ? <Typography sx={{ py: 1, color: 'text.secondary' }}>{t('breaks.empty')}</Typography>
        : (
          <Stack divider={<Divider />}>
            {employee.breaks.map((b) => <BreakRow key={b.id} item={b} onRemove={remove} />)}
          </Stack>
        )}
    </>
  );
}

export default Breaks;
