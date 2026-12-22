/**
 * Rules of Graveyard Shift with no drawing in them, so bots can play whole runs in node.
 * Metres; +Z runs from the cemetery gate at the back of the yard to the chapel candles at the front.
 */

export const T = {
  startTroops: 6,
  /** Bearer. `reach` is how far the finger may get ahead of him. */
  bearerSpeed: 7.4,
  reach: 2.4,
  /** Light radius with a full lantern: base + grow * sqrt(troops). */
  lightBase: 2.15,
  lightGrow: 0.18,
  lightMax: 3.7,
  /** Share of that radius left when the oil is gone. */
  lightDry: 0.4,
  oilSeconds: 20,
  lampReach: 1.35,
  lampRest: 15,
  /** Seconds in the light that free an ordinary shade, and a heavy one, for a lone bearer. */
  freeSeconds: 1.25,
  heavySeconds: 5.2,
  /** Every troop makes the light work faster. */
  troopPower: 0.013,
  heavyTroops: 4,
  shadeSpeed: 1.1,
  shadeRush: 0.85,
  heavySpeed: 0.62,
  /** Share of its speed a shade keeps in the light. */
  litSpeed: 0.22,
  chaseRange: 2.6,
  touch: 0.55,
  stealRest: 1.5,
  snuffSeconds: 1.1,
  bellHold: 0.7,
  bellSeconds: 2.6,
  gustWarn: 1.7,
  gustBlow: 3.4,
  gustPush: 2.5,
  kingAt: 92,
  kingSpeed: 0.95,
  kingSeconds: 4,
  /** The King only burns while the lantern holds at least this much oil. */
  kingOil: 0.5,
  kingDrain: 2.5,
};

export const YARD = { half: 5.1, far: -14, near: 5.2 };
export const KING_PARTS = 3;
/** How long the dawn (or the dark) plays before the result card. */
export const OUTRO = { won: 3, lost: 1.8 };

interface Spot { x: number; z: number }
/** Headstone positions. The middle column stays open as a path to the gate. */
export const GRAVES: readonly Spot[] = [
  { x: 0.1, z: -2.6 },
  { x: -3.3, z: -12.4 }, { x: -1.3, z: -12.0 }, { x: 1.6, z: -12.3 },
  { x: -4.2, z: -10.2 }, { x: -2.2, z: -9.6 }, { x: 2.1, z: -9.9 }, { x: 4.1, z: -8.9 },
  { x: -3.4, z: -7.0 }, { x: -1.4, z: -6.9 }, { x: 1.5, z: -7.2 }, { x: 3.2, z: -6.5 },
  { x: -4.2, z: -4.6 }, { x: -2.1, z: -4.3 }, { x: 2.3, z: -4.0 },
  { x: -3.4, z: -1.8 }, { x: 4.2, z: -1.7 }, { x: 2.3, z: -1.0 },
];
export const LAMPS: readonly Spot[] = [{ x: -4.7, z: -8.3 }, { x: 4.7, z: -4.4 }, { x: -4.7, z: 0.5 }, { x: 4.7, z: 2.6 }];
export const CANDLES: readonly Spot[] = [-3.8, -1.9, 0, 1.9, 3.8].map(x => ({ x, z: 6.5 }));
export const BELL: Spot = { x: 4.25, z: -11.7 };
const TOMB_RADIUS = 0.36;

/** Shades due at each time. `heavy` ones carry a stolen candle. */
const NIGHT: readonly { at: number; n: number; heavy?: number }[] = [
  { at: 5, n: 1 }, { at: 8, n: 2 }, { at: 12, n: 2 }, { at: 16.5, n: 2 }, { at: 20.5, n: 3 }, { at: 25, n: 4 },
  { at: 30, n: 0, heavy: 1 }, { at: 34, n: 3 }, { at: 39, n: 4 }, { at: 44, n: 3 }, { at: 48.5, n: 4 },
  { at: 54, n: 2, heavy: 1 }, { at: 59.5, n: 4 }, { at: 64, n: 4 }, { at: 69, n: 5 }, { at: 74, n: 0, heavy: 2 },
  { at: 78.5, n: 5 }, { at: 83, n: 5 },
];
const GUSTS = [38, 62, 81];

