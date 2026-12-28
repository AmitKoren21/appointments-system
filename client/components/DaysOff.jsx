// Days off of one employee: add a date, and the list of the coming dates with a remove button
import { useState } from 'react';
import {
  Button, Divider, Stack, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { formatDate, today } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';

// One date. If appointments were booked before it became a day off, their number is shown,
// because the business has to decide what to do with them.
function DayOffRow({ dayOff, onRemove }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      <div>
        <Typography>{formatDate(dayOff.day)}</Typography>
        {dayOff.appointments_count > 0 && (
          <Typography variant="body2" color="error">
            {t('workingHours.hasAppointments', { n: dayOff.appointments_count })}
          </Typography>
        )}
      </div>
      <Button size="small" color="error" onClick={() => onRemove(dayOff)}>{t('workingHours.removeDayOff')}</Button>
    </Stack>
  );
}

// employee: with days_off, from today on. onChange: reload the employees after a change.
function DaysOff({ employee, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [day, setDay] = useState('');
  const [isSending, send] = useSending();
  const url = `/api/employees/${employee.id}/days-off`;

  const add = (e) => {
    e.preventDefault();
    send(async () => {
      await api(url, { method: 'POST', body: JSON.stringify({ day }) });
      showMessage(t('workingHours.dayOffAdded'));
      setDay('');
      onChange();
    });
  };

  const remove = async (dayOff) => {
    const text = t('workingHours.confirmRemove', { date: formatDate(dayOff.day) });
    if (!(await confirm(text, t('workingHours.confirmRemoveButton')))) return;
    send(async () => {
      await api(`${url}/${dayOff.id}`, { method: 'DELETE' });
      showMessage(t('workingHours.dayOffRemoved'));
      onChange();
    });
  };

  return (
    <>
      <Typography variant="h2">{t('workingHours.daysOffTitle')}</Typography>
      <Typography variant="body2" sx={{ mt: 0.5, mb: 2, color: 'text.secondary' }}>{t('workingHours.daysOffText')}</Typography>
      <Stack component="form" onSubmit={add} direction="row" spacing={1.5} sx={{ mb: 1 }}>
        <TextField
          type="date" label={t('workingHours.date')} value={day} onChange={(e) => setDay(e.target.value)} required fullWidth
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
        />
        <Button type="submit" variant="outlined" disabled={isSending}>{t('common.add')}</Button>
      </Stack>
      {employee.days_off.length === 0
        ? <Typography sx={{ py: 1, color: 'text.secondary' }}>{t('workingHours.noDaysOff')}</Typography>
        : (
          <Stack divider={<Divider />}>
            {employee.days_off.map((d) => <DayOffRow key={d.id} dayOff={d} onRemove={remove} />)}
          </Stack>
        )}
    </>
  );
}

export default DaysOff;
