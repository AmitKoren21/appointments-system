// Bar with the link customers use to book, and a copy button
import { Button, Link, Paper } from '@mui/material';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';

// slug: the business's name in the link, /book/<slug>
function BookingLinkBar({ slug }) {
  const { showMessage } = useFeedback();
  const url = `${location.origin}/book/${slug}`;

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    showMessage(t('auth.copied'));
  };

  return (
    <Paper
      variant="outlined"
      sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, p: 1.5, px: 2, mb: 3,
        bgcolor: 'secondary.light', borderStyle: 'dashed', borderRadius: 4, fontSize: '0.875rem' }}
    >
      <span>{t('auth.bookingLink')}</span>
      <Link href={url} target="_blank" dir="ltr" sx={{ fontWeight: 600, wordBreak: 'break-all' }}>{url}</Link>
      <Button size="small" variant="outlined" onClick={copy} sx={{ marginInlineStart: 'auto', minHeight: 32, bgcolor: 'background.paper' }}>
        {t('auth.copy')}
      </Button>
    </Paper>
  );
}

export default BookingLinkBar;
