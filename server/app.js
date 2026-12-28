// The Express app: the API routes. Started by server/server.js (laptop) or api/index.js (Vercel)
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
const PG_INVALID_TEXT = '22021'; // PostgreSQL error code: text it can't store, such as the invisible NUL character
const MAX_BODY_SIZE = '20kb'; // no form in the app sends more than a few hundred bytes

app.use(express.json({ limit: MAX_BODY_SIZE })); // parse JSON request bodies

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
// Bad input is not a server failure. express.json() marks its own errors with err.type, Express throws a URIError for
// an address with a broken % code, and text with a NUL character is refused by PostgreSQL.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'INVALID_JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'BODY_TOO_LARGE' });
  if (err instanceof URIError || err.code === PG_INVALID_TEXT) return res.status(400).json({ error: 'INVALID_REQUEST' });
  console.error(err);
  res.status(500).json({ error: 'SERVER_ERROR' });
});

module.exports = app;