export const SHADES_MAX = 80;
export const TROOPS_MAX = 60;
export const enum Shade { Stir, Rise, Drift, Snuff }
const STIR = 1.1, RISE = 0.8;

export type RunEvent =
  | 'stir' | 'free' | 'freeHeavy' | 'steal' | 'snuff' | 'relight' | 'lamp' | 'lampLit' | 'bell' | 'gustWarn' | 'gust'
  | 'king' | 'kingBurn' | 'kingWeak' | 'kingHit' | 'kingDown' | 'low' | 'won' | 'lost';

const clamp = (v: number, lo: number, hi: number) => v < lo ? lo : v > hi ? hi : v;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Places round the bearer: a sunflower disc, open in the middle for him. */
const SLOT_X = Float32Array.from({ length: TROOPS_MAX }, (_, i) => 0.32 * Math.sqrt(i + 1.8) * Math.cos(i * GOLDEN));
const SLOT_Z = Float32Array.from({ length: TROOPS_MAX }, (_, i) => 0.5 + 0.32 * Math.sqrt(i + 1.8) * Math.sin(i * GOLDEN));

export class GraveyardRun {
  time = 0;
  state: 'night' | 'won' | 'lost' = 'night';
  outro = 0;

  x = 0; z = 0; vx = 0; vz = 0;
  goalX = 0; goalZ = 0;
  /** The lantern hangs from a pole, so its light trails, overshoots and catches the wind. */
  lightX = 0; lightZ = 0;
  private swingX = 0; private swingZ = 0;
  oil = 1;
  radius = 3;
  power = 1;

  troops = 0;
  readonly sx = new Float32Array(TROOPS_MAX);
  readonly sz = new Float32Array(TROOPS_MAX);
  readonly svx = new Float32Array(TROOPS_MAX);
  readonly svz = new Float32Array(TROOPS_MAX);

  shades = 0;
  readonly hx = new Float32Array(SHADES_MAX);
  readonly hz = new Float32Array(SHADES_MAX);
  readonly hvx = new Float32Array(SHADES_MAX);
  readonly hvz = new Float32Array(SHADES_MAX);
  readonly mode = new Uint8Array(SHADES_MAX);
  readonly heavy = new Uint8Array(SHADES_MAX);
  /** Seconds spent in the current mode. */
  readonly clock = new Float32Array(SHADES_MAX);
  /** 0 red .. 1 free. */
  readonly freed = new Float32Array(SHADES_MAX);
  /** Light falling on it this step, 0..1. */
  readonly lit = new Float32Array(SHADES_MAX);
  readonly rest = new Float32Array(SHADES_MAX);
  readonly phase = new Float32Array(SHADES_MAX);

  readonly lamps = LAMPS.map(() => ({ lit: true, rest: 0 }));
  readonly candles = CANDLES.map(() => true);
  bell = { hold: 0, used: false, left: 0 };
  gust = { dir: 1, warn: 0, blow: 0, next: 0 };
  king = {
    mode: 'away' as 'away' | 'rise' | 'walk' | 'recoil' | 'down',
    x: 0, z: 0, clock: 0, parts: KING_PARTS, hp: 1, lit: 0, burning: false, weak: false, rest: 0, snuff: 0,
  };

  rescued = 0;
  stolen = 0;
  best = 0;
  cause: 'candles' | 'squad' = 'candles';

  private wave = 0;
  private wasLow = false;
  private busy = new Float32Array(GRAVES.length);

  constructor(private emit: (event: RunEvent, x: number, z: number, n: number) => void = () => {}, private random: () => number = Math.random) {
    this.reset();
  }

  reset(random = this.random): void {
    this.random = random;
    this.time = this.outro = 0;
    this.state = 'night';
    this.x = this.goalX = this.lightX = 0;
    this.z = this.goalZ = 0.6;
    this.lightZ = 0.2;
    this.vx = this.vz = this.swingX = this.swingZ = 0;
    this.oil = 1;
    this.shades = this.rescued = this.stolen = this.wave = 0;
    this.wasLow = false;
    this.busy.fill(0);
    for (const lamp of this.lamps) { lamp.lit = true; lamp.rest = 0; }
    this.candles.fill(true);
    this.bell.hold = this.bell.left = 0;
    this.bell.used = false;
    Object.assign(this.gust, { dir: random() < 0.5 ? -1 : 1, warn: 0, blow: 0, next: 0 });
    Object.assign(this.king, { mode: 'away', x: 0, z: YARD.far, clock: 0, parts: KING_PARTS, hp: 1, lit: 0, burning: false, weak: false, rest: 0, snuff: 0 });
    this.troops = 0;
    for (let i = 0; i < Math.round(T.startTroops); i++) this.join(SLOT_X[i], 0.6 + SLOT_Z[i]);
    this.best = this.troops;
    this.measureLight();
    // The lesson: the first grave is straight ahead, so the light already reaches whoever climbs out
    this.dig(0, false);
  }

