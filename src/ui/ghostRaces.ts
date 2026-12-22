import { checkName } from '../../telemetry-server/nameFilter.mjs';
import { sound } from '../game/audio';
import {
  armyOf, challengeUrl, ghostBook, readChallenge,
  type Challenge, type RaceView, type Rival, type RivalChoice,
} from '../game/ghosts';
import { playerName } from '../game/leaderboard';
import type { HudSnapshot } from '../game/types';

const metres = (n: number): string => `${n.toLocaleString('en-US')} m`;
const cleanName = (name: string): string | null => checkName(name).name ?? null;
const MOMENT_MS = 2200;

function installed(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

/** "▲ Mia +42 m": which way the ghost is, whose it is, and how far. The arrows say it without colour. */
function gapText({ rival, state, gap }: RaceView): string {
  const who = rival.own ? 'Your best' : rival.name ?? 'Friend';
  if (state === 'beaten') return `✓ ${who} beaten`;
  if (state === 'mark') return `⚑ ${who} +${metres(Math.max(1, gap))}`;
  if (gap === 0 || state === 'level') return `= ${who} level`;
  return gap > 0 ? `▲ ${who} +${metres(gap)}` : `▼ ${who} −${metres(-gap)}`;
}

/**
 * Everything on the page about ghost armies: the invitation a friend's link opens, who to race in the
 * Endless dialog, the gap during a run, and sharing afterwards.
 */
export function createGhostRaces(playDaily: () => void) {
  const endless = document.querySelector<HTMLDialogElement>('#endless-launch')!;
  const invite = document.querySelector<HTMLDialogElement>('#ghost-invite')!;
  const title = document.getElementById('ghost-title')!;
  const detail = document.getElementById('ghost-detail')!;
  const accept = document.getElementById('ghost-accept')!;
  const rivals = document.getElementById('ghost-rivals')!;
  const paste = document.getElementById('ghost-paste')!;
  const gap = document.getElementById('ghost-gap')!;
  const result = document.getElementById('def-race')!;
  const shareButtons = [document.getElementById('endless-challenge')!, document.getElementById('def-challenge')!];
  let waiting: Challenge | null = null;
  let atHome = false;
  let phase: HudSnapshot['phase'] | undefined;
  let moments = 0;
  let momentEnds = 0;

  // ---- A friend's link ----

  function takeLink(): void {
    if (!location.hash.startsWith('#')) return;
    const challenge = readChallenge(location.hash, cleanName);
    // Read once: a reload, a bookmark or a screenshot should not carry the race
    if (/^#(by|race)=/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search);
    if (challenge) {
      waiting = challenge;
      if (atHome) showInvite();
    }
  }

  function showInvite(): void {
    if (!waiting || invite.open) return;
    const { code, track, name } = waiting;
    waiting = null;
    const rival = ghostBook.receive(code, name);
    const whose = name ? `${name}’s` : 'a friend’s';
    if (rival) {
      title.textContent = `Race ${whose} army: ${metres(track.metres)}`;
      detail.textContent = 'Same bridge, same gates. Their ghost runs beside you and cannot touch anything.';
      accept.textContent = 'Race now';
    } else {
      title.textContent = 'That bridge has changed';
      const day = new Date(track.day + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
      detail.textContent = `${name ?? 'Your friend'} ran ${metres(track.metres)} on the ${day} bridge. A new one opens every day at midnight Pacific, so set the pace on today’s and send it back.`;
      accept.textContent = 'Play today’s bridge';
    }
    if (endless.open) endless.close();
    invite.showModal();
  }

  accept.addEventListener('click', () => {
    invite.close();
    playDaily();
  });
  document.getElementById('ghost-decline')!.addEventListener('click', () => invite.close());
  window.addEventListener('hashchange', takeLink);

  // An iPhone opens links in Safari, never in the installed game, so the game has to be able to ask.
  paste.addEventListener('click', async () => {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch { /* Refused: say what to do instead. */ }
    waiting = readChallenge(text.trim(), cleanName);
    if (waiting) showInvite();
    else flash(paste, 'Copy your friend’s link first, then tap here');
  });

  // ---- Who to race ----

  function renderPicker(): void {
    const friends = ghostBook.received;
    const own = ghostBook.ownBest;
    const options: [RivalChoice, string, Rival | null][] = [];
    friends.forEach((f, i) => options.push([i ? 'friend1' : 'friend0', f.name ?? 'Friend', f]));
    if (own) options.push(['own', 'Your best', own]);
    rivals.classList.toggle('hidden', !options.length);
    paste.classList.toggle('hidden', !installed() || !navigator.clipboard?.readText);
    if (options.length) options.push(['off', 'No ghost', null]);
    const selected = ghostBook.selected;
    rivals.replaceChildren(...options.map(([choice, label, rival]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(choice === selected));
      const who = document.createElement('b');
      who.textContent = label;
      button.append(who);
      if (rival) {
        const far = document.createElement('small');
        far.textContent = metres(rival.track.metres);
        button.append(far);
      }
      button.addEventListener('click', () => {
        ghostBook.select(choice);
        for (const b of rivals.children) b.setAttribute('aria-checked', String(b === button));
      });
      return button;
    }));
    renderShare();
  }

  // ---- Sharing ----

  const flashes = new WeakMap<HTMLElement, number>();
  function flash(button: HTMLElement, text: string): void {
    window.clearTimeout(flashes.get(button));
    const usual = button.dataset.usual ?? (button.dataset.usual = button.textContent ?? '');
    button.textContent = text;
    flashes.set(button, window.setTimeout(() => {
      button.textContent = usual;
      delete button.dataset.usual;
    }, 2600));
  }

  function renderShare(): void {
    const own = ghostBook.ownBest;
    for (const button of shareButtons) {
      button.classList.toggle('hidden', !own);
      window.clearTimeout(flashes.get(button));
      delete button.dataset.usual;
      if (own) button.textContent = `Challenge a friend · ${metres(own.track.metres)}`;
    }
  }

  async function share(button: HTMLElement): Promise<void> {
    const own = ghostBook.ownBest;
    if (!own) return;
    // Only a name the player has already put on the public board
    const url = challengeUrl(location.href, own.code, cleanName(playerName() ?? ''));
    const text = `Can you beat my army? ${metres(own.track.metres)} on today’s Daily Bridge.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Bridge Assault', text, url });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      flash(button, 'Link copied. Send it to a friend');
    } catch {
      flash(button, 'This browser would not copy the link');
    }
  }
  for (const button of shareButtons) button.addEventListener('click', () => void share(button));

  // ---- During and after a run ----

  function renderGap(race: RaceView | null, playing: boolean): void {
    gap.classList.toggle('hidden', !race || !playing);
    if (!race || !playing) return;
    const now = performance.now();
    if (race.moments !== moments) {
      moments = race.moments;
      momentEnds = moments ? now + MOMENT_MS : 0;
      gap.classList.remove('moment');
      if (moments) {
        void gap.offsetWidth; // Restart the pop for a second moment close behind the first
        gap.classList.add('moment');
        sound.playAction('coins');
      }
    }
    const celebrating = now < momentEnds;
    if (!celebrating) gap.classList.remove('moment');
    const text = celebrating ? race.moment : gapText(race);
    if (gap.textContent !== text) gap.textContent = text;
    if (gap.dataset.state !== race.state) gap.dataset.state = race.state;
  }

  function renderResult(snap: HudSnapshot): void {
    const race = snap.race;
    result.classList.toggle('hidden', !race);
    if (race) {
      const short = race.rival.track.metres - snap.distanceMeters;
      const who = armyOf(race.rival);
      result.textContent = short < 0 ? `You beat ${who} by ${metres(-short)}!`
        : short === 0 ? `A dead heat with ${who}!`
          : `${who[0].toUpperCase()}${who.slice(1)} got ${metres(short)} further.`;
    }
    shareButtons[1].classList.add('hidden');
    if (snap.endlessDaily) renderShare();
  }

  takeLink();

  return {
    renderPicker,
    render(snap: HudSnapshot): void {
      renderGap(snap.race, snap.phase === 'playing');
      if (snap.phase === phase) return;
      phase = snap.phase;
      if (phase === 'defeat') renderResult(snap);
      atHome = phase === 'title';
      if (atHome) showInvite();
    },
  };
}
