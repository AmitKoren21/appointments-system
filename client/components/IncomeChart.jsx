// Income by month: a bar for each month, with the income so far and above it the income still expected
import { useTheme } from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { formatMonth } from '../dates.js';
import { t } from '../i18n.js';
import { formatMoney } from '../money.js';

const CHART_HEIGHT = 280;
const MONTHS_HEIGHT = 32; // Heebo is a tall font: in the default height the names of the months don't fit and disappear
const AXIS_WIDTH = 72; // room for "₪100,000"
const BARS_PER_WIDTH = 24; // a bar is 1/24 of the chart's width, for one month and for twelve
const BAR_RADIUS = 4;

// months: from GET /api/reports
function IncomeChart({ months }) {
  const { palette } = useTheme();
  return (
    <BarChart
      height={CHART_HEIGHT}
      dataset={months}
      series={[
        { dataKey: 'income', stack: 'total', label: t('reports.income'), color: palette.primary.main, valueFormatter: formatMoney },
        { dataKey: 'expected_income', stack: 'total', label: t('reports.expectedIncome'), color: palette.brand.accentMuted, valueFormatter: formatMoney },
      ]}
      // Right to left: the first month is on the right (reverse), and so are the amounts
      xAxis={[{
        dataKey: 'month', scaleType: 'band', reverse: true, height: MONTHS_HEIGHT, valueFormatter: formatMonth,
        categoryGapRatio: 1 - months.length / BARS_PER_WIDTH,
      }]}
      yAxis={[{ position: 'right', width: AXIS_WIDTH, valueFormatter: formatMoney, disableLine: true, disableTicks: true }]}
      grid={{ horizontal: true }}
      borderRadius={BAR_RADIUS}
    />
  );
}

export default IncomeChart;
