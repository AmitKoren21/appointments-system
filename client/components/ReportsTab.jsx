// Reports tab: choosing the dates (a ready period or any two dates), and the reports of these dates
import { useEffect, useState } from 'react';
import {
  Card, CardContent, LinearProgress, Stack, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { addDays, getMonthStart } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import PickerField from './PickerField.jsx';
import Reports from './Reports.jsx';

// Whole months, counted from the current one: 0 = this month, -1 = the previous one
const PERIODS = {
  thisMonth: { first: 0, last: 0 },
  lastMonth: { first: -1, last: -1 },
  halfYear: { first: -5, last: 0 },
  year: { first: -11, last: 0 },
};

// The dates of a period, from the first day of its first month to the last day of its last month
function getPeriodRange({ first, last }) {
  return { from: getMonthStart(first), to: addDays(getMonthStart(last + 1), -1) };
}

// Loads the reports of the dates: null while loading and after an error, which is shown as a message.
// isShown: loads only while the tab is open, and again each time it opens, because customers book on their own.
function useReports({ from, to }, version, isShown) {
  const { showMessage } = useFeedback();
  const [reports, setReports] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isShown) return undefined;
    let isCurrent = true; // false when the dates changed, so a slow old answer can't replace a newer one
    setIsLoading(true);
    api(`/api/reports?from=${from}&to=${to}`)
      .then((data) => { if (isCurrent) setReports(data); })
      .catch((err) => {
        if (!isCurrent) return;
        setReports(null);
        showMessage(err.message, 'error');
      })
      .finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, [from, to, version, isShown]);

  return { reports, isLoading };
}

// The chosen dates: a ready period, or any two dates
function RangeCard({ range, onChange }) {
  const isRange = ({ from, to }) => from === range.from && to === range.to;
  const period = Object.keys(PERIODS).find((name) => isRange(getPeriodRange(PERIODS[name]))) ?? null;
  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h2" sx={{ mb: 2 }}>{t('reports.title')}</Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ alignItems: { md: 'center' } }}>
          <ToggleButtonGroup
            exclusive value={period} aria-label={t('reports.period')}
            onChange={(e, name) => { if (name) onChange(getPeriodRange(PERIODS[name])); }} // null = a click on the chosen one
          >
            {Object.keys(PERIODS).map((name) => (
              <ToggleButton key={name} value={name} sx={{ px: { xs: 1, sm: 2 }, flexGrow: 1, whiteSpace: 'nowrap' }}>{t(`reports.periods.${name}`)}</ToggleButton>
            ))}
          </ToggleButtonGroup>
          <PickerField label={t('reports.from')} value={range.from} onChange={(from) => onChange({ ...range, from })} />
          <PickerField label={t('reports.to')} value={range.to} onChange={(to) => onChange({ ...range, to })} />
        </Stack>
      </CardContent>
    </Card>
  );
}

// isShown: this tab is the open one. version: goes up after every change (Dashboard).
function ReportsTab({ isShown, version }) {
  const [range, setRange] = useState(getPeriodRange(PERIODS.halfYear));
  const { reports, isLoading } = useReports(range, version, isShown);

  return (
    <Stack spacing={2}>
      <RangeCard range={range} onChange={setRange} />
      {isLoading && <LinearProgress />}
      {/* The chart measures itself when it is drawn, so it can't be drawn inside a hidden tab */}
      {isShown && reports && <Reports reports={reports} />}
    </Stack>
  );
}

export default ReportsTab;
