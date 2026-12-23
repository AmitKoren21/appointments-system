// Reminder on the business screen while opening hours or services are still missing
import { Alert, Button } from '@mui/material';
import { t } from '../i18n.js';

// openingHours, services: null until loaded. onOpen: opens the setup steps.
function SetupReminder({ openingHours, services, onOpen }) {
  if (!openingHours || !services) return null; // not loaded yet, so we don't know what is missing

  const missing = [];
  if (openingHours.length === 0) missing.push(t('setup.stepHours'));
  if (services.length === 0) missing.push(t('setup.stepServices'));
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
