// Management screen of the logged-in business: header with tabs, booking link and the tabs,
// or the setup steps (right after sign up, or when opened from the reminder)
import { useEffect, useState } from 'react';
import { Box, Container, Tab, Tabs } from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import AccountMenu from './AccountMenu.jsx';
import PageHeader from './PageHeader.jsx';
import AppointmentsTab from './AppointmentsTab.jsx';
import CalendarTab from './CalendarTab.jsx';
import CustomersTab from './CustomersTab.jsx';
import EmployeesTab from './EmployeesTab.jsx';
import ReportsTab from './ReportsTab.jsx';
import ServicesTab from './ServicesTab.jsx';
import BookingLinkBar from './BookingLinkBar.jsx';
import OpeningHoursTab from './OpeningHoursTab.jsx';
import SetupReminder from './SetupReminder.jsx';
import SetupWizard from './SetupWizard.jsx';

const TAB_NAMES = ['calendar', 'appointments', 'customers', 'services', 'employees', 'hours', 'reports'];

// Tabs drawn on the dark header: white text, white underline
const tabsStyle = {
  '& .MuiTab-root': { color: 'brand.onDarkMuted', minHeight: 44, minWidth: 0, px: 2 },
  '& .MuiTab-root.Mui-selected': { color: 'common.white' },
  '& .MuiTabs-indicator': { bgcolor: 'common.white', height: 3 },
};

// isNewBusiness: just signed up, so start with the setup steps. onLogout: called by the account menu.
function Dashboard({ isNewBusiness, onLogout }) {
  const { showMessage } = useFeedback();
  const [business, setBusiness] = useState(null);
  const [services, setServices] = useState(null);   // active and hidden, null until loaded
  const [employees, setEmployees] = useState(null); // active and inactive
  const [customers, setCustomers] = useState(null); // all customers, for the booking form
  const [openingHours, setOpeningHours] = useState(null); // open days, empty = not set yet
  const [isSetupOpen, setIsSetupOpen] = useState(isNewBusiness);
  const [tab, setTab] = useState(TAB_NAMES[0]);
  // Goes up by one after every change, so the lists that depend on it load again
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  // Business name and booking link: once, when the screen opens
  useEffect(() => {
    api('/api/auth/me')
      .then(setBusiness)
      .catch((err) => showMessage(t('common.serverUnavailable', { message: err.message }), 'error'));
  }, []);

  // Services, employees, customers and opening hours: again after every change
  useEffect(() => {
    api('/api/services').then(setServices).catch(() => {});
    api('/api/employees').then(setEmployees).catch(() => {});
    api('/api/customers').then(setCustomers).catch(() => {});
    api('/api/opening-hours').then(setOpeningHours).catch((err) => showMessage(err.message, 'error'));
  }, [version]);

  return (
    <>
      <PageHeader title={t('app.title')} subtitle={business?.name}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, width: { xs: '100%', sm: 'auto' } }}>
          {!isSetupOpen && (
            <Tabs value={tab} onChange={(e, value) => setTab(value)} variant="scrollable" sx={tabsStyle}>
              {TAB_NAMES.map((name) => <Tab key={name} value={name} label={t(`tabs.${name}`)} />)}
            </Tabs>
          )}
          <AccountMenu email={business?.email} onLogout={onLogout} />
        </Box>
      </PageHeader>

      {isSetupOpen ? (
        <SetupWizard
          business={business} openingHours={openingHours} services={services} employees={employees}
          onChange={refresh} onClose={() => setIsSetupOpen(false)}
        />
      ) : (
        <Container maxWidth="lg" sx={{ my: 3 }}>
          <SetupReminder
            openingHours={openingHours} services={services} employees={employees} onOpen={() => setIsSetupOpen(true)}
          />
          {business && <BookingLinkBar slug={business.slug} />}
          {/* All tabs stay mounted (only hidden), so a half-filled form survives switching tabs */}
          <Box hidden={tab !== 'calendar'}>
            <CalendarTab
              isShown={tab === 'calendar'} services={services} employees={employees} openingHours={openingHours}
              version={version} onChange={refresh}
            />
          </Box>
          <Box hidden={tab !== 'appointments'}>
            <AppointmentsTab
              slug={business?.slug} customers={customers} services={services} employees={employees}
              version={version} onChange={refresh}
            />
          </Box>
          <Box hidden={tab !== 'customers'}>
            <CustomersTab version={version} onChange={refresh} />
          </Box>
          <Box hidden={tab !== 'services'}>
            <ServicesTab services={services} onChange={refresh} />
          </Box>
          <Box hidden={tab !== 'employees'}>
            <EmployeesTab employees={employees} services={services} openingHours={openingHours} onChange={refresh} />
          </Box>
          <Box hidden={tab !== 'hours'}>
            {openingHours && <OpeningHoursTab openingHours={openingHours} onSaved={refresh} />}
          </Box>
          <Box hidden={tab !== 'reports'}>
            <ReportsTab isShown={tab === 'reports'} version={version} />
          </Box>
        </Container>
      )}
    </>
  );
}

export default Dashboard;
