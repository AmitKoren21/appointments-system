// The name of a service in the business screen, with a note when it is hidden
import { t } from './i18n.js';

// "Color" for an active service, "Color (not active)" for a hidden one
function getServiceLabel({ name, active }) {
  return active ? name : t('services.inactiveName', { name });
}

export { getServiceLabel };
