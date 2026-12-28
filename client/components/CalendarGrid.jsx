// The time grid of the calendar: a wrapper of react-big-calendar with our data, Hebrew texts and colors.
// That component works with Date objects, so our 'YYYY-MM-DD' and 'HH:MM' texts are converted here only.
import dayjs from 'dayjs';
import { Calendar, dayjsLocalizer } from 'react-big-calendar';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { Box } from '@mui/material';
import { formatTime, hasPassed } from '../dates.js';
import { t } from '../i18n.js';

const localizer = dayjsLocalizer(dayjs);
const STEP_MINUTES = 15; // one row of the grid
const STEPS_PER_HOUR = 4;
const DEFAULT_HOURS = [8, 20]; // shown when the opening hours aren't set
const COLUMN_MIN_WIDTH = 110; // on a phone the columns don't get narrower than this, and the grid scrolls sideways

// ('2027-01-05', '10:30') -> Date
function toDate(day, time) {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes);
}

// The same for an end time. Midnight becomes 23:59 of the day before, because otherwise
// react-big-calendar draws an empty strip on the next day too.
function toEndDate(day, time) {
  const end = toDate(day, time);
  if (end.getHours() === 0 && end.getMinutes() === 0) end.setMinutes(-1);
  return end;
}

const toAppointmentEvent = (a) => ({
  ...a,
  start: toDate(a.start_time.slice(0, 10), formatTime(a.start_time)),
  end: toEndDate(a.end_time.slice(0, 10), formatTime(a.end_time)),
});
const toBlockedEvent = (b) => ({ ...b, start: toDate(b.date, b.start_time), end: toEndDate(b.date, b.end_time) });

// '09:30' -> 9.5
const toHours = (time) => Number(time.slice(0, 2)) + Number(time.slice(3, 5)) / 60;

// The first and last hour to show, from 0 to 24: the widest opening hours of the week, and more if an
// appointment is outside them (booked before the hours changed). One that passes midnight shows the whole day.
function getVisibleHours(openingHours, appointments) {
  const ranges = openingHours.map((d) => [toHours(d.open_time), toHours(d.close_time)]);
  if (ranges.length === 0) ranges.push(DEFAULT_HOURS);
  for (const a of appointments) {
    const isOneDay = a.start_time.slice(0, 10) === a.end_time.slice(0, 10);
    ranges.push(isOneDay ? [toHours(formatTime(a.start_time)), toHours(formatTime(a.end_time))] : [0, 24]);
  }
  return {
    first: Math.floor(Math.min(...ranges.map(([start]) => start))),
    last: Math.ceil(Math.max(...ranges.map(([, end]) => end))),
  };
}

// The text inside an appointment, or inside a blocked time
function EventText({ event }) {
  if (event.reason) return t(`calendar.reasons.${event.reason}`);
  return (
    <>
      <b>{event.full_name}</b>{' '}
      <Box component="span" dir="ltr" sx={{ whiteSpace: 'nowrap' }}>{formatTime(event.start_time)}–{formatTime(event.end_time)}</Box>{' '}
      {event.service_name}
    </>
  );
}

// "ראשון 3/1", above each day of the week view
const formatDayHeader = (date) => `${t(`hours.days.${date.getDay()}`)} ${date.getDate()}/${date.getMonth() + 1}`;

const FORMATS = {
  timeGutterFormat: 'HH:mm',
  dayFormat: formatDayHeader,
  eventTimeRangeFormat: () => '', // EventText shows the hours
};

// The class names used in gridStyle below
function getEventProps(event) {
  if (event.reason) return { className: `blocked-${event.reason}` };
  if (hasPassed(event.end_time)) return { className: 'appointment-ended' };
  return { className: event.conflict ? 'appointment-conflict' : '' };
}

