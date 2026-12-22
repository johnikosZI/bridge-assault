/**
 * Rules and course for Colossus Climb. Nothing here draws or plays a sound, so a bot can climb whole
 * runs in Node (tests/climb.test.mjs). Positions are (x, h): metres across the giant's body and
 * metres climbed along it.
 */

export const T = {
  startTroops: 12,
  climbSpeed: 3.5,
  /** Extra speed by the time the squad reaches the crown. */
  speedGain: 0.9,
  /** Metres steered per screen-width of drag. */
  dragMetres: 12,
  keySpeed: 9,
  /** Seconds a hand's shadow is on the body before it lands. */
  swatWarn: 1.75,
  swatWarnCrown: 1.4,
  rockWarn: 1.4,
  rockSpeed: 24,
  plateWarn: 1.4,
  shakeWarn: 2.1,
  shakeTime: 2.4,
  /** Share of the climbers off the chain thrown by each jolt, and seconds between jolts. */
  joltLoss: 0.13,
  joltEvery: 0.3,
  /** Chance that a climber who is hit keeps hold. */
  swatGrip: 0.34,
  rockGrip: 0.3,
  plateGrip: 0.12,
  /** Seconds over a rune to break it, and seconds the giant then reels. */
  runeTime: 0.6,
  staggerTime: 2.6,
  staggerSpeed: 1.45,
  crownHp: 150,
  /** Damage each rune broken on the way up has already done to the crown. */
  runeCrownDamage: 13,
  crownBaseRate: 1.2,
  crownRatePerTroop: 0.17,
  /** Seconds at the crown before the gale starts plucking climbers off. */
  galeAfter: 24,
  galeEvery: 1.3,
};

/** The squad's centre stays this close to the middle of the climb. */
export const TRACK = 4.6;
export const START_H = 5;
export const CROWN_H = 385;
/** A ridge of fins splits the giant's back into two routes. */
export const FORK_FROM = 206;
export const FORK_TO = 260;
export const CAP = 110;
export const CHAIN_REACH = 1.55;
export const LOCKS = [-3.4, 0, 3.4] as const;
const FORK_INNER = 1.9;
const RUNE_REACH = 1.8;
const LEDGE_REACH = 1.7;
const ROCK_REACH = 1.35;

export type Zone = 'left' | 'centre' | 'right';
type Side = -1 | 1;

type Beat =
  | { kind: 'recruit'; at: number; x: number; n: number }
  | { kind: 'rock'; at: number; x: number }
  | { kind: 'rune'; at: number; x: number }
  | { kind: 'plate'; at: number; x: number; w: number }
  | { kind: 'swat'; at: number; zone: Zone }
  /** `at` is where the chain starts. The giant winds up once the squad is a little way along it. */
  | { kind: 'shake'; at: number; x: number; length: number };

/**
 * Each stretch may be mirrored, so a second try is familiar but cannot be steered from memory.
 * One new idea at a time up the leg, then combinations.
 */
