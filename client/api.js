// Talking to the server: one fetch helper for both pages, plus the login token
import { t } from './i18n.js';

// The login token is kept in the browser between visits
const TOKEN_KEY = 'token';

const getToken = () => localStorage.getItem(TOKEN_KEY);
const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Called when the server says the token is missing or expired (BusinessApp sets it to "log out")
let onUnauthorized = () => {};
function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// Send a request to the server and return the response. On error, throw it with Hebrew text.
// Adds the login token to every request.
async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;

  const res = await fetch(url, { ...options, headers });
  if (res.status === 204) return null;
  // Not JSON (e.g. the dev proxy answers 502 when Express is down): fall back to a general error
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && getToken()) {
    clearToken();
    onUnauthorized();
  }
  if (!res.ok) throw new Error(data.error ? t(`errors.${data.error}`) : t('common.error'));
  return data;
}

export { api, getToken, saveToken, clearToken, setUnauthorizedHandler };
