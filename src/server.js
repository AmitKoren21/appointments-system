// Main server file
require('dotenv').config();
const express = require('express');
const path = require('path');

const customersRouter = require('./routes/customers');
const servicesRouter = require('./routes/services');
const appointmentsRouter = require('./routes/appointments');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json()); // parse JSON request bodies
app.use(express.static(path.join(__dirname, '..', 'public'))); // serve the front-end files

// API routes
app.use('/api/customers', customersRouter);
app.use('/api/services', servicesRouter);
app.use('/api/appointments', appointmentsRouter);

// General error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'SERVER_ERROR' });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
