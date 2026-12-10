export function setupOfflineInstall() {
  const status = document.querySelector('[data-offline-status]');
  const button = document.querySelector('[data-install-app]');
  let installPrompt;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    button.hidden = false;
  });
  button.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    button.hidden = true;
    try { await prompt.prompt(); await prompt.userChoice; } catch { /* Manual instructions remain available. */ }
  });
  window.addEventListener('appinstalled', () => { button.hidden = true; installPrompt = null; });
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    status.textContent = 'Offline installation needs HTTPS and a browser with offline app support.';
    return;
  }
  const ready = () => { status.textContent = 'Ready for offline practice — notes, sheets, and piano sound are saved on this device.'; };
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'CLEF_OFFLINE_READY') ready();
  });
  const check = () => navigator.serviceWorker.controller?.postMessage('CLEF_OFFLINE_STATUS');
  navigator.serviceWorker.addEventListener('controllerchange', check);
  window.addEventListener('load', async () => {
    try {
      const workerURL = new URL('sw.js', location.origin + '/');
      const registration = await navigator.serviceWorker.register(workerURL, { scope: '/', updateViaCache: 'none' });
      const monitor = () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'redundant' && !navigator.serviceWorker.controller) {
            status.textContent = 'Offline download did not finish. Reconnect and reload Clef to try again.';
          }
        });
      };
      registration.addEventListener('updatefound', monitor);
      monitor();
      if (registration.active) check();
      await navigator.serviceWorker.ready;
      check();
    } catch {
      status.textContent = 'Offline download is unavailable. Reconnect and reload Clef to try again.';
    }
  });
}
