import type { DefeatReport } from './defeatReport';
export type Lane = 'left' | 'right' | 'center';

export type BiomeId = 'canyon' | 'magma' | 'frost' | 'toxic' | 'crimson' | 'hollow' | 'titan' | 'holiday';

export type GateOp = 'add' | 'mul' | 'firerate' | 'damage' | 'mystery';

/** Outcomes a purple/gold `?` roulette gate can land on. */
export type MysteryEffect = 'titan' | 'meteor' | 'tesla' | 'jackpot' | 'ambush' | 'overdrive';

export type UltimateKind = 'mech' | 'ion' | 'aegis' | 'napalm' | 'chrono' | 'bloom' | 'muster' | 'fist';

export type CommanderId = 'vanguard' | 'paladin' | 'pyromancer' | 'chrono' | 'blight' | 'warden' | 'breaker';

export type PerkId = 'ricochet' | 'cryo' | 'reinforce' | 'aegis' | 'explosive' | 'siphon'
  | 'crossfire' | 'precision' | 'rescue' | 'escort';

/** Two perks that do something new together. See PERK_PAIRS in progression.ts. */
export type PairId = 'skipshot' | 'pinball' | 'deepfreeze' | 'adrenaline' | 'supplyline' | 'watchtower';

export interface PerkChoice {
  /** Pairs this pick would complete, with their rules. Empty when it completes none. */
  pairs: { id: PairId; name: string; desc: string }[];
  id: PerkId;
  name: string;
  desc: string;
  icon: string;
  stacks: number;
}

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

export type AmmoKind = 'bankshot' | 'ember' | 'cryoAmmo' | 'corrosive' | 'piercing' | 'spectral' | 'quake';
export type CacheReward = SuperWeaponKind | AmmoKind;
export type TrailId = 'dust' | 'cinder' | 'wake' | 'spores' | 'standard' | 'wisps' | 'tide';
export type Trophy = 'horns' | 'wake' | 'mesa' | 'forge' | 'spore' | 'crown' | 'lantern' | 'titanMask';
export type BuffKind = CacheReward | 'meteor' | 'overcharge' | 'mech' | 'titan' | 'aegis' | 'chrono';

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
  /** Multiplies the squad, and doubles the health of the next boss. */
  greed?: boolean;
  /** Only stands while the next boss is cursed: gives the greed troops back, pays gold and lifts the curse. */
  cashOut?: boolean;
}

export type FrostBossMove = 'charge' | 'disc';

