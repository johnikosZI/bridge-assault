/** The installed number comes from the cached page. The published number must come from the network. */
export async function checkPublishedBuild(build: string, status: HTMLElement): Promise<void> {
  if (build === 'local') return;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  status.textContent = ' · Checking…';
  try {
    const response = await fetch(`./build.txt?t=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
    const published = (await response.text()).trim();
    if (!response.ok || !/^\d+$/.test(published)) throw new Error('Build number unavailable');
    status.textContent = published === build ? ' · Up to date' : ` · Latest is ${published}`;
  } catch {
    status.textContent = navigator.onLine ? ' · Couldn’t check for updates' : ' · Offline';
  } finally {
    window.clearTimeout(timeout);
  }
}

/** A release is ready only after its worker has cached the complete game. */
export async function registerGameUpdates(button: HTMLButtonElement, atHome: () => boolean): Promise<void> {
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  let needsReload = false;
  let applying = false;

  workers.addEventListener('controllerchange', () => {
    // Claiming this page on its first install is ordinary offline setup.
    if (controller && workers.controller && controller !== workers.controller) {
      needsReload = true;
      if (applying && atHome()) {
        location.reload();
        return;
      }
      applying = false;
      button.disabled = false;
      button.textContent = 'Update available';
      button.classList.remove('hidden');
    }
    controller = workers.controller;
  });

  const registration = await workers.register('./sw.js', { updateViaCache: 'none' });
  function refreshButton(): void {
    const available = needsReload || !!(registration.waiting && workers.controller);
    button.classList.toggle('hidden', !available && !applying);
  }
  function watchInstall(): void {
    registration.installing?.addEventListener('statechange', refreshButton);
    refreshButton();
  }
  registration.addEventListener('updatefound', watchInstall);
  watchInstall();

  button.addEventListener('click', () => {
    if (!atHome() || applying) return;
    if (needsReload) {
      location.reload();
      return;
    }
    const waiting = registration.waiting;
    if (!waiting) return refreshButton();
    applying = true;
    button.disabled = true;
    button.textContent = 'Updating…';
    waiting.postMessage('APPLY_GAME_UPDATE');
  });

  // Installed apps can stay open across deployments without another navigation.
  function check(): void {
    if (!document.hidden && navigator.onLine && !registration.installing && !registration.waiting) {
      void registration.update().catch(() => { /* Retry when the app next comes online or into view. */ });
    }
  }
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('online', check);
  window.setInterval(check, 15 * 60_000);
  check();
}
