// Main server file
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') }); // server/.env
const express = require('express');

const authRouter = require('./routes/auth');
const publicRouter = require('./routes/public');
const customersRouter = require('./routes/customers');
const servicesRouter = require('./routes/services');
const employeesRouter = require('./routes/employees');
const appointmentsRouter = require('./routes/appointments');
const calendarRouter = require('./routes/calendar');
const reportsRouter = require('./routes/reports');
const openingHoursRouter = require('./routes/openingHours');

const app = express();
const DEFAULT_PORT = 3000; // used only if PORT is missing from server/.env
const PORT = process.env.PORT || DEFAULT_PORT;
const MAX_BODY_SIZE = '20kb'; // no form in the app sends more than a few hundred bytes
const CLIENT_DIR = path.join(__dirname, '..', 'client', 'dist'); // the client after "vite build"

// On Vercel every request arrives through Vercel's proxy, which writes the visitor's address in the
// X-Forwarded-For header. This makes req.ip read it; the login limit counts by req.ip.
// Only there: anywhere else a visitor could write any address in that header and avoid the limit.
if (process.env.VERCEL) app.set('trust proxy', 1);

app.use(express.json({ limit: MAX_BODY_SIZE })); // parse JSON request bodies

// Serve the built client (pnpm start builds it first).
// In dev (pnpm dev) the browser uses the Vite server instead, which sends /api here.
app.use(express.static(CLIENT_DIR));

// Customer booking page: /book/<business slug>
app.get('/book/:slug', (req, res) => {
  res.sendFile(path.join(CLIENT_DIR, 'book.html'));
});

// API routes
app.use('/api/auth', authRouter);       // business sign up and log in
app.use('/api/public', publicRouter);   // booking page, no login
app.use('/api/customers', customersRouter);
app.use('/api/services', servicesRouter);
app.use('/api/employees', employeesRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/opening-hours', openingHoursRouter);

// General error handler.
// express.json() marks its own errors with err.type: they are bad input, not server failures.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'INVALID_JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'BODY_TOO_LARGE' });
  console.error(err);
  res.status(500).json({ error: 'SERVER_ERROR' });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