// Our colors over the default ones of react-big-calendar
const gridStyle = {
  '& .rbc-calendar': { height: 'auto' },
  '& .rbc-time-view': { borderColor: 'divider', borderRadius: 1, overflow: 'hidden' },
  '& .rbc-allday-cell, & .rbc-event-label': { display: 'none' }, // nothing here lasts whole days
  '& .rbc-header': { py: 1, fontWeight: 600, color: 'secondary.main', bgcolor: 'brand.surfaceMuted' },
  '& .rbc-button-link': { font: 'inherit' }, // the dates above the week are buttons
  '& .rbc-today': { bgcolor: 'transparent' },
  '& .rbc-header.rbc-today': { bgcolor: 'secondary.light' },
  '& .rbc-timeslot-group': { minHeight: 72 }, // one hour, so 15 minutes have room for one line of text
  '& .rbc-label': { color: 'text.secondary', fontSize: '0.8rem' },
  '& .rbc-day-slot .rbc-event': {
    bgcolor: 'secondary.light',
    color: 'secondary.main',
    border: 1,
    borderColor: 'primary.main',
    borderInlineStartWidth: 4,
    borderRadius: 0.5,
    p: '0 4px',
    fontSize: '0.8rem',
    lineHeight: 1.3,
  },
  '& .rbc-day-slot .appointment-ended': { bgcolor: 'background.default', borderColor: 'text.secondary', color: 'text.secondary' },
  '& .rbc-day-slot .appointment-conflict': { bgcolor: 'warning.light', borderColor: 'warning.main', color: 'text.primary' },
  '& .rbc-current-time-indicator': { height: 2, bgcolor: 'error.main' },
  '& .rbc-day-slot .rbc-background-event': {
    // Always the full width of the column, also when a one-time break overlaps a weekly one
    width: '100% !important',
    insetInlineStart: '0 !important',
    opacity: 1,
    bgcolor: 'action.hover',
    color: 'text.secondary',
    border: 0,
    borderRadius: 0,
    p: '0 4px',
    fontSize: '0.75rem',
    cursor: 'default',
  },
  '& .rbc-day-slot .blocked-break': { bgcolor: 'action.selected' },
};

// view: 'day' (a column for each employee) or 'week' (one employee, a column for each day). day: the shown date.
// employees: the columns of the day view. appointments (each with its conflict, see CalendarTab), blockedTimes: only of the
// shown employees.
// openingHours: see Dashboard. onSelect(appointment): an appointment was clicked.
// onOpenDay(day): a date was clicked above the week.
function CalendarGrid({ view, day, employees, appointments, blockedTimes, openingHours, onSelect, onOpenDay }) {
  const hours = getVisibleHours(openingHours, appointments);
  const columnCount = view === 'day' ? employees.length : 7;
  const select = (event) => { if (!event.reason) onSelect(event); }; // a blocked time has no details

  return (
    <Box sx={{ overflowX: 'auto', mt: 2 }}>
      <Box sx={[gridStyle, { minWidth: columnCount * COLUMN_MIN_WIDTH }]}>
        <Calendar
          rtl
          localizer={localizer}
          culture="he"
          toolbar={false} // CalendarTab has our own
          views={['day', 'week']}
          view={view}
          onView={() => {}} // the view is changed by onOpenDay
          date={toDate(day, '00:00')}
          onNavigate={(date) => onOpenDay(dayjs(date).format('YYYY-MM-DD'))}
          min={toDate(day, `${hours.first}:00`)}
          max={toEndDate(day, `${hours.last}:00`)}
          step={STEP_MINUTES}
          timeslots={STEPS_PER_HOUR}
          formats={FORMATS}
          resources={view === 'day' ? employees : undefined}
          resourceTitleAccessor="full_name"
          resourceAccessor="employee_id"
          events={appointments.map(toAppointmentEvent)}
          backgroundEvents={blockedTimes.map(toBlockedEvent)}
          titleAccessor="full_name"
          tooltipAccessor={null}
          showMultiDayTimes // an appointment that passes midnight stays in the grid
          components={{ event: EventText }}
          eventPropGetter={getEventProps}
          onSelectEvent={select}
          onKeyPressEvent={(event, e) => { if (e.key === 'Enter') select(event); }}
        />
      </Box>
    </Box>
  );
}

export default CalendarGrid;
