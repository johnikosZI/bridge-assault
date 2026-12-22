import { TurncoatRanks } from './art/turncoatRanks';
import type { LossCause } from './defeatReport';
import { buildFormationSlots, type FormationSlot } from './soldiers';

/**
 * World 6: soldiers lost on the way come back with the next boss, in the squad's own kit turned red.
 *
 * Every boss settles the account once. The number that rises is fixed at that moment, and troops the
 * risen take are never written back into it, so a fight cannot feed itself.
 */

/** Up to this many losses the graves stay shut: nobody crosses without a scratch. */
export const GRAVE_LIMIT = 4;
/** Most that can ever rise against one boss. */
export const MAX_RISEN = 36;
/** Contracts start at the boss, so they open with this many already in the ground. */
export const CONTRACT_FALLEN = 12;
/** One soldier in this many shot down comes to his senses and rejoins: more often when few are left to do the shooting. */
export function freedEvery(squad: number): number {
  return squad < 60 ? 3 : 6;
}
/** Climbing out: they cannot fight or be hit until they stand on the deck. */
export const CLIMB_SECONDS = 1.5;
/** Lets the boss's own arrival banner be read first. */
const RISE_DELAY = 1.6;
/** Beside and just behind the anchored boss, about seven seconds' march from the squad. */
const RISE_Z = -17;
const MARCH_SPEED = 2.5;

const GHOST = 0xb9ffe2, BLUE = 0x62d8ff;

/** Who climbs out. Steep for the first losses, flat for a rout, and never half of what is left standing. */
export function risingCount(fallen: number, squad: number): number {
  if (fallen <= GRAVE_LIMIT || squad <= 0) return 0;
  const curve = MAX_RISEN * (1 - Math.exp(-fallen / 40));
  return Math.max(1, Math.min(fallen, Math.round(curve), Math.max(3, Math.floor(squad * 0.45))));
}

/** 0 for a run without losses, towards 1 when most of the army is in the ground. */
function sloppiness(fallen: number, squad: number): number {
  return fallen / Math.max(1, fallen + squad);
}

/** Seconds of the squad's own fire the whole rising should soak up. Eased for a handful of survivors, who also face fewer. */
export function risingSeconds(fallen: number, squad: number): number {
  return (7 + 13 * sloppiness(fallen, squad)) * (0.5 + 0.5 * Math.min(1, squad / 60));
}

/** Seconds between waves. After a rout the next lane fills before the last one is clear. */
export function risingGap(fallen: number, squad: number): number {
  return 7 - 3.5 * sloppiness(fallen, squad);
}

/** Splits a rising into up to three waves, biggest first, so there is always a gap to turn on the boss. */
export function risingWaves(count: number): number[] {
  const waves = count <= 0 ? 0 : count <= 6 ? 1 : count <= 16 ? 2 : 3;
  return Array.from({ length: waves }, (_, i) => Math.ceil((count - i) / waves));
}

export interface TurncoatHorde {
  x: number;
  z: number;
  count: number;
  dead: boolean;
  drawn: boolean;
  marching: boolean;
  offsets: FormationSlot[];
  turncoat?: boolean;
}

interface Boss {
  dead: boolean;
  isMidBoss: boolean;
}

/** What the rising needs from the engine. */
export interface TurncoatField {
  spawn(x: number, z: number, count: number, hp: number, speed: number, offsets: FormationSlot[]): void;
  dismiss(horde: TurncoatHorde): void;
  /** The finisher skips the regular HUD ticks, so the lantern has to be told. */
  over(): void;
  recruit(troops: number, x: number, z: number): void;
  /** Pays for reaching a boss with nobody lost, and says how much that was. */
  reward(): number;
  banner(text: string): void;
  sound(cue: 'rise' | 'land' | 'rest'): void;
  burst(x: number, y: number, z: number, color: number, amount: number): void;
  ring(x: number, z: number, radius: number, color: number): void;
}

export interface FallenHud {
  count: number;
  risen: boolean;
}

interface Climb {
  x: number;
  left: number;
  offsets: FormationSlot[];
}

interface Spirit {
  /** Seconds left; 0 is a free slot. */
  life: number;
  x: number;
  z: number;
  phase: number;
  /** Runs back to the squad, or goes up in peace when the boss falls. */
  rejoins: boolean;
}

const SPIRIT_SECONDS = 0.8;

export class Turncoats {
  readonly ranks: TurncoatRanks;
  private on = false;
  private calm = false;
  private clean = false;
  private fallen = 0;
  private boss: Boss | null = null;
  /** Seconds since the boss anchored, or -1 while nobody has. */
  private clock = -1;
  private announced = false;
  /** The last boss has been dealt with: later losses have nobody to rise for. */
  private closed = false;
  private waves: number[] = [];
  private planned = 0;
  private freedEvery = 6;
  private seconds = 0;
  private gap = 0;
  private nextWave = 0;
  private waveIndex = 0;
  private felled = 0;
  private readonly climbs: Climb[] = [];
  private readonly spirits: Spirit[] = Array.from({ length: MAX_RISEN }, () => ({ life: 0, x: 0, z: 0, phase: 0, rejoins: false }));
  private spiritCursor = 0;

