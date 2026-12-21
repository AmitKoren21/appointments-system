// Wraps every page with what all components need: right-to-left styles, the theme and feedback
import '@fontsource-variable/heebo';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import rtlPlugin from 'stylis-plugin-rtl';
import { prefixer } from 'stylis';
import theme from './theme.js';
import { FeedbackProvider } from './feedback.jsx';

// MUI writes its CSS for left-to-right. This plugin flips left/right in that CSS for Hebrew.
const rtlCache = createCache({ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] });

// children: the page component (<BusinessApp> or <BookingPage>)
function AppProviders({ children }) {
  return (
    <CacheProvider value={rtlCache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <FeedbackProvider>{children}</FeedbackProvider>
      </ThemeProvider>
    </CacheProvider>
  );
}

export default AppProviders;
