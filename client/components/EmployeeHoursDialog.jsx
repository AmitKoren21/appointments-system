// Dialog with the working hours, the breaks and the days off of one employee, opened from the employees list
import { useState } from 'react';
import {
  Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, Typography, useMediaQuery,
} from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import Breaks from './Breaks.jsx';
import DaysOff from './DaysOff.jsx';
import WeekHoursForm from './WeekHoursForm.jsx';

const LABELS = { open: t('workingHours.start'), close: t('workingHours.end'), closed: t('workingHours.notWorking') };

// The weekly hours: a checkbox "works in all the opening hours", or a week of the employee's own
function WeeklyHours({ employee, openingHours, onChange }) {
  const { showMessage } = useFeedback();
  const hasOwnHours = employee.working_hours.length > 0;
  const [usesOpeningHours, setUsesOpeningHours] = useState(!hasOwnHours);
  const [isSending, send] = useSending();
  const url = `/api/employees/${employee.id}/working-hours`;

  const saved = () => { showMessage(t('workingHours.saved')); onChange(); };
  const saveWeek = async (days) => {
    await api(url, { method: 'PUT', body: JSON.stringify({ days }) });
    saved();
  };
  // Deletes the employee's own week, so the opening hours apply again
  const backToOpeningHours = () => send(async () => {
    await api(url, { method: 'DELETE' });
    saved();
  });

  return (
    <>
      <Typography variant="h2">{t('workingHours.weekTitle')}</Typography>
      <FormControlLabel
        control={<Checkbox checked={usesOpeningHours} onChange={(e) => setUsesOpeningHours(e.target.checked)} />}
        label={t('workingHours.usesOpeningHours')} sx={{ my: 1, mx: 0 }}
      />
      {usesOpeningHours && hasOwnHours && (
        <div><Button variant="contained" disabled={isSending} onClick={backToOpeningHours}>{t('common.save')}</Button></div>
      )}
      {!usesOpeningHours && (
        <>
          <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>{t('workingHours.weekText')}</Typography>
          {/* The opening hours are the starting value for an employee with no hours of their own */}
          <WeekHoursForm
            initialDays={hasOwnHours ? employee.working_hours : openingHours} labels={LABELS} onSave={saveWeek}
          />
        </>
      )}
    </>
  );
}

// employee: from the employees list. openingHours: of the business. onChange: reload the lists.
function EmployeeHoursDialog({ employee, openingHours, onChange, onClose }) {
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  return (
    <Dialog open onClose={onClose} fullScreen={isPhone} maxWidth="xs" fullWidth>
      <DialogTitle>{t('workingHours.title', { name: employee.full_name })}</DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        <WeeklyHours employee={employee} openingHours={openingHours} onChange={onChange} />
        <Divider sx={{ my: 3 }} />
        <Breaks employee={employee} onChange={onChange} />
        <Divider sx={{ my: 3 }} />
        <DaysOff employee={employee} onChange={onChange} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">{t('common.close')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default EmployeeHoursDialog;
