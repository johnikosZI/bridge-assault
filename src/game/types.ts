export type Lane = 'left' | 'right' | 'center';

export type BiomeId = 'canyon' | 'magma' | 'frost' | 'toxic' | 'crimson';

export type GateOp = 'add' | 'mul' | 'firerate' | 'damage' | 'mystery';

/** Outcomes a purple/gold `?` roulette gate can land on. */
export type MysteryEffect = 'titan' | 'meteor' | 'tesla' | 'jackpot' | 'ambush' | 'overdrive';

export type UltimateKind = 'mech' | 'ion';

export type SuperWeaponKind =
  | 'helicopter'
  | 'minigun'
  | 'tank'
  | 'spread'
  | 'laser'
  | 'airstrike'
  | 'sniper'
  | 'drone'
  | 'tesla';

/** Anything that can show up as a pill in the HUD buff row. */
export type BuffKind = SuperWeaponKind | 'mech' | 'titan';

export type EnemyArchetype =
  | 'knight'
  | 'shieldbearer'
  | 'charger'
  | 'bombardier'
  | 'sawblade'
  | 'necromancer';

export interface GateSpec {
  z: number;
  lane: Lane;
  op: GateOp;
  value: number;
  shootable?: boolean;
  maxValue?: number;
  hitsPerStep?: number;
  compact?: boolean;
  width?: number;
  moving?: boolean; // Oscillates left/right across the bridge!
  moveSpeed?: number;
  /** Mystery gates only: force the roulette result (used for the very first `?` gate of Stage 1). */
  mystery?: MysteryEffect;
}

export interface KnightSpec {
  z: number;
  lane: Lane;
  hp: number;
  archetype?: EnemyArchetype;
  scale?: number;
  isBoss?: boolean;
  bossTitle?: string;
  speed?: number;
  slamPercent?: number;
  coinReward?: number;
}

export interface HordeSpec {
  z: number;
  lane: Lane;
  count: number;
  hpPerEnemy: number;
  speed?: number;
  coinReward?: number;
}

export interface BarrelCacheSpec {
  z: number;
  lane: Lane;
  hp: number;
  reward: SuperWeaponKind;
  rewardDuration?: number;
  coinReward?: number;
}

export interface HazardSpec {
  z: number;
  lane: Lane;
  damagePercent?: number;
}

export interface ObstacleSpec {
  z: number;
  lane: Lane;
  width?: number;
  damagePercent?: number;
}

/** Volatile nuke keg: shoot it to detonate a multi-lane shockwave (chains into nearby kegs). */
export interface KegSpec {
  z: number;
  lane: Lane;
  hp: number;
  /** Damage dealt to every enemy caught in the blast. */
  blast: number;
}

/** Curb-mounted Tesla turret: shoot it from red to blue and it zaps enemies for you. */
export interface TurretSpec {
  z: number;
  side: 'left' | 'right';
  hp: number;
}

export interface StageDefinition {
  id: number;
  name: string;
  biome: BiomeId;
  laneCount: 2 | 3;
  subtitle: string;
  length: number;
  scrollSpeed: number;
  gates: GateSpec[];
  knights: KnightSpec[];
  hordes: HordeSpec[];
  barrels: BarrelCacheSpec[];
  hazards: HazardSpec[];
  obstacles: ObstacleSpec[];
  kegs: KegSpec[];
  turrets: TurretSpec[];
  clearBonusCoins: number;
}

export interface SaveData {
  gold: number;
  unlockedStage: number;
  selectedStage: number;
  squadLevel: number;
  damageLevel: number;
  fireRateLevel: number;
  muted: boolean;
  bestEndlessDistance: number;
}

export interface ActiveWeaponBuff {
  kind: BuffKind;
  label: string;
  remaining: number; // -1 for permanent stage upgrade
  maxDuration: number;
}

export interface HudSnapshot {
  phase: 'title' | 'playing' | 'paused' | 'victory' | 'defeat';
  stageId: number;
  stageName: string;
  biome: BiomeId;
  laneCount: 2 | 3;
  isEndless: boolean;
  endlessWave: number;
  distanceMeters: number;
  bestEndlessDistance: number;
  squadCount: number;
  progress: number;
  gold: number;
  runCoins: number;
  kills: number;
  buffs: ActiveWeaponBuff[];
  bannerText: string | null;
  bossHpRatio: number | null;
  bossHpValue: number | null;
  bossName: string | null;
  bossState: 'normal' | 'vulnerable' | 'shielded' | null;
  /** OVERDRIVE meter, 0..1. */
  overdrive: number;
  ultimateReady: boolean;
  ultimateKind: UltimateKind;
  ultimateActive: boolean;
  combo: number;
  comboMult: number;
  /** 0..1 time left before the combo starts to decay (or FEVER time left while in fever). */
  comboRatio: number;
  fever: boolean;
}
