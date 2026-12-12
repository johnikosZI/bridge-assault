import { Motion } from './motion.ts';
import { advanceRaider, isRaider, type Raider } from './raids.ts';
import { Adventure } from './adventure.ts';
import { Mastery, vows } from './mastery.ts';
import { perfectWindow } from './diamondLesson.ts';
import { Arts, alive } from './combat.ts';
import { awakenings, techniques, type Role } from './expedition.ts';
import { xpFor, type Talent } from './talents.ts';
import { guardianTurn, guardianX, advanceNative } from './encounters.ts';
import { perWorld, isFinale, trialLimit, crownLives } from './worlds.ts';
import { heroes, type Hero, type Chapter } from './heroes.ts';
import { rarity, dropSlot, receive, refund, type Item } from './gear.ts';
import { outfit, type Outfit } from './appearance.ts';
import { routes, clamp, maxMages, startingStats } from './campaign.ts';
import type { Save, Skill } from './campaign.ts';

export const edge = 3.35;
export const reach = 30;
export type Foe =
  | Raider
  | 'imp'
  | 'brute'
  | 'bat'
  | 'thief'
  | 'chest'
  | 'titan'
  | 'drake'
  | 'seer'
  | 'native'
  | 'totem'
  | 'sovereign';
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
  small?: boolean;
  role?: Role;
  flank?: number;
  hidden?: boolean;
  channel?: number;
  poison?: number;
  stun?: number;
  rally?: boolean;
  captive?: number;
  revealed?: boolean;
  veil?: number;
  pack?: { remaining: number; counter?: boolean; raid?: boolean };
}
export type Reward = { kind: Skill; amount: number };
export type Row = { d: number; left: Reward; right: Reward };
export type Strike = {
  x: number;
  width: number;
  time: number;
  life: number;
  type: 'slam' | 'fire' | 'hex' | 'wheel' | 'realm';
  delay?: number;
  targeted?: boolean;
  late?: boolean;
  vent?: boolean;
  fury?: boolean;
};
export type Bolt = {
  x: number;
  d: number;
  target: Unit;
  power: number;
  counter: boolean;
  frost: boolean;
  trigger?: boolean;
  burst?: boolean;
  echo?: boolean;
};
export type Cue =
  | 'burst'
  | 'blink'
  | 'chain'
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
  | 'march'
  | 'scatter'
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
  | 'relic'
  | 'swarm'
  | 'chill'
  | 'hit';
export type Effect = {
  sound: Cue;
  x: number;
  d: number;
  text?: string;
  gain?: Skill | 'gold' | 'guard' | 'diamonds';
};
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
      if (prev === 'r' && 'BgGHhvnNk'.includes(code)) spacing = 26;
      if ('abcpr'.includes(prev) && 'ws'.includes(code)) spacing = 28 - speed;
      if ('abcp'.includes(prev) && 'abcpr'.includes(code)) spacing = 14;
      offset += spacing;
    }
    return offset;
  });
}

type Roll = { at: number; pattern: 'aim' | 'split' | 'flank' | 'return' };

// On the original roads the first native wave escorts the crystal.
// Later chapters have dedicated crystal waves, sometimes more than one.
const pickupWindow = 1.05;
const escortsCrystal = (waves: string, i: number) =>
  waves[i] === 'k' || (i === waves.search(/[nN]/) && !waves.includes('k'));

