// Feedback for the user: a Snackbar message at the top and a confirm Dialog,
// shared by every component through useFeedback()
import { createContext, useContext, useState } from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Snackbar,
} from '@mui/material';
import { t } from './i18n.js';

const SUCCESS_HIDE_MS = 4000; // success messages disappear after 4 seconds; errors stay

const FeedbackContext = createContext(null);

// Holds the current message and the open confirm dialog, and draws them
function FeedbackProvider({ children }) {
  const [message, setMessage] = useState(null);  // { text, type, id } or null
  const [question, setQuestion] = useState(null); // { text, confirmLabel, resolve } or null

  // Shows a success or error message. A new message replaces the old one.
  const showMessage = (text, type = 'success') => setMessage({ text, type, id: Date.now() });
  const hideMessage = () => setMessage(null);

  // Opens the dialog and waits for the answer: resolves true (confirmed) or false (back).
  // Used like the browser's confirm(): if (!(await confirm(text, label))) return;
  const confirm = (text, confirmLabel) => new Promise((resolve) => {
    setQuestion({ text, confirmLabel, resolve });
  });
  const answer = (isConfirmed) => {
    question.resolve(isConfirmed);
    setQuestion(null);
  };

  return (
    <FeedbackContext.Provider value={{ showMessage, hideMessage, confirm }}>
      {children}

      <Snackbar
        key={message?.id}
        open={Boolean(message)}
        autoHideDuration={message?.type === 'success' ? SUCCESS_HIDE_MS : null}
        onClose={(event, reason) => { if (reason !== 'clickaway') hideMessage(); }}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }} // at the bottom it covers the buttons of a dialog
      >
        <Alert severity={message?.type} variant="filled" onClose={hideMessage} closeText={t('common.close')} sx={{ width: '100%' }}>
          {message?.text}
        </Alert>
      </Snackbar>

      <Dialog open={Boolean(question)} onClose={() => answer(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('common.confirmTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText>{question?.text}</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => answer(false)} color="inherit">{t('common.back')}</Button>
          <Button onClick={() => answer(true)} variant="contained" color="error" autoFocus>
            {question?.confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>
    </FeedbackContext.Provider>
  );
}

// Used inside a component: const { showMessage, confirm } = useFeedback();
function useFeedback() {
  return useContext(FeedbackContext);
}

export { FeedbackProvider, useFeedback };
