// Entry point of the business screen (index.html): draws <BusinessApp> inside #root
import { createRoot } from 'react-dom/client';
import AppProviders from './AppProviders.jsx';
import BusinessApp from './components/BusinessApp.jsx';
import { t } from './i18n.js';

document.title = t('app.title');
createRoot(document.getElementById('root')).render(
  <AppProviders>
    <BusinessApp />
  </AppProviders>,
);
