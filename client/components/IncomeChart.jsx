// Income by month: a bar for each month, with the income so far and above it the income still expected
import { useTheme } from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { formatMonth } from '../dates.js';
import { t } from '../i18n.js';
import { formatMoney } from '../money.js';

const CHART_HEIGHT = 320;
const MONTHS_HEIGHT = 56; // two lines, the month and the year. Heebo is a tall font: in less height they disappear
const AMOUNTS_COUNT = 4; // about how many amounts are on the scale
const AXIS_WIDTH = 72; // room for "₪100,000"
const MARGIN = { top: 16, bottom: 0, right: 0, left: 12 }; // left: room for the name of the last month on a phone
const BARS_PER_WIDTH = 16; // a bar is 1/16 of the chart's width, for one month and for twelve
const BAR_RADIUS = 8;

// months: from GET /api/reports
function IncomeChart({ months }) {
  const { palette } = useTheme();
  const axisText = { fill: palette.text.secondary, fontSize: 13 };
  return (
    <BarChart
      height={CHART_HEIGHT}
      margin={MARGIN}
      dataset={months}
      series={[
        { dataKey: 'income', stack: 'total', label: t('reports.income'), color: palette.primary.main, valueFormatter: formatMoney },
        { dataKey: 'expected_income', stack: 'total', label: t('reports.expectedIncome'), color: palette.brand.accentMuted, valueFormatter: formatMoney },
      ]}
      // Right to left: the first month is on the right (reverse), and so are the amounts
      xAxis={[{
        dataKey: 'month', scaleType: 'band', reverse: true, height: MONTHS_HEIGHT, disableLine: true, disableTicks: true,
        valueFormatter: (month) => formatMonth(month, 'short').replace(' ', '\n'),
        tickLabelStyle: axisText, categoryGapRatio: 1 - months.length / BARS_PER_WIDTH,
      }]}
      yAxis={[{
        position: 'right', width: AXIS_WIDTH, tickNumber: AMOUNTS_COUNT, disableLine: true, disableTicks: true,
        valueFormatter: formatMoney, tickLabelStyle: axisText,
      }]}
      grid={{ horizontal: true }}
      borderRadius={BAR_RADIUS}
      sx={{ '& .MuiChartsGrid-line': { stroke: palette.divider, strokeDasharray: '4 4' } }}
    />
  );
}

export default IncomeChart;
