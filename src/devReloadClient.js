// Runs in the browser in dev mode only (served by devReload.js)
(function () {
  const events = new EventSource('/dev/reload');

  // A file in public/ changed
  events.onmessage = () => location.reload();

  // The server restarted: wait until it answers again, then reload
  events.onerror = () => {
    events.close();
    const waitForServer = () => {
      fetch('/dev/ping')
        .then((res) => (res.ok ? location.reload() : setTimeout(waitForServer, 300)))
        .catch(() => setTimeout(waitForServer, 300));
    };
    setTimeout(waitForServer, 300);
  };
})();