  /** Finger movement in metres of yard. */
  steer(dx: number, dz: number): void {
    this.goalX += dx;
    this.goalZ += dz;
  }

  get candlesLit(): number {
    let n = 0;
    for (const lit of this.candles) if (lit) n++;
    return n;
  }

  /** How far through the night, 0..1. The King holds the last quarter. */
  get progress(): number {
    if (this.state === 'won') return 1;
    const { mode, parts, hp } = this.king;
    if (mode === 'away') return 0.75 * Math.min(1, this.time / T.kingAt);
    return 0.75 + 0.25 * (1 - (parts - 1 + hp) / KING_PARTS);
  }

  /** Light at a point, 0..1, with a soft edge. */
  lightAt(x: number, z: number): number {
    return 1 - smooth(0.7 * this.radius, this.radius, Math.hypot(x - this.lightX, z - this.lightZ));
  }

  private measureLight(): void {
    const full = Math.min(T.lightMax, T.lightBase + T.lightGrow * Math.sqrt(this.troops));
    // Holds its size for the first half, then closes in faster and faster
    const want = full * (T.lightDry + (1 - T.lightDry) * Math.pow(clamp(this.oil, 0, 1), 0.65));
    this.radius = this.time ? this.radius + (want - this.radius) * 0.12 : want;
    this.power = 1 + T.troopPower * this.troops;
  }

  private join(x: number, z: number): void {
    if (this.troops >= TROOPS_MAX) return;
    const i = this.troops++;
    this.sx[i] = x;
    this.sz[i] = z;
    this.svx[i] = this.svz[i] = 0;
    this.best = Math.max(this.best, this.troops);
  }

  private leave(i: number): void {
    const last = --this.troops;
    this.sx[i] = this.sx[last];
    this.sz[i] = this.sz[last];
    this.svx[i] = this.svx[last];
    this.svz[i] = this.svz[last];
  }

  private addShade(x: number, z: number, heavy: boolean, mode: Shade): number {
    if (this.shades >= SHADES_MAX) return -1;
    const i = this.shades++;
    this.hx[i] = x;
    this.hz[i] = z;
    this.hvx[i] = this.hvz[i] = this.clock[i] = this.freed[i] = this.lit[i] = this.rest[i] = 0;
    this.heavy[i] = heavy ? 1 : 0;
    this.mode[i] = mode;
    this.phase[i] = this.random() * 6.28;
    return i;
  }

  private removeShade(i: number): void {
    const last = --this.shades;
    if (i === last) return;
    for (const a of [this.hx, this.hz, this.hvx, this.hvz, this.mode, this.heavy, this.clock, this.freed, this.lit, this.rest, this.phase]) a[i] = a[last];
  }

  private dig(grave: number, heavy: boolean): void {
    const { x, z } = GRAVES[grave];
    this.busy[grave] = STIR + RISE + 1;
    if (this.addShade(x, z, heavy, Shade.Stir) >= 0) this.emit('stir', x, z, heavy ? 1 : 0);
  }

  /** Opens `n` neighbouring graves around one on the given side, never right under the squad. */
  private openGraves(n: number, side: number, heavies: number): void {
    let anchor = -1, best = -Infinity;
    for (let i = 1; i < GRAVES.length; i++) {
      const g = GRAVES[i];
      if (this.busy[i] > 0) continue;
      const away = Math.hypot(g.x - this.x, g.z - this.z);
      const score = this.random() * 5 + (g.x * side > 0 ? 6 : 0) - (away < 3.6 ? 12 : 0) - (heavies && g.z > -6 ? 8 : 0);
      if (score > best) { best = score; anchor = i; }
    }
    for (; n > 0 && anchor >= 0; n--) {
      this.dig(anchor, heavies-- > 0);
      const from = GRAVES[anchor];
      anchor = -1;
      let near = Infinity;
      for (let i = 1; i < GRAVES.length; i++) {
        if (this.busy[i] > 0) continue;
        const d = Math.hypot(GRAVES[i].x - from.x, GRAVES[i].z - from.z);
        if (d < near) { near = d; anchor = i; }
      }
    }
  }