const COURSE: Beat[][] = [
  // Shin: a ledge, a falling rock, a rune, the first hand
  [
    { kind: 'recruit', at: 16, x: -2.6, n: 6 },
    { kind: 'rock', at: 20, x: -2.6 },
    { kind: 'recruit', at: 32, x: 2.6, n: 6 },
    { kind: 'rune', at: 43, x: -2.6 },
    { kind: 'swat', at: 57, zone: 'left' },
    { kind: 'recruit', at: 71, x: 2.8, n: 7 },
    { kind: 'plate', at: 81, x: 2.9, w: 4 },
    { kind: 'recruit', at: 83, x: -2.8, n: 7 },
  ],
  // Thigh: the first shake
  [
    { kind: 'shake', at: 92, x: 3, length: 25 },
    { kind: 'recruit', at: 126, x: -3, n: 8 },
    { kind: 'swat', at: 121, zone: 'right' },
    { kind: 'plate', at: 138, x: -2.7, w: 4.4 },
    { kind: 'rune', at: 140, x: 2.8 },
    { kind: 'rock', at: 153, x: -3 },
    { kind: 'rock', at: 158, x: 3 },
    { kind: 'swat', at: 166, zone: 'centre' },
    { kind: 'recruit', at: 181, x: 3, n: 8 },
  ],
  // Back: the bold side is quicker and holds a rune and twice the recruits. The other is quiet.
  [
    { kind: 'recruit', at: 214, x: -3.9, n: 9 },
    { kind: 'plate', at: 214, x: -1.55, w: 2.5 },
    { kind: 'plate', at: 228, x: -4.7, w: 2.6 },
    { kind: 'recruit', at: 228, x: -2, n: 9 },
    { kind: 'plate', at: 242, x: -1.55, w: 2.5 },
    { kind: 'recruit', at: 242, x: -4, n: 9 },
    { kind: 'rune', at: 254, x: -2.4 },
    { kind: 'recruit', at: 228, x: 3.2, n: 7 },
    { kind: 'rock', at: 234, x: 2.1 },
  ],
  // Shoulders
  [
    { kind: 'shake', at: 264, x: -3, length: 27 },
    { kind: 'swat', at: 290, zone: 'left' },
    { kind: 'recruit', at: 303, x: 2.9, n: 8 },
    { kind: 'swat', at: 303, zone: 'right' },
    { kind: 'plate', at: 320, x: 4, w: 2.8 },
    { kind: 'plate', at: 320, x: -4, w: 2.8 },
    { kind: 'rune', at: 322, x: 0 },
    { kind: 'recruit', at: 331, x: -3, n: 9 },
  ],
  // Nape
  [
    { kind: 'shake', at: 336, x: 2.8, length: 26 },
    { kind: 'swat', at: 360, zone: 'centre' },
    { kind: 'rock', at: 366, x: 3 },
    { kind: 'recruit', at: 376, x: -3, n: 10 },
  ],
];
export const RUNES = COURSE.flat().filter(beat => beat.kind === 'rune').length;

export interface Ledge { x: number; h: number; n: number; taken: boolean }
export interface Rune { x: number; h: number; charge: number; broken: boolean }
/** `t` counts up from the moment it starts to rattle; it is open once `t` passes `plateWarn`. */
export interface Plate { x: number; h: number; w: number; length: number; t: number; open: boolean }
export interface Chain { x: number; h: number; length: number; done: boolean }
export interface Swat { active: boolean; zone: Zone; t: number; warn: number; landed: boolean }
export interface Rock { active: boolean; x: number; h: number; t: number; falling: boolean; landed: number }

export type ClimbEvent =
  | 'recruit' | 'fall' | 'grip' | 'swatWarn' | 'slam' | 'rockWarn' | 'rockFall' | 'rockHit' | 'rune' | 'plateWarn' | 'plateOpen'
  | 'shakeWarn' | 'shake' | 'jolt' | 'shakeEnd' | 'fork' | 'crown' | 'lock' | 'gale' | 'topple' | 'lost';

export type Listener = (event: ClimbEvent, x: number, h: number, n: number) => void;

const PLATE_LENGTH = 4.6;
const SWAT_REST = 0.55;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Sunflower directions: an even spread at any count, filled from the middle out. */
const SLOT_X = Float32Array.from({ length: CAP }, (_, i) => Math.sqrt(i + 0.5) * Math.cos(i * GOLDEN));
const SLOT_H = Float32Array.from({ length: CAP }, (_, i) => Math.sqrt(i + 0.5) * Math.sin(i * GOLDEN));

export function zoneCovers(zone: Zone, x: number): boolean {
  return zone === 'left' ? x < -0.2 : zone === 'right' ? x > 0.2 : Math.abs(x) < 2;
}

export class ClimbRun {
  phase: 'climb' | 'crown' | 'won' | 'lost' = 'climb';
  time = 0;
  h = START_H;
  x = 0;
  speed = 0;
  count = 0;
  /** Seconds the giant still reels from a broken rune. */
  stagger = 0;
  runesBroken = 0;
  dodges = 0;
  peak = 0;

