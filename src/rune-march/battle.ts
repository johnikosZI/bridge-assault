import { heroes, type Hero, type Chapter } from './heroes.ts';
import { dropSlot, receive, refund, type Item } from './gear.ts';
import { outfit, type Outfit } from './appearance.ts';
import { routes, clamp, maxMages, startingStats } from './campaign.ts';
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
  chill: number;
  boss: boolean;
  pack?: { remaining: number };
}
export type Reward = { kind: Skill; amount: number };
export type Row = { d: number; left: Reward; right: Reward };
export type Strike = {
  x: number;
  width: number;
  time: number;
  life: number;
  type: 'slam' | 'fire' | 'hex' | 'wheel';
  delay?: number;
  targeted?: boolean;
};
export type Bolt = { x: number; d: number; target: Unit; power: number; counter: boolean; frost: boolean };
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
  | 'roll'
  | 'star'
  | 'chest'
  | 'boss'
  | 'win'
  | 'lose'
  | 'chill'
  | 'hit';
export type Effect = { sound: Cue; x: number; d: number; text?: string; gain?: Skill | 'gold' };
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

// Keep a recovery window after a coin trail, especially against fast bats.
// Warnings resolve 2.1s after spawning, while a gate or barricade travels 28m.
function schedule(waves: string, speed: number) {
  let offset = 0;
  return Array.from(waves, (code, i) => {
    const prev = waves[i - 1];
    if (i) {
      let spacing = 18;
      if (prev === 'r' && 'BgGHhv'.includes(code)) spacing = 26;
      if ('abcpr'.includes(prev) && 'ws'.includes(code)) spacing = 28 - speed;
      if ('abcp'.includes(prev) && 'abcpr'.includes(code)) spacing = 14;
      offset += spacing;
    }
    return offset;
  });
}

type Roll = { at: number; pattern: 'aim' | 'split' | 'flank' | 'return' };

// Schedule by arrival time. Leave space to commit to a gate, collect the full
// coin trail, and recover from a fire sweep before the next dodge.
function wheelRuns(waves: string, offsets: number[], speed: number, stage: number, end: number) {
  const reserved: [number, number][] = [];
  for (let i = 0; i < waves.length; i++) {
    const start = offsets[i] / speed;
    const arrival = start + (i ? 28 : 19) / speed;
    const code = waves[i];
    if ('abcp'.includes(code)) reserved.push([arrival - 1.05, arrival + 1.05]);
    if (code === 'r') reserved.push([arrival - 8 / speed - 1.2, arrival + 1.9]);
    if ('ws'.includes(code)) reserved.push([start + 0.65, start + (code === 's' ? 5.4 : 3.85)]);
    if (code === 't') reserved.push([start + 2.9, start + 4.8]);
  }
  const open = (t: number) => t < end - 0.85 && reserved.every(([a, b]) => t < a || t > b);
  const runs: Roll[] = [];
  let beat = 0;
  for (let t = 6; t < end; ) {
    if (!open(t)) {
      t += 0.2;
      continue;
    }
    const pair = beat % 3 === 1;
    const flank = stage >= 4 && beat % 6 === 4;
    runs.push({ at: t, pattern: flank ? 'flank' : pair ? 'split' : 'aim' });
    beat++;
    // Later chapters follow the pair with a strike on the new position.
    if (pair && stage >= 2 && open(t + 1.65)) {
      t += 1.65;
      runs.push({ at: t, pattern: 'return' });
    }
    t += stage < 2 ? 3.8 : stage < 6 ? 3.25 : 2.8;
  }
  return runs;
}

