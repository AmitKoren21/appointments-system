// A horizontal bar for each item, with its name beside the bar and its value at the end (services, employees)
import { useTheme } from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';

const ROW_HEIGHT = 40;
const SCALE_HEIGHT = 32; // the numbers under the chart
const NAMES_WIDTH = 128; // the library cuts a longer name, and shows all of it on hover
const VALUE_SPACE = 1.4; // the scale is 40% longer than the longest bar, so its value fits after it, also on a phone
const BAR_RADIUS = 4;
const HALF_ROW = 0.5; // the bar takes half of its row, and the rest is the space between the bars

// items: [{ id, name, value }]. value: null = no bar.
// label: the name of the value, shown on hover. formatValue(value): its text.
// ticks: the numbers of the scale under the chart, up to its end. Without them the longest bar sets the scale.
function HorizontalBars({ items, label, formatValue = String, ticks }) {
  const { palette } = useTheme();
  const scaleHeight = ticks ? SCALE_HEIGHT : 0;
  // The longest possible bar. At least 1, so that a chart where everything is 0 still has a scale.
  const longest = ticks ? ticks.at(-1) : Math.max(1, ...items.map((item) => item.value));

  // The rows are found by id and not by name, because two employees can have the same name
  const getName = (id) => items.find((item) => item.id === id).name;

  return (
    <BarChart
      layout="horizontal"
      height={items.length * ROW_HEIGHT + scaleHeight}
      margin={{ top: 0, bottom: 0, right: 0, left: 0 }}
      series={[{
        // A bar never passes the end of the scale, but its text is always the real value
        data: items.map(({ value }) => (value === null ? null : Math.min(value, longest))),
        label,
        color: palette.primary.main,
        barLabel: ({ dataIndex }) => (items[dataIndex].value === null ? null : formatValue(items[dataIndex].value)),
        barLabelPlacement: 'outside',
        valueFormatter: (value, { dataIndex }) => (value === null ? '' : formatValue(items[dataIndex].value)),
      }]}
      // Right to left: the names are on the right, and the bars grow to the left (reverse)
      yAxis={[{
        data: items.map((item) => item.id), scaleType: 'band', position: 'right', width: NAMES_WIDTH,
        valueFormatter: getName, categoryGapRatio: HALF_ROW, disableLine: true, disableTicks: true,
      }]}
      xAxis={[{
        reverse: true, min: 0, max: longest * VALUE_SPACE, valueFormatter: formatValue, tickInterval: ticks, disableLine: true, disableTicks: true,
        position: ticks ? 'bottom' : 'none', height: scaleHeight,
      }]}
      grid={{ vertical: Boolean(ticks) }}
      hideLegend
      borderRadius={BAR_RADIUS}
      // The library places the value for a left-to-right page. In ours the text starts on the right, so without this
      // it would cover the bar. The 4px keep a value of 0, which has no bar, away from the edge of the chart; they are
      // to the left, because stylis-plugin-rtl reverses them.
      sx={{ '& .MuiBarChart-label': { textAnchor: 'start', transform: 'translateX(4px)' } }}
    />
  );
}

export default HorizontalBars;
