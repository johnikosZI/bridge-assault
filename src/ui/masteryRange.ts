import { playCanyonRelay } from './canyonRelay';
import type { Mastery } from '../game/mastery';

type Point = { x: number; y: number };
const W = 360,
  H = 400;
const muzzle = { x: W / 2, y: H - 22 };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Touch or point to aim, then fire. Keyboard players aim with arrows and fire with Space. */
export function playMasteryRange(trial: Mastery, onWin: () => void): void {
  if (trial.ammo === 'bankshot') return playCanyonRelay(trial, onWin);
  const dialog = document.querySelector<HTMLDialogElement>('#mastery-range')!;
  const canvas = dialog.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const status = dialog.querySelector<HTMLElement>('[role=status]')!;
  const retry = dialog.querySelector<HTMLButtonElement>('[data-retry]')!;
  const accent = '#' + trial.color.toString(16).padStart(6, '0');
  const fire = trial.ammo === 'ember',
    acid = trial.ammo === 'corrosive';
  const goal = fire ? 8 : 3;
  const xs = [85, 260, 110, 225, 76, 265, 120, 235];
  let score = 0,
    shots = 0,
    elapsed = 0,
    fuse = 0,
    done = false;
  let aim: Point = { x: 180, y: 170 },
    burst: Point | null = null,
    trace: Point[] = [],
    flash = 0;
  let raf = 0,
    last = performance.now();
  const keys = new Set<string>();
  const abort = new AbortController();
  const options = { signal: abort.signal };
  dialog.querySelector('h2')!.textContent = trial.name;
  dialog.querySelector('p')!.textContent = trial.rule + (matchMedia('(pointer: coarse)').matches
    ? ' Tap where you want to shoot.' : ' Click to shoot, or aim with the arrow keys and press Space.');
  dialog.querySelector<HTMLElement>('[data-prize]')!.textContent = trial.label;
  function targets(): Point[] {
    const x = xs[score % xs.length],
      y = 92 + (score % 3) * 28;
    if (fire) return [{ x, y }];
    if (acid) {
      if (score === 0) return [{x: x - 24, y: y + 6}, {x: x + 24, y: y + 6}, {x, y: y - 19}];
      // Later clusters leave and re-enter the 38px blast radius. Watch the caps close together.
      const spread = 19 + 34 * (1 + Math.cos(elapsed * (score === 1 ? 2 : 2.5))) / 2;
      if (score === 1) return [{x: x - spread, y: y - 7}, {x: x + spread, y: y + 7}, {x, y: y + 21}];
      const cx = x + 30 * Math.sin(elapsed * 1.5);
      return [{x: cx - spread, y: y + 12}, {x: cx + spread, y: y + 12}, {x: cx + 5, y: y - spread}];
    }
    const near = { x, y: 208 };
    const aligned = muzzle.x + ((near.x - muzzle.x) * (muzzle.y - 99)) / (muzzle.y - near.y);
    return [near, { x: aligned + 45 * Math.sin(elapsed * 2.1), y: 99 }];
  }
  function path(): Point[] {
    const slope = (aim.x - muzzle.x) / Math.max(8, muzzle.y - aim.y);
    const end = { x: muzzle.x + slope * (muzzle.y - 12), y: 12 };
    return [muzzle, end];
  }
  function updateStatus() {
    status.textContent = done
      ? score === goal
        ? trial.label + ' unlocked'
        : 'Attempt complete · Try again'
      : [
          score + ' / ' + goal + (acid ? ' clusters' : fire ? ' beacons' : ' pairs'),
          fire
            ? shots
              ? Math.ceil(fuse) + 's on fuse'
              : 'First shot starts fuse'
            : 3 - shots + ' shots left',
        ]
          .filter(Boolean)
          .join(' · ');
  }
  function finish() {
    done = true;
    if (score === goal) onWin();
    retry.hidden = false;
    updateStatus();
  }
  function shoot() {
    if (done || document.hidden) return;
    shots++;
    const points = targets();
    trace = path();
    flash = 0.26;
    burst = null;
    if (acid) burst = { ...aim };
    let hit: boolean;
    if (acid) hit = points.every((p) => Math.hypot(p.x - aim.x, p.y - aim.y) <= 38);
    else hit = points.every((p) => distanceToSegment(p, trace[0], trace[1]) <= 14);
    if (fire && shots === 1) fuse = 10;
    if (hit) {
      score++;
      if (acid) elapsed = 0;
    }
    if (score === goal || (!fire && shots >= 3)) finish();
    else updateStatus();
  }
  function drawTarget(p: Point) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineWidth = 2;
    ctx.fillStyle = accent;
    ctx.strokeStyle = '#f0f6ff';
    ctx.beginPath();
    if (fire) {
      ctx.fillStyle = '#9e543b';
      ctx.fillRect(-5, 8, 10, 13);
      ctx.fillStyle = accent;
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(25, 1, 6, 11);
      ctx.quadraticCurveTo(-19, 18, -11, -4);
      ctx.quadraticCurveTo(-6, 1, 0, -18);
    } else if (acid) {
      ctx.fillStyle = '#7eae63';
      ctx.fillRect(-3, 2, 6, 14);
      ctx.fillStyle = accent;
      ctx.ellipse(0, 0, 14, 10, 0, Math.PI, 2 * Math.PI);
      ctx.quadraticCurveTo(0, 9, -14, 0);

    } else {
      ctx.moveTo(-12, -12);
      ctx.lineTo(12, -12);
      ctx.lineTo(15, 5);
      ctx.lineTo(0, 15);
      ctx.lineTo(-15, 5);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, 2 * Math.PI);
    ctx.strokeStyle = '#293743';
    ctx.stroke();
    ctx.restore();
  }
  function draw(now: number) {
    const dt = document.hidden ? 0 : clamp((now - last) / 1000, 0, 0.08);
    last = now;
    if (!done) {
      elapsed += dt;
      flash -= dt;
      aim.x = clamp(aim.x + (+keys.has('ArrowRight') - +keys.has('ArrowLeft')) * dt * 195, 6, W - 6);
      aim.y = clamp(aim.y + (+keys.has('ArrowDown') - +keys.has('ArrowUp')) * dt * 195, 18, H - 36);
      if (fire && shots) {
        fuse -= dt;
        if (fuse <= 0) finish();
        else updateStatus();
      }
    }
    ctx.fillStyle = '#102233';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#243b4e';
    ctx.lineWidth = 1;
    for (let y = 20; y < H; y += 28) {
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.lineTo(W - 10, y);
      ctx.stroke();
    }
    for (const x of [8, W - 8]) {
      ctx.fillStyle = '#375064';
      ctx.fillRect(x - 2, 0, 4, H);
    }
    const route = flash > 0 ? trace : path();
    if (!acid) {
      ctx.beginPath();
      ctx.moveTo(route[0].x, route[0].y);
      for (const p of route.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = flash > 0 ? '#fff' : accent;
      ctx.lineWidth = flash > 0 ? 4 : 1.6;
      ctx.setLineDash(flash > 0 ? [] : [5, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!done) for (const p of targets()) drawTarget(p);
    const cursor = acid && flash > 0 && burst ? burst : aim;
    ctx.beginPath();
    ctx.arc(cursor.x, cursor.y, acid ? 38 : 7, 0, 2 * Math.PI);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.fillStyle = '#d8e9ef';
    ctx.beginPath();
    ctx.moveTo(180, 366);
    ctx.lineTo(168, 389);
    ctx.lineTo(192, 389);
    ctx.fill();
    raf = requestAnimationFrame(draw);
  }
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    aim = {
      x: clamp(((e.clientX - r.left) * W) / r.width, 6, W - 6),
      y: clamp(((e.clientY - r.top) * H) / r.height, 12, H - 32),
    };
  };
  canvas.onpointerdown = (e) => {
    point(e);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = point;
  canvas.onpointerup = (e) => {
    point(e);
    shoot();
  };
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (e.key.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        keys.add(e.key);
        if (e.code === 'Space' && !e.repeat) shoot();
      }
    },
    options
  );
  canvas.addEventListener('keyup', (e) => keys.delete(e.key), options);
  canvas.addEventListener('blur', () => keys.clear(), options);
  retry.onclick = () => {
    score = shots = elapsed = fuse = flash = 0;
    done = false;
    retry.hidden = true;
    updateStatus();
    canvas.focus();
  };
  dialog.onclose = () => {
    cancelAnimationFrame(raf);
    abort.abort();
    canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = null;
    retry.onclick = null;
  };
  retry.hidden = true;
  updateStatus();
  dialog.showModal();
  canvas.focus();
  raf = requestAnimationFrame(draw);
}
