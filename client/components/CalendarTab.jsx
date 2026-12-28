// Calendar tab: a day with a column for each employee, or a week of one employee, with their breaks and days off
import { useEffect, useState } from 'react';
import {
  Button, Card, CardContent, LinearProgress, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { addDays, formatDate, getWeekday, today } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useCancelAppointment from '../useCancelAppointment.js';
import AppointmentDetailsDialog from './AppointmentDetailsDialog.jsx';
import CalendarGrid from './CalendarGrid.jsx';
import ChangeAppointmentDialog from './ChangeAppointmentDialog.jsx';
import PickerField from './PickerField.jsx';

const ALL_EMPLOYEES = 'all';
const DAYS_PER_VIEW = { day: 1, week: 7 };

// The dates to load: the day itself, or its week from Sunday to Saturday
function getRange(view, day) {
  if (view === 'day') return { from: day, to: day };
  const from = addDays(day, -getWeekday(day));
  return { from, to: addDays(from, DAYS_PER_VIEW.week - 1) };
}

// "יום שלישי, 05/01/2027" or "03/01/2027 עד 09/01/2027"
function getTitle(view, { from, to }) {
  if (view === 'week') return t('calendar.weekTitle', { from: formatDate(from), to: formatDate(to) });
  return t('calendar.dayTitle', { weekday: t(`hours.days.${getWeekday(from)}`), date: formatDate(from) });
}

// Why the employee can't work at the time of this appointment ('break', 'day_off'...), or undefined if all is well.
// It happens when a break or a day off was added after the booking. The same overlap rule as on the server;
// all the times are "YYYY-MM-DD HH:MM", so they compare as text.
function findConflict(appointment, blockedTimes) {
  const start = appointment.start_time.slice(0, 16);
  const end = appointment.end_time.slice(0, 16);
  return blockedTimes.find((b) => b.employee_id === appointment.employee_id
    && start < `${b.date} ${b.end_time}` && end > `${b.date} ${b.start_time}`)?.reason;
}

// Loads the calendar of the dates. Returns null while loading, and then { data: { appointments, blocked_times } },
// or { data: null } if it failed.
// isShown: loads only while the tab is open, and again each time it opens, because customers book on their own.
function useCalendar({ from, to }, version, isShown) {
  const { showMessage } = useFeedback();
  const [loaded, setLoaded] = useState(null); // the answer, with the dates it belongs to

  useEffect(() => {
    if (!isShown) return undefined;
    let isCurrent = true; // false when the dates changed, so a slow old answer can't replace a newer one
    api(`/api/calendar?from=${from}&to=${to}`)
      .then((data) => { if (isCurrent) setLoaded({ from, to, data }); })
      .catch((err) => {
        if (!isCurrent) return;
        setLoaded({ from, to, data: null });
        showMessage(err.message, 'error');
      });
    return () => { isCurrent = false; };
  }, [from, to, version, isShown]);

  return loaded?.from === from && loaded.to === to ? loaded : null;
}

// isShown: this tab is the open one. The rest: lists loaded by Dashboard, null until loaded.
function CalendarTab({ isShown, services, employees, openingHours, version, onChange }) {
  const [view, setView] = useState('day');
  const [day, setDay] = useState(today());
  const [chosenEmployee, setChosenEmployee] = useState(ALL_EMPLOYEES); // or the id of one employee
  const [selected, setSelected] = useState(null); // the appointment that was clicked
  const [isChanging, setIsChanging] = useState(false); // false = its details, true = the change dialog
  const range = getRange(view, day);
  const loaded = useCalendar(range, version, isShown);
  const calendar = loaded?.data;

  const close = () => { setSelected(null); setIsChanging(false); };
  const cancel = useCancelAppointment(() => { close(); onChange(); });
  // After a change, show the day the appointment moved to
  const saved = (date) => { close(); setDay(date); onChange(); };

  // An inactive employee is shown only when they still have appointments in these dates
  const appointments = calendar?.appointments ?? [];
  const shownEmployees = (employees ?? []).filter((e) => e.active || appointments.some((a) => a.employee_id === e.id));
  // The week view has room for one employee, so "all" means the first one there. So does an employee who
  // isn't in the list any more.
  const isListed = shownEmployees.some((e) => e.id === chosenEmployee);
  const defaultEmployee = view === 'day' ? ALL_EMPLOYEES : shownEmployees[0]?.id ?? '';
  const employeeId = isListed ? chosenEmployee : defaultEmployee;
  const columns = shownEmployees.filter((e) => employeeId === ALL_EMPLOYEES || e.id === employeeId);
  const isInColumns = (item) => columns.some((e) => e.id === item.employee_id);
  const blockedTimes = (calendar?.blocked_times ?? []).filter(isInColumns);
  const shownAppointments = appointments.filter(isInColumns).map((a) => ({ ...a, conflict: findConflict(a, blockedTimes) }));

  const move = (direction) => setDay(addDays(day, direction * DAYS_PER_VIEW[view]));

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
          <Typography variant="h2">{getTitle(view, range)}</Typography>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" onClick={() => move(-1)}>{t('calendar.previous')}</Button>
            <Button variant="outlined" onClick={() => setDay(today())}>{t('calendar.today')}</Button>
            <Button variant="outlined" onClick={() => move(1)}>{t('calendar.next')}</Button>
          </Stack>
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <ToggleButtonGroup
            exclusive value={view} aria-label={t('calendar.view')}
            onChange={(e, value) => { if (value) setView(value); }} // null = a click on the chosen one
          >
            <ToggleButton value="day" sx={{ px: 3, flexGrow: 1 }}>{t('calendar.day')}</ToggleButton>
            <ToggleButton value="week" sx={{ px: 3, flexGrow: 1 }}>{t('calendar.week')}</ToggleButton>
          </ToggleButtonGroup>
          <TextField
            select label={t('appointments.employee')} value={employeeId} sx={{ minWidth: 160 }}
            onChange={(e) => setChosenEmployee(e.target.value)}
          >
            {view === 'day' && <MenuItem value={ALL_EMPLOYEES}>{t('appointments.allEmployees')}</MenuItem>}
            {shownEmployees.map((e) => <MenuItem key={e.id} value={e.id}>{e.full_name}</MenuItem>)}
          </TextField>
          <PickerField label={t('appointments.date')} value={day} onChange={setDay} />
        </Stack>

        {employees?.length === 0 && <Typography sx={{ mt: 3, color: 'text.secondary' }}>{t('calendar.noEmployees')}</Typography>}
        {!loaded && <LinearProgress sx={{ mt: 2 }} />}
        {/* The grid measures itself when it is drawn, so it can't be drawn inside a hidden tab */}
        {isShown && calendar && openingHours && columns.length > 0 && (
          <CalendarGrid
            view={view} day={day} employees={columns} openingHours={openingHours}
            appointments={shownAppointments} blockedTimes={blockedTimes}
            onSelect={setSelected} onOpenDay={(date) => { setDay(date); setView('day'); }}
          />
        )}
      </CardContent>

      {selected && !isChanging && (
        <AppointmentDetailsDialog
          appointment={selected} onChange={() => setIsChanging(true)} onCancel={() => cancel(selected.id)} onClose={close}
        />
      )}
      {selected && isChanging && services && (
        <ChangeAppointmentDialog
          appointment={selected} services={services} employees={employees} version={version}
          onSaved={saved} onClose={close}
        />
      )}
    </Card>
  );
}

export default CalendarTab;
