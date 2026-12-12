import { chapters, clamp, maxMages, value } from './campaign.ts';
import type { Save, Skill } from './campaign.ts';

export const edge = 3.35;
export const reach = 30;
export type Foe = 'imp' | 'brute' | 'bat' | 'chest' | 'titan' | 'drake' | 'seer';
export interface Unit {
  id: number;
  kind: Foe;
  x: number;
  d: number;
  origin: number;
  age: number;
  hp: number;
  max: number;
  speed: number;
  hit: number;
  boss: boolean;
}
export type Reward = { kind: Skill; amount: number };
export type Row = { d: number; left: Reward; right: Reward };
export type Strike = { x: number; width: number; time: number; life: number; type: 'slam' | 'fire' | 'hex' };
export type Bolt = { x: number; d: number; target: Unit; power: number };
export type Cue =
  | 'cast'
  | 'gate'
  | 'smash'
  | 'chime'
  | 'hurt'
  | 'warning'
  | 'star'
  | 'chest'
  | 'boss'
  | 'win'
  | 'lose'
  | 'hit';
export type Effect = { sound: Cue; x: number; d: number; text?: string };
const labels = { mages: 'mages', power: '% power', haste: '% haste' };
const gifts = {
  a: [
    { kind: 'mages', amount: 4 },
    { kind: 'power', amount: 35 },
  ],
  b: [
    { kind: 'haste', amount: 30 },
    { kind: 'mages', amount: 5 },
  ],
  c: [
    { kind: 'power', amount: 45 },
    { kind: 'haste', amount: 35 },
  ],
  p: [
    { kind: 'mages', amount: 6 },
    { kind: 'power', amount: 40 },
  ],
} as const;

// Positive d is distance ahead of the party. The bridge stops during the boss duel.
export class Battle {
  readonly stage: number;
  readonly basePower: number;
  readonly baseHaste: number;
  readonly length: number;
  readonly speed: number;
  party: number;
  power = 0;
  haste = 0;
  gold = 0;
  losses = 0;
  charge = 0;
  starTime = 0;
  frost = 0;
  ward = 0;
  time = 0;
  travel = 0;
  x = 0;
  aim = 0;
  status: 'playing' | 'won' | 'lost' = 'playing';
  rows: Row[] = [];
  units: Unit[] = [];
  bolts: Bolt[] = [];
  strikes: Strike[] = [];
  effects: Effect[] = [];
  boss?: Unit;
  private nextId = 0;
  private beat = 0;
  private cooldown = 0;
  private attack = 0.7;
  private attacks = 0;
  private shot = 0;
  private resolved = false;

  constructor(stage: number, save: Save) {
    this.stage = stage;
    this.party = value('mages', save.mages);
    this.basePower = value('power', save.power);
    this.baseHaste = value('haste', save.haste);
    this.speed = 5 + stage * 0.1;
    this.length = 15 + chapters[stage].waves.length * 18;
  }

  get stars() {
    return this.status === 'won' ? 1 + Number(this.party >= 10) + Number(!this.losses) : 0;
  }

  bank(save: Save) {
    if (this.resolved || this.status === 'playing') return;
    this.resolved = true;
    if (this.stars) {
      this.gold += 40 + this.stage * 8 + this.stars * 10;
      if (!save.stars[this.stage]) this.gold += 35;
      save.stars[this.stage] = Math.max(save.stars[this.stage], this.stars);
    }
    save.gold += this.gold;
  }

  private cue(sound: Cue, x: number, d: number, text?: string) {
    this.effects.push({ sound, x, d, text });
  }

  cast() {
    if (this.status !== 'playing' || this.charge < 100 || this.starTime > 0) return;
    this.charge = 0;
    this.starTime = 4;
    this.cue('star', this.x, 0, 'Starfall!');
    for (const u of this.units) this.hit(u, u.boss ? u.max * 0.12 : u.max);
  }

  private spawn(kind: Foe, x: number, d: number) {
    const tier = this.stage;
    const boss = kind === 'titan' || kind === 'drake' || kind === 'seer';
    const scale = 1 + tier * 0.2 + tier ** 2 * 0.034;
    const hp = boss
      ? (710 + tier * 220 + tier ** 2 * 33) * ((tier + 1) % 4 ? 1 : 1.3)
      : { chest: 18, imp: 7, brute: 34, bat: 6 }[kind] * scale;
    const speed = kind === 'bat' ? 4.5 : kind === 'imp' ? 2.1 : kind === 'brute' ? 1.55 : 0;
    const unit: Unit = { id: ++this.nextId, kind, x, origin: x, d, hp, max: hp, speed, boss, age: 0, hit: 0 };
    this.units.push(unit);
    return unit;
  }

