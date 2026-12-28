// The hours in which a customer can book on a given date, shown as text on the booking page
import { getWeekday } from './dates.js';
import { t } from './i18n.js';

const FULL_DAY = { open_time: '00:00', close_time: '24:00' };

// The hours of one date in a week of open days, or undefined if that day is closed.
// No days at all = the hours weren't set, so the whole day is open.
function getDayHours(days, date) {
  if (days.length === 0) return FULL_DAY;
  return days.find((d) => d.weekday === getWeekday(date));
}

// Text for the chosen date and employee (employee: undefined = not chosen yet).
// An appointment must fit both the opening hours and the working hours, so the text shows the hours
// that are in both: from the later start to the earlier end. "HH:MM" texts compare correctly.
function getHoursText(openingHours, employee, date) {
  if (!date) return '';
  const business = getDayHours(openingHours, date);
  if (!business) return t('booking.closedDay');
  if (!employee) return openingHours.length === 0 ? '' : t('booking.openHours', { open: business.open_time, close: business.close_time });

  const name = employee.full_name;
  const own = employee.days_off.includes(date) ? undefined : getDayHours(employee.working_hours, date);
  if (!own) return t('booking.employeeNotWorking', { employee: name });
  if (openingHours.length === 0 && employee.working_hours.length === 0) return '';

  const open = own.open_time > business.open_time ? own.open_time : business.open_time;
  const close = own.close_time < business.close_time ? own.close_time : business.close_time;
  return open < close
    ? t('booking.employeeHours', { employee: name, open, close })
    : t('booking.employeeNotWorking', { employee: name });
}

export { getHoursText };
