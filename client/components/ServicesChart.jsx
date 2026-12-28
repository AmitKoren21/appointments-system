// Popular services: a donut with a slice for each service, and beside it the names with the numbers
import { Box, Stack, Typography, useTheme } from '@mui/material';
import { PieChart } from '@mui/x-charts/PieChart';
import { t } from '../i18n.js';
import { formatPercent } from '../percent.js';

const CHART_SIZE = 220;
const RING = { innerRadius: '68%', outerRadius: '96%', paddingAngle: 2, cornerRadius: 4 };
const DOT_SIZE = 12;

const sumAppointments = (services) => services.reduce((sum, s) => sum + s.appointments_count, 0);

// The slices, the most booked service first (the server's order). More services than colors: the rest share one
// grey slice, because many thin slices in similar colors can't be told apart.
function getSlices(services, { chartColors, chartOther }) {
  const slices = services.slice(0, chartColors.length).map((s, i) => ({
    id: s.id, label: s.name, value: s.appointments_count, color: chartColors[i],
  }));
  const others = services.slice(chartColors.length);
  if (others.length > 0) {
    slices.push({ id: 'others', label: t('reports.otherServices'), value: sumAppointments(others), color: chartOther });
  }
  return slices;
}

// The donut, with the number of all the appointments in its middle
function Donut({ slices, total }) {
  return (
    <Box sx={{ position: 'relative', width: CHART_SIZE, flexShrink: 0 }}>
      <PieChart
        width={CHART_SIZE} height={CHART_SIZE} margin={0} hideLegend
        series={[{
          ...RING, data: slices, highlightScope: { highlight: 'item', fade: 'global' },
          valueFormatter: ({ value }) => `${value} (${formatPercent(value, total)})`,
        }]}
      />
      {/* pointerEvents: the text doesn't block the mouse from the slices */}
      <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        <Typography sx={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.1, color: 'secondary.main' }}>{total.toLocaleString('he-IL')}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('reports.appointmentsUnit')}</Typography>
      </Stack>
    </Box>
  );
}

// One line beside the donut: the color, the name, how many appointments and their part of all of them
function LegendRow({ slice, total }) {
  return (
    <Stack component="li" direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
      <Box sx={{ width: DOT_SIZE, height: DOT_SIZE, borderRadius: '50%', flexShrink: 0, bgcolor: slice.color }} />
      <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{slice.label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>{slice.value}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', width: 40, flexShrink: 0, textAlign: 'end' }}>{formatPercent(slice.value, total)}</Typography>
    </Stack>
  );
}

// services: from GET /api/reports
function ServicesChart({ services }) {
  const { palette } = useTheme();
  const total = sumAppointments(services);
  if (total === 0) return <Typography>{t('reports.noAppointments')}</Typography>;

  const slices = getSlices(services, palette.brand);
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: 'center' }}>
      <Donut slices={slices} total={total} />
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, flexGrow: 1, width: { xs: '100%', sm: 'auto' }, minWidth: 0 }}>
        {slices.map((slice) => <LegendRow key={slice.id} slice={slice} total={total} />)}
      </Box>
    </Stack>
  );
}

export default ServicesChart;
