// Dark teal header with the logo, title and subtitle. isHero = tall centered version (login, booking).
import { Box, Stack, Typography } from '@mui/material';

const MARK_SIZE = 40;

// The logo: a small calendar drawn with borders only (no image file)
function BrandMark() {
  return (
    <Box
      sx={{
        width: MARK_SIZE,
        height: MARK_SIZE,
        flexShrink: 0,
        borderRadius: 1,
        bgcolor: 'primary.main',
        border: 2,
        borderColor: 'common.white',
        borderTopWidth: 9,
      }}
    />
  );
}

// children: extra content on the other side, e.g. the tabs
function PageHeader({ title, subtitle, isHero = false, children }) {
  return (
    <Box
      component="header"
      sx={(theme) => ({
        background: `linear-gradient(135deg, ${theme.palette.secondary.main}, ${theme.palette.brand.gradientEnd})`,
        color: 'common.white',
        px: { xs: 2, sm: 3 },
        pt: isHero ? 4 : 2,
        pb: isHero ? 9 : 2, // the hero leaves room for the card that rises over it
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1.5,
        alignItems: 'center',
        justifyContent: isHero ? 'center' : 'space-between',
      })}
    >
      <Stack direction={isHero ? 'column' : 'row'} spacing={1.5} sx={{ alignItems: 'center', textAlign: isHero ? 'center' : 'start' }}>
        <BrandMark />
        <div>
          <Typography variant="h1">{title}</Typography>
          {subtitle && <Typography variant="body2" sx={{ opacity: 0.75 }}>{subtitle}</Typography>}
        </div>
      </Stack>
      {children}
    </Box>
  );
}

export default PageHeader;
