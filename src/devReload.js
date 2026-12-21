// Development only: reloads the browser automatically when files change.
// - A change in public/ sends a "reload" message to every open browser tab.
// - A change in src/ restarts the server (node --watch). The browser notices
//   the connection dropped, waits until the server is back, and reloads.
const fs = require('fs');
const path = require('path');

const RELOAD_DELAY_MS = 100; // groups several quick saves into one reload

// Adds the dev-only reload routes to the app and starts watching public/
function setupDevReload(app, publicDir) {
  const clients = new Set();

  // Server-Sent Events: the browser keeps this connection open and listens
  app.get('/dev/reload', (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.flushHeaders();
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
  });

  // Lets the browser check whether the server is back up after a restart
  app.get('/dev/ping', (req, res) => res.sendStatus(200));

  // The small browser script that listens for reloads
  app.get('/dev-reload.js', (req, res) => {
    res.sendFile(path.join(__dirname, 'devReloadClient.js'));
  });

  // Watch public/ and tell the browsers to reload (after a short delay)
  let timer;
  fs.watch(publicDir, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      clients.forEach((client) => client.write('data: reload\n\n'));
    }, RELOAD_DELAY_MS);
  });

  console.log('Dev mode: browser auto-reload is on');
}

module.exports = setupDevReload;