  // Every climber hangs at a real position, so exactly those a hazard touches fall
  readonly px = new Float32Array(CAP);
  readonly ph = new Float32Array(CAP);
  private readonly safe = new Float32Array(CAP);
  /** Half-size of the squad. */
  rx = 1;
  ry = 1;

  ledges: Ledge[] = [];
  runes: Rune[] = [];
  plates: Plate[] = [];
  chains: Chain[] = [];
  readonly swats: Swat[] = Array.from({ length: 2 }, () => ({ active: false, zone: 'left', t: 0, warn: 1, landed: false }));
  readonly rocks: Rock[] = Array.from({ length: 4 }, () => ({ active: false, x: 0, h: 0, t: 0, falling: false, landed: 0 }));
  /** Seconds since the giant began to wind up a shake, or -1. */
  shakeT = -1;
  chain: Chain | null = null;
  /** The squad has hold of the chain. */
  gripped = false;
  /** Which side of the back is the quick, dangerous one, and which side the squad took (0: neither yet). */
  bold: Side = -1;
  route: Side | 0 = 0;

  crownHp = 0;
  crownT = 0;
  lock = 1;
  /** The squad is on the lit lock and pulling at it. */
  hauling = false;

  private swatBeats: Array<{ at: number; zone: Zone }> = [];
  private rockBeats: Array<{ at: number; x: number }> = [];
  private nextSwat = 0;
  private nextRock = 0;
  private jolt = 0;
  private gale = 0;
  private crownSwat = 0;

  constructor(private emit: Listener = () => {}, private random: () => number = Math.random) {
    this.reset();
  }

  reset(random = this.random): void {
    this.random = random;
    this.phase = 'climb';
    this.time = this.speed = this.stagger = this.runesBroken = this.dodges = 0;
    this.h = START_H;
    this.x = 0;
    this.count = this.peak = 0;
    this.shakeT = -1;
    this.chain = null;
    this.gripped = this.hauling = false;
    this.route = 0;
    this.crownHp = T.crownHp;
    this.crownT = this.jolt = this.gale = this.crownSwat = 0;
    this.lock = 1;
    this.nextSwat = this.nextRock = 0;
    for (const s of this.swats) s.active = false;
    for (const r of this.rocks) r.active = false;
    this.ledges = [];
    this.runes = [];
    this.plates = [];
    this.chains = [];
    this.swatBeats = [];
    this.rockBeats = [];
    COURSE.forEach((stretch, index) => {
      const side: Side = this.random() < 0.5 ? -1 : 1;
      if (index === 2) this.bold = side === 1 ? -1 : 1;
      for (const beat of stretch) {
        switch (beat.kind) {
          case 'recruit': this.ledges.push({ x: beat.x * side, h: beat.at, n: beat.n, taken: false }); break;
          case 'rune': this.runes.push({ x: beat.x * side, h: beat.at, charge: 0, broken: false }); break;
          case 'plate': this.plates.push({ x: beat.x * side, h: beat.at, w: beat.w, length: PLATE_LENGTH, t: -1, open: false }); break;
          case 'shake': this.chains.push({ x: beat.x * side, h: beat.at, length: beat.length, done: false }); break;
          case 'rock': this.rockBeats.push({ at: beat.at, x: beat.x * side }); break;
          case 'swat':
            this.swatBeats.push({ at: beat.at, zone: beat.zone === 'centre' || side === 1 ? beat.zone : beat.zone === 'left' ? 'right' : 'left' });
        }
      }
    });
    this.swatBeats.sort((a, b) => a.at - b.at);
    this.rockBeats.sort((a, b) => a.at - b.at);
    this.shape(1);
    this.join(Math.round(T.startTroops));
  }

  get progress(): number {
    if (this.phase === 'won') return 1;
    return (this.h - START_H) / (CROWN_H - START_H) * 0.88
      + (this.phase === 'crown' ? 0.12 * (1 - this.crownHp / T.crownHp) : 0);
  }

  // -- squad ----------------------------------------------------------------

