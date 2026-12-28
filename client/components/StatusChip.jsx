// The status of an appointment as a colored MUI Chip (day table and customer history)
import { Chip } from '@mui/material';
import { hasPassed } from '../dates.js';
import { t } from '../i18n.js';

// "Ended" isn't saved in the database: it is a scheduled appointment whose end time has passed
function StatusChip({ appointment }) {
  if (appointment.status === 'cancelled') return <Chip size="small" label={t('appointments.statusCancelled')} variant="outlined" />;
  if (hasPassed(appointment.end_time)) return <Chip size="small" label={t('appointments.statusEnded')} />;
  return <Chip size="small" label={t('appointments.statusScheduled')} color="success" />;
}

export default StatusChip;
