import { addSetPieces } from './setPieces';
import type {
  BarrelCacheSpec,
  BiomeId,
  EnemyArchetype,
  FrostBossMove,
  GateOp,
  GateSpec,
  HazardSpec,
  HordeSpec,
  KegSpec,
  KnightSpec,
  Lane,
  MysteryEffect,
  ObstacleSpec,
  StageDefinition,
  SuperWeaponKind,
  TutorialFocus,
  TutorialLesson,
  TurretSpec,
  WorldDefinition,
} from './types';

/** Campaign rule: NOTHING except the boss may exist at z >= boss.z - 36. */
export const BOSS_ARENA_CLEARANCE = 36;
/**
 * Mid-boss rule: an anchored mid-boss stops the bridge ~20m short of its own z, so anything static
 * inside the 30m in front of it would be frozen between the squad and the boss for the whole fight.
 */
export const MID_BOSS_FRONT_CLEARANCE = 30;
/** Mid-boss rule: the next act starts at least this far behind the mid-boss. */
export const MID_BOSS_REAR_CLEARANCE = 36;
/** Campaign size: 7 worlds of 7 stages. */
export const CAMPAIGN_STAGE_COUNT = 49;
/** The original campaign. Difficulty ramps are measured against it, so later worlds never retune it. */
export const BASE_CAMPAIGN = 35;
export const STAGES_PER_WORLD = 7;
/** Endless rule: every boss is followed by a clean, empty arena of this many metres. */
export const ENDLESS_BOSS_BUFFER = 50;
export const ENDLESS_CHUNK_LENGTH = 82;
/** Distance from an Endless chunk start to its boss (everything else sits >= 36m in front of it). */
const ENDLESS_BOSS_OFFSET = 86;

/** Applied at spawn, after stage and wave scaling, including summoned enemies. */
export function mobHealth(baseHp: number): number {
  return baseHp * 1.2;
}

export const DEFAULT_DURATIONS: Record<SuperWeaponKind, number> = {
  helicopter: 9,
  minigun: 9,
  spread: 12,
  sniper: 12,
  tank: 10,
  laser: 4,
  airstrike: 6,
  drone: 13,
  tesla: 10,
};

const round10 = (v: number): number => Math.round(v / 10) * 10;
const round50 = (v: number): number => Math.round(v / 50) * 50;

/** Snaps an HP value to a number that reads cleanly on a floating HP label. */
function niceHp(v: number): number {
  if (v >= 100000) return Math.round(v / 1000) * 1000;
  if (v >= 10000) return Math.round(v / 100) * 100;
  if (v >= 1000) return round50(v);
  return Math.max(10, round10(v));
}

function laneGateWidth(laneCount: 2 | 3): number {
  return laneCount === 3 ? 3.5 : 3.9;
}

function makePlusOneCascade(
  startZ: number,
  count: number,
  lane: Lane,
  laneCount: 2 | 3,
  spacing = 2.15,
  value = 1
): GateSpec[] {
  const gates: GateSpec[] = [];
  for (let i = 0; i < count; i++) {
    gates.push({
      z: startZ + i * spacing,
      lane,
      op: 'add',
      value,
      compact: true,
      width: laneCount === 3 ? 3.5 : 3.85,
    });
  }
  return gates;
}

interface StageMeta {
  id: number;
  /** See StageDefinition.rank. */
  rank?: number;
  worldId?: number;
  name: string;
  biome: BiomeId;
  laneCount: 2 | 3;
  subtitle: string;
  length: number;
  scrollSpeed: number;
  clearBonusCoins: number;
  /** Squad loss (0.22 - 0.30) for a missed slam dodge on this stage. */
  slam: number;
  /**
   * Troop-income scale for blue gates (1 = use the authored numbers as-is). Stages are twice as long as
   * before, so un-scaled gate income would snowball the squad and trivialise every boss.
   */
  gain?: number;
  /** HP scale applied to every non-boss enemy, horde and barrel cache on this stage. */
  hp?: number;
  /**
   * Total gold available from kills & caches on this stage (shared out by enemy toughness). Keeps the
   * economy on the exponential upgrade-cost curve: one clear buys roughly one level per upgrade track.
   */
  killCoins: number;
}

/** Small fluent builder so each handcrafted stage reads top-to-bottom like a level script. */
class StageBuilder {
  private gates: GateSpec[] = [];
  private knights: KnightSpec[] = [];
  private hordes: HordeSpec[] = [];
  private barrels: BarrelCacheSpec[] = [];
  private hazards: HazardSpec[] = [];
  private obstacles: ObstacleSpec[] = [];
  private kegs: KegSpec[] = [];
  private turrets: TurretSpec[] = [];
  private lessons: TutorialLesson[] = [];
  private midBosses: KnightSpec[] = [];
  private bossSpec: KnightSpec | null = null;

  constructor(private readonly meta: StageMeta) {}

  private cascadeCount = 0;
  private mulCount = 0;

  /**
   * 0..9 difficulty tier driving enemy speed and size. Stage 1 is tier 0, Stage 35 and beyond tier 9, the same
   * range the original 10-stage campaign used (Boot Camp, id 0, keeps its gentler tier of -1).
   */
  private get tier(): number {
    const rank = this.meta.rank ?? this.meta.id;
    if (rank <= 1) return rank - 1;
    return Math.min(9, ((rank - 1) * 9) / (BASE_CAMPAIGN - 1));
  }

  /** Scales positive troop income; red penalty values are never softened. */
  private gainOf(value: number): number {
    const gain = this.meta.gain ?? 1;
    if (value <= 0 || gain === 1) return value;
    return Math.max(3, Math.round(value * gain));
  }

  /** Scales enemy / cache HP and snaps it to a clean readable number. */
  private hpOf(hp: number): number {
    const scale = this.meta.hp ?? 1;
    if (scale === 1) return hp;
    const v = hp * scale;
    return v >= 1000 ? Math.round(v / 50) * 50 : Math.round(v / 10) * 10;
  }

  /** Only the first multiplier of a stage is a full x1.5; later ones are x1.3 so squads cannot snowball. */
  private mulOf(value: number): number {
    this.mulCount += 1;
    return this.mulCount === 1 ? value : Math.min(value, 1.3);
  }

  /** Stair-stepped compact blue +1 cascade in one lane (the opening cascade always keeps its full length). */
  cascade(z: number, lane: Lane, count: number): this {
    this.cascadeCount += 1;
    const gain = this.meta.gain ?? 1;
    const scaled = this.cascadeCount === 1 || gain === 1 ? count : Math.max(5, Math.round(count * gain));
    this.gates.push(...makePlusOneCascade(z, scaled, lane, this.meta.laneCount, 2.15, 1));
    return this;
  }

  /** Plain add gate (negative values are red penalty gates). */
  plus(z: number, lane: Lane, value: number, width = laneGateWidth(this.meta.laneCount)): this {
    this.gates.push({ z, lane, op: 'add', value: this.gainOf(value), width });
    return this;
  }

  /** Shootable gate that rewards committed fire by charging well past the safe sibling lane (+16..+28). */
  charge(z: number, lane: Lane, start: number, max: number, hitsPerStep: number): this {
    this.gates.push({
      z,
      lane,
      op: 'add',
      value: start,
      shootable: true,
      maxValue: Math.max(16, Math.min(30, Math.round(max * 2.5))),
      hitsPerStep: Math.max(12, Math.round(hitsPerStep * 0.72)),
      width: laneGateWidth(this.meta.laneCount),
    });
    return this;
  }

  /** Shootable gate with every number given as-is (composed stages size the charge cost off squad DPS). */
  chargeRaw(z: number, lane: Lane, start: number, maxValue: number, damagePerStep: number): this {
    this.gates.push({
      z,
      lane,
      op: 'add',
      value: start,
      shootable: true,
      maxValue,
      hitsPerStep: Math.max(8, Math.round(damagePerStep)),
      width: laneGateWidth(this.meta.laneCount),
    });
    return this;
  }

  mul(z: number, lane: Lane, value = 1.5): this {
    this.gates.push({ z, lane, op: 'mul', value: this.mulOf(value), width: laneGateWidth(this.meta.laneCount) });
    return this;
  }

  rate(z: number, lane: Lane, pct = 25): this {
    this.gates.push({ z, lane, op: 'firerate', value: pct, width: laneGateWidth(this.meta.laneCount) });
    return this;
  }

  dmg(z: number, lane: Lane, pct = 25): this {
    this.gates.push({ z, lane, op: 'damage', value: pct, width: laneGateWidth(this.meta.laneCount) });
    return this;
  }

  /** Moving gate: sweeps across the bridge (solo) or slides as a rigid row (2-3 gates sharing a z). */
  slide(z: number, lane: Lane, op: GateOp, value: number, moveSpeed = 1.5): this {
    const scaled = op === 'add' ? this.gainOf(value) : op === 'mul' ? this.mulOf(value) : value;
    this.gates.push({ z, lane, op, value: scaled, moving: true, moveSpeed });
    return this;
  }

  private enemy(
    archetype: EnemyArchetype,
    z: number,
    lane: Lane,
    hp: number,
    speed: number,
    scale: number,
    slamPercent: number,
    coinBase: number,
    coinPerHp: number
  ): this {
    const scaledHp = this.hpOf(hp);
    const coinReward = Math.round(coinBase + scaledHp * coinPerHp);
    this.knights.push({ z, lane, hp: scaledHp, archetype, speed, scale, slamPercent, coinReward });
    return this;
  }

  /** Iconic exact-HP knight (the 534!) that ignores stage HP scaling. */
  iconicKnight(z: number, lane: Lane, hp: number, speed: number): this {
    this.knights.push({
      z,
      lane,
      hp,
      archetype: 'knight',
      speed,
      scale: 1.05,
      slamPercent: this.meta.slam,
      coinReward: Math.round(20 + hp * 0.045),
    });
    return this;
  }

  /**
   * Opening guard: an exact-HP knight that backs up the bridge as the squad advances, so it closes at
   * only `closing` m/s instead of scroll speed + walk speed.
   *
   * Why it exists: the bridge alone scrolls ~10 m/s, so ANY enemy standing at z = 56-68 reaches the
   * defense line in about 6 seconds. A fresh squad needs ~3.6s just to run the opening +1 cascade and
   * then ~5.6s of fire to drop 534 HP, which made the old opening knight a guaranteed breach. Giving
   * ground at half the squad's pace keeps the knight on screen from the first frame and leaves time to
   * finish the cascade, step across and gun it down before it gets within slam range.
   */
  guard(z: number, lane: Lane, hp: number, closing: number): this {
    this.knights.push({
      z,
      lane,
      hp,
      archetype: 'knight',
      speed: closing - this.meta.scrollSpeed,
      scale: 1.05 + Math.max(0, this.tier) * 0.02,
      slamPercent: this.meta.slam,
      coinReward: Math.round(20 + hp * 0.045),
    });
    return this;
  }

  /** Giant Red Knight: telegraphed mace slams. */
  knight(z: number, lane: Lane, hp: number, speed?: number): this {
    return this.enemy(
      'knight',
      z,
      lane,
      hp,
      speed ?? 2.2 + this.tier * 0.08,
      1.05 + this.tier * 0.02,
      this.meta.slam,
      20,
      0.045
    );
  }

  /** Shieldbearer: tower shield halves standard bullets from the front. */
  shield(z: number, lane: Lane, hp: number): this {
    return this.enemy(
      'shieldbearer',
      z,
      lane,
      hp,
      1.9 + this.tier * 0.06,
      1.08 + this.tier * 0.02,
      this.meta.slam,
      26,
      0.055
    );
  }

  /** Charger: telegraphs a lane rush arrow then sprints straight down its lane. */
  charger(z: number, lane: Lane, hp: number): this {
    return this.enemy(
      'charger',
      z,
      lane,
      hp,
      2.4,
      0.96 + this.tier * 0.012,
      Math.min(0.36, this.meta.slam + 0.06),
      26,
      0.07
    );
  }

  /** Bombardier: hangs back and lobs plasma mortars down the player's lane until killed. */
  bombardier(z: number, lane: Lane, hp: number): this {
    return this.enemy(
      'bombardier',
      z,
      lane,
      hp,
      2.0,
      0.92 + this.tier * 0.012,
      Math.min(0.26, this.meta.slam * 0.8),
      26,
      0.08
    );
  }

  horde(z: number, lane: Lane, count: number, baseHpPerEnemy: number): this {
    const hpPerEnemy = Math.max(1, Math.round(baseHpPerEnemy * (this.meta.hp ?? 1)));
    this.hordes.push({
      z,
      lane,
      count,
      hpPerEnemy,
      speed: 2.5 + this.tier * 0.06,
      coinReward: Math.round(15 + count * hpPerEnemy * 0.05),
    });
    return this;
  }

