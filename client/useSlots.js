// Hook for the booking page: loads the free times for a service on a date
import { useEffect, useState } from 'react';
import { api } from './api.js';

// Returns { employees, error, reload }.
// employees: [{ id, full_name, slots: ['09:00', ...] }], or null until the answer arrives.
// reload() asks the server again, after a booking was refused because the time was just taken.
// The answer is saved together with the search it belongs to, so after the service or the date
// changes, the times of the previous search are never shown.
function useSlots(slug, serviceId, date) {
  const [answer, setAnswer] = useState({ query: '', employees: null, error: '' });
  const [reloadCount, setReloadCount] = useState(0);
  const query = serviceId && date ? new URLSearchParams({ service_id: serviceId, date }).toString() : '';

  useEffect(() => {
    if (!query) return undefined;
    // Two quick changes can be answered in the wrong order, so an old request is ignored
    let isCurrent = true;
    const save = (employees, error) => {
      if (isCurrent) setAnswer({ query, employees, error });
    };
    api(`/api/public/${encodeURIComponent(slug)}/slots?${query}`)
      .then((employees) => save(employees, ''))
      .catch((err) => save(null, err.message));
    return () => { isCurrent = false; };
  }, [slug, query, reloadCount]);

  const isAnswered = answer.query === query;
  return {
    employees: isAnswered ? answer.employees : null,
    error: isAnswered ? answer.error : '',
    reload: () => setReloadCount((count) => count + 1),
  };
}

export default useSlots;
