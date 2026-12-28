// The free times of one employee on one date, as buttons to choose from (booking page)
import { Box, Button, Typography } from '@mui/material';
import { t } from '../i18n.js';

const MAX_HEIGHT = 282; // five and a half rows: a longer day scrolls, and the cut row shows there is more

// slots: ['09:00', ...], or null while loading. value: the chosen time, or ''.
// hint: text to show instead of the times (what to choose first, or an error).
function TimeSlotPicker({ slots, value, onChange, hint }) {
  const text = hint || (!slots && t('booking.loadingTimes')) || (slots.length === 0 && t('booking.noTimes'));
  return (
    <Box role="group" aria-label={t('booking.time')}>
      <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>{t('booking.time')}</Typography>
      {text && <Typography variant="body2" role="status" sx={{ color: 'text.secondary' }}>{text}</Typography>}
      {!text && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, maxHeight: MAX_HEIGHT, overflowY: 'auto' }}>
          {slots.map((slot) => (
            <Button
              key={slot} variant={slot === value ? 'contained' : 'outlined'} aria-pressed={slot === value}
              onClick={() => onChange(slot)} sx={{ minWidth: 0, px: 0 }}
            >
              {slot}
            </Button>
          ))}
        </Box>
      )}
    </Box>
  );
}

export default TimeSlotPicker;