  constructor(private readonly field: TurncoatField) {
    this.ranks = new TurncoatRanks(MAX_RISEN * 2);
  }

  /** `seed` puts soldiers in the ground before the run starts, for fights with no approach. */
  reset(on: boolean, seed = 0, calm = false): void {
    this.on = on;
    this.calm = calm;
    this.fallen = on ? seed : 0;
    this.boss = null;
    this.clock = -1;
    this.announced = this.closed = false;
    this.waves.length = this.climbs.length = 0;
    for (const spirit of this.spirits) spirit.life = 0;
    this.ranks.clear();
  }

  /** Real losses only. A red gate is a price the player chose, and the risen never recruit. */
  lose(troops: number, cause: LossCause): void {
    if (this.on && !this.closed && cause !== 'gate' && cause !== 'turncoats') this.fallen += troops;
  }

  /** Shot down on the deck. Every few of them turn back to blue and run home. */
  fell(count: number, x: number, z: number): void {
    const before = Math.floor(this.felled / this.freedEvery);
    this.felled += count;
    const freed = Math.floor(this.felled / this.freedEvery) - before;
    if (freed <= 0) return;
    this.field.recruit(freed, x, z);
    this.field.burst(x, 0.9, z, BLUE, 6);
    for (let i = 0; i < Math.min(freed, 6); i++) this.raiseSpirit(x + (i % 3 - 1) * 0.5, z, true);
  }

  update(dt: number, anchored: Boss | null, squad: number, dps: number, hordes: readonly TurncoatHorde[], lanes: readonly number[], half: number): void {
    if (!this.on) return;
    for (const spirit of this.spirits) spirit.life = Math.max(0, spirit.life - dt);
    if (this.boss?.dead) this.endFight(hordes);
    if (anchored && anchored !== this.boss) {
      this.boss = anchored;
      this.clock = 0;
      this.settle(squad);
    }
    if (!this.boss) return;
    this.clock += dt;
    if (!this.announced && this.clock >= RISE_DELAY) this.announce();

    if (this.waveIndex < this.waves.length && this.announced && this.clock >= this.nextWave) {
      // The squad may have shrunk since the plan was drawn up. A smaller one faces a smaller wave.
      const count = Math.min(this.waves[this.waveIndex], Math.max(3, Math.floor(squad * 0.3)));
      this.climb(count, lanes, half);
      this.waveIndex += 1;
      this.nextWave = this.clock + this.gap;
    }

    for (let i = this.climbs.length - 1; i >= 0; i--) {
      const climb = this.climbs[i];
      climb.left -= dt;
      if (climb.left > 0) continue;
      this.climbs.splice(i, 1);
      // Priced from the squad as it stands now: health always means seconds of fire, never a wall.
      const hp = Math.max(4, dps * this.seconds / this.planned);
      this.field.spawn(climb.x, RISE_Z, climb.offsets.length, hp, MARCH_SPEED, climb.offsets);
      this.field.sound('land');
    }
  }

  /** The account closes the moment the boss arrives: what he takes himself is not held against this fight. */
  private settle(squad: number): void {
    this.announced = false;
    this.felled = 0;
    this.waveIndex = 0;
    this.planned = risingCount(this.fallen, squad);
    this.seconds = risingSeconds(this.fallen, squad);
    this.gap = risingGap(this.fallen, squad);
    this.freedEvery = freedEvery(squad);
    this.waves = risingWaves(this.planned);
    this.nextWave = RISE_DELAY;
    this.clean = this.fallen === 0;
    this.fallen = 0;
    this.closed = !this.boss!.isMidBoss;
  }

  private announce(): void {
    this.announced = true;
    if (this.planned > 0) {
      this.field.banner('YOUR FALLEN RISE');
      this.field.sound('rise');
    } else if (this.clean) {
      const gold = this.field.reward();
      this.field.banner(`NONE FALLEN · THE GRAVES SLEEP · +${gold.toLocaleString('en-US')} G`);
      this.field.sound('rest');
    } else {
      this.field.banner('THE GRAVES STAY SHUT');
    }
  }