  /** Squeezes the squad narrow on a chain or between the fins, and lets it spread again on open bronze. */
  private shape(ease: number): void {
    const n = Math.max(1, this.count);
    const fins = this.route !== 0 && this.h < FORK_TO + 2;
    let rx = Math.min(2.5, 0.3 * Math.sqrt(n) + 0.35);
    const area = rx * Math.min(3.3, 0.36 * Math.sqrt(n) + 0.4);
    if (this.gripped) rx = Math.min(rx, 0.85);
    else if (fins) rx = Math.min(rx, 1.05);
    this.rx += (rx - this.rx) * ease;
    this.ry += (Math.min(fins ? 3 : 4.4, area / rx) - this.ry) * ease;
  }

  private join(n: number, x = this.x, h = this.h): number {
    const added = Math.min(n, CAP - this.count);
    for (let k = 0; k < added; k++) {
      const i = this.count++;
      this.px[i] = x + (k % 4 - 1.5) * 0.4;
      this.ph[i] = h + Math.floor(k / 4) * 0.4;
      this.safe[i] = 0.6;
    }
    this.peak = Math.max(this.peak, this.count);
    return added;
  }

  private drop(i: number): void {
    this.emit('fall', this.px[i], this.ph[i], 1);
    const last = --this.count;
    this.px[i] = this.px[last];
    this.ph[i] = this.ph[last];
    this.safe[i] = this.safe[last];
  }

  /** A hazard touches climber `i`: they fall, or keep hold and cannot be hit again for a moment. */
  private hit(i: number, grip: number): boolean {
    if (this.safe[i] > 0) return false;
    if (this.random() < grip) {
      this.safe[i] = 1.1;
      return false;
    }
    this.drop(i);
    return true;
  }

  // -- step -----------------------------------------------------------------

  /** One simulation step. `steer` is metres to move sideways. */
  step(dt: number, steer: number): void {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.time += dt;
    this.stagger = Math.max(0, this.stagger - dt);
    this.move(dt, steer);
    this.stepShake(dt);
    this.stepPlates(dt);
    this.stepRocks(dt);
    this.stepSwats(dt);
    this.stepPickups(dt);
    if (this.phase === 'crown') this.stepCrown(dt);
    if (this.count === 0) {
      this.phase = 'lost';
      this.emit('lost', this.x, this.h, 0);
    }
  }

  private move(dt: number, steer: number): void {
    this.x = Math.max(-TRACK, Math.min(TRACK, this.x + steer));
    const shaking = this.shakeT >= T.shakeWarn;
    const pull = this.shakeT >= 0 && this.chain && Math.abs(this.x - this.chain.x) < CHAIN_REACH;
    this.gripped = Boolean(pull);
    // Off the chain the body rolls out from under the squad
    if (shaking && !pull) this.x = Math.max(-TRACK, Math.min(TRACK, this.x + Math.sin(this.time * 7) * 5 * dt));

    if (this.h >= FORK_FROM && this.h < FORK_TO) {
      if (!this.route) {
        this.route = this.x === 0 ? this.bold : this.x < 0 ? -1 : 1;
        this.emit('fork', this.x, this.h, this.route === this.bold ? 1 : 0);
      }
      const inner = this.x * this.route;
      if (inner < FORK_INNER) this.x = this.route * Math.min(FORK_INNER, inner + 12 * dt);
    }

    let want = this.phase === 'crown' ? 0 : T.climbSpeed + T.speedGain * (this.h / CROWN_H);
    if (this.stagger > 0) want *= T.staggerSpeed;
    else if (this.shakeT >= 0) want *= shaking ? 0.1 : 0.72;
    if (this.route && this.h < FORK_TO) want *= this.route === this.bold ? 1.3 : 0.92;
    this.speed += (want - this.speed) * Math.min(1, dt * 5);
    this.h = Math.min(CROWN_H, this.h + this.speed * dt);
    if (this.phase === 'climb' && this.h >= CROWN_H) {
      this.phase = 'crown';
      this.speed = 0;
      this.crownHp = T.crownHp - this.runesBroken * T.runeCrownDamage;
      this.crownSwat = 2.2;
      for (const s of this.swats) s.active = false;
      for (const r of this.rocks) r.active = false;
      this.emit('crown', this.x, this.h, 0);
    }

    this.shape(Math.min(1, dt * 7));
    const ease = Math.min(1, dt * 9);
    const fill = 1 / Math.sqrt(Math.max(1, this.count));
    for (let i = 0; i < this.count; i++) {
      this.safe[i] = Math.max(0, this.safe[i] - dt);
      this.px[i] += (this.x + this.rx * fill * SLOT_X[i] - this.px[i]) * ease;
      this.ph[i] += this.speed * dt + (this.h + this.ry * fill * SLOT_H[i] - this.ph[i]) * ease;
    }
  }

