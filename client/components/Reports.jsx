// The reports of the chosen dates: the totals, income by month, popular services and how busy each employee is
import { Card, CardContent, Grid, TableCell, TableRow, Typography } from '@mui/material';
import { formatMonth } from '../dates.js';
import { t } from '../i18n.js';
import { formatMoney } from '../money.js';
import HorizontalBars from './HorizontalBars.jsx';
import IncomeChart from './IncomeChart.jsx';
import ListTable from './ListTable.jsx';

const MINUTES_PER_HOUR = 60;
const FULL_PERCENT = 100;
const OCCUPANCY_TICKS = [0, 50, FULL_PERCENT]; // the scale under the occupancy chart, in percent
const MONTH_HEADERS = ['month', 'income', 'expectedIncome', 'appointments', 'cancelled', 'cancellationRate'].map((key) => t(`reports.${key}`));
const EMPLOYEE_HEADERS = ['employee', 'bookedHours', 'availableHours'].map((key) => t(`reports.${key}`));

// (1, 8) -> 13. No appointments at all is 0, not a division by zero.
function getPercent(part, whole) {
  return whole === 0 ? 0 : Math.round((part / whole) * FULL_PERCENT);
}

const formatPercent = (percent) => `${percent}%`;
const getCancellationRate = (row) => formatPercent(getPercent(row.cancelled_count, row.appointments_count));

// The services for the chart: how many appointments each one had
function getServiceItems(services) {
  return services.map((s) => ({ id: s.id, name: s.name, value: s.appointments_count }));
}

// How busy an employee is, in percent, or null when they have no working hours in these dates
function getOccupancy(employee) {
  return employee.available_minutes === 0 ? null : getPercent(employee.booked_minutes, employee.available_minutes);
}

const toHours = (minutes) => Math.round(minutes / MINUTES_PER_HOUR);

// The chart of how busy each employee is, and under it a table with the hours
function Occupancy({ employees }) {
  const items = employees.map((e) => ({ id: e.id, name: e.full_name, value: getOccupancy(e) }));
  return (
    <>
      <HorizontalBars items={items} label={t('reports.occupancy')} formatValue={formatPercent} ticks={OCCUPANCY_TICKS} />
      <ListTable headers={EMPLOYEE_HEADERS}>
        {employees.map((e) => (
          <TableRow key={e.id} hover>
            <TableCell>{e.full_name}</TableCell>
            <TableCell>{toHours(e.booked_minutes)}</TableCell>
            <TableCell>{e.available_minutes === 0 ? t('reports.noWorkingHours') : toHours(e.available_minutes)}</TableCell>
          </TableRow>
        ))}
      </ListTable>
    </>
  );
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
          {services.length === 0 ? <Typography>{t('reports.noServices')}</Typography> : <HorizontalBars items={getServiceItems(services)} label={t('reports.keptAppointments')} />}
        </ReportCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <ReportCard title={t('reports.employeesTitle')} hint={t('reports.employeesHint')}>
          {employees.length === 0 ? <Typography>{t('reports.noEmployees')}</Typography> : <Occupancy employees={employees} />}
        </ReportCard>
      </Grid>
    </Grid>
  );
}

export default Reports;
