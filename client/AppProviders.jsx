// Wraps every page with what all components need: right-to-left styles, the theme, Hebrew dates and feedback
import '@fontsource-variable/heebo';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { heIL } from '@mui/x-date-pickers/locales';
import 'dayjs/locale/he';
import rtlPlugin from 'stylis-plugin-rtl';
import { prefixer } from 'stylis';
import theme from './theme.js';
import { FeedbackProvider } from './feedback.jsx';

// MUI writes its CSS for left-to-right. This plugin flips left/right in that CSS for Hebrew.
const rtlCache = createCache({ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] });

// Hebrew texts for the date and time pickers (buttons, screen reader)
const pickerTexts = heIL.components.MuiLocalizationProvider.defaultProps.localeText;

// children: the page component (<BusinessApp> or <BookingPage>)
function AppProviders({ children }) {
  return (
    <CacheProvider value={rtlCache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {/* Date pickers in Hebrew: day names, DD/MM/YYYY and a week that starts on Sunday */}
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="he" localeText={pickerTexts}>
          <FeedbackProvider>{children}</FeedbackProvider>
        </LocalizationProvider>
      </ThemeProvider>
    </CacheProvider>
  );
}

export default AppProviders;
