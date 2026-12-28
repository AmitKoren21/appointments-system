// Setup steps for a new business: opening hours, services, employees, booking link. Every step can be skipped.
import { useState } from 'react';
import {
  Alert, Button, Card, CardContent, Container, Stack, Step, StepLabel, Stepper, Typography,
} from '@mui/material';
import { t } from '../i18n.js';
import BookingLinkBar from './BookingLinkBar.jsx';
import EmployeesTab from './EmployeesTab.jsx';
import OpeningHoursTab from './OpeningHoursTab.jsx';
import ServicesTab from './ServicesTab.jsx';

const STEPS = ['stepHours', 'stepServices', 'stepEmployees', 'stepLink']; // keys in he.js
const HOURS_STEP = 0;
const SERVICES_STEP = 1;
const EMPLOYEES_STEP = 2;
const LINK_STEP = 3;

// Last step: the booking link, with a note if there is still nothing to book
function LinkStep({ slug, hasServices, hasEmployees }) {
  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 1 }}>{t('setup.linkTitle')}</Typography>
        <Typography sx={{ mb: 2 }}>{t('setup.linkText')}</Typography>
        <BookingLinkBar slug={slug} />
        {!hasServices && <Alert severity="info">{t('setup.noServices')}</Alert>}
        {hasServices && !hasEmployees && <Alert severity="info">{t('setup.noEmployees')}</Alert>}
      </CardContent>
    </Card>
  );
}

// The steps save through the same components as the tabs, so nothing here is a second copy.
// business, openingHours, services, employees: null until loaded by Dashboard.
// onChange: reload the lists after saving. onClose: go to the management screen.
function SetupWizard({ business, openingHours, services, employees, onChange, onClose }) {
  // What is really saved, so a skipped step doesn't get a check mark. The link step is never "done".
  const doneSteps = [openingHours?.length > 0, services?.length > 0, employees?.length > 0, false];
  // Start at the first missing step: opened from the reminder, the saved steps are passed over
  const [step, setStep] = useState(() => doneSteps.indexOf(false));
  if (!business || !openingHours || !services || !employees) return null; // still loading

  const goNext = () => setStep(step + 1);
  const isStepDone = doneSteps[step];

  return (
    <Container maxWidth="md" sx={{ my: 3 }}>
      <Typography variant="h1" sx={{ color: 'secondary.main' }}>{t('setup.title')}</Typography>
      <Typography sx={{ mt: 0.5, mb: 3, color: 'text.secondary' }}>{t('setup.subtitle')}</Typography>
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
        {STEPS.map((key, i) => <Step key={key} completed={doneSteps[i]}><StepLabel>{t(`setup.${key}`)}</StepLabel></Step>)}
      </Stepper>

      {step === HOURS_STEP && (
        <OpeningHoursTab
          openingHours={openingHours} submitLabel={t('setup.saveAndContinue')}
          onSaved={() => { onChange(); goNext(); }}
        />
      )}
      {step === SERVICES_STEP && <ServicesTab services={services} onChange={onChange} />}
      {step === EMPLOYEES_STEP && <EmployeesTab employees={employees} services={services} openingHours={openingHours} onChange={onChange} />}
      {step === LINK_STEP && (
        <LinkStep slug={business.slug} hasServices={services.length > 0} hasEmployees={employees.length > 0} />
      )}

      <Stack direction="row" sx={{ mt: 3, justifyContent: 'space-between' }}>
        <Button onClick={() => setStep(step - 1)} color="inherit" disabled={step === HOURS_STEP}>{t('common.back')}</Button>
        {step === LINK_STEP
          ? <Button variant="contained" onClick={onClose}>{t('setup.finish')}</Button>
          : (
            <Button variant={isStepDone ? 'contained' : 'text'} onClick={goNext}>
              {isStepDone ? t('setup.continue') : t('setup.skip')}
            </Button>
          )}
      </Stack>
    </Container>
  );
}

export default SetupWizard;
