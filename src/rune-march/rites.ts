import type { Battle, Unit } from './battle.ts';
import type { Adventure } from './adventure.ts';

// Each break is a short, self-contained objective. Boss attacks wait for
// it to end. A seal goal never depends on gear, class, or a charged skill.
export const rites = [
  {
    name: 'Rootbind',
    hint: 'Cut the two roots',
    color: 0x8bff82,
    text: 'Clear the roots on both rails. The second pair summons spriggans.',
  },
  {
    name: 'Ice drift',
    hint: 'Shoot the ice crystals',
    color: 0x6beaff,
    text: 'Track the sliding crystals. Breaking one stops the other.',
  },
  {
    name: 'Furnace',
    hint: 'Break the vents',
    color: 0xff592b,
    text: 'Each vent lights a fire lane. Break the vent or dodge before it erupts.',
  },
  {
    name: 'Bloom',
    hint: 'Split the bud',
    color: 0xff69ca,
    text: 'A bud bursts into two smaller flowers. Break the whole cluster.',
  },
  {
    name: 'Pendulum',
    hint: 'Aim at the pendulum',
    color: 0xffbc38,
    text: 'Follow the swinging weight. It pauses as it turns at each rail.',
  },
  {
    name: 'Riptide',
    hint: 'Shoot the pearls',
    color: 0x3ffff3,
    text: 'Three pearls rise in a column, then drift apart on the tide. Pierce them early.',
  },
  {
    name: 'Starfall relay',
    hint: 'Shoot the stars',
    color: 0xb59aff,
    text: 'Shoot the three falling stars in sequence. The next star appears as the previous one falls.',
  },
  {
    name: 'Totality',
    hint: 'Aim at the dark eyes',
    color: 0xffea8b,
    text: 'Hold your aim on each dark eye until it opens. Only lit eyes can be broken.',
  },
] as const;

export class Rite {
  left = 0;
  extended = false;
  private step = 0;
  private side = 1;
  private cacheX?: number;
  private cacheCharge = 0;
  private seals: Unit[] = [];
  readonly duration: number;
  readonly spec: (typeof rites)[number];
  readonly realm: number;
  constructor(realm: number) {
    this.realm = realm;
    this.spec = rites[realm];
    this.duration = [3, 6, 7].includes(realm) ? 7.5 : 6.25;
  }

  get hint() {
    if (this.realm === 3 && this.step) return 'Break both blossoms';
    if (this.realm === 6) return 'Shoot the star · ' + (this.step + 1) + '/3';
    return this.spec.hint;
  }
  get cache() {
    return this.cacheX;
  }
  get charge() {
    return this.cacheCharge;
  }
  private add(j: Adventure, b: Battle, x: number, d: number, strength: number) {
    const u = j.spawn(b, 'anchor', x, d);
    u.hp = u.max *= strength;
    if (j.previewing || j.ambushed) {
      u.hp = u.max *= 0.84;
    }
    if (this.realm === 7) u.veil = 0.42;
    this.seals.push(u);
    return u;
  }

  start(j: Adventure, b: Battle) {
    this.extended = false;
    this.left = this.duration;
    this.side = j.phase === 2 ? 1 : -1;
    this.seals = [];
    this.step = 0;
    this.cacheCharge = 0;
    this.cacheX =
      !j.previewing && j.secret
        ? this.realm === 3 || this.realm === 4 || this.realm === 6
          ? -2.8 * this.side
          : 0
        : undefined;
    switch (this.realm) {
      case 3:
        this.add(j, b, 0, 10, 0.7);
        break;
      case 4:
        this.add(j, b, this.side * 2.8, 10, 1.65);
        break;
      case 5:
        for (let i = 0; i < 3; i++) this.add(j, b, this.side * 1.9, 7 + 3 * i, 0.61);
        break;
      case 6:
        this.add(j, b, this.side * 2.65, 16, 0.6);
        break;
      default:
        for (const s of [-1, 1]) this.add(j, b, s * 2.64, 9, 1);
        if (this.realm === 0 && j.phase === 3) b.swarm(4, 17, this.side);
        if (this.realm === 2) {
          for (const s of [this.side, -this.side]) {
            b.mark(s * 2.64, 1.55, 2.15, 'fire', s === this.side ? 0 : 2.15);
            b.strikes.at(-1)!.vent = true;
          }
        }
    }
    if (j.segment === 'boss' && (j.herald !== 'ready' || !!j.ambush.outcome)) {
      if (this.realm === 1 || this.realm === 3 || this.realm === 5) b.swarm(4, 18, this.side);
      if (this.realm === 0 || this.realm === 6 || this.realm === 7) b.mark(b.x, 1.35, 1.68, 'realm');
    }
    b.cue('shield', 0, 9);
  }

  private holdCache(j: Adventure, b: Battle, dt: number) {
    if (this.cacheX === undefined) return;
    const near = Math.abs(b.x - this.cacheX) < 0.92;
    this.cacheCharge = near ? Math.min(1, this.cacheCharge + dt / 0.8) : 0;
    if (this.cacheCharge < 1) return;
    b.gold += 35;
    j.caches++;
    b.cue('coin', this.cacheX, 1, '35g', 'gold');
    this.cacheX = undefined;
  }

  update(j: Adventure, b: Battle, dt: number): 'waiting' | 'broken' | 'failed' {
    let active = this.seals.filter((u) => u.hp > 0);
    if (!active.length && this.realm === 3 && !this.step) {
      this.step++;
      for (const s of [-1, 1]) active.push(this.add(j, b, 2.45 * s, 8, 0.53));
    } else if (!active.length && this.realm === 6 && this.step < 2) {
      this.step++;
      active = [this.add(j, b, this.step === 1 ? -this.side * 2.65 : 0, 16, 0.6)];
    }
    if (this.realm === 2) b.strikes = b.strikes.filter((s) => !s.vent || active.some((u) => u.x === s.x));
    // Time stops for the boss. The player can still open a cache, reveal
    // hidden seals and advance a multi-part challenge during the freeze.
    if (!j.bond.freeze) this.left = Math.max(0, this.left - dt);
    if (!active.length || !this.left) {
      this.left = 0;
      this.cacheX = undefined;
      for (const u of active) u.hp = 0;
      return active.length ? 'failed' : 'broken';
    }
    this.holdCache(j, b, dt);
    const t = this.duration - this.left;
    // The preview teaches one path. On returning the pendulum swings
    // faster, scorched vents trade sides and the blooms release escorts.
    const reprise = j.segment === 'boss' && (j.herald !== 'ready' || !!j.ambush.outcome);
    for (const u of active) {
      if (this.realm === 1 && active.length > 1) u.x = u.origin * (0.69 + 0.31 * Math.cos(t * 3.4));
      if (this.realm === 4) u.x = u.origin * Math.tanh(2 * Math.cos(t * (reprise ? 2.3 : 1.66)));
      if (this.realm === 5) u.x = u.origin * Math.cos(1.14 * t) + (u.d - 10) * 0.39 * Math.sin(1.14 * t);
      if (this.realm === 6) u.d = Math.max(5, 16 - 5.3 * u.age);
      if (u.veil) u.veil = b.inLane(u) ? Math.max(0, u.veil - dt) : 0.42;
    }
    return 'waiting';
  }
}