  /** Barrel cache: shoot it open to earn the super-weapon, ram it and the cache is lost. */
  cache(z: number, lane: Lane, baseHp: number, reward: SuperWeaponKind, rewardDuration?: number, exact = false): this {
    const hp = exact ? baseHp : this.hpOf(baseHp);
    this.barrels.push({
      z,
      lane,
      hp,
      reward,
      rewardDuration: rewardDuration ?? DEFAULT_DURATIONS[reward] ?? 9,
      coinReward: Math.round(25 + hp * 0.04),
    });
    return this;
  }

  mortar(z: number, lane: Lane, damagePercent?: number): this {
    this.hazards.push({ z, lane, damagePercent: damagePercent ?? Math.min(0.26, this.meta.slam * 0.82) });
    return this;
  }

  /** Lane blocker / pillar: colliding knocks off 18-25% of the squad. */
  block(z: number, lane: Lane, damagePercent?: number): this {
    this.obstacles.push({
      z,
      lane,
      width: this.meta.laneCount === 3 ? 3.2 : 3.5,
      damagePercent: damagePercent ?? Math.min(0.25, 0.18 + this.tier * 0.008),
    });
    return this;
  }

  slidingBlock(z: number, lane: Lane): void {
    this.obstacles.push({ z, lane, width: 2.35, sliding: true });
  }

  // --- CRAZY EXPANSION set-pieces -------------------------------------------------------------

  /**
   * Volatile nuke keg. Place it ~9m in FRONT of the horde (8m for a knight) it should catch: enemies
   * march toward the squad, so the keg stays the nearest target in its lane until the last moment while
   * its 8.5m blast already reaches them.
   */
  keg(z: number, lane: Lane, hp = 160, blast = 1500): this {
    this.kegs.push({ z, lane, hp, blast });
    return this;
  }

  /** Curb-mounted Tesla turret: red until shot down, then it fights for the squad. */
  turret(z: number, side: 'left' | 'right', hp: number): this {
    this.turrets.push({ z, side, hp });
    return this;
  }

  /** Purple/gold `?` roulette gate. 'center' on a 2-lane bridge spans the full deck. */
  mystery(z: number, lane: Lane, force?: MysteryEffect): this {
    const fullDeck = this.meta.laneCount === 2 && lane === 'center';
    this.gates.push({
      z,
      lane,
      op: 'mystery',
      value: 0,
      width: fullDeck ? undefined : laneGateWidth(this.meta.laneCount),
      mystery: force,
    });
    return this;
  }

  /** `?` gate that sweeps the full width of the bridge on a hover rail. */
  slideMystery(z: number, moveSpeed = 1.3): this {
    this.gates.push({ z, lane: 'center', op: 'mystery', value: 0, moving: true, moveSpeed });
    return this;
  }

  /** Sawblade Siege Roller: barrels down its lane once it revs up. Melt it or dodge it. */
  saw(z: number, lane: Lane, hp: number): this {
    return this.enemy(
      'sawblade',
      z,
      lane,
      hp,
      8.5 + this.tier * 0.15,
      1.0 + this.tier * 0.012,
      Math.min(0.34, this.meta.slam + 0.06),
      30,
      0.06
    );
  }

  /** Necromancer: hangs back raising packs of raiders until it is sniped. */
  necro(z: number, lane: Lane, hp: number): this {
    return this.enemy('necromancer', z, lane, hp, 2.0, 0.94 + this.tier * 0.012, 0.2, 30, 0.08);
  }

  /** Boot Camp coaching card shown while the squad is between `from` and `to` metres down the bridge. */
  lesson(from: number, to: number, title: string, text: string, focus: TutorialFocus[]): this {
    this.lessons.push({ from, to, title, text, focus });
    return this;
  }

  /**
   * Mid-way mini-boss: anchors in front of the squad like the stage boss, pays +8 troops and a fat
   * bounty when it falls, then the bridge rolls on into the second half of the stage.
   */
  midBoss(z: number, hp: number, bossTitle: string, scale: number): this {
    this.midBosses.push({
      z,
      lane: 'center',
      hp,
      archetype: 'knight',
      scale,
      isBoss: true,
      isMidBoss: true,
      bossTitle,
      speed: 1.5,
      slamPercent: this.meta.slam,
      coinReward: Math.round(hp * 0.08),
    });
    return this;
  }

  /**
   * Design-DPS seconds needed to shoot down every enemy and weapon cache from `fromZ` onward (bosses
   * excluded). Shieldbearers count extra because standard bullets are halved against them.
   */
  demandSeconds(dpsAt: (z: number) => number, fromZ: number): number {
    let total = 0;
    for (const k of this.knights) {
      if (k.z < fromZ) continue;
      total += (k.hp * (k.archetype === 'shieldbearer' ? 1.6 : 1)) / dpsAt(k.z);
    }
    for (const h of this.hordes) if (h.z >= fromZ) total += (h.count * h.hpPerEnemy) / dpsAt(h.z);
    for (const b of this.barrels) if (b.z >= fromZ) total += b.hp / dpsAt(b.z);
    return total;
  }

  /** Scales every non-boss enemy, cache, keg and turret from `fromZ` onward by `k` (density calibration). */
  scaleThreat(k: number, fromZ: number): this {
    for (const e of this.knights) {
      if (e.z < fromZ) continue;
      e.hp = niceHp(e.hp * k);
      e.coinReward = Math.round((e.coinReward ?? 0) * k);
    }
    for (const h of this.hordes) {
      if (h.z < fromZ) continue;
      h.hpPerEnemy = Math.max(1, Math.round(h.hpPerEnemy * k));
      h.coinReward = Math.round((h.coinReward ?? 0) * k);
    }
    for (const b of this.barrels) {
      if (b.z < fromZ) continue;
      b.hp = niceHp(b.hp * k);
      b.coinReward = Math.round((b.coinReward ?? 0) * k);
    }
    for (const kg of this.kegs) {
      if (kg.z < fromZ) continue;
      kg.hp = niceHp(kg.hp * k);
      kg.blast = Math.ceil((kg.blast * k) / 50) * 50;
    }
    for (const t of this.turrets) if (t.z >= fromZ) t.hp = niceHp(t.hp * k);
    return this;
  }

  /** Anchored stage boss, always 20m before the end of the bridge. */
  boss(hp: number, bossTitle: string, scale: number, frostMove?: FrostBossMove): this {
    this.bossSpec = {
      frostMove,
      z: this.meta.length - 20,
      lane: 'center',
      hp,
      archetype: 'knight',
      scale,
      isBoss: true,
      bossTitle,
      speed: 1.5,
      slamPercent: Math.min(0.3, this.meta.slam + 0.01),
      coinReward: Math.round(hp * 0.08),
    };
    return this;
  }

  build(): StageDefinition {
    const boss = this.bossSpec;
    if (!boss) throw new Error(`Stage ${this.meta.id} has no boss`);
    // Hard guarantee: zero gates, caches, hordes, obstacles, mortars or non-boss enemies in the boss arena
    const limit = boss.z - BOSS_ARENA_CLEARANCE;
    // ...and nothing parked on top of a mid-boss: 30m clear in front of it, 36m clear behind it
    const mids = this.midBosses.filter((m) => m.z < limit - MID_BOSS_REAR_CLEARANCE).sort((a, b) => a.z - b.z);
    const nearMidBoss = (z: number): boolean =>
      mids.some((m) => z > m.z - MID_BOSS_FRONT_CLEARANCE && z < m.z + MID_BOSS_REAR_CLEARANCE);
    const keep = <T extends { z: number }>(list: T[]): T[] =>
      list.filter((e) => e.z < limit && !nearMidBoss(e.z)).sort((a, b) => a.z - b.z);

    const knights = [...keep(this.knights), ...mids].sort((a, b) => a.z - b.z);
    knights.push(boss);
    const hordes = keep(this.hordes);
    const barrels = keep(this.barrels);

    // Share the stage's kill-gold budget out in proportion to each target's toughness
    const earners: Array<{ coinReward?: number }> = [...knights, ...hordes, ...barrels];
    const rawTotal = earners.reduce((sum, e) => sum + (e.coinReward ?? 0), 0);
    const coinScale = rawTotal > 0 ? this.meta.killCoins / rawTotal : 1;
    for (const e of earners) {
      e.coinReward = Math.max(3, Math.round((e.coinReward ?? 0) * coinScale));
    }

    return {
      id: this.meta.id,
      ...(this.meta.rank === undefined ? {} : { rank: this.meta.rank }),
      worldId: this.meta.worldId,
      name: this.meta.name,
      biome: this.meta.biome,
      laneCount: this.meta.laneCount,
      subtitle: this.meta.subtitle,
      length: this.meta.length,
      scrollSpeed: this.meta.scrollSpeed,
      clearBonusCoins: this.meta.clearBonusCoins,
      gates: keep(this.gates),
      knights,
      hordes,
      barrels,
      hazards: keep(this.hazards),
      obstacles: keep(this.obstacles),
      kegs: keep(this.kegs),
      turrets: keep(this.turrets),
      tutorial: this.lessons.length > 0 ? this.lessons : undefined,
    };
  }
}

export interface EndlessChunk {
  wave: number;
  startZ: number;
  length: number;
  biome: BiomeId;
  laneCount: 2 | 3;
  hasBoss: boolean;
  gates: GateSpec[];
  knights: KnightSpec[];
  hordes: HordeSpec[];
  barrels: BarrelCacheSpec[];
  hazards: HazardSpec[];
  obstacles: ObstacleSpec[];
  kegs: KegSpec[];
  turrets: TurretSpec[];
}

// ---------------------------------------------------------------------------
// CAMPAIGN: 7 worlds x 7 stages
// ---------------------------------------------------------------------------

const WORLD_INFO: Array<{ id: number; name: string; biome: BiomeId }> = [
  { id: 1, name: 'Canyon Gorge', biome: 'canyon' },
  { id: 2, name: 'Magma Foundry', biome: 'magma' },
  { id: 3, name: 'Frostbite Peaks', biome: 'frost' },
  { id: 4, name: 'Toxic Citadel', biome: 'toxic' },
  { id: 5, name: 'Crimson Empire', biome: 'crimson' },
  { id: 6, name: 'The Hollow March', biome: 'hollow' },
  { id: 7, name: 'Titan’s Reach', biome: 'titan' },
];

const worldOf = (stageId: number): number => Math.ceil(stageId / STAGES_PER_WORLD);

// --- Difficulty & economy model --------------------------------------------------------------------

/** 0 at Stage 1, 1 at Stage 35. Worlds 6 and 7 keep climbing at a third of the rate: speed, slams and
 * boss size are already near what a thumb can answer. */
function ramp(stageId: number): number {
  const t = (stageId - 1) / (BASE_CAMPAIGN - 1);
  return t <= 1 ? t : 1 + (t - 1) / 3;
}

/** Upgrade level (per track) the campaign expects on arrival at a stage: one level every two stages. */
function expectedLevel(stageId: number): number {
  return 1 + (stageId - 1) * 0.5;
}

/**
 * Squad DPS a player at the expected upgrade level brings to `progress` (0..1) of a stage: the starting
 * squad plus the opening cascade, ~30 more troops by the boss, and fire-rate / damage gates on top.
 * Mirrors getStartingSquad / getBulletDamage / getFireRate in storage.ts. Every composed stage sizes
 * its enemy HP in "seconds of this DPS", which keeps every stage on one curve.
 */
function designDps(stageId: number, progress: number): number {
  const lv = expectedLevel(stageId);
  const p = Math.min(1, Math.max(0, progress));
  const troops = 10 + 3 * (lv - 1) + 12 + 30 * p;
  const perTroop = 1.5 * (1 + 0.18 * (lv - 1)) * 2.9 * (1 + 0.12 * (lv - 1));
  return troops * perTroop * (1 + 0.45 * p);
}

/**
 * Gold a full clear pays (kill bounties + clear bonus). Upgrade costs grow 1.38x per level and the
 * campaign expects half a level per track per stage, so income grows 1.38^0.5 = 1.175x per stage.
 */
function stageIncome(stageId: number): number {
  return 520 * Math.pow(1.175, stageId - 1);
}

/**
 * How much of a stage's raw squad fire its enemies and caches soak up, world by world. Above 1.0 on
 * purpose: kegs, turrets, super-weapons and OVERDRIVE make up the difference, and a squad that leans on
 * none of them has to pick its fights. (Handcrafted Stage 1 sits at about 1.3 by the same measure.)
 * Worlds 6 and 7 ask for less fire: their risen dead, broken ground and giant ask for the rest.
 */
const WORLD_PRESSURE = [1.15, 1.2, 1.25, 1.3, 1.35, 1.32, 1.27];

