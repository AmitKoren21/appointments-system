// Starts the server on the laptop (pnpm dev, pnpm start): the API and the built client together.
// On Vercel this file isn't used: api/index.js runs the API, and Vercel serves the client files (vercel.json).
const path = require('path');
const express = require('express');
const app = require('./app');

const DEFAULT_PORT = 3000; // used only if PORT is missing from server/.env
const PORT = process.env.PORT || DEFAULT_PORT;
const CLIENT_DIR = path.join(__dirname, '..', 'client', 'dist'); // the client after "vite build"

// Serve the built client (pnpm start builds it first).
// In dev (pnpm dev) the browser uses the Vite server instead, which sends /api here.
app.use(express.static(CLIENT_DIR));

// Customer booking page: /book/<business slug>. The same rule for Vercel is in vercel.json.
app.get('/book/:slug', (req, res) => {
  res.sendFile(path.join(CLIENT_DIR, 'book.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
