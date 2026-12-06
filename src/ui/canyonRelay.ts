import { sound } from '../game/audio';
import type { Mastery } from '../game/mastery';

type Cell = readonly [number, number];
type Mirror = readonly [number, number, boolean]; // true reflects like /
interface Chamber {
  mirrors: Mirror[];
  charge: Cell;
  rocks: Cell[];
}
const chambers: Chamber[] = [
  {
    mirrors: [[2, 3, false]],
    charge: [2, 0],
    rocks: [
      [2, 4],
      [4, 2],
    ],
  },
  {
    mirrors: [
      [1, 3, false],
      [1, 1, false],
    ],
    charge: [4, 1],
    rocks: [
      [0, 1],
      [1, 4],
      [3, 3],
    ],
  },
  {
    mirrors: [
      [2, 3, true],
      [2, 1, false],
      [4, 1, true],
    ],
    charge: [4, 4],
    rocks: [
      [0, 1],
      [2, 4],
      [3, 2],
    ],
  },
  {
    mirrors: [
      [1, 3, false],
      [1, 0, true],
      [4, 0, true],
      [4, 2, false],
    ],
    charge: [2, 2],
    rocks: [
      [1, 4],
      [3, 1],
      [4, 4],
    ],
  },
];
const source: Cell = [0, 3];
const at = (a: Cell, x: number, y: number) => a[0] === x && a[1] === y;

function trace(chamber: Chamber, turns: boolean[]) {
  const cells: Cell[] = [source];
  let x = source[0],
    y = source[1],
    dx = 1,
    dy = 0;
  const visited = new Set<string>();
  while (!visited.has([x, y, dx, dy].join(','))) {
    visited.add([x, y, dx, dy].join(','));
    x += dx;
    y += dy;
    cells.push([x, y]);
    if (at(chamber.charge, x, y)) return { cells, hit: true };
    if (x < 0 || x > 4 || y < 0 || y > 4 || chamber.rocks.some((p) => at(p, x, y))) break;
    const mirror = chamber.mirrors.findIndex((m) => m[0] === x && m[1] === y);
    if (mirror >= 0) [dx, dy] = turns[mirror] ? [-dy, -dx] : [dy, dx];
  }
  return { cells, hit: false };
}

export function playCanyonRelay(trial: Mastery, onWin: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#canyon-relay')!;
  const board = dialog.querySelector<HTMLElement>('.relay-board')!;
  const canvas = dialog.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const status = dialog.querySelector<HTMLElement>('[role=status]')!;
  const action = dialog.querySelector<HTMLButtonElement>('[data-fire]')!;
  const count = dialog.querySelector<HTMLElement>('[data-room]')!;
  let room = 0,
    turns: boolean[] = [],
    firing = false,
    cleared = false,
    frame = 0;
  const chamber = () => chambers[room];
  function beam(progress = 1, live = false) {
    const { cells, hit } = trace(chamber(), turns);
    ctx.clearRect(0, 0, 500, 500);
    ctx.beginPath();
    ctx.moveTo(50, 350);
    const length = progress * (cells.length - 1);
    for (let i = 1; i < cells.length && i - 1 < length; i++) {
      const fraction = Math.min(1, length - i + 1);
      const [x, y] = cells[i - 1],
        [nextX, nextY] = cells[i];
      ctx.lineTo(50 + 100 * (x + (nextX - x) * fraction), 50 + 100 * (y + (nextY - y) * fraction));
    }
    ctx.setLineDash(live ? [] : [5, 9]);
    ctx.lineWidth = live ? 8 : 4;
    ctx.strokeStyle = live ? '#fff0a0' : hit ? '#89edbe' : '#daaa77';
    ctx.stroke();
  }
  function loadRoom() {
    turns = chamber().mirrors.map((m) => m[2]);
    firing = cleared = false;
    count.textContent = 'Chamber ' + (room + 1) + ' / ' + chambers.length;
    status.textContent = 'Turn the brass mirrors to reach the red charge.';
    action.disabled = false;
    action.textContent = 'Fire shot';
    board.querySelectorAll('.relay-cell').forEach((cell) => cell.remove());
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++) {
        const index = chamber().mirrors.findIndex((m) => m[0] === x && m[1] === y);
        const cell = document.createElement(index >= 0 ? 'button' : 'span');
        cell.className = 'relay-cell';
        if (index >= 0) {
          const rotate = () => {
            cell.textContent = turns[index] ? '╱' : '╲';
            cell.setAttribute(
              'aria-label',
              'Rotate mirror ' + (index + 1) + ', ' + (turns[index] ? 'rising' : 'falling')
            );
          };
          cell.classList.add('relay-mirror');
          rotate();
          cell.onclick = () => {
            if (firing || cleared) return;
            sound.unlock();
            sound.playAction('ironHit');
            turns[index] = !turns[index];
            rotate();
            beam();
            status.textContent = trace(chamber(), turns).hit
              ? 'Charge lined up. Fire!'
              : 'Follow the dotted path.';
          };
        } else if (at(source, x, y)) {
          cell.textContent = '➜';
          cell.classList.add('relay-launch');
        } else if (at(chamber().charge, x, y)) {
          cell.textContent = 'TNT';
          cell.classList.add('relay-charge');
        } else if (chamber().rocks.some((p) => at(p, x, y))) {
          cell.textContent = '◆';
          cell.classList.add('relay-rock');
        }
        board.append(cell);
      }
    beam();
  }
  action.onclick = () => {
    if (cleared) {
      room = (room + 1) % chambers.length;
      loadRoom();
      return;
    }
    if (firing) return;
    sound.unlock();
    sound.playAction('droneShot');
    firing = true;
    action.disabled = true;
    const shot = trace(chamber(), turns);
    const start = performance.now(),
      ms = 90 * shot.cells.length;
    function travel(now: number) {
      const progress = Math.min(1, (now - start) / ms);
      beam(progress, true);
      if (progress < 1) {
        frame = requestAnimationFrame(travel);
        return;
      }
      firing = false;
      action.disabled = false;
      cleared = shot.hit;
      if (!cleared) {
        status.textContent = 'Miss. Turn a mirror and fire again.';
        beam();
        return;
      }
      sound.playAction('rubbleFall');
      board.querySelector('.relay-charge')!.classList.add('detonated');
      const final = room + 1 === chambers.length;
      status.textContent = final ? '✓ Earned · ' + trial.label : 'Charge detonated!';
      action.textContent = final ? 'Play again' : 'Next chamber';
      if (final) onWin();
    }
    frame = requestAnimationFrame(travel);
  };
  dialog.onclose = () => {
    cancelAnimationFrame(frame);
    action.onclick = null;
    board.querySelectorAll('.relay-cell').forEach((cell) => cell.remove());
  };
  loadRoom();
  dialog.showModal();
}