function stageScroll(stageId: number, laneCount: 2 | 3): number {
  const base = 9.8 + (stageId <= BASE_CAMPAIGN ? (1.8 * (stageId - 1)) / (BASE_CAMPAIGN - 1) : 1.8 * ramp(stageId)) - (laneCount === 3 ? 0.25 : 0);
  return Math.round(base * 10) / 10;
}

function stageSlam(stageId: number): number {
  return Math.round((0.22 + Math.min(0.08, (0.08 * (stageId - 1)) / (BASE_CAMPAIGN - 1))) * 1000) / 1000;
}

// --- Stage 1 (handcrafted) -------------------------------------------------------------------------

// STAGE 1: Canyon Bridge (2 lanes, 1,210m)
const stage1 = new StageBuilder({
  id: 1,
  worldId: 1,
  name: 'Canyon Bridge',
  biome: 'canyon',
  laneCount: 2,
  subtitle: '5-Act Siege • 534 Knight • 981 Chopper Cache',
  length: 1210,
  scrollSpeed: 9.8,
  clearBonusCoins: 200,
  killCoins: 260,
  slam: 0.16,
})
  // ACT I, the iconic opening, sequenced so a fresh 10-trooper squad can win every beat of it:
  //   0-36m    +1 cascade on the right (10 -> 22 troops)
  //   36-95m   step left through the +8 gate and duel the 534 Giant Red Knight (it gives ground, so
  //            it only reaches slam range ~11s in; 30 troops drop it in ~9s)
  //   95-176m  a small raider pack, then the 981 Chopper barrel wall, all in that same left lane
  //   176m+    the first nuke keg and horde arrive on the right just as the Chopper lifts off
  .lesson(0, 26, 'DRAG TO STEER', 'Slide into the blue gates to recruit troops. Your squad fires straight ahead.', ['cascade'])
  .lesson(26, 54, 'CHARGE THE GATE', 'Keep shooting the red gate to turn its penalty into troops.', ['charge'])
  .lesson(54, 105, 'DEFEND THE CYAN LINE', 'Shoot enemies before they cross the line behind you. Each breach costs troops.', ['line'])
  .lesson(105, 160, 'OPEN THE CACHE', 'Aim down the barrel lane. Break the barrels, then collect the weapon.', ['barrel'])
  .cascade(12, 'right', 12)
  .plus(54, 'left', 8)
  .charge(54, 'right', -6, 6, 22)
  .guard(58, 'left', 534, 4.9)
  .plus(100, 'left', 6)
  .rate(100, 'right')
  .horde(128, 'left', 10, 12)
  .cache(176, 'left', 981, 'helicopter', 9, true)
  // CRAZY: a nuke keg right in front of the first horde, then a capturable Tesla turret on the right curb
  .keg(197, 'right', 140, 1400)
  .horde(206, 'right', 22, 18)
  .turret(218, 'right', 140)
  .knight(232, 'right', 760)
  .mortar(248, 'right')
  .charge(258, 'left', -10, 6, 24)
  .plus(258, 'right', 5)
  .horde(264, 'right', 12, 18)
  .knight(292, 'left', 900)
  // CRAZY: the first `?` gate spans the whole deck and is locked on TITAN SQUAD
  .mystery(306, 'center', 'titan')
  // ACT II, second cascade vs Minigun cache, first lane blocker
  .cascade(320, 'right', 6)
  .mortar(332, 'left')
  .horde(336, 'right', 14, 20)
  .cache(340, 'left', 1240, 'minigun')
  .keg(357, 'left', 180, 1500)
  .horde(366, 'left', 22, 24)
  .rate(392, 'left')
  .dmg(392, 'right')
  .turret(412, 'left', 220)
  .knight(430, 'left', 1080)
  .keg(438, 'right', 200, 1600)
  .knight(446, 'right', 1080)
  .block(478, 'left')
  .mortar(486, 'right')
  .horde(500, 'right', 30, 27)
  // ACT III, earned multiplier behind a guardian
  .charge(526, 'left', -12, 8, 26)
  .plus(526, 'right', 5)
  .horde(540, 'right', 18, 24)
  .cache(554, 'right', 1560, 'spread')
  .knight(582, 'left', 1320)
  .mul(602, 'left', 1.5)
  .plus(602, 'right', 6)
  .horde(618, 'left', 18, 26)
  // CRAZY: Tesla Cannon cache, chain lightning across both lanes
  .cache(630, 'right', 1500, 'tesla', 10)
  .mortar(636, 'left')
  .horde(656, 'left', 34, 29)
  .block(686, 'right')
  .cascade(702, 'left', 6)
  .knight(716, 'right', 1250)
  // Shoot-to-roll `?` gate: fire at it to cycle the prize, walk through to take what it shows
  .mystery(734, 'left')
  // ACT IV, Twin Drones, twin giants, first moving gate
  .cache(754, 'right', 1720, 'drone', 13)
  .turret(774, 'left', 260)
  .knight(782, 'left', 1400)
  // CRAZY: the first Sawblade Siege Roller rips down the right lane
  .saw(790, 'right', 950)
  .dmg(808, 'left')
  .charge(808, 'right', -12, 6, 28)
  .mortar(828, 'right')
  // CRAZY: paired kegs, pop one and the other chains
  .keg(835, 'right', 220, 1700)
  .keg(840, 'left', 220, 1700)
  .horde(844, 'right', 36, 31)
  .knight(878, 'left', 1460)
  .knight(892, 'right', 1460)
  .block(918, 'left')
  .mortar(928, 'right')
  .horde(936, 'right', 18, 30)
  .slide(946, 'center', 'add', 4)
  // ACT V, Carpet Bomber and the final push to the Warlord
  .cascade(968, 'right', 6)
  .turret(974, 'right', 280)
  .knight(982, 'left', 1560)
  .mystery(998, 'right')
  .cache(1020, 'left', 1980, 'airstrike', 6)
  .keg(1033, 'right', 250, 2000)
  .horde(1042, 'right', 40, 33)
  .knight(1056, 'right', 1680)
  .plus(1074, 'left', 8)
  .dmg(1074, 'right')
  .horde(1090, 'right', 20, 34)
  .mortar(1094, 'left')
  .turret(1098, 'left', 300)
  .block(1106, 'right')
  .knight(1124, 'left', 1600)
  .rate(1148, 'left')
  .plus(1148, 'right', 6)
  // The opening keeps its known numbers. After it, demand what a first squad with half the gates can deliver.
  .scaleThreat(0.6, 200)
  .boss(3900, 'Crimson Warlord', 1.55)
  .build();

// --- Stages 2-49 (composed from set-piece beats) ---------------------------------------------------

/**
 * How a stage opens once the +1 cascade is laid down. All three are sized so a squad at the stage's
 * expected level can kill the opener before it reaches the defense line:
 *  - duel:     a guard knight in another lane that gives ground; finish the cascade, step across, kill it
 *  - vanguard: a lighter knight walking down the cascade lane; shoot it while collecting
 *  - pack:     a small raider pack running down the cascade lane
 */
type OpenerKind = 'duel' | 'vanguard' | 'pack';

/** Set-piece beats a stage is assembled from. Each one contains at least one enemy. */
type BeatId =
  | 'gate'
  | 'cache'
  | 'duo'
  | 'rush'
  | 'nest'
  | 'wall'
  | 'weave'
  | 'iceBlock'
  | 'slalom'
  | 'casc'
  | 'slide'
  | 'saw'
  | 'necro'
  | 'kegs'
  | 'turret'
  | 'myst'
  | 'mul'
  | 'swarm'
  | 'mortar'
  | 'pincer'
  | 'phalanx'
  | 'gaunt';

export interface StageRecipe {
  id: number;
  /** Event stages only: the campaign stage this one is as hard as. May be a fraction. Campaign stages use their id. */
  rank?: number;
  /** Event stages only: their own look, in place of the campaign world's. */
  biome?: BiomeId;
  name: string;
  subtitle: string;
  lanes: 2 | 3;
  length: number;
  opener: OpenerKind;
  /** Preferred cache rewards, in order (the engine swaps in unlocked weapons for locked ones). */
  weapons: SuperWeaponKind[];
  /** Beat pattern, repeated (with lanes and variants rotating) until the bridge is full. */
  beats: string;
  /** Title of the mid-way mini-boss, if the stage has one. */
  midBoss?: string;
  boss: string;
  frostMove?: FrostBossMove;
  /** Extra enemy-density multiplier for gauntlet stages (default 1). */
  hard?: number;
  /** Early-stage easing. Gold is budgeted separately, so none of these change what the stage pays. */
  ease?: {
    /** Raider pack size against the usual count. Total HP stays put: a leaked pack hurts less. */
    raiders: number;
    /** Share of the squad's fire the stage soaks up, in place of the world's figure. */
    pressure: number;
    /** Seconds of the squad's fire in the mid-boss and the stage boss, in place of the usual figures. */
    midBoss?: number;
    boss?: number;
    /** Shells in a mortar barrage (usually 3). World 2 brings back mortars and adds lava, so it builds up to that. */
    mortars?: number;
    /** Squad share lost to a slam, in place of the campaign ramp. Mortars follow it. */
    slam?: number;
  };
}

/** Nominal toughness of each target in seconds of design DPS (rescaled per stage by calibration). */
const SEC = {
  knight: 3.4,
  shield: 2.4,
  charger: 1.6,
  bombardier: 1.8,
  necro: 1.9,
  saw: 2.8,
  horde: 2.6,
  cache: 5.0,
  keg: 0.45,
  turret: 0.55,
};

