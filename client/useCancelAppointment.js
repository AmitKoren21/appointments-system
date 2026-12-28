// Hook: cancels an appointment after confirmation (the day table and the calendar)
import { api } from './api.js';
import { useFeedback } from './feedback.jsx';
import { t } from './i18n.js';

// onCancelled: called after the appointment was cancelled (its time becomes free again).
// Returns cancel(id).
function useCancelAppointment(onCancelled) {
  const { showMessage, confirm } = useFeedback();

  return async (id) => {
    if (!(await confirm(t('appointments.confirmCancel'), t('appointments.confirmCancelButton')))) return;
    try {
      await api(`/api/appointments/${id}/cancel`, { method: 'PATCH' });
      showMessage(t('appointments.cancelled'));
      onCancelled();
    } catch (err) { showMessage(err.message, 'error'); }
  };
}

export default useCancelAppointment;