export interface KnightSpec {
  /** Campaign finale represented by this Endless boss. */
  bossStage?: number;
  frostMove?: FrostBossMove;
  z: number;
  lane: Lane;
  hp: number;
  archetype?: EnemyArchetype;
  scale?: number;
  isBoss?: boolean;
  /** Anchored mid-stage mini-boss: pauses scrolling until defeated, pays bonus gold/troops, then resumes stage. */
  isMidBoss?: boolean;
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
  sliding?: boolean;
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

/** A stretch of bridge that fails under the squad. `side` is the half that falls or the way it leans. */
export interface BridgeBreakSpec {
  z: number;
  kind: 'collapse' | 'tilt' | 'swing' | 'split';
  side: 'left' | 'right';
  length: number;
  seconds?: number;
}

/** The giant that climbs beside the bridge, and what it does to the deck on the way. */
export interface ColossusSpec {
  hp: number;
  title: string;
  attacks: { z: number; kind: 'smash' | 'grab' | 'sweep'; lane: Lane }[];
}

/** What a Boot Camp lesson spotlights with the glowing 3D ground ring. */
export type TutorialFocus =
  | 'cascade'
  | 'charge'
  | 'upgrade'
  | 'knight'
  | 'horde'
  | 'line'
  | 'obstacle'
  | 'keg'
  | 'barrel'
  | 'turret'
  | 'mystery'
  | 'boss';

/** One Boot Camp lesson: a coaching card shown while the squad is between `from` and `to` metres. */
export interface TutorialLesson {
  from: number;
  to: number;
  title: string;
  text: string;
  /** Spotlight candidates in priority order: the first one with a live target ahead wins. */
  focus: TutorialFocus[];
}

/** Coaching card content pushed to the DOM HUD during Boot Camp. */
export interface CoachCard {
  step: number;
  total: number;
  title: string;
  text: string;
  spotUltimate: boolean;
  spotUpgrades?: boolean;
}

export interface WorldDefinition {
  id: number;
  name: string;
  biome: BiomeId;
  stageIds: number[];
}

export interface StageDefinition {
  id: number;
  /** Event stages: the campaign stage this one is as hard as, set from the player's own upgrades. */
  rank?: number;
  worldId?: number;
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
  breaks?: BridgeBreakSpec[];
  /** Soldiers lost on this stage come back in red beside its next boss. */
  turncoats?: boolean;
  colossus?: ColossusSpec;
  clearBonusCoins: number;
  /** Distance-based coaching cards for Boot Camp and the first campaign stage. */
  tutorial?: TutorialLesson[];
}

export interface SaveData {
  gold: number;
  unlockedStage: number;
  selectedStage: number;
  squadLevel: number;
  damageLevel: number;
  fireRateLevel: number;
  muted: boolean;
  musicMuted?: boolean;
  turboMode?: boolean;
  showFps?: boolean;
  sfxVolume?: number;
  steeringSensitivity?: number;
  haptics?: boolean;
  /** Anonymous diagnostics (frame rate, device class, errors). On unless switched off in Settings. */
  shareDiagnostics?: boolean;
  bestEndlessDistance: number;
  dailyEndlessBest?: { day: string; metres: number };
  /** Pre-crossing saves used a perfect 16-gate slalom to award Cryo Ammo. */
  slalomBest?: number;
  masteryWins?: AmmoKind[];
  contracts?: Trophy[];
  trophies?: Trophy[];
  equippedUniform?: BiomeId | null;
  equippedTrophy?: Trophy | null;
  equippedTrail?: TrailId | null;
  /** Squad gear bought with gold (hats, backpacks, gun styles). */
  ownedGear?: import('./gear').GearId[];
  equippedHat?: import('./gear').HatId | null;
  equippedPack?: import('./gear').PackId | null;
  equippedGun?: import('./gear').GunId | null;
  supplyOrder?: CacheReward | null;
  /** Set once Boot Camp has been cleared (older saves simply lack the field). */
  tutorialCompleted?: boolean;
  /** Super-weapons unlocked in the Marketplace (defaults to helicopter + minigun). */
  unlockedWeapons: SuperWeaponKind[];
  /** Per-weapon upgrade levels (1..5) purchased in the Marketplace. */
  weaponLevels: Partial<Record<SuperWeaponKind, number>>;
  /** Unlocked Commanders (starts empty; recruit by defeating world bosses). */
  unlockedCommanders: CommanderId[];
  commanderRefundGold?: number;
  /** Per-commander upgrade levels (1..5) purchased in the Market. */
  commanderLevels: Partial<Record<CommanderId, number>>;
  /** Currently active Commander leading the squad, or null if none equipped. */
  selectedCommander: CommanderId | null;
  /** Best star rating (1..3) earned per campaign stage ID. */
  stageStars: Record<number, number>;
  /** Best star rating per holiday stage. Kept apart so an event never moves campaign totals or star chests. */
  holidayStars?: Record<number, number>;
  /** How far recent holiday results have pushed that world's difficulty up or down (see holiday.ts). */
  holidayHeat?: number;
  /** Best surviving army and crown haul, independently, for each captured keep. */
  keeps?: Record<number, { survivors: number; crowns: number }>;
  /** Closest finish on each stage, contract and crossing, 0..1 (see reach.ts). 1 once it is won. */
  furthest?: Record<number, number>;
  /** Which bonus star was earned on a stage's best two-star clear. */
  twoStarGoal?: Record<number, 'defense' | 'squad'>;
  /** Star milestone chest thresholds already claimed (e.g. 10, 25, 45, 70, 100). */
  claimedStarChests: number[];
}

export interface ActiveWeaponBuff {
  kind: BuffKind;
  label: string;
  remaining: number;
  maxDuration: number;
}

export interface HudSnapshot {
  phase: 'title' | 'playing' | 'paused' | 'victory' | 'defeat';
  stageId: number;
  stageName: string;
  biome: BiomeId;
  laneCount: 2 | 3;
  isEndless: boolean;
  /** An Endless run on today's shared Daily bridge layout. */
  endlessDaily: boolean;
  /** The ghost army being raced on the Daily bridge, if any (see ghosts.ts). */
  race: import('./ghosts').RaceView | null;
  /** Boot Camp (stage id 0). */
  isTutorial: boolean;
  trial: { remaining: number; recruits: number; missed: number; shattered: number; sealed: boolean; progress: number } | null;
  /** Active coaching card, or null between lessons. */
  coach: CoachCard | null;
  /** One-time graduation gold included in `runCoins` on the Boot Camp victory screen (0 on replays). */
  graduationBonus: number;
  crowns: number;
  endlessWave: number;
  distanceMeters: number;
  bestEndlessDistance: number;
  squadCount: number;
  fireRateGainPct: number;
  damageGainPct: number;
  progress: number;
  gold: number;
  runCoins: number;
  kills: number;
  buffs: ActiveWeaponBuff[];
  commanderId: CommanderId | null;
  ionActive: boolean;
  napalmActive: boolean;
  bannerText: string | null;
  bossHpRatio: number | null;
  bossHpValue: number | null;
  bossName: string | null;
  bossState: 'normal' | 'vulnerable' | 'shielded' | 'special' | null;
  bossShattered: boolean;
  bossIsMidBoss?: boolean;
  /** What ended the run and how to avoid it, on the defeat screen only. */
  defeat: DefeatReport | null;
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
  /** Non-null when a Mid-Run Roguelike Perk Draft is active (game pauses until player picks 1 of 3). */
  perkDraft: PerkChoice[] | null;
  perkRerollCost: number | null;
  /** Active perks collected in the current run. */
  activePerks: PerkId[];
  /** Stars earned on Victory (1..3 for campaign stages, 0 otherwise). */
  earnedStars: number;
  uniformReward: BiomeId | null;
  recruited: CommanderId | null;
  /** Breaches suffered during this run (for 2-star mastery check). */
  runBreaches: number;
  /** Grave lantern, in stages with turncoats: troops lost so far, or the risen still to beat. `sx`/`sy` is the squad on screen. */
  fallen?: { count: number; risen: boolean; sx: number; sy: number } | null;
  /** Active Aegis shield charges protecting against the next breach/slam. */
  aegisCharges: number;
  /** Greed gates: the next boss's health multiplier (1 = no curse), what beating it pays, and jackpots won this run. */
  greed: { multiplier: number; jackpot: number; won: number };
  /** On the defeat screen of anything with a finish: how close the run came, and the best try before it. */
  reach: import('./reach').Reach | null;
}
