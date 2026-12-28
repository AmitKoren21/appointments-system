// The reports of the chosen dates: the totals, income by month, popular services and how busy each employee is
import { Card, CardContent, Grid, TableCell, TableRow, Typography } from '@mui/material';
import { formatMonth } from '../dates.js';
import { t } from '../i18n.js';
import { formatMoney } from '../money.js';
import { formatPercent } from '../percent.js';
import IncomeChart from './IncomeChart.jsx';
import ListTable from './ListTable.jsx';
import OccupancyRings from './OccupancyRings.jsx';
import ServicesChart from './ServicesChart.jsx';

const MONTH_HEADERS = ['month', 'income', 'expectedIncome', 'appointments', 'cancelled', 'cancellationRate'].map((key) => t(`reports.${key}`));

const getCancellationRate = (row) => formatPercent(row.cancelled_count, row.appointments_count);

// One big number with its name
function StatCard({ label, value }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ '&:last-child': { pb: 2 } }}>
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
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>{hint}</Typography>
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
      <Grid size={{ xs: 12, lg: 6 }}>
        <ReportCard title={t('reports.servicesTitle')} hint={t('reports.servicesHint')}>
          {services.length === 0 ? <Typography>{t('reports.noServices')}</Typography> : <ServicesChart services={services} />}
        </ReportCard>
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }}>
        <ReportCard title={t('reports.employeesTitle')} hint={t('reports.employeesHint')}>
          {employees.length === 0 ? <Typography>{t('reports.noEmployees')}</Typography> : <OccupancyRings employees={employees} />}
        </ReportCard>
      </Grid>
    </Grid>
  );
}

export default Reports;
