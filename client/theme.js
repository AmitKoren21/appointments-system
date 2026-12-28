// MUI theme: the app's design tokens (colors, font, shapes) in one place, used by every component
import { createTheme } from '@mui/material/styles';

// Teal palette, chosen to suit all business types
const COLORS = {
  primary: '#134E52',      // header, titles
  primaryDark: '#0D3A3D',  // end of the header gradient
  accent: '#1F8A84',       // buttons, links, focus
  accentMuted: '#7FBFBA',  // the second color of a chart
  chart: ['#1F8A84', '#E8A33D', '#3F6FB5', '#D8674E', '#8E5BA6', '#7DB356'], // slices of a pie, easy to tell apart
  chartOther: '#B8C4C6',   // the slice of everything that has no color of its own
  accentLight: '#E3F3F1',  // light highlights
  background: '#F4F7F7',   // page background
  surface: '#FFFFFF',      // cards, fields
  surfaceMuted: '#F8FAFA', // table header
  text: '#17252A',
  textMuted: '#5F7074',
  border: '#DCE5E6',
  onDarkMuted: 'rgba(255, 255, 255, .75)', // tabs that aren't selected, on the header
  danger: '#B42318',
  success: '#14704C',
  warning: '#B26A00',      // an appointment at a time that is blocked now
  warningLight: '#FFF4E0',
};

const RADIUS = 10;   // buttons, fields (cards get double)
const SPACING = 8;   // theme.spacing(1) = 8px, spacing(2) = 16px ...

const theme = createTheme({
  direction: 'rtl',
  spacing: SPACING,
  shape: { borderRadius: RADIUS },
  palette: {
    primary: { main: COLORS.accent, dark: COLORS.primary, contrastText: COLORS.surface },
    secondary: { main: COLORS.primary, light: COLORS.accentLight },
    error: { main: COLORS.danger },
    success: { main: COLORS.success },
    warning: { main: COLORS.warning, light: COLORS.warningLight },
    background: { default: COLORS.background, paper: COLORS.surface },
    text: { primary: COLORS.text, secondary: COLORS.textMuted },
    divider: COLORS.border,
    brand: { gradientEnd: COLORS.primaryDark, surfaceMuted: COLORS.surfaceMuted, accentMuted: COLORS.accentMuted, onDarkMuted: COLORS.onDarkMuted, chartColors: COLORS.chart, chartOther: COLORS.chartOther },
  },
  typography: {
    fontFamily: "'Heebo Variable', 'Segoe UI', Arial, sans-serif",
    h1: { fontSize: '1.5rem', fontWeight: 700 },
    h2: { fontSize: '1.2rem', fontWeight: 700, color: COLORS.primary },
    button: { fontWeight: 600, textTransform: 'none' }, // Hebrew has no capitals
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 44, paddingInline: 24 }, // easy to tap on a phone
        sizeSmall: { minHeight: 32, paddingInline: 12 }, // buttons inside table rows
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          minHeight: 44, // the same as a button
          color: COLORS.accent,
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: COLORS.accent, color: COLORS.surface },
        },
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        root: {
          borderRadius: RADIUS * 1.6,
          boxShadow: '0 1px 2px rgba(16, 40, 44, .05), 0 4px 16px rgba(16, 40, 44, .06)',
        },
      },
    },
    MuiTextField: { defaultProps: { size: 'small' } },
    MuiPickersTextField: { defaultProps: { size: 'small' } }, // the date and time pickers' own field
    MuiInputBase: { styleOverrides: { input: { fontSize: '1rem' } } }, // 16px stops iOS zoom
    MuiTableCell: {
      styleOverrides: {
        root: { whiteSpace: 'nowrap' }, // rows stay one line; the table scrolls on a phone
        head: { backgroundColor: COLORS.surfaceMuted, color: COLORS.textMuted, fontWeight: 600 },
      },
    },
  },
});

export default theme;
