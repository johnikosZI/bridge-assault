import type {
  BarrelCacheSpec,
  BiomeId,
  EnemyArchetype,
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
  TurretSpec,
} from './types';

/** Campaign rule: NOTHING except the boss may exist at z >= boss.z - 36. */
export const BOSS_ARENA_CLEARANCE = 36;
/** Endless rule: every boss is followed by a clean, empty arena of this many metres. */
export const ENDLESS_BOSS_BUFFER = 50;
export const ENDLESS_CHUNK_LENGTH = 82;
/** Distance from an Endless chunk start to its boss (everything else sits >= 36m in front of it). */
const ENDLESS_BOSS_OFFSET = 86;

const DEFAULT_DURATIONS: Partial<Record<SuperWeaponKind, number>> = {
  helicopter: 9,
  tank: 10,
  laser: 9,
  airstrike: 6,
  drone: 13,
  tesla: 10,
};

const round10 = (v: number): number => Math.round(v / 10) * 10;
const round50 = (v: number): number => Math.round(v / 50) * 50;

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
  private bossSpec: KnightSpec | null = null;

  constructor(private readonly meta: StageMeta) {}

  private cascadeCount = 0;
  private mulCount = 0;

  private get tier(): number {
    return this.meta.id - 1;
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
  plus(z: number, lane: Lane, value: number): this {
    this.gates.push({ z, lane, op: 'add', value: this.gainOf(value), width: laneGateWidth(this.meta.laneCount) });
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

  /**
   * Deterministically threads the expansion toys through a handcrafted stage: kegs in front of hordes &
   * shieldbearers, turrets along alternating curbs, `?` gates in quiet gaps, sawblades and necromancers in
   * clear lanes, plus one Tesla Cannon cache. Every placement is checked against what is already there.
   */
  private sprinkleCrazy(limit: number): void {
    const laneCount = this.meta.laneCount;
    const lanes: Lane[] = laneCount === 3 ? ['left', 'center', 'right'] : ['left', 'right'];
    const tier = this.tier;

    const knightHps = this.knights.map((k) => k.hp).sort((a, b) => a - b);
    const refHp = knightHps.length > 0 ? knightHps[Math.floor(knightHps.length / 2)] : 1000;
    const cacheHps = this.barrels.map((b) => b.hp).sort((a, b) => a - b);
    const refCacheHp = cacheHps.length > 0 ? cacheHps[Math.floor(cacheHps.length / 2)] : refHp * 1.4;
    const kegHp = Math.min(900, Math.max(120, round10(refHp * 0.14)));
    const blast = round50(refHp * 1.15);

    type Spot = { z: number; lane: Lane };
    const sameLane = (a: Lane, b: Lane): boolean => a === b || (laneCount === 2 && (a === 'center' || b === 'center'));
    /** Anything from `list` in `lane` with z inside [z - back, z + front]? */
    const busy = (list: Spot[], z: number, lane: Lane, back: number, front = back): boolean =>
      list.some((e) => e.z >= z - back && e.z <= z + front && sameLane(e.lane, lane));
    const gateNear = (z: number, radius: number): boolean => this.gates.some((g) => Math.abs(g.z - z) < radius);
    const ok = (z: number): boolean => z > 70 && z < limit - 4;
    const nudges = [0, 10, -10, 20, -20, 30, -30, 40, -40];

    // 1. Nuke kegs ~9m in front of every other horde (sometimes paired for a chain reaction)
    const hordes = [...this.hordes].sort((a, b) => a.z - b.z);
    hordes.forEach((h, i) => {
      if (i % 2 !== 0) return;
      const kz = h.z - 9;
      if (!ok(kz) || busy(this.barrels, kz, h.lane, 6) || busy(this.obstacles, kz, h.lane, 6)) return;
      if (busy(this.gates, kz, h.lane, 5) || busy(this.kegs, kz, h.lane, 8)) return;
      this.kegs.push({ z: kz, lane: h.lane, hp: kegHp, blast });
      if (i % 4 === 2) {
        const partner = lanes.find(
          (l) =>
            l !== h.lane &&
            !busy(this.barrels, kz - 4, l, 7) &&
            !busy(this.obstacles, kz - 4, l, 7) &&
            !busy(this.gates, kz - 4, l, 5) &&
            !busy(this.knights, kz - 4, l, 4)
        );
        if (partner) this.kegs.push({ z: kz - 4, lane: partner, hp: kegHp, blast });
      }
    });
    // ...and in front of every other Shieldbearer (explosions ignore the tower shield)
    this.knights
      .filter((k) => k.archetype === 'shieldbearer')
      .forEach((k, i) => {
        if (i % 2 !== 0) return;
        const kz = k.z - 8;
        if (!ok(kz) || busy(this.barrels, kz, k.lane, 6) || busy(this.obstacles, kz, k.lane, 6)) return;
        if (busy(this.gates, kz, k.lane, 5) || busy(this.kegs, kz, k.lane, 10)) return;
        this.kegs.push({ z: kz, lane: k.lane, hp: kegHp, blast });
      });

    // 2. Tesla turrets on alternating curbs
    let turretIndex = 0;
    for (let z = 110; z < limit - 30; z += 190) {
      const side = turretIndex % 2 === 0 ? 'right' : 'left';
      let tz = z;
      while (busy(this.barrels, tz, side, 12) && tz < z + 40) tz += 8;
      if (ok(tz)) this.turrets.push({ z: tz, side, hp: round10(refHp * (0.16 + turretIndex * 0.012)) });
      turretIndex += 1;
    }

    // 3. `?` roulette gates in quiet gaps (every other one sweeps across the bridge on 3-lane stages)
    let mysteryIndex = 0;
    for (let target = 230; target < limit - 20; target += 300) {
      const lane = lanes[(mysteryIndex + this.meta.id) % lanes.length];
      const z = nudges
        .map((n) => target + n)
        .find(
          (c) =>
            ok(c) &&
            !gateNear(c, 15) &&
            !busy(this.obstacles, c, lane, 8) &&
            !busy(this.barrels, c, lane, 8) &&
            !busy(this.kegs, c, lane, 8)
        );
      if (z !== undefined) {
        if (laneCount === 3 && mysteryIndex % 2 === 1) {
          this.gates.push({ z, lane: 'center', op: 'mystery', value: 0, moving: true, moveSpeed: 1.3 });
        } else {
          this.gates.push({ z, lane, op: 'mystery', value: 0, width: laneGateWidth(laneCount) });
        }
      }
      mysteryIndex += 1;
    }

    // 4. Sawblade Siege Rollers in lanes where they will not mow through a weapon cache or another enemy
    const sawCount = Math.min(5, 1 + Math.floor(this.meta.id / 2));
    for (let i = 0; i < sawCount; i++) {
      const frac = sawCount === 1 ? 0.5 : 0.26 + (0.64 * i) / (sawCount - 1);
      const target = limit * frac;
      let placed = false;
      for (const n of nudges) {
        const z = Math.round(target + n);
        if (!ok(z) || placed) continue;
        for (let l = 0; l < lanes.length && !placed; l++) {
          const lane = lanes[(i + this.meta.id + l) % lanes.length];
          if (busy(this.barrels, z, lane, 82, 6) || busy(this.hordes, z, lane, 44, 8)) continue;
          if (busy(this.knights, z, lane, 34, 8) || busy(this.kegs, z, lane, 70, 4)) continue;
          const hp = round50(refHp * 1.1);
          this.knights.push({
            z,
            lane,
            hp,
            archetype: 'sawblade',
            speed: 8.5 + tier * 0.15,
            scale: 1.0 + tier * 0.012,
            slamPercent: Math.min(0.34, this.meta.slam + 0.06),
            coinReward: Math.round(30 + hp * 0.06),
          });
          placed = true;
        }
      }
    }

    // 5. Necromancers from Stage 3
    const necroFracs = this.meta.id < 3 ? [] : this.meta.id < 6 ? [0.46] : this.meta.id < 9 ? [0.38, 0.72] : [0.3, 0.55, 0.8];
    necroFracs.forEach((frac, i) => {
      const target = limit * frac;
      let placed = false;
      for (const n of nudges) {
        const z = Math.round(target + n + 6);
        if (!ok(z) || placed) continue;
        for (let l = 0; l < lanes.length && !placed; l++) {
          const lane = lanes[(i + l) % lanes.length];
          if (busy(this.knights, z, lane, 12) || busy(this.barrels, z, lane, 12)) continue;
          if (busy(this.obstacles, z, lane, 10) || busy(this.hordes, z, lane, 12)) continue;
          const hp = round10(refHp * 0.5);
          this.knights.push({
            z,
            lane,
            hp,
            archetype: 'necromancer',
            speed: 2.0,
            scale: 0.94 + tier * 0.012,
            slamPercent: 0.2,
            coinReward: Math.round(30 + hp * 0.08),
          });
          placed = true;
        }
      }
    });

    // 6. One Tesla Cannon cache per stage, well away from the other caches
    const teslaTarget = limit * 0.58;
    let teslaPlaced = false;
    for (const n of nudges) {
      const z = Math.round(teslaTarget + n);
      if (!ok(z) || teslaPlaced) continue;
      for (const lane of lanes) {
        if (this.barrels.some((b) => Math.abs(b.z - z) < 46)) continue;
        if (busy(this.knights, z, lane, 10) || busy(this.hordes, z, lane, 12)) continue;
        if (busy(this.obstacles, z, lane, 10) || busy(this.gates, z, lane, 8) || busy(this.kegs, z, lane, 10)) continue;
        this.barrels.push({
          z,
          lane,
          hp: refCacheHp,
          reward: 'tesla',
          rewardDuration: DEFAULT_DURATIONS.tesla ?? 10,
          coinReward: Math.round(25 + refCacheHp * 0.04),
        });
        teslaPlaced = true;
        break;
      }
    }
  }

  /** Anchored stage boss, always 20m before the end of the bridge. */
  boss(hp: number, bossTitle: string, scale: number): this {
    this.bossSpec = {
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
    // Stage 1 is fully handcrafted; Stages 2-10 get the expansion toys threaded in automatically
    if (this.meta.id > 1) this.sprinkleCrazy(limit);
    const keep = <T extends { z: number }>(list: T[]): T[] =>
      list.filter((e) => e.z < limit).sort((a, b) => a.z - b.z);

    const knights = [...keep(this.knights), boss];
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
// STAGES 1-5: 2-lane bridges
// ---------------------------------------------------------------------------

// STAGE 1: Canyon Bridge (2 lanes, 1,120m)
const stage1 = new StageBuilder({
  id: 1,
  name: 'Canyon Bridge',
  biome: 'canyon',
  laneCount: 2,
  subtitle: '5-Act Siege • 534 Knight • 981 Chopper Cache',
  length: 1120,
  scrollSpeed: 9.8,
  clearBonusCoins: 200,
  killCoins: 260,
  slam: 0.22,
})
  // ACT I — the iconic opening: +1 blue cascade right, 534 Giant Red Knight left, 981 Chopper wall left
  .cascade(12, 'right', 12)
  .iconicKnight(34, 'left', 534, 1.7)
  .plus(54, 'left', 8)
  .charge(54, 'right', -6, 6, 22)
  // CRAZY: a nuke keg right in front of the first horde, then a capturable Tesla turret on the right curb
  .keg(95, 'right', 140, 1400)
  .cache(124, 'left', 981, 'helicopter', 9, true)
  .horde(104, 'right', 22, 18)
  .turret(118, 'right', 140)
  .knight(130, 'right', 760)
  .mortar(150, 'right')
  .charge(168, 'left', -10, 6, 24)
  .plus(168, 'right', 5)
  .knight(202, 'left', 900)
  // CRAZY: the first `?` roulette gate spans the whole deck and always lands on TITAN SQUAD
  .mystery(216, 'center', 'titan')
  // ACT II — second cascade vs Minigun cache, first lane blocker
  .cascade(230, 'right', 6)
  .mortar(242, 'left')
  .cache(250, 'left', 1240, 'minigun')
  .keg(267, 'left', 180, 1500)
  .horde(276, 'left', 26, 24)
  .rate(302, 'left')
  .dmg(302, 'right')
  .turret(322, 'left', 220)
  .knight(340, 'left', 1080)
  .keg(348, 'right', 200, 1600)
  .knight(356, 'right', 1080)
  .block(388, 'left')
  .mortar(396, 'right')
  .horde(410, 'right', 30, 27)
  // ACT III — earned multiplier behind a guardian
  .charge(436, 'left', -12, 8, 26)
  .plus(436, 'right', 5)
  .cache(464, 'right', 1560, 'spread')
  .knight(492, 'left', 1320)
  .mul(512, 'left', 1.5)
  .plus(512, 'right', 6)
  // CRAZY: Tesla Cannon cache — chain lightning across both lanes
  .cache(540, 'right', 1500, 'tesla', 10)
  .mortar(546, 'left')
  .horde(566, 'left', 34, 29)
  .block(596, 'right')
  .cascade(612, 'left', 6)
  .knight(626, 'right', 1250)
  .mystery(644, 'left')
  // ACT IV — Twin Drones, twin giants, first moving gate
  .cache(664, 'right', 1720, 'drone', 13)
  .turret(684, 'left', 260)
  .knight(692, 'left', 1400)
  // CRAZY: the first Sawblade Siege Roller rips down the right lane
  .saw(700, 'right', 950)
  .dmg(718, 'left')
  .charge(718, 'right', -12, 6, 28)
  .mortar(738, 'right')
  // CRAZY: paired kegs — pop one and the other chains
  .keg(745, 'right', 220, 1700)
  .keg(750, 'left', 220, 1700)
  .horde(754, 'right', 36, 31)
  .knight(788, 'left', 1460)
  .knight(802, 'right', 1460)
  .block(828, 'left')
  .mortar(838, 'right')
  .slide(856, 'center', 'add', 4)
  // ACT V — Carpet Bomber and the final push to the Warlord
  .cascade(878, 'right', 6)
  .turret(884, 'right', 280)
  .knight(892, 'left', 1560)
  .mystery(908, 'right')
  .cache(930, 'left', 1980, 'airstrike', 6)
  .keg(943, 'right', 250, 2000)
  .horde(952, 'right', 40, 33)
  .knight(966, 'right', 1680)
  .plus(984, 'left', 8)
  .dmg(984, 'right')
  .mortar(1004, 'left')
  .turret(1008, 'left', 300)
  .block(1016, 'right')
  .knight(1034, 'left', 1600)
  .rate(1058, 'left')
  .plus(1058, 'right', 6)
  .boss(5600, 'Crimson Warlord', 1.55)
  .build();

// STAGE 2: Magma Causeway (2 lanes, 1,240m)
const stage2 = new StageBuilder({
  id: 2,
  name: 'Magma Causeway',
  biome: 'magma',
  laneCount: 2,
  subtitle: 'Berserker Chargers • Lava Mortars • Magma Colossus',
  length: 1240,
  scrollSpeed: 10.1,
  clearBonusCoins: 220,
  killCoins: 290,
  slam: 0.23,  gain: 0.9,
  hp: 1.0,
})
  .cascade(12, 'left', 11)
  .knight(36, 'right', 940)
  .charge(70, 'left', -10, 8, 30)
  .plus(70, 'right', 8)
  .cache(104, 'right', 1500, 'tank', 10)
  .mortar(112, 'left')
  .horde(118, 'left', 28, 28)
  // First Berserker Charger: dodge the red lane arrow or gun it down
  .charger(150, 'left', 620)
  .dmg(180, 'left')
  .charge(180, 'right', -12, 9, 32)
  .mortar(202, 'left')
  .mortar(214, 'right')
  .knight(228, 'right', 1380)
  .cascade(254, 'right', 10)
  .cache(264, 'left', 1820, 'airstrike', 6)
  .horde(294, 'right', 34, 34)
  .charger(326, 'right', 700)
  .block(320, 'left')
  .rate(354, 'left')
  .plus(354, 'right', 10)
  .knight(398, 'left', 1620)
  .knight(412, 'right', 1620)
  // Lava mortar volley
  .mortar(436, 'left')
  .mortar(446, 'right')
  .mortar(456, 'left')
  .charge(476, 'left', -14, 10, 34)
  .dmg(476, 'right')
  .horde(500, 'left', 38, 38)
  .cache(522, 'right', 2250, 'minigun')
  // Staggered double rush
  .charger(552, 'left', 760)
  .charger(568, 'right', 760)
  .block(598, 'right')
  .cascade(614, 'left', 10)
  .knight(630, 'right', 1850)
  .slide(664, 'center', 'add', 9)
  .mortar(686, 'right')
  .knight(704, 'left', 1950)
  .cache(734, 'left', 2500, 'sniper')
  .horde(754, 'right', 42, 40)
  // The x1.5 gate is guarded by a charger rushing its lane
  .plus(784, 'left', 12)
  .mul(784, 'right', 1.5)
  .charger(808, 'right', 820)
  // Magma pillar S-curve
  .block(838, 'left')
  .mortar(848, 'right')
  .block(864, 'right')
  .knight(892, 'left', 2100)
  .rate(916, 'left')
  .charge(916, 'right', -14, 10, 36)
  .mortar(938, 'left')
  .mortar(948, 'right')
  .horde(964, 'left', 46, 42)
  .cache(992, 'right', 2850, 'helicopter', 10)
  .charger(1018, 'left', 880)
  .knight(1042, 'right', 2250)
  .cascade(1066, 'left', 10)
  .charger(1098, 'right', 900)
  .mortar(1110, 'left')
  .knight(1130, 'left', 2350)
  .plus(1158, 'left', 14)
  .dmg(1158, 'right', 30)
  .boss(8400, 'Magma Colossus', 1.6)
  .build();

// STAGE 3: Frostbite Viaduct (2 lanes, 1,340m)
const stage3 = new StageBuilder({
  id: 3,
  name: 'Frostbite Viaduct',
  biome: 'frost',
  laneCount: 2,
  subtitle: 'Flame Bombardiers • Moving Gates • Ice Pillars',
  length: 1340,
  scrollSpeed: 10.4,
  clearBonusCoins: 290,
  killCoins: 375,
  slam: 0.24,  gain: 0.75,
  hp: 1.25,
})
  .cascade(12, 'right', 12)
  .knight(38, 'left', 1250)
  .rate(78, 'left')
  .charge(78, 'right', -12, 8, 38)
  .cache(110, 'left', 1950, 'helicopter', 9)
  .horde(118, 'right', 32, 36)
  .block(146, 'right')
  // First Flame Bombardier: kill it or keep dodging its mortars
  .bombardier(178, 'left', 820)
  .slide(208, 'center', 'add', 9)
  .knight(234, 'right', 1750)
  // Ice pillar weave
  .block(258, 'left')
  .block(282, 'right')
  .cascade(298, 'left', 10)
  .cache(308, 'right', 2400, 'laser', 9)
  .horde(338, 'left', 38, 42)
  .mortar(354, 'right')
  .plus(374, 'left', 11)
  .dmg(374, 'right', 30)
  .knight(404, 'left', 2050)
  .bombardier(434, 'right', 920)
  .block(464, 'left')
  // Sliding pair: track the blue gate, dodge the red one
  .slide(488, 'left', 'add', 8)
  .slide(488, 'right', 'add', -8)
  .horde(514, 'right', 42, 46)
  .knight(542, 'left', 2300)
  .knight(556, 'right', 2300)
  .cache(590, 'right', 2900, 'spread')
  .mortar(604, 'left')
  .charge(624, 'left', -14, 10, 42)
  .rate(624, 'right')
  .block(652, 'right')
  .bombardier(674, 'left', 1000)
  .charger(704, 'right', 980)
  .block(728, 'left')
  .cascade(746, 'right', 12)
  .knight(762, 'left', 2550)
  .cache(800, 'left', 3300, 'drone', 13)
  .horde(824, 'right', 46, 50)
  .mul(854, 'left', 1.5)
  .plus(854, 'right', 12)
  // Bombardier crossfire
  .bombardier(886, 'right', 1080)
  .bombardier(902, 'left', 1080)
  .block(932, 'right')
  .mortar(942, 'left')
  .block(958, 'left')
  .slide(984, 'center', 'damage', 25)
  .knight(1012, 'right', 2800)
  .horde(1038, 'left', 50, 52)
  .cache(1066, 'right', 3700, 'tank', 10)
  .charger(1094, 'left', 1100)
  .dmg(1118, 'left', 30)
  .charge(1118, 'right', -15, 10, 46)
  .block(1144, 'left')
  .knight(1168, 'right', 2950)
  .bombardier(1194, 'left', 1160)
  .mortar(1216, 'right')
  .cascade(1230, 'right', 10)
  .knight(1254, 'left', 3000)
  .plus(1280, 'left', 14)
  .rate(1280, 'right', 30)
  .boss(13000, 'Frost Dreadnought', 1.65)
  .build();

// STAGE 4: Toxic Citadel (2 lanes, 1,440m)
const stage4 = new StageBuilder({
  id: 4,
  name: 'Toxic Citadel',
  biome: 'toxic',
  laneCount: 2,
  subtitle: 'Shieldbearers • Laser & Railgun Caches • Blight Overlord',
  length: 1440,
  scrollSpeed: 10.7,
  clearBonusCoins: 400,
  killCoins: 520,
  slam: 0.25,  gain: 0.9,
  hp: 1.3,
})
  .cascade(12, 'right', 12)
  // First Shieldbearer: bullets are halved, lasers / railguns / explosions punch through
  .shield(40, 'left', 1500)
  .charge(84, 'left', -14, 10, 50)
  .dmg(84, 'right')
  .cache(116, 'left', 2600, 'laser', 9)
  .horde(124, 'right', 38, 48)
  .shield(158, 'right', 1900)
  .mortar(176, 'left')
  .rate(206, 'left', 30)
  .plus(206, 'right', 12)
  .knight(240, 'left', 2500)
  .block(268, 'right')
  .bombardier(290, 'left', 1150)
  .cascade(310, 'right', 12)
  .cache(322, 'left', 3300, 'sniper')
  .horde(352, 'right', 44, 54)
  // Shield wall across both lanes
  .shield(384, 'left', 2300)
  .shield(398, 'right', 2300)
  .mortar(422, 'left')
  .mortar(432, 'right')
  .charge(450, 'left', -16, 10, 54)
  .dmg(450, 'right', 30)
  .charger(492, 'right', 1250)
  .block(506, 'left')
  .block(530, 'right')
  .slide(554, 'center', 'add', 10)
  .cache(582, 'left', 3900, 'minigun')
  .horde(602, 'right', 50, 58)
  .knight(632, 'left', 3100)
  .bombardier(658, 'right', 1300)
  .plus(686, 'left', 14)
  .mul(686, 'right', 1.5)
  .shield(718, 'right', 2900)
  .mortar(738, 'left')
  .block(754, 'left')
  .cascade(772, 'right', 12)
  .charger(792, 'left', 1400)
  .cache(828, 'right', 4400, 'airstrike', 6)
  .horde(850, 'left', 54, 62)
  .shield(882, 'left', 3200)
  .knight(896, 'right', 3300)
  .slide(926, 'left', 'firerate', 25)
  .slide(926, 'right', 'add', -10)
  .bombardier(954, 'left', 1450)
  .block(980, 'right')
  .mortar(990, 'left')
  .block(1006, 'left')
  .cache(1034, 'right', 4900, 'helicopter', 10)
  .horde(1056, 'left', 58, 66)
  .charger(1082, 'right', 1500)
  .charger(1096, 'left', 1500)
  .rate(1126, 'left', 30)
  .charge(1126, 'right', -16, 10, 58)
  .shield(1158, 'left', 3600)
  .mortar(1178, 'right')
  .knight(1200, 'right', 3700)
  .cache(1230, 'left', 5400, 'laser', 9)
  .block(1258, 'right')
  .bombardier(1278, 'left', 1600)
  .cascade(1298, 'right', 12)
  .shield(1324, 'left', 3900)
  .mortar(1342, 'right')
  .plus(1370, 'left', 16)
  .dmg(1370, 'right', 30)
  .boss(18500, 'Blight Overlord', 1.7)
  .build();

// STAGE 5: Crimson Keep (2 lanes, 1,560m)
const stage5 = new StageBuilder({
  id: 5,
  name: 'Crimson Keep',
  biome: 'crimson',
  laneCount: 2,
  subtitle: 'Royal Siege Causeway • Elite Gauntlet • Crimson Warden',
  length: 1560,
  scrollSpeed: 11.0,
  clearBonusCoins: 590,
  killCoins: 770,
  slam: 0.26,  gain: 1.0,
  hp: 1.15,
})
  .cascade(12, 'right', 12)
  .knight(40, 'left', 2300)
  .rate(88, 'left', 30)
  .charge(88, 'right', -16, 10, 64)
  .cache(120, 'right', 3400, 'sniper')
  .horde(128, 'left', 44, 60)
  .shield(160, 'right', 2700)
  .charger(186, 'left', 1500)
  .dmg(216, 'left', 35)
  .plus(216, 'right', 14)
  .mortar(238, 'left')
  .mortar(248, 'right')
  .knight(270, 'left', 3200)
  .knight(284, 'right', 3200)
  .block(312, 'left')
  .bombardier(332, 'right', 1500)
  .cascade(352, 'left', 12)
  .cache(364, 'right', 4200, 'drone', 13)
  .horde(394, 'right', 54, 68)
  .shield(426, 'left', 3400)
  .block(454, 'right')
  .block(478, 'left')
  .charge(502, 'left', -18, 10, 68)
  .rate(502, 'right', 30)
  .charger(542, 'right', 1700)
  .charger(558, 'left', 1700)
  .knight(576, 'right', 3900)
  .cache(606, 'left', 5000, 'tank', 10)
  .horde(628, 'right', 60, 74)
  .mul(658, 'left', 1.5)
  .plus(658, 'right', 16)
  .bombardier(690, 'left', 1700)
  .bombardier(706, 'right', 1700)
  .mortar(730, 'left')
  .shield(750, 'right', 4000)
  .slide(780, 'center', 'add', 10)
  .block(806, 'right')
  .mortar(816, 'left')
  .block(832, 'left')
  .cache(860, 'right', 5700, 'laser', 9)
  .horde(882, 'left', 64, 80)
  .knight(914, 'left', 4500)
  .shield(928, 'right', 4300)
  .dmg(958, 'left', 35)
  .charge(958, 'right', -18, 10, 72)
  .charger(1002, 'left', 1900)
  .cascade(1010, 'right', 12)
  .bombardier(1028, 'left', 1850)
  .cache(1062, 'left', 6300, 'airstrike', 6)
  .horde(1084, 'right', 66, 84)
  .block(1110, 'left')
  .knight(1132, 'right', 4900)
  .slide(1162, 'left', 'add', 12)
  .slide(1162, 'right', 'add', -12)
  .shield(1192, 'left', 4700)
  .shield(1206, 'right', 4700)
  .mortar(1230, 'left')
  .mortar(1240, 'right')
  .mortar(1250, 'left')
  .cache(1276, 'right', 6900, 'minigun')
  .charger(1302, 'left', 2100)
  .charger(1316, 'right', 2100)
  .horde(1342, 'left', 70, 88)
  .plus(1372, 'left', 18)
  .mul(1372, 'right', 1.5)
  .knight(1404, 'right', 5300)
  .block(1430, 'left')
  .bombardier(1448, 'right', 2000)
  .cache(1472, 'left', 7400, 'helicopter', 10)
  .rate(1500, 'left', 30)
  .dmg(1500, 'right', 35)
  .boss(25500, 'Crimson Warden', 1.75)
  .build();

// ---------------------------------------------------------------------------
// STAGES 6-10: 3-lane bridges (left / center / right)
// ---------------------------------------------------------------------------

// STAGE 6: Grand Canyon Span (3 lanes, 1,380m)
const stage6 = new StageBuilder({
  id: 6,
  name: 'Grand Canyon Span',
  biome: 'canyon',
  laneCount: 3,
  subtitle: '3-Lane Bridge • 3-Way Gates • Charger Pincers',
  length: 1380,
  scrollSpeed: 10.6,
  clearBonusCoins: 840,
  killCoins: 1100,
  slam: 0.26,  gain: 0.6,
  hp: 1.4,
})
  .cascade(12, 'center', 12)
  .knight(36, 'left', 2500)
  .knight(40, 'right', 2500)
  // First 3-way gate choice
  .plus(82, 'left', 12)
  .charge(82, 'center', -14, 10, 70)
  .rate(82, 'right', 30)
  .cache(116, 'left', 3800, 'drone', 13)
  .horde(122, 'right', 44, 62)
  .knight(150, 'center', 2900)
  .mortar(170, 'left')
  .mortar(180, 'right')
  // Split-lane charger pincer: the centre lane is the only safe ground
  .charger(206, 'left', 1600)
  .charger(206, 'right', 1600)
  .dmg(238, 'left', 30)
  .plus(238, 'center', 10)
  .charge(238, 'right', -14, 10, 72)
  .block(266, 'center')
  .knight(286, 'left', 3200)
  .horde(306, 'right', 50, 68)
  .cascade(328, 'right', 10)
  .cache(338, 'center', 4400, 'spread')
  .shield(368, 'left', 3000)
  .mortar(390, 'center')
  // Funnel into the centre, then a charger rushes it
  .block(412, 'left')
  .block(412, 'right')
  .charger(452, 'center', 1750)
  .knight(458, 'center', 3500)
  .plus(472, 'left', 14)
  .mul(472, 'center', 1.5)
  .rate(472, 'right', 25)
  .horde(500, 'left', 52, 72)
  .horde(506, 'right', 52, 72)
  .bombardier(534, 'center', 1700)
  .block(562, 'left')
  .slide(586, 'center', 'add', 10)
  .cache(614, 'right', 5000, 'laser', 9)
  .knight(642, 'left', 3800)
  .knight(648, 'center', 3800)
  .mortar(670, 'right')
  .cascade(688, 'left', 12)
  .charger(702, 'center', 1900)
  .charger(716, 'right', 1900)
  .shield(744, 'center', 3600)
  .charge(774, 'left', -16, 10, 78)
  .dmg(774, 'center', 30)
  .plus(774, 'right', 12)
  .block(802, 'right')
  .mortar(812, 'center')
  .horde(828, 'left', 56, 76)
  .cache(854, 'center', 5600, 'helicopter', 10)
  .bombardier(882, 'left', 1900)
  .bombardier(888, 'right', 1900)
  .block(914, 'center')
  .slide(938, 'left', 'add', 12)
  .slide(938, 'right', 'add', -12)
  .knight(966, 'left', 4300)
  .shield(972, 'right', 4000)
  .mortar(994, 'center')
  .mortar(1004, 'left')
  .cascade(1018, 'center', 12)
  .charger(1036, 'left', 2100)
  .charger(1036, 'right', 2100)
  .cache(1072, 'left', 6200, 'tank', 10)
  .horde(1094, 'right', 60, 80)
  .knight(1120, 'center', 4700)
  .plus(1148, 'left', 15)
  .charge(1148, 'center', -16, 10, 84)
  .mul(1148, 'right', 1.5)
  .block(1176, 'left')
  .block(1176, 'center')
  .charger(1218, 'right', 2200)
  .shield(1230, 'left', 4500)
  .cache(1254, 'right', 6800, 'sniper')
  .horde(1274, 'center', 62, 84)
  .mortar(1292, 'left')
  .rate(1318, 'left', 30)
  .plus(1318, 'center', 14)
  .dmg(1318, 'right', 30)
  .boss(26000, 'Canyon Juggernaut', 1.75)
  .build();

// STAGE 7: Caldera Crossing (3 lanes, 1,480m)
const stage7 = new StageBuilder({
  id: 7,
  name: 'Caldera Crossing',
  biome: 'magma',
  laneCount: 3,
  subtitle: 'Magma Pillar Weaves • Carpet Bombers • Inferno Titan',
  length: 1480,
  scrollSpeed: 10.9,
  clearBonusCoins: 1220,
  killCoins: 1600,
  slam: 0.27,  gain: 0.8,
  hp: 1.4,
})
  .cascade(12, 'left', 12)
  .knight(38, 'center', 3000)
  .knight(44, 'right', 3000)
  .charge(86, 'left', -16, 10, 84)
  .dmg(86, 'center', 30)
  .plus(86, 'right', 12)
  // Diagonal magma pillar weave
  .block(112, 'left')
  .block(136, 'center')
  .block(160, 'right')
  .cache(188, 'center', 4600, 'airstrike', 6)
  .horde(196, 'left', 50, 76)
  .charger(226, 'right', 1900)
  // Rolling lava mortars
  .mortar(232, 'left')
  .mortar(242, 'center')
  .mortar(252, 'right')
  .rate(278, 'left', 30)
  .plus(278, 'center', 12)
  .charge(278, 'right', -16, 10, 86)
  .knight(310, 'left', 3500)
  .shield(316, 'right', 3300)
  .block(342, 'center')
  .bombardier(362, 'left', 2000)
  .cascade(384, 'right', 12)
  .cache(396, 'left', 5300, 'minigun')
  .horde(424, 'center', 56, 82)
  .block(450, 'left')
  .block(450, 'right')
  .charger(492, 'center', 2100)
  .knight(506, 'center', 4100)
  .plus(520, 'left', 14)
  .mul(520, 'center', 1.5)
  .dmg(520, 'right', 30)
  .mortar(540, 'left')
  .mortar(548, 'right')
  // Long 4-pillar weave
  .block(570, 'left')
  .block(594, 'center')
  .block(618, 'right')
  .block(642, 'center')
  .cache(668, 'right', 6000, 'airstrike', 6)
  .horde(688, 'left', 60, 86)
  .shield(716, 'center', 4200)
  .charger(748, 'left', 2300)
  .charger(748, 'right', 2300)
  .slide(776, 'center', 'add', 11)
  .bombardier(804, 'center', 2200)
  .knight(832, 'left', 4700)
  .knight(838, 'right', 4700)
  .cascade(858, 'center', 12)
  .mortar(866, 'left')
  .mortar(876, 'right')
  .cache(900, 'left', 6700, 'tank', 10)
  .horde(922, 'right', 62, 90)
  .charge(950, 'left', -18, 10, 94)
  .plus(950, 'center', 14)
  .rate(950, 'right', 30)
  .block(978, 'center')
  .block(978, 'right')
  .charger(1020, 'left', 2500)
  .shield(1046, 'left', 4900)
  .knight(1052, 'center', 5200)
  .cache(1080, 'right', 7400, 'sniper')
  .block(1108, 'right')
  .block(1132, 'left')
  .bombardier(1154, 'left', 2400)
  .bombardier(1160, 'right', 2400)
  // Triple sliding row
  .slide(1186, 'left', 'add', 12)
  .slide(1186, 'center', 'add', -10)
  .slide(1186, 'right', 'damage', 25)
  .horde(1212, 'center', 66, 94)
  // Rolling rush: left, then centre, then right
  .charger(1244, 'left', 2600)
  .charger(1258, 'center', 2600)
  .charger(1272, 'right', 2600)
  .cache(1296, 'center', 8000, 'laser', 9)
  .knight(1322, 'left', 5700)
  .knight(1328, 'right', 5700)
  .mortar(1346, 'center')
  .block(1364, 'left')
  .block(1364, 'right')
  .cascade(1380, 'center', 12)
  .plus(1418, 'left', 16)
  .mul(1418, 'center', 1.5)
  .rate(1418, 'right', 30)
  .boss(26000, 'Inferno Titan', 1.8)
  .build();

// STAGE 8: Glacier Highway (3 lanes, 1,580m)
const stage8 = new StageBuilder({
  id: 8,
  name: 'Glacier Highway',
  biome: 'frost',
  laneCount: 3,
  subtitle: 'Oscillating Frost Gates • Bombardier Crossfire',
  length: 1580,
  scrollSpeed: 11.2,
  clearBonusCoins: 1760,
  killCoins: 2300,
  slam: 0.28,  gain: 0.9,
  hp: 1.3,
})
  .cascade(12, 'right', 12)
  .knight(38, 'left', 3500)
  .shield(44, 'center', 3300)
  // Oscillating frost gate row
  .slide(88, 'left', 'add', 12)
  .slide(88, 'center', 'firerate', 25)
  .slide(88, 'right', 'add', -10)
  .cache(122, 'right', 5400, 'laser', 9)
  .horde(130, 'left', 54, 88)
  // Bombardier crossfire from both flanks
  .bombardier(160, 'left', 2300)
  .bombardier(166, 'right', 2300)
  .block(196, 'center')
  .knight(220, 'center', 4000)
  .mortar(240, 'left')
  .mortar(250, 'right')
  .plus(272, 'left', 13)
  .charge(272, 'center', -18, 10, 100)
  .dmg(272, 'right', 30)
  .block(300, 'left')
  .block(324, 'right')
  .charger(360, 'center', 2400)
  .cascade(374, 'left', 12)
  .cache(386, 'center', 6100, 'drone', 13)
  .horde(414, 'right', 60, 94)
  .shield(442, 'left', 4300)
  .shield(448, 'right', 4300)
  .slide(478, 'center', 'add', 12)
  .bombardier(506, 'center', 2500)
  .block(534, 'left')
  .block(534, 'center')
  .charger(576, 'right', 2600)
  .knight(602, 'left', 4900)
  .knight(608, 'center', 4900)
  .cache(636, 'right', 6800, 'sniper')
  .mortar(654, 'left')
  .mortar(662, 'center')
  .mortar(670, 'right')
  // Sliding pair: x1.5 against -14
  .slide(694, 'left', 'mul', 1.5)
  .slide(694, 'right', 'add', -14)
  .horde(722, 'center', 64, 100)
  .block(748, 'right')
  .block(772, 'center')
  .block(796, 'left')
  // Triple bombardier crossfire
  .bombardier(820, 'left', 2700)
  .bombardier(826, 'center', 2700)
  .bombardier(832, 'right', 2700)
  .cache(862, 'left', 7500, 'helicopter', 10)
  .cascade(884, 'center', 12)
  .charger(906, 'left', 2800)
  .charger(906, 'right', 2800)
  .knight(934, 'center', 5500)
  .rate(962, 'left', 30)
  .plus(962, 'center', 15)
  .charge(962, 'right', -18, 10, 108)
  .shield(992, 'left', 5200)
  .knight(998, 'right', 5600)
  .block(1024, 'center')
  .cache(1050, 'right', 8200, 'spread')
  .horde(1070, 'left', 68, 104)
  .slide(1098, 'center', 'damage', 30)
  .mortar(1116, 'left')
  .mortar(1124, 'right')
  .charger(1160, 'left', 3000)
  .charger(1174, 'center', 3000)
  .charger(1188, 'right', 3000)
  .bombardier(1212, 'center', 2900)
  .block(1238, 'left')
  .block(1238, 'right')
  .cache(1264, 'center', 8900, 'airstrike', 6)
  .knight(1292, 'left', 6100)
  .shield(1298, 'right', 5800)
  .horde(1322, 'center', 72, 108)
  .slide(1350, 'left', 'add', 14)
  .slide(1350, 'center', 'add', -12)
  .slide(1350, 'right', 'firerate', 30)
  .block(1378, 'center')
  .mortar(1388, 'left')
  .bombardier(1408, 'left', 3100)
  .bombardier(1414, 'right', 3100)
  .cache(1440, 'left', 9600, 'tank', 10)
  .knight(1466, 'center', 6600)
  .cascade(1484, 'right', 12)
  .plus(1520, 'left', 16)
  .mul(1520, 'center', 1.5)
  .dmg(1520, 'right', 35)
  .boss(30000, 'Glacial Sovereign', 1.82)
  .build();

// STAGE 9: Plague Viaduct (3 lanes, 1,680m)
const stage9 = new StageBuilder({
  id: 9,
  name: 'Plague Viaduct',
  biome: 'toxic',
  laneCount: 3,
  subtitle: 'Shield Phalanxes • Twin Charger Ambushes • Venom Colossus',
  length: 1680,
  scrollSpeed: 11.4,
  clearBonusCoins: 2600,
  killCoins: 3400,
  slam: 0.29,  gain: 0.95,
  hp: 1.3,
})
  .cascade(12, 'center', 12)
  .shield(40, 'left', 4000)
  .shield(46, 'right', 4000)
  .dmg(90, 'left', 30)
  .charge(90, 'center', -18, 10, 120)
  .plus(90, 'right', 14)
  .cache(124, 'center', 6400, 'sniper')
  .horde(132, 'left', 60, 100)
  // Full 3-lane shield phalanx: pierce it or break one shield
  .shield(162, 'left', 4400)
  .shield(166, 'center', 4400)
  .shield(170, 'right', 4400)
  .mortar(194, 'center')
  // Twin charger ambush
  .charger(232, 'left', 2800)
  .charger(232, 'right', 2800)
  .plus(262, 'left', 14)
  .rate(262, 'center', 30)
  .charge(262, 'right', -18, 10, 124)
  .block(290, 'right')
  .block(314, 'left')
  .bombardier(338, 'center', 2900)
  .cascade(360, 'left', 12)
  .cache(372, 'right', 7200, 'laser', 9)
  .horde(400, 'center', 66, 106)
  .knight(430, 'left', 5400)
  .shield(436, 'right', 5000)
  .block(462, 'center')
  .charger(500, 'center', 3000)
  .slide(522, 'center', 'add', 12)
  .mortar(540, 'left')
  .mortar(548, 'right')
  // Two-thirds phalanx with an ambush waiting on the open lane
  .shield(572, 'center', 5300)
  .shield(578, 'right', 5300)
  .charger(622, 'left', 3100)
  .cache(650, 'left', 7900, 'airstrike', 6)
  .horde(670, 'right', 70, 112)
  .knight(686, 'center', 6000)
  .plus(700, 'left', 15)
  .mul(700, 'center', 1.5)
  .dmg(700, 'right', 30)
  .block(728, 'left')
  .block(728, 'right')
  .bombardier(752, 'left', 3100)
  .bombardier(758, 'right', 3100)
  .charger(800, 'center', 3200)
  .cascade(812, 'right', 12)
  .cache(824, 'center', 8600, 'drone', 13)
  .shield(854, 'left', 5800)
  .shield(858, 'center', 5800)
  .shield(862, 'right', 5800)
  .mortar(884, 'left')
  .mortar(892, 'center')
  .mortar(900, 'right')
  .horde(918, 'left', 72, 116)
  .horde(924, 'right', 72, 116)
  .charge(952, 'left', -20, 10, 132)
  .plus(952, 'center', 15)
  .rate(952, 'right', 30)
  .block(980, 'center')
  .block(1004, 'right')
  .block(1028, 'left')
  .charger(1070, 'left', 3400)
  .charger(1070, 'right', 3400)
  .cache(1090, 'right', 9300, 'tank', 10)
  .knight(1118, 'center', 6700)
  .bombardier(1144, 'left', 3300)
  .slide(1170, 'left', 'add', 14)
  .slide(1170, 'right', 'add', -14)
  .shield(1198, 'left', 6300)
  .knight(1204, 'right', 7000)
  .horde(1228, 'center', 76, 120)
  .cache(1256, 'left', 10000, 'minigun')
  .block(1282, 'left')
  .block(1282, 'center')
  .charger(1324, 'right', 3600)
  .mortar(1340, 'center')
  .shield(1362, 'left', 6600)
  .shield(1366, 'center', 6600)
  .shield(1370, 'right', 6600)
  .cache(1400, 'center', 10600, 'helicopter', 10)
  .cascade(1422, 'left', 12)
  .charger(1448, 'center', 3700)
  .charger(1462, 'right', 3700)
  .bombardier(1486, 'center', 3500)
  .knight(1512, 'left', 7600)
  .knight(1518, 'right', 7600)
  .horde(1540, 'center', 80, 124)
  .block(1562, 'right')
  .mortar(1572, 'left')
  .cache(1590, 'left', 11200, 'laser', 9)
  .plus(1620, 'left', 18)
  .mul(1620, 'center', 1.5)
  .dmg(1620, 'right', 35)
  .boss(37000, 'Venom Colossus', 1.85)
  .build();

// STAGE 10: Emperor's Causeway (3 lanes, 1,820m) — every enemy, hazard, obstacle and weapon
const stage10 = new StageBuilder({
  id: 10,
  name: "Emperor's Causeway",
  biome: 'crimson',
  laneCount: 3,
  subtitle: 'Ultimate 3-Lane Siege • All 8 Weapons • Dread Emperor',
  length: 1820,
  scrollSpeed: 11.6,
  clearBonusCoins: 3800,
  killCoins: 5000,
  slam: 0.3,  gain: 1.0,
  hp: 1.2,
})
  .cascade(12, 'center', 12)
  .knight(38, 'left', 4600)
  .knight(44, 'right', 4600)
  .rate(90, 'left', 30)
  .charge(90, 'center', -20, 10, 140)
  .dmg(90, 'right', 30)
  .cache(124, 'left', 7400, 'helicopter', 10)
  .horde(132, 'right', 64, 112)
  .shield(162, 'center', 5000)
  .charger(200, 'left', 3200)
  .charger(200, 'right', 3200)
  .mortar(212, 'center')
  .block(236, 'left')
  .block(260, 'center')
  .block(284, 'right')
  .knight(298, 'center', 5600)
  .plus(312, 'left', 15)
  .mul(312, 'center', 1.5)
  .charge(312, 'right', -20, 10, 144)
  .bombardier(342, 'left', 3400)
  .bombardier(348, 'right', 3400)
  .cascade(370, 'right', 12)
  .cache(382, 'center', 8400, 'minigun')
  .horde(410, 'left', 70, 118)
  .shield(440, 'left', 5700)
  .shield(444, 'center', 5700)
  .shield(448, 'right', 5700)
  .mortar(470, 'left')
  .mortar(478, 'right')
  .slide(500, 'center', 'add', 12)
  .block(528, 'left')
  .block(528, 'right')
  .charger(570, 'center', 3500)
  .cache(596, 'right', 9300, 'laser', 9)
  .knight(624, 'left', 6500)
  .knight(630, 'center', 6500)
  .horde(652, 'right', 74, 124)
  .dmg(682, 'left', 35)
  .plus(682, 'center', 15)
  .rate(682, 'right', 30)
  .block(710, 'center')
  .block(734, 'left')
  .block(758, 'right')
  .block(782, 'center')
  .bombardier(806, 'left', 3700)
  .bombardier(812, 'center', 3700)
  .bombardier(818, 'right', 3700)
  .cache(848, 'left', 10200, 'airstrike', 6)
  .charger(884, 'center', 3800)
  .charger(898, 'right', 3800)
  .cascade(886, 'left', 12)
  .shield(928, 'center', 6400)
  .knight(934, 'right', 7200)
  .slide(962, 'left', 'mul', 1.5)
  .slide(962, 'right', 'add', -15)
  .mortar(982, 'left')
  .mortar(990, 'center')
  .mortar(998, 'right')
  .horde(1016, 'left', 78, 128)
  .horde(1022, 'right', 78, 128)
  .cache(1048, 'center', 11000, 'drone', 13)
  .block(1076, 'left')
  .block(1076, 'center')
  .charger(1118, 'right', 4000)
  .knight(1144, 'left', 7900)
  .shield(1150, 'center', 7000)
  .charge(1180, 'left', -20, 10, 156)
  .dmg(1180, 'center', 35)
  .plus(1180, 'right', 16)
  .bombardier(1210, 'center', 4000)
  .block(1236, 'right')
  .mortar(1246, 'left')
  .block(1260, 'left')
  .cache(1288, 'right', 11800, 'tank', 10)
  .shield(1318, 'left', 7400)
  .shield(1322, 'center', 7400)
  .shield(1326, 'right', 7400)
  .charger(1372, 'left', 4200)
  .charger(1372, 'right', 4200)
  .cascade(1384, 'center', 12)
  .horde(1422, 'center', 82, 134)
  .cache(1446, 'left', 12600, 'sniper')
  .knight(1474, 'center', 8600)
  .knight(1480, 'right', 8600)
  .slide(1508, 'left', 'add', 15)
  .slide(1508, 'center', 'add', -14)
  .slide(1508, 'right', 'firerate', 30)
  .block(1536, 'center')
  .block(1536, 'right')
  .charger(1578, 'left', 4400)
  .bombardier(1596, 'left', 4200)
  .bombardier(1602, 'right', 4200)
  .mortar(1620, 'center')
  .cache(1642, 'center', 13400, 'spread')
  // The Emperor's final wall
  .shield(1670, 'left', 8000)
  .knight(1676, 'center', 9200)
  .shield(1682, 'right', 8000)
  .horde(1702, 'left', 86, 140)
  .horde(1708, 'right', 86, 140)
  .block(1726, 'center')
  .plus(1760, 'left', 18)
  .mul(1760, 'center', 1.5)
  .dmg(1760, 'right', 35)
  .boss(38000, 'Dread Emperor', 1.95)
  .build();

export const STAGES: StageDefinition[] = [
  stage1,
  stage2,
  stage3,
  stage4,
  stage5,
  stage6,
  stage7,
  stage8,
  stage9,
  stage10,
];

// ---------------------------------------------------------------------------
// Endless Mode
// ---------------------------------------------------------------------------

const ENDLESS_BIOMES: BiomeId[] = ['canyon', 'magma', 'frost', 'toxic', 'crimson'];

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
    subtitle: 'Infinite Waves • 5 Biomes • 3 Lanes from Wave 7',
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

// Deterministic hash for seeded variety per wave without repetitive identical patterns
function waveRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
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

// Streams one encounter chunk at a time, forever!
export function createEndlessChunk(wave: number, startZ: number): EndlessChunk {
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
  const threat = Math.pow(1.115, wave - 1);
  const r1 = waveRand(wave * 3 + 1);
  const r2 = waveRand(wave * 7 + 5);
  const gateWidth = laneGateWidth(laneCount);
  const slam = Math.min(0.3, 0.22 + wave * 0.005);

  let cascadeLane: Lane;
  let dangerLane: Lane;
  let thirdLane: Lane | null = null;
  if (laneCount === 2) {
    cascadeLane = wave % 2 === 1 ? 'right' : 'left';
    dangerLane = cascadeLane === 'right' ? 'left' : 'right';
  } else {
    const order: Lane[] = ['left', 'center', 'right'];
    cascadeLane = order[wave % 3];
    dangerLane = order[(wave + 1) % 3];
    thirdLane = order[(wave + 2) % 3];
  }

  // 1. Opening Gate Set: alternate crisp +1 cascade vs tactical choice
  if (wave % 2 === 1) {
    const count = 10 + Math.min(4, Math.floor(wave / 4));
    gates.push(...makePlusOneCascade(startZ + 8, count, cascadeLane, laneCount, 2.15, 1));
  } else {
    const useMul = wave % 4 === 0;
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
    speed: 2.2 + Math.min(1.1, wave * 0.05),
    slamPercent: slam,
    coinReward: Math.round(45 + wave * 10),
  });

  // 3. Barrel Super-Weapon Cache cycling through all 8 weapons (must be shot down to claim!)
  const reward = ENDLESS_REWARDS[(wave - 1) % ENDLESS_REWARDS.length];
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
    count: Math.min(72, Math.round(22 + wave * 2.8)),
    hpPerEnemy: Math.round(24 * threat),
    speed: 2.5 + Math.min(1.0, wave * 0.05),
    coinReward: Math.round(40 + wave * 9),
  });

  // 5. Mortar Fireball Lane Hazard(s) forcing active movement
  const mortarDamage = Math.min(0.25, 0.17 + wave * 0.005);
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

    // Anchored Boss every 3 waves — nothing else within 36m in front or 50m behind it
    knights.push({
      z: startZ + ENDLESS_BOSS_OFFSET,
      lane: 'center',
      hp: Math.round(3700 * threat),
      archetype: 'knight',
      scale: 1.55 + Math.min(0.3, wave * 0.01),
      isBoss: true,
      bossTitle: `Wave ${wave} Juggernaut`,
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
    const elitePick = wave % 4;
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
        damagePercent: Math.min(0.25, 0.18 + wave * 0.004),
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
    turrets.push({ z: startZ + 24, side: wave % 2 === 0 ? 'right' : 'left', hp: Math.round(200 * threat) });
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
    gates.push({ z: startZ + 72, lane: 'center', op: 'mystery', value: 0 });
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
      speed: 8.5 + Math.min(2, wave * 0.1),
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