  private stepShake(dt: number): void {
    if (this.shakeT < 0) {
      const next = this.chains.find(c => !c.done);
      if (!next || this.h < next.h + 3) return;
      next.done = true;
      // A rune broken just before leaves it too dazed to try
      if (this.stagger > 0) return;
      this.chain = next;
      this.shakeT = 0;
      this.jolt = 0;
      this.emit('shakeWarn', next.x, this.h, 0);
      return;
    }
    const before = this.shakeT;
    this.shakeT += dt;
    if (before < T.shakeWarn && this.shakeT >= T.shakeWarn) this.emit('shake', this.x, this.h, 0);
    if (this.shakeT < T.shakeWarn) return;
    if (this.shakeT >= T.shakeWarn + T.shakeTime) {
      this.shakeT = -1;
      if (this.gripped) this.dodges++;
      this.emit('shakeEnd', this.x, this.h, this.gripped ? 1 : 0);
      this.chain = null;
      return;
    }
    this.jolt -= dt;
    if (this.jolt > 0 || this.gripped) return;
    this.jolt = T.joltEvery;
    const lost = Math.min(this.count, Math.max(1, Math.round(this.count * T.joltLoss)));
    for (let k = 0; k < lost; k++) this.drop(Math.floor(this.random() * this.count));
    this.emit('jolt', this.x, this.h, lost);
  }

  private stepPlates(dt: number): void {
    for (const p of this.plates) {
      if (p.t < 0) {
        // Rattles early enough that it is open for a moment before the front rank arrives
        const lead = this.speed * (T.plateWarn + 0.25) + this.ry + p.length / 2;
        if (this.h + lead < p.h) continue;
        p.t = 0;
        this.emit('plateWarn', p.x, p.h, 0);
      }
      p.t += dt;
      if (p.t < T.plateWarn) continue;
      if (!p.open) {
        p.open = true;
        this.emit('plateOpen', p.x, p.h, 0);
      }
      if (this.h - this.ry > p.h + p.length) continue;
      for (let i = this.count - 1; i >= 0; i--) {
        if (Math.abs(this.px[i] - p.x) < p.w / 2 - 0.15 && Math.abs(this.ph[i] - p.h) < p.length / 2 - 0.2) this.hit(i, T.plateGrip);
      }
    }
  }

  private stepRocks(dt: number): void {
    const beat = this.rockBeats[this.nextRock];
    if (beat && this.h >= beat.at && this.phase === 'climb') {
      this.nextRock++;
      const rock = this.rocks.find(r => !r.active);
      // Rocks on the route not taken are never seen
      const missed = this.route && this.h < FORK_TO && Math.sign(beat.x) !== this.route;
      if (rock && !missed && this.stagger <= 0) {
        rock.active = true;
        rock.falling = false;
        rock.x = beat.x;
        rock.t = rock.landed = 0;
        this.emit('rockWarn', beat.x, this.h, 0);
      }
    }
    for (const r of this.rocks) {
      if (!r.active) continue;
      r.t += dt;
      if (!r.falling) {
        r.h = this.h + 27;
        if (r.t < T.rockWarn) continue;
        r.falling = true;
        this.emit('rockFall', r.x, r.h, 0);
      }
      r.h -= T.rockSpeed * dt;
      for (let i = this.count - 1; i >= 0; i--) {
        if (Math.abs(this.px[i] - r.x) < ROCK_REACH && Math.abs(this.ph[i] - r.h) < 1.1 && this.hit(i, T.rockGrip)) r.landed++;
      }
      if (r.h > this.h - this.ry - 14) continue;
      r.active = false;
      if (r.landed) this.emit('rockHit', r.x, this.h, r.landed);
      else this.dodges++;
    }
  }