// Schedule by arrival time. Leave space to commit to a gate, collect the full
// coin trail, and recover from a fire sweep before the next dodge.
function wheelRuns(waves: string, offsets: number[], speed: number, stage: number, end: number) {
  const reserved: [number, number][] = [];
  const crystals: number[] = [];
  for (let i = 0; i < waves.length; i++) {
    const start = offsets[i] / speed;
    const arrival = start + (i ? 28 : 19) / speed;
    const code = waves[i];
    if ('abcp'.includes(code)) reserved.push([arrival - 1.05, arrival + 1.05]);
    if (escortsCrystal(waves, i)) crystals.push(arrival);
    if (code === 'r') reserved.push([arrival - 8 / speed - 1.2, arrival + 1.9]);
    if ('ws'.includes(code)) reserved.push([start + 0.65, start + (code === 's' ? 5.4 : 3.85)]);
    if (code === 't') reserved.push([start + 2.9, start + 4.8]);
  }
  // A centered pincer can share a pickup window. Place the crystal
  // in its safe gap in wave(), and keep all other impacts away.
  const open = (t: number, centerGap = false) =>
    t < end - 0.85 &&
    (centerGap || crystals.every((c) => Math.abs(c - t) > pickupWindow)) &&
    reserved.every(([a, b]) => t < a || t > b);
  const runs: Roll[] = [];
  let beat = crystals.some((t) => Math.abs(t - 9.68) <= pickupWindow) ? 1 : 0;
  for (let t = 9.68; t < end; ) {
    const pair = beat % 3 === 1;
    const flank = stage >= 4 && beat % 6 === 4;
    if (!open(t, pair && !flank)) {
      t += 0.2;
      continue;
    }
    runs.push({ at: t, pattern: flank ? 'flank' : pair ? 'split' : 'aim' });
    beat++;
    // After the Carnival opens, a second blade can also chase a solo dodge.
    const follow = (pair && stage >= 2) || (stage >= 16 && beat % 3 === 0);
    if (follow && open(t + 1.65)) {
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
  readonly journey?: Adventure;
  readonly art: Arts;
  readonly mastery?: Mastery;
  readonly winged: boolean;
  get awakened() {
    return this.journey?.runes.size === 2;
  }
  get ability() {
    return this.awakened ? awakenings[this.hero].name : heroes[this.hero].ability;
  }
  get distance() {
    return this.tutorial ? this.trainingDistance : this.travel + (this.journey?.distance ?? 0);
  }
  get progress() {
    return (
      this.journey?.progress(this.travel / this.length, this.length / this.speed) ??
      (this.trial ? this.time / trialLimit : this.travel / this.length)
    );
  }
  choose(i: number) {
    return this.status === 'playing' && !!this.journey?.pick(this, i);
  }
  use(slot: 0 | 1) {
    if (
      (this.journey?.fury.escort && this.journey.fury.active) ||
      this.journey?.lesson.active ||
      this.journey?.riding
    )
      return false;
    if (this.journey?.signature.active)
      return slot === 0 ? this.journey.signature.use(this) : this.journey.signature.counter(this);
    if (slot === 0 && this.journey?.sky.egg) return this.journey.sky.hatch(this);
    if (slot === 0 && this.journey?.fury.active) return this.journey.fury.fire(this);
    if (slot === 0 && this.journey?.breakout.carrying) return this.journey.breakout.launch(this);
    if (slot === 0 && this.journey?.reversal.active) return this.journey.reversal.throw(this);
    const squad = this.journey?.company;
    if (squad?.fighting && slot === squad.button(this)) return squad.use(this);
    if (this.journey?.segment === 'rift' && slot === 0)
      return this.status === 'playing' && this.journey.rift.challenge(this.journey, this);
    const used = this.art.use(this, slot);
    if (used && !slot) this.motion.strike(this.hero, this.time);
    return used;
  }
  restore(count: number) {
    const amount = Math.min(count, this.losses - this.restored, maxMages - this.party);
    if (amount > 0) {
      this.party += amount;
      this.restored += amount;
    }
  }
  readonly hero: Hero;
  readonly chapter: Chapter;
  readonly realm: number;
  readonly gear: Outfit;
  readonly move: number;
  private readonly offsets: number[];
  private readonly rolls: Roll[];
  readonly tutorial: boolean;
  readonly trial: boolean;
  record = false;
  previousTime = 0;
  get clearTime() {
    return Math.max(1, Math.round(10 * this.time));
  }
  crownBonus = 0;
  shortcutXP = 0;
  lives = crownLives;
  guard: number;
  lesson = 0;
  walls: { x: number; d: number }[] = [];
  coins: { x: number; d: number }[] = [];
  found?: Item;
  salvage = 0;
  private rotation: number;

  readonly motion = new Motion();
  private trainingDistance = 0;
  private dodged = false;
  perfects = 0;
  private lastSlip = -Infinity;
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
  xp = 0;
  kills = 0;
  readonly initialXP: number;
  private readonly awardsXP: boolean;
  private readonly talents: Set<Talent>;
  private hammerWave = 0;
  private restored = 0;
  losses = 0;
  firstLoss = '';
  charge = 0;
  counterReady = false;
  starTime = 0;
  frost = 0;
  blessing = 0;
  relics: { x: number; d: number }[] = [];
  totem?: Unit;
  private rallied = false;
  readonly baseGuard: number;
  private spins = 0;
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
  drill = false;
  private resolved = false;
  get lastStand() {
    return !this.resolved && this.status === 'lost' && !!this.journey?.canRally(this);
  }
  rally() {
    if (!this.lastStand) return false;
    this.journey!.rally(this);
    this.status = 'playing';
    this.strikes = [];
    this.ward = 2;
    this.art.forget();
    return true;
  }

  constructor(stage: number, save: Save, trial = false, vow = -1) {
    this.trial = trial && isFinale(stage) && !!save.stars[stage];
    this.tutorial = stage === -1;
    this.stage = stage;
    const first = Math.floor(stage / perWorld) * perWorld;
    this.winged = stage >= 0 && save.stars.slice(first, first + perWorld).every((n) => n === 3);
    this.hero = save.hero;
    this.initialXP = save.xp;
    this.awardsXP = !this.tutorial || !save.trained;
    this.talents = new Set(this.tutorial ? [] : save.talents);
    this.chapter = this.tutorial
      ? { name: 'First Steps', boss: 'The Trial Keeper', form: 'titan', waves: '' }
      : routes[this.hero][stage];
    this.realm = heroes[this.hero].realms[Math.floor(Math.max(0, stage) / perWorld)];
    this.rotation = save.rotation;
    this.art = new Arts(this.tutorial || this.trial ? undefined : save);
    if (!this.tutorial && !this.trial) {
      this.journey = new Adventure(stage, this.realm, this.rotation);
      this.journey.prologue = stage < 2 && !save.stars[stage];
      this.journey.lesson.active = stage === 4 && !!save.stars[3] && !save.stars[4] && !save.diamondLesson;
      this.journey.intro = !stage && !this.rotation && !save.stars[0];
      if (save.stars[stage] && vows[vow]) {
        this.mastery = new Mastery(vow);
        this.journey.glass = vow === 1;
      }
    }
    const stats = startingStats(save);
    this.gear = outfit(save);
    this.move = this.tutorial ? 1 : stats.move / 100;
    this.charge = this.tutorial ? 0 : stats.charge;
    this.guard = this.baseGuard = stats.guard;
    this.party = stats.allies;
    this.basePower = stats.power;
    this.baseHaste = stats.haste;
    this.speed = 5 + Math.min(stage, 11) * 0.1 + Math.max(0, stage - 11) * 0.026;
    if (this.trial) {
      // The rematch begins at the duel. No additional gates, loot rolls
      // or campaign unlocks can be earned from this short encounter.
      this.chapter = { ...this.chapter, waves: '' };
      this.length = 0;
      this.offsets = [];
      this.rolls = [];
      return;
    }
    this.offsets = schedule(this.chapter.waves, this.speed);
    this.length = this.tutorial ? 9 : this.offsets[this.offsets.length - 1] + 33;
    this.rolls = this.tutorial
      ? []
      : wheelRuns(this.chapter.waves, this.offsets, this.speed, stage, this.length / this.speed);
    if (this.tutorial) {
      this.party = 5;
      this.guard = 0;
      this.rows.push({ d: 14, left: gifts.a[0], right: gifts.a[1] });
    }
  }

  get feats() {
    return Math.min(2, this.perfects) + (this.journey?.feats ?? 0);
  }
  get companyStar() {
    return this.party >= 10 || this.art.surges >= 2;
  }
  get stars() {
    return !this.drill && !this.trial && !this.tutorial && this.status === 'won'
      ? 1 + Number(this.companyStar) + Number(this.journey?.goal.met && this.feats >= this.journey.required)
      : 0;
  }

  bank(save: Save) {
    if (this.drill || this.resolved || this.status === 'playing') return;
    this.journey?.vanguard.settle(this);
    this.resolved = true;
    if (this.stars && this.journey) {
      this.shortcutXP = this.journey.pursued ? 200 : this.journey.rift.outcome === 'opened' ? 120 : 0;
      if (this.journey.company.won) {
        this.gold += 60;
        this.xp += 120;
        if (this.journey.breachRun) this.shortcutXP += 120;
      }
      this.xp += this.shortcutXP;
    }
    save.xp = Math.min(Number.MAX_SAFE_INTEGER, save.xp + this.xp);
    if (this.trial) {
      const best = save.trials[this.realm];
      if (this.status === 'won' && (!best || this.time < best)) {
        this.record = true;
        save.trials[this.realm] = this.time;
        if (!best) this.crownBonus = 100;
      }
      this.gold += this.crownBonus;
      save.gold += this.gold;
      return;
    }
    let item: Item | undefined;
    if (this.tutorial) {
      this.gold = save.trained ? 0 : 60;
      if (!save.trained) item = { slot: 'weapon', level: 1, style: 0 };
      save.trained = true;
    } else {
      if (this.stage === 4 && !this.journey?.lesson.active) save.diamondLesson = true;
      save.rotation++;
      const marks = Number(!!this.journey?.rift.prize) + Number(!!this.journey?.moon.prize);
      if (this.stars)
        item = {
          ...(marks ? { marks } : {}),
          slot: dropSlot(this.stage),
          ...(this.stars === 3 && save.stars[this.stage] < 3 ? { crowned: true } : {}),
          ...(this.journey?.company.won ? { enchanted: true } : {}),
          level: Math.min(routes[this.hero].length + 2, this.stage + 2 + marks),
          style: (this.rotation + this.stage + 2) % 3,
        };
    }
    if (item) {
      const j = this.journey;
      // Favour the active style on tactical wins. Against identical
      // gear, show the power the player isn't already wearing.
      const worn = save.bag[save[item.slot]];
      if (
        j &&
        rarity(item) === 3 &&
        (worn && rarity(worn) === 3
          ? !worn.alternate
          : j.signature.perfect ||
            j.company.won ||
            j.counter.count ||
            j.reserve.state === 'flanked' ||
            j.reversal.perfect)
      )
        item.alternate = true;
      if (receive(save, item)) this.found = item;
      else this.salvage = refund(item);
    }
    this.gold += this.salvage;
    this.mastery?.bank(save, this);
    if (this.stars) {
      this.previousTime = save.times[this.stage];
      this.record = !!this.previousTime && this.clearTime < this.previousTime;
      if (!this.previousTime || this.record) save.times[this.stage] = this.clearTime;
      this.gold += 40 + this.stage * 8 + this.stars * 10;
      if (!save.stars[this.stage]) this.gold += 35;
      save.stars[this.stage] = Math.max(save.stars[this.stage], this.stars);
    }
    save.gold += this.gold;
  }

  cue(sound: Cue, x: number, d: number, text?: string, gain?: Effect['gain']) {
    this.effects.push({ sound, x, d, text, gain });
  }

  cast() {
    if (
      this.status !== 'playing' ||
      this.journey?.lesson.active ||
      this.journey?.riding ||
      this.journey?.signature.active ||
      (this.journey?.fury.escort && this.journey.fury.active) ||
      this.charge < 100 ||
      this.starTime > 0 ||
      this.journey?.prompt ||
      (this.tutorial && this.lesson !== 8)
    )
      return;
    this.charge = 0;
    if (this.art.alt.has('neck')) this.restore(4);
    this.motion.strike(this.hero, this.time);
    this.starTime = this.hero === 'mage' ? 4 : 5;
    this.cue(
      this.hero === 'mage' ? 'star' : this.hero === 'ranger' ? 'volley' : 'shield',
      this.x,
      0,
      this.ability + '!',
    );
    if (this.awakened) this.art.awaken(this);
    this.journey?.heroStar.cast(this);
    if (this.hero === 'paladin') {
      const restore = this.talents.has('aegis') ? 5 : 3;
      this.guard += clamp(this.baseGuard + restore - this.guard, 0, restore);
      if (this.talents.has('rally') && this.restored < this.losses && this.party < maxMages) {
        this.restored++;
        this.party++;
      }
    }
    if (this.talents.has('whiteout') || this.talents.has('blizzard')) this.frost = Math.max(this.frost, 5);
    if (this.hero === 'mage')
      for (const u of this.units)
        if (u.kind !== 'chest' && !u.hidden)
          this.hit(
            u,
            u.boss
              ? u.max * (this.talents.has('nova') ? 0.15 : 0.12)
              : u.role
                ? u.max * (u.role === 'spider' ? 0.1 : 0.52)
                : u.max,
          );
  }

  spawn(kind: Foe, x: number, d: number) {
    const tier = Math.max(0, this.stage);
    const boss = kind === 'titan' || kind === 'drake' || kind === 'seer' || kind === 'sovereign';
    const scale = 1 + tier * 0.2 + tier ** 2 * 0.034;
    const hp = boss
      ? (810 + tier * 295 + tier ** 2 * 43) * (this.trial ? 1.05 : isFinale(tier) ? 1.36 : 1)
      : isRaider(kind)
        ? (kind === 'ironback' ? 9 : 4) * scale * (1 + Math.min(16, tier) * 0.18)
        : { chest: 14, imp: 6, brute: 25, bat: 5, thief: 11, native: 7, totem: 18 }[kind] * scale;
    const speed =
      kind === 'native'
        ? 2.63
        : kind === 'thief'
          ? 1
          : kind === 'bat'
            ? 4.5
            : kind === 'imp'
              ? 2.1
              : kind === 'brute'
                ? 1.55
                : 0;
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
    } else if (code === 'n' || code === 'N' || code === 'k') {
      if (escortsCrystal(this.chapter.waves, index)) {
        const arrival = (this.offsets[index] + 28) / this.speed;
        const centerGap = this.rolls.some(
          (r) => r.pattern === 'split' && Math.abs(r.at - arrival) <= pickupWindow,
        );
        this.relics.push({ x: centerGap ? 0 : side * 2.5, d });
      }
      this.swarm(code === 'N' ? 14 : code === 'k' ? 4 : 6, d, side);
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

  swarm(count: number, d: number, side: number) {
    const pack = { remaining: count };
    this.cue('swarm', 0, d);
    for (let i = 0; i < count; i++) {
      const x = side * (((i % 5) - 2) * 1.42 + (Math.floor(i / 5) % 2 ? 0.58 : 0));
      const u = this.spawn('native', x, d + Math.floor(i / 5) * 1.94 + (i % 2) * 0.64);
      u.pack = pack;
      if (this.boss) u.speed = 3.72;
    }
  }

  get stopped() {
    return !!this.journey?.bond.freeze || (this.realm === 4 && this.blessing > 0);
  }
  get shielded() {
    return !!this.totem && this.totem.hp > 0 && this.realm !== 3;
  }

  addCharge(n: number) {
    this.charge = Math.min(100, this.charge + n);
  }

  private imbue(seconds: number) {
    this.frost = Math.max(this.frost, seconds + (this.talents.has('rime') ? 3 : 0));
  }

  private collectRune(x: number) {
    if (this.talents.has('conduit')) this.addCharge(20);
    const guard = this.realm === 1 ? 2 : this.realm === 2 ? 4 : this.realm === 5 ? 6 : 0;
    if (guard) {
      this.guard += guard;
      this.cue('relic', x, 0, '+' + guard + ' guard', 'guard');
    } else this.cue('relic', x, 0);
    switch (this.realm) {
      case 0:
        this.reward({ kind: 'mages', amount: 3 });
        break;
      case 1:
        this.imbue(8);
        break;
      case 2:
        this.blessing = 6;
        break;
      case 3:
        this.blessing = 5;
        break;
      case 4:
        this.blessing = 4;
        break;
      case 6:
        this.charge = 100;
        this.blessing = 5;
        break;
      case 7:
        this.blessing = 6;
        this.imbue(6);
        break;
    }
  }

  private relicStep(dt: number, scroll: number) {
    const previous = this.blessing;
    this.blessing = Math.max(0, previous - dt);
    if (this.realm === 3) {
      // Award exactly five pulses even when frames straddle whole seconds.
      const growth = Math.ceil(previous) - Math.ceil(this.blessing);
      const overflow = Math.max(0, this.party + growth - maxMages);
      this.party += growth - overflow;
      this.gold += overflow * 5;
    }
    for (const rune of this.relics) {
      rune.d -= scroll;
      if (rune.d <= 0 && Math.abs(rune.x - this.x) < 1.08) this.collectRune(rune.x);
    }
    this.relics = this.relics.filter((r) => r.d > 0);
  }

  private barricade(x: number, d: number, announce = true) {
    this.walls.push({ x, d });
    for (let i = 1; i <= 4; i++) this.coins.push({ x, d: d - i * 2 });
    if (announce) this.cue('wall', x, d);
  }

  mark(x: number, width: number, life: number, type: Strike['type'], delay = 0) {
    this.strikes.push({ x, width, life, time: life, type, delay });
    if (!delay && type !== 'wheel') this.cue('warning', x, 0);
  }

  private roll(pattern: Roll['pattern'], life: number) {
    // Mix the world's own danger into the blade rhythm, keeping the same
    // protected arrival windows around gates and barricades.
    if (pattern === 'aim' && this.stage > 0 && ++this.spins % 2 === 0) {
      const side = this.x < 0 ? -1 : 1;
      if (this.realm === 0 || this.realm === 5) {
        const gap = this.realm === 0 ? 0 : -side * 2.8;
        for (const lane of [-2.8, 0, 2.8]) if (lane !== gap) this.mark(lane, 1.47, life, 'realm');
      } else if (this.realm === 2 || this.realm === 4) this.mark(side * 2.1, 2.12, life, 'realm');
      else this.mark(clamp(this.x, -2.8, 2.8), this.realm === 1 ? 1.8 : 1.52, life, 'realm');
      return;
    }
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
    if (this.journey?.fury.begin(this)) {
      this.attack = 1.4;
      return;
    }
    if (this.journey?.startChannel(this)) {
      this.attack = 2.1;
      return;
    }
    const count = this.attacks++;
    // Midway through an outer-world duel, the local creatures rally.
    // Wait for a turn boundary so this never covers a delayed sweep.
    if (unit.kind !== 'sovereign' && this.stage >= 12 && !this.rallied && unit.hp < unit.max * 0.62) {
      this.rallied = true;
      this.swarm(4 + Math.floor((this.stage - 12) / 5), 15, unit.x < 0 ? -1 : 1);
      this.mark(this.x, 1.55, 1.32, 'realm');
      this.attack = 2.45;
      return;
    }
    if (unit.kind === 'sovereign') {
      const turn = guardianTurn(
        this.realm,
        count,
        this.trial ? Math.min(0.32, unit.hp / unit.max) : unit.hp / unit.max,
        this.x,
      );
      for (const m of turn.hits) this.mark(m.x, m.width, m.life, m.type, m.delay);
      if (turn.swarm) this.swarm(turn.swarm, 15, unit.x < 0 ? -1 : 1);
      if (turn.ward) {
        this.totem = this.spawn('totem', unit.x < 0 ? 2.67 : -2.67, 9);
        this.cue('shield', this.totem.x, 9);
      }
      this.attack = turn.duration;
      return;
    }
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
      const pack = { remaining: 5, counter: true };
      for (let i = 0; i < 5; i++) this.spawn('bat', side * (3 - i * 1.5), unit.d + i * 0.9).pack = pack;
      this.cue('swarm', 0, unit.d);
    } else if (unit.kind === 'titan' && count % 3 === 1) {
      this.mark(-3, 1.9, delay, 'slam');
      this.mark(3, 1.9, delay, 'slam');
    } else {
      this.mark(this.x, unit.kind === 'titan' ? 1.85 : 1.5, delay, unit.kind === 'seer' ? 'hex' : 'slam');
    }
    this.attack = delay + (unit.kind === 'drake' ? 2.05 : 1.25) - (unit.hp < unit.max * 0.4 ? 0.55 : 0);
  }

  hurt(amount: number, strike?: Strike, source = 'Enemy contact') {
    if (this.status !== 'playing') return;
    if (this.starTime > 0) {
      if (this.time - this.motion.blockedAt > 0.18) this.motion.blockedAt = this.time;
      return;
    }
    if (this.ward > 0) return;
    // Guard still protects allies, but every unprotected impact cracks
    // the crown once. The normal grace period prevents a swarm double hit.
    if (strike && this.art.parry > 0) {
      this.motion.blockedAt = this.time;
      this.art.parry = 0;
      if (this.journey && !this.journey.counter.life) this.journey.counter.start(this, this.x, 0);
      this.counterReady = true;
      this.art.prime(this);
      this.ward = 0.6;
      this.cue('shield', this.x, 0, 'Counter!');
      return;
    }
    if (strike && this.art.shield(this)) {
      this.motion.blockedAt = this.time;
      return;
    }
    if (strike && this.journey) {
      this.journey.strike(this);
      if (this.status !== 'playing') return;
    }
    if (this.journey?.cursed && strike) amount += 2;
    if (this.units.some((u) => u.rally && u.hp > 0)) amount += 2;
    if (this.trial && --this.lives === 0) {
      this.status = 'lost';
      this.cue('lose', this.x, 0);
      return;
    }
    if (this.journey && this.journey.segment !== 'road' && strike) amount += this.stage < 3 ? 0 : 1;
    const extraWard = this.guard > 0 && this.talents.has('fortress') ? 0.25 : 0;
    if (this.guard > 0) {
      const blocked = Math.min(this.guard, amount);
      this.guard -= blocked;
      this.motion.blockedAt = this.time;
      if (strike && this.art.alt.has('armor') && this.boss && !this.journey?.sealed) {
        this.art.spark(this.boss, 0x91ff69, { x: this.x, d: 1 });
        this.hit(this.boss, this.boss.max * 0.08);
        if (this.status !== 'playing') return;
      }
      amount -= blocked;
      this.cue('block', this.x, 0, 'Blocked ' + blocked);
      if (!amount) {
        this.ward = 0.6 + extraWard;
        return;
      }
    }
    if (this.tutorial) amount = Math.min(amount, this.party - 1);
    if (!amount) return;
    this.motion.injuredAt = this.time;
    // The impact sound and shake belong to a damaging strike. Fully blocked
    // strikes already have shield feedback, and misses should pass quietly.
    if (strike)
      this.cue(
        strike.type === 'slam' || strike.type === 'wheel' || strike.type === 'realm' ? 'smash' : strike.type,
        strike.x,
        0,
      );
    if (amount >= this.party && this.art.rewind(this)) return;
    this.firstLoss ||=
      (strike
        ? { slam: 'Ground slam', wheel: 'Saw', hex: 'Hex', fire: 'Fire', realm: 'Wild magic' }[strike.type]
        : source) +
      ' · ' +
      Math.floor(this.time / 60) +
      ':' +
      String(Math.floor(this.time % 60)).padStart(2, '0');
    this.art.lost(Math.min(amount, this.party));
    this.losses += Math.min(amount, this.party);
    this.party = Math.max(0, this.party - amount);
    this.ward = 0.65 + extraWard;
    this.cue('hurt', this.x, 0, '−' + amount);
    if (!this.party) {
      this.status = 'lost';
      this.cue('lose', this.x, 0);
    }
  }

  reward({ kind, amount }: Reward) {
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

  hit(u: Unit, damage: number, frost = false, quiet = false) {
    if (u.hp <= 0 || u.veil || this.status !== 'playing') return;
    if (u.chill > 0 && this.talents.has('frostbite')) damage *= 1.15;
    const journey = this.journey;
    if (u.boss && journey?.sealed) return;
    if (u.boss && u.poison && journey?.wild === 'venom') damage *= 1.22;
    if (
      journey &&
      u.role !== 'shield' &&
      this.units.some((v) => v.role === 'shield' && v.hp > 0 && v.d < u.d && Math.abs(v.x - u.x) < 1.65)
    )
      damage *= 0.18;
    u.hp -= u.boss && this.shielded ? damage * 0.22 : damage;
    if (u.boss && journey && journey.segment === 'boss' && journey.phase < 3) {
      u.hp = Math.max(u.hp, u.max * (journey.phase === 1 ? 0.68 : 0.34));
    }
    u.hit = 0.1;
    const icy = frost && u.kind !== 'chest' && u.kind !== 'totem';
    if (icy) {
      if (!u.chill) this.cue('chill', u.x, u.d);
      u.chill = this.talents.has('deepChill') ? 3 : 2;
    }
    if (u.hp > 0) {
      if (!icy && !quiet) this.cue('hit', u.x, u.d);
      return;
    }
    if (u.role) {
      journey?.defeated(this, u);
      if (['anchor', 'web', 'egg', 'cage'].includes(u.role)) {
        this.cue('chime', u.x, u.d);
        return;
      }
    }
    if (u.kind === 'totem') {
      this.totem = undefined;
      this.counterReady = true;
      this.cue('chime', u.x, u.d);
      return;
    }
    if (u.kind === 'native' && this.realm === 3 && !u.small && u.d > 3) {
      for (const dir of [-1, 1]) {
        const spore = this.spawn('native', clamp(u.x + dir * 0.69, -3.5, 3.5), u.d + 1.36);
        spore.small = true;
        spore.hp = spore.max = u.max * 0.3;
        spore.pack = u.pack;
        if (u.pack) u.pack.remaining++;
      }
    }
    const xp = u.pack?.raid ? 1 : xpFor(u.kind, u.small);
    if (xp) {
      this.kills++;
      this.art.killed(this);
      if (this.awardsXP) this.xp += xp;
    }
    if (u.kind === 'thief' && this.talents.has('vow') && this.party < maxMages) this.party++;
    // Raiders give kill XP and trigger kill-based skills. Their squad pays
    // gold and refunds technique time once instead of charging every kill.
    const raider = isRaider(u.kind) || !!u.pack?.raid;
    this.gold += u.role || raider ? 0 : u.boss ? 20 : u.kind === 'chest' ? 25 : u.kind === 'brute' ? 5 : 1;
    if (u.boss) {
      this.status = 'won';
      this.journey?.reserve.returnHome(this);
      this.cue('win', u.x, u.d);
      return;
    }
    if (!this.starTime) {
      const points = raider
        ? 0
        : u.small
          ? 1
          : u.kind === 'native'
            ? 4
            : u.kind === 'brute' || u.kind === 'thief'
              ? 22
              : this.stage >= 12
                ? 7
                : 9;
      this.addCharge(points + (xp && this.talents.has('spark') ? 1 : 0));
    }
    if (u.kind === 'chest') {
      this.imbue(8);
      this.cue('chest', u.x, u.d, this.tutorial ? 'Chest opened!' : '+25 gold · Frost');
    } else if (u.pack && --u.pack.remaining === 0) {
      if (raider) this.art.recover(0.75);
      if (this.talents.has('coldSnap')) this.frost = Math.max(this.frost, 3);
      if (this.talents.has('kindle')) this.addCharge(8);
      if (this.art.legendary.has('armor') && this.guard < this.baseGuard + 2) this.guard++;
      if (u.pack.counter) this.counterReady = true;
      const bonus = raider ? 1 : 5;
      this.gold += bonus;
      this.cue('chime', u.x, u.d, bonus + 'g', 'gold');
    } else this.cue(raider ? 'scatter' : 'chime', u.x, u.d);
  }

  inLane(u: Unit) {
    return Math.abs(u.x - this.x) <= heroes[this.hero].width + (u.boss ? 0.38 : 0);
  }

  private impact(bolt: Bolt) {
    const { target: t, power, counter, frost } = bolt;
    const runes = this.journey?.runes;
    // Small parties can turn a duel around by dodging and lining up again.
    // Only the marked boss takes the bonus, never the splash targets.
    const beforeSplit = this.units.length;
    const counterDamage = (this.trial ? 0.1 : 0.07) + (this.talents.has('mark') ? 0.02 : 0);
    this.hit(t, power + (counter ? t.max * counterDamage : 0), frost);
    this.art.proc(this, bolt);
    const ranger = this.hero === 'ranger' || !!runes?.has('pierce');
    const mage = this.hero === 'mage';
    const width = ranger ? 0.72 : mage ? 1.54 * (this.talents.has('orbit') ? 1.25 : 1) : 1.92;
    const depth = this.talents.has('sweep') ? 3.3 : 2.2;
    const splash = mage
      ? this.talents.has('starburst')
        ? 0.65
        : 0.52
      : this.talents.has('radiance')
        ? 0.9
        : 0.75;
    let pierces = (this.talents.has('skewer') ? 2 : 1) + (runes?.has('pierce') ? 2 : 0);
    for (let i = 0; i < beforeSplit; i++) {
      const other = this.units[i];
      if (
        other === t ||
        other.hidden ||
        other.kind === 'chest' ||
        other.hp <= 0 ||
        Math.abs(other.x - t.x) > width
      )
        continue;
      if (ranger) {
        if (other.d < t.d) continue;
        this.hit(other, power * (this.talents.has('barbs') ? 0.95 : 0.8), frost);
        if (runes?.has('bounce') && bolt.trigger) this.art.ricochet(this, other, power);
        if (!this.starTime && --pierces === 0) break;
      } else if (Math.abs(other.d - t.d) < depth) this.hit(other, power * splash, frost);
    }
  }

  get recoil() {
    return this.shotInterval > 0 ? Math.max(0, this.cooldown / this.shotInterval) ** 2 : 0;
  }

  private fire() {
    const stats = heroes[this.hero];
    const targets = this.units.filter((u) => alive(u) && this.inLane(u) && u !== this.journey?.ambush.actor);
    const split = this.journey?.gates.split(this);
    const flank = split
      ? this.units
          .filter(
            (u) =>
              alive(u) &&
              u !== this.journey?.ambush.actor &&
              Math.abs(u.x + this.x) <= stats.width &&
              !this.inLane(u),
          )
          .sort((a, c) => a.d - c.d)
      : [];
    if (!targets.length && !flank.length) return;
    if (
      (this.journey?.reversal.active || this.journey?.fury.active || this.journey?.signature.active) &&
      !targets.some((u) => !u.boss) &&
      !flank.some((u) => !u.boss)
    )
      return;
    const score = (u: Unit) =>
      u.d +
      Math.abs(u.x - this.x) * 2.6 -
      (u.role === 'anchor' || u.role === 'web' || u.role === 'cage'
        ? 26
        : u.kind === 'totem'
          ? 24
          : u.kind === 'chest'
            ? 12
            : 0);
    targets.sort((a, b) => score(a) - score(b));
    const count = Math.min(9, this.party);
    const power =
      (((this.party / count) * (this.basePower + this.power)) / 100) *
      this.art.volley(this) *
      stats.damage *
      (this.talents.has('verdict') && ++this.hammerWave % 4 === 0 ? 1.3 : 1) *
      (this.blessing && (this.realm === 2 || this.realm === 7) ? 2 : 1) *
      (this.starTime ? (this.hero === 'ranger' ? 1.35 : 2) : 1);
    const pending = new Map<Unit, number>();
    for (const b of this.bolts) pending.set(b.target, (pending.get(b.target) ?? 0) + b.power);
    if (flank.length) {
      for (let i = 0; i < 4; i++) {
        const target = flank[i % flank.length];
        this.bolts.push({
          x: -this.x + (i % 2 ? 0.47 : -0.47),
          d: 0.2,
          target,
          power: power * 1.3,
          frost: this.frost > 0 || !!this.journey?.runes.has('ice'),
          counter: false,
          echo: true,
        });
      }
    }
    for (let i = 0; targets.length && i < count; i++) {
      const target = targets.find((t) => t.hp > (pending.get(t) ?? 0)) ?? targets[i % targets.length];
      pending.set(target, (pending.get(target) ?? 0) + power);
      const source = this.shot++ % (split ? this.party - 4 : this.party);
      const origin = formation(source, split ? this.party - 4 : this.party, this.x);
      const archer = this.hero === 'ranger';
      const counter = this.counterReady && target.boss;
      if (counter) this.counterReady = false;
      this.bolts.push({
        x: this.x + origin.x + (archer ? (source ? -0.12 : -0.31) : 0.27),
        d: origin.d + (archer && !source ? 1.58 : 0),
        target,
        power,
        counter,
        frost: this.frost > 0 || !!this.journey?.runes.has('ice'),
      });
      if (!i) this.art.armed(this, this.bolts[this.bolts.length - 1]);
    }
    this.cooldown =
      (stats.interval * 100) /
      (this.baseHaste + this.haste) /
      (this.blessing && this.realm === 6 ? 2 : 1) /
      (this.starTime ? (this.hero === 'ranger' ? 2.5 : 1.55) : 1);
    this.shotInterval = this.cooldown;
    if (targets.length) this.motion.strike(this.hero, this.time);
    this.cue(this.hero === 'ranger' ? 'bow' : this.hero === 'paladin' ? 'hammer' : 'cast', this.x, 0);
  }

  get instruction() {
    const spell = heroes[this.hero].ability;
    return [
      'Drag left onto the blue gate to recruit allies.',
      'Aim right at the chest. Frost slows enemies your shots hit.',
      'Dodge the fire! Move out of the red lane.',
      'Follow the coins through the gap in the spikes.',
      'Aim at the thief. Defeat enemies to earn hero XP.',
      'Steer right into the glowing crystal for this world’s power.',
      'Aim at the seal. Tap ' + techniques[this.hero][0].short + ' (Q) to interrupt the amber cast.',
      this.hero === 'mage'
        ? 'Tap Blink (E) to jump clear of the fire.'
        : this.hero === 'ranger'
          ? 'Tap Freezing Trap (E) to stop the charging beast.'
          : 'Tap Divine Heal (E) to restore your missing knights.',
      this.charge < 100 ? 'Keep aiming at the Keeper!' : 'Aim at the Keeper and tap ' + spell + ' or press Space.',
    ][this.lesson];
  }

  // Training can wait at a gate indefinitely. Move the deck by the same
  // amount as the lesson prop, without advancing the lesson progress bar.
  private approach(prop: { d: number }, speed: number, stop: number, dt: number) {
    const step = Math.min(speed * dt, Math.max(0, prop.d - stop));
    prop.d -= step;
    this.trainingDistance += step;
  }

  private practice(dt: number) {
    const next = () => {
      this.lesson++;
      this.travel = this.lesson;
    };
    if (this.lesson === 0) {
      if (this.rows.length) {
        const row = this.rows[0];
        this.approach(row, 5, this.x < -0.95 ? 0 : 3, dt);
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
      if (chest) this.approach(chest, 4, 8, dt);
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
        this.relics.push({ x: 2.55, d: 12 });
      }
    } else if (this.lesson === 5) {
      const crystal = this.relics[0];
      if (crystal) this.approach(crystal, 5, Math.abs(crystal.x - this.x) < 1.08 ? 0 : 3, dt);
      else {
        next();
        this.charge = 0;
        const seal = this.spawn('totem', 0, 12);
        seal.hp = seal.max = 100;
        seal.channel = 2.5;
      }
    } else if (this.lesson === 6) {
      if (this.art.trained[0]) {
        this.units = [];
        this.bolts = [];
        next();
        if (this.hero === 'mage') this.mark(this.x, 1.57, 1.6, 'fire');
      } else if (this.units[0]) this.units[0].channel = 3 - (this.units[0].age % 3);
    } else if (this.lesson === 7) {
      if (!this.art.trained[1]) {
        // The demonstration waits on the last beat until the input arrives.
        if (this.hero === 'mage') {
          if (!this.strikes.length) this.mark(this.x, 1.57, 1.6, 'fire');
          this.strikes[0].time = Math.max(0.26, this.strikes[0].time);
          this.strikes[0].x = this.x;
        }
        if (this.hero === 'ranger') {
          if (!this.units.length) {
            const beast = this.spawn('ironback', this.x, 15);
            beast.hp = beast.max = 100000;
            beast.speed = 4;
          }
          const beast = this.units[0];
          beast.d = Math.max(7, beast.d);
          beast.x = this.x;
        }
        if (this.hero === 'paladin' && this.losses === this.restored && this.party > 2) {
          this.party -= 2;
          this.losses += 2;
        }
        return;
      }
      this.strikes = [];
      this.units = [];
      this.bolts = [];
      next();
      this.charge = 100;
      this.boss = this.spawn('titan', 0, 14);
      this.boss.max = this.boss.hp = 65;
    }
  }

  private steer(dt: number) {
    this.aim = clamp(this.aim, -edge, edge);
    const stride = 14 * dt * this.move;
    this.x += clamp(this.aim - this.x, -stride, stride);
  }
  // Overlapping attacks share one visual warning for the closest impact.
  get danger() {
    if (this.starTime || this.ward || this.art.parry > 0 || !this.strikes.length || this.art.shieldReady(this))
      return undefined;
    let first: Strike | undefined;
    for (const s of this.strikes) {
      if (
        s === this.journey?.vanguard.line ||
        (s.delay ?? 0) > 0 ||
        s.time > 1.15 ||
        Math.abs(this.x - s.x) >= s.width
      )
        continue;
      if (!first || s.time < first.time) first = s;
    }
    return first;
  }
  step(dt: number) {
    if (this.status !== 'playing' || this.journey?.prompt) return;
    if (this.journey?.intro && this.journey.liveFork) dt *= 0.52;
    const beforeX = this.x;
    const beforeDistance = this.distance;
    if (this.journey?.lesson.active) {
      this.steer(dt);
      this.motion.advance(dt, 0, this.x - beforeX, this.time);
      this.journey.lesson.step(this, dt);
      return;
    }
    this.time += dt;
    if (this.trial && this.time > trialLimit) {
      this.time = trialLimit;
      this.status = 'lost';
      this.cue('lose', this.x, 0);
      return;
    }
    if (this.journey?.riding) {
      const j = this.journey;
      this.steer(dt);
      j.distance += dt * this.speed;
      this.motion.advance(dt, 0, 0, this.time);
      j.sky.step(j, this, dt);
      if (!j.riding) {
        this.ward = Math.max(this.ward, 1.8);
        j.announce(this, 'Next gate ×2', 1.3);
      }
      return;
    }
    this.ward = Math.max(0, this.ward - dt);
    this.frost = Math.max(0, this.frost - dt);
    if (this.starTime > 0) {
      const remaining = Math.max(0, this.starTime - dt);
      if (this.hero === 'mage') this.art.starfall(this, remaining);
      this.starTime = remaining < 1e-9 ? 0 : remaining;
      if (this.status !== 'playing') return;
    }
    this.steer(dt);
    if (this.tutorial) this.practice(dt);
    if (this.journey) this.journey.reserve.flash = Math.max(0, this.journey.reserve.flash - dt);
    this.journey?.counter.step(this, dt);
    if (this.status !== 'playing') return;
    this.art.step(this, dt);
    this.journey?.gates.step(this, dt);
    if (this.status !== 'playing') return;
    const extension = !!this.journey && this.travel >= this.length;
    const j = this.journey;
    if (j?.visits && !extension) j.ambush.step(j, this, dt);
    if (this.status !== 'playing') return;
    const scroll = j?.ambushed
      ? 0
      : extension
        ? this.journey!.step(this, dt)
        : this.tutorial
          ? this.lesson === 3
            ? dt * 5
            : 0
          : Math.min(this.length - this.travel, dt * this.speed);
    this.mastery?.step(this, dt);
    this.relicStep(dt, scroll);
    if (this.tutorial && this.lesson >= 2 && this.lesson <= 4) this.trainingDistance += dt * 5;
    for (const wall of this.walls) {
      wall.d -= scroll;
      if (wall.d <= 0) {
        this.missedWall = Math.abs(this.x - wall.x) > 1.24;
        if (this.missedWall) this.hurt(Math.ceil(this.party * 0.35), undefined, 'Barricade');
        else {
          if (this.art.alt.has('legs')) this.imbue(8);
          if (this.art.legendary.has('legs')) this.addCharge(15);
          if (this.talents.has('slip')) this.guard++;
          this.cue('dodge', this.x, 0, 'Clear!');
        }
      }
    }
    this.walls = this.walls.filter((w) => w.d > 0);
    // Advance the gap coin and its pair of blades on the same frame.
    const next = this.rolls[0];
    const approach = next?.pattern === 'return' ? 1.44 : Math.max(1.28, 1.85 - this.stage * 0.06);
    const roadTime = (this.travel + scroll) / this.speed;
    if (next && !j?.ambushed && roadTime + approach >= next.at) {
      this.rolls.shift();
      this.roll(next.pattern, next.at - roadTime + dt);
    }
    for (const coin of this.coins) {
      coin.d -= scroll;
      if (coin.d <= 0 && Math.abs(this.x - coin.x) < 1.12) {
        this.gold += 3;
        this.addCharge(this.talents.has('trail') ? 11 : 7);
        this.cue('coin', coin.x, 0);
      }
    }
    this.coins = this.coins.filter((c) => c.d > 0);
    if (!this.tutorial && !extension) this.travel += scroll;
    if (this.motion.advance(dt, this.distance - beforeDistance, this.x - beforeX, this.time)) {
      this.cue('step', this.x, 0);
    }
    const plan = this.chapter.waves;
    while (this.beat < plan.length && this.travel >= this.offsets[this.beat]) {
      const d = this.offsets[this.beat] + (this.beat === 0 ? 19 : 28) - this.travel + scroll;
      this.wave(plan[this.beat], d, this.beat);
      this.beat++;
    }
    this.journey?.raids.step(this, dt);
    if (j && !j.visits) j.sky.step(j, this, dt);
    if (!this.boss && this.travel >= this.length && (!this.journey || this.journey.segment === 'boss')) {
      this.boss = this.spawn(this.chapter.form, 0, 24);
      if (j?.ambush.outcome === 'repelled') this.counterReady = true;
      if (this.journey) {
        this.boss.hp = this.boss.max *= this.journey.finale ? 2.72 : 2.15;
      }
      this.cue('boss', 0, 15);
    }
    for (const row of this.rows) {
      if (!this.tutorial) row.d -= scroll;
      if (row.d <= 0) {
        const gift = this.x <= 0 ? row.left : row.right;
        this.reward(gift);
        this.journey?.gates.take(this, gift.kind);
        if (this.journey && gift.kind !== 'mages') this.art.armGate(gift.kind);
        if (gift.kind === 'mages' && this.talents.has('bulwark')) this.guard++;
        if (gift.kind === 'power' && this.talents.has('weave')) this.haste += 8;
      }
    }
    this.rows = this.rows.filter((row) => row.d > 0);
    for (const strike of this.strikes) {
      if (this.stopped && this.boss) continue;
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
      if (
        this.journey &&
        strike.time <= perfectWindow &&
        Math.abs(this.x - strike.x) < strike.width &&
        !this.starTime &&
        !this.ward
      )
        strike.late = true;
      strike.time -= dt;
      if (strike.time > 0) continue;
      this.dodged = Math.abs(this.x - strike.x) >= strike.width;
      if (!this.dodged) j?.heroStar.reflect(this);
      if (j?.vanguard.settle(this, strike)) continue;
      if (!this.dodged) {
        const severity = (this.boss ? 0.34 : 0.24) + Math.max(0, this.stage - 15) * 0.005;
        this.hurt(Math.ceil(this.party * severity), strike);
      } else if (!this.starTime && !this.ward) {
        if (strike.targeted) {
          this.counterReady = true;
          this.art.dodge(this);
          if (this.talents.has('evade')) this.addCharge(12);
        }
        if (
          strike.late &&
          this.time - this.lastSlip > 0.5 &&
          !this.strikes.some((s) => s !== strike && !s.delay && s.time <= dt && Math.abs(this.x - s.x) < s.width)
        ) {
          this.lastSlip = this.time;
          this.perfects++;
          this.addCharge(12);
          this.art.recover(this.art.alt.has('shoulders') ? 99 : 1);
          this.art.prime(this);
          this.journey?.announce(this, 'Perfect dodge', 0.86);
          this.journey?.mend(this);
        }
      }
    }
    this.strikes = this.strikes.filter((s) => s.time > 0);
    j?.vanguard.settle(this);
    j?.heroStar.step(this);
    if (this.status !== 'playing') return;
    for (const u of this.units) {
      // Chill slows personal movement, including flight and lateral motion.
      // The bridge and incoming attack timers still run in real time.
      if (u.hp <= 0) continue;
      const stunned = !!u.stun;
      if (u.stun) u.stun = Math.max(0, u.stun - dt);
      const motion =
        this.stopped || stunned || j?.heroStar.pinned === u
          ? 0
          : dt - Math.min(u.chill, dt) * (u.boss ? 0.35 : 0.65);
      u.chill = Math.max(0, u.chill - dt);
      u.age += motion;
      u.hit = Math.max(0, u.hit - dt);
      if (u.role) this.journey?.updateRole(this, u, motion);
      u.d -= (stunned ? 0 : scroll) + (u.kind === 'native' ? 0 : motion * u.speed);
      if (isRaider(u.kind)) advanceRaider(u, motion);
      if (u.kind === 'native') advanceNative(u, this.realm, motion, this.x);
      if (!this.tutorial && u.kind === 'totem' && u.age >= 3.36) {
        if (this.realm === 3 && this.boss)
          this.boss.hp = Math.min(this.boss.max, this.boss.hp + this.boss.max * 0.045);
        this.totem = undefined;
        u.hp = 0;
        continue;
      }
      if (u.kind === 'bat' && !u.flank) u.x = u.origin + 0.58 * Math.sin(u.age * 4 + u.id);
      if (u.boss && this.travel >= this.length) {
        u.d = Math.max(13, 24 - 8 * u.age);
        u.x =
          this.journey?.signature.active && this.realm === 6
            ? this.journey.signature.anchor
            : u.kind === 'sovereign'
              ? guardianX(this.realm, u.age)
              : u.kind === 'drake'
                ? this.drakeX(u.age)
                : Math.sin(u.age * 0.72) * 2.35;
        if (
          !this.stopped &&
          !this.journey?.channel &&
          !this.journey?.sealed &&
          !this.strikes.some((s) => s.fury)
        ) {
          this.attack -= dt;
          if (this.attack <= 0) this.bossTurn(u);
        }
        this.charge = Math.min(100, this.charge + (this.starTime ? 0 : dt * 4));
      }
      if (u.d <= 0) {
        if (u.kind === 'thief') {
          this.missedThief = true;
          this.hurt(3);
          this.cue('thief', u.x, 0, 'Thief escaped!');
        } else if (
          u.role !== 'cage' &&
          u.kind !== 'chest' &&
          Math.abs(u.x - this.x) < (u.kind === 'brute' ? 1.85 : 1.16)
        )
          this.hurt(isRaider(u.kind) ? 1 : u.kind === 'brute' ? 4 : u.kind === 'native' && !u.small ? 3 : 2);
        u.hp = 0;
      }
    }
    this.cooldown -= this.journey?.gates.rush ? 2 * dt : dt;
    if (
      this.cooldown <= 0 &&
      this.party &&
      !(this.tutorial && this.lesson >= 6 && (this.lesson < 8 || this.charge >= 100))
    )
      this.fire();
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
    if (this.status === 'playing') this.journey?.crossroads(this);
  }
}

export function formation(i: number, count: number, leader: number) {
  if (!i) return { x: 0, d: 0 };
  const columns = count > 24 ? 8 : 6;
  const row = Math.floor((i - 1) / columns);
  const n = Math.min(columns, count - 1 - row * columns);
  // Let the captain hug the rail without sending outer recruits through the parapet.
  const step = columns === 8 ? 0.49 : 0.57;
  const half = ((n - 1) * step) / 2;
  const center = clamp(leader, -3.94 + half, 3.94 - half);
  return {
    x: center - leader + ((i - 1) % columns) * step - half,
    d: -0.8 - row * (count > 24 ? 0.32 : count > 18 ? 0.42 : 0.53),
  };
}
