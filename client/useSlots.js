// Hook for the booking forms and the change dialog: loads the times at which a service can be booked with an employee on a date
import { useEffect, useState } from 'react';
import { api } from './api.js';
import { t } from './i18n.js';

// Returns { slots, hint, reload } for TimeSlotPicker.
// slug: the booking link name, for a new booking. appointmentId: instead of slug, when an appointment is changed,
// so the server doesn't count its own time as taken.
// slots: ['09:00', ...] of the chosen employee, or null while loading.
// hint: text to show instead of the times (what to choose first, or an error), or ''.
// reload() asks the server again, after a booking was refused because the time was just taken.
// version: a number that goes up when the appointments change on this screen, so the times load again.
// The answer is saved together with the search it belongs to, so after the service, the date or the
// version changes, the times of the previous search are never shown.
function useSlots({ slug, appointmentId, serviceId, employeeId, date, version = 0 }) {
  const [answer, setAnswer] = useState({ search: '', employees: null, error: '' });
  const [reloadCount, setReloadCount] = useState(0);
  const path = appointmentId ? `/api/appointments/${appointmentId}/slots` : slug && `/api/public/${encodeURIComponent(slug)}/slots`;
  const query = path && serviceId && date ? new URLSearchParams({ service_id: serviceId, date }).toString() : '';
  const search = `${query} ${version}`;

  useEffect(() => {
    if (!query) return undefined;
    // Two quick changes can be answered in the wrong order, so an old request is ignored
    let isCurrent = true;
    const save = (employees, error) => {
      if (isCurrent) setAnswer({ search, employees, error });
    };
    api(`${path}?${query}`)
      .then((employees) => save(employees, ''))
      .catch((err) => save(null, err.message));
    return () => { isCurrent = false; };
  }, [path, query, search, reloadCount]);

  // The server answers for all the employees, so changing the employee needs no new request
  const { employees, error } = answer.search === search ? answer : { employees: null, error: '' };
  return {
    slots: employees && (employees.find((e) => e.id === employeeId)?.slots ?? []),
    hint: employeeId && date ? error : t('booking.chooseFirst'),
    reload: () => setReloadCount((count) => count + 1),
  };
}

export default useSlots;
