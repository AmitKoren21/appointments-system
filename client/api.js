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

// An Error with the Hebrew text of the server's error code. The code is kept in err.code.
function createError(res, code) {
  // Sent in seconds with TOO_MANY_ATTEMPTS; the other messages don't use it
  const minutes = Math.ceil(Number(res.headers.get('Retry-After')) / 60);
  const err = new Error(code ? t(`errors.${code}`, { minutes }) : t('common.error'));
  err.code = code;
  return err;
}

// fetch() fails only when no answer came back: no internet, or the server is down. The browser's own text for
// that is in English ("Failed to fetch"), so it is replaced with ours.
async function fetchFromServer(url, options) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(t('common.serverUnavailable'));
  }
}

// Send a request to the server and return the response. On error, throw it with Hebrew text.
// Adds the login token to every request.
async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;

  const res = await fetchFromServer(url, { ...options, headers });
  if (res.status === 204) return null;
  // Not JSON (e.g. the dev proxy answers 502 when Express is down): fall back to a general error
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && getToken()) {
    clearToken();
    onUnauthorized();
  }
  if (!res.ok) throw createError(res, data.error);
  return data;
}

export { api, getToken, saveToken, clearToken, setUnauthorizedHandler };
