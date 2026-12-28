// Reminder on the business screen while opening hours, services or employees are still missing
import { Alert, Button } from '@mui/material';
import { t } from '../i18n.js';

// openingHours, services, employees: null until loaded. onOpen: opens the setup steps.
function SetupReminder({ openingHours, services, employees, onOpen }) {
  if (!openingHours || !services || !employees) return null; // not loaded yet, so we don't know what is missing

  const missing = [];
  if (openingHours.length === 0) missing.push(t('setup.stepHours'));
  if (services.length === 0) missing.push(t('setup.stepServices'));
  if (employees.length === 0) missing.push(t('setup.stepEmployees'));
  if (missing.length === 0) return null;

  return (
    <Alert
      severity="info" sx={{ mb: 2, alignItems: 'center' }}
      action={<Button color="inherit" size="small" onClick={onOpen}>{t('setup.openSetup')}</Button>}
    >
      {t('setup.reminder', { steps: missing.join(', ') })}
    </Alert>
  );
}

export default SetupReminder;
