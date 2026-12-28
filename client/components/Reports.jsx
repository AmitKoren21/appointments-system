// The reports of the chosen dates: the totals, income by month, popular services and how busy each employee is
import { Card, CardContent, Grid, TableCell, TableRow, Typography } from '@mui/material';
import { formatMonth } from '../dates.js';
import { t } from '../i18n.js';
import { formatMoney } from '../money.js';
import BarList from './BarList.jsx';
import IncomeChart from './IncomeChart.jsx';
import ListTable from './ListTable.jsx';

const MINUTES_PER_HOUR = 60;
const MONTH_HEADERS = ['month', 'income', 'expectedIncome', 'appointments', 'cancelled', 'cancellationRate'].map((key) => t(`reports.${key}`));

// (1, 8) -> 13. No appointments at all is 0, not a division by zero.
function getPercent(part, whole) {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

const getCancellationRate = (row) => `${getPercent(row.cancelled_count, row.appointments_count)}%`;

// The services as bars: the most booked one is a full bar, and the others are compared to it
function getServiceBars(services) {
  const most = services[0]?.appointments_count ?? 0; // the server sorts them, the most booked first
  return services.map((s) => ({
    id: s.id, name: s.name, value: t('reports.serviceCount', { n: s.appointments_count }),
    percent: getPercent(s.appointments_count, most),
  }));
}

// The employees as bars: booked time out of the time they could be booked
function getEmployeeBars(employees) {
  const toHours = (minutes) => Math.round(minutes / MINUTES_PER_HOUR);
  return employees.map((e) => {
    const percent = getPercent(e.booked_minutes, e.available_minutes);
    const value = e.available_minutes === 0
      ? t('reports.noWorkingHours')
      : t('reports.occupancyValue', { percent, booked: toHours(e.booked_minutes), available: toHours(e.available_minutes) });
    return { id: e.id, name: e.full_name, value, percent };
  });
}

// One big number with its name
function StatCard({ label, value }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
        <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, color: 'secondary.main' }}>{value}</Typography>
      </CardContent>
    </Card>
  );
}

// A card with a title and a short explanation under it
function ReportCard({ title, hint, children }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h2">{title}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>{hint}</Typography>
        {children}
      </CardContent>
    </Card>
  );
}

// reports: the answer of GET /api/reports
function Reports({ reports: { totals, months, services, employees } }) {
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 6, md: 3 }}><StatCard label={t('reports.income')} value={formatMoney(totals.income)} /></Grid>
      <Grid size={{ xs: 6, md: 3 }}><StatCard label={t('reports.expectedIncome')} value={formatMoney(totals.expected_income)} /></Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <StatCard label={t('reports.keptAppointments')} value={(totals.appointments_count - totals.cancelled_count).toLocaleString('he-IL')} />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}><StatCard label={t('reports.cancellationRate')} value={getCancellationRate(totals)} /></Grid>
      <Grid size={12}>
        <ReportCard title={t('reports.incomeTitle')} hint={t('reports.incomeHint')}>
          <IncomeChart months={months} />
          <ListTable headers={MONTH_HEADERS}>
            {months.map((m) => (
              <TableRow key={m.month} hover>
                <TableCell>{formatMonth(m.month)}</TableCell>
                <TableCell>{formatMoney(m.income)}</TableCell>
                <TableCell>{formatMoney(m.expected_income)}</TableCell>
                <TableCell>{m.appointments_count}</TableCell>
                <TableCell>{m.cancelled_count}</TableCell>
                <TableCell>{getCancellationRate(m)}</TableCell>
              </TableRow>
            ))}
          </ListTable>
        </ReportCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <ReportCard title={t('reports.servicesTitle')} hint={t('reports.servicesHint')}>
          {services.length === 0 ? <Typography>{t('reports.noServices')}</Typography> : <BarList items={getServiceBars(services)} />}
        </ReportCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <ReportCard title={t('reports.employeesTitle')} hint={t('reports.employeesHint')}>
          {employees.length === 0 ? <Typography>{t('reports.noEmployees')}</Typography> : <BarList items={getEmployeeBars(employees)} />}
        </ReportCard>
      </Grid>
    </Grid>
  );
}

export default Reports;