  private schedule(dt: number): void {
    for (let i = 0; i < this.busy.length; i++) this.busy[i] -= dt;
    const due = NIGHT[this.wave];
    if (due && this.time >= due.at) {
      this.wave++;
      const side = this.random() < 0.5 ? -1 : 1;
      const heavies = due.heavy ?? 0;
      // Big groups split left and right: that is the choice
      const first = due.n >= 4 ? Math.ceil(due.n / 2) : due.n;
      if (first) this.openGraves(first, side, 0);
      if (due.n > first) this.openGraves(due.n - first, -side, 0);
      for (let i = 0; i < heavies; i++) this.openGraves(1, i ? side : -side, 1);
    }
    const gust = this.gust;
    if (gust.next < GUSTS.length && this.time >= GUSTS[gust.next]) {
      gust.next++;
      this.startGust();
    }
    if (this.king.mode === 'away' && this.time >= T.kingAt && (this.shades <= 3 || this.time > T.kingAt + 9)) this.raiseKing();
  }

  private startGust(): void {
    this.gust.dir = -this.gust.dir;
    this.gust.warn = T.gustWarn;
    this.emit('gustWarn', this.x, this.z, this.gust.dir);
  }

  update(dt: number): void {
    this.time += dt;
    if (this.state !== 'night') {
      this.outro += dt;
      this.moveBearer(dt);
      this.moveSquad(dt);
      this.measureLight();
      return;
    }
    this.schedule(dt);
    this.moveBearer(dt);
    this.burnOil(dt);
    this.measureLight();
    this.moveSquad(dt);
    this.moveShades(dt);
    this.moveKing(dt);
    if (this.state !== 'night') return;
    if (!this.candlesLit) this.lose('candles');
  }

  private moveBearer(dt: number): void {
    const { half, far, near } = YARD;
    let dx = this.goalX - this.x, dz = this.goalZ - this.z;
    const ahead = Math.hypot(dx, dz);
    if (ahead > T.reach) { dx *= T.reach / ahead; dz *= T.reach / ahead; }
    this.goalX = clamp(this.x + dx, -half, half);
    this.goalZ = clamp(this.z + dz, far, near);
    let vx = (this.goalX - this.x) * 13, vz = (this.goalZ - this.z) * 13;
    const speed = Math.hypot(vx, vz);
    if (speed > T.bearerSpeed) { vx *= T.bearerSpeed / speed; vz *= T.bearerSpeed / speed; }
    const ease = Math.min(1, dt * 20);
    this.vx += (vx - this.vx) * ease;
    this.vz += (vz - this.vz) * ease;
    let x = this.x + this.vx * dt, z = this.z + this.vz * dt;
    // Slide round the headstones
    for (const g of GRAVES) {
      const ox = x - g.x, oz = z - (g.z - 0.5), d = Math.hypot(ox, oz), min = TOMB_RADIUS + 0.24;
      if (d >= min || d < 1e-4) continue;
      x = g.x + ox / d * min;
      z = g.z - 0.5 + oz / d * min;
    }
    this.x = clamp(x, -half, half);
    this.z = clamp(z, far, near);

    const gust = this.gust;
    let push = 0;
    if (gust.warn > 0) {
      gust.warn -= dt;
      if (gust.warn <= 0) {
        gust.blow = T.gustBlow;
        this.emit('gust', this.x, this.z, gust.dir);
      }
    } else if (gust.blow > 0) {
      gust.blow -= dt;
      const t = 1 - gust.blow / T.gustBlow;
      push = gust.dir * T.gustPush * Math.sin(Math.PI * clamp(t, 0, 1)) * (0.85 + 0.15 * Math.sin(this.time * 9));
    }
    const wantX = this.x + push, wantZ = this.z - 0.45;
    this.swingX += ((wantX - this.lightX) * 90 - this.swingX * 13) * dt;
    this.swingZ += ((wantZ - this.lightZ) * 90 - this.swingZ * 13) * dt;
    this.lightX += this.swingX * dt;
    this.lightZ += this.swingZ * dt;
  }

