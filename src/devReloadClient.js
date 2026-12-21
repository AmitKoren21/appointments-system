// Runs in the browser in dev mode only (served by devReload.js)
(function () {
  const RETRY_MS = 300; // how often to ask whether the server is back
  const events = new EventSource('/dev/reload');

  // A file in public/ changed
  events.onmessage = () => location.reload();

  // The server restarted: wait until it answers again, then reload
  events.onerror = () => {
    events.close();
    const waitForServer = () => {
      fetch('/dev/ping')
        .then((res) => (res.ok ? location.reload() : setTimeout(waitForServer, RETRY_MS)))
        .catch(() => setTimeout(waitForServer, RETRY_MS));
    };
    setTimeout(waitForServer, RETRY_MS);
  };
})();
