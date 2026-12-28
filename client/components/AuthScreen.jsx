// Login and sign up cards for a business (customers never log in)
import { useState } from 'react';
import { Alert, Button, Card, CardContent, Container, Link, Stack, TextField, Typography } from '@mui/material';
import { api, saveToken } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import { MIN_PASSWORD_LENGTH } from '../password.js';
import useSending from '../useSending.js';
import PageHeader from './PageHeader.jsx';

const EMPTY_FORM = { name: '', email: '', password: '', slug: '' };
const SLUG_PATTERN = '[a-z0-9\\-]{3,30}';

// onLogin(isSignup): called after the token is saved
function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' or 'signup'
  const [form, setForm] = useState(EMPTY_FORM);
  const [hasLoginFailed, setHasLoginFailed] = useState(false); // shows the "sign up instead?" hint
  const [isSending, send] = useSending();
  const { hideMessage } = useFeedback();
  const isSignup = mode === 'signup';

  // Switch between login and sign up: hide the old error and the hint. The form keeps its values,
  // so an email typed on the login card is already filled in on sign up.
  const switchMode = () => {
    hideMessage();
    setHasLoginFailed(false);
    setMode(isSignup ? 'login' : 'signup');
  };

  // One handler for every field: the input's name is the key in the form object
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Typing the booking link name: keep it lowercase, no spaces
  const updateSlug = (e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') });

  // Both requests answer { token, business }: save the token and open the business screen
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      const url = isSignup ? '/api/auth/signup' : '/api/auth/login';
      const body = isSignup ? form : { email: form.email, password: form.password };
      try {
        const result = await api(url, { method: 'POST', body: JSON.stringify(body) });
        saveToken(result.token);
        onLogin(isSignup);
      } catch (err) {
        // The server gives the same error for "no such email" and "wrong password" (it doesn't
        // reveal which emails exist), so after both we only suggest signing up
        setHasLoginFailed(err.code === 'INVALID_CREDENTIALS');
        throw err; // useSending shows the error message
      }
    });
  };

  const ltr = { htmlInput: { dir: 'ltr' } };

  return (
    <>
      <PageHeader title={t('app.title')} isHero />
      <Container maxWidth="xs" sx={{ mt: -6, mb: 4 }}>
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h2" sx={{ mb: 2 }}>
              {isSignup ? t('auth.signupTitle') : t('auth.loginTitle')}
            </Typography>
            <Stack component="form" spacing={2} onSubmit={submit}>
              {isSignup && (
                <TextField label={t('auth.businessName')} name="name" value={form.name} onChange={update} required />
              )}
              <TextField label={t('auth.email')} name="email" type="email" value={form.email} onChange={update} required slotProps={ltr} />
              <TextField
                label={t('auth.password')} name="password" type="password" value={form.password} onChange={update} required
                helperText={isSignup && t('auth.passwordHint')}
                slotProps={{ htmlInput: { dir: 'ltr', minLength: isSignup ? MIN_PASSWORD_LENGTH : undefined } }}
              />
              {isSignup && (
                <TextField
                  label={t('auth.slug')} name="slug" value={form.slug} onChange={updateSlug} required
                  helperText={t('auth.slugHint')}
                  slotProps={{ htmlInput: { dir: 'ltr', pattern: SLUG_PATTERN } }}
                />
              )}
              <Button type="submit" variant="contained" size="large" disabled={isSending}>
                {isSignup ? t('auth.signup') : t('auth.login')}
              </Button>
            </Stack>
            {hasLoginFailed && (
              <Alert
                severity="info" sx={{ mt: 2 }}
                action={<Button color="inherit" size="small" onClick={switchMode}>{t('auth.toSignup')}</Button>}
              >
                {t('auth.notRegisteredHint')}
              </Alert>
            )}
            <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary', textAlign: 'center' }}>
              {isSignup ? t('auth.hasAccount') : t('auth.noAccount')}{' '}
              <Link component="button" type="button" onClick={switchMode}>
                {isSignup ? t('auth.toLogin') : t('auth.toSignup')}
              </Link>
            </Typography>
          </CardContent>
        </Card>
      </Container>
    </>
  );
}

export default AuthScreen;
