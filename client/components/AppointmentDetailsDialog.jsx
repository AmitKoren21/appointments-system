// Dialog with the details of an appointment that was clicked in the calendar, and buttons to change or cancel it
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material';
import { formatDate, formatTime, hasPassed } from '../dates.js';
import { t } from '../i18n.js';
import StatusChip from './StatusChip.jsx';

// One line: the name of the detail in grey, and its value
function Detail({ label, children }) {
  return (
    <Stack direction="row" spacing={2}>
      <Typography sx={{ color: 'text.secondary', width: 72, flexShrink: 0 }}>{label}</Typography>
      <Typography component="div" sx={{ overflowWrap: 'anywhere' }}>{children}</Typography>
    </Stack>
  );
}

// appointment: from GET /api/calendar, with its conflict (see CalendarTab). onChange, onCancel: called when their button is clicked.
// As in the day table, an appointment that ended can't be changed.
function AppointmentDetailsDialog({ appointment: a, onChange, onCancel, onClose }) {
  const hasEnded = hasPassed(a.end_time);
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{t('calendar.detailsTitle', { name: a.full_name })}</DialogTitle>
      <DialogContent>
        {a.conflict && !hasEnded && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {t('calendar.conflict', { reason: t(`calendar.reasons.${a.conflict}`) })}
          </Alert>
        )}
        <Stack spacing={1}>
          <Detail label={t('appointments.date')}>{formatDate(a.start_time)}</Detail>
          <Detail label={t('appointments.time')}><span dir="ltr">{formatTime(a.start_time)}–{formatTime(a.end_time)}</span></Detail>
          <Detail label={t('appointments.service')}>{a.service_name}</Detail>
          <Detail label={t('appointments.employee')}>{a.employee_name}</Detail>
          <Detail label={t('appointments.phone')}>{a.phone}</Detail>
          <Detail label={t('appointments.price')}>₪{Number(a.price)}</Detail>
          {a.notes && <Detail label={t('appointments.notes')}>{a.notes}</Detail>}
          <Detail label={t('appointments.status')}><StatusChip appointment={a} /></Detail>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">{t('common.close')}</Button>
        <Button onClick={onCancel} color="error">{t('appointments.confirmCancelButton')}</Button>
        {!hasEnded && <Button onClick={onChange} variant="contained">{t('appointments.change')}</Button>}
      </DialogActions>
    </Dialog>
  );
}

export default AppointmentDetailsDialog;