  private burnOil(dt: number): void {
    const { king, bell } = this;
    const drain = (king.lit > 0.15 && king.mode === 'walk' ? T.kingDrain : 1) * (this.gust.blow > 0 ? 1.4 : 1);
    if (bell.left > 0) this.oil = Math.min(1, this.oil + dt * 2);
    else this.oil = Math.max(0, this.oil - dt * drain / T.oilSeconds);
    for (let i = 0; i < LAMPS.length; i++) {
      const lamp = this.lamps[i];
      if (!lamp.lit) {
        lamp.rest -= dt;
        if (lamp.rest <= 0) { lamp.lit = true; this.emit('lampLit', LAMPS[i].x, LAMPS[i].z, i); }
      } else if (this.oil < 0.9 && Math.hypot(this.x - LAMPS[i].x, this.z - LAMPS[i].z) < T.lampReach) {
        this.oil = 1;
        lamp.lit = false;
        lamp.rest = T.lampRest;
        this.emit('lamp', LAMPS[i].x, LAMPS[i].z, i);
      }
    }
    const low = this.oil < 0.3;
    if (low && !this.wasLow) this.emit('low', this.x, this.z, 0);
    this.wasLow = low;

    if (bell.left > 0) bell.left -= dt;
    if (bell.used) return;
    const near = Math.hypot(this.x - BELL.x, this.z - BELL.z) < 1.4;
    bell.hold = clamp(bell.hold + (near ? dt : -dt * 2), 0, T.bellHold);
    if (bell.hold < T.bellHold) return;
    bell.used = true;
    bell.left = T.bellSeconds;
    this.lamps.forEach((lamp) => { lamp.lit = true; lamp.rest = 0; });
    if (this.king.mode === 'walk') this.king.hp = Math.max(0.05, this.king.hp - 0.5);
    this.emit('bell', BELL.x, BELL.z, 0);
  }

