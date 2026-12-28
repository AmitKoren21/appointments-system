// A list of names, each with a value and a bar (MUI LinearProgress), for comparing them at a glance
import { Box, LinearProgress, Stack, Typography } from '@mui/material';

const FULL = 100;
const BAR_HEIGHT = 10;

// items: [{ id, name, value, percent }]. value: the text beside the name. percent: how full the bar is.
function BarList({ items }) {
  return (
    <Stack spacing={2}>
      {items.map((item) => (
        <Box key={item.id}>
          <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', mb: 0.5 }}>
            <Typography sx={{ overflowWrap: 'anywhere' }}>{item.name}</Typography>
            <Typography sx={{ color: 'text.secondary', textAlign: 'end' }}>{item.value}</Typography>
          </Stack>
          <LinearProgress
            variant="determinate" value={Math.min(item.percent, FULL)} aria-label={item.name}
            sx={{ height: BAR_HEIGHT, borderRadius: 1, bgcolor: 'secondary.light' }}
          />
        </Box>
      ))}
    </Stack>
  );
}

export default BarList;
