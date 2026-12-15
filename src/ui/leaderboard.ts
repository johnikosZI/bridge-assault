import {
  choosePlayerName, fetchBoard, leaderboardAvailable, playerName, submitBests,
  type Board, type Placings,
} from '../game/leaderboard';
import type { SaveData } from '../game/types';

const CAPTION: Record<Board, (day: string) => string> = {
  daily: day => `Daily bridge · ${day} PT · resets at midnight`,
  lifetime: () => 'Best Endless distance, any mode',
};

/**
 * The leaderboard view inside the Endless dialog (opened from the badge in its header) and the line on
 * the Endless defeat card. It shares the Endless dialog instead of stacking a second one on top.
 */
export function createLeaderboard(save: SaveData) {
  const dialog = document.querySelector<HTMLDialogElement>('#endless-launch')!;
  const modesView = document.getElementById('endless-modes')!;
  const boardView = document.getElementById('endless-board-view')!;
  const rows = document.getElementById('board-rows')!;
  const caption = document.getElementById('board-caption')!;
  const tabs = [...dialog.querySelectorAll<HTMLButtonElement>('[data-board]')];
  const form = document.querySelector<HTMLFormElement>('#board-name-form')!;
  const input = document.querySelector<HTMLInputElement>('#board-name')!;
  const message = document.getElementById('board-name-msg')!;
  const who = document.getElementById('board-who')!;
  const whoName = document.getElementById('board-who-name')!;
  const defeatLine = document.querySelector<HTMLButtonElement>('#def-board')!;
  const menuEntry = document.getElementById('endless-board')!;
  let board: Board = 'daily';
  let request = 0;
  let pendingSync: Promise<Placings | null> | null = null;

  menuEntry.classList.toggle('hidden', !leaderboardAvailable());

  /** Uploads local Endless bests (e.g. after Save & go home or when opening the board). */
  function syncBests(): Promise<Placings | null> {
    if (!leaderboardAvailable() || !playerName()) return Promise.resolve(null);
    if (!save.bestEndlessDistance && !save.dailyEndlessBest?.metres) return Promise.resolve(null);
    if (pendingSync) return pendingSync;
    pendingSync = submitBests(save)
      .catch(() => null)
      .finally(() => { pendingSync = null; });
    return pendingSync;
  }

  function showName(editing = !playerName()): void {
    const name = playerName();
    who.classList.toggle('hidden', editing);
    form.classList.toggle('hidden', !editing);
    whoName.textContent = name ?? '';
    if (editing) {
      input.value = name ?? '';
      message.textContent = name ? '' : 'Add a name to put your Endless runs on the board.';
      message.classList.remove('error');
    }
  }

  async function render(): Promise<void> {
    const ticket = ++request;
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.board === board));
    caption.textContent = CAPTION[board]('');
    rows.innerHTML = '<li class="board-empty">Loading…</li>';
    try {
      if (pendingSync) await pendingSync;
      const view = await fetchBoard(board);
      if (ticket !== request) return;
      caption.textContent = CAPTION[board](view.day);
      const me = playerName()?.toLowerCase();
      const row = (rank: number, name: string, metres: number, mine: boolean) => {
        const li = document.createElement('li');
        li.classList.toggle('me', mine);
        li.innerHTML = `<span class="board-rank">${rank}</span><span class="board-name"></span><span class="board-metres">${metres}m</span>`;
        li.querySelector('.board-name')!.textContent = name;
        return li;
      };
      const items = view.rows.map((r, i) => row(i + 1, r.name, r.metres, r.name.toLowerCase() === me));
      if (view.me) {
        const gap = document.createElement('li');
        gap.className = 'board-gap';
        gap.setAttribute('aria-hidden', 'true');
        gap.textContent = '⋯';
        items.push(gap, row(view.me.rank, view.me.name, view.me.metres, true));
      }
      rows.replaceChildren(...items);
      if (!view.rows.length) rows.innerHTML = `<li class="board-empty">${board === 'daily' ? 'No runs on today’s bridge yet.' : 'No runs yet.'} Be first.</li>`;
    } catch {
      if (ticket === request) rows.innerHTML = '<li class="board-empty">Could not reach the leaderboard. Check your connection.</li>';
    }
  }

  function showModes(): void {
    boardView.classList.add('hidden');
    modesView.classList.remove('hidden');
  }

  function open(start: Board = board): void {
    board = start;
    showName();
    modesView.classList.add('hidden');
    boardView.classList.remove('hidden');
    if (!dialog.open) dialog.showModal();
    // Sync any local bests saved via "Save & go home" or while offline before fetching rankings.
    void syncBests();
    void render();
  }

  menuEntry.addEventListener('click', () => open('daily'));
  document.getElementById('board-back')!.addEventListener('click', showModes);
  for (const close of dialog.querySelectorAll('.endless-close')) close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', showModes);

  for (const tab of tabs) tab.addEventListener('click', () => {
    board = tab.dataset.board as Board;
    void render();
  });
  document.getElementById('board-change')!.addEventListener('click', () => {
    showName(true);
    input.focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button')!;
    button.disabled = true;
    message.classList.remove('error');
    message.textContent = 'Checking…';
    try {
      await choosePlayerName(input.value);
      await submitBests(save).catch(() => null);
      showName(false);
      void render();
    } catch (err) {
      message.classList.add('error');
      message.textContent = (err as Error).message;
    } finally {
      button.disabled = false;
    }
  });

  defeatLine.addEventListener('click', () => open(defeatLine.dataset.board as Board || 'daily'));

  function describe(placings: Placings | null): void {
    defeatLine.classList.remove('hidden');
    if (!playerName()) {
      defeatLine.innerHTML = 'Put your run on the <b>leaderboard</b>';
      return;
    }
    const parts = [];
    if (placings?.daily) parts.push(`Today <b>#${placings.daily.rank}</b>`);
    if (placings?.lifetime) parts.push(`All time <b>#${placings.lifetime.rank}</b>`);
    defeatLine.innerHTML = parts.length ? `${parts.join(' · ')} · View leaderboard` : 'View leaderboard';
  }

  return {
    open,
    showModes,
    syncBests,
    /** Called once when an Endless run ends: sends the bests and fills the defeat card line. */
    async endlessRunEnded(daily: boolean): Promise<void> {
      if (!leaderboardAvailable()) return;
      defeatLine.dataset.board = daily ? 'daily' : 'lifetime';
      describe(null);
      describe(await syncBests());
    },
    hideDefeatLine(): void {
      defeatLine.classList.add('hidden');
    },
  };
}
