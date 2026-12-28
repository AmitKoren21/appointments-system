// How busy each employee is: a ring for each one, full at 100%
import { Grid, Typography } from '@mui/material';
import { Gauge, gaugeClasses } from '@mui/x-charts/Gauge';
import { t } from '../i18n.js';
import { formatPercent, getPercent } from '../percent.js';

const RING_SIZE = 132; // the height. The width is the column's, and in a narrow column the ring gets smaller
const RING = { innerRadius: '78%', outerRadius: '100%', cornerRadius: '50%' };
const MINUTES_PER_HOUR = 60;

const toHours = (minutes) => Math.round(minutes / MINUTES_PER_HOUR);

// One employee: the ring with the percent in its middle, and under it the name and the hours.
// Above 100% (working hours that were shortened after the booking) the ring stays full, and the text is the real percent.
function OccupancyRing({ employee }) {
  const { full_name: name, booked_minutes: booked, available_minutes: available } = employee;
  const hasHours = available > 0;
  return (
    <>
      <Gauge
        {...RING}
        height={RING_SIZE} margin={0} aria-label={name}
        value={hasHours ? getPercent(booked, available) : 0}
        text={hasHours ? formatPercent(booked, available) : '–'}
        sx={{
          [`& .${gaugeClasses.referenceArc}`]: { fill: (theme) => theme.palette.secondary.light },
          [`& .${gaugeClasses.valueText} text`]: { fontSize: '1.5rem', fontWeight: 700, fill: (theme) => theme.palette.secondary.main },
        }}
      />
      <Typography sx={{ fontWeight: 600, mt: 1, overflowWrap: 'anywhere' }}>{name}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {hasHours ? t('reports.hoursOf', { booked: toHours(booked), available: toHours(available) }) : t('reports.noWorkingHours')}
      </Typography>
    </>
  );
}

// employees: from GET /api/reports
function OccupancyRings({ employees }) {
  return (
    <Grid container spacing={3} sx={{ justifyContent: 'center' }}>
      {employees.map((employee) => (
        <Grid key={employee.id} size={{ xs: 6, sm: 4 }} sx={{ textAlign: 'center' }}>
          <OccupancyRing employee={employee} />
        </Grid>
      ))}
    </Grid>
  );
}

export default OccupancyRings;
