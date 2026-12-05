import { SVG } from './icons';

const DISMISS_KEY = 'bridge_assault_install_dismissed_v1';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
});

export function isStandaloneMode(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

export function isIosDevice(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function shouldShowInstallChip(): boolean {
  if (isStandaloneMode()) return false;
  try {
    if (localStorage.getItem(DISMISS_KEY) === '1') return false;
  } catch {
    // ignore
  }
  return isIosDevice() || Boolean(deferredPrompt);
}

export function dismissInstallChip(): void {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // ignore
  }
}

export async function triggerInstallOrShowGuide(showModal: () => void): Promise<void> {
  if (deferredPrompt) {
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      return;
    } catch {
      // fall through to visual guide
    }
  }
  showModal();
}

export function buildInstallGuideMarkup(): string {
  const ios = isIosDevice();
  return `
    <div class="install-sheet">
      <div class="install-header">
        <img src="./icon-192.png" alt="Bridge Assault" class="install-app-icon" />
        <div>
          <div class="install-title">Add to Home Screen</div>
          <div class="install-sub">Play full-screen like a native app</div>
        </div>
      </div>

      <ol class="install-steps">
        <li>
          <span class="step-icon">${SVG.iosShare}</span>
          <span>Tap <b>Share</b> in Safari's bottom bar</span>
        </li>
        <li>
          <span class="step-icon">${SVG.plusSquare}</span>
          <span>Tap <b>Add to Home Screen</b></span>
        </li>
        <li>
          <span class="step-icon">${SVG.phone}</span>
          <span>Tap <b>Add</b> — launches full-screen</span>
        </li>
      </ol>

      ${ios ? '' : '<p class="install-note">Tip: On iPhone, open this page in Safari to add it to your Home Screen.</p>'}
    </div>
  `;
}