// Positive d is distance ahead of the party. The bridge stops during the boss duel.
export class Battle {
  readonly stage: number;
  readonly hero: Hero;
  readonly chapter: Chapter;
  readonly realm: number;
  readonly gear: Outfit;
  readonly move: number;
  private readonly offsets: number[];
  private readonly rolls: Roll[];
  readonly tutorial: boolean;
  guard: number;
  lesson = 0;
  walls: { x: number; d: number }[] = [];
  coins: { x: number; d: number }[] = [];
  found?: Item;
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
  counterReady = false;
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
  private shotInterval = 0;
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
    const stats = startingStats(save);
    this.gear = outfit(save);
    this.move = this.tutorial ? 1 : stats.move / 100;
    this.charge = this.tutorial ? 0 : stats.charge;
    this.guard = stats.guard;
    this.party = stats.allies;
    this.basePower = stats.power;
    this.baseHaste = stats.haste;
    this.speed = 5 + stage * 0.1;
    this.offsets = schedule(this.chapter.waves, this.speed);
    this.length = this.tutorial ? 6 : this.offsets[this.offsets.length - 1] + 33;
    this.rolls = this.tutorial
      ? []
      : wheelRuns(this.chapter.waves, this.offsets, this.speed, stage, this.length / this.speed);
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
    let item: Item | undefined;
    if (this.tutorial) {
      this.gold = save.trained ? 0 : 60;
      if (!save.trained) item = { slot: 'weapon', level: 1, style: 0 };
      save.trained = true;
    } else {
      save.rotation++;
      if (this.stars)
        item = {
          slot: dropSlot(this.stage),
          level: this.stage + 2,
          style: (this.rotation + this.stage + 2) % 3,
        };
    }
    if (item) {
      if (receive(save, item)) this.found = item;
      else this.salvage = refund(item);
    }
    this.gold += this.salvage;
    if (this.stars) {
      this.gold += 40 + this.stage * 8 + this.stars * 10;
      if (!save.stars[this.stage]) this.gold += 35;
      save.stars[this.stage] = Math.max(save.stars[this.stage], this.stars);
    }
    save.gold += this.gold;
  }

  private cue(sound: Cue, x: number, d: number, text?: string, gain?: Effect['gain']) {
    this.effects.push({ sound, x, d, text, gain });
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
      ? (810 + tier * 295 + tier ** 2 * 43) * ((tier + 1) % 4 ? 1 : this.hero === 'mage' && tier >= 7 ? 1.18 : 1.3)
      : { chest: 14, imp: 6, brute: 25, bat: 5, thief: 11 }[kind] * scale;
    const speed = kind === 'thief' ? 1 : kind === 'bat' ? 4.5 : kind === 'imp' ? 2.1 : kind === 'brute' ? 1.55 : 0;
    const unit: Unit = {
      id: ++this.nextId,
      kind,
      x,
      origin: x,
      d,
      hp,
      max: hp,
      speed,
      boss,
      age: 0,
      hit: 0,
      chill: 0,
    };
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
      const brute = code === 'h' || code === 'H';
      const size = code === 'v' ? 3 : code === 'G' ? 10 : code === 'H' ? 8 : 6;
      const pack = { remaining: size + Number(brute) };
      if (brute) this.spawn('brute', side * 1.7, d).pack = pack;
      for (let i = 0; i < size; i++) {
        const x = code === 'v' ? -side * (i + 0.65) : side * (((i % 5) - 2) * 1.42 + (i >= 5 ? 0.55 : 0));
        this.spawn(
          code === 'B' || (code === 'g' && i % 2) ? 'bat' : 'imp',
          x,
          d + Math.floor(i / 5) * 1.5 + (i % 2) * 0.6,
        ).pack = pack;
      }
    }
  }

  private barricade(x: number, d: number, announce = true) {
    this.walls.push({ x, d });
    for (let i = 1; i <= 4; i++) this.coins.push({ x, d: d - i * 2 });
    if (announce) this.cue('wall', x, d);
  }

  private mark(x: number, width: number, life: number, type: Strike['type'], delay = 0) {
    this.strikes.push({ x, width, life, time: life, type, delay });
    if (!delay && type !== 'wheel') this.cue('warning', x, 0);
  }

  private roll(pattern: Roll['pattern'], life: number) {
    this.cue('roll', this.x, 15);
    if (pattern === 'split' || pattern === 'flank') {
      // From the second realm on, some pairs leave the far side open.
      const gap = pattern === 'split' ? 0 : this.x < 0 ? 2.74 : -2.74;
      for (const lane of [-2.74, 0, 2.74]) {
        if (lane !== gap) this.mark(lane, gap ? 1.38 : 1.57, life, 'wheel');
      }
      this.coins.push({ x: gap, d: life * this.speed });
    } else {
      // Lock the path once, so stepping clear always works.
      this.mark(clamp(this.x, -2.95, 2.95), 1.34, life, 'wheel');
    }
  }

  private drakeX(age: number) {
    return Math.sin(age * 0.93) * (this.stage === 0 ? 2.35 : 2.8);
  }

  private bossTurn(unit: Unit) {
    const count = this.attacks++;
    const delay = Math.max(1.06, 1.85 - this.stage * 0.055);
    if (unit.kind === 'drake' && count % 2) {
      // Sweep in the wake of the dragon. Following its flight gives the player
      // a chance to keep firing while stepping out of the burning lane.
      const atImpact = unit.age + delay;
      const side = this.drakeX(atImpact) > this.drakeX(atImpact + 1.55) ? -1 : 1;
      this.mark(side * 2.45, 1.85, delay, 'fire');
      this.mark(-side * 2.45, 1.85, 1.55, 'fire', delay);
    } else if (unit.kind === 'seer' && count % 2) {
      // Fan out from the seer's side so a player can sweep through the swarm.
      const side = unit.x > 0 ? 1 : -1;
      for (let i = 0; i < 5; i++) this.spawn('bat', side * (3 - i * 1.5), unit.d + i * 0.9);
      this.cue('boss', 0, unit.d, 'Night swarm');
    } else if (unit.kind === 'titan' && count % 3 === 1) {
      this.mark(-3, 1.9, delay, 'slam');
      this.mark(3, 1.9, delay, 'slam');
    } else {
      this.mark(this.x, unit.kind === 'titan' ? 1.85 : 1.5, delay, unit.kind === 'seer' ? 'hex' : 'slam');
    }
    this.attack = delay + (unit.kind === 'drake' ? 2.05 : 1.25) - (unit.hp < unit.max * 0.4 ? 0.55 : 0);
  }

  private hurt(amount: number, strike?: Strike) {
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
    if (!amount) return;
    // The impact sound and shake belong to a damaging strike. Fully blocked
    // strikes already have shield feedback, and misses should pass quietly.
    if (strike) this.cue(strike.type === 'slam' || strike.type === 'wheel' ? 'smash' : strike.type, strike.x, 0);
    this.losses += Math.min(amount, this.party);
    this.party = Math.max(0, this.party - amount);
    this.ward = 0.65;
    this.cue('hurt', this.x, 0, '−' + amount);
    if (!this.party) {
      this.status = 'lost';
      this.cue('lose', this.x, 0);
    }
  }

  private reward({ kind, amount }: Reward) {
    let extraGold = 0;
    if (kind === 'mages') {
      const overflow = Math.max(0, this.party + amount - maxMages);
      amount -= overflow;
      this.party += amount;
      extraGold = overflow * 5;
      this.gold += extraGold;
    } else this[kind] += amount;
    const unit = kind === 'mages' ? ' ' + heroes[this.hero].party.toLowerCase() : '% ' + kind;
    const gains = [amount && '+' + amount + unit, extraGold && extraGold + 'g'].filter(Boolean);
    this.cue('gate', this.x, 0, gains.join(' · '), amount ? kind : 'gold');
  }

  private hit(u: Unit, damage: number, frost = false) {
    if (u.hp <= 0 || this.status !== 'playing') return;
    u.hp -= damage;
    u.hit = 0.1;
    const icy = frost && u.kind !== 'chest';
    if (icy) {
      if (!u.chill) this.cue('chill', u.x, u.d);
      u.chill = 2;
    }
    if (u.hp > 0) {
      if (!icy) this.cue('hit', u.x, u.d);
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
      this.cue('chest', u.x, u.d, this.tutorial ? 'Chest opened!' : '+25 gold · Frost');
    } else if (u.pack && --u.pack.remaining === 0) {
      const bonus = 5;
      this.gold += bonus;
      this.cue('chime', u.x, u.d, bonus + 'g', 'gold');
    } else this.cue('chime', u.x, u.d);
  }

  inLane(u: Unit) {
    return Math.abs(u.x - this.x) <= heroes[this.hero].width + (u.boss ? 0.38 : 0);
  }

  private impact({ target: t, power, counter, frost }: Bolt) {
    // Small parties can turn a duel around by dodging and lining up again.
    // Only the marked boss takes the bonus, never the splash targets.
    this.hit(t, power + (counter ? t.max * 0.07 : 0), frost);
    const ranger = this.hero === 'ranger';
    const width = ranger ? 0.72 : this.hero === 'mage' ? 1.54 : 1.92;
    for (const other of this.units) {
      if (other === t || other.kind === 'chest' || other.hp <= 0 || Math.abs(other.x - t.x) > width) continue;
      if (ranger) {
        if (other.d < t.d) continue;
        this.hit(other, power * 0.8, frost);
        if (!this.starTime) break;
      } else if (Math.abs(other.d - t.d) < 2.2) this.hit(other, power * (this.hero === 'mage' ? 0.52 : 0.75), frost);
    }
  }

  get recoil() {
    return this.shotInterval > 0 ? Math.max(0, this.cooldown / this.shotInterval) ** 2 : 0;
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
      const archer = this.hero === 'ranger';
      const counter = this.counterReady && target.boss;
      if (counter) this.counterReady = false;
      this.bolts.push({
        x: this.x + origin.x + (archer ? (source ? -0.12 : -0.31) : 0.27),
        d: origin.d + (archer && !source ? 1.58 : 0),
        target,
        power,
        counter,
        frost: this.frost > 0,
      });
    }
    this.cooldown =
      (stats.interval * 100) /
      (this.baseHaste + this.haste) /
      (this.starTime ? (this.hero === 'ranger' ? 2.5 : 1.55) : 1);
    this.shotInterval = this.cooldown;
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
        // This lesson starts on the dodge frame. A rumble here sounds like a hit.
        this.barricade(2.64, 20, false);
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
    const stride = 14 * dt * this.move;
    this.x += clamp(this.aim - this.x, -stride, stride);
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
    // Advance the gap coin and its pair of blades on the same frame.
    const next = this.rolls[0];
    const approach = next?.pattern === 'return' ? 1.44 : Math.max(1.28, 1.85 - this.stage * 0.06);
    if (next && this.time + approach >= next.at) {
      this.rolls.shift();
      this.roll(next.pattern, next.at - this.time + dt);
    }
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
    while (this.beat < plan.length && this.travel >= this.offsets[this.beat]) {
      const d = this.offsets[this.beat] + (this.beat === 0 ? 19 : 28) - this.travel + scroll;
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
      // Check where the leader was when the warning became visible,
      // including the delayed half of a sweep. Camping outside earns nothing.
      if (strike.time === strike.life) {
        strike.targeted = !!this.boss && !this.tutorial && Math.abs(this.x - strike.x) < strike.width;
      }
      strike.time -= dt;
      if (strike.time > 0) continue;
      this.dodged = Math.abs(this.x - strike.x) >= strike.width;
      if (!this.dodged) this.hurt(Math.ceil(this.party * (this.boss ? 0.34 : 0.24)), strike);
      else if (strike.targeted && !this.starTime && !this.ward) this.counterReady = true;
    }
    this.strikes = this.strikes.filter((s) => s.time > 0);
    for (const u of this.units) {
      // Chill slows personal movement, including flight and lateral motion.
      // The bridge and incoming attack timers still run in real time.
      const motion = dt - Math.min(u.chill, dt) * (u.boss ? 0.35 : 0.65);
      u.chill = Math.max(0, u.chill - dt);
      u.age += motion;
      u.hit = Math.max(0, u.hit - dt);
      u.d -= scroll + motion * u.speed;
      if (u.kind === 'bat') u.x = u.origin + 0.58 * Math.sin(u.age * 4 + u.id);
      if (u.boss && this.travel >= this.length) {
        u.d = Math.max(13, 24 - 8 * u.age);
        u.x = u.kind === 'drake' ? this.drakeX(u.age) : Math.sin(u.age * 0.72) * 2.35;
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
      if (bolt.d >= t.d) this.impact(bolt);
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