  private moveSquad(dt: number): void {
    const ease = Math.min(1, dt * 12);
    for (let i = 0; i < this.troops; i++) {
      let vx = (this.x + SLOT_X[i] - this.sx[i]) * 7, vz = (this.z + SLOT_Z[i] - this.sz[i]) * 7;
      const speed = Math.sqrt(vx * vx + vz * vz);
      if (speed > 8) { vx *= 8 / speed; vz *= 8 / speed; }
      this.svx[i] += (vx - this.svx[i]) * ease;
      this.svz[i] += (vz - this.svz[i]) * ease;
      let x = this.sx[i] + this.svx[i] * dt, z = this.sz[i] + this.svz[i] * dt;
      for (const g of GRAVES) {
        const ox = x - g.x, oz = z - (g.z - 0.5), d2 = ox * ox + oz * oz;
        if (d2 >= TOMB_RADIUS * TOMB_RADIUS || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        x = g.x + ox / d * TOMB_RADIUS;
        z = g.z - 0.5 + oz / d * TOMB_RADIUS;
      }
      this.sx[i] = clamp(x, -YARD.half - 0.4, YARD.half + 0.4);
      this.sz[i] = Math.min(z, YARD.near + 0.7);
    }
  }

  /** Index of the closest troop within `range`, or -1. */
  private troopNear(x: number, z: number, range: number): number {
    let best = -1, near = range * range;
    for (let i = 0; i < this.troops; i++) {
      const dx = this.sx[i] - x, dz = this.sz[i] - z, d = dx * dx + dz * dz;
      if (d < near) { near = d; best = i; }
    }
    return best;
  }

  private candleNear(x: number): number {
    let best = -1, near = Infinity;
    for (let i = 0; i < CANDLES.length; i++) {
      const d = Math.abs(CANDLES[i].x - x);
      if (this.candles[i] && d < near) { near = d; best = i; }
    }
    return best;
  }

  private steal(from: number, x: number, z: number): void {
    const sx = this.sx[from], sz = this.sz[from];
    this.leave(from);
    this.stolen++;
    // Thrown clear of the squad, so one touch is one soldier and he can be won back
    const d = Math.hypot(sx - this.x, sz - this.z) || 1;
    const i = this.addShade(
      clamp(sx + (sx - this.x) / d * 1.6, -YARD.half, YARD.half),
      clamp(sz + (sz - this.z) / d * 1.6, YARD.far, YARD.near - 0.6), false, Shade.Rise);
    if (i >= 0) this.rest[i] = T.stealRest + 0.6;
    this.emit('steal', x, z, 1);
  }

  private snuffCandle(i: number): void {
    this.candles[i] = false;
    this.emit('snuff', CANDLES[i].x, CANDLES[i].z, i);
  }

  private moveShades(dt: number): void {
    const pace = T.shadeSpeed + T.shadeRush * Math.min(1, this.time / T.kingAt);
    const bright = this.bell.left > 0;
    const ease = Math.min(1, dt * 5);
    for (let i = this.shades - 1; i >= 0; i--) {
      this.clock[i] += dt;
      const heavy = this.heavy[i] === 1;
      if (this.mode[i] === Shade.Stir) {
        if (this.clock[i] >= STIR) { this.mode[i] = Shade.Rise; this.clock[i] = 0; }
        continue;
      }
      const x = this.hx[i], z = this.hz[i];
      let light = this.lightAt(x, z);
      if (bright) light = 1;
      this.lit[i] = light;
      this.rest[i] -= dt;
      if (light > 0.08) {
        const need = bright && !heavy ? 0.6 : heavy ? T.heavySeconds : T.freeSeconds;
        this.freed[i] += dt * light * (bright && !heavy ? 1 : this.power) / need;
        if (this.freed[i] >= 1) {
          const n = heavy ? Math.round(T.heavyTroops) : 1;
          this.removeShade(i);
          this.rescued += n;
          for (let k = 0; k < n; k++) this.join(x + 0.4 * Math.cos(k * 2.4) * (n > 1 ? 1 : 0), z + 0.4 * Math.sin(k * 2.4) * (n > 1 ? 1 : 0));
          this.emit(heavy ? 'freeHeavy' : 'free', x, z, n);
          if (heavy) {
            // The candle it was carrying goes back where it belongs
            const out = this.candles.indexOf(false);
            if (out >= 0) { this.candles[out] = true; this.emit('relight', CANDLES[out].x, CANDLES[out].z, out); }
          }
          continue;
        }
      } else this.freed[i] = Math.max(0, this.freed[i] - dt * 0.12);

      if (this.mode[i] === Shade.Rise) {
        if (this.clock[i] >= RISE) { this.mode[i] = Shade.Drift; this.clock[i] = 0; }
        continue;
      }

      const candle = this.candleNear(x);
      if (candle < 0) continue;
      if (this.mode[i] === Shade.Snuff) {
        // Light on its back breaks its concentration
        if (light > 0.08 || !this.candles[candle] || Math.abs(CANDLES[candle].x - x) > 0.9) {
          this.mode[i] = Shade.Drift;
          this.clock[i] = 0;
        } else if (this.clock[i] >= T.snuffSeconds) {
          this.snuffCandle(candle);
          this.removeShade(i);
        }
        continue;
      }

      const target = CANDLES[candle];
      let tx = target.x + 0.9 * Math.sin(this.time * 1.3 + this.phase[i]) * clamp((4 - z) / 6, 0, 1);
      let tz = target.z - 0.55;
      let speed = heavy ? T.heavySpeed : pace;
      const range = light > 0.08 || this.rest[i] > 0 ? 0 : heavy ? 0.85 : T.touch;
      if (range) {
        const prey = this.troopNear(x, z, T.chaseRange);
        if (prey >= 0) {
          tx = this.sx[prey];
          tz = this.sz[prey];
          speed *= 1.25;
          if (Math.hypot(tx - x, tz - z) < range) {
            this.steal(prey, x, z);
            this.rest[i] = T.stealRest;
          }
        } else if (!this.troops && Math.hypot(this.x - x, this.z - z) < range + 0.15) {
          this.lose('squad');
          return;
        }
      }
      if (light > 0.08) speed *= heavy ? 0.5 : T.litSpeed + (1 - T.litSpeed) * (1 - light) * 0.6;
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1;
      this.hvx[i] += (dx / d * speed - this.hvx[i]) * ease;
      this.hvz[i] += (dz / d * speed - this.hvz[i]) * ease;
      this.hx[i] = clamp(x + this.hvx[i] * dt, -YARD.half - 0.3, YARD.half + 0.3);
      this.hz[i] = z + this.hvz[i] * dt;
      if (z > target.z - 1 && Math.abs(target.x - x) < 0.5) { this.mode[i] = Shade.Snuff; this.clock[i] = 0; }
    }
  }

  private raiseKing(): void {
    const { king } = this;
    Object.assign(king, { mode: 'rise', x: 0, z: -12.6, clock: 0 });
    // A fair start: every lamp is burning when he arrives
    this.lamps.forEach((lamp) => { lamp.lit = true; lamp.rest = 0; });
    this.emit('king', king.x, king.z, 0);
  }

  private moveKing(dt: number): void {
    const { king } = this;
    if (king.mode === 'away' || king.mode === 'down') return;
    king.clock += dt;
    king.rest -= dt;
    if (king.mode === 'rise') {
      if (king.clock > 2.4) { king.mode = 'walk'; king.clock = 0; }
      return;
    }
    if (king.mode === 'recoil') {
      if (king.clock < 1.7) return;
      king.x = (this.random() < 0.5 ? -1 : 1) * (1.4 + this.random() * 1.6);
      king.z = -12.6;
      king.hp = 1;
      king.mode = 'walk';
      king.clock = 0;
      if (king.parts === 1) this.startGust();
      return;
    }
    king.lit = this.bell.left > 0 ? 1 : 1 - smooth(this.radius * 0.8, this.radius + 0.7, Math.hypot(king.x - this.lightX, king.z - this.lightZ));
    const burning = king.lit > 0.15 && (this.oil >= T.kingOil || this.bell.left > 0);
    const weak = king.lit > 0.15 && !burning;
    if (burning && !king.burning) this.emit('kingBurn', king.x, king.z, 0);
    if (weak && !king.weak) this.emit('kingWeak', king.x, king.z, 0);
    king.burning = burning;
    king.weak = weak;
    const candle = this.candleNear(king.x);
    if (burning) {
      // He backs away from it, so press forward
      king.z = Math.max(YARD.far + 0.6, king.z - 0.55 * dt);
      king.hp -= dt * (0.4 + 0.6 * king.lit) * this.power / T.kingSeconds;
      king.snuff = 0;
      if (king.hp > 0) return;
      king.parts--;
      king.burning = false;
      king.lit = 0;
      king.clock = 0;
      if (!king.parts) {
        king.mode = 'down';
        king.hp = 0;
        this.emit('kingDown', king.x, king.z, 0);
        this.win();
        return;
      }
      king.mode = 'recoil';
      this.emit('kingHit', king.x, king.z, king.parts);
      const calls = king.parts === 2 ? 4 : 6;
      this.openGraves(calls / 2, -1, 0);
      this.openGraves(calls / 2, 1, 0);
      return;
    }
    const speed = T.kingSpeed * (1 + 0.12 * (KING_PARTS - king.parts));
    if (candle >= 0) {
      const dx = CANDLES[candle].x - king.x, dz = CANDLES[candle].z - 1.1 - king.z, d = Math.hypot(dx, dz);
      if (d > 0.2) { king.x += dx / d * speed * dt; king.z += dz / d * speed * dt; king.snuff = 0; }
      else if ((king.snuff += dt) > 1.6) { king.snuff = 0; this.snuffCandle(candle); }
    }
    if (king.rest <= 0) {
      const prey = this.troopNear(king.x, king.z, 1.15);
      if (prey >= 0) {
        this.steal(prey, king.x, king.z);
        const second = this.troopNear(king.x, king.z, 1.4);
        if (second >= 0) this.steal(second, king.x, king.z);
        king.rest = 1.1;
      }
    }
  }

  private win(): void {
    this.state = 'won';
    // Dawn frees everyone still in the yard
    for (let i = this.shades - 1; i >= 0; i--) {
      if (this.mode[i] !== Shade.Stir) {
        this.rescued++;
        this.join(this.hx[i], this.hz[i]);
      }
      this.removeShade(i);
    }
    this.emit('won', this.x, this.z, 0);
  }

  private lose(cause: 'candles' | 'squad'): void {
    this.state = 'lost';
    this.cause = cause;
    this.emit('lost', this.x, this.z, 0);
  }
}
