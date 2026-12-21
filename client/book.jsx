// Entry point of the customer booking page (book.html at /book/<slug>): draws <BookingPage>
import { createRoot } from 'react-dom/client';
import AppProviders from './AppProviders.jsx';
import BookingPage from './components/BookingPage.jsx';
import { t } from './i18n.js';

document.title = t('booking.title');
createRoot(document.getElementById('root')).render(
  <AppProviders>
    <BookingPage />
  </AppProviders>,
);
