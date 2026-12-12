export type Lane = 'left' | 'right' | 'center';

export type BiomeId = 'canyon' | 'magma' | 'frost' | 'toxic' | 'crimson';

export type GateOp = 'add' | 'mul' | 'firerate' | 'damage' | 'mystery';

/** Outcomes a purple/gold `?` roulette gate can land on. */
export type MysteryEffect = 'titan' | 'meteor' | 'tesla' | 'jackpot' | 'ambush' | 'overdrive';

export type UltimateKind = 'mech' | 'ion' | 'aegis' | 'napalm' | 'chrono' | 'bloom';

export type CommanderId = 'vanguard' | 'paladin' | 'pyromancer' | 'chrono' | 'blight';

export type PerkId = 'ricochet' | 'cryo' | 'reinforce' | 'aegis' | 'explosive' | 'siphon'
  | 'crossfire' | 'precision' | 'rescue' | 'escort';

export interface PerkChoice {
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

/** Anything that can show up as a pill in the HUD buff row. */
export type AmmoKind = 'bankshot' | 'ember' | 'cryoAmmo' | 'corrosive' | 'piercing';
export type CacheReward = SuperWeaponKind | AmmoKind;
export type TrailId = 'dust' | 'cinder' | 'wake' | 'spores' | 'standard';
export type Trophy = 'horns' | 'wake' | 'mesa' | 'forge' | 'spore' | 'crown';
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

/** What a Boot Camp lesson spotlights with the glowing 3D ground ring. */
export type TutorialFocus =
  | 'cascade'
  | 'charge'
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
  /** True while the card is pointing at the bottom-right OVERDRIVE button. */
  spotUltimate: boolean;
  /** True when the lesson teaches the defense line: the card floats above it with an arrow. */
  pointLine?: boolean;
  /** Screen Y (px from the top of the game) of the defense line, when pointLine is set. */
  lineY?: number;
}

export interface WorldDefinition {
  id: number;
  name: string;
  biome: BiomeId;
  stageIds: number[];
}

export interface StageDefinition {
  id: number;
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
  /** Best surviving army and crown haul, independently, for each captured keep. */
  keeps?: Record<number, { survivors: number; crowns: number }>;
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
  /** Boot Camp (stage id 0). */
  isTutorial: boolean;
  trial: { remaining: number; recruits: number; missed: number; sealed: boolean; progress: number } | null;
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
  /** Active Aegis shield charges protecting against the next breach/slam. */
  aegisCharges: number;
}
