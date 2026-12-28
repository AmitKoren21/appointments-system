// Dialog that changes the password of the logged-in business: the current password, and the new one twice
import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import { MIN_PASSWORD_LENGTH } from '../password.js';
import useSending from '../useSending.js';

const EMPTY_FORM = { current_password: '', new_password: '', repeated_password: '' };

// email: of the logged-in business. The dialog is mounted only while it is open, so the passwords are
// forgotten when it closes.
function ChangePasswordDialog({ email, onClose }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // The new password is typed twice, because a typing mistake would lock the owner out:
  // there is no "forgot my password". Only the browser needs to compare the two.
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      const { current_password, new_password, repeated_password } = form;
      if (new_password !== repeated_password) throw new Error(t('account.passwordsDiffer'));
      await api('/api/auth/password', { method: 'PATCH', body: JSON.stringify({ current_password, new_password }) });
      showMessage(t('account.passwordChanged'));
      onClose();
    });
  };

  const newPasswordInput = { htmlInput: { dir: 'ltr', minLength: MIN_PASSWORD_LENGTH } };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{t('account.changePassword')}</DialogTitle>
      <DialogContent>
        <Stack component="form" id="change-password" onSubmit={submit} spacing={2} sx={{ pt: 1 }}>
          {/* Hidden: tells the browser's password manager which account to update */}
          <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />
          <TextField
            label={t('account.currentPassword')} name="current_password" type="password" value={form.current_password}
            onChange={update} required autoFocus autoComplete="current-password" slotProps={{ htmlInput: { dir: 'ltr' } }}
          />
          <TextField
            label={t('account.newPassword')} name="new_password" type="password" value={form.new_password}
            onChange={update} required autoComplete="new-password" helperText={t('auth.passwordHint')} slotProps={newPasswordInput}
          />
          <TextField
            label={t('account.repeatPassword')} name="repeated_password" type="password" value={form.repeated_password}
            onChange={update} required autoComplete="new-password" slotProps={newPasswordInput}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">{t('common.back')}</Button>
        {/* form: the button is outside the <form>, so it is connected by the id */}
        <Button type="submit" form="change-password" variant="contained" disabled={isSending}>{t('account.submit')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default ChangePasswordDialog;
