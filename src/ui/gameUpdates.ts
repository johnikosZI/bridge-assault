/** The installed number comes from the cached page. The published number must come from the network. */
export async function checkPublishedBuild(build: string, status: HTMLElement): Promise<boolean> {
  if (build === 'local') return false;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  status.textContent = ' · Checking…';
  try {
    const response = await fetch(`./build.txt?t=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
    const published = (await response.text()).trim();
    if (!response.ok || !/^\d+$/.test(published)) throw new Error('Build number unavailable');
    const newer = Number(published) > Number(build);
    status.textContent = newer ? ` · Latest is ${published}` : ' · Up to date';
    return newer;
  } catch {
    status.textContent = navigator.onLine ? ' · Couldn’t check for updates' : ' · Offline';
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
}

/** A release is ready only after its worker has cached the complete game. */
export async function registerGameUpdates(
  homeButton: HTMLButtonElement,
  settingsButton: HTMLButtonElement,
  atHome: () => boolean,
): Promise<(publishedUpdate: boolean) => void> {
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  let needsReload = false;
  let applying = false;
  let checking = false;
  let newerBuildPublished = false;

  const registration = await workers.register('./sw.js', { updateViaCache: 'none' });

  function refreshButtons(): void {
    const ready = needsReload || !!(registration.waiting && workers.controller);
    const downloading = checking || !!registration.installing;
    homeButton.classList.toggle('hidden', !ready && !applying);
    homeButton.disabled = applying;
    homeButton.textContent = applying ? 'Updating…' : 'Update available';

    settingsButton.classList.toggle('hidden', !ready && !applying && !newerBuildPublished);
    settingsButton.disabled = applying || (!ready && downloading);
    if (applying) settingsButton.textContent = 'Updating…';
    else if (ready) settingsButton.textContent = 'Update now';
    else settingsButton.textContent = downloading ? 'Downloading update…' : 'Retry update';
  }

  workers.addEventListener('controllerchange', () => {
    // Claiming this page on its first install is ordinary offline setup.
    if (controller && workers.controller && controller !== workers.controller) {
      needsReload = true;
      if (applying && atHome()) {
        location.reload();
        return;
      }
      applying = false;
      refreshButtons();
    }
    controller = workers.controller;
  });

  function watchInstall(): void {
    registration.installing?.addEventListener('statechange', refreshButtons);
    refreshButtons();
  }
  registration.addEventListener('updatefound', watchInstall);
  watchInstall();

  function applyUpdate(): void {
    if (!atHome() || applying) return;
    if (needsReload) {
      location.reload();
      return;
    }
    const waiting = registration.waiting;
    if (!waiting) {
      check();
      return;
    }
    applying = true;
    refreshButtons();
    waiting.postMessage('APPLY_GAME_UPDATE');
  }
  homeButton.addEventListener('click', applyUpdate);
  settingsButton.addEventListener('click', applyUpdate);

  // Installed apps can stay open across deployments without another navigation.
  function check(): void {
    if (!document.hidden && navigator.onLine && !checking && !registration.installing && !registration.waiting) {
      checking = true;
      refreshButtons();
      void registration.update()
        .catch(() => { /* The retry button and foreground checks can try again. */ })
        .finally(() => {
          checking = false;
          refreshButtons();
        });
    }
  }
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  window.addEventListener('online', check);
  window.setInterval(check, 15 * 60_000);
  check();

  return publishedUpdate => {
    newerBuildPublished = publishedUpdate;
    if (publishedUpdate) check();
    refreshButtons();
  };
}
