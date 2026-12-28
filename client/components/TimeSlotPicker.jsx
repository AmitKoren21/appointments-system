// The free times of one employee on one date, as buttons to choose from (booking page)
import { Box, Grid, ToggleButton, Typography } from '@mui/material';
import { t } from '../i18n.js';

const MAX_HEIGHT = 304; // five and a half rows: a longer day scrolls, and the cut row shows there is more

// slots: ['09:00', ...], or null while loading. value: the chosen time, or ''.
// hint: text to show instead of the times (what to choose first, or an error).
function TimeSlotPicker({ slots, value, onChange, hint }) {
  const text = hint || (!slots && t('booking.loadingTimes')) || (slots.length === 0 && t('booking.noTimes'));
  return (
    <Box role="group" aria-label={t('booking.time')}>
      <Typography variant="body2" sx={{ mb: 1, fontWeight: 600 }}>{t('booking.time')}</Typography>
      {text && <Typography variant="body2" role="status" sx={{ color: 'text.secondary' }}>{text}</Typography>}
      {!text && (
        <Grid container spacing={1} sx={{ maxHeight: MAX_HEIGHT, overflowY: 'auto' }}>
          {slots.map((slot) => (
            <Grid key={slot} size={3}>
              <ToggleButton value={slot} selected={slot === value} onChange={() => onChange(slot)} color="primary" fullWidth>
                {slot}
              </ToggleButton>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}

export default TimeSlotPicker;
