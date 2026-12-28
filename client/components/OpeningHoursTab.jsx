// Weekly opening hours of the business: used in the opening hours tab and in the first setup step
import { Alert, Card, CardContent, Typography } from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import WeekHoursForm from './WeekHoursForm.jsx';

const LABELS = { open: t('hours.open'), close: t('hours.close'), closed: t('hours.closed') };

// openingHours: the saved open days. onSaved: called after saving.
// submitLabel: the setup step shows "save and continue" instead of "save".
function OpeningHoursTab({ openingHours, onSaved, submitLabel }) {
  const { showMessage } = useFeedback();

  const save = async (days) => {
    await api('/api/opening-hours', { method: 'PUT', body: JSON.stringify({ days }) });
    showMessage(t('hours.saved'));
    onSaved();
  };

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h2">{t('hours.title')}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5, mb: 2, color: 'text.secondary' }}>{t('hours.subtitle')}</Typography>
        {openingHours.length === 0 && <Alert severity="info" sx={{ mb: 2 }}>{t('hours.notSaved')}</Alert>}
        <WeekHoursForm initialDays={openingHours} labels={LABELS} submitLabel={submitLabel} onSave={save} />
      </CardContent>
    </Card>
  );
}

export default OpeningHoursTab;