/** Small deterministic PRNG so every stage is identical on every device and every run. */
export function seededRandom(seed: number): () => number {
  let a = Math.imul(seed, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lays a recipe's beats down the bridge: opening, first act, optional mid-boss, second act, boss. */
class StageComposer {
  private readonly b: StageBuilder;
  private readonly lanes: Lane[];
  private readonly three: boolean;
  /** Campaign stage this one is as hard as: difficulty, pace and pay all follow it. */
  private readonly rank: number;
  private readonly world: number;
  private readonly scroll: number;
  private readonly rand: () => number;
  private z = 0;
  private rot: number;
  private uses: Partial<Record<BeatId, number>> = {};
  private cacheCount = 0;
  private mysteryCount = 0;
  /** z of the last bullet-soaking prop (lane blocker, charge gate) placed in each lane. */
  private shadow: Record<Lane, number> = { left: -999, center: -999, right: -999 };

  constructor(private readonly r: StageRecipe) {
    const rank = r.rank ?? r.id;
    // Pace and pay stop climbing where the campaign ends; past that only toughness does
    const pace = Math.min(CAMPAIGN_STAGE_COUNT, rank);
    const world = worldOf(pace);
    const income = stageIncome(pace);
    this.rank = rank;
    this.world = world;
    this.three = r.lanes === 3;
    this.lanes = this.three ? ['left', 'center', 'right'] : ['left', 'right'];
    this.scroll = stageScroll(pace, r.lanes);
    this.rand = seededRandom(r.id * 97 + 13);
    this.rot = r.id;
    this.b = new StageBuilder({
      id: r.id,
      rank: r.rank,
      worldId: r.rank === undefined ? world : undefined,
      name: r.name,
      biome: r.biome ?? WORLD_INFO[world - 1].biome,
      laneCount: r.lanes,
      subtitle: r.subtitle,
      length: r.length,
      scrollSpeed: this.scroll,
      clearBonusCoins: round10(income * 0.44),
      killCoins: round10(income * 0.56),
      slam: r.ease?.slam ?? stageSlam(pace),
    });
  }

  // --- helpers ---

  private dps(z: number): number {
    return designDps(this.rank, z / this.r.length);
  }

  /** HP worth `seconds` of design DPS at bridge position `z`. */
  private hp(seconds: number, z: number): number {
    return niceHp(this.dps(z) * seconds);
  }

  private int(min: number, max: number): number {
    return min + Math.floor(this.rand() * (max - min + 1));
  }

  /** Three lanes for the next beat, rotating so consecutive beats never lean on the same lane. */
  private pick(): [Lane, Lane, Lane] {
    const n = this.lanes.length;
    const a = this.lanes[this.rot % n];
    const b = this.lanes[(this.rot + 1) % n];
    const c = this.lanes[(this.rot + 2) % n];
    this.rot += 1;
    return [a, b, c];
  }

  /**
   * Like pick(), but lane `a` is guaranteed a clear line of fire: caches, kegs and `?` gates have to
   * be shot, so they never go in a lane where a blocker or charge gate up to 46m ahead soaks the bullets.
   */
  private pickClear(): [Lane, Lane, Lane] {
    const picked = this.pick();
    const open = (lane: Lane): boolean => this.z + 10 - this.shadow[lane] >= 46;
    if (open(picked[0])) return picked;
    const swap = open(picked[1]) ? 1 : this.three && open(picked[2]) ? 2 : 0;
    if (swap === 0) return picked;
    const first = picked[0];
    picked[0] = picked[swap];
    picked[swap] = first;
    return picked;
  }

  private block(z: number, lane: Lane): void {
    this.b.block(z, lane);
    this.shadow[lane] = z;
  }

  /** How many times this beat has been used so far on this stage (drives its variants). */
  private nth(id: BeatId): number {
    const n = this.uses[id] ?? 0;
    this.uses[id] = n + 1;
    return n;
  }

  private knight(z: number, lane: Lane, seconds = SEC.knight): void {
    this.b.knight(z, lane, this.hp(seconds, z));
  }

  private shield(z: number, lane: Lane): void {
    this.b.shield(z, lane, this.hp(SEC.shield, z));
  }

  private charger(z: number, lane: Lane): void {
    this.b.charger(z, lane, this.hp(SEC.charger, z));
  }

  private bombardier(z: number, lane: Lane): void {
    this.b.bombardier(z, lane, this.hp(SEC.bombardier, z));
  }

  /** Raider pack worth `seconds` of fire in total. Returns that total so kegs can be sized to it. */
  private horde(z: number, lane: Lane, seconds = SEC.horde): number {
    const progress = z / this.r.length;
    const count = Math.round((16 + Math.min(CAMPAIGN_STAGE_COUNT, this.rank) * 0.8 + 12 * progress + this.int(0, 4)) * Math.min(1, seconds / 2) * (this.r.ease?.raiders ?? 1));
    const total = this.dps(z) * seconds;
    const hpPerEnemy = Math.max(1, Math.round(total / count));
    this.b.horde(z, lane, count, hpPerEnemy);
    return count * hpPerEnemy;
  }

  /** Nuke keg whose blast is big enough to wipe `victimHp` worth of horde or knight. */
  private keg(z: number, lane: Lane, victimHp: number): void {
    this.b.keg(z, lane, this.hp(SEC.keg, z), Math.ceil((victimHp * 1.15) / 50) * 50);
  }

  private cache(z: number, lane: Lane): void {
    const reward = this.r.weapons[this.cacheCount % this.r.weapons.length];
    this.cacheCount += 1;
    this.b.cache(z, lane, this.hp(SEC.cache, z), reward);
  }

  private plusValue(): number {
    return 6 + this.world + this.int(0, 2);
  }

  /** Red shootable gate: about 3 seconds of committed fire takes it from a penalty to its blue cap. */
  private chargeGate(z: number, lane: Lane): void {
    const start = -(8 + this.world * 2);
    const max = 16 + this.world * 2;
    this.b.chargeRaw(z, lane, start, max, (this.dps(z) * 3) / (max - start));
    this.shadow[lane] = z;
  }

  private buffGate(z: number, lane: Lane, n: number): void {
    const pct = this.world >= 3 ? 30 : 25;
    if (n % 2 === 0) this.b.rate(z, lane, pct);
    else this.b.dmg(z, lane, pct);
  }

  // --- beats (each returns its length in metres) ---

  /** Gate choice: a guarded +N, a red charge gate and (3 lanes) a fire-rate / damage card. */
  private gate(): number {
    const [a, b, c] = this.pick();
    const n = this.nth('gate');
    const z = this.z + 6;
    this.b.plus(z, a, this.plusValue());
    this.knight(this.z + 22, a);
    if (this.three) {
      this.chargeGate(z, b);
      this.buffGate(z, c, n);
      this.horde(this.z + 27, c, 1.6);
    } else if (n % 2 === 0) {
      this.chargeGate(z, b);
    } else {
      this.buffGate(z, b, n >> 1);
    }
    return 34;
  }

  /** Weapon cache in one lane, a horde charging down the next (every other one has a keg to pop). */
  private cacheBeat(): number {
    const [a, b, c] = this.pickClear();
    const n = this.nth('cache');
    this.cache(this.z + 10, a);
    const hz = this.z + 26;
    const total = this.horde(hz, b);
    if (n % 2 === 0) this.keg(hz - 9, b, total);
    if (this.three) this.knight(this.z + 34, c, 2.8);
    return this.three ? 42 : 38;
  }

  /** Two giants in staggered lanes. */
  private duo(): number {
    const [a, b, c] = this.pick();
    this.knight(this.z + 10, a);
    this.knight(this.z + 24, b);
    if (this.three) this.b.mortar(this.z + 16, c);
    return 34;
  }

  /** Berserker chargers: a single rush, a staggered pair, or a pincer on three lanes. */
  private rush(): number {
    const [a, b, c] = this.pick();
    const n = this.nth('rush');
    this.charger(this.z + 14, a);
    if (this.three && n % 2 === 1) this.charger(this.z + 14, c);
    else if (n % 2 === 1 || this.world >= 3) this.charger(this.z + 28, b);
    return 36;
  }

  /** Bombardier nest behind a lane blocker. */
  private nest(): number {
    const [a, b, c] = this.pick();
    this.block(this.z + 8, a);
    this.bombardier(this.z + 20, b);
    if (this.three) this.bombardier(this.z + 26, c);
    return 36;
  }

  /** Shieldbearers shoulder to shoulder, with a keg waiting in front of them. */
  private wall(): number {
    const [a, b, c] = this.pickClear();
    const sz = this.z + 16;
    this.keg(sz - 8, a, this.hp(SEC.shield, sz));
    this.shield(sz, a);
    this.shield(sz + 4, b);
    if (this.three) this.knight(this.z + 30, c, 2.8);
    return 36;
  }

  /** The narrow gate commits the squad to the pillar lane. The other lane stays open. */
  private slalom(): number {
    const lane = this.nth('slalom') % 2 === 0 ? 'left' : 'right';
    const gateZ = this.z + 6;
    this.b.plus(gateZ, lane, 14, 2.4);
    const escape = lane === 'left' ? 'right' : 'left';
    if (!this.three && this.r.id !== 15) this.b.plus(gateZ, escape, 6, 2.4);
    // Tighten the recovery window across the three two-lane Frost stages.
    const dodgeSeconds = this.r.id === 15 ? 0.95 : this.r.id === 16 ? 0.8 : 0.65;
    this.block(gateZ + this.scroll * dodgeSeconds, lane);
    // Give the escape lane a clear shot at the incoming pack as the squad rounds the pillar.
    this.horde(this.z + 32, escape, 2.0);
    return 40;
  }

  /** Pillar weave: blockers on alternating lanes, a mortar, enemies threaded between them. */
  private weave(): number {
    const [a, b, c] = this.pick();
    this.block(this.z + 6, a);
    this.knight(this.z + 12, b, 2.6);
    this.b.mortar(this.z + 16, a);
    this.block(this.z + 22, b);
    if (this.three) this.block(this.z + 34, c);
    this.horde(this.z + 32, a, 2.0);
    return 42;
  }

  /** +1 cascade in one lane while a giant walks down the other. */
  private casc(): number {
    const [a, b, c] = this.pick();
    this.b.cascade(this.z + 4, a, this.int(8, 10));
    this.knight(this.z + 16, b, 2.8);
    if (this.three) this.horde(this.z + 30, c, 1.8);
    return 36;
  }

  /** Moving gates: a solo sweeper, a blue / red pair, or a full sliding row. */
  private slide(): number {
    const [a, b] = this.pick();
    const n = this.nth('slide');
    const z = this.z + 6;
    const v = 7 + this.world;
    const speed = 1.4 + this.world * 0.08;
    const variant = n % 3;
    if (variant === 0) {
      this.b.slide(z, 'center', 'add', v + 2, speed);
    } else if (variant === 1 || !this.three) {
      this.b.slide(z, 'left', 'add', v + 3, speed);
      this.b.slide(z, 'right', 'add', -(v + 1), speed);
    } else {
      this.b.slide(z, 'left', 'add', v + 3, speed);
      this.b.slide(z, 'center', 'add', -(v + 1), speed);
      this.b.slide(z, 'right', n % 2 === 0 ? 'firerate' : 'damage', 25, speed);
    }
    this.horde(this.z + 22, a, 2.2);
    if (this.three) this.knight(this.z + 28, b, 2.6);
    return 34;
  }

  /** Sawblade alley: its lane is kept empty in front of it so the roller has a clean run at the squad. */
  private saw(): number {
    const [a, b, c] = this.pick();
    this.horde(this.z + 10, b, 2.0);
    if (this.three) this.knight(this.z + 22, c, 2.6);
    this.b.saw(this.z + 34, a, this.hp(SEC.saw, this.z + 34));
    return 40;
  }

  /** Necromancer hanging back behind a bodyguard pack. */
  private necro(): number {
    const [a, b, c] = this.pick();
    this.horde(this.z + 12, b, 2.0);
    this.b.necro(this.z + 24, a, this.hp(SEC.necro, this.z + 24));
    if (this.three) this.shield(this.z + 30, c);
    return 38;
  }

  /** Powder line: chained kegs in front of a horde in every lane. One shot clears the bridge. */
  private kegs(): number {
    const [a, b, c] = this.pickClear();
    const t1 = this.horde(this.z + 17, a, 2.2);
    const t2 = this.horde(this.z + 21, b, 2.2);
    let biggest = Math.max(t1, t2);
    if (this.three) biggest = Math.max(biggest, this.horde(this.z + 23, c, 1.8));
    this.keg(this.z + 8, a, biggest);
    this.keg(this.z + 12, b, biggest);
    return 36;
  }

  /** Curb Tesla turret with a horde for it to chew on once it is captured. */
  private turret(): number {
    const [a, b, c] = this.pick();
    const side = a === 'center' ? (this.nth('turret') % 2 === 0 ? 'left' : 'right') : a;
    this.b.turret(this.z + 8, side, this.hp(SEC.turret, this.z + 8));
    this.horde(this.z + 22, b);
    if (this.three) this.knight(this.z + 28, c, 2.6);
    return 34;
  }

  /** Shoot-to-roll `?` gate with a giant in the neighbouring lane. */
  private myst(): number {
    const [a, b, c] = this.pickClear();
    const n = this.mysteryCount++;
    if (this.three && n % 2 === 1) {
      // Every other one sweeps the bridge on its hover rail
      this.b.slideMystery(this.z + 8, 1.3);
    } else {
      this.b.mystery(this.z + 8, a);
    }
    this.knight(this.z + 20, b);
    if (this.three) this.horde(this.z + 26, c, 1.8);
    return 32;
  }

  /** Multiplier gate that has to be earned: a giant stands in front of it. */
  private mul(): number {
    const [a, b, c] = this.pick();
    const n = this.nth('mul');
    const z = this.z + 18;
    this.knight(this.z + 4, a);
    this.b.mul(z, a, 1.5);
    this.b.plus(z, b, this.plusValue());
    if (this.three) this.buffGate(z, c, n + 1);
    this.horde(this.z + 28, b, 1.8);
    return 36;
  }

  /** Wave of raider packs, one lane after another. */
  private swarm(): number {
    const [a, b, c] = this.pick();
    this.horde(this.z + 10, a, 1.9);
    this.horde(this.z + 19, b, 1.9);
    if (this.three) this.horde(this.z + 27, c, 1.9);
    return 36;
  }

  /** Zig-zag mortar barrage with a giant walking through it. */
  private mortarRun(): number {
    const [a, b, c] = this.pick();
    this.b.mortar(this.z + 6, a);
    const shells = this.r.ease?.mortars ?? 3;
    if (shells > 2) this.b.mortar(this.z + 14, b);
    if (shells > 1) this.b.mortar(this.z + 22, this.three ? c : a);
    this.knight(this.z + 18, a);
    this.horde(this.z + 28, b, 1.6);
    return 36;
  }

  /** Charger pincer (two lanes at once on a 3-lane bridge) with a pack following through. */
  private pincer(): number {
    const [a, b, c] = this.pick();
    if (this.three) {
      this.charger(this.z + 16, a);
      this.charger(this.z + 16, c);
      this.horde(this.z + 30, b, 1.8);
    } else {
      this.charger(this.z + 12, a);
      this.charger(this.z + 24, b);
      this.horde(this.z + 32, a, 1.6);
    }
    return 38;
  }

  /** Shield phalanx across every lane. The keg in front of it ignores the shields. */
  private phalanx(): number {
    const [a, b, c] = this.pickClear();
    const sz = this.z + 16;
    this.keg(sz - 8, a, this.hp(SEC.shield, sz));
    this.shield(sz, a);
    this.shield(sz + 3, b);
    if (this.three) this.shield(sz + 6, c);
    this.b.mortar(this.z + 28, a);
    return 36;
  }

  /** Elite gauntlet: giant, shieldbearer and bombardier back to back (plus a charger on 3 lanes). */
  private gaunt(): number {
    const [a, b, c] = this.pick();
    this.knight(this.z + 8, a);
    this.shield(this.z + 18, b);
    if (this.three) this.charger(this.z + 24, c);
    this.bombardier(this.z + 32, a);
    return 42;
  }

  private play(id: BeatId): number {
    switch (id) {
      case 'gate':
        return this.gate();
      case 'cache':
        return this.cacheBeat();
      case 'duo':
        return this.duo();
      case 'rush':
        return this.rush();
      case 'nest':
        return this.nest();
      case 'wall':
        return this.wall();
      case 'iceBlock': {
        const side = this.nth('iceBlock') % 2 === 0 ? 'left' : 'right';
        this.b.slidingBlock(this.z + 12, side);
        this.knight(this.z + 32, side, 2.4);
        return 42;
      }
      case 'slalom':
        return this.slalom();
      case 'weave':
        return this.weave();
      case 'casc':
        return this.casc();
      case 'slide':
        return this.slide();
      case 'saw':
        return this.saw();
      case 'necro':
        return this.necro();
      case 'kegs':
        return this.kegs();
      case 'turret':
        return this.turret();
      case 'myst':
        return this.myst();
      case 'mul':
        return this.mul();
      case 'swarm':
        return this.swarm();
      case 'mortar':
        return this.mortarRun();
      case 'pincer':
        return this.pincer();
      case 'phalanx':
        return this.phalanx();
      case 'gaunt':
        return this.gaunt();
    }
  }

  // --- stage assembly ---

  /** The opening route offers about twelve troops before the first pack, guard or duel. */
  private opening(): number {
    const [a, b] = this.pick();
    const d0 = designDps(this.rank, 0);
    if (this.r.id === 22) {
      this.b.shield(57, 'left', niceHp(d0 * 3.1));
      this.b.cascade(52, 'right', 12);
      return 98;
    }
    switch ((this.r.id - 1) % STAGES_PER_WORLD) {
      case 0:
        this.b.cascade(12, a, 12);
        break;
      case 1: // Fire through the powder keg to meet the opening wave.
        this.b.plus(24, a, 12);
        this.keg(35, a, d0 * 2);
        break;
      case 2: // Follow the moving recruit gate across the deck.
        this.b.slide(27, a, 'add', 12, 1.15);
        break;
      case 3: // Grab the riskier cache or take the guaranteed troops.
        this.b.plus(34, a, 12);
        this.b.cache(34, b, niceHp(d0 * 0.9), this.r.weapons[0]);
        break;
      case 4: // Read both sides and switch lanes to collect the full opening squad.
        this.b.plus(16, b, 6);
        this.b.plus(37, a, 6);
        break;
      case 5:
        this.b.chargeRaw(34, a, -2, 16, d0 / 12);
        this.b.plus(34, b, 10);
        break;
      default: // A choice between immediate bodies and a whole-run firing boost.
        this.b.plus(26, a, 12);
        this.buffGate(26, b, this.world);
    }
    if (this.r.opener === 'duel') {
      // Closes at half scroll speed: ~10s to reach the squad, ~4s of fire to kill after the cascade
      this.b.guard(56 + ((this.r.id * 5) % 7), b, niceHp(d0 * 3.8), this.scroll * 0.5);
      // A small pack follows the guard down the same lane and arrives about a second after it falls
      const packZ = Math.round(this.scroll * 10) + 4;
      this.b.horde(packZ, b, 10, Math.max(1, Math.round((d0 * 1.2) / 10)));
      return packZ + 8;
    }
    if (this.r.opener === 'vanguard') {
      this.b.knight(64 + (this.r.id % 5), a, niceHp(d0 * 2.8), 2.0);
    } else {
      const count = 10 + (this.r.id % 5);
      this.b.horde(60 + (this.r.id % 7), a, count, Math.max(1, Math.round((d0 * 2.4) / count)));
    }
    return 86;
  }

  compose(): StageDefinition {
    const r = this.r;
    const pattern = r.beats.split(' ') as BeatId[];
    const bossZ = r.length - 20;
    const arenaZ = bossZ - BOSS_ARENA_CLEARANCE;
    // Beats stop here, leaving 22m for the last stand at the edge of the boss arena
    const actEnd = arenaZ - 22;
    const midTarget = r.midBoss ? r.length * (0.46 + this.rand() * 0.08) : Number.POSITIVE_INFINITY;
    let midPlaced = !r.midBoss;

    const firstActZ = this.opening();
    this.z = firstActZ;

    let i = 0;
    while (this.z + 44 <= actEnd) {
      if (!midPlaced && this.z + MID_BOSS_FRONT_CLEARANCE >= midTarget) {
        const mz = this.z + MID_BOSS_FRONT_CLEARANCE;
        const scale = 1.3 + Math.min(0.2, (0.2 * (this.rank - 1)) / (BASE_CAMPAIGN - 1));
        this.b.midBoss(mz, niceHp(this.dps(mz) * (r.ease?.midBoss ?? 9) * (r.hard ?? 1)), r.midBoss ?? 'Gatekeeper', scale);
        this.z = mz + MID_BOSS_REAR_CLEARANCE;
        midPlaced = true;
        continue;
      }
      this.z += this.play(pattern[i % pattern.length]);
      i += 1;
    }

    // Last stand: a filler pack if the final beat ended early, the last reinforcement row, then a wall
    // of guards right at the edge of the arena so the bridge never goes quiet before the boss walks in
    const [a, b, c] = this.pick();
    if (actEnd - this.z >= 18) this.horde(this.z + Math.min(14, (actEnd - this.z) / 2), c, 1.6);
    const rowZ = actEnd + 4;
    this.b.plus(rowZ, a, this.plusValue() + 4);
    if (this.three) {
      this.b.dmg(rowZ, b, 30);
      this.b.rate(rowZ, c, 30);
      this.shield(arenaZ - 7, c);
    } else {
      this.buffGate(rowZ, b, r.id);
    }
    this.knight(arenaZ - 10, a);
    this.horde(arenaZ - 4, b, 2.0);

    // Calibrate enemy density so every stage soaks up its world's share of the squad's raw fire
    const fireSeconds = (arenaZ - firstActZ) / this.scroll;
    const target = (r.ease?.pressure ?? WORLD_PRESSURE[this.world - 1]) * (r.hard ?? 1);
    const demand = this.b.demandSeconds((z) => this.dps(z), firstActZ);
    const k = Math.min(1.6, Math.max(r.ease ? 0.4 : 0.6, (target * fireSeconds) / Math.max(1, demand)));
    this.b.scaleThreat(k, firstActZ);

    const bossSeconds = r.ease?.boss ?? 17 + this.world * 0.6;
    const bossScale = 1.55 + Math.min(0.4, (0.4 * (this.rank - 1)) / (BASE_CAMPAIGN - 1));
    this.b.boss(niceHp(designDps(this.rank, 1) * bossSeconds * (r.hard ?? 1)), r.boss, Math.round(bossScale * 100) / 100, r.frostMove);
    return this.b.build();
  }
}

const RECIPES: StageRecipe[] = [
  // ---- WORLD 1: CANYON GORGE (stages 2-5 two lanes, 6-7 three lanes) ----
  {
    id: 2,
    name: 'Dustwind Span',
    subtitle: 'Berserker Chargers • Powder Kegs • Dust Reaver',
    lanes: 2,
    length: 1080,
    opener: 'vanguard',
    weapons: ['minigun', 'tank', 'helicopter', 'airstrike', 'sniper'],
    beats: 'gate cache rush casc kegs duo myst cache turret rush gate swarm mul cache saw duo',
    boss: 'Dust Reaver',
    ease: { raiders: 0.75, pressure: 0.68, boss: 12, slam: 0.16 },
  },
  {
    id: 3,
    name: 'Rattlesnake Trestle',
    subtitle: 'Flame Bombardiers • Sliding Gates • Iron Gatekeeper',
    lanes: 2,
    length: 1160,
    opener: 'duel',
    weapons: ['helicopter', 'laser', 'spread', 'drone', 'tank'],
    beats: 'cache gate nest slide duo casc kegs myst nest cache rush gate turret mul swarm cache weave',
    midBoss: 'Iron Gatekeeper',
    boss: 'Trestle Tyrant',
    ease: { raiders: 0.7, pressure: 0.62, midBoss: 5.5, boss: 12, slam: 0.16 },
  },
  {
    id: 4,
    name: 'Vulture Roost',
    subtitle: 'Shieldbearer Walls • Railgun Caches • Roost Warden',
    lanes: 2,
    length: 1120,
    opener: 'pack',
    weapons: ['sniper', 'minigun', 'laser', 'helicopter', 'airstrike'],
    beats: 'gate wall cache casc rush kegs myst duo cache nest gate wall slide mul turret cache swarm',
    boss: 'Roost Warden',
    ease: { raiders: 0.85, pressure: 1.05, boss: 15, slam: 0.19 },
  },
  {
    id: 5,
    name: "Prospector's Drop",
    subtitle: 'Necromancers • Sawblade Alleys • Gorge Marshal',
    lanes: 2,
    length: 1240,
    opener: 'duel',
    weapons: ['tesla', 'helicopter', 'drone', 'spread', 'tank', 'minigun'],
    beats: 'cache saw gate necro casc duo kegs myst rush cache wall gate swarm mul nest cache turret',
    midBoss: 'Gorge Marshal',
    boss: 'Goldvein Ravager',
    ease: { raiders: 0.8, pressure: 0.88, midBoss: 7, boss: 14.5, slam: 0.18 },
  },
  {
    id: 6,
    name: 'Grand Canyon Span',
    subtitle: '3-Lane Bridge • 3-Way Gates • Charger Pincers',
    lanes: 3,
    length: 1180,
    opener: 'vanguard',
    weapons: ['drone', 'spread', 'laser', 'helicopter', 'tank', 'sniper'],
    beats: 'gate cache pincer casc duo kegs myst swarm cache rush gate slide turret mul wall cache weave',
    boss: 'Mesa Colossus',
    ease: { raiders: 0.7, pressure: 0.8, slam: 0.19 },
  },
  {
    id: 7,
    name: 'Sunscorch Gate',
    subtitle: 'Canyon Finale • Shield Phalanx • Sandstorm Reaver',
    lanes: 3,
    length: 1320,
    opener: 'duel',
    weapons: ['airstrike', 'minigun', 'tesla', 'helicopter', 'laser', 'drone'],
    beats: 'cache gate phalanx casc saw pincer myst cache nest kegs gate gaunt slide mul swarm cache necro turret',
    midBoss: 'Sandstorm Reaver',
    boss: 'Canyon Juggernaut',
    ease: { raiders: 0.7, pressure: 0.86, midBoss: 7.5, boss: 16.5 },
    hard: 1.05,
  },

  // ---- WORLD 2: MAGMA FOUNDRY (stages 8-11 two lanes, 12-14 three lanes) ----
  {
    id: 8,
    name: 'Magma Causeway',
    subtitle: 'Lava Mortars • Charger Rushes • Magma Colossus',
    lanes: 2,
    length: 1140,
    opener: 'pack',
    weapons: ['tank', 'airstrike', 'minigun', 'sniper', 'helicopter'],
    beats: 'gate mortar cache rush casc weave kegs myst duo cache gate nest mul swarm cache turret',
    boss: 'Magma Colossus',
    ease: { raiders: 0.75, pressure: 0.85, boss: 14, slam: 0.18, mortars: 1 },
  },
  {
    id: 9,
    name: 'Cinder Works',
    subtitle: 'Pillar Weaves • Sawblade Rollers • Magma Warden',
    lanes: 2,
    length: 1220,
    opener: 'duel',
    weapons: ['helicopter', 'spread', 'tank', 'laser', 'drone'],
    beats: 'cache weave gate rush mortar casc saw myst cache wall kegs gate duo mul nest cache slide',
    midBoss: 'Magma Warden',
    boss: 'Cinder Baron',
    ease: { raiders: 0.75, pressure: 0.78, midBoss: 6, boss: 13, slam: 0.18, mortars: 2 },
  },
  {
    id: 10,
    name: 'Slagfall Crossing',
    subtitle: 'Bombardier Nests • Necro Rites • Slag Sovereign',
    lanes: 2,
    length: 1180,
    opener: 'vanguard',
    weapons: ['laser', 'minigun', 'airstrike', 'tesla', 'sniper'],
    beats: 'gate nest cache weave casc mortar necro myst cache rush gate turret swarm mul wall cache kegs',
    boss: 'Slag Sovereign',
    ease: { raiders: 0.75, pressure: 0.9, boss: 15, slam: 0.19, mortars: 2 },
  },
  {
    id: 11,
    name: 'Bellows Run',
    subtitle: 'Elite Gauntlets • Mortar Lines • Forge Tyrant',
    lanes: 2,
    length: 1300,
    opener: 'duel',
    weapons: ['drone', 'tank', 'helicopter', 'spread', 'airstrike', 'laser'],
    beats: 'cache rush gate mortar gaunt casc kegs myst cache saw weave gate duo mul nest cache swarm slide',
    midBoss: 'Forge Tyrant',
    boss: 'Bellows Behemoth',
    ease: { raiders: 0.8, pressure: 1, midBoss: 7.5, boss: 16, slam: 0.2, mortars: 2 },
  },
  {
    id: 12,
    name: 'Caldera Crossing',
    subtitle: '3-Lane Magma Weaves • Charger Pincers • Ashen Titan',
    lanes: 3,
    length: 1240,
    opener: 'pack',
    weapons: ['airstrike', 'minigun', 'tank', 'sniper', 'tesla', 'helicopter'],
    beats: 'gate cache weave pincer casc mortar myst cache phalanx kegs gate nest slide mul swarm cache saw',
    boss: 'Ashen Titan',
  },
  {
    id: 13,
    name: 'Crucible Deck',
    subtitle: 'Gauntlets • Necromancers • Ember Champion',
    lanes: 3,
    length: 1340,
    opener: 'duel',
    weapons: ['laser', 'drone', 'spread', 'helicopter', 'airstrike', 'tank'],
    beats: 'cache gate gaunt mortar casc pincer myst cache necro weave gate rush turret mul wall cache kegs',
    midBoss: 'Ember Champion',
    boss: 'Crucible Lord',
  },
  {
    id: 14,
    name: 'The Great Smelter',
    subtitle: 'Foundry Finale • Phalanx & Sawblades • Slag Behemoth',
    lanes: 3,
    length: 1440,
    opener: 'vanguard',
    weapons: ['tesla', 'tank', 'airstrike', 'minigun', 'laser', 'sniper', 'helicopter'],
    beats:
      'gate cache phalanx mortar casc saw gaunt myst cache pincer weave gate nest kegs mul swarm cache necro slide',
    midBoss: 'Slag Behemoth',
    boss: 'Inferno Titan',
    hard: 1.05,
  },

  // ---- WORLD 3: FROSTBITE PEAKS (stages 15-17 two lanes, 18-21 three lanes) ----
  {
    id: 15,
    name: 'Frostbite Viaduct',
    subtitle: 'Ice Slalom • Sliding Gates • Frost Dreadnought',
    lanes: 2,
    length: 1200,
    opener: 'duel',
    weapons: ['helicopter', 'laser', 'spread', 'drone', 'tank'],
    beats: 'slalom slide cache iceBlock casc duo weave myst cache slalom kegs gate rush mul turret cache swarm',
    boss: 'Frost Dreadnought',
    frostMove: 'charge',
  },
  {
    id: 16,
    name: 'Icicle Pass',
    subtitle: 'Bombardier Crossfire • Shield Walls • Frost Executioner',
    lanes: 2,
    length: 1300,
    opener: 'pack',
    weapons: ['sniper', 'drone', 'minigun', 'airstrike', 'laser', 'tesla'],
    beats: 'cache iceBlock slalom slide wall casc saw myst cache weave gate nest slalom mul duo cache kegs',
    midBoss: 'Frost Executioner',
    boss: 'Icicle Matriarch',
  },
  {
    id: 17,
    name: 'Whiteout Ridge',
    subtitle: 'Necromancer Blizzards • Elite Gauntlets • Whiteout Stalker',
    lanes: 2,
    length: 1260,
    opener: 'vanguard',
    weapons: ['tank', 'helicopter', 'tesla', 'spread', 'sniper'],
    beats: 'cache slalom slide kegs casc iceBlock rush myst cache weave slalom necro mul slide gaunt cache turret',
    boss: 'Whiteout Stalker',
  },
  {
    id: 18,
    name: 'Glacier Highway',
    subtitle: '3-Lane Frost Rows • Charger Pincers • Rime Sentinel',
    lanes: 3,
    length: 1340,
    opener: 'duel',
    weapons: ['laser', 'drone', 'sniper', 'helicopter', 'spread', 'airstrike'],
    beats: 'gate slide cache iceBlock casc pincer weave myst cache phalanx slide gate kegs mul duo cache saw',
    midBoss: 'Rime Sentinel',
    boss: 'Glacier Warlord',
  },
  {
    id: 19,
    name: 'Avalanche Shelf',
    subtitle: 'Raider Swarms • Sliding Rows • Avalanche Brute',
    lanes: 3,
    length: 1300,
    opener: 'pack',
    weapons: ['minigun', 'tank', 'tesla', 'airstrike', 'drone', 'laser'],
    beats:
      'cache gate iceBlock slide gaunt casc swarm myst cache weave necro gate slide mul rush cache turret wall',
    boss: 'Avalanche Brute',
  },
  {
    id: 20,
    name: 'Crevasse Arch',
    subtitle: 'Shield Phalanx • Sawblade Ice Runs • Glacier Stalker',
    lanes: 3,
    length: 1420,
    opener: 'duel',
    weapons: ['sniper', 'helicopter', 'laser', 'spread', 'tank', 'tesla', 'drone'],
    beats:
      'gate cache slide phalanx casc iceBlock saw myst cache pincer weave gate slide mul gaunt cache kegs swarm',
    midBoss: 'Glacier Stalker',
    boss: 'Crevasse Hydra',
  },
  {
    id: 21,
    name: 'Summit of Storms',
    subtitle: 'Frostbite Finale • Every Frost Trick • Blizzard Herald',
    lanes: 3,
    length: 1520,
    opener: 'vanguard',
    weapons: ['airstrike', 'tesla', 'minigun', 'laser', 'drone', 'sniper', 'tank', 'helicopter'],
    beats:
      'cache slide gate iceBlock gaunt casc pincer myst cache weave phalanx slide gate necro mul saw cache kegs swarm turret',
    midBoss: 'Blizzard Herald',
    boss: 'Glacial Sovereign',
    frostMove: 'disc',
    hard: 1.05,
  },

  // ---- WORLD 4: TOXIC CITADEL (all three lanes) ----
  {
    id: 22,
    name: 'Plague Viaduct',
    subtitle: 'Acid Pools • Shield Walls • Plague Reeve',
    lanes: 3,
    length: 1280,
    opener: 'duel',
    weapons: ['sniper', 'laser', 'airstrike', 'drone', 'tank', 'minigun'],
    beats: 'gate wall cache necro casc kegs duo myst cache phalanx gate rush swarm mul turret cache nest',
    boss: 'Plague Reeve',
  },
  {
    id: 23,
    name: 'Sludge Locks',
    subtitle: 'Phalanx Lines • Powder Chains • Blight Captain',
    lanes: 3,
    length: 1380,
    opener: 'pack',
    weapons: ['tesla', 'helicopter', 'sniper', 'spread', 'laser', 'airstrike'],
    beats: 'cache phalanx gate necro kegs casc saw myst cache wall gaunt gate swarm mul slide cache pincer',
    midBoss: 'Blight Captain',
    boss: 'Sludge Leviathan',
  },
  {
    id: 24,
    name: 'Venom Aqueduct',
    subtitle: 'Raider Floods • Mortar Rain • Venom Colossus',
    lanes: 3,
    length: 1340,
    opener: 'vanguard',
    weapons: ['minigun', 'tank', 'drone', 'laser', 'tesla', 'helicopter'],
    beats:
      'gate cache necro wall casc swarm kegs myst cache gaunt weave gate phalanx mul rush cache turret mortar',
    boss: 'Venom Colossus',
  },
  {
    id: 25,
    name: 'Miasma Rampart',
    subtitle: 'Charger Pincers • Sawblades • Plague Alchemist',
    lanes: 3,
    length: 1460,
    opener: 'duel',
    weapons: ['airstrike', 'sniper', 'spread', 'tesla', 'drone', 'tank', 'laser'],
    beats:
      'cache gate phalanx necro casc pincer kegs myst cache wall saw gate nest mul swarm cache gaunt slide',
    midBoss: 'Plague Alchemist',
    boss: 'Miasma Tyrant',
  },
  {
    id: 26,
    name: 'Rotgut Sprawl',
    subtitle: 'Twin Necromancers • Endless Raiders • Rot Baron',
    lanes: 3,
    length: 1400,
    opener: 'pack',
    weapons: ['laser', 'helicopter', 'minigun', 'airstrike', 'sniper', 'tesla'],
    beats:
      'gate necro cache swarm wall casc kegs myst cache phalanx rush gate gaunt mul weave cache necro turret',
    boss: 'Rot Baron',
  },
  {
    id: 27,
    name: 'Spore Bastion',
    subtitle: 'Elite Gauntlets • Mortar Lines • Venom Knight',
    lanes: 3,
    length: 1520,
    opener: 'duel',
    weapons: ['drone', 'tank', 'tesla', 'spread', 'laser', 'airstrike', 'sniper'],
    beats:
      'cache wall gate necro gaunt casc saw myst cache phalanx kegs pincer gate swarm mul nest cache slide mortar',
    midBoss: 'Venom Knight',
    boss: 'Spore Monarch',
  },
  {
    id: 28,
    name: 'Citadel Core',
    subtitle: 'Citadel Finale • Shield Legions • Toxic Praetor',
    lanes: 3,
    length: 1640,
    opener: 'vanguard',
    weapons: ['tesla', 'airstrike', 'sniper', 'laser', 'minigun', 'drone', 'tank', 'helicopter', 'spread'],
    beats:
      'gate cache phalanx necro casc gaunt kegs myst cache wall saw swarm gate pincer mul nest cache necro weave slide',
    midBoss: 'Toxic Praetor',
    boss: 'Blight Overlord',
    hard: 1.06,
  },

  // ---- WORLD 5: CRIMSON EMPIRE (all three lanes, siege gauntlets) ----
  {
    id: 29,
    name: 'Crimson Keep',
    subtitle: 'Royal Siege Causeway • Elite Gauntlets • Crimson Warden',
    lanes: 3,
    length: 1420,
    opener: 'duel',
    weapons: ['sniper', 'drone', 'tank', 'laser', 'airstrike', 'minigun', 'tesla'],
    beats: 'gate gaunt cache pincer casc phalanx kegs myst cache saw nest gate swarm mul wall cache rush turret',
    boss: 'Crimson Warden',
    hard: 1.04,
  },
  {
    id: 30,
    name: 'Bloodbanner Road',
    subtitle: 'Mortar Barrages • Necro Legions • Crimson Vanguard',
    lanes: 3,
    length: 1540,
    opener: 'pack',
    weapons: ['helicopter', 'tesla', 'spread', 'airstrike', 'laser', 'sniper', 'drone'],
    beats:
      'cache gate gaunt necro casc pincer mortar myst cache phalanx saw gate weave mul swarm cache nest kegs slide',
    midBoss: 'Crimson Vanguard',
    boss: 'Bloodbanner General',
    hard: 1.04,
  },
  {
    id: 31,
    name: 'Iron Legion Parade',
    subtitle: 'Shield Legions • Sawblade Columns • Iron Legate',
    lanes: 3,
    length: 1480,
    opener: 'vanguard',
    weapons: ['laser', 'tank', 'minigun', 'tesla', 'sniper', 'airstrike', 'drone'],
    beats:
      'gate cache phalanx gaunt casc saw rush myst cache necro kegs pincer gate wall mul nest cache swarm mortar',
    boss: 'Iron Legate',
    hard: 1.06,
  },
  {
    id: 32,
    name: "Warlord's Bastion",
    subtitle: 'Double Gauntlets • Charger Pincers • Legion Commander',
    lanes: 3,
    length: 1620,
    opener: 'duel',
    weapons: ['airstrike', 'sniper', 'tesla', 'drone', 'laser', 'helicopter', 'tank', 'spread'],
    beats:
      'cache gate kegs pincer casc phalanx necro myst cache saw weave gaunt gate gaunt mul swarm cache nest slide turret',
    midBoss: 'Legion Commander',
    boss: 'Bastion Warlord',
    hard: 1.06,
  },
  {
    id: 33,
    name: 'Siegebreaker Bridge',
    subtitle: 'Siege Rollers • Phalanx Walls • Siegebreaker',
    lanes: 3,
    length: 1560,
    opener: 'pack',
    weapons: ['tesla', 'laser', 'airstrike', 'minigun', 'sniper', 'tank', 'drone'],
    beats:
      'gate cache gaunt saw casc phalanx pincer myst cache necro mortar swarm gate wall mul kegs cache gaunt rush',
    boss: 'Siegebreaker',
    hard: 1.08,
  },
  {
    id: 34,
    name: 'Throne Approach',
    subtitle: 'Imperial Guard • Every Elite • Imperial Executioner',
    lanes: 3,
    length: 1720,
    opener: 'duel',
    weapons: ['sniper', 'tesla', 'airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread'],
    beats:
      'cache gate gaunt phalanx pincer casc saw myst cache necro nest kegs gate gaunt mul swarm cache weave wall slide',
    midBoss: 'Imperial Executioner',
    boss: 'Throne Guardian',
    hard: 1.08,
  },
  {
    id: 35,
    name: "Emperor's Causeway",
    subtitle: 'Royal Volley • Crimson Praetorian • Dread Emperor',
    lanes: 3,
    length: 1850,
    opener: 'vanguard',
    weapons: ['helicopter', 'minigun', 'tank', 'spread', 'laser', 'airstrike', 'sniper', 'drone', 'tesla'],
    beats:
      'gate cache gaunt phalanx casc pincer saw necro myst cache gaunt kegs mortar gate phalanx mul swarm cache nest wall weave slide turret',
    midBoss: 'Crimson Praetorian',
    boss: 'Dread Emperor',
    hard: 1.1,
  },

  // ---- WORLD 6: THE HOLLOW MARCH (all three lanes, the fallen return) ----
  {
    id: 36,
    name: 'Lychgate Road',
    subtitle: 'Moonlit Causeway • Your Fallen Return • Lychgate Warden',
    lanes: 3,
    length: 1480,
    opener: 'duel',
    weapons: ['sniper', 'tesla', 'airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun'],
    beats:
      'gate cache necro casc swarm gaunt kegs myst cache phalanx rush gate mul necro cache turret wall slide',
    boss: 'Lychgate Warden',
    hard: 1.0,
  },
  {
    id: 37,
    name: 'Whisperwood Span',
    subtitle: 'Necromancer Pairs • Raider Packs • Pale Huntsman',
    lanes: 3,
    length: 1560,
    opener: 'pack',
    weapons: ['tesla', 'airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread'],
    beats:
      'cache gate swarm necro casc pincer saw myst cache gaunt weave gate necro mul kegs cache nest swarm',
    midBoss: 'Pale Huntsman',
    boss: 'Whisperwood Shade',
    hard: 1.02,
  },
  {
    id: 38,
    name: 'Crooked Belfry',
    subtitle: 'Shield Processions • Powder Crypts • Bell Ringer',
    lanes: 3,
    length: 1520,
    opener: 'vanguard',
    weapons: ['airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread', 'sniper'],
    beats:
      'gate phalanx cache casc kegs necro wall myst cache gaunt swarm gate slide mul saw cache necro mortar',
    boss: 'The Bell Ringer',
    hard: 1.04,
  },
  {
    id: 39,
    name: 'Sunken Mausoleum',
    subtitle: 'Breaking Bridge • Crypt Elites • Tomb Sentinel',
    lanes: 3,
    length: 1620,
    opener: 'duel',
    weapons: ['laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread', 'sniper', 'tesla'],
    beats:
      'cache gate gaunt necro casc phalanx kegs myst cache pincer swarm gate weave mul necro cache nest turret',
    midBoss: 'Tomb Sentinel',
    boss: 'Mausoleum Lord',
    hard: 1.05,
  },
  {
    id: 40,
    name: 'Lantern Hollow',
    subtitle: 'Greed Gates • Charger Pincers • Lantern Reaper',
    lanes: 3,
    length: 1580,
    opener: 'pack',
    weapons: ['drone', 'tank', 'helicopter', 'minigun', 'spread', 'sniper', 'tesla', 'airstrike'],
    beats:
      'gate cache pincer necro casc swarm saw myst cache gaunt kegs gate phalanx mul rush cache necro slide',
    boss: 'Lantern Reaper',
    hard: 1.06,
  },
  {
    id: 41,
    name: 'Widow’s Crossing',
    subtitle: 'Splitting Bridge • Elite Gauntlets • Weeping Knight',
    lanes: 3,
    length: 1700,
    opener: 'vanguard',
    weapons: ['tank', 'helicopter', 'minigun', 'spread', 'sniper', 'tesla', 'airstrike', 'laser'],
    beats:
      'cache gate necro gaunt casc phalanx swarm myst cache pincer kegs necro gate saw mul gaunt cache weave wall',
    midBoss: 'Weeping Knight',
    boss: 'The Pale Widow',
    hard: 1.07,
  },
  {
    id: 42,
    name: 'Throne of the Hollow King',
    subtitle: 'Hollow Finale • Every Soldier You Lost • The Hollow King',
    lanes: 3,
    length: 1840,
    opener: 'duel',
    weapons: ['helicopter', 'minigun', 'spread', 'sniper', 'tesla', 'airstrike', 'laser', 'drone'],
    beats:
      'gate cache necro gaunt casc swarm phalanx myst cache pincer necro kegs gate gaunt mul swarm cache saw weave nest slide',
    midBoss: 'Grave Marshal',
    boss: 'The Hollow King',
    hard: 1.09,
  },

  // ---- WORLD 7: TITAN'S REACH (all three lanes, the bridge breaks and the colossus climbs) ----
  {
    id: 43,
    name: 'Stormbreak Quay',
    subtitle: 'Something Stirs Below • Swinging Spans • Storm Harpooner',
    lanes: 3,
    length: 1560,
    opener: 'pack',
    weapons: ['minigun', 'spread', 'sniper', 'tesla', 'airstrike', 'laser', 'drone', 'tank'],
    beats:
      'gate cache gaunt casc rush phalanx kegs myst cache swarm saw gate pincer mul nest cache wall slide',
    boss: 'Storm Harpooner',
    hard: 1.04,
  },
  {
    id: 44,
    name: 'Chainlift Span',
    subtitle: 'Tilting Deck • Bombardier Nests • Chainmaster',
    lanes: 3,
    length: 1640,
    opener: 'duel',
    weapons: ['spread', 'sniper', 'tesla', 'airstrike', 'laser', 'drone', 'tank', 'helicopter'],
    beats:
      'cache gate nest pincer casc gaunt kegs myst cache phalanx weave gate swarm mul saw cache rush turret',
    midBoss: 'Tidebound Knight',
    boss: 'The Chainmaster',
    hard: 1.05,
  },
  {
    id: 45,
    name: 'Barnacle Gate',
    subtitle: 'Giant Hands • Shield Legions • Reef Warden',
    lanes: 3,
    length: 1600,
    opener: 'vanguard',
    weapons: ['sniper', 'tesla', 'airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun'],
    beats:
      'gate cache phalanx gaunt casc swarm saw myst cache pincer kegs gate wall mul necro cache gaunt slide',
    boss: 'Reef Warden',
    hard: 1.06,
  },
  {
    id: 46,
    name: 'Shattered Aqueduct',
    subtitle: 'Splitting Bridge • Greed Gates • Deepwater Giant',
    lanes: 3,
    length: 1700,
    opener: 'duel',
    weapons: ['tesla', 'airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread'],
    beats:
      'cache gate gaunt pincer casc kegs phalanx myst cache saw swarm gate weave mul necro cache nest rush',
    midBoss: 'Brine Champion',
    boss: 'Deepwater Giant',
    hard: 1.07,
  },
  {
    id: 47,
    name: 'Eye of the Storm',
    subtitle: 'Collapsing Spans • Mortar Squalls • Tempest Herald',
    lanes: 3,
    length: 1660,
    opener: 'pack',
    weapons: ['airstrike', 'laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread', 'sniper'],
    beats:
      'gate cache pincer gaunt casc mortar kegs myst cache phalanx swarm gate saw mul gaunt cache necro slide',
    boss: 'Tempest Herald',
    hard: 1.08,
  },
  {
    id: 48,
    name: 'The Titan’s Shoulder',
    subtitle: 'Colossus Assault • Every Elite • Leviathan Rider',
    lanes: 3,
    length: 1780,
    opener: 'vanguard',
    weapons: ['laser', 'drone', 'tank', 'helicopter', 'minigun', 'spread', 'sniper', 'tesla'],
    beats:
      'cache gate gaunt phalanx casc pincer saw myst cache necro swarm kegs gate gaunt mul nest cache weave wall',
    midBoss: 'Abyssal Guard',
    boss: 'Leviathan Rider',
    hard: 1.09,
  },
  {
    id: 49,
    name: 'The Drowned Colossus',
    subtitle: 'Grand Finale • The Bridge Falls • The Drowned Colossus',
    lanes: 3,
    length: 1900,
    opener: 'duel',
    weapons: ['drone', 'tank', 'helicopter', 'minigun', 'spread', 'sniper', 'tesla', 'airstrike'],
    beats:
      'gate cache gaunt pincer casc phalanx swarm myst cache saw gaunt kegs gate necro mul phalanx cache nest pincer weave slide',
    midBoss: 'Harbor Tyrant',
    boss: 'The Drowned Colossus',
    hard: 1.1,
  },
];

// ---------------------------------------------------------------------------
// BOOT CAMP: handcrafted interactive tutorial (stage id 0, launched from the Title screen)
// ---------------------------------------------------------------------------

export const TUTORIAL_STAGE_ID = 0;

/**
 * One mechanic at a time, in the order a new recruit meets them, with ~50m of quiet bridge between
 * lessons. The engine adds the safety net (the squad never drops below 5 troops), holds the OVERDRIVE
 * meter back until the final lesson and spotlights each lesson's object with a glowing ground ring.
 */
export const TUTORIAL_STAGE: StageDefinition = new StageBuilder({
  id: TUTORIAL_STAGE_ID,
  name: 'Boot Camp',
  biome: 'canyon',
  laneCount: 2,
  subtitle: 'Training Bridge • 10 Guided Lessons',
  length: 608,
  scrollSpeed: 7.6,
  clearBonusCoins: 40,
  killCoins: 60,
  slam: 0.1,
})
  .lesson(0, 48, 'Drag to steer', 'Your squad fires automatically. Catch the blue +1 gates on both sides.', ['cascade'])
  .cascade(14, 'right', 6)
  .cascade(32, 'left', 6)
  .lesson(50, 120, 'Charge the red gate', 'Stay in the left lane. Each hit brings the gate closer to blue.', ['charge'])
  .charge(120, 'left', -5, 4, 22)
  .plus(120, 'right', 2)
  .lesson(124, 191, 'Dodge the slam', 'Move outside the red ring before the knight lands.', ['knight'])
  .knight(192, 'left', 950, 2.0)
  .lesson(192, 252, 'Defend the cyan line', 'Aim at the raiders on the right. Each breach costs troops.', ['line'])
  .horde(258, 'right', 14, 16)
  .lesson(258, 290, 'Go around the barrier', 'Move left. Your shots cannot break this wall.', ['obstacle'])
  .block(291, 'right')
  .lesson(292, 344, 'Choose a boost', 'Left for faster fire, right for more damage. Tap either icon above for details.', ['upgrade'])
  .rate(319, 'left', 25)
  .dmg(319, 'right', 25)
  .lesson(344, 388, 'Blow up the keg', 'Aim left to clear the crowd in one blast.', ['keg'])
  .keg(388, 'left', 95, 2200)
  .horde(397, 'left', 28, 30)
  .lesson(398, 459, 'Open the cache', 'Shoot the barrels on the right, then steer into the pickup.', ['barrel'])
  .cache(456, 'right', 130, 'helicopter', 6.5, true)
  .lesson(460, 535, 'Capture the turret', 'Shoot the turret on the left until it turns blue and fights for you.', ['turret', 'mystery'])
  .turret(502, 'left', 105)
  .horde(514, 'right', 14, 20)
  .mystery(532, 'center', 'titan')
  .lesson(548, Number.POSITIVE_INFINITY, 'Overdrive ready', 'Tap the glowing button at the bottom right to call in the mech.', ['boss'])
  .boss(2600, 'Training Warlord', 1.35)
  .build();

/** Builds a stage that belongs to an event instead of the campaign. */
export function composeEventStage(recipe: StageRecipe & { rank: number; biome: BiomeId }): StageDefinition {
  return new StageComposer(recipe).compose();
}

/** Every campaign stage in order: Stage 1 is handcrafted, the rest are composed from their recipes. */
export const STAGES: StageDefinition[] = [stage1, ...RECIPES.map((recipe) => addSetPieces(new StageComposer(recipe).compose()))];

/** The worlds of the campaign map, 7 stages each. */
export const WORLDS: WorldDefinition[] = WORLD_INFO.map((world) => ({
  id: world.id,
  name: world.name,
  biome: world.biome,
  stageIds: STAGES.filter((stage) => stage.worldId === world.id).map((stage) => stage.id),
}));

// ---------------------------------------------------------------------------
// Endless Mode
// ---------------------------------------------------------------------------

/** Every campaign world, in campaign order: a world added to WORLD_INFO joins Endless by itself. */
export const ENDLESS_BIOMES: BiomeId[] = WORLD_INFO.map((world) => world.biome);

/** Endless biomes rotate every 3 waves (right after each boss falls). */
export function getEndlessBiome(wave: number): BiomeId {
  return ENDLESS_BIOMES[Math.floor((Math.max(1, wave) - 1) / 3) % ENDLESS_BIOMES.length];
}

/** Endless widens into a 3-lane bridge from Wave 7 onward. */
export function getEndlessLaneCount(wave: number): 2 | 3 {
  return wave >= 7 ? 3 : 2;
}

// Base shell for Truly Infinite Streaming Endless Mode
export function createEndlessBaseStage(): StageDefinition {
  return {
    id: 99,
    name: 'Endless Bridge',
    biome: 'canyon',
    laneCount: 2,
    subtitle: `Infinite Waves • ${ENDLESS_BIOMES.length} Worlds • 3 Lanes from Wave 7`,
    length: Number.POSITIVE_INFINITY,
    scrollSpeed: 10.2,
    clearBonusCoins: 0,
    gates: [],
    knights: [],
    hordes: [],
    barrels: [],
    hazards: [],
    obstacles: [],
    kegs: [],
    turrets: [],
  };
}

const ENDLESS_REWARDS: SuperWeaponKind[] = [
  'helicopter',
  'minigun',
  'tesla',
  'drone',
  'tank',
  'laser',
  'spread',
  'airstrike',
  'sniper',
];

/** Escalating threat used by both generated encounters and dynamically summoned hordes. */
export function getEndlessThreat(difficultyWave: number): number {
  return Math.pow(1.115, difficultyWave - 1);
}

// Streams one encounter chunk at a time, forever!
export function createEndlessChunk(wave: number, startZ: number, seed: number, difficultyWave = wave): EndlessChunk {
  const laneCount = getEndlessLaneCount(wave);
  const biome = getEndlessBiome(wave);
  const hasBoss = wave % 3 === 0;
  // Boss chunks: 36m of clean bridge before the boss and a 50m empty arena behind it
  const length = hasBoss ? ENDLESS_BOSS_OFFSET + ENDLESS_BOSS_BUFFER : ENDLESS_CHUNK_LENGTH;

  const gates: GateSpec[] = [];
  const knights: KnightSpec[] = [];
  const hordes: HordeSpec[] = [];
  const barrels: BarrelCacheSpec[] = [];
  const hazards: HazardSpec[] = [];
  const obstacles: ObstacleSpec[] = [];
  const kegs: KegSpec[] = [];
  const turrets: TurretSpec[] = [];

  // Smooth ~11.5% escalating threat per wave (gentle early, ruthless past Wave 12+)
  const threat = getEndlessThreat(difficultyWave);
  const random = seededRandom(seed ^ Math.imul(wave, 0x9e3779b1));
  const r1 = random();
  const r2 = random();
  const gateWidth = laneGateWidth(laneCount);
  const slam = Math.min(0.3, 0.22 + difficultyWave * 0.005);

  let cascadeLane: Lane;
  let dangerLane: Lane;
  let thirdLane: Lane | null = null;
  if (laneCount === 2) {
    cascadeLane = random() < 0.5 ? 'right' : 'left';
    dangerLane = cascadeLane === 'right' ? 'left' : 'right';
  } else {
    const order: Lane[] = ['left', 'center', 'right'];
    const first = Math.floor(random() * 3);
    const step = random() < 0.5 ? 1 : 2;
    cascadeLane = order[first];
    dangerLane = order[(first + step) % 3];
    thirdLane = order[(first + 2 * step) % 3];
  }

  // 1. Opening Gate Set: alternate crisp +1 cascade vs tactical choice
  if (wave === 1 || random() < 0.5) {
    const count = 10 + Math.min(4, Math.floor(wave / 4));
    gates.push(...makePlusOneCascade(startZ + 8, count, cascadeLane, laneCount, 2.15, 1));
  } else {
    const useMul = wave >= 4 && random() < 0.4;
    gates.push(
      {
        z: startZ + 18,
        lane: cascadeLane,
        op: useMul ? 'mul' : r1 > 0.5 ? 'firerate' : 'damage',
        value: useMul ? 1.4 : 20,
        width: gateWidth,
      },
      {
        z: startZ + 18,
        lane: dangerLane,
        op: 'add',
        // Starts small and charges generously under fire (+16..+32) so committing fire pays off!
        value: 2,
        shootable: true,
        maxValue: Math.min(32, 16 + wave * 2),
        hitsPerStep: Math.round(18 * threat),
        width: gateWidth,
      }
    );
    if (thirdLane) {
      gates.push({ z: startZ + 18, lane: thirdLane, op: 'add', value: 6, width: gateWidth });
    }
  }

  // 2. Primary Giant Red Knight (+31% HP over the original tuning)
  knights.push({
    z: startZ + 28,
    lane: dangerLane,
    hp: Math.round(760 * threat),
    archetype: 'knight',
    scale: 1.05 + Math.min(0.28, (wave - 1) * 0.015),
    speed: 2.2 + Math.min(1.1, difficultyWave * 0.05),
    slamPercent: slam,
    coinReward: Math.round(45 + wave * 10),
  });

  // Unlocks may substitute another weapon when the cache spawns.
  const reward = ENDLESS_REWARDS[Math.floor(random() * ENDLESS_REWARDS.length)];
  barrels.push({
    z: startZ + (hasBoss ? 46 : 52),
    lane: dangerLane,
    hp: Math.round(1200 * threat),
    reward,
    rewardDuration: DEFAULT_DURATIONS[reward] ?? 9,
    coinReward: Math.round(60 + wave * 12),
  });

  // 4. Counter-lane Horde so no lane is safe AFK
  hordes.push({
    z: startZ + (hasBoss ? 40 : 50),
    lane: cascadeLane,
    count: Math.min(72, Math.round(22 + difficultyWave * 2.8)),
    hpPerEnemy: Math.round(24 * threat),
    speed: 2.5 + Math.min(1.0, difficultyWave * 0.05),
    coinReward: Math.round(40 + wave * 9),
  });

  // 5. Mortar Fireball Lane Hazard(s) forcing active movement
  const mortarDamage = Math.min(0.25, 0.17 + difficultyWave * 0.005);
  hazards.push({
    z: startZ + (hasBoss ? 34 : 46),
    lane: r2 > 0.45 ? dangerLane : cascadeLane,
    damagePercent: mortarDamage,
  });

  if (hasBoss) {
    // 6a. Reinforcement gate right at the edge of the arena, exactly 36m in front of the boss
    const reinforcements = Math.min(10, 6 + Math.floor(wave / 3));
    if (laneCount === 2) {
      gates.push({ z: startZ + 50, lane: 'center', op: 'add', value: reinforcements, width: 7.6 });
    } else {
      gates.push({ z: startZ + 50, lane: 'center', op: 'add', value: reinforcements, moving: true, moveSpeed: 1.3 });
    }

    const bossStage = (ENDLESS_BIOMES.indexOf(biome) + 1) * STAGES_PER_WORLD;
    const finale = STAGES[bossStage - 1].knights.find(k => k.isBoss && !k.isMidBoss)!;
    knights.push({
      ...finale,
      bossStage,
      z: startZ + ENDLESS_BOSS_OFFSET,
      lane: 'center',
      hp: Math.round(3700 * threat),
      archetype: 'knight',
      scale: 1.55 + Math.min(0.3, wave * 0.01),
      isBoss: true,
      speed: 1.5,
      slamPercent: Math.min(0.3, slam + 0.01),
      coinReward: Math.round(160 + wave * 30),
    });
  } else {
    if (wave >= 5) {
      hazards.push({
        z: startZ + 66,
        lane: r2 > 0.45 ? cascadeLane : dangerLane,
        damagePercent: mortarDamage,
      });
    }

    // 6b. Elite archetypes rotate in from Wave 2
    const elitePick = Math.floor(random() * 4);
    if (wave >= 2 && elitePick === 2) {
      knights.push({
        z: startZ + 70,
        lane: cascadeLane,
        hp: Math.round(520 * threat),
        archetype: 'charger',
        scale: 0.98,
        speed: 2.4,
        slamPercent: Math.min(0.36, slam + 0.06),
        coinReward: Math.round(50 + wave * 9),
      });
    } else if (wave >= 4 && elitePick === 0) {
      knights.push({
        z: startZ + 76,
        lane: dangerLane,
        hp: Math.round(900 * threat),
        archetype: 'shieldbearer',
        scale: 1.1,
        speed: 2.0,
        slamPercent: slam,
        coinReward: Math.round(60 + wave * 10),
      });
    } else if (wave >= 5 && elitePick === 1) {
      knights.push({
        z: startZ + 72,
        lane: thirdLane ?? cascadeLane,
        hp: Math.round(480 * threat),
        archetype: 'bombardier',
        scale: 0.94,
        speed: 2.0,
        slamPercent: Math.min(0.26, slam * 0.8),
        coinReward: Math.round(55 + wave * 10),
      });
    } else if (wave >= 7 && elitePick === 3 && thirdLane) {
      // 3-lane charger pincer on the two outer lanes of the pattern
      for (const lane of [cascadeLane, thirdLane]) {
        knights.push({
          z: startZ + 72,
          lane,
          hp: Math.round(480 * threat),
          archetype: 'charger',
          scale: 0.98,
          speed: 2.4,
          slamPercent: Math.min(0.36, slam + 0.06),
          coinReward: Math.round(50 + wave * 9),
        });
      }
    }

    // 6c. Lane blocker from Wave 2 and a sweeping bonus gate on later even waves
    if (wave >= 2) {
      obstacles.push({
        z: startZ + 62,
        lane: dangerLane,
        width: laneCount === 3 ? 3.2 : 3.5,
        damagePercent: Math.min(0.25, 0.18 + difficultyWave * 0.004),
      });
    }
    if (wave >= 4 && wave % 2 === 0) {
      gates.push({
        z: startZ + 78,
        lane: r1 > 0.5 ? 'left' : 'right',
        op: 'add',
        value: Math.min(10, 5 + Math.floor(wave / 4)),
        moving: true,
        moveSpeed: 1.4 + Math.min(0.5, wave * 0.02),
      });
    }
  }

  // 7. CRAZY EXPANSION toys, rotated wave by wave (never inside a boss arena)
  const sawWave = !hasBoss && wave >= 4 && wave % 3 === 1;
  const necroWave = !hasBoss && wave >= 5 && wave % 5 === 0;

  // Tesla turret on alternating curbs from Wave 2
  if (wave >= 2) {
    turrets.push({ z: startZ + 24, side: random() < 0.5 ? 'right' : 'left', hp: Math.round(200 * threat) });
  }

  // Nuke keg 9m in front of the counter-lane horde
  if (!hasBoss && !sawWave) {
    kegs.push({
      z: startZ + 41,
      lane: cascadeLane,
      hp: Math.min(900, Math.max(120, round10(150 * Math.pow(threat, 0.7)))),
      blast: round50(900 * threat),
    });
    // Later waves: a second keg one lane over so the first blast chains
    if (wave >= 8 && wave % 2 === 0) {
      kegs.push({
        z: startZ + 37,
        lane: thirdLane ?? dangerLane,
        hp: Math.min(900, Math.max(120, round10(150 * Math.pow(threat, 0.7)))),
        blast: round50(900 * threat),
      });
    }
  }

  // `?` roulette gate: a full-deck freebie on Wave 1, then on odd non-boss waves
  if (wave === 1) {
    gates.push({ z: startZ + 72, lane: 'center', op: 'mystery', value: 0, mystery: 'overdrive' });
  } else if (!hasBoss && !necroWave && wave >= 5 && wave % 2 === 1) {
    gates.push({ z: startZ + 79, lane: dangerLane, op: 'mystery', value: 0, width: gateWidth });
  }

  // Sawblade Siege Roller: down the cascade lane on 2-lane bridges, down the spare lane on 3-lane ones
  if (sawWave) {
    knights.push({
      z: startZ + (thirdLane ? 60 : 42),
      lane: thirdLane ?? cascadeLane,
      hp: Math.round(900 * threat),
      archetype: 'sawblade',
      scale: 1.0 + Math.min(0.12, wave * 0.006),
      speed: 8.5 + Math.min(2, difficultyWave * 0.1),
      slamPercent: Math.min(0.34, slam + 0.06),
      coinReward: Math.round(55 + wave * 10),
    });
  }

  // Necromancer every 5th wave, in whichever lane the other elite is not using
  if (necroWave) {
    const eliteInDanger = knights.some((k) => k.lane === dangerLane && k.z >= startZ + 66);
    knights.push({
      z: startZ + 76,
      lane: eliteInDanger ? cascadeLane : dangerLane,
      hp: Math.round(420 * threat),
      archetype: 'necromancer',
      scale: 0.96,
      speed: 2.0,
      slamPercent: 0.2,
      coinReward: Math.round(55 + wave * 10),
    });
  }

  return {
    wave,
    startZ,
    length,
    biome,
    laneCount,
    hasBoss,
    gates,
    knights,
    hordes,
    barrels,
    hazards,
    obstacles,
    kegs,
    turrets,
  };
}