  private wave(code: string, d: number, index: number) {
    const side = (index + this.stage) % 2 ? -1 : 1;
    if (code === 'a' || code === 'b' || code === 'c' || code === 'p') {
      const pair = gifts[code];
      this.rows.push({ d, left: pair[side < 0 ? 1 : 0], right: pair[side < 0 ? 0 : 1] });
    } else if (code === 'w' || code === 's') {
      // A marked lane leaves the other half open. Later stages sweep back.
      this.mark(side * 2.1, 2.13, 2.1, 'fire');
      if (code === 's') this.mark(-side * 2.1, 2.13, 3.55, 'fire');
    } else {
      if (code === 'v') this.spawn('chest', side * 2.65, d);
      if (code === 'h' || code === 'H') this.spawn('brute', side * 1.7, d);
      const size = code === 'v' ? 3 : code === 'G' ? 10 : code === 'H' ? 8 : 6;
      for (let i = 0; i < size; i++) {
        const x = code === 'v' ? -side * (i + 0.65) : side * (((i % 5) - 2) * 1.42 + (i >= 5 ? 0.55 : 0));
        this.spawn(
          code === 'B' || (code === 'g' && i % 2) ? 'bat' : 'imp',
          x,
          d + Math.floor(i / 5) * 1.5 + (i % 2) * 0.6,
        );
      }
    }
  }

  private mark(x: number, width: number, life: number, type: Strike['type']) {
    this.strikes.push({ x, width, life, time: life, type });
    this.cue('warning', x, 0);
  }

  private bossTurn(unit: Unit) {
    const count = this.attacks++;
    const delay = Math.max(1.06, 1.85 - this.stage * 0.055);
    if (unit.kind === 'drake' && count % 2) {
      const side = this.x > 0 ? 1 : -1;
      this.mark(side * 2.1, 2.25, delay, 'fire');
      this.mark(-side * 2.1, 2.25, delay + 1.22, 'fire');
    } else if (unit.kind === 'seer' && count % 2) {
      for (const x of [-3, -1.5, 0, 1.5, 3]) this.spawn('bat', x, unit.d);
      this.cue('boss', 0, unit.d, 'Night swarm');
    } else if (unit.kind === 'titan' && count % 3 === 1) {
      this.mark(-3, 1.9, delay, 'slam');
      this.mark(3, 1.9, delay, 'slam');
    } else {
      this.mark(this.x, unit.kind === 'titan' ? 1.85 : 1.5, delay, unit.kind === 'seer' ? 'hex' : 'slam');
    }
    this.attack = delay + (unit.kind === 'drake' ? 2.05 : 1.25) - (unit.hp < unit.max * 0.4 ? 0.55 : 0);
  }

  private hurt(amount: number) {
    if (this.starTime > 0 || this.ward > 0 || this.status !== 'playing') return;
    this.losses += Math.min(amount, this.party);
    this.party = Math.max(0, this.party - amount);
    this.ward = 0.65;
    this.cue('hurt', this.x, 0, '−' + amount);
    if (!this.party) {
      this.status = 'lost';
      this.cue('lose', this.x, 0);
    }
  }

  private reward(gift: Reward) {
    let { kind, amount } = gift;
    if (kind === 'mages') {
      const overflow = Math.max(0, this.party + amount - maxMages);
      this.party += amount - overflow;
      this.gold += overflow * 5;
      if (overflow) this.cue('chime', this.x, 2, '+' + overflow * 5 + ' gold');
      amount -= overflow;
    } else this[kind] += amount;
    this.cue(
      'gate',
      this.x,
      0,
      amount ? '+' + amount + (kind === 'mages' ? ' ' : '') + labels[kind] : 'Full company',
    );
  }

  private hit(u: Unit, damage: number) {
    if (u.hp <= 0 || this.status !== 'playing') return;
    u.hp -= damage;
    u.hit = 0.1;
    if (u.hp > 0) {
      this.cue('hit', u.x, u.d);
      return;
    }
    this.gold += u.boss ? 20 : u.kind === 'chest' ? 25 : u.kind === 'brute' ? 5 : 1;
    if (u.boss) {
      this.status = 'won';
      this.cue('win', u.x, u.d);
      return;
    }
    if (!this.starTime) this.charge = Math.min(100, this.charge + (u.kind === 'brute' ? 15 : 6));
    if (u.kind === 'chest') {
      this.frost = 8;
      this.cue('chest', u.x, u.d, '+25 · Frost');
    } else this.cue('chime', u.x, u.d);
  }

