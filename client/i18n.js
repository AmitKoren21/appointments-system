// Minimal i18n: looks up display text by key in the active language file.
import { he } from './locales/he.js';

const translations = { he };
const currentLanguage = 'he';

// t('appointments.created') -> 'התור נקבע בהצלחה'
// t('common.minutes', { n: 30 }) -> "30 דק'"
function t(key, params = {}) {
  const text = key
    .split('.')
    .reduce((obj, part) => (obj ? obj[part] : undefined), translations[currentLanguage]);

  if (typeof text !== 'string') return key; // missing key: show the key itself

  return text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? params[name] : match));
}

// Fills every element marked with data-i18n (text) or data-i18n-placeholder (placeholder)
function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
}

export { t, applyTranslations };
