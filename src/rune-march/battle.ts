import { heroes, type Hero, type Chapter } from './heroes.ts';
import { equipped, receive, refund, type Item } from './gear.ts';
import { routes, clamp, maxMages, value } from './campaign.ts';
import type { Save, Skill } from './campaign.ts';

export const edge = 3.35;
export const reach = 30;
export type Foe = 'imp' | 'brute' | 'bat' | 'thief' | 'chest' | 'titan' | 'drake' | 'seer';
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
export type Strike = {
  x: number;
  width: number;
  time: number;
  life: number;
  type: 'slam' | 'fire' | 'hex';
  delay?: number;
};
export type Bolt = { x: number; d: number; target: Unit; power: number };
export type Cue =
  | 'cast'
  | 'bow'
  | 'hammer'
  | 'coin'
  | 'block'
  | 'wall'
  | 'thief'
  | 'fire'
  | 'hex'
  | 'dodge'
  | 'equip'
  | 'menu'
  | 'shop'
  | 'step'
  | 'flap'
  | 'volley'
  | 'shield'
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
  readonly hero: Hero;
  readonly chapter: Chapter;
  readonly realm: number;
  readonly weaponLevel: number;
  readonly armorLevel: number;
  readonly tutorial: boolean;
  guard: number;
  lesson = 0;
  walls: { x: number; d: number }[] = [];
  coins: { x: number; d: number }[] = [];
  loot: Item[] = [];
  salvage = 0;
  private rotation: number;

  private steps = 0;
  private dodged = false;
  private missedWall = false;
  private missedThief = false;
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
    this.tutorial = stage === -1;
    this.stage = stage;
    this.hero = save.hero;
    this.chapter = this.tutorial
      ? { name: 'First Steps', boss: 'The Trial Keeper', form: 'titan', waves: '' }
      : routes[this.hero][stage];
    this.realm = heroes[this.hero].realms[Math.floor(Math.max(0, stage) / 4)];
    this.rotation = save.rotation;
    const stats = equipped(save);
    this.weaponLevel = save.bag[save.weapon]?.level ?? 0;
    this.armorLevel = save.bag[save.armor]?.level ?? 0;
    this.guard = stats.guard;
    this.party = value('mages', save.mages);
    this.basePower = value('power', save.power) + stats.power;
    this.baseHaste = value('haste', save.haste) + stats.haste;
    this.speed = 5 + stage * 0.1;
    this.length = this.tutorial ? 6 : 15 + this.chapter.waves.length * 18;
    if (this.tutorial) {
      this.party = 5;
      this.guard = 0;
      this.rows.push({ d: 14, left: gifts.a[0], right: gifts.a[1] });
    }
  }

  get stars() {
    return !this.tutorial && this.status === 'won' ? 1 + Number(this.party >= 10) + Number(!this.losses) : 0;
  }

  bank(save: Save) {
    if (this.resolved || this.status === 'playing') return;
    this.resolved = true;
    if (this.tutorial) {
      this.gold = save.trained ? 0 : 60;
      if (!save.trained) this.loot = [{ slot: 'weapon', level: 1, style: 0 }];
      save.trained = true;
    } else {
      save.rotation++;
      if (this.stars)
        this.loot.push({
          slot: this.stage % 2 ? 'weapon' : 'armor',
          level: this.stage + 2,
          style: (this.rotation + this.stage + 2) % 3,
        });
    }
    for (const it of this.loot) if (!receive(save, it)) this.salvage += refund(it);
    this.gold += this.salvage;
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
    this.starTime = this.hero === 'mage' ? 4 : 5;
    this.cue(
      this.hero === 'mage' ? 'star' : this.hero === 'ranger' ? 'volley' : 'shield',
      this.x,
      0,
      heroes[this.hero].ability + '!',
    );
    if (this.hero === 'paladin') this.guard += 3;
    if (this.hero === 'mage')
      for (const u of this.units) if (u.kind !== 'chest') this.hit(u, u.boss ? u.max * 0.12 : u.max);
  }

  private spawn(kind: Foe, x: number, d: number) {
    const tier = Math.max(0, this.stage);
    const boss = kind === 'titan' || kind === 'drake' || kind === 'seer';
    const scale = 1 + tier * 0.2 + tier ** 2 * 0.034;
    const hp = boss
      ? (810 + tier * 295 + tier ** 2 * 43) * ((tier + 1) % 4 ? 1 : 1.3)
      : { chest: 14, imp: 6, brute: 25, bat: 5, thief: 11 }[kind] * scale;
    const speed = kind === 'thief' ? 1 : kind === 'bat' ? 4.5 : kind === 'imp' ? 2.1 : kind === 'brute' ? 1.55 : 0;
    const unit: Unit = { id: ++this.nextId, kind, x, origin: x, d, hp, max: hp, speed, boss, age: 0, hit: 0 };
    this.units.push(unit);
    return unit;
  }

  private wave(code: string, d: number, index: number) {
    const side = (index + this.stage) % 2 ? -1 : 1;
    if (code === 'a' || code === 'b' || code === 'c' || code === 'p') {
      const pair = gifts[code];
      this.rows.push({ d, left: pair[side < 0 ? 1 : 0], right: pair[side < 0 ? 0 : 1] });
    } else if (code === 'r') {
      this.barricade(side * 2.64, d);
    } else if (code === 't') {
      this.spawn('thief', -side * 2.7, d);
      this.cue('thief', -side * 2.7, d);
    } else if (code === 'w' || code === 's') {
      // A marked lane leaves the other half open. Later stages sweep back.
      this.mark(side * 2.1, 2.13, 2.1, 'fire');
      if (code === 's') this.mark(-side * 2.1, 2.13, 1.55, 'fire', 2.1);
    } else {
      if (code === 'B') this.cue('flap', 0, d);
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

  private barricade(x: number, d: number) {
    this.walls.push({ x, d });
    for (let i = 1; i <= 4; i++) this.coins.push({ x, d: d - i * 2 });
    this.cue('wall', x, d);
  }

  private mark(x: number, width: number, life: number, type: Strike['type'], delay = 0) {
    this.strikes.push({ x, width, life, time: life, type, delay });
    if (!delay) this.cue('warning', x, 0);
  }

  private bossTurn(unit: Unit) {
    const count = this.attacks++;
    const delay = Math.max(1.06, 1.85 - this.stage * 0.055);
    if (unit.kind === 'drake' && count % 2) {
      const side = this.x > 0 ? 1 : -1;
      this.mark(side * 2.1, 2.25, delay, 'fire');
      this.mark(-side * 2.1, 2.25, 1.35, 'fire', delay);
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
    if (this.guard > 0) {
      const blocked = Math.min(this.guard, amount);
      this.guard -= blocked;
      amount -= blocked;
      this.cue('block', this.x, 0, 'Blocked ' + blocked);
      if (!amount) {
        this.ward = 0.6;
        return;
      }
    }
    if (this.tutorial) amount = Math.min(amount, this.party - 1);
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
      amount
        ? '+' +
            amount +
            (kind === 'mages' ? ' ' : '') +
            (kind === 'mages' ? heroes[this.hero].party.toLowerCase() : labels[kind])
        : 'Full company',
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
    if (!this.starTime)
      this.charge = Math.min(100, this.charge + (u.kind === 'brute' || u.kind === 'thief' ? 22 : 9));
    if (u.kind === 'chest') {
      this.frost = 8;
      if (!this.tutorial)
        this.loot.push({
          slot: this.stage % 2 ? 'armor' : 'weapon',
          level: this.stage + 1,
          style: (this.rotation + 1) % 3,
        });
      this.cue('chest', u.x, u.d, this.tutorial ? 'Chest opened!' : 'Gear +25 · Frost');
    } else this.cue('chime', u.x, u.d);
  }

  inLane(u: Unit) {
    return Math.abs(u.x - this.x) <= heroes[this.hero].width + (u.boss ? 0.38 : 0);
  }

  private impact(t: Unit, power: number) {
    this.hit(t, power);
    const ranger = this.hero === 'ranger';
    const width = ranger ? 0.72 : this.hero === 'mage' ? 1.54 : 1.92;
    for (const other of this.units) {
      if (other === t || other.kind === 'chest' || other.hp <= 0 || Math.abs(other.x - t.x) > width) continue;
      if (ranger) {
        if (other.d < t.d) continue;
        this.hit(other, power * 0.8);
        if (!this.starTime) break;
      } else if (Math.abs(other.d - t.d) < 2.2) this.hit(other, power * (this.hero === 'mage' ? 0.52 : 0.75));
    }
  }

  private fire() {
    const stats = heroes[this.hero];
    const targets = this.units.filter((u) => u.hp > 0 && u.d < reach && this.inLane(u));
    if (!targets.length) return;
    const score = (u: Unit) => u.d + Math.abs(u.x - this.x) * 2.6 - (u.kind === 'chest' ? 12 : 0);
    targets.sort((a, b) => score(a) - score(b));
    const count = Math.min(9, this.party);
    const power =
      (((this.party / count) * (this.basePower + this.power)) / 100) *
      stats.damage *
      (this.starTime ? (this.hero === 'ranger' ? 1.35 : 2) : 1);
    const pending = new Map<Unit, number>();
    for (const b of this.bolts) pending.set(b.target, (pending.get(b.target) ?? 0) + b.power);
    for (let i = 0; i < count; i++) {
      const target = targets.find((t) => t.hp > (pending.get(t) ?? 0)) ?? targets[i % targets.length];
      pending.set(target, (pending.get(target) ?? 0) + power);
      const source = this.shot++ % this.party;
      const origin = formation(source, this.party, this.x);
      this.bolts.push({ x: this.x + origin.x + 0.27, d: origin.d, target, power });
    }
    this.cooldown =
      (stats.interval * 100) /
      (this.baseHaste + this.haste) /
      (this.starTime ? (this.hero === 'ranger' ? 2.5 : 1.55) : 1);
    this.cue(this.hero === 'ranger' ? 'bow' : this.hero === 'paladin' ? 'hammer' : 'cast', this.x, 0);
  }

  get instruction() {
    const spell = heroes[this.hero].ability;
    return [
      'Drag left through the blue gate to recruit allies.',
      'Drag right. Line up with the chest to open it.',
      'Dodge the fire! Move out of the red lane.',
      'Follow the coins through the gap in the spikes.',
      'Line up with the soul thief before it steals allies.',
      this.charge < 100 ? 'Keep aiming at the Keeper!' : 'Aim at the Keeper and tap ' + spell + ' or press Space.',
    ][this.lesson];
  }

  private practice(dt: number) {
    const next = () => {
      this.lesson++;
      this.travel = this.lesson;
    };
    if (this.lesson === 0) {
      if (this.rows.length) {
        const row = this.rows[0];
        row.d = Math.max(this.x < -0.95 ? 0 : 3, row.d - dt * 5);
        if (!row.d) {
          this.reward(row.left);
          this.rows = [];
        }
      } else {
        next();
        this.spawn('chest', 2.65, 16);
      }
    } else if (this.lesson === 1) {
      const chest = this.units[0];
      if (chest) chest.d = Math.max(8, chest.d - dt * 4);
      else {
        next();
        this.mark(this.x, 1.65, 3.2, 'fire');
      }
    } else if (this.lesson === 2 && !this.strikes.length) {
      if (!this.dodged) this.mark(this.x, 1.65, 3.2, 'fire');
      else {
        next();
        this.barricade(2.64, 20);
      }
    } else if (this.lesson === 3 && !this.walls.length) {
      if (this.missedWall) {
        this.missedWall = false;
        this.barricade(2.64, 20);
      } else {
        next();
        this.spawn('thief', -2.7, 17);
        this.cue('thief', -2.7, 17);
      }
    } else if (this.lesson === 4 && !this.units.length) {
      if (this.missedThief) {
        this.missedThief = false;
        this.spawn('thief', -2.7, 17);
      } else {
        next();
        this.charge = 100;
        this.boss = this.spawn('titan', 0, 14);
        this.boss.max = this.boss.hp = 65;
      }
    }
  }

  step(dt: number) {
    if (this.status !== 'playing') return;
    this.time += dt;
    this.ward = Math.max(0, this.ward - dt);
    this.frost = Math.max(0, this.frost - dt);
    this.starTime = Math.max(0, this.starTime - dt);
    this.aim = clamp(this.aim, -edge, edge);
    this.x += clamp(this.aim - this.x, -14 * dt, 14 * dt);
    if (this.tutorial) this.practice(dt);
    const scroll = this.tutorial
      ? this.lesson === 3
        ? dt * 5
        : 0
      : Math.min(this.length - this.travel, dt * this.speed);
    if (scroll > 0 && (this.steps -= dt) <= 0) {
      this.steps = 0.39;
      this.cue('step', 0, 0);
    }
    for (const wall of this.walls) {
      wall.d -= scroll;
      if (wall.d <= 0) {
        this.missedWall = Math.abs(this.x - wall.x) > 1.24;
        if (this.missedWall) this.hurt(Math.ceil(this.party * 0.35));
        else this.cue('dodge', this.x, 0, 'Clear!');
      }
    }
    this.walls = this.walls.filter((w) => w.d > 0);
    for (const coin of this.coins) {
      coin.d -= scroll;
      if (coin.d <= 0 && Math.abs(this.x - coin.x) < 1.12) {
        this.gold += 3;
        this.charge = Math.min(100, this.charge + 7);
        this.cue('coin', coin.x, 0);
      }
    }
    this.coins = this.coins.filter((c) => c.d > 0);
    if (!this.tutorial) this.travel += scroll;
    const plan = this.chapter.waves;
    while (this.beat < plan.length && this.travel >= this.beat * 18) {
      const d = this.beat * 18 + (this.beat === 0 ? 19 : 28) - this.travel + scroll;
      this.wave(plan[this.beat], d, this.beat);
      this.beat++;
    }
    if (!this.boss && this.travel >= this.length) {
      this.boss = this.spawn(this.chapter.form, 0, 24);
      this.cue('boss', 0, 15);
    }
    for (const row of this.rows) {
      if (!this.tutorial) row.d -= scroll;
      if (row.d <= 0) this.reward(this.x <= 0 ? row.left : row.right);
    }
    this.rows = this.rows.filter((row) => row.d > 0);
    for (const strike of this.strikes) {
      if (strike.delay && strike.delay > 0) {
        strike.delay -= dt;
        if (strike.delay <= 0) this.cue('warning', strike.x, 0);
        continue;
      }
      strike.time -= dt;
      if (strike.time > 0) continue;
      this.cue(strike.type === 'slam' ? 'smash' : strike.type, strike.x, 0);
      this.dodged = Math.abs(this.x - strike.x) >= strike.width;
      if (this.tutorial && this.dodged) this.cue('dodge', this.x, 0, 'Safe!');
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
        u.x = Math.sin(u.age * (u.kind === 'drake' ? 0.93 : 0.72)) * (u.kind === 'drake' ? 2.8 : 2.35);
        this.attack -= dt;
        if (this.attack <= 0) this.bossTurn(u);
        this.charge = Math.min(100, this.charge + (this.starTime ? 0 : dt * 4));
      }
      if (u.d <= 0) {
        if (u.kind === 'thief') {
          this.missedThief = true;
          this.hurt(3);
          this.cue('thief', u.x, 0, 'Thief escaped!');
        } else if (u.kind !== 'chest' && Math.abs(u.x - this.x) < (u.kind === 'brute' ? 1.85 : 1.16))
          this.hurt(u.kind === 'brute' ? 4 : 2);
        u.hp = 0;
      }
    }
    this.cooldown -= dt;
    if (this.cooldown <= 0 && this.party && !(this.tutorial && this.lesson === 5 && this.charge >= 100)) this.fire();
    for (const bolt of this.bolts) {
      const t = bolt.target;
      if (t.hp <= 0) continue;
      const step = dt * 42;
      bolt.x += (t.x - bolt.x) * Math.min(1, step / Math.max(0.001, t.d - bolt.d));
      bolt.d += step;
      if (bolt.d >= t.d) this.impact(t, bolt.power);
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