  private fire() {
    // Prefer enemies in the party's lane. Avoid wasting an entire volley on a single imp.
    const targets = this.units.filter(
      (u) => u.hp > 0 && u.d < reach && (u.kind !== 'chest' || Math.abs(u.x - this.x) < 1.65),
    );
    if (!targets.length) return;
    const score = (u: Unit) => u.d + Math.abs(u.x - this.x) * 2.6 - (u.kind === 'chest' ? 12 : 0);
    targets.sort((a, b) => score(a) - score(b));
    const count = Math.min(9, this.party);
    const power = (((this.party / count) * (this.basePower + this.power)) / 100) * (this.starTime ? 2 : 1);
    const pending = new Map<Unit, number>();
    for (const b of this.bolts) pending.set(b.target, (pending.get(b.target) ?? 0) + b.power);
    for (let i = 0; i < count; i++) {
      const target = targets.find((t) => t.hp > (pending.get(t) ?? 0)) ?? targets[i % targets.length];
      pending.set(target, (pending.get(target) ?? 0) + power);
      const source = this.shot++ % this.party;
      const origin = formation(source, this.party, this.x);
      this.bolts.push({ x: this.x + origin.x + 0.27, d: origin.d, target, power });
    }
    this.cooldown = 38 / (this.baseHaste + this.haste) / (this.starTime ? 1.55 : 1);
    this.cue('cast', this.x, 0);
  }

  step(dt: number) {
    if (this.status !== 'playing') return;
    this.time += dt;
    this.ward = Math.max(0, this.ward - dt);
    this.frost = Math.max(0, this.frost - dt);
    this.starTime = Math.max(0, this.starTime - dt);
    this.aim = clamp(this.aim, -edge, edge);
    this.x += clamp(this.aim - this.x, -14 * dt, 14 * dt);
    const scroll = Math.min(this.length - this.travel, dt * this.speed);
    this.travel += scroll;
    const plan = chapters[this.stage].waves;
    while (this.beat < plan.length && this.travel >= this.beat * 18) {
      const d = this.beat * 18 + (this.beat === 0 ? 19 : 28) - this.travel + scroll;
      this.wave(plan[this.beat], d, this.beat);
      this.beat++;
    }
    if (!this.boss && this.travel >= this.length) {
      this.boss = this.spawn(chapters[this.stage].form, 0, 24);
      this.cue('boss', 0, 15);
    }
    for (const row of this.rows) {
      row.d -= scroll;
      if (row.d <= 0) this.reward(this.x <= 0 ? row.left : row.right);
    }
    this.rows = this.rows.filter((row) => row.d > 0);
    for (const strike of this.strikes) {
      strike.time -= dt;
      if (strike.time > 0) continue;
      this.cue('smash', strike.x, 0);
      if (Math.abs(this.x - strike.x) < strike.width) this.hurt(Math.ceil(this.party * (this.boss ? 0.34 : 0.24)));
    }
    this.strikes = this.strikes.filter((s) => s.time > 0);
    for (const u of this.units) {
      u.age += dt;
      u.hit = Math.max(0, u.hit - dt);
      u.d -= scroll + dt * u.speed * (this.frost ? 0.35 : 1);
      if (u.kind === 'bat') u.x = u.origin + 0.58 * Math.sin(u.age * 4 + u.id);
      if (u.boss && this.travel >= this.length) {
        u.d = Math.max(13, 24 - 8 * u.age);
        u.x = Math.sin(u.age * 1.25) * (u.kind === 'drake' ? 2.15 : 1.05);
        this.attack -= dt;
        if (this.attack <= 0) this.bossTurn(u);
        this.charge = Math.min(100, this.charge + (this.starTime ? 0 : dt * 4));
      }
      if (u.d <= 0) {
        if (u.kind !== 'chest' && Math.abs(u.x - this.x) < (u.kind === 'brute' ? 1.85 : 1.16))
          this.hurt(u.kind === 'brute' ? 4 : 2);
        u.hp = 0;
      }
    }
    this.cooldown -= dt;
    if (this.cooldown <= 0) this.fire();
    for (const bolt of this.bolts) {
      const t = bolt.target;
      if (t.hp <= 0) continue;
      const step = dt * 42;
      bolt.x += (t.x - bolt.x) * Math.min(1, step / Math.max(0.001, t.d - bolt.d));
      bolt.d += step;
      if (bolt.d >= t.d) this.hit(t, bolt.power);
    }
    this.bolts = this.bolts.filter((b) => b.target.hp > 0 && b.d < b.target.d);
    this.units = this.units.filter((u) => u.hp > 0);
  }
}

export function formation(i: number, count: number, leader: number) {
  if (!i) return { x: 0, d: 0 };
  const row = Math.floor((i - 1) / 6);
  const n = Math.min(6, count - 1 - row * 6);
  // Let the captain hug the rail without sending outer recruits through the parapet.
  const half = ((n - 1) * 0.57) / 2;
  const center = clamp(leader, -3.94 + half, 3.94 - half);
  return { x: center - leader + ((i - 1) % 6) * 0.57 - half, d: -0.8 - row * 0.53 };
}
