// Main server file
require('dotenv').config();
const express = require('express');
const path = require('path');

const authRouter = require('./routes/auth');
const publicRouter = require('./routes/public');
const customersRouter = require('./routes/customers');
const servicesRouter = require('./routes/services');
const appointmentsRouter = require('./routes/appointments');

const app = express();
const DEFAULT_PORT = 3000; // used only if PORT is missing from .env
const PORT = process.env.PORT || DEFAULT_PORT;
const isDev = process.argv.includes('--dev'); // set by "pnpm dev"
const MAX_BODY_SIZE = '20kb'; // no form in the app sends more than a few hundred bytes

app.use(express.json({ limit: MAX_BODY_SIZE })); // parse JSON request bodies

// Dev mode: reload the browser automatically when files change
if (isDev) {
  require('./devReload')(app, path.join(__dirname, '..', 'public'));
}

app.use(express.static(path.join(__dirname, '..', 'public'))); // serve the front-end files

// Customer booking page: /book/<business slug>
app.get('/book/:slug', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'book.html'));
});

// API routes
app.use('/api/auth', authRouter);       // business sign up and log in
app.use('/api/public', publicRouter);   // booking page, no login
app.use('/api/customers', customersRouter);
app.use('/api/services', servicesRouter);
app.use('/api/appointments', appointmentsRouter);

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
