// Hook for forms and buttons that send a request: tracks "sending" and shows errors
import { useState } from 'react';
import { useFeedback } from './feedback.jsx';

// Returns [isSending, send]. send(action) runs the async action; while it runs isSending is true,
// so the button can be disabled and a double click can't send twice. An error becomes a red message,
// and the previous message is hidden when a new attempt starts.
function useSending() {
  const [isSending, setIsSending] = useState(false);
  const { showMessage, hideMessage } = useFeedback();

  const send = async (action) => {
    hideMessage(); // an old error stays only until the next action
    setIsSending(true);
    try {
      await action();
    } catch (err) {
      showMessage(err.message, 'error');
    } finally {
      setIsSending(false);
    }
  };
  return [isSending, send];
}

export default useSending;