  private climb(count: number, lanes: readonly number[], half: number): void {
    // Outer lanes first: the side they climb from is the side they march down.
    const order = lanes.length === 3 ? [lanes[2], lanes[0], lanes[1]] : [lanes[1], lanes[0]];
    const x = order[this.waveIndex % order.length];
    const tight = lanes.length === 3;
    this.climbs.push({ x, left: CLIMB_SECONDS, offsets: buildFormationSlots(count, tight ? 0.7 : 0.76, tight ? 0.74 : 0.8, 1.2) });
    for (const side of x === 0 ? [-1, 1] : [Math.sign(x)]) {
      this.field.ring(side * (half + 0.4), RISE_Z, 3.6, GHOST);
      this.field.burst(side * (half + 0.4), 0.2, RISE_Z, GHOST, 22);
    }
    if (this.waveIndex > 0) this.field.sound('rise');
  }

  /** The hold on them breaks with the boss: everyone still walking is let go, and nobody else comes. */
  private endFight(hordes: readonly TurncoatHorde[]): void {
    const comeback = this.boss!.isMidBoss;
    this.boss = null;
    this.clock = -1;
    this.waves.length = this.climbs.length = 0;
    for (const horde of hordes) {
      if (!horde.turncoat || horde.dead) continue;
      const count = Math.ceil(horde.count);
      for (let i = 0; i < Math.min(count, horde.offsets.length); i++) {
        this.raiseSpirit(horde.x + horde.offsets[i].ox, horde.z + horde.offsets[i].oz, false);
      }
      this.field.burst(horde.x, 1, horde.z, BLUE, 12);
      this.field.dismiss(horde);
      if (comeback) this.field.recruit(Math.ceil(count / this.freedEvery), horde.x, horde.z);
    }
    this.field.over();
  }

  private raiseSpirit(x: number, z: number, rejoins: boolean): void {
    const spirit = this.spirits[this.spiritCursor];
    this.spiritCursor = (this.spiritCursor + 1) % this.spirits.length;
    spirit.life = SPIRIT_SECONDS;
    spirit.x = x;
    spirit.z = z;
    spirit.phase = this.spiritCursor;
    spirit.rejoins = rejoins;
  }

  /** The lantern counts the lost on the way, then the risen still to be beaten. */
  hud(hordes: readonly TurncoatHorde[]): FallenHud | null {
    if (!this.on) return null;
    let risen = 0;
    for (let i = this.waveIndex; i < this.waves.length; i++) risen += this.waves[i];
    for (const climb of this.climbs) risen += climb.offsets.length;
    for (const horde of hordes) if (horde.turncoat && !horde.dead) risen += Math.ceil(horde.count);
    if (risen > 0) return { count: risen, risen: true };
    return this.closed ? null : { count: this.fallen, risen: false };
  }

  /** `null` draws nobody: the bridge belongs to the winners. */
  draw(hordes: readonly TurncoatHorde[] | null, time: number, playerX: number, half: number): void {
    const ranks = this.ranks;
    ranks.begin(time);
    if (this.on && hordes) {
      for (const climb of this.climbs) {
        const t = 1 - climb.left / CLIMB_SECONDS;
        for (let i = 0; i < climb.offsets.length; i++) {
          const o = climb.offsets[i];
          const tx = climb.x + o.ox, tz = RISE_Z + o.oz;
          if (this.calm) {
            ranks.add(tx, 0, tz, o.phase, 0, 0, t);
            continue;
          }
          // Up out of the ground first, then a vault over the rail into the ranks.
          const side = climb.x === 0 ? (i % 2 ? 1 : -1) : Math.sign(climb.x);
          const late = Math.min(1, Math.max(0, t * 1.35 - (i % 5) * 0.08));
          const up = Math.min(1, late / 0.5), over = Math.max(0, late * 2 - 1);
          const step = over * over * (3 - 2 * over);
          const gx = side * (half + 0.5 + (i % 3) * 0.55);
          ranks.add(gx + (tx - gx) * step, (up - 1) * 1.7 + 0.5 * up * (1 - step) + Math.sin(over * Math.PI) * 0.7,
            tz, o.phase, over > 0 && over < 1 ? 1 : 0.25, 0, Math.min(1, up * 1.4));
        }
      }
      for (const horde of hordes) {
        if (!horde.turncoat || horde.dead || !horde.drawn) continue;
        const shown = Math.min(Math.ceil(horde.count), horde.offsets.length);
        for (let i = 0; i < shown; i++) {
          const o = horde.offsets[i];
          ranks.add(horde.x + o.ox, 0, horde.z + o.oz, o.phase, horde.marching ? 1 : 0, 0, 1);
        }
      }
      for (const spirit of this.spirits) {
        if (spirit.life <= 0) continue;
        const t = 1 - spirit.life / SPIRIT_SECONDS;
        if (spirit.rejoins) ranks.add(spirit.x + (playerX - spirit.x) * t, 0, spirit.z * (1 - t), spirit.phase, 1, 1, 1 - t * t * 0.6);
        else ranks.add(spirit.x, this.calm ? 0 : t * 1.8, spirit.z, spirit.phase, 0, 1, 1 - t);
      }
    }
    ranks.commit();
  }
}
