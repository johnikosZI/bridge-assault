import type { HudSnapshot } from '../game/types';

const WISP_MS = 850;

/**
 * The grave lantern: every soldier lost sends a wisp down into it, so by the time the boss calls them
 * back the player has watched the number grow. Exists only in stages whose fallen return.
 */
export function createGraveLantern(shell: HTMLElement): (snap: HudSnapshot) => void {
  const root = document.createElement('div');
  root.className = 'grave-lantern hidden';
  root.innerHTML = `<svg viewBox="0 0 24 28" aria-hidden="true">
    <path d="M8 5a4 4 0 0 1 8 0" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <path d="M5 8 12 4.5 19 8v2H5zM6 23h12v3H6z" fill="currentColor"/>
    <path class="flame" d="M12 11.5c3 3.2 3.6 4.9 3.6 6.6a3.6 3.6 0 0 1-7.2 0c0-1.7.6-3.4 3.6-6.6z"/>
    <path d="M7 10v13M17 10v13" stroke="currentColor" stroke-width="1.6"/></svg><span></span><b></b>`;
  const label = root.querySelector('span')!, number = root.querySelector('b')!;
  const wisps = Array.from({ length: 4 }, () => {
    const el = document.createElement('i');
    el.className = 'grave-wisp';
    return { el, anim: null as Animation | null };
  });
  shell.append(root, ...wisps.map(w => w.el));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let signature = '', last = 0, risen = false, next = 0;

  return snap => {
    const fallen = snap.phase === 'playing' || snap.phase === 'paused' ? snap.fallen : null;
    for (const { anim } of wisps) {
      if (anim?.playState === 'running' && snap.phase !== 'playing') snap.phase === 'paused' ? anim.pause() : anim.cancel();
      else if (anim?.playState === 'paused' && snap.phase === 'playing') anim.play();
    }
    const now = fallen ? `${fallen.risen}|${fallen.count}` : '';
    if (now === signature) return;
    signature = now;
    root.classList.toggle('hidden', !fallen);
    if (!fallen) {
      last = 0;
      return;
    }
    const lost = !fallen.risen && !risen ? fallen.count - last : 0;
    last = fallen.count;
    risen = fallen.risen;
    root.classList.toggle('risen', risen);
    root.classList.toggle('empty', fallen.count === 0);
    label.textContent = risen ? 'Risen' : 'Fallen';
    number.textContent = String(fallen.count);
    if (lost <= 0 || snap.phase !== 'playing' || still.matches || !root.animate) return;
    const box = shell.getBoundingClientRect(), lamp = root.getBoundingClientRect();
    const tx = lamp.left - box.left + 17, ty = lamp.top - box.top + lamp.height / 2;
    for (let i = 0; i < Math.min(3, lost); i++) {
      const wisp = wisps[next++ % wisps.length];
      const sx = fallen.sx + (i - 1) * 16, sy = fallen.sy;
      wisp.anim?.cancel();
      wisp.anim = wisp.el.animate([
        { transform: `translate(${sx}px, ${sy}px) scale(.5)`, opacity: 0 },
        { transform: `translate(${sx + 10}px, ${sy - 46}px) scale(1.15)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${tx}px, ${ty}px) scale(.45)`, opacity: 0.85 },
      ], { duration: WISP_MS, delay: i * 90, easing: 'ease-in-out', fill: 'backwards' });
    }
  };
}