  private startSwat(zone: Zone, warn: number): void {
    const swat = this.swats.find(s => !s.active);
    if (!swat) return;
    swat.active = true;
    swat.landed = false;
    swat.zone = zone;
    swat.t = 0;
    swat.warn = warn;
    this.emit('swatWarn', zone === 'left' ? -2.9 : zone === 'right' ? 2.9 : 0, this.h, 0);
  }

  private stepSwats(dt: number): void {
    const beat = this.swatBeats[this.nextSwat];
    if (beat && this.h >= beat.at && this.phase === 'climb') {
      this.nextSwat++;
      if (this.stagger <= 0) this.startSwat(beat.zone, T.swatWarn);
    }
    for (const s of this.swats) {
      if (!s.active) continue;
      s.t += dt;
      if (!s.landed && s.t >= s.warn) {
        s.landed = true;
        let lost = 0;
        for (let i = this.count - 1; i >= 0; i--) if (zoneCovers(s.zone, this.px[i]) && this.hit(i, T.swatGrip)) lost++;
        if (!lost) this.dodges++;
        this.emit('slam', s.zone === 'left' ? -2.9 : s.zone === 'right' ? 2.9 : 0, this.h, lost);
      }
      if (s.t > s.warn + SWAT_REST) s.active = false;
    }
  }

  private stepPickups(dt: number): void {
    for (const ledge of this.ledges) {
      // The first hands over the edge pull them aboard
      if (ledge.taken || ledge.h - this.h > this.ry * 0.8 + 0.8 || this.h - ledge.h > 1.6 || Math.abs(this.x - ledge.x) > LEDGE_REACH + this.rx * 0.4) continue;
      ledge.taken = true;
      this.emit('recruit', ledge.x, ledge.h, this.join(ledge.n, ledge.x, ledge.h));
    }
    for (const rune of this.runes) {
      if (rune.broken || Math.abs(this.h - rune.h) > 2.4 || Math.abs(this.x - rune.x) > RUNE_REACH) continue;
      rune.charge += dt / T.runeTime;
      if (rune.charge < 1) continue;
      rune.broken = true;
      this.runesBroken++;
      this.stagger = T.staggerTime;
      // The giant loses its grip on whatever it was doing
      for (const s of this.swats) if (!s.landed) s.active = false;
      for (const r of this.rocks) if (!r.falling) r.active = false;
      this.emit('rune', rune.x, rune.h, this.runesBroken);
    }
  }

  private stepCrown(dt: number): void {
    this.crownT += dt;
    this.hauling = Math.abs(this.x - LOCKS[this.lock]) < 1.75;
    if (this.hauling) this.crownHp -= (T.crownBaseRate + T.crownRatePerTroop * this.count) * dt;
    if (this.crownHp <= 0) {
      this.crownHp = 0;
      this.phase = 'won';
      this.emit('topple', LOCKS[this.lock], this.h, this.count);
      return;
    }
    // The hand always goes for the lit lock. Once it lands, another lock lights.
    this.crownSwat -= dt;
    if (this.crownSwat <= 0) {
      const warn = Math.max(T.swatWarnCrown, T.swatWarn - this.crownT * 0.015);
      this.startSwat((['left', 'centre', 'right'] as const)[this.lock], warn);
      this.crownSwat = warn + Math.max(0.9, 1.7 - this.crownT * 0.03);
    }
    const landed = this.swats.some(s => s.active && s.landed && s.t - dt < s.warn);
    if (landed) {
      this.lock = (this.lock + 1 + Math.floor(this.random() * 2)) % 3;
      this.emit('lock', LOCKS[this.lock], this.h, this.lock);
    }
    if (this.crownT < T.galeAfter) return;
    this.gale -= dt;
    if (this.gale > 0 || !this.count) return;
    this.gale = T.galeEvery;
    this.drop(this.count - 1);
    this.emit('gale', this.x, this.h, 1);
  }
}
