import { sound } from '../game/audio';
import type { Mastery } from '../game/mastery';

type Cell = readonly [number, number];
type Mirror = readonly [number, number, boolean]; // true reflects like /
interface Chamber {
  size?: number;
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
  {
    size: 6,
    mirrors: [[0, 2, true], [1, 0, true], [3, 4, true], [0, 0, false], [3, 3, true], [1, 4, false]],
    charge: [5, 2], rocks: [[5, 1], [3, 5], [4, 3], [3, 0]],
  },
  {
    size: 6,
    mirrors: [[4, 3, false], [1, 4, true], [2, 0, true], [2, 5, false],
      [3, 4, false], [1, 0, true], [4, 5, false], [3, 3, true]],
    charge: [5, 3], rocks: [[0, 1], [4, 1], [3, 2], [4, 0]],
  },
  {
    size: 6,
    mirrors: [[5, 1, true], [0, 2, true], [3, 4, false], [4, 0, true], [2, 5, false],
      [0, 0, false], [2, 2, false], [3, 1, false], [4, 4, true], [5, 3, true]],
    charge: [0, 5], rocks: [[3, 5], [5, 0], [5, 5], [5, 4]],
  },
];
const source: Cell = [0, 3];
const at = (a: Cell, x: number, y: number) => a[0] === x && a[1] === y;

function trace(chamber: Chamber, turns: boolean[]) {
  const size = chamber.size ?? 5;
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
    if (x < 0 || x >= size || y < 0 || y >= size || chamber.rocks.some((p) => at(p, x, y))) break;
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
  function drawShot(cells: Cell[], progress: number) {
    const position = progress * (cells.length - 1);
    const index = Math.min(Math.floor(position), cells.length - 2);
    const fraction = position - index;
    const [x, y] = cells[index], [nextX, nextY] = cells[index + 1];
    const tile = canvas.width / (chamber().size ?? 5);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    ctx.arc((x + 0.5 + (nextX - x) * fraction) * tile,
      (y + 0.5 + (nextY - y) * fraction) * tile, 7, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff0a0';
    ctx.fill();
  }
  function loadRoom() {
    turns = chamber().mirrors.map((m) => m[2]);
    firing = cleared = false;
    count.textContent = 'Chamber ' + (room + 1) + ' / ' + chambers.length;
    status.textContent = 'Turn the brass mirrors to reach the red charge.';
    action.disabled = false;
    action.textContent = 'Fire shot';
    board.querySelectorAll('.relay-cell').forEach((cell) => cell.remove());
    const size = chamber().size ?? 5;
    board.style.setProperty('--relay-size', String(size));
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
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
            status.textContent = 'Ready to fire.';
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
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  action.onclick = function fire() {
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
      if (!dialog.open || action.onclick !== fire) return;
      const progress = Math.min(1, (now - start) / ms);
      drawShot(shot.cells, progress);
      if (progress < 1) {
        frame = requestAnimationFrame(travel);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      firing = false;
      action.disabled = false;
      cleared = shot.hit;
      if (!cleared) {
        status.textContent = 'Miss. Turn a mirror and fire again.';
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
    if (dialog.open) return;
    cancelAnimationFrame(frame);
    action.onclick = null;
    board.querySelectorAll('.relay-cell').forEach((cell) => cell.remove());
  };
  loadRoom();
  dialog.showModal();
}
