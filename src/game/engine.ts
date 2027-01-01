import { telemetry } from './telemetry';
import { Phoenix, GateShards } from './art/phoenix';
import { GateWave } from './art/gateWave';
import { buildCurseCrown, buildGreedGate, CoinShower, cursedScale, helmetTop } from './art/greedGate';
import { curseBoss, cursedBlow, endlessGreedGates, GREED, GreedRun } from './greed';
import { gateLift } from './gateLift';
import { Battlefield } from './art/battlefield';
import { crownGold, crownRoute, recordKeep, veteranGuard } from './campaign';
import { gateCrown, Regiment, regimentRank } from './art/regiment';
import { WorldIntro } from './art/worldIntro';
import { TIDE_TURN, tideRadius, tideRings } from './tide';
import { Legend } from './art/legend';
import { GRAVE_RADIUS, GraveToll } from './graveToll';
import { Downfall } from './art/downfall';
import { CHEST, Colossus, COLLAPSE_SECONDS, type ColossusHost, type GiantPart } from './colossus';
import { Ascension } from './art/ascension';
import { Triumph } from './art/triumph';
import { betterDailyBest, createEndlessRun, getEndlessDifficultyWave, VETERAN_START_REINFORCEMENTS, veteranUnlocked, type EndlessMode } from './endless';
import { holidayStage, isHoliday, nextHolidayStage, recordHolidayResult } from './holiday';
import { ownsUniform } from './uniforms';
import { LINKED_GATE_TRIAL, GateDefense, PICKUP_VALUE } from './linkedGates';
import { GearGlints, SquadTrail } from './squadTrail';
import { ownedTrail } from './trails';
import { initPreloadedModelTextures } from './characterModels';
import { SquadTrophy } from './trophies';
import { equippedLoadout } from './gear';
import { AMMO_COLORS, AMMO_SECONDS, CONTRACTS, MASTERIES, clearedStage, canOrder, hasAmmo, isAmmo } from './mastery';
import type { AmmoKind, CacheReward } from './types';
import { FIST_FAR, FIST_NEAR, WorldPowers } from './worldPowers';
import * as THREE from 'three';
import { bankCrossing, canCross, nextAfterBoss, crossingById, CROSSING_BORDER, type Crossing } from './crossings';
import { FORK } from './fork';
import { BridgeBreaks, type BreakHost } from './bridgeBreaks';
import { CrossingBattle } from './crossingBattle';
import { BLOCK_BANK_Z, BLOCK_CROSSING_LENGTH, FrostBossAttack, slidingBlockX } from './frost';
import { sound, type MusicMode } from './audio';
import { Glow } from './glow';
import { GroundShadows, shadowStandIn } from './groundShadows';
import { GhostArmy } from './art/ghostArmy';
import { GhostRun } from './ghosts';
import { albedoScale, BattleScene, createGameRenderer, QUALITY, sceneryCut, type LitMaterial } from './perf';
import { ResolutionGovernor } from './governor';
import { FramePacer } from './pacing';
import { ShaderRehearsal, WorldStager } from './staging';
import { FxSprites, type ImpactSurface } from './fxSprites';
import { TracerBatch } from './tracers';
import { LossTally } from './lossTally';
import { uploadFirst } from './partialUpload';
import { createDebrisParts } from './debris';
import {
  buildAegisDomeModel,
  buildFirewallModel,
  buildIonBeamModel,
  buildMeteorModel,
  buildNukeKegModel,
  buildTeslaTurretModel,
  buildWarMechModel,
  LightningPool,
  ShockwavePool,
  type AegisDomeVisual,
  type FirewallVisual,
  type IonBeamVisual,
  type KegVisual,
  type MechVisual,
  type TurretVisual,
} from './crazy';
import {
  DEFAULT_DURATIONS,
  createEndlessBaseStage,
  createEndlessChunk,
  ENDLESS_BIOMES,
  getEndlessBiome,
  getEndlessLaneCount,
  getEndlessThreat,
  mobHealth,
  seededRandom,
  BASE_CAMPAIGN, STAGES, STAGES_PER_WORLD, WORLDS,
  TUTORIAL_STAGE,
  TUTORIAL_STAGE_ID,
} from './levels';
import {
  getUnlockedWeapons,
  getWeaponDamageMultiplier,
  getWeaponDurationBonus,
  resolveUnlockedCacheReward,
} from './marketplace';
import {
  buildBarrelBarricade,
  buildBombModel,
  buildBridgeEnvironment,
  buildEnvironmentStandIns,
  buildCastleFinish,
  buildCoachMarker,
  buildCommanderModel, buildCommanderBoss,
  buildDefenseLine, DEFENSE_LINE_Z, BREACH_Z,
  buildDroneModel,
  buildEnemyModel,
  buildGateModel,
  buildHelicopterModel,
  buildJetModel,
  buildLaserBeamModel,
  buildMortarHazardModel,
  buildObstacleModel,
  buildShieldPylonModel,
  buildTankModel,
  buildTerrainZoneModel,
  disposeObject3D,
  getLaneLayout,
  laneToX,
  MARCH_POSE,
  type BarrelVisual,
  type BridgeEnvironment,
  type CommanderVisual,
  type DroneVisual,
  type GateVisual,
  type HazardVisual,
  type HelicopterVisual,
  type JetVisual,
  type KnightVisual,
  type MortarStyle,
  type LaneLayout,
  type LaserBeamVisual,
  type ObstacleVisual,
  type ShieldPylonVisual,
  type TankVisual,
  type TerrainZoneKind,
  type TerrainZoneVisual,
} from './models';
import { LossLog, type LossCause } from './defeatReport';
import { ROAD_SHARE, furthestBefore, recordReach, stageReach, type Reach } from './reach';
import { CONTRACT_FALLEN, Turncoats, type TurncoatHorde } from './turncoats';
import {
  getChronoCritMult,
  getGiantDamageMult,
  getChronoDuration,
  getCommanderLevel,
  getPaladinDomeDuration,
  getPaladinRegenSeconds,
  STAR_SQUAD_TARGET,
  getPyroDamageMult, commanderAtStage, grantCommander, blightPoison,
  getVanguardFireRateMult,
  getVanguardUltMult,
  getVanguardMechDuration,
  PAIR_EFFECTS,
  PERK_EFFECTS,
  activePairs,
  rollPerkChoices,
} from './progression';
import {
  applySquadAnimShader,
  buildFormationSlots,
  createRifleMaterial,
  createSquadAnimUniforms,
  createTrooperMaterial,
  getSoldierShadowGeometry,
  getEquippedTrooperGeometry,
  getTurnedTrooperGeometry,
  HordeBatch,
  SOLDIER_HIP_Y,
  SOLDIER_LEG_X,
  writeStaticSlot,
  type FormationSlot,
} from './soldiers';
import {
  getBulletDamage,
  getFireRate,
  getStartingSquad,
  updateWallet,
  TUTORIAL_GRADUATION_BONUS,
  writeSave,
} from './storage';
import {
  CounterBatch,
  createGateTexture,
  createHpBarSprite,
  createSquadCounterSprite,
  disposeGateTextures,
  formatGateLabel,
  gateCanvasSize,
  getDigitStripTexture,
  isGatePositive,
  MYSTERY_LOCKED_FRAME,
  prewarmMysteryTextures,
  prewarmRewardLabelTextures,
  prewarmShootableBackdrops,
  setActiveCounterBatch,
  WEAPON_LABELS,
  type HpBarSprite,
} from './textures';
import type {
  ActiveWeaponBuff,
  BarrelCacheSpec,
  BiomeId,
  CoachCard,
  CommanderId,
  EnemyArchetype,
  GateOp,
  GateSpec,
  HazardSpec,
  HordeSpec,
  HudSnapshot,
  KegSpec,
  KnightSpec,
  Lane,
  MysteryEffect,
  ObstacleSpec,
  PerkChoice,
  PairId,
  PerkId,
  SaveData,
  StageDefinition,
  SuperWeaponKind,
  TurretSpec,
  TutorialFocus,
  UltimateKind,
} from './types';

/** `dot` = silent damage-over-time ticks (Pyromancer burn, spore blooms). */
type DamageSource = 'bullet' | 'pierce' | 'explosive' | 'dot';

/** One-shot screen effects the DOM layer plays on top of the canvas. */
export type FxKind = 'flash-white' | 'flash-gold' | 'flash-cyan' | 'flash-red';

const GATE_PICKUP_FLASH = 0.42;

interface GateEntity {
  crowned: boolean;
  greed: boolean;
  /** Out of sight and out of reach until the squad is cursed. */
  cashOut: boolean;
  rowZ: number;
  pickupFlash: number;
  z: number;
  x: number;
  baseX: number;
  width: number;
  op: GateOp;
  value: number;
  maxValue: number;
  compact: boolean;
  shootable: boolean;
  hitsPerStep: number;
  damageAccum: number;
  triggered: boolean;
  flashTimer: number;
  moving: boolean;
  moveAmp: number;
  moveSpeed: number;
  movePhase: number;
  appear: number;
  /** `?` roulette gates: forced result (or null = random) and the reel animation state. */
  mysteryForce: MysteryEffect | null;
  /** Index into MYSTERY_PRIZES of the prize the card shows right now (and pays when walked through). */
  mysteryPrize: number;
  /** Locked `?` gates show one guaranteed prize and ignore bullets (Boot Camp, full-deck freebies). */
  mysteryLocked: boolean;
  /** Bullet damage banked toward the next roll, and the minimum pause before it may happen. */
  rollAccum: number;
  rollCooldown: number;
  rollFlash: number;
  visual: GateVisual;
}

interface KnightEntity {
  legend?: Legend;
  downfall?: Pick<Downfall, 'world' | 'colors' | 'update'>;
  /** Hand or chest of the colossus: it is moved, drawn and guarded in colossus.ts. */
  giant?: GiantPart;
  z: number;
  x: number;
  hp: number;
  maxHp: number;
  scale: number;
  archetype: EnemyArchetype;
  isBoss: boolean;
  /** Mid-way mini-boss: anchors like a boss, but its death resumes the stage instead of ending it. */
  isMidBoss: boolean;
  /** Set once the boss has anchored in front of the squad (arrival banner fires once). */
  bossArrived: boolean;
  /** Greed gates already counted in this boss's health and blows. */
  curse: number;
  spec: KnightSpec;
  bossTitle: string;
  signatureBiome?: BiomeId;
  bloomDamage: number;
  speed: number;
  slamPercent: number;
  coinReward: number;
  animPhase: number;
  slamCycleTimer: number;
  slamWindup: number; // > 0 during telegraphed windup
  slamWindupTotal: number;
  slamRecovery: number; // > 0 right after impact
  slamRadius: number;
  contactTimer: number;
  bossState: NonNullable<HudSnapshot['bossState']>;
  frostAttack?: FrostBossAttack;
  bossPhaseTimer: number;
  bossMortarTimer: number;
  chargeState: 'approach' | 'telegraph' | 'rush';
  chargeTimer: number;
  holdTimer: number;
  castTimer: number;
  castFlash: number;
  /** Necromancer: raises this many more raider packs before it gives up and marches in. */
  summonsLeft: number;
  /** Sawblade: true once it has revved up and started rolling. */
  sawRevved: boolean;
  announced: boolean;
  appear: number;
  dead: boolean;
  /** > 0 while chilled (Cryo Rounds): slowed, and it shatters if it dies like this. */
  chillTimer: number;
  /** Damage over time: burn still owed + seconds left to deliver it, and the bank the next tick pays out. */
  burnTimer: number;
  burnPool: number;
  dotBank: number;
  dotTick: number;
  dotColor: number;
  /** Windup time left when the squad last stood in this slam's danger zone (Infinity = never). */
  slamLastInside: number;
  /** Boss: shield was smashed through its pylons (2x damage until the stun ends). */
  shattered: boolean;
  visual: KnightVisual;
}

interface KegEntity {
  z: number;
  x: number;
  hp: number;
  maxHp: number;
  blast: number;
  /** >= 0 while the chain-reaction fuse burns down; -1 when unlit. */
  fuse: number;
  exploded: boolean;
  appear: number;
  visual: KegVisual;
}

interface TurretEntity {
  z: number;
  x: number;
  hp: number;
  maxHp: number;
  captured: boolean;
  gone: boolean;
  zapTimer: number;
  appear: number;
  visual: TurretVisual;
}

interface Meteor {
  mesh: THREE.Group;
  active: boolean;
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  tz: number;
  t: number;
}

interface ChainPick {
  ref: object | null;
  /** 0 knight, 1 horde, 2 barrel cache, 3 keg, 4 turret */
  type: number;
  x: number;
  y: number;
  z: number;
}

interface BarrelEntity {
  z: number;
  x: number;
  hp: number;
  maxHp: number;
  reward: CacheReward;
  rewardDuration: number;
  coinReward: number;
  broken: boolean;
  destroyedByCrash: boolean;
  collected: boolean;
  rewardZ: number;
  shakeTimer: number;
  appear: number;
  visual: BarrelVisual;
}

interface HordeEntity {
  z: number;
  x: number;
  count: number;
  maxCount: number;
  hpPerEnemy: number;
  currentFrontHp: number;
  speed: number;
  coinReward: number;
  contactTimer: number;
  appear: number;
  appearScale: number;
  drawn: boolean;
  dead: boolean;
  marching: boolean;
  chillTimer: number;
  burnTimer: number;
  burnPool: number;
  dotBank: number;
  dotTick: number;
  dotColor: number;
  offsets: FormationSlot[];
  lift?: number;
  hpBar: HpBarSprite;
  /** One of the player's own fallen (turncoats.ts). */
  turncoat?: boolean;
}

interface ObstacleEntity {
  slideFrom?: number;
  biome: BiomeId;
  z: number;
  x: number;
  width: number;
  damagePercent: number;
  hit: boolean;
  appear: number;
  visual: ObstacleVisual;
}

interface HazardEntity {
  triggerDistance: number;
  x: number;
  z: number;
  damagePercent: number;
  radius: number;
  state: 'queued' | 'falling' | 'done';
  timer: number;
  duration: number;
  plasma: boolean;
  style: MortarStyle;
  label: string;
  fromX: number | null;
  fromY: number;
  fromZ: number;
  /** Fuse time left when the squad last stood inside the blast circle (Infinity = never). */
  lastInside: number;
  visual: HazardVisual | null;
}

/** Biome ground decal: lava fissure or spore bloom. Pooled, never allocated mid-run. */
interface ZoneEntity {
  active: boolean;
  kind: TerrainZoneKind;
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  /** Lava: telegraph countdown, then the fade after the eruption. */
  timer: number;
  erupted: boolean;
  lastInside: number;
  announced: boolean;
  fromX: number;
  toX: number;
  shiftStartZ: number;
  bossVent: boolean;
  visual: TerrainZoneVisual;
}

/** Shootable shield generator a shielded boss raises on each curb. */
interface PylonEntity {
  active: boolean;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  appear: number;
  linkTimer: number;
  visual: ShieldPylonVisual;
}

interface Projectile {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  kind: 'bullet' | 'gold' | 'rocket' | 'shell' | 'rail' | 'drone' | 'plasma' | 'ricochet' | 'fireball' | 'crit';
  life: number;
  aoeRadius: number;
  pierced: object[];
  /** Ricochets never re-hit the enemy they just bounced off. */
  ignore: object | null;
  ammo?: AmmoKind | null;
  gateAimX?: number;
  /** Metres flown since it was fired or last bounced (its tail is never longer than that). */
  flown: number;
  banked?: boolean;
  bloomed?: boolean;
  /** A Rail Crossfire shot, which only bounces with the Pinball pair. */
  rail?: boolean;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Splinter proportions. */
  sx: number;
  sy: number;
  sz: number;
  color: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface CarpetBomb {
  mesh: THREE.Group;
  active: boolean;
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  tz: number;
  t: number;
  damage: number;
}

/** Troopers drawn at once (the squad counter always shows the real head-count). */
const MAX_VISIBLE_SOLDIERS = QUALITY.maxSoldiers;
const CROSSING_VISIBLE_SOLDIERS = 96;
const CROSSING_SQUAD_SCALE = 0.78;
/** Slot spacing for a full 150-trooper block; smaller visible caps spread out to cover the same ground. */
const FORMATION_SPREAD = Math.sqrt(150 / MAX_VISIBLE_SOLDIERS);
/** Gameplay pool (a full pool drops shots = real damage), so it is the same size on every device. */
const MAX_PROJECTILES = 320;
const MAX_PARTICLES = QUALITY.maxParticles;
/** How hard each round lands (0..1); ordinary bullets use the default in spawnImpact. */
const HIT_POWER: Partial<Record<Projectile['kind'], number>> = {
  gold: 0.55, crit: 1, rail: 1, fireball: 0.8, rocket: 1, shell: 1, plasma: 0.8, ricochet: 0.15, drone: 0.2,
};
/** Rounds with a colour of their own pass it on to the sparks. */
const HIT_TINT: Partial<Record<Projectile['kind'], number>> = {
  crit: 0xb47aff, rail: 0xc28bff, plasma: 0x6ff2ff, ricochet: 0xbff4ff,
};
const CHIP_COLOR: Record<ImpactSurface, number> = {
  armor: 0xffc25a, shield: 0xb9c3d6, raider: 0xb32018, cache: 0x51658f, stone: 0x8a7c6c, power: 0x5ee6ff, gate: 0x3ec8ff,
};
const WHITE = new THREE.Color(0xffffff);
/** Enemies only start marching once they are this close, so handcrafted placements stay accurate. */
const ACTIVATION_Z = -62;
/** Campaign entities stream in this far ahead of the squad. */
const SPAWN_AHEAD = 150;
/**
 * Nothing further ahead than this is drawn. Past ~100m the fog has already swallowed 77-85% of an
 * object and it is a few pixels tall under the top HUD, yet a single knight is ~35 draw calls: the
 * 50m of invisible bridge beyond this line used to cost 100-250 draw calls per frame. Entities scale
 * in with their normal pop-in animation as they cross it. (Everything still SIMULATES out to SPAWN_AHEAD.)
 */
const DRAW_DISTANCE = 100;
const MOBILE_DRAW_DISTANCE = [80, 74, 69, 69];
/** Raiders drawn per horde, and how many retired horde visuals are kept for reuse. */
const HORDE_VIS_CAP = QUALITY.hordeVisCap;
/** Raiders a horde shows on the full-detail profile: lower caps space out to fill the same footprint. */
const HORDE_FULL_VIS = 50;
const HORDE_POOL_MAX = 8;
/** Boot Camp: the squad can never drop below this, and the meter waits for the final lesson. */
const TUTORIAL_MIN_SQUAD = 5;
/** Seconds a recruit gets to find the OVERDRIVE button. Without it the last boss takes about three minutes. */
const TUTORIAL_ULT_WAIT = 12;
const TUTORIAL_OVERDRIVE_CAP = 85;
const CAM_LOOK_Y = 0.3;
const CAM_LOOK_Z = -15.5;
/**
 * Widest screen shape the camera is framed for. A wider window shows more scenery at the sides, but the
 * bridge keeps the same share of the height, so nobody sees further ahead (or less far) than on a phone.
 */
const FRAMED_ASPECT = 9 / 16;
/** A mouse press this short and still is a click, which fires Overdrive. */
const CLICK_MS = 300;
const CLICK_PX = 10;
/** After steering with the keyboard, the mouse has to travel this far before it takes over again. */
const MOUSE_TAKEOVER_PX = 30;
/** Bosses anchor this far ahead of the squad; until then an entry shield soaks most damage. */
const BOSS_ANCHOR_Z = -14.0;
/** Phones draw a single baked mesh for enemies further up the bridge than this. */
const JOINTED_Z = -38;
const BOSS_ENTRY_DAMAGE_SCALE = 0.12;
/** Standing in the same spot this long calls an artillery strike on the squad. */
const IDLE_LIMIT = 6;
const IDLE_REPEAT = 2.3;
const IDLE_RADIUS = 0.35;
const MORTAR_RADIUS = 2.25;
const ARTILLERY_RADIUS = 1.8;
const AIRSTRIKE_DURATION = 6;
const AIRSTRIKE_PASS_GAP = 3.0;
const AIRSTRIKE_PASS_TIME = 2.6;
const AIRSTRIKE_BOMBS = 8;
const LASER_REACH = 64;
const RAIL_FIRE_INTERVAL = 0.65;
const RAIL_PIERCE_TARGETS = 3;
const RAIL_KNIGHT_BONUS = 2.2;
const LANE_ORDER: Record<Lane, number> = { left: 0, center: 1, right: 2 };
const LINE_CYAN = new THREE.Color(0x4fe3ff);
// First bridge uses the original sky, then dawn, overcast, midday, amber, sunset and dusk.
const STAGE_SKIES = [0, 0xd38c76, 0x637384, 0x719db9, 0xc49457, 0x9a586e, 0x493f77];
const LINE_CRIMSON = new THREE.Color(0xff1f3a);
const RIFLE_GOLD_TINT = new THREE.Color().setRGB(2.5, 1.9, 0.75);
const RIFLE_GOLD_GLOW = new THREE.Color(0xffa31a);

// --- CRAZY EXPANSION tuning ---
/** Nuke kegs flatten every lane within this many metres. */
const KEG_BLAST_RADIUS = 8.5;
const KEG_CHAIN_FUSE = 0.16;
const TURRET_RANGE = 26;
const TESLA_JUMPS = 5;
const TESLA_JUMP_RANGE = 15;
const MECH_FALL_TIME = 0.6;
const MECH_LAND_Z = -4.6;
// Escort from just behind the squad so the mech leaves approaching gate labels in view.
const MECH_WALK_Z = 2.2;
const ION_CHARGE = 0.5;
const ION_PASS_OUT = 1.5;
const ION_PASS_BACK = 1.15;
const ION_NEAR_Z = -2.5;
const ION_FAR_Z = -66;
/** Kill-streak thresholds for x2, x3 and FEVER MODE. */
const COMBO_TIERS = [12, 35, 70];
const COMBO_MULT = [1, 2, 3, 4];
const COMBO_GOLD_BONUS = [0, 0.2, 0.4, 0.75];
const COMBO_CHARGE_BONUS = [1, 1.15, 1.3, 1.6];
const COMBO_WINDOW = 5;
const FEVER_DURATION = 8;
const TITAN_DURATION = 8;
const TITAN_SCALE = 0.6;
const METEOR_COUNT = 10;
const METEOR_FIRST_DELAY = 0.3;
const METEOR_INTERVAL = 0.21;
const METEOR_FLIGHT = 0.5;
const MAX_METEORS = 6;
/** Cinematic boss kill: real seconds spent at FINISHER_SCALE game speed. */
/** `?` gate roulette order. Index + 1 is the matching MYSTERY_REEL frame in textures.ts. */
const MYSTERY_PRIZES: MysteryEffect[] = ['titan', 'meteor', 'tesla', 'jackpot', 'ambush', 'overdrive'];
/** Prizes a `?` gate may start on (never AMBUSH: an untouched gate should not be a trap). */
const MYSTERY_START_PRIZES: MysteryEffect[] = ['titan', 'jackpot', 'meteor', 'overdrive', 'tesla'];
/** Seconds of squad fire that bank one roll, and the pause between rolls (~3 rolls a second). */
const MYSTERY_ROLL_FIRE_SECONDS = 0.2;
const MYSTERY_ROLL_COOLDOWN = 0.28;
const MYSTERY_FLASH_GOLD = new THREE.Color(0xffd447);
const MID_BOSS_TROOPS = 8;
const FINISHER_REAL = 0.75;
const FINISHER_SCALE = 0.28;
const ARMOR_BASE_GLOW = new THREE.Color(0x1d3f66);
const ARMOR_TITAN_TINT = new THREE.Color().setRGB(1.95, 1.5, 0.5);
const ARMOR_TITAN_GLOW = new THREE.Color(0xc27a00);

// --- GRAND EXPANSION tuning: commanders, perks, biome zones, pylons, close calls ---
/** The commander stands this much taller than a trooper. */
const COMMANDER_SCALE = 1.42;
const CHRONO_CRIT_EVERY = 6;
/** Pyromancer: every hit adds 25% of its damage as a burn paid out over 3 seconds. */
const BURN_SECONDS = 3;
const BURN_BONUS = 0.25;
const DOT_TICK = 0.3;
const DOME_RADIUS = 3.4;
const DOME_TROOPS = 6;
const NAPALM_SWEEP_TIME = 2.1;
const NAPALM_CHARGE_RATE = 0.65;
const NAPALM_NEAR_Z = 0;
const NAPALM_FAR_Z = -65;
const CHRONO_RECHARGE_RATE = 0.65;
const CHRONO_ENEMY_SCALE = 0.32;
const CHRONO_FIRE_SCALE = 1.65;
const ULT_READY_BANNERS: Record<UltimateKind, string> = {
  mech: 'OVERDRIVE READY — TAP FOR TITANFALL!',
  ion: 'OVERDRIVE READY — TAP FOR ION CANNON!',
  aegis: 'OVERDRIVE READY — TAP FOR AEGIS DOME!',
  bloom: 'OVERDRIVE READY — SPORE BLOOM!',
  napalm: 'OVERDRIVE READY — TAP FOR NAPALM FIREWALL!',
  chrono: 'OVERDRIVE READY — TAP FOR BULLET TIME!',
  muster: 'OVERDRIVE READY — TAP FOR MIDNIGHT MUSTER!',
  fist: 'OVERDRIVE READY — TAP FOR TITAN FIST!',
};
/** Seconds between a mid-boss falling and the draft cards freezing the fight (lets the kill play out). */
const PERK_DRAFT_DELAY = 0.9;
/** Endless: a draft after every Nth boss kill (bosses arrive every 3rd wave). */
const ENDLESS_DRAFT_EVERY_BOSSES = 1;
const RICOCHET_RANGE = 16;
const RICOCHET_SPEED = 62;
const RICOCHET_DAMAGE = 0.55;
const ICE_SHATTER_RADIUS = 2.8;
const ICE_STEERING = 21;
const ICE_DRAG = 3.1;
const ICE_MAX_ACCELERATION = 23;
const ICE_WALL_RESTITUTION = 0.72;
const FIREBALL_RADIUS = 2.3;
const MAX_ZONES = 4;
const LAVA_TELEGRAPH = 1.15;
const LAVA_DAMAGE = 0.16;
const BLOOM_GRACE_SECONDS = 0.5;
const PYLON_Z = -7.5;
const PYLON_HIT_HALF = 1.5;
/** A boss whose shield was smashed through the pylons: longer stun, double damage. */
const SHATTER_STUN = 5.2;
const SHATTER_DAMAGE = 2.0;
/** Stepping out of a slam ring / blast circle this late before impact is a CLOSE CALL. */
const CLOSE_CALL_WINDOW = 0.3;

/** Swept hit test so fast rounds never tunnel through a target between frames. */
function sweptCross(z: number, prevZ: number, targetZ: number, radius: number): boolean {
  return z <= targetZ + radius && prevZ >= targetZ - radius;
}

export class BridgeGameEngine {
  private container: HTMLElement;
  private onHud: (snapshot: HudSnapshot) => void;
  private onPopup: (text: string, color: string, screenX: number, screenY: number, slotKey?: string) => void;
  private onFx: (fx: FxKind) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: BattleScene;
  private camera: THREE.PerspectiveCamera;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private rim: THREE.DirectionalLight;
  private readonly groundShadows = new GroundShadows();
  private readonly glow = new Glow();
  private readonly ghostArmy = new GhostArmy();
  private readonly ghosts = new GhostRun(this.ghostArmy);
  private env!: BridgeEnvironment;
  private arrivalEnv: BridgeEnvironment | null = null;
  private layout: LaneLayout = getLaneLayout(2);
  /** Lane layout used for entities being spawned right now (stage or Endless chunk). */
  private spawnLaneCount: 2 | 3 = 2;
  private spawnInstant = true;

  // Camera rig (smoothly re-frames when the bridge widens to 3 lanes)
  private camY = 16.2;
  private camZ = 15.2;
  private camFov = 53;
  private camTargetY = 16.2;
  private camTargetZ = 15.2;
  private camTargetFov = 53;
  private retreatFraming = 0;
  private camFollow = 0.1;

  private regiment!: Regiment;
  /** 0..1, how far gates make room for Titans or the banner at the front. Eased, so a card never jumps. */
  private gateHeadroom = 0;
  private crownGates = new Set<GateSpec>();
  private crowns = 0;
  private crownHintShown = false;
  private veterans = 0;
  private battlefield = new Battlefield();
  /** The Hollow King's lanterns (World 6) */
  private graveToll = new GraveToll();
  private phoenix = new Phoenix();
  private gateShards = new GateShards();
  private gateWave = new GateWave();
  private readonly greed = new GreedRun();
  private readonly curseCrown = buildCurseCrown();
  private readonly coinShower = new CoinShower();
  private breaks!: BridgeBreaks;
  private triumph: Triumph | null = null;
  private winningSquad: { count: number; titanBlend: number } | null = null;
  private stageRoot = new THREE.Group();
  private finishLineGroup: THREE.Group | null = null;

  // Player army instanced meshes
  private playerRoot = new THREE.Group();
  private soldierBodies!: THREE.InstancedMesh;
  private soldierLegs!: THREE.InstancedMesh;
  private soldierRifles!: THREE.InstancedMesh;
  private soldierShadows!: THREE.InstancedMesh;
  private armorMat!: LitMaterial;
  private legArmorMat!: LitMaterial;
  private rifleMat!: LitMaterial;
  private readonly squadAnim = createSquadAnimUniforms();
  private squadLayoutSize = 0;
  private squadLayoutSpread = 0;
  private squadLayoutSlots = 0;
  private squadLayoutOffsets: FormationSlot[] | null = null;
  private squadFrontOz = 0;
  private squadRearOz = 0;
  private readonly hordeBatch = new HordeBatch(QUALITY.mobile, HORDE_VIS_CAP * 8);
  private readonly standardFormation = buildFormationSlots(MAX_VISIBLE_SOLDIERS, 0.46 * FORMATION_SPREAD, 0.35 * FORMATION_SPREAD, 1.12);
  private readonly trialFormation = buildFormationSlots(MAX_VISIBLE_SOLDIERS, 0.46 * FORMATION_SPREAD, 0.35 * FORMATION_SPREAD, 1.12, 1.65);
  private soldierOffsets = this.standardFormation;
  /** 0 = standing firing line, 1 = full running stride (eases in/out when the bridge stops scrolling). */
  private strideBlend = 0;
  private squadAdvancing = false;
  private defenseLine = buildDefenseLine();
  private breachFlash = 0;
  private readonly counterBatch = new CounterBatch(96);
  private squadCounter!: { sprite: THREE.Sprite; update: (hp: number) => void };

  // Super weapon companions
  private chopperVisual: HelicopterVisual;
  private tankVisual: TankVisual;
  private laserVisual: LaserBeamVisual;
  private jetVisual: JetVisual;
  private droneVisuals: DroneVisual[] = [];
  private bombs: CarpetBomb[] = [];

  // CRAZY EXPANSION: pooled FX + set-piece models (built once, reused forever)
  private lightning = new LightningPool();
  private shocks = new ShockwavePool();
  private mech: MechVisual;
  private ion: IonBeamVisual;
  private meteors: Meteor[] = [];

  // Projectile & particle pools
  private tracers = new TracerBatch(MAX_PROJECTILES);
  private projectiles: Projectile[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  /** v2: smoke, flash and spark sprites layered over the debris chunks. */
  private fxSprites!: FxSprites;

  /** Rotating search cursors so spawning never rescans the pools from slot 0. */
  private projCursor = 0;
  /** The round being resolved right now: hits take their direction, weight and colour from it. */
  private hitRound: Projectile | null = null;
  private readonly lossTally = new LossTally();
  private readonly breachTally = new LossTally();
  private particleCursor = 0;
  private hordeHpPool: HpBarSprite[] = [];
  private enemyPool = new Map<string, KnightVisual[]>();
  private hazardPool = new Map<MortarStyle, HazardVisual[]>();
  private obstaclePool = new Map<string, ObstacleVisual[]>();
  private kegPool: KegVisual[] = [];
  private turretPool: TurretVisual[] = [];
  /** Never-drawn stand-ins that keep every compiled shader program alive (see warmUpShaders). */
  private shaderKeepers: THREE.Object3D[] = [];
  private warmedBiomes = new Set<BiomeId>();
  private shaders!: ShaderRehearsal;
  /** Endless: the next world, built a piece at a time while the current one is still being fought over. */
  private nextWorld!: WorldStager;

  // Adaptive resolution governor
  private readonly fpsLabel = document.createElement('span');
  private readonly debugFps = new URLSearchParams(location.search).get('fps') === '1';
  private readonly resolution = new ResolutionGovernor();
  private readonly pacer = new FramePacer();
  private busyMs = 0;
  private stillFrame = false;
  private viewport = new THREE.Vector2();
  /** Left edge of the canvas in the window. */
  private canvasLeft = 0;
  /** Bridge units from the centre line to the edge of the canvas, level with the squad. */
  private mouseReach = 1;
  /** Mouse travel still needed before it steers again. */
  private mouseHold = 0;

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpVec = new THREE.Vector3();
  private aimScratch = { x: 0, z: 0 };

  // Active stage entities
  private stage: StageDefinition = STAGES[0];
  private gateDefense: GateDefense | null = null;
  private squadRearZ = 0;
  private readonly touchesRecruitGate = (x: number, fromZ: number, toZ: number, halfWidth: number): boolean => {
    const localX = x - this.playerX;
    const radius = 0.23 * QUALITY.trooperScale;
    const commanderRadius = radius * COMMANDER_SCALE;
    if (this.commander?.root.visible && Math.abs(localX) <= halfWidth + commanderRadius &&
        fromZ <= this.commanderZ + commanderRadius && toZ >= this.commanderZ - commanderRadius) return true;
    for (let i = 0; i < this.soldierBodies.count; i++) {
      const { ox, oz } = this.soldierOffsets[i];
      if (Math.abs(localX - ox) <= halfWidth + radius && fromZ <= oz + radius && toZ >= oz - radius) return true;
    }
    return false;
  };
  private get isGateTrial(): boolean { return this.stage === LINKED_GATE_TRIAL; }
  private isEndless = false;
  /** Built the first time a stage asks for it, then kept. */
  private colossus: Colossus | null = null;
  private ammo: AmmoKind | null = null;
  private ammoTime = 0;
  private trailVisual: SquadTrail | null = null;
  private trophyVisual: SquadTrophy | null = null;
  private gearGlints: GearGlints | null = null;
  private orderedReward: CacheReward | null = null;
  private startingRun = false;
  private contract: typeof CONTRACTS[number] | undefined;
  private crossing: CrossingBattle | null = null;

  // Boot Camp (tutorial) state
  private isTutorial = false;
  private coachMarker = buildCoachMarker();
  private coachCard: CoachCard | null = null;
  private coachTarget = { x: 0, z: 0, rx: 1, rz: 1, arrowY: 0 };
  private tutorialUltGranted = false;
  private tutorialUltUsed = false;
  private tutorialUltWait = 0;
  private tutorialFloorCooldown = 0;
  private graduationBonus = 0;
  private endlessRun = createEndlessRun('classic');
  private lootRandom = Math.random;
  private terrainRandom = Math.random;
  private endlessNextWave = 1;
  private endlessSpawnedZ = 0;
  private endlessCurrentWave = 1;
  private get endlessDifficultyWave(): number {
    return getEndlessDifficultyWave(this.endlessCurrentWave, this.endlessRun.mode);
  }
  private endlessChunks: Array<{ wave: number; startZ: number; length: number }> = [];
  /** The wave being placed, one piece per frame. */
  private endlessSpawning: Generator<void, void, void> | null = null;
  private endlessEnvCheck = false;
  private cleanupTimer = 0;

  // Campaign streaming cursors (specs are sorted by z)
  private cursorGates = 0;
  private cursorKnights = 0;
  private cursorBarrels = 0;
  private cursorHordes = 0;
  private cursorObstacles = 0;
  private cursorKegs = 0;
  private cursorTurrets = 0;
  private campaignGoal = 1;
  private victoryTimer = -1;

  private gates: GateEntity[] = [];
  private knights: KnightEntity[] = [];
  private barrels: BarrelEntity[] = [];
  private hordes: HordeEntity[] = [];
  private hazards: HazardEntity[] = [];
  private obstacles: ObstacleEntity[] = [];
  private kegs: KegEntity[] = [];
  private turrets: TurretEntity[] = [];

  // Runtime state
  private save: SaveData;
  private phase: HudSnapshot['phase'] = 'title';
  private distance = 0;
  private playerX = 2.0;
  private targetX = 2.0;
  private squadCount = 10;
  private readonly losses = new LossLog();
  private readonly turncoats = new Turncoats({
    spawn: (x, z, count, hp, speed, offsets) => {
      const horde = this.spawnHordeAt(x, z, count, hp, speed, 0, this.layout.laneCount);
      horde.hpPerEnemy = horde.currentFrontHp = hp;
      horde.appear = horde.appearScale = 1;
      horde.offsets = offsets;
      horde.turncoat = true;
      this.shocks.ring(x, z, 3.4, 0xff3b52, 0.45);
    },
    dismiss: horde => this.retireHorde(horde),
    over: () => this.emitHud(),
    recruit: (troops, x, z) => {
      if (this.victoryTimer >= 0 || this.squadCount <= 0) return;
      this.squadCount += troops;
      this.popText(`+${troops} FREED`, '#86eeff', x, 2.4, z, 'freed');
    },
    reward: () => {
      const gold = Math.max(120, Math.round(this.stage.clearBonusCoins * 0.12 / 25) * 25);
      this.runCoins += gold;
      return gold;
    },
    banner: text => this.showBanner(text),
    sound: cue => cue === 'rise' ? sound.playSummon() : cue === 'land' ? sound.playMaceSlam() : sound.playPowerup(),
    burst: (x, y, z, color, amount) => this.spawnBurst(x, y, z, color, amount, 4.5),
    ring: (x, z, radius, color) => this.shocks.ring(x, z, radius, color, 0.9),
  });
  private readonly powers = new WorldPowers({
    giants: () => this.knights,
    hordes: () => this.hordes,
    laneXs: () => this.layout.laneXs,
    playerX: () => this.playerX,
    squadDps: () => this.squadDps(),
    strikeGiant: (k, damage) => this.damageKnight(k as KnightEntity, damage, k.x, k.z, 'pierce'),
    strikeHorde: (h, damage) => this.damageHorde(h as HordeEntity, damage, h.x, h.z),
    sweep: (zMin, zMax, damage, hit) => this.napalmSweep(zMin, zMax, damage, hit, false),
    slam: (x, z, damage) => this.titanSlam(x, z, damage),
    recruit: troops => {
      if (this.victoryTimer < 0 && this.squadCount > 0) this.squadCount += troops;
    },
    pop: (text, color, x, y, z, slot) => this.popText(text, color, x, y, z, slot),
    banner: text => this.showBanner(text),
    shake: strength => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      this.shakeStrength = Math.max(this.shakeStrength, strength);
    },
    burst: (x, y, z, color, amount, speed) => this.spawnBurst(x, y, z, color, amount, speed),
    ring: (x, z, radius, color, seconds) => this.shocks.ring(x, z, radius, color, seconds),
    sound: cue => {
      switch (cue) {
        case 'muster': return sound.playMuster();
        case 'fistFall': return sound.playOrbitalDrop();
        case 'fistSlam': return sound.playFistSlam();
        case 'return': return sound.playPowerup();
        case 'spirit': return sound.playAction('spirit');
        case 'quake': return sound.playAction('quake');
      }
    },
  });
  private runCoins = 0;
  private kills = 0;
  private fireRateBonus = 1;
  private damageBonus = 1;
  private idleAnchorX = 0;
  private idleTimer = 0;
  private bossReliefTime = 0;

  // Weapon pickups
  private riflePickup: 'minigun' | 'spread' | 'sniper' | null = null;
  private rifleTime = 0;
  private rifleMaxTime = 0;
  private chopperTime = 0;
  private chopperMaxTime = 9;
  private chopperFireTimer = 0;
  private chopperRocketTimer = 0;
  private tankTime = 0;
  private tankMaxTime = 10;
  private tankFireTimer = 0;
  private laserTime = 0;
  private laserMaxTime = DEFAULT_DURATIONS.laser;
  private laserTick = 0;
  private airstrikeActive = false;
  private airstrikeQueued = 0;
  private airstrikeElapsed = 0;
  private airstrikeDropped = 0;
  private airstrikePass = -1;
  private sniperTimer = 0;
  private droneTime = 0;
  private droneMaxTime = 13;
  private droneFireTimers = [0, 0.08];

  private cascadeStreakTotal = 0;
  private cascadeStreakTimer = 0;

  // OVERDRIVE meter & ultimates (Titanfall mech <-> orbital ion cannon, alternating)
  private overdrive = 0;
  private overdriveRate = 1;
  private overdriveAnnounced = false;
  private ultNext: UltimateKind = 'mech';
  private mechState: 'idle' | 'falling' | 'active' | 'leaving' = 'idle';
  private mechTimer = 0;
  private mechTime = 0;
  private mechX = 0;
  private mechZ = MECH_LAND_Z;
  private mechSide = 1;
  private mechCannonTimer = 0;
  private mechRocketTimer = 0;
  private mechStepPhase = 0;
  private mechStepCount = 0;
  private ionState: 'idle' | 'charge' | 'out' | 'back' = 'idle';
  private ionTimer = 0;
  private ionZ = ION_NEAR_Z;
  private ionDamage = 0;
  private ionHit = new Set<object>();

  // Tesla cannon (9th super-weapon)
  private teslaTime = 0;
  private teslaMaxTime = 10;
  private teslaTimer = 0;
  private teslaOvercharge = 0;
  private chainVisited: object[] = [];
  private chainPick: ChainPick = { ref: null, type: 0, x: 0, y: 0, z: 0 };

  // Mystery gate effects
  private titanTime = 0;
  private titanBlend = 0;
  private meteorQueue = 0;
  private meteorTimer = 0;
  private meteorDamage = 0;
  /** Shoot-to-roll `?` gates within bullet range this frame (rebuilt by updateGates). */
  private rollableGates: GateEntity[] = [];
  /** Counts `?` gates and weapon caches spawned this run (varies start prizes / fallback rewards). */
  private mysterySpawned = 0;
  private cachesSpawned = 0;
  /** Airstrike upgrade time banked toward a bonus bombing run. */
  private airstrikeBank = 0;
  /** Unlocked-weapon signature of the save the title preview was built with. */
  private previewUnlocks = '';
  /** Typical raider HP on the current stage / wave (necromancer summons, ambush hordes). */
  private refHordeHp = 20;

  // Killstreak combo / FEVER
  private combo = 0;
  private comboTimer = 0;
  private comboTier = 0;
  private feverTime = 0;

  // Cinematic slow-mo boss finisher
  private finisher: { k: KnightEntity; art: NonNullable<KnightEntity['downfall']>; real: number; burst: number; reduced: boolean } | null = null;
  private camPunch = 0;
  private frameScroll = 0;

  // GRAND EXPANSION: commander (hero model + passive + ultimate)
  private commander: CommanderVisual | null = null;
  private ascension: Ascension | null = null;
  private commanderId: CommanderId | null = null;
  private commanderZ = -1.2;
  /** Half-width of the formation block as drawn (dome and aegis ring are sized from it). */
  private formationRadius = 1;
  private paladinRegen = 0;
  private volleyCount = 0;
  private dome: AegisDomeVisual;
  private domeTime = 0;
  private domeFlash = 0;
  private firewall: FirewallVisual;
  private napalmActive = false;
  private napalmTimer = 0;
  private napalmZ = NAPALM_NEAR_Z;
  private napalmDamage = 0;
  private napalmHit = new Set<object>();
  private chronoTime = 0;
  private usedBulletTime = false;
  private chronoPulse = 0;
  /** Unscaled simulation dt of the current frame (enemies run on a slowed clock during Bullet Time). */
  private simDt = 0;

  // Mid-run roguelike perk draft
  private perkCounts: Partial<Record<PerkId, number>> = {};
  /** Pairs the drafted perks have completed. */
  private pairs = new Set<PairId>();
  private bounces = 0;
  private centeredGates = 0;
  private reach: Reach | null = null;
  private activePerks: PerkId[] = [];
  private perkDraft: PerkChoice[] | null = null;
  private perkDraftTimer = -1;
  private perkRerolled = false;
  private endlessBossKills = 0;
  private ricochetChance = 0;

  private chillSlow = PERK_EFFECTS.chillSlow(0);
  private chillSeconds = PERK_EFFECTS.chillSeconds(0);
  private reinforceEvery = 0;
  private reinforceProgress = 0;
  private explosiveEvery = 0;
  private siphonRate = 1;
  private aegisCharges = 0;
  private aegisFlash = 0;
  private shatterDepth = 0;

  // Biome terrain zones, boss shield pylons, close calls, mastery
  private zones: ZoneEntity[] = [];
  private zoneNextAt = 60;
  private fissureTimer = 6;
  private onIce = false;
  private slideV = 0;
  private bloomExposure = 0;
  private pylons: PylonEntity[] = [];
  private pylonBoss: KnightEntity | null = null;
  private closeCallCooldown = 0;
  private runBreaches = 0;
  private earnedStars = 0;
  private recruited: CommanderId | null = null;
  private uniformReward: HudSnapshot['uniformReward'] = null;
  private musicMode: MusicMode = 'off';
  private intro: WorldIntro | null = null;
  private readonly watchedOpenings = new Set<number>();

  private fireAccumulator = 0;
  private animTime = 0;
  private shakeStrength = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private hudThrottle = 0;
  private rafId = 0;
  private lastFrameTime = 0;

  // Input state
  // Only the finger that started steering owns the drag. The other thumb can fire Overdrive.
  private steeringPointer: number | null = null;
  private lastPointerX = 0;
  private keys = new Set<string>();

  constructor(
    container: HTMLElement,
    save: SaveData,
    onHud: (snapshot: HudSnapshot) => void,
    onPopup: (text: string, color: string, screenX: number, screenY: number, slotKey?: string) => void,
    onFx: (fx: FxKind) => void = () => {}
  ) {
    this.container = container;
    this.save = save;
    this.onHud = onHud;
    this.onPopup = onPopup;
    this.onFx = onFx;

    this.renderer = createGameRenderer();
    this.renderer.setSize(container.clientWidth || 393, container.clientHeight || 852);
    this.renderer.getSize(this.viewport);
    container.appendChild(this.renderer.domElement);
    this.canvasLeft = container.getBoundingClientRect().left;
    this.fpsLabel.className = 'fps-label';
    this.fpsLabel.hidden = true;
    document.querySelector('#hud-top .buff-row')!.appendChild(this.fpsLabel);

    this.scene = new BattleScene();
    this.scene.background = new THREE.Color(0x221f1c);
    this.scene.fog = new THREE.FogExp2(0x25211e, 0.0105);

    const w = container.clientWidth || 393;
    const h = container.clientHeight || 852;
    // A wide window sees the foot of the sky beside the canyon, which lies further out than a phone ever shows
    this.camera = new THREE.PerspectiveCamera(53, w / h, 0.5, QUALITY.mobile ? 220 : 420);
    this.camera.position.set(0, this.camY, this.camZ);
    this.camera.lookAt(0, CAM_LOOK_Y, CAM_LOOK_Z);

    this.hemi = new THREE.HemisphereLight(0xfff1d6, 0x3b4459, 0.94);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffe9c2, 1.55);
    this.sun.position.set(14, 28, 16);
    this.scene.add(this.sun);

    this.rim = new THREE.DirectionalLight(0x52a8ff, 0.55);
    this.rim.position.set(-16, 12, -20);
    this.scene.add(this.rim);

    this.scene.add(this.groundShadows.strip, this.glow.mesh, this.ghostArmy.mesh);
    this.scene.onBeforeRender = (renderer) => {
      this.glow.sync(this.gates, this.env, this.arrivalEnv);
      this.groundShadows.render(renderer, this.scene, this.camera, this.sun.position, this.hemi.groundColor, this.layout.bridgeWidth);
    };

    this.scene.add(this.stageRoot, this.battlefield.root, this.phoenix.root, this.gateShards.mesh, this.coinShower.mesh, this.graveToll.light);

    this.initPlayerSquad();
    this.scene.add(this.playerRoot);
    this.breaks = new BridgeBreaks(this.breakHost(), this.squadGeometry());
    this.scene.add(this.breaks.root);

    this.defenseLine.root.position.set(0, 0, DEFENSE_LINE_Z);
    this.scene.add(this.defenseLine.root);
    this.scene.add(this.coachMarker.root);

    this.chopperVisual = buildHelicopterModel();
    this.chopperVisual.root.visible = false;
    this.scene.add(this.chopperVisual.root);

    this.tankVisual = buildTankModel();
    this.tankVisual.root.visible = false;
    this.scene.add(this.tankVisual.root);

    this.laserVisual = buildLaserBeamModel();
    this.laserVisual.root.visible = false;
    this.scene.add(this.laserVisual.root);

    this.jetVisual = buildJetModel();
    this.jetVisual.root.visible = false;
    this.scene.add(this.jetVisual.root);

    for (let i = 0; i < 2; i++) {
      const drone = buildDroneModel();
      drone.root.visible = false;
      this.scene.add(drone.root);
      this.droneVisuals.push(drone);
    }

    for (let i = 0; i < AIRSTRIKE_BOMBS; i++) {
      const mesh = buildBombModel();
      mesh.visible = false;
      this.scene.add(mesh);
      this.bombs.push({ mesh, active: false, sx: 0, sy: 0, sz: 0, tx: 0, tz: 0, t: 0, damage: 0 });
    }

    this.scene.add(this.shocks.root, this.lightning.root);

    this.mech = buildWarMechModel();
    this.mech.root.visible = false;
    this.scene.add(this.mech.root);

    this.ion = buildIonBeamModel();
    this.ion.root.visible = false;
    this.scene.add(this.ion.root);

    for (let i = 0; i < MAX_METEORS; i++) {
      const mesh = buildMeteorModel();
      mesh.visible = false;
      this.scene.add(mesh);
      this.meteors.push({ mesh, active: false, sx: 0, sy: 0, sz: 0, tx: 0, tz: 0, t: 0 });
    }

    // GRAND EXPANSION set pieces: all built once here (so warmUpShaders compiles them) and reused
    this.dome = buildAegisDomeModel();
    this.firewall = buildFirewallModel();
    this.scene.add(this.dome.root, this.firewall.root, this.powers.art.root);
    for (let i = 0; i < MAX_ZONES; i++) {
      const visual = buildTerrainZoneModel();
      this.scene.add(visual.mesh);
      this.zones.push({
        active: false,
        kind: 'bloom',
        fromX: 0,
        toX: 0,
        shiftStartZ: 0,
        bossVent: false,
        x: 0,
        z: 0,
        halfW: 1,
        halfL: 1,
        timer: 0,
        erupted: false,
        lastInside: Infinity,
        announced: false,
        visual,
      });
    }
    for (let i = 0; i < 2; i++) {
      const visual = buildShieldPylonModel();
      this.scene.add(visual.root);
      this.pylons.push({ active: false, x: 0, z: PYLON_Z, hp: 1, maxHp: 1, appear: 1, linkTimer: 0, visual });
    }
    sound.setMusicMuted(Boolean(save.musicMuted));

    this.initProjectilePool();
    this.initParticlePool();
    this.shaders = new ShaderRehearsal(this.renderer, this.scene, this.camera);
    this.nextWorld = new WorldStager(this.renderer, this.scene, this.camera, biome => this.warmUpBiome(biome));

    this.loadStage(this.save.selectedStage, false);
    this.refreshCameraTargets(true);
    this.warmUpShaders();

    this.bindInputs();
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.syncCombatAudio);

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  private breakHost(): BreakHost {
    const engine = this;
    return {
      get env() { return engine.env; },
      actors: {
        get gates() { return engine.gates; },
        get barrels() { return engine.barrels; },
        get obstacles() { return engine.obstacles; },
        get kegs() { return engine.kegs; },
        get turrets() { return engine.turrets; },
        get knights() { return engine.knights; },
        get hordes() { return engine.hordes; },
      },
      get squad() { return engine.squadCount; },
      get x() { return engine.playerX; },
      get radius() { return engine.formationRadius; },
      lose: troops => this.loseTroops(0, troops, 'bridge'),
      felled: (count, coins, x, z) => {
        this.kills += count;
        const gold = this.bounty(coins);
        this.runCoins += gold;
        this.addCombo(1);
        if (gold > 0) this.popText(`+${gold.toLocaleString('en-US')}G`, '#ffd84d', x, 2, z);
      },
      release: (kind, actor) => {
        if (kind === 'knights') this.releaseEnemyVisual(actor as KnightEntity);
        else if (kind === 'obstacles') this.releaseObstacleVisual(actor as ObstacleEntity);
        else if (kind === 'kegs') this.releaseKegVisual(actor as KegEntity);
        else if (kind === 'turrets') this.releaseTurretVisual(actor as TurretEntity);
        else {
          const { root } = (actor as GateEntity | BarrelEntity).visual;
          this.stageRoot.remove(root);
          disposeObject3D(root);
        }
      },
      banner: (text, seconds) => {
        this.showBanner(text);
        this.bannerTimer = seconds;
      },
      popup: (text, color, x, y, z) => this.popText(text, color, x, y, z, 'bridge'),
      dust: (x, y, z, amount, speed) => this.spawnBurst(x, y, z, 0x9a8f84, amount, speed),
      shake: strength => {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.shakeStrength = Math.max(this.shakeStrength, strength);
      },
    };
  }

  private squadGeometry() {
    return getEquippedTrooperGeometry(this.save, QUALITY.mobile);
  }

  private initPlayerSquad(): void {
    const geo = this.squadGeometry();
    const make = (g: THREE.BufferGeometry, m: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(g, m, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      return mesh;
    };

    // 4 draw calls for the whole army: armored upper body, legs (2 instances each), rifle, contact shadow.
    // Stride animation runs in the vertex shader so static slot buffers only upload on layout/size changes.
    const armorMat = createTrooperMaterial();
    applySquadAnimShader(armorMat, this.squadAnim, 'body');
    this.armorMat = armorMat;
    const legArmorMat = createTrooperMaterial();
    applySquadAnimShader(legArmorMat, this.squadAnim, 'leg');
    this.legArmorMat = legArmorMat;
    this.rifleMat = createRifleMaterial();
    applySquadAnimShader(this.rifleMat, this.squadAnim, 'body');
    // The squad casts through a 40-triangle stand-in: its real bodies are too detailed to draw twice
    this.soldierBodies = make(geo.body, armorMat, MAX_VISIBLE_SOLDIERS);
    this.soldierLegs = make(geo.leg, legArmorMat, MAX_VISIBLE_SOLDIERS * 2);
    this.soldierRifles = make(geo.rifle, this.rifleMat, MAX_VISIBLE_SOLDIERS);
    // All upper-body accessories use the exact same pose and GPU buffer.
    this.soldierRifles.instanceMatrix = this.soldierBodies.instanceMatrix;
    this.soldierShadows = shadowStandIn(make(getSoldierShadowGeometry(), armorMat, MAX_VISIBLE_SOLDIERS));

    this.regiment = new Regiment(this.soldierBodies, this.squadAnim);
    this.playerRoot.add(this.regiment.root, this.soldierShadows, this.soldierLegs, this.soldierBodies, this.soldierRifles);
    this.turncoats.ranks.wear(getTurnedTrooperGeometry(this.save));
    this.scene.add(this.hordeBatch.root, this.turncoats.ranks.mesh, this.counterBatch.mesh);

    setActiveCounterBatch(this.counterBatch);
    this.squadCounter = createSquadCounterSprite();
    this.squadCounter.sprite.position.set(0, 2.0, 1.8);
    this.playerRoot.add(this.squadCounter.sprite, this.gateWave.mesh);
  }

  private initProjectilePool(): void {
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vz: 0,
        damage: 1,
        kind: 'bullet',
        life: 0,
        aoeRadius: 0,
        flown: 0,
        pierced: [],
        ignore: null,
      });
    }
    this.scene.add(this.tracers.mesh);
  }

  private initParticlePool(): void {
    const { geo, mat } = createDebrisParts();
    this.particleMesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        color: 0xffffff,
        life: 0,
        maxLife: 1,
        gravity: 16,
      });
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);
    this.fxSprites = new FxSprites();
    this.scene.add(this.fxSprites.group);
  }

  private bindInputs(): void {
    const dom = this.renderer.domElement;
    let press: { at: number; x: number; y: number } | null = null;

    // A mouse needs no dragging: the squad goes to whatever part of the bridge the cursor is over.
    const steerWithMouse = (e: PointerEvent) => {
      if (this.intro || this.phase !== 'playing' || this.perkDraft) return;
      if (this.mouseHold > 0) {
        this.mouseHold -= Math.hypot(e.movementX, e.movementY);
        return;
      }
      const across = ((e.clientX - this.canvasLeft) / this.viewport.x) * 2 - 1;
      this.targetX = THREE.MathUtils.clamp(
        across * this.mouseReach * (this.save.steeringSensitivity ?? 1),
        -this.layout.clampX,
        this.layout.clampX
      );
    };

    const onDown = (e: PointerEvent) => {
      sound.unlock();
      if (this.triumph) {
        this.endTriumph();
        return;
      }
      if (this.intro || this.phase !== 'playing' || this.perkDraft) return;
      if (e.pointerType === 'mouse') {
        press = e.button === 0 ? { at: e.timeStamp, x: e.clientX, y: e.clientY } : null;
        return;
      }
      if (this.steeringPointer !== null) return;
      this.steeringPointer = e.pointerId;
      this.lastPointerX = e.clientX;
      dom.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        steerWithMouse(e);
        return;
      }
      if (e.pointerId !== this.steeringPointer || this.phase !== 'playing' || this.perkDraft) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      const width = Math.max(260, this.viewport.x);
      // At the default sensitivity a full-width swipe crosses either bridge layout.
      const sensitivity = (this.layout.bridgeWidth * 1.15 * (this.save.steeringSensitivity ?? 1)) / width;
      this.targetX = THREE.MathUtils.clamp(
        this.targetX + dx * sensitivity,
        -this.layout.clampX,
        this.layout.clampX
      );
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId === this.steeringPointer) this.steeringPointer = null;
      if (e.type !== 'pointerup' || e.pointerType !== 'mouse' || !press) return;
      const clicked = e.timeStamp - press.at < CLICK_MS && Math.hypot(e.clientX - press.x, e.clientY - press.y) < CLICK_PX;
      press = null;
      if (clicked) this.triggerUltimate();
    };

    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('lostpointercapture', onUp);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (this.intro) {
        if ([' ', 'escape', 'enter'].includes(key)) {
          e.preventDefault();
          if (!e.repeat) this.endIntro();
        }
        return;
      }
      this.keys.add(key);
      // Desktop: Space / E fires the ultimate (Space must not also "click" a focused HUD button)
      if (key === ' ' && this.phase === 'playing') e.preventDefault();
      // Desktop: 1 / 2 / 3 pick a perk draft card
      if (this.perkDraft && this.phase === 'playing' && !e.repeat && key >= '1' && key <= '3') {
        const choice = this.perkDraft[Number(key) - 1];
        if (choice) this.pickPerk(choice.id);
        return;
      }
      if ((key === ' ' || key === 'e') && !e.repeat) this.triggerUltimate();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    // Switching windows swallows the key's release, which would leave the squad steering by itself
    window.addEventListener('blur', () => this.keys.clear());
  }

  handleResize = (): void => {
    const w = this.container.clientWidth || 393;
    const h = this.container.clientHeight || 852;
    this.camera.aspect = w / h;
    this.renderer.setSize(w, h);
    this.viewport.set(w, h);
    this.canvasLeft = this.container.getBoundingClientRect().left;
    this.stillFrame = false;
    this.refreshCameraTargets(true);
  };

  // Keep the defense line and the rear rank visible above the phone's bottom inset.
  private get bridgeLookZ(): number {
    return CAM_LOOK_Z + (this.isTutorial || this.isGateTrial ? 3 : 0);
  }

  /**
   * Picks camera height / distance for the current bridge width and solves the FOV so the whole deck,
   * every lane and BOTH curbs stay on screen at the squad's row, even on 360-393px portrait phones.
   */
  private refreshCameraTargets(snap: boolean): void {
    // Size of the last resize: asking the DOM mid-run forces a layout
    const { x: w, y: h } = this.viewport;
    const aspect = w / h;
    const three = this.layout.laneCount === 3;

    this.camTargetY = three ? 19.5 : 16.2;
    this.camTargetZ = three ? 18.2 : 15.2;
    this.camFollow = three ? 0.06 : 0.1;

    const dy = CAM_LOOK_Y - this.camTargetY;
    const dz = this.bridgeLookZ - this.camTargetZ;
    const len = Math.hypot(dy, dz);
    // View-space depth of the squad row at (0, 0, 0)
    const depth = (-this.camTargetY * dy - this.camTargetZ * dz) / len;
    const needHalfWidth = this.layout.bridgeWidth / 2 + 0.6 + this.layout.clampX * this.camFollow;
    const fitFov = THREE.MathUtils.radToDeg(2 * Math.atan(needHalfWidth / (depth * Math.min(aspect, FRAMED_ASPECT))));
    this.camTargetFov = THREE.MathUtils.clamp(fitFov, 45, 70);
    // The camera trails the squad sideways while looking back at the centre line. Undo that shift, so the
    // squad settles exactly under the cursor.
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(this.camTargetFov / 2)) * aspect * depth;
    this.mouseReach = halfWidth / (1 - this.camFollow * (1 - (0.65 * depth) / len));

    if (snap) {
      this.camY = this.camTargetY;
      this.camZ = this.camTargetZ;
      this.camFov = this.camTargetFov;
      this.camera.fov = this.camFov;
    }
    this.camera.updateProjectionMatrix();
  }

  /** Swaps bridge deck, chasm, scenery, fog and lighting whenever the biome or lane count changes. */
  private applyEnvironment(biome: BiomeId, laneCount: 2 | 3, course?: Crossing): boolean {
    if (!this.arrivalEnv && !course && this.env && this.env.biome === biome && this.env.laneCount === laneCount) return false;
    const outgoing = this.env;
    this.battlefield.reset();
    this.env = (course ? null : this.nextWorld.take(biome, laneCount)) ?? buildBridgeEnvironment(biome, laneCount, course ? {from: -48, to: CROSSING_BORDER, fadeIntoNext: true} : undefined);
    this.arrivalEnv = course ? buildBridgeEnvironment(course.destination.biome, laneCount, {
      from: CROSSING_BORDER, to: course.length + 108, fork: course.guardedSide, treasury: course.biome === course.destination.biome,
    }) : null;
    if (this.arrivalEnv) {
      this.env.root.add(this.arrivalEnv.root);
      const sky = this.arrivalEnv.sky;
      sky.material.transparent = true;
      sky.material.depthWrite = false;
      sky.material.opacity = 0;
      this.arrivalEnv.motes.material.uniforms.strength.value = 0;
      sky.renderOrder = -10;
    }
    this.scene.add(this.env.root);
    if (outgoing) {
      // Compile before letting go of the old world, or the shaders both share are deleted and built again
      this.renderer.compile(this.env.root, this.camera, this.scene);
      this.scene.remove(outgoing.root);
      disposeObject3D(outgoing.root);
    }

    const theme = this.env.theme;
    (this.scene.background as THREE.Color).setHex(theme.sky);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(theme.fog);
    fog.density = theme.fogDensity;
    this.hemi.color.setHex(theme.hemiSky);
    this.hemi.groundColor.setHex(theme.hemiGround);
    this.hemi.intensity = theme.hemiIntensity;
    this.sun.color.setHex(theme.sun);
    this.sun.intensity = theme.sunIntensity;
    this.rim.color.setHex(theme.rim);
    this.rim.intensity = theme.rimIntensity;

    this.layout = getLaneLayout(laneCount);
    this.defenseLine.setWidth(this.layout.bridgeWidth);
    this.targetX = THREE.MathUtils.clamp(this.targetX, -this.layout.clampX, this.layout.clampX);
    this.playerX = THREE.MathUtils.clamp(this.playerX, -this.layout.clampX, this.layout.clampX);
    this.refreshCameraTargets(false);
    this.warmUpBiome(biome);
    return true;
  }

  /** Each bridge in a world has its own sky and sun angle, while the deck keeps its biome colors. */
  private applyStageSky(): void {
    const theme = this.env.theme;
    const sky = this.scene.background as THREE.Color;
    const fog = this.scene.fog as THREE.FogExp2;
    sky.setHex(theme.sky);
    fog.color.setHex(theme.fog);
    this.sun.position.set(14, 28, 16);
    if ((!this.stage.worldId && !isHoliday(this.stage.id)) || this.contract || this.isEndless || this.isTutorial || this.crossing) return;
    const hour = (this.stage.id - 1) % STAGE_SKIES.length;
    if (hour === 0) return;
    this.tmpColor.setHex((theme.hours ?? STAGE_SKIES)[hour]);
    sky.lerp(this.tmpColor, 0.48);
    fog.color.lerp(this.tmpColor, 0.24);
    this.sun.position.set(20 * Math.cos(hour * Math.PI / 6), 14 + 12 * Math.sin(hour * Math.PI / 6), 16);
  }

  /**
   * Compiles every shader the game can show while the title screen is still up.
   *
   * WebGL compiles a shader program the first time something using it is drawn, and on a phone that
   * stalls the frame: the first knight, the first keg blast, the first Titanfall each cost a visible
   * hitch right when the screen got busy. One of everything is built here, compiled up front and then
   * kept (never drawn, never freed) so those programs also survive the moments when the last enemy of
   * a kind dies and its materials are disposed.
   */
  private warmUpShaders(): void {
    setActiveCounterBatch(null);
    const warm = new THREE.Group();
    const archetypes: EnemyArchetype[] = ['knight', 'shieldbearer', 'charger', 'bombardier', 'necromancer', 'sawblade'];
    for (const archetype of archetypes) warm.add(buildEnemyModel(archetype, 1).root);
    warm.add(buildEnemyModel('knight', 1, 1.5, { isBoss: true, biome: this.env.biome }).root);
    warm.add(buildBarrelBarricade(1, 'helicopter').root, buildBarrelBarricade(1, 'minigun').root);
    warm.add(buildGateModel('add', 1, 3.9, true).root, buildGateModel('add', 5, 3.9, false, true, true).root);
    warm.add(buildGreedGate({ kind: 'greed', times: 3, cap: GREED.troopCap }, 3.4).root, this.curseCrown.clone());
    warm.add(buildNukeKegModel(1).root, buildTeslaTurretModel(1).root);
    warm.add(buildMortarHazardModel().root, buildMortarHazardModel('plasma').root, buildMortarHazardModel('grave').root);
    warm.add(new SquadTrail('standard').root, new GearGlints().root);
    // Endless changes worlds mid-run, and visits them all.
    warm.add(buildEnvironmentStandIns(ENDLESS_BIOMES));
    for (const biome of ENDLESS_BIOMES) this.warmedBiomes.add(biome);
    setActiveCounterBatch(this.counterBatch);

    // Pre-upload static shared textures (GLB skins, digits, weapon pills, FX, keg/obstacle decals) before run start.
    const upload = (tex: THREE.Texture) => this.renderer.initTexture(tex);
    const uploadTree = (root: THREE.Object3D) => {
      root.traverse((child) => {
        const mat = (child as { material?: THREE.Material | THREE.Material[] }).material;
        if (!mat) return;
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          const map = (m as { map?: THREE.Texture | null }).map;
          if (map && map.image) upload(map);
        }
      });
    };
    initPreloadedModelTextures(upload);
    upload(getDigitStripTexture());
    prewarmRewardLabelTextures(upload);
    uploadTree(this.scene);
    uploadTree(warm);
    // Everything already in the scene (squad, horde batch, vehicles, mech, FX pools), then the stand-ins
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(warm, this.camera, this.scene);
    this.groundShadows.warmUp(this.renderer);
    this.shaderKeepers.push(warm);
  }

  /** Pre-draws and GPU-uploads every texture this stage can display before frame 0 renders. */
  private prewarmStageAssets(): void {
    const upload = (tex: THREE.Texture) => this.renderer.initTexture(tex);
    const uploadEnv = (env: BridgeEnvironment) => {
      upload(env.bridgeTexture);
      upload(env.chasmTexture);
      if (env.sky.material.map) upload(env.sky.material.map);
    };
    uploadEnv(this.env);
    if (this.arrivalEnv) uploadEnv(this.arrivalEnv);
    this.trailVisual?.initTextures(upload);
    this.gearGlints?.initTextures(upload);

    const layout = getLaneLayout(this.stage.laneCount);
    const jackpot = this.jackpotGold();
    const seenMystery = new Set<string>();
    const seenShootable = new Set<string>();

    const prewarmGate = (spec: GateSpec, width: number, moving: boolean) => {
      if (spec.greed) upload(buildGreedGate({ kind: 'greed', times: spec.value, cap: this.greedCap }, width).texture);
      if (spec.greed || spec.cashOut) return;
      const compact = Boolean(spec.compact);
      const height = compact ? 1.75 : 2.85;
      const { w, h } = gateCanvasSize(compact, width / height);
      if (spec.op === 'mystery') {
        const key = `${w}x${h}${moving ? 'm' : ''}`;
        if (!seenMystery.has(key)) {
          seenMystery.add(key);
          prewarmMysteryTextures(w, h, moving, upload, jackpot);
        }
        return;
      }
      if (spec.shootable && spec.op === 'add') {
        const key = `${w}x${h}/${compact ? 1 : 0}/${moving ? 1 : 0}`;
        if (!seenShootable.has(key)) {
          seenShootable.add(key);
          prewarmShootableBackdrops(w, h, compact, moving, upload);
        }
        return;
      }
      if (spec.op === 'damage' || spec.op === 'firerate') {
        // Pre-warm the small discrete roll range so randomized damage/firerate signs never miss cache
        const steps = Math.max(0, Math.floor((spec.value - 15) / 5));
        for (let k = -steps; k <= steps; k++) {
          const { texture } = createGateTexture(spec.op, spec.value + 5 * k, { compact, moving, aspect: width / height });
          upload(texture);
        }
        return;
      }
      const { texture } = createGateTexture(spec.op, spec.value, { compact, moving, aspect: width / height });
      upload(texture);
    };

    // Group moving rows just like spawnGateRows so pre-warmed canvas dimensions match 1:1
    const movingRows = new Map<number, GateSpec[]>();
    for (const spec of this.stage.gates) {
      if (!spec.moving) {
        const width = spec.width ?? (layout.laneCount === 3 ? 3.5 : spec.lane === 'center' ? 7.6 : 3.9);
        prewarmGate(spec, width, false);
        continue;
      }
      const key = Math.round(spec.z * 10);
      const row = movingRows.get(key);
      if (row) row.push(spec);
      else movingRows.set(key, [spec]);
    }
    for (const row of movingRows.values()) {
      const n = row.length;
      if (n === 1) {
        const spec = row[0];
        const width = spec.width ?? (layout.laneCount === 3 ? 3.6 : 3.4);
        prewarmGate(spec, width, true);
      } else {
        const width = n === 2 ? (layout.laneCount === 3 ? 3.4 : 2.9) : 3.0;
        for (const spec of row) prewarmGate(spec, width, true);
      }
    }

    if (this.isEndless) {
      // Endless streams unknown future chunks; pre-warm common shootable & mystery sizes up front
      for (const width of [3.5, 3.9, 3.4, 2.9]) {
        const { w, h } = gateCanvasSize(false, width / 2.85);
        prewarmShootableBackdrops(w, h, false, false, upload);
        prewarmMysteryTextures(w, h, false, upload, jackpot);
      }
      if (this.endlessRun.mode !== 'daily') for (const width of [3.4, 3.6]) prewarmGate({ z: 0, lane: 'left', op: 'mul', value: 3, greed: true }, width, false);
    }
  }

  /** Same idea for the per-biome lane blocker, whose materials only exist once a biome is loaded. */
  private warmUpBiome(biome: BiomeId): void {
    if (this.warmedBiomes.has(biome)) return;
    this.warmedBiomes.add(biome);
    const standIns = buildEnvironmentStandIns([biome]);
    standIns.traverse((child) => {
      const mat = (child as { material?: THREE.Material | THREE.Material[] }).material;
      if (!mat) return;
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        const map = (m as { map?: THREE.Texture | null }).map;
        if (map && map.image) this.renderer.initTexture(map);
      }
    });
    this.renderer.compile(standIns, this.camera, this.scene);
    this.shaderKeepers.push(standIns);
  }

  private unlockSignature(): string {
    return [...getUnlockedWeapons(this.save)].sort().join(',');
  }

  /** Renderer numbers for diagnostics (last frame's draw calls and triangles, current resolution step). */
  renderStats(): { calls: number; triangles: number; pixelRatio: number } {
    const info = this.renderer.info.render;
    return { calls: info.calls, triangles: info.triangles, pixelRatio: this.renderer.getPixelRatio() };
  }

  /** The WebGL context, for diagnostics to read the GPU name. */
  glContext(): WebGLRenderingContext | WebGL2RenderingContext {
    return this.renderer.getContext();
  }

  /** Called by the UI after any purchase / reset so upgrades and Marketplace unlocks apply at once. */
  setSave(save: SaveData): void {
    this.save = save;
    const geometry = this.squadGeometry();
    this.soldierBodies.geometry = geometry.body;
    this.soldierLegs.geometry = geometry.leg;
    this.soldierRifles.geometry = geometry.rifle;
    const oldTrail = this.trailVisual;
    const oldHelmet = this.trophyVisual;
    this.syncTrophy();
    // A newly selected commander takes the field at once, in any phase
    if (this.applyCommander()) {
      this.ultNext = this.baseUltimate();
      this.updatePlayerSquadVisuals(0);
      if (this.phase !== 'title') this.emitHud();
    } else if (this.trailVisual !== oldTrail || this.trophyVisual !== oldHelmet) {
      this.updatePlayerSquadVisuals(0);
    }
    if (this.phase !== 'title') return;
    const retuned = isHoliday(this.stage.id) && holidayStage(this.stage.id, save) !== this.stage;
    if (retuned || this.unlockSignature() !== this.previewUnlocks) {
      // A weapon was unlocked (or the save was reset): rebuild the title preview so its barrel
      // caches show the rewards they will really drop. A holiday stage is also rebuilt to match new upgrades.
      this.loadStage(this.isEndless ? 99 : this.stage.id, false);
      return;
    }
    this.veterans = veteranGuard(save, this.stage.id);
    this.squadCount = this.crossing?.course.start ?? (getStartingSquad(save) + this.veterans);
    this.updatePlayerSquadVisuals(0);
    this.emitHud();
  }

  // -------------------------------------------------------------------------
  // Stage loading & streaming
  // -------------------------------------------------------------------------

  loadStage(stageId: number, startPlaying: boolean, orderedReward: CacheReward | null = null, introduceWorld = false): void {
    this.clearStage();
    this.steeringPointer = null;
    this.isEndless = stageId === 99;
    // Separate course drops and terrain from frame-dependent combat and particle randomness.
    this.lootRandom = Math.random;
    this.terrainRandom = this.isEndless ? seededRandom(this.endlessRun.seed ^ 0x5a4f4e45) : Math.random;
    this.isTutorial = stageId === TUTORIAL_STAGE_ID;
    this.contract = CONTRACTS.find(c => c.id === stageId && this.save.contracts?.includes(c.trophy));
    this.orderedReward = orderedReward;
    const course = crossingById(stageId);
    this.crossing = course ? new CrossingBattle(course) : null;
    this.stage = this.isEndless
      ? createEndlessBaseStage()
      : this.isTutorial
        ? TUTORIAL_STAGE
        : stageId === LINKED_GATE_TRIAL.id ? LINKED_GATE_TRIAL : course ?? holidayStage(stageId, this.save) ?? STAGES.find((s) => s.id === stageId) ?? STAGES[0];

    this.squadLayoutSlots = 0;
    this.soldierOffsets = this.isGateTrial ? this.trialFormation : this.standardFormation;

    if (this.contract) {
      const source = STAGES[this.contract.stage - 1];
      const boss = source.knights.find(k => k.isBoss && !k.isMidBoss)!;
      // Short contracts have no squad-building approach. Early-world slams leave room for a recovery.
      const slamPercent = [0.14, 0.17, 0.20][(source.worldId ?? 1) - 1] ?? boss.slamPercent;
      this.stage = { ...source, id: this.contract.id, name: this.contract.boss, length: 100, clearBonusCoins: 0,
        gates: [], hordes: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [],
        knights: [{...boss, z: 55, hp: this.contract.hp, slamPercent, coinReward: 0}] };
    }
    const biome = this.isEndless ? getEndlessBiome(this.endlessRun.firstWave) : this.stage.biome;
    const laneCount = this.isEndless ? getEndlessLaneCount(this.endlessRun.firstWave) : this.stage.laneCount;
    if (!this.applyEnvironment(biome, laneCount, course)) {
      this.battlefield.reset();
      this.refreshCameraTargets(false);
    }
    this.nextWorld.clear();
    this.graveToll.hide();
    for (const span of this.env.propChunks) {
      span.reset();
      span.scale.x = 1;
    }
    this.playerRoot.position.z = 0;
    this.squadCounter.sprite.position.z = 1.8;
    this.squadCounter.sprite.visible = this.defenseLine.root.visible = true;
    this.applyStageSky();
    this.playerRoot.scale.setScalar(course ? CROSSING_SQUAD_SCALE : 1);
    this.spawnLaneCount = laneCount;

    this.distance = 0;
    this.ghosts.start(startPlaying && this.isEndless ? this.endlessRun.day : null);
    this.retreatFraming = 0;
    this.playerX = laneCount === 2 && (this.stage.id === 1 || this.isEndless) ? 2.0 : 0;
    if (this.isGateTrial) this.playerX = -3.15;
    this.targetX = this.playerX;
    this.idleAnchorX = this.playerX;
    this.idleTimer = 0;
    this.bossReliefTime = 0;
    this.crowns = 0;
    this.crownHintShown = false;
    this.crownGates = crownRoute(this.stage);
    this.stage = this.breaks.load(this.stage);
    this.breaks.dress(this.squadGeometry());
    this.veterans = veteranGuard(this.save, this.stage.id);
    this.squadCount = course?.start ?? (this.isTutorial ? 10 : getStartingSquad(this.save) + this.veterans);
    this.stillFrame = false;
    this.fpsLabel.textContent = '';
    this.resolution.reset(this.renderer);
    if (this.isEndless && this.endlessRun.mode === 'veteran') this.squadCount += VETERAN_START_REINFORCEMENTS;
    this.runCoins = 0;
    this.kills = 0;
    this.losses.reset();
    this.greed.reset();
    this.coinShower.reset();
    this.curseCrown.removeFromParent();
    this.turncoats.reset(!!this.stage.turncoats && !this.isEndless && !course, this.contract ? CONTRACT_FALLEN : 0,
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (this.stage.turncoats) this.turncoats.ranks.wear(getTurnedTrooperGeometry(this.save));
    this.fireRateBonus = 1;
    this.damageBonus = 1;
    this.victoryTimer = -1;
    this.breachFlash = 0;
    this.squadAdvancing = false;
    this.strideBlend = 0;

    this.clearPickup();

    this.cascadeStreakTotal = 0;
    this.cascadeStreakTimer = 0;

    // Boot Camp state
    this.coachCard = null;
    this.coachMarker.root.visible = false;
    this.tutorialUltGranted = false;
    this.tutorialUltUsed = false;
    this.tutorialUltWait = 0;
    this.tutorialFloorCooldown = 0;
    this.graduationBonus = 0;

    // CRAZY EXPANSION state (every run starts with 40% of the OVERDRIVE meter already banked;
    // Boot Camp starts empty and hands over a full meter in its final lesson)
    this.overdrive = this.isTutorial ? 0 : 40;
    this.overdriveRate = 1;
    this.usedBulletTime = false;
    this.overdriveAnnounced = false;
    this.applyCommander();
    this.ultNext = this.baseUltimate();
    this.resetExpansionState();
    this.mechState = 'idle';
    this.mechTime = 0;
    this.mech.root.visible = false;
    for (const t of this.mech.thrusters) t.visible = false;
    this.ionState = 'idle';
    this.ion.root.visible = false;
    this.ionHit.clear();
    this.titanBlend = 0;
    this.mysterySpawned = 0;
    this.cachesSpawned = 0;
    this.airstrikeBank = 0;
    this.previewUnlocks = this.unlockSignature();
    this.combo = 0;
    this.comboTimer = 0;
    this.comboTier = 0;
    this.feverTime = 0;
    this.finisher = null;
    this.camPunch = 0;
    this.frameScroll = 0;
    this.lightning.clear();
    this.shocks.clear();
    this.cursorKegs = 0;
    this.cursorTurrets = 0;
    const stageHordeHp = this.stage.hordes.map((h) => h.hpPerEnemy).sort((a, b) => a - b);
    this.refHordeHp = stageHordeHp.length > 0 ? stageHordeHp[Math.floor(stageHordeHp.length / 2)] : 22;

    this.bannerText = null;
    this.bannerTimer = 0;
    this.fireAccumulator = 0;
    this.endlessNextWave = this.endlessRun.firstWave;
    this.endlessSpawnedZ = 0;
    this.endlessCurrentWave = this.endlessRun.firstWave;
    this.endlessChunks = [];
    this.endlessSpawning = null;
    this.endlessEnvCheck = false;
    this.cleanupTimer = 0;
    this.cursorGates = 0;
    this.cursorKnights = 0;
    this.cursorBarrels = 0;
    this.cursorHordes = 0;
    this.cursorObstacles = 0;

    // Reset pools & hide stale instances immediately (nothing is drawn while `count` is 0)
    for (let i = 0; i < MAX_PROJECTILES; i++) this.projectiles[i].active = false;
    this.tracers.clear();
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
    this.particleMesh.count = 0;
    this.fxSprites.reset();

    if (this.stage.colossus && !this.colossus) {
      this.colossus = new Colossus(this.colossusHost());
      const { rig, marks } = this.colossus;
      this.scene.add(rig.mesh, marks.mesh);
      this.renderer.compile(this.scene, this.camera);
      // An empty stand-in tells the rehearsal below there is something new to draw before play starts
      this.shaderKeepers.push(new THREE.Group());
    }
    this.colossus?.load(this.stage, mobHealth);

    this.spawnInstant = true;
    if (this.isGateTrial) {
      this.gateDefense = new GateDefense(this.squadDps(), this.squadCount);
      this.gateDefense.frameBasin(this.env.propChunks, this.env.chunkLength, this.layout.bridgeWidth);
      this.stageRoot.add(this.gateDefense.root);
    }
    if (this.crossing) this.stageRoot.add(this.crossing.root);
    if (this.isEndless) {
      // Stream the first chunks ahead (infinite streaming continues as distance grows!)
      this.campaignGoal = 1;
      this.refHordeHp = Math.round(24 * getEndlessThreat(this.endlessDifficultyWave));
      this.streamEndlessChunks();
    } else if (this.isGateTrial) {
      this.campaignGoal = 1;
    } else {
      // The FINAL boss (mid-bosses are waypoints, not the goal)
      const bossSpec = this.stage.knights.find((k) => k.isBoss && !k.isMidBoss);
      // The boss anchors 14m ahead of the squad: that is where the run's progress bar tops out
      this.campaignGoal = bossSpec ? Math.max(1, bossSpec.z - 14) : this.stage.length;
      for (const hz of this.stage.hazards) this.queueHazard(hz);
      this.streamCampaignEntities();

      this.finishLineGroup = buildCastleFinish(this.layout.bridgeWidth, course?.destination.biome ?? this.stage.biome);
      this.finishLineGroup.position.set(0, 0, -(this.stage.length + (course ? 7 : -2)));
      this.stageRoot.add(this.finishLineGroup);
    }
    this.spawnInstant = false;

    this.syncTrophy();
    try {
      this.prewarmStageAssets();
    } catch { /* Prewarming is best-effort; never block stage or title transitions. */ }
    this.phase = startPlaying ? 'playing' : 'title';
    this.cullDistantEntities();
    this.updatePlayerSquadVisuals(0);
    const opening = introduceWorld && WORLDS.find(w => w.stageIds[0] === stageId);
    if (opening && !clearedStage(this.save, stageId) && !this.watchedOpenings.has(stageId)
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.watchedOpenings.add(stageId);
      this.keys.clear();
      this.refreshCameraTargets(true);
      this.intro = new WorldIntro(opening, this.endIntro, this.env);
      // The giant is never in the opening shot, so its first draw has to happen here
      if (this.stage.colossus) this.shaders.run(this.shaderKeepers);
      else this.shaders.link();
      this.syncCombatAudio();
      return; // Start the HUD and run timer once the player has control.
    }
    if (startPlaying) {
      // Pay for first draws here, inside the tap, instead of on the first moving frame
      this.hordeBatch.sync(this.hordes, this.animTime, -36, 0);
      this.counterBatch.sync(this.scene);
      this.shaders.run(this.shaderKeepers);
    }
    this.emitHud();
  }

  /** Spawns campaign entities as they come within SPAWN_AHEAD metres (keeps long stages cheap on phones). */
  private streamCampaignEntities(): void {
    const horizon = this.distance + SPAWN_AHEAD;
    const s = this.stage;
    this.spawnLaneCount = s.laneCount;

    if (this.cursorGates < s.gates.length && s.gates[this.cursorGates].z <= horizon) {
      const batch: GateSpec[] = [];
      // Pull whole rows together so moving gate rows that share a z stay grouped
      while (this.cursorGates < s.gates.length && s.gates[this.cursorGates].z <= horizon + 0.5) {
        batch.push(s.gates[this.cursorGates++]);
      }
      this.spawnGateRows(batch, this.distance);
    }
    while (this.cursorKnights < s.knights.length && s.knights[this.cursorKnights].z <= horizon) {
      if (this.colossus?.owns(s.knights[this.cursorKnights])) {
        if (!this.colossus.arrives(this.distance)) break;
        this.cursorKnights++;
        this.colossus.arrive();
        continue;
      }
      this.spawnKnightEntity(s.knights[this.cursorKnights++], this.distance);
    }
    while (this.cursorBarrels < s.barrels.length && s.barrels[this.cursorBarrels].z <= horizon) {
      this.spawnBarrelEntity(s.barrels[this.cursorBarrels++], this.distance);
    }
    while (this.cursorHordes < s.hordes.length && s.hordes[this.cursorHordes].z <= horizon) {
      this.spawnHordeEntity(s.hordes[this.cursorHordes++], this.distance);
    }
    while (this.cursorObstacles < s.obstacles.length && s.obstacles[this.cursorObstacles].z <= horizon) {
      this.spawnObstacleEntity(s.obstacles[this.cursorObstacles++], this.distance);
    }
    while (this.cursorKegs < s.kegs.length && s.kegs[this.cursorKegs].z <= horizon) {
      this.spawnKegEntity(s.kegs[this.cursorKegs++], this.distance);
    }
    while (this.cursorTurrets < s.turrets.length && s.turrets[this.cursorTurrets].z <= horizon) {
      this.spawnTurretEntity(s.turrets[this.cursorTurrets++], this.distance);
    }
  }

  private isBossAlive(): boolean {
    return this.knights.some((k) => k.isBoss && !k.dead);
  }

  /**
   * Endless streaming. While any boss is alive NOTHING from the next chunk is spawned, so gates and
   * weapon caches can never float behind a boss. Boss chunks also end with a 50m empty arena.
   */
  private streamEndlessChunks(): void {
    do {
      if (!this.endlessSpawning) {
        if (this.finisher || this.endlessEnvCheck || this.isBossAlive() || this.endlessSpawnedZ - this.distance >= SPAWN_AHEAD) return;
        this.endlessSpawning = this.spawnEndlessChunk();
      }
      if (this.endlessSpawning.next().done) this.endlessSpawning = null;
    } while (this.spawnInstant);
  }

  /**
   * Places one wave. Each `yield` waits for the next frame: a whole wave at once is a visible hitch, and at
   * SPAWN_AHEAD metres nobody sees it arrive in pieces. The order is fixed, so seeded loot stays the same.
   */
  private *spawnEndlessChunk(): Generator<void, void, void> {
    const difficultyWave = getEndlessDifficultyWave(this.endlessNextWave, this.endlessRun.mode);
    const chunk = createEndlessChunk(this.endlessNextWave, this.endlessSpawnedZ, this.endlessRun.seed, difficultyWave);
    this.lootRandom = seededRandom(this.endlessRun.seed ^ Math.imul(chunk.wave, 0x43414349));
    this.spawnLaneCount = chunk.laneCount;
    yield;
    // Still gates one by one, then each moving row whole: the order spawnGateRows gives the full list
    const rows = new Map<number, GateSpec[]>();
    for (const gate of chunk.gates) {
      if (!gate.moving) {
        this.spawnGateRows([gate], this.distance);
        yield;
        continue;
      }
      const key = Math.round(gate.z * 10);
      const row = rows.get(key);
      if (row) row.push(gate);
      else rows.set(key, [gate]);
    }
    for (const row of rows.values()) { this.spawnGateRows(row, this.distance); yield; }
    if (this.endlessRun.mode !== 'daily') {
      this.spawnGateRows(endlessGreedGates(chunk, this.endlessRun.seed), this.distance);
      yield;
    }
    for (const k of chunk.knights) { this.spawnKnightEntity(k, this.distance); yield; }
    for (const b of chunk.barrels) { this.spawnBarrelEntity(b, this.distance); yield; }
    for (const h of chunk.hordes) { this.spawnHordeEntity(h, this.distance); yield; }
    for (const o of chunk.obstacles) { this.spawnObstacleEntity(o, this.distance); yield; }
    for (const kg of chunk.kegs) { this.spawnKegEntity(kg, this.distance); yield; }
    for (const t of chunk.turrets) { this.spawnTurretEntity(t, this.distance); yield; }
    for (const hz of chunk.hazards) this.queueHazard(hz);

    this.endlessChunks.push({ wave: chunk.wave, startZ: chunk.startZ, length: chunk.length });
    if (this.endlessChunks.length > 6) this.endlessChunks.shift();
    this.endlessSpawnedZ += chunk.length;
    this.endlessNextWave += 1;
  }

  private currentEndlessChunk(): { wave: number; startZ: number; length: number } | null {
    let current: { wave: number; startZ: number; length: number } | null = null;
    for (const c of this.endlessChunks) {
      if (c.startZ <= this.distance) current = c;
    }
    return current;
  }

  private spawnGateRows(specs: GateSpec[], currentDistance: number): void {
    const layout = getLaneLayout(this.spawnLaneCount);
    const edge = layout.bridgeWidth / 2;
    const movingRows = new Map<number, GateSpec[]>();

    for (const spec of specs) {
      if (!spec.moving) {
        const width = spec.width ?? (layout.laneCount === 3 ? 3.5 : spec.lane === 'center' ? 7.6 : 3.9);
        this.spawnGateEntity(spec, currentDistance, laneToX(spec.lane, layout.laneCount), width, 0, 0);
        continue;
      }
      const key = Math.round(spec.z * 10);
      const row = movingRows.get(key);
      if (row) row.push(spec);
      else movingRows.set(key, [spec]);
    }

    for (const row of movingRows.values()) {
      row.sort((a, b) => LANE_ORDER[a.lane] - LANE_ORDER[b.lane]);
      const n = row.length;
      if (n === 1) {
        // Solo gate sweeps the full width of the bridge
        const spec = row[0];
        const width = spec.width ?? (layout.laneCount === 3 ? 3.6 : 3.4);
        const amp = Math.max(0, edge - 0.3 - width / 2);
        const phase = spec.lane === 'left' ? -Math.PI / 2 : spec.lane === 'right' ? Math.PI / 2 : 0;
        this.spawnGateEntity(spec, currentDistance, 0, width, amp, phase);
      } else {
        // 2-3 gates slide together as one rigid row
        const width = n === 2 ? (layout.laneCount === 3 ? 3.4 : 2.9) : 3.0;
        const gap = 0.12;
        const total = n * width + (n - 1) * gap;
        const amp = Math.max(0, edge - 0.3 - total / 2);
        row.forEach((spec, i) => {
          const baseX = -total / 2 + width / 2 + i * (width + gap);
          this.spawnGateEntity(spec, currentDistance, baseX, width, amp, 0);
        });
      }
    }
  }

  private spawnGateEntity(
    spec: GateSpec,
    currentDistance: number,
    baseX: number,
    width: number,
    moveAmp: number,
    movePhase: number
  ): void {
    const compact = Boolean(spec.compact);
    const shootable = Boolean(spec.shootable);
    const moving = Boolean(spec.moving) && moveAmp > 0;
    const maxValue = spec.maxValue ?? 10;
    let value = spec.value;
    if (spec.op === 'damage' || spec.op === 'firerate') {
      // Roll once for both the sign and the reward, centered on the stage's authored bonus.
      const steps = Math.max(0, Math.floor((value - 15) / 5));
      value += 5 * (Math.floor(this.lootRandom() * (2 * steps + 1)) - steps);
    }
    const visual = spec.greed ? buildGreedGate({ kind: 'greed', times: spec.value, cap: this.greedCap }, width)
      : spec.cashOut ? buildGreedGate({ kind: 'cashOut', gold: this.greed.cashValue(this.greedStake()) }, width)
        : buildGateModel(spec.op, value, width, compact, shootable, moving);
    const z = -(spec.z - currentDistance);
    visual.root.position.set(baseX, 0, z);
    if (this.crossing && spec.z === FORK.reward && Math.sign(baseX) === this.crossing.fork.guarded) {
      visual.frameMat.color.setHex(0xffc235);
      visual.frameMat.emissive.setHex(0xff8118);
      visual.frameMat.emissiveIntensity = 1.2;
    }
    if (compact) visual.root.scale.y = this.cascadeHeight(z);
    this.stageRoot.add(visual.root);

    const crowned = this.crownGates.has(spec);
    if (crowned) visual.root.add(gateCrown());
    const gate: GateEntity = {
      crowned,
      greed: Boolean(spec.greed),
      cashOut: Boolean(spec.cashOut),
      rowZ: spec.z,
      pickupFlash: 0,
      z,
      x: baseX,
      baseX,
      width,
      op: spec.op,
      value,
      maxValue,
      compact,
      shootable,
      hitsPerStep: spec.hitsPerStep ?? 24,
      damageAccum: 0,
      triggered: false,
      flashTimer: 0,
      moving,
      moveAmp,
      moveSpeed: spec.moveSpeed ?? 1.5,
      movePhase,
      appear: this.spawnInstant ? 1 : 0,
      mysteryForce: spec.mystery ?? null,
      mysteryPrize: 0,
      mysteryLocked: false,
      rollAccum: 0,
      rollCooldown: 0,
      rollFlash: 0,
      visual,
    };
    if (spec.op === 'mystery') this.initMysteryGate(gate);
    if (this.gateDormant(gate)) visual.root.visible = false;
    this.positionMovingGate(gate);
    this.gates.push(gate);
  }

  /**
   * `?` gates always show a real prize. A gate with a forced prize is LOCKED on it (Boot Camp, the
   * full-deck freebies of Stage 1 and Endless Wave 1); every other gate starts on a rotating prize
   * and rolls to the next one when the squad shoots it.
   */
  private initMysteryGate(gate: GateEntity): void {
    if (gate.mysteryForce) {
      gate.mysteryLocked = true;
      gate.mysteryPrize = MYSTERY_PRIZES.indexOf(gate.mysteryForce);
    } else {
      const start = MYSTERY_START_PRIZES[(this.mysterySpawned + this.stage.id) % MYSTERY_START_PRIZES.length];
      gate.mysteryPrize = MYSTERY_PRIZES.indexOf(start);
    }
    this.mysterySpawned += 1;
    this.showMysteryPrize(gate);
  }

  private gateDormant(gate: GateEntity): boolean {
    return gate.cashOut && this.greed.stacks === 0;
  }

  private get greedCap(): number {
    return this.isEndless ? GREED.endlessCap : GREED.troopCap;
  }

  /** What a greed jackpot is measured in. Follows the boss at the end of the cycle, so the offer holds still. */
  private greedStake(): number {
    if (!this.isEndless) return this.jackpotGold();
    return 75 + Math.ceil(this.endlessCurrentWave / 3) * 90;
  }

  /** Brings the next boss and any cash-out gate in line with the gates taken so far. */
  private syncCurse(): void {
    for (const gate of this.gates) {
      if (gate.cashOut && !gate.triggered) gate.visual.refresh(gate.op, this.greed.cashValue(this.greedStake()));
    }
    let next: KnightEntity | null = null;
    for (const k of this.knights) if (k.isBoss && !k.dead && !k.bossArrived && (!next || k.z > next.z)) next = k;
    if (!next || next.curse === this.greed.stacks) return;
    curseBoss(next, next.spec, this.greed.stacks);
    this.curseCrown.removeFromParent();
    // The giant has no helmet to crown: its banner says it instead
    if (!next.curse || next.giant !== undefined) return;
    // Worn on the torso group, which holds the head, so it nods and leans with the boss
    const { torso } = next.visual;
    this.curseCrown.position.y = helmetTop(torso) - 0.95;
    torso.add(this.curseCrown);
  }

  private claimGreed(gate: GateEntity): void {
    this.gateWave.collect(true, this.animTime);
    this.gateShards.open(gate.x, gate.width, true);
    if (gate.greed) {
      const gained = this.greed.take(this.squadCount, gate.value, this.greedCap);
      this.squadCount += gained;
      sound.playGateCue('big', 'latch');
      sound.playMaceSlam(true);
      this.onFx('flash-gold');
      this.shakeStrength = Math.max(this.shakeStrength, 0.42);
      this.spawnBurst(gate.x, 1.6, 0, 0xffb52e, 18, 7);
      this.spawnBurst(gate.x, 2.8, 0, 0xff2d3c, 10, 5);
      this.popText(`+${gained} TROOPS`, '#ffd35c', gate.x, 1.9, 0);
      this.showBanner(`GREED! NEXT BOSS ×${this.greed.multiplier} · JACKPOT ${this.greed.prize(this.greedStake()).toLocaleString('en-US')} G`);
    } else {
      const { troops, gold } = this.greed.cashOut(this.squadCount, this.greedStake());
      this.squadCount -= troops;
      this.runCoins += gold;
      sound.playJackpot();
      this.onFx('flash-gold');
      this.coinShower.burst(gate.x, -2);
      this.popText(`+${gold.toLocaleString('en-US')} G`, '#ffd84d', gate.x, 2.2, 0, 'jackpot');
      this.showBanner(`CURSE LIFTED · ${troops} TROOPS PAID OFF`);
    }
    this.syncCurse();
    this.emitHud();
  }

  /** The boss everyone was warned about is down. Call for any boss, cursed or not. */
  private payGreedJackpot(x: number, z: number, midBoss: boolean): void {
    if (!this.greed.stacks || this.squadCount <= 0) return;
    const times = this.greed.multiplier;
    const gold = this.greed.bossDown(this.greedStake(), midBoss);
    this.runCoins += gold;
    this.curseCrown.removeFromParent();
    sound.playJackpot();
    this.onFx('flash-gold');
    this.coinShower.burst(x, z);
    this.shocks.ring(x, z, 13, 0xffd447, 0.8);
    this.spawnBurst(x, 3.4, z, 0xffd447, 26, 11);
    this.popText(`JACKPOT! +${gold.toLocaleString('en-US')} G`, '#ffd84d', this.playerX, 3.4, 0, 'jackpot');
    this.showBanner(`×${times} BOSS BEATEN · JACKPOT +${gold.toLocaleString('en-US')} G`);
  }

  private jackpotGold(): number {
    const reward = this.isEndless ? 75 + this.endlessCurrentWave * 30 : this.stage.clearBonusCoins * 0.45;
    return Math.max(150, Math.round(reward / 25) * 25);
  }

  /** Show the prize this gate would pay if collected now. */
  private showMysteryPrize(gate: GateEntity): void {
    const frame = gate.mysteryPrize + 1 + (gate.mysteryLocked ? MYSTERY_LOCKED_FRAME : 0);
    const gold = MYSTERY_PRIZES[gate.mysteryPrize] === 'jackpot' ? this.jackpotGold() : undefined;
    gate.visual.refresh('mystery', frame, false, gold);
  }

  // Near the squad every gate is full height. Fit distant cascade panels into
  // the projected gap to the next row so it cannot cover the centred number.
  private cascadeHeight(z: number): number {
    return THREE.MathUtils.clamp(26 / (this.camZ - z), 0.6, 1);
  }

  private positionMovingGate(gate: GateEntity): void {
    if (!gate.moving) return;
    gate.x = gate.baseX + Math.sin(this.animTime * gate.moveSpeed + gate.movePhase) * gate.moveAmp;
    gate.visual.root.position.x = gate.x;
  }

  /** The campaign stage the loaded one plays like. Event stages carry their own, set from the player's upgrades. */
  private stageRank(): number {
    return this.contract?.stage ?? this.stage.rank ?? this.stage.id;
  }

  /** 0..9 difficulty tier of the loaded campaign stage (Stage 1 = 0, Stage 35 and beyond = 9). */
  private campaignTier(): number {
    return THREE.MathUtils.clamp(((this.stageRank() - 1) * 9) / (BASE_CAMPAIGN - 1), 0, 9);
  }

  private spawnKnightEntity(spec: KnightSpec, currentDistance: number, giant?: GiantPart): void {
    const scale = spec.scale ?? 1.0;
    const archetype: EnemyArchetype = spec.archetype ?? 'knight';
    const isBoss = Boolean(spec.isBoss);
    const recruit = isBoss && !spec.isMidBoss ? commanderAtStage(spec.bossStage ?? this.contract?.stage ?? this.stage.id) : undefined;
    const hp = mobHealth(spec.hp);
    const visual = giant !== undefined
      ? this.colossus!.visuals[giant]
      : recruit
      ? buildCommanderBoss(recruit.id, hp, scale)
      : isBoss
        ? buildEnemyModel(archetype, hp, scale, { isBoss, biome: this.env.biome })
        : this.acquireEnemyVisual(archetype, hp, scale);
    if (isBoss) visual.hpBar.sprite.visible = false;
    const x = laneToX(spec.lane, this.spawnLaneCount);
    const z = -(spec.z - currentDistance);
    visual.root.position.set(x, 0, z);
    this.stageRoot.add(visual.root);

    // Slam telegraphs tighten from 0.68s on Stage 1 down to 0.60s on Stage 10
    const tier = this.isEndless ? Math.min(9, (getEndlessDifficultyWave(this.endlessNextWave, this.endlessRun.mode) - 1) * 0.75)
      : this.campaignTier();
    const knightWindup = 0.68 - tier * (0.08 / 9);
    const world = this.stage.worldId ?? 1;
    const earlyContract = isBoss && this.contract && world <= 3;
    const slamWindupTotal = earlyContract ? 1.12 - 0.08 * world
      : isBoss ? Math.min(0.68, knightWindup + 0.04) : knightWindup;

    const frostAttack = spec.frostMove && new FrostBossAttack(
      spec.frostMove, visual.torso, this.layout.bridgeWidth / 2 - 0.9, this.layout.rightX,
      event => {
        if (event === 'hit') {
          const loss = this.loseTroops(cursedBlow(spec.slamPercent ?? 0.24, this.greed.stacks), this.contract ? 4 : 5, 'boss');
          if (loss > 0) this.popLoss('ICE HIT!', loss, '#ff7061');
        } else if (event === 'locked') {
          sound.playAction('iceChip');
          this.showBanner('CHARGE LOCKED — SLIDE CLEAR!');
        } else {
          sound.playAction('iceBreak');
          this.shakeStrength = Math.max(this.shakeStrength, 0.18);
        }
      }, !!this.contract
    );
    if (frostAttack) this.stageRoot.add(frostAttack.root);
    const bossWorld = spec.bossStage ? STAGES[spec.bossStage - 1].biome : this.env.biome;
    this.knights.push({
      frostAttack,
      giant,
      legend: isBoss && giant === undefined ? new Legend(visual.torso, bossWorld, !!recruit) : undefined,
      downfall: giant !== undefined ? this.colossus!.downfall : isBoss && !spec.isMidBoss ? new Downfall(bossWorld, visual.root, visual.body, scale) : undefined,
      z,
      x,
      hp,
      maxHp: hp,
      scale,
      archetype,
      isBoss,
      isMidBoss: isBoss && Boolean(spec.isMidBoss),
      bossArrived: false,
      curse: 0,
      spec,
      bloomDamage: 0,
      signatureBiome: recruit && !frostAttack ? (spec.bossStage ? STAGES[spec.bossStage - 1].biome : this.stage.biome)
        // Every stage boss in Titan's Reach fights with the tide, not only the last one. Holiday bosses all deliver.
        : isBoss && !spec.isMidBoss && (this.stage.biome === 'titan' || this.stage.biome === 'holiday') ? this.stage.biome : undefined,
      bossTitle: this.contract?.boss ?? (recruit ? recruit.name + ' · ' + spec.bossTitle : spec.bossTitle ?? 'Crimson Warlord'),
      speed: spec.speed ?? (archetype === 'sawblade' ? 8.5 : 2.2),
      slamPercent: spec.slamPercent ?? 0.24,
      coinReward: spec.coinReward ?? 50,
      animPhase: Math.random() * Math.PI * 2,
      slamCycleTimer: 0.55 + Math.random() * 0.5,
      slamWindup: 0,
      slamWindupTotal,
      slamRecovery: 0,
      slamRadius: 2.15 * Math.min(1.45, scale),
      contactTimer: 0,
      bossState: 'normal',
      bossPhaseTimer: 4.6,
      bossMortarTimer: 1.4,
      chargeState: 'approach',
      chargeTimer: 0,
      holdTimer: 8,
      castTimer: archetype === 'necromancer' ? 1.6 : 0.9,
      castFlash: 0,
      summonsLeft: 4,
      sawRevved: false,
      announced: false,
      appear: this.spawnInstant ? 1 : 0,
      dead: false,
      chillTimer: 0,
      burnTimer: 0,
      burnPool: 0,
      dotBank: 0,
      dotTick: 0,
      dotColor: 0xff7a1a,
      slamLastInside: Infinity,
      shattered: false,
      visual,
    });
    if (isBoss) this.syncCurse();
  }

  private spawnBarrelEntity(spec: BarrelCacheSpec, currentDistance: number): void {
    // Boot Camp keeps its scripted pickup. Campaign orders take precedence over random drops.
    const scripted = this.isTutorial || this.isGateTrial;
    let reward: CacheReward = scripted ? spec.reward : resolveUnlockedCacheReward(this.save, spec.reward, this.cachesSpawned);
    if (this.orderedReward && this.cachesSpawned === 0) {
      reward = this.orderedReward;
      this.orderedReward = null;
    } else if (!scripted && this.lootRandom() < 0.25) {
      const eligible = MASTERIES.filter(m => hasAmmo(this.save, m.ammo));
      if (eligible.length) reward = eligible[Math.floor(this.lootRandom() * eligible.length)].ammo;
    }
    this.cachesSpawned += 1;
    const defaultDuration = isAmmo(reward) ? AMMO_SECONDS : DEFAULT_DURATIONS[reward];
    const visual = buildBarrelBarricade(spec.hp, reward);
    const x = laneToX(spec.lane, this.spawnLaneCount);
    const z = -(spec.z - currentDistance);
    visual.root.position.set(x, 0, z);
    this.stageRoot.add(visual.root);

    this.barrels.push({
      z,
      x,
      hp: spec.hp,
      maxHp: spec.hp,
      reward,
      rewardDuration: reward === spec.reward ? spec.rewardDuration ?? defaultDuration : defaultDuration,
      coinReward: spec.coinReward ?? 60,
      broken: false,
      destroyedByCrash: false,
      collected: false,
      rewardZ: z - 1.25,
      shakeTimer: 0,
      appear: this.spawnInstant ? 1 : 0,
      visual,
    });
  }

  private spawnHordeEntity(spec: HordeSpec, currentDistance: number): void {
    this.spawnHordeAt(
      laneToX(spec.lane, this.spawnLaneCount),
      -(spec.z - currentDistance),
      spec.count,
      spec.hpPerEnemy,
      spec.speed ?? 2.6,
      spec.coinReward ?? 45,
      this.spawnLaneCount
    );
  }

  /** Spawns a raider horde at an exact spot (also used by necromancer summons and AMBUSH SURGE). */
  private spawnHordeAt(
    x: number,
    z: number,
    count: number,
    baseHpPerEnemy: number,
    speed: number,
    coinReward: number,
    laneCount: 2 | 3
  ): HordeEntity {
    const visCount = Math.min(count, HORDE_VIS_CAP);
    const hpBar = this.acquireHordeHpBar();
    hpBar.reset(count, count);
    hpBar.sprite.position.set(x, 2.55, z);
    hpBar.sprite.scale.set(2.4, 0.72, 1);
    hpBar.sprite.visible = true;
    this.stageRoot.add(hpBar.sprite);

    // Tighter ranks on 3-lane bridges so a horde never spills into the neighbouring lane
    const three = laneCount === 3;
    // A big pack drawn with fewer raiders spreads them out so it still covers the same stretch of deck
    const spread = Math.sqrt(Math.min(count, HORDE_FULL_VIS) / visCount);
    const offsets = buildFormationSlots(visCount, (three ? 0.47 : 0.52) * spread, (three ? 0.38 : 0.42) * spread, 1.2);

    const hpPerEnemy = mobHealth(baseHpPerEnemy);
    const horde: HordeEntity = {
      z,
      x,
      count,
      maxCount: count,
      hpPerEnemy,
      currentFrontHp: hpPerEnemy,
      speed,
      coinReward,
      contactTimer: 0,
      appear: this.spawnInstant ? 1 : 0,
      appearScale: this.spawnInstant ? 1 : 0.001,
      drawn: true,
      dead: false,
      marching: false,
      chillTimer: 0,
      burnTimer: 0,
      burnPool: 0,
      dotBank: 0,
      dotTick: 0,
      dotColor: 0xff7a1a,
      offsets,
      hpBar,
    };
    this.hordes.push(horde);
    return horde;
  }

  private acquireHordeHpBar(): HpBarSprite {
    const pooled = this.hordeHpPool.pop();
    if (pooled) return pooled;
    return createHpBarSprite(1, 1);
  }

  private releaseHordeVisual(h: HordeEntity): void {
    this.stageRoot.remove(h.hpBar.sprite);
    if (this.hordeHpPool.length < HORDE_POOL_MAX) {
      this.hordeHpPool.push(h.hpBar);
    } else {
      disposeObject3D(h.hpBar.sprite);
    }
  }

  private acquireEnemyVisual(archetype: EnemyArchetype, hp: number, scale: number): KnightVisual {
    const key = `${archetype}|${scale.toFixed(2)}`;
    const bucket = this.enemyPool.get(key);
    const visual = bucket?.pop();
    if (visual) {
      visual.hpBar.reset(hp, hp);
      visual.hpBar.sprite.visible = true;
      visual.root.visible = true;
      visual.root.scale.setScalar(1);
      visual.root.rotation.set(0, 0, 0);
      return visual;
    }
    return buildEnemyModel(archetype, hp, scale, { isBoss: false, biome: this.env.biome });
  }

  private releaseEnemyVisual(k: KnightEntity): void {
    this.stageRoot.remove(k.visual.root);
    if (k.giant !== undefined) return;
    if (k.isBoss || k.frostAttack || k.legend || k.downfall) {
      disposeObject3D(k.visual.root);
      return;
    }
    const key = `${k.archetype}|${k.scale.toFixed(2)}`;
    let bucket = this.enemyPool.get(key);
    if (!bucket) this.enemyPool.set(key, (bucket = []));
    if (bucket.length >= 6) {
      disposeObject3D(k.visual.root);
      return;
    }
    const v = k.visual;
    v.root.visible = true;
    v.root.scale.setScalar(1);
    v.root.rotation.set(0, 0, 0);
    v.body.visible = true;
    v.body.position.set(0, 0, 0);
    v.body.rotation.set(0, 0, 0);
    if (v.distantBody) v.distantBody.visible = false;
    v.torso.rotation.set(0, 0, 0);
    v.rightArm.rotation.set(0, 0, 0);
    v.leftArm.rotation.set(0, 0, 0);
    v.leftLeg.rotation.set(0, 0, 0);
    v.rightLeg.rotation.set(0, 0, 0);
    v.slamRing.visible = false;
    v.slamFill.visible = false;
    v.shieldAura.visible = false;
    if (v.towerShield) v.towerShield.visible = true;
    if (v.rushArrow) v.rushArrow.mesh.visible = false;
    if (v.castOrb) v.castOrb.scale.setScalar(1);
    v.hitFlash.reset();
    for (const mat of v.flashMaterials) {
      mat.emissive.setHex(v.baseEmissive);
      mat.emissiveIntensity = v.baseEmissiveIntensity;
    }
    bucket.push(v);
  }

  private acquireHazardVisual(style: MortarStyle): HazardVisual {
    const visual = this.hazardPool.get(style)?.pop();
    if (visual) {
      visual.root.visible = true;
      visual.ring.scale.setScalar(1);
      visual.fill.scale.setScalar(0.15);
      visual.orb.position.set(0, 16, 0);
      return visual;
    }
    return buildMortarHazardModel(style);
  }

  private releaseHazardVisual(hz: HazardEntity): void {
    if (!hz.visual) return;
    this.stageRoot.remove(hz.visual.root);
    let bucket = this.hazardPool.get(hz.style);
    if (!bucket) this.hazardPool.set(hz.style, (bucket = []));
    if (bucket.length < 8) {
      hz.visual.root.visible = true;
      bucket.push(hz.visual);
    } else {
      disposeObject3D(hz.visual.root);
    }
    hz.visual = null;
  }

  private acquireKegVisual(hp: number): KegVisual {
    const visual = this.kegPool.pop();
    if (visual) {
      visual.root.visible = true;
      visual.root.scale.setScalar(1);
      visual.body.position.set(0, 0, 0);
      visual.body.rotation.set(0, 0, 0);
      visual.hpSprite.update(hp);
      visual.hpSprite.sprite.visible = true;
      visual.hitFlash.reset();
      return visual;
    }
    return buildNukeKegModel(hp);
  }

  private releaseKegVisual(kg: KegEntity): void {
    this.stageRoot.remove(kg.visual.root);
    if (this.kegPool.length < 6) {
      kg.visual.root.visible = true;
      this.kegPool.push(kg.visual);
    } else {
      disposeObject3D(kg.visual.root);
    }
  }

  private acquireTurretVisual(hp: number): TurretVisual {
    const visual = this.turretPool.pop();
    if (visual) {
      visual.root.visible = true;
      visual.root.scale.setScalar(1);
      visual.setCaptured(false);
      visual.hpSprite.update(hp);
      visual.hitFlash.reset();
      return visual;
    }
    return buildTeslaTurretModel(hp);
  }

  private releaseTurretVisual(t: TurretEntity): void {
    this.stageRoot.remove(t.visual.root);
    if (this.turretPool.length < 6) {
      t.visual.root.visible = true;
      this.turretPool.push(t.visual);
    } else {
      disposeObject3D(t.visual.root);
    }
  }

  private acquireObstacleVisual(biome: BiomeId, width: number, sliding?: boolean): ObstacleVisual {
    const key = `${biome}|${width.toFixed(2)}|${sliding ? 1 : 0}`;
    const visual = this.obstaclePool.get(key)?.pop();
    if (visual) {
      visual.root.visible = true;
      visual.root.scale.setScalar(1);
      return visual;
    }
    return buildObstacleModel(biome, width, sliding);
  }

  private releaseObstacleVisual(o: ObstacleEntity): void {
    this.stageRoot.remove(o.visual.root);
    const key = `${o.biome}|${o.width.toFixed(2)}|${o.slideFrom !== undefined ? 1 : 0}`;
    let bucket = this.obstaclePool.get(key);
    if (!bucket) this.obstaclePool.set(key, (bucket = []));
    if (bucket.length < 6) {
      o.visual.root.visible = true;
      bucket.push(o.visual);
    } else {
      disposeObject3D(o.visual.root);
    }
  }

  private spawnKegEntity(spec: KegSpec, currentDistance: number): void {
    const visual = this.acquireKegVisual(spec.hp);
    const x = laneToX(spec.lane, this.spawnLaneCount);
    const z = -(spec.z - currentDistance);
    visual.root.position.set(x, 0, z);
    this.stageRoot.add(visual.root);
    this.kegs.push({
      z,
      x,
      hp: spec.hp,
      maxHp: spec.hp,
      blast: spec.blast,
      fuse: -1,
      exploded: false,
      appear: this.spawnInstant ? 1 : 0,
      visual,
    });
  }

  private spawnTurretEntity(spec: TurretSpec, currentDistance: number): void {
    const layout = getLaneLayout(this.spawnLaneCount);
    const visual = this.acquireTurretVisual(spec.hp);
    // Mounted on the curb of the bridge, just outside the outer lane
    const x = (spec.side === 'left' ? -1 : 1) * (layout.bridgeWidth / 2 - 0.55);
    const z = -(spec.z - currentDistance);
    visual.root.position.set(x, 0, z);
    this.stageRoot.add(visual.root);
    this.turrets.push({
      z,
      x,
      hp: spec.hp,
      maxHp: spec.hp,
      captured: false,
      gone: false,
      zapTimer: 0,
      appear: this.spawnInstant ? 1 : 0,
      visual,
    });
  }

  private spawnObstacleEntity(spec: ObstacleSpec, currentDistance: number): void {
    const width = spec.width ?? (this.spawnLaneCount === 3 ? 3.2 : 3.5);
    const biome = this.arrivalEnv && spec.z >= CROSSING_BORDER ? this.arrivalEnv.biome : this.env.biome;
    const visual = this.acquireObstacleVisual(biome, width, spec.sliding);
    const x = laneToX(spec.lane, this.spawnLaneCount);
    const z = -(spec.z - currentDistance);
    visual.root.position.set(x, 0, z);
    this.stageRoot.add(visual.root);

    this.obstacles.push({
      slideFrom: spec.sliding ? x : undefined,
      biome,
      z,
      x,
      width,
      damagePercent: THREE.MathUtils.clamp(spec.damagePercent ?? 0.2, 0.18, 0.25),
      hit: false,
      appear: this.spawnInstant ? 1 : 0,
      visual,
    });
  }

  private queueHazard(spec: HazardSpec): void {
    this.hazards.push({
      triggerDistance: spec.z,
      x: laneToX(spec.lane, this.spawnLaneCount),
      z: -1.4,
      damagePercent: spec.damagePercent ?? 0.2,
      radius: MORTAR_RADIUS,
      state: 'queued',
      timer: 0,
      duration: 1.1,
      plasma: false,
      style: 'shell',
      label: 'MORTAR!',
      fromX: null,
      fromY: 0,
      fromZ: 0,
      lastInside: Infinity,
      visual: null,
    });
  }

  /** Mortar aimed at a fixed spot near the squad (boss barrages, bombardier plasma, idle artillery). */
  private spawnAimedMortar(
    targetX: number,
    damagePercent: number,
    duration: number,
    label: string,
    from: { x: number; y: number; z: number } | null,
    radius = MORTAR_RADIUS,
    style: MortarStyle = from ? 'plasma' : 'shell'
  ): void {
    const plasma = from !== null;
    const visual = this.acquireHazardVisual(style);
    visual.root.position.set(targetX, 0, -0.4);
    // The telegraph ring always matches the real blast radius
    visual.ring.scale.setScalar(radius / MORTAR_RADIUS);
    visual.fill.scale.setScalar(radius / MORTAR_RADIUS);
    this.stageRoot.add(visual.root);
    this.hazards.push({
      triggerDistance: 0,
      x: targetX,
      z: -0.4,
      damagePercent,
      radius,
      state: 'falling',
      timer: duration,
      duration,
      plasma,
      style,
      label,
      fromX: from ? from.x : null,
      fromY: from ? from.y : 0,
      fromZ: from ? from.z : 0,
      lastInside: Infinity,
      visual,
    });
  }

  private syncTrophy(): void {
    const equipped = this.save.equippedTrophy;
    const trail = ownedTrail(this.save, this.save.equippedTrail);
    if (this.trailVisual?.kind !== trail?.id) {
      if (this.trailVisual) {
        this.stageRoot.remove(this.trailVisual.root);
        disposeObject3D(this.trailVisual.root);
      }
      this.trailVisual = trail ? new SquadTrail(trail.id) : null;
      if (this.trailVisual) {
        this.stageRoot.add(this.trailVisual.root);
      }
    }
    const gear = equippedLoadout(this.save);
    const wantsGlints = !!(gear.hat || gear.pack || gear.gun);
    if (wantsGlints !== !!this.gearGlints) {
      if (this.gearGlints) {
        this.stageRoot.remove(this.gearGlints.root);
        disposeObject3D(this.gearGlints.root);
      }
      this.gearGlints = wantsGlints ? new GearGlints() : null;
      if (this.gearGlints) this.stageRoot.add(this.gearGlints.root);
    }
    const kind = equipped && equipped !== 'wake' && this.save.trophies?.includes(equipped) ? equipped : null;
    if ((this.trophyVisual?.kind ?? null) === kind) return;
    if (this.trophyVisual) {
      this.stageRoot.remove(this.trophyVisual.root);
      disposeObject3D(this.trophyVisual.root);
    }
    this.trophyVisual = kind ? new SquadTrophy(kind) : null;
    if (this.trophyVisual) this.stageRoot.add(this.trophyVisual.root);
  }

  private clearStage(): void {
    if (this.intro) this.endIntro();
    this.endTriumph();
    this.winningSquad = null;
    this.breaks.clear();
    this.gateWave.reset();
    this.phoenix.root.visible = this.gateShards.mesh.visible = false;
    this.trailVisual = null;
    this.trophyVisual = null;
    this.gearGlints = null;
    // Pooled entities return to their pools instead of being freed and reallocated next stage
    for (const h of this.hordes) this.releaseHordeVisual(h);
    for (const k of this.knights) this.releaseEnemyVisual(k);
    for (const hz of this.hazards) this.releaseHazardVisual(hz);
    for (const o of this.obstacles) this.releaseObstacleVisual(o);
    for (const kg of this.kegs) this.releaseKegVisual(kg);
    for (const t of this.turrets) this.releaseTurretVisual(t);
    this.hordeBatch.reset();
    while (this.stageRoot.children.length > 0) {
      const child = this.stageRoot.children[0];
      this.stageRoot.remove(child);
      disposeObject3D(child);
    }
    this.gates = [];
    this.gateDefense = null;
    this.rollableGates.length = 0;
    this.knights = [];
    this.barrels = [];
    this.hordes = [];
    this.hazards = [];
    this.obstacles = [];
    this.kegs = [];
    this.turrets = [];
    this.finisher = null;
    this.finishLineGroup = null;
    this.crossing = null;
    // Keep warm gate textures across stages unless the cache grows large
    disposeGateTextures(false);
  }

  private retireExpiredEntities(): void {
    this.gates = this.gates.filter((g) => {
      if ((g.triggered && g.pickupFlash <= 0) || g.z > 10) {
        this.stageRoot.remove(g.visual.root);
        disposeObject3D(g.visual.root);
        return false;
      }
      return true;
    });

    this.barrels = this.barrels.filter((b) => {
      if (b.collected || b.z > 12) {
        this.stageRoot.remove(b.visual.root);
        disposeObject3D(b.visual.root);
        return false;
      }
      return true;
    });

    this.kegs = this.kegs.filter((kg) => {
      if (kg.exploded || kg.z > 12) {
        this.releaseKegVisual(kg);
        return false;
      }
      return true;
    });

    this.turrets = this.turrets.filter((t) => {
      if (t.gone || t.z > 12) {
        this.releaseTurretVisual(t);
        return false;
      }
      return true;
    });

    this.knights = this.knights.filter((k) => {
      // A boss mid-finisher keeps its model until the slow-mo explosion chain is over
      if (this.finisher && this.finisher.k === k) return true;
      if (k.dead || (!k.isBoss && k.z > 10)) {
        this.releaseEnemyVisual(k);
        return false;
      }
      return true;
    });

    this.hordes = this.hordes.filter((h) => {
      if (h.dead || h.z > 10) {
        this.releaseHordeVisual(h);
        return false;
      }
      return true;
    });

    this.obstacles = this.obstacles.filter((o) => {
      if (o.hit || o.z > 12) {
        this.releaseObstacleVisual(o);
        return false;
      }
      return true;
    });

    this.hazards = this.hazards.filter((hz) => {
      if (hz.state === 'done') {
        this.releaseHazardVisual(hz);
        return false;
      }
      return true;
    });
  }

  // -------------------------------------------------------------------------
  // Flow control
  // -------------------------------------------------------------------------

  replayIntro(worldId: number): void {
    const world = WORLDS.find(w => w.id === worldId);
    if (!world || this.phase !== 'title' || this.intro || this.startingRun) return;
    sound.unlock();
    this.intro = new WorldIntro(world, this.endIntro);
    this.syncCombatAudio();
  }

  private endIntro = (): void => {
    if (!this.intro) return;
    this.intro.dispose();
    this.intro = null;
    this.lastFrameTime = performance.now();
    if (this.phase === 'playing') {
      this.squadCounter.sprite.visible = true;
      this.camera.position.x = this.playerX * this.camFollow;
      this.updateCamera(0);
      this.emitHud();
    } else this.syncCombatAudio();
  };

  /** Crane from the squad's back rank to the exact gameplay rig without advancing combat. */
  private frameOpeningSquad = (progress: number): void => {
    const lerp = THREE.MathUtils.lerp;
    const camX = this.playerX * this.camFollow;
    this.camera.position.set(
      lerp(this.playerX - .65, camX, progress), lerp(2.4, this.camY, progress),
      lerp(this.squadRearZ + 4.2, this.camZ, progress));
    this.camera.lookAt(lerp(this.playerX, camX * .35, progress), lerp(.85, CAM_LOOK_Y, progress),
      lerp(-2, this.bridgeLookZ, progress));
    this.squadCounter.sprite.visible = progress > .92;
    this.hordeBatch.sync(this.hordes, this.animTime, -36, 0);
    this.counterBatch.sync(this.scene);
    this.renderer.render(this.scene, this.camera);
  };

  async startGame(stageId?: number, endlessMode: EndlessMode = 'classic'): Promise<void> {
    const targetStage = stageId ?? this.save.selectedStage;
    const course = crossingById(targetStage);
    if (course && !canCross(this.save, course)) return;
    if (STAGES.some(s => s.id === targetStage) && targetStage > this.save.unlockedStage) return;
    if (this.startingRun || this.intro) return;
    let reward: CacheReward | null = null;
    this.startingRun = true;
    try {
      const audioReady = sound.prepareRun();
      if (this.save.supplyOrder && (isHoliday(targetStage) || STAGES.find(s => s.id === targetStage)?.barrels.length)) {
        reward = await updateWallet(this.save, current => {
          const order = current.supplyOrder;
          if (!order || !canOrder(current, order)) return null;
          current.supplyOrder = null;
          return order;
        });
      }
      if (audioReady) await audioReady;
    } finally {
      this.startingRun = false;
    }
    if (targetStage === 99) {
      const mode = endlessMode === 'veteran' && !veteranUnlocked(this.save) ? 'classic' : endlessMode;
      this.endlessRun = createEndlessRun(mode);
    }
    this.loadStage(targetStage, true, reward, true);
    if (this.isGateTrial) return;
    if (course) {
      this.showBanner('GROW YOUR SQUAD · BREAK THE RED ARMY');
      return;
    }
    this.showBanner(
      this.isEndless
        ? `${this.endlessRun.day ? 'DAILY BRIDGE' : 'ENDLESS BRIDGE'} — WAVE ${this.endlessCurrentWave}`
        : this.isTutorial
          ? 'BOOT CAMP — TRAINING BRIDGE'
          : this.contract ? this.contract.boss.toUpperCase() : isHoliday(this.stage.id) ? this.stage.name.toUpperCase() : `STAGE ${this.stage.id}: ${this.stage.name.toUpperCase()}`
    );
  }

  /** Restarts whatever is loaded right now (campaign stage, Endless or Boot Camp). */
  restartStage(): void {
    this.startGame(this.isEndless ? 99 : this.stage.id, this.endlessRun.mode);
  }

  setPaused(paused: boolean): void {
    if (this.intro) return;
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      this.steeringPointer = null;
      this.emitHud();
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      this.lastFrameTime = performance.now();
      this.emitHud();
    }
  }

  // Allows Endless players to explicitly retire & persist their run record + coins
  retireEndlessRun(): void {
    if (!this.isEndless) {
      this.returnToTitle();
      return;
    }
    this.runCoins += this.endlessDistancePay();
    this.save.gold += this.runCoins;
    this.recordEndlessDistance();
    writeSave(this.save);
    this.isEndless = false;
    this.runCoins = 0;
    this.returnToTitle();
  }

  returnToTitle(): void {
    this.loadStage(this.save.selectedStage, false);
  }

  get campaignRetreatGold(): number {
    if (this.phase !== 'paused' || this.isGateTrial || this.isEndless || this.isTutorial || this.crossing || this.contract) return 0;
    return Math.floor((this.runCoins + this.fieldPay()) / 2);
  }

  retreatToTitle(): void {
    if (this.phase !== 'paused') return;
    const gold = this.campaignRetreatGold;
    if (gold > 0) {
      this.save.gold += gold;
      writeSave(this.save);
    }
    this.returnToTitle();
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.0;
    this.emitHud();
  }

  private projectToScreen(x: number, y: number, z: number): { sx: number; sy: number } {
    this.tmpVec.set(x, y, z).project(this.camera);
    // Layout may be dirty after a HUD change. Use the canvas size from the last resize.
    const { x: w, y: h } = this.viewport;
    return {
      sx: (this.tmpVec.x * 0.5 + 0.5) * w,
      sy: (-this.tmpVec.y * 0.5 + 0.5) * h,
    };
  }

  private popText(text: string, color: string, x: number, y: number, z: number, slotKey?: string): void {
    const { sx, sy } = this.projectToScreen(x, y, z);
    this.onPopup(text, color, sx, sy, slotKey);
  }

  /** Troops lost at the front rank. Hits in quick succession share one label showing the total. */
  private popLoss(label: string, loss: number, color = '#ff4d4d'): void {
    const total = this.lossTally.add(loss);
    this.popText(`${label && total === loss ? `${label} ` : ''}-${total}`, color, this.playerX, 2.1, 0, 'loss');
  }

  /** Removes troops (never during the victory beat). Returns how many were actually lost. */
  private loseTroops(percent: number, minLoss: number, cause: LossCause): number {
    const loss = this.applyTroopDamage(Math.max(minLoss, Math.round(this.squadCount * percent)), cause);
    if (loss > 0) this.breakCombo();
    return loss;
  }

  private applyTroopDamage(amount: number, cause: LossCause): number {
    // Enforce Boot Camp's safety net before a final volley can resolve in this frame.
    const loss = Math.min(amount, this.squadCount - (this.isTutorial ? TUTORIAL_MIN_SQUAD : 0));
    if (loss <= 0 || this.victoryTimer >= 0 || this.absorbHit()) return 0;
    this.squadCount -= loss;
    this.losses.add(cause, loss);
    // Troops the Gravewarden brings back are not in the ground, so they cannot rise against the squad too
    const returning = this.commanderId === 'warden' ? this.powers.mourn(loss, this.commanderLevel()) : 0;
    this.turncoats.lose(loss - returning, cause);
    return loss;
  }

  private stepAppear(entity: { appear: number }, dt: number): number {
    if (entity.appear >= 1) return 1;
    entity.appear = Math.min(1, entity.appear + dt * 3.2);
    const t = entity.appear;
    return Math.max(0.001, 1 - (1 - t) * (1 - t));
  }

  private get runSpeed(): number {
    return this.phase === 'playing' && !this.isTutorial && this.save.turboMode ? 1.3 : 1;
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    if (!this.pacer.due(now, this.lastFrameTime)) return;
    const started = performance.now();
    // Resuming stamps the clock from an input event, which can be later than this frame's own timestamp
    const rawDt = Math.max(0, now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    if (this.intro) {
      if (document.hidden) return;
      this.pacer.drew();
      if (!this.intro.frame(rawDt, this.renderer, this.camera.aspect, this.frameOpeningSquad)) this.endIntro();
      return;
    }
    // The illustrated menus are opaque. Keep the clock current without drawing a hidden bridge.
    if (this.phase === 'title') {
      this.shaders.prepare();
      return;
    }
    if (this.phase === 'playing' && !this.perkDraft) telemetry.frame(rawDt * 1000);
    // Hold the last frame under static overlays. Render once after a resize,
    // and always let the winning squad finish marching through the keep.
    const still = (this.phase !== 'playing' || this.perkDraft !== null) && !this.triumph;
    if (still && this.stillFrame) return;
    this.stillFrame = still;
    this.pacer.drew();
    if (still) this.resolution.breather(this.renderer);
    const elapsed = Math.min(rawDt, 0.05) * this.runSpeed;
    // Keep collision and steering steps within the same limit at low frame rates in Turbo.
    const steps = elapsed > 0.05 ? 2 : 1;
    for (let step = 0; step < steps; step++) this.stepFrame(elapsed / steps);
    if (this.phase !== 'victory') this.cullDistantEntities();
    this.hordeBatch.sync(this.hordes, this.animTime, -(sceneryCut(this.resolution.step) ? 25 : 36), 0);
    this.turncoats.draw(this.phase === 'victory' ? null : this.hordes, this.animTime, this.playerX, this.layout.bridgeWidth / 2);
    this.counterBatch.sync(this.scene);
    this.animateAtmosphere(this.env);
    if (this.arrivalEnv) this.animateAtmosphere(this.arrivalEnv);
    this.renderer.render(this.scene, this.camera);
    this.busyMs = performance.now() - started;
    this.updateResolutionGovernor(rawDt, this.busyMs / 1000);
  };

  private animateAtmosphere(env: BridgeEnvironment): void {
    if (QUALITY.mobile) {
      // Finite crossings translate the entire environment. Cull in camera space on both legs.
      const cut = sceneryCut(this.resolution.step);
      const horizon = cut === 0 ? -105 : cut === 1 ? -87 : -72;
      for (const span of env.propChunks) {
        const z = span.position.z + this.env.root.position.z;
        span.visible = z > horizon && z < env.chunkLength + 14;
      }
    }
    if (env.motes.material.uniforms.strength.value === 0) {
      env.motes.layers.disable(0);
      return;
    }
    env.motes.layers.enable(0);
    if (!env.motes.visible) return;
    env.motes.position.z = -this.env.root.position.z;
    env.motes.advance(this.animTime, this.distance, this.renderer.domElement.height);
  }

  private stepFrame(realDt: number): void {
    // Cinematic boss kill: the whole simulation drops to ~0.28x speed, the camera stays real-time
    const dt = this.finisher && this.phase === 'playing' ? realDt * FINISHER_SCALE : realDt;

    // Perk draft: the whole fight (animation clock included) is frozen until a card is picked
    const drafting = this.perkDraft !== null && this.phase === 'playing';
    if (!drafting) this.animTime += dt;
    this.frameScroll = 0;

    if (this.phase === 'playing') {
      if (!drafting) {
        this.updatePlaying(dt);
        if (!this.perkDraft) this.updateFinisher(realDt);
        this.phoenix.update(dt, this.layout.bridgeWidth / 2);
        this.gateShards.update(dt);
        if (!this.crossing && this.env.motes.visible) {
          this.battlefield.update(dt, this.frameScroll, this.env.biome, this.env.propChunks);
        }
      }
    } else if (this.triumph) {
      this.updateTriumph(this.triumph, dt);
    }

    if (this.phase !== 'playing') this.coachMarker.root.visible = false;
    if (this.phase === 'defeat' || this.phase === 'victory') {
      this.gateWave.reset();
      this.phoenix.root.visible = this.gateShards.mesh.visible = false;
    }

    this.updateDefenseLine(dt);
    this.updateParticles(dt);
    this.lightning.update(dt);
    this.shocks.update(dt, this.frameScroll);
    this.coinShower.update(realDt, this.playerX, this.frameScroll);
    this.updateCamera(realDt);
  }

  /**
   * Hides every entity beyond DRAW_DISTANCE (see the constant) and lets it scale in when it crosses
   * the line. Purely visual: positions, activation and combat are unaffected.
   */
  private cullDistantEntities(): void {
    // Keep the full preview distance for gate choices. Even the shortest mobile
    // range gives enemies time to fade in before they start moving at 62 m.
    const far = QUALITY.mobile ? -(MOBILE_DRAW_DISTANCE[sceneryCut(this.resolution.step)] ?? 69) : -DRAW_DISTANCE;
    for (const g of this.gates) if (!g.triggered) this.setDrawn(g, g.visual.root, g.z > -DRAW_DISTANCE && !this.gateDormant(g));
    for (const k of this.knights) {
      if (k.dead) continue;
      this.setDrawn(k, k.visual.root, k.z > far);
      if (k.visual.distantBody) {
        const distant = k.z < JOINTED_Z && k.visual.towerShield?.visible !== false;
        k.visual.distantBody.visible = distant;
        k.visual.body.visible = !distant;
      }
    }
    for (const b of this.barrels) if (!b.collected) this.setDrawn(b, b.visual.root, b.z > far);
    for (const h of this.hordes) {
      if (h.dead) continue;
      const drawn = h.z > far;
      if (h.drawn !== drawn) {
        h.drawn = drawn;
        if (drawn && this.phase === 'playing') {
          h.appear = 0;
          h.appearScale = 0.001;
        }
      }
      h.hpBar.sprite.visible = drawn;
    }
    for (const o of this.obstacles) if (!o.hit) this.setDrawn(o, o.visual.root, o.z > far);
    for (const kg of this.kegs) if (!kg.exploded) this.setDrawn(kg, kg.visual.root, kg.z > far);
    for (const t of this.turrets) if (!t.gone) this.setDrawn(t, t.visual.root, t.z > far);
  }

  private setDrawn(entity: { appear: number }, root: THREE.Object3D, drawn: boolean): void {
    if (root.visible === drawn) return;
    root.visible = drawn;
    if (drawn && this.phase === 'playing') {
      // Replay the pop-in from zero so it grows out of the fog instead of blinking on
      entity.appear = 0;
      root.scale.setScalar(0.001);
    }
  }

  private updateResolutionGovernor(rawDt: number, busy = 0): void {
    const playing = this.phase === 'playing' && !this.perkDraft;
    const show = playing && (this.save.showFps ?? this.debugFps);
    if (this.fpsLabel.hidden === show) this.fpsLabel.hidden = !show;
    if (playing) this.resolution.sample(rawDt, this.renderer, show ? this.fpsLabel : null, busy, this.pacer.period / 1000);
  }

  private getAnchoredBoss(): KnightEntity | null {
    for (const k of this.knights) {
      if (k.isBoss && !k.dead && k.z >= BOSS_ANCHOR_Z) {
        return k;
      }
    }
    return null;
  }

  private get squadBiome(): BiomeId {
    return this.arrivalEnv && this.distance >= CROSSING_BORDER ? this.arrivalEnv.biome : this.env.biome;
  }

  private advanceCrossingScenery(arrival: BridgeEnvironment, scrollDz: number): void {
    this.env.root.position.z = this.distance;
    const origin = this.env.theme, dest = arrival.theme;
    const t = THREE.MathUtils.smoothstep(this.distance, CROSSING_BORDER - 22, CROSSING_BORDER + 22);
    this.env.sky.position.z = -190 - this.distance;
    this.env.sky.visible = t < 1;
    arrival.sky.visible = t > 0;
    arrival.sky.position.z = this.env.sky.position.z + 0.1;
    arrival.sky.material.opacity = t;
    // Outside the blend only one world needs per-frame lighting or weather work.
    if (arrival.motes.material.uniforms.strength.value === t) return;
    this.env.motes.material.uniforms.strength.value = 1 - t;
    arrival.motes.material.uniforms.strength.value = t;
    const tint = (color: THREE.Color, from: number, to: number) => color.setHex(from).lerp(this.tmpColor.setHex(to), t);
    tint(this.scene.background as THREE.Color, origin.sky, dest.sky);
    const fog = this.scene.fog as THREE.FogExp2;
    tint(fog.color, origin.fog, dest.fog);
    fog.density = THREE.MathUtils.lerp(origin.fogDensity, dest.fogDensity, t);
    tint(this.hemi.color, origin.hemiSky, dest.hemiSky);
    tint(this.hemi.groundColor, origin.hemiGround, dest.hemiGround);
    tint(this.sun.color, origin.sun, dest.sun);
    tint(this.rim.color, origin.rim, dest.rim);
    this.hemi.intensity = THREE.MathUtils.lerp(origin.hemiIntensity, dest.hemiIntensity, t);
    this.sun.intensity = THREE.MathUtils.lerp(origin.sunIntensity, dest.sunIntensity, t);
    this.rim.intensity = THREE.MathUtils.lerp(origin.rimIntensity, dest.rimIntensity, t);
    if (this.distance - scrollDz < CROSSING_BORDER && this.distance >= CROSSING_BORDER) {
      this.showBanner(this.crossing!.course.destination.name.toUpperCase());
    }
  }

  private updatePlaying(dt: number): void {
    // Endless: swap biome / widen the bridge in the empty arena right after a boss falls
    if (this.endlessEnvCheck) {
      this.endlessEnvCheck = false;
      this.advanceEndlessEnvironment();
    } else if (this.isEndless) this.stageNextWorld();

    // Mid-run perk draft: opens a beat after the kill so the explosion gets its moment
    if (this.perkDraftTimer >= 0) {
      this.perkDraftTimer -= dt;
      if (this.perkDraftTimer < 0 && this.openPerkDraft()) return;
    }

    this.simDt = dt;
    // Bullet Time: enemies, their attacks and the bridge itself run on a slowed clock
    const edt = this.chronoTime > 0 ? dt * CHRONO_ENEMY_SCALE : dt;

    const clampX = this.layout.clampX;

    // Keyboard steering
    const steerSpeed = this.layout.laneCount === 3 ? 13.5 : 10.5;
    if (this.keys.has('arrowleft') || this.keys.has('a')) {
      this.mouseHold = MOUSE_TAKEOVER_PX;
      this.targetX = Math.max(-clampX, this.targetX - steerSpeed * dt);
    }
    if (this.keys.has('arrowright') || this.keys.has('d')) {
      this.mouseHold = MOUSE_TAKEOVER_PX;
      this.targetX = Math.min(clampX, this.targetX + steerSpeed * dt);
    }
    this.targetX = THREE.MathUtils.clamp(this.targetX, -clampX, clampX);
    if (this.crossing && this.distance >= this.stage.length - 14) this.targetX = 0;
    this.targetX = this.breaks.steer(dt, this.targetX);
    const frostFloor = this.squadBiome === 'frost';
    if (frostFloor && !this.onIce) {
      sound.playAction('iceChip');
      this.popText('SLICK ICE!', '#9fe8ff', this.playerX, 2.3, 0, 'zone');
    }
    this.onIce = frostFloor;
    if (this.onIce) {
      // Limited grip makes a reversal spend time braking before the squad moves the other way.
      const acceleration = (this.targetX - this.playerX) * ICE_STEERING - this.slideV * ICE_DRAG;
      this.slideV += THREE.MathUtils.clamp(acceleration, -ICE_MAX_ACCELERATION, ICE_MAX_ACCELERATION) * dt;
      this.playerX += this.slideV * dt;
      if (Math.abs(this.playerX) > clampX) {
        this.playerX = THREE.MathUtils.clamp(this.playerX, -clampX, clampX);
        // Settle gentle contact so holding the rail doesn't cause a string of tiny bounces.
        this.slideV = Math.abs(this.slideV) < 1 ? 0 : -this.slideV * ICE_WALL_RESTITUTION;
      }
    } else {
      const prevX = this.playerX;
      this.playerX = THREE.MathUtils.lerp(this.playerX, this.targetX, Math.min(1, dt * 15));
      this.slideV = dt > 0 ? THREE.MathUtils.clamp((this.playerX - prevX) / dt, -14, 14) : 0;
    }

    if (this.gateDefense) {
      const battle = this.gateDefense;
      if (this.victoryTimer >= 0) {
        this.victoryTimer -= dt;
        if (this.victoryTimer <= 0) this.handleVictory();
        return;
      }
      this.updateSquadFiring(dt);
      this.updateProjectiles(dt);
      this.kills = battle.kills;
      if (battle.sealed) {
        // Hold the shut gate on screen before the result covers the bridge.
        this.victoryTimer = 0.65;
        this.emitHud();
        return;
      }
      const { caught, losses: breachDamage, slam } = battle.step(dt, this.squadCount, this.squadRearZ, this.touchesRecruitGate);
      this.squadCount += caught.length * PICKUP_VALUE;
      const losses = Math.min(this.squadCount, breachDamage + (slam ? Math.ceil(this.squadCount * .45) : 0));
      if (slam) {
        this.shakeStrength = .34;
        sound.playMaceSlam(true);
        this.spawnBurst(battle.giantX, .6, -.5, 0xff4852, 26, 6);
      }
      this.squadCount -= losses;
      for (const gate of caught) {
        this.spawnBurst(gate.x, 0.8, gate.z, 0x80ecff, 7, 3.5);
        this.popText('+' + PICKUP_VALUE, '#69ddff', gate.x, 1.65, gate.z, 'trial-recruit');
      }
      if (caught.length) {
        sound.playGateCue('small', 'latch');
      }
      if (losses) {
        this.breachFlash = 1;
        this.popText('−' + losses, '#ff837b', this.playerX, 1.3, 0, 'trial-loss');
        sound.playAction('bodyImpact');
      }
      this.updatePlayerSquadVisuals(dt);
      if (!this.squadCount) this.handleDefeat();
      else if (!battle.remaining) this.handleVictory();
      else this.updateHudTimer(dt);
      return;
    }

    // An anchored Boss pauses bridge scrolling until it is defeated
    const anchoredBoss = this.getAnchoredBoss();
    const celebrating = this.victoryTimer >= 0;
    this.updateBossRelief(anchoredBoss, dt);

    // Endless smooth scroll speed ramp capped at 13.8 m/s
    const activeScrollSpeed = this.isEndless
      ? Math.min(13.8, this.stage.scrollSpeed + (this.endlessDifficultyWave - 1) * 0.24)
      : this.stage.scrollSpeed;
    const stride = activeScrollSpeed * edt;
    const scrollDz = this.crossing ? this.crossing.scrollStep(this.distance, stride) : anchoredBoss || celebrating ? 0 : stride;
    this.squadAdvancing = scrollDz !== 0;
    this.frameScroll = scrollDz;

    if (scrollDz !== 0) {
      this.distance += scrollDz;
      if (this.arrivalEnv) {
        this.advanceCrossingScenery(this.arrivalEnv, scrollDz);
      } else {
        this.scrollSpans(scrollDz);
      }

      if (this.finishLineGroup) {
        this.finishLineGroup.position.z += scrollDz;
      }
    }

    // Banner countdown
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    if (this.crossing) {
      this.streamCampaignEntities();
      const drawn = Math.min(this.squadCount, CROSSING_VISIBLE_SOLDIERS);
      const halfWidth = CROSSING_SQUAD_SCALE * (0.2 + Math.sqrt(drawn * 0.46 * 0.35 * 1.12 / Math.PI) * FORMATION_SPREAD);
      this.crossing.positionSquad(this.playerX, halfWidth, this.distance);
      if (this.distance - scrollDz < FORK.cue && this.distance >= FORK.cue) {
        const prize = this.crossing.course.gates.filter(g => g.z === FORK.reward);
        const [left, right] = prize.map(g => g.value);
        this.showBanner(left < right ? `← SAFE +${left}  ·  FIGHT +${right} →` : `← FIGHT +${left}  ·  SAFE +${right} →`);
        this.bannerTimer = (FORK.commit - FORK.cue) / activeScrollSpeed;
      }
      this.updateGates(dt, scrollDz);
      this.updateObstacles(dt, scrollDz);
      const battle = this.crossing.advance(dt, this.distance, this.squadCount, this.animTime);
      if (battle.nextGates) {
        for (const gate of this.gates) {
          gate.visual.root.removeFromParent();
          disposeObject3D(gate.visual.root);
        }
        this.gates = [];
        this.spawnGateRows(battle.nextGates, this.distance);
        if (!battle.waveBroken) {
          this.showBanner(this.crossing.leg === 'retreat' ? 'FALL BACK · KEEP FIRING!' : 'PUSH THROUGH TO THE CHEST!');
        }
      }
      if (battle.waveBroken && this.squadCount > battle.lost) {
        this.showBanner('WAVE BROKEN · ADVANCE!');
        sound.playGateCue('big');
        this.spawnBurst(this.crossing.formationX, 1, -3, 0xffc45a, 24, 8);
      }
      this.squadCount -= battle.lost;
      this.losses.add('clash', battle.lost);
      for (const guard of battle.breaches) this.breachDefenseLine(guard.x, guard.count, 'raiders');
      this.kills += battle.kills;
      if (battle.fired) sound.playShot('normal');
      if (battle.lost) {
        this.popText(`CLASH −${battle.lost}`, '#ff9292', this.crossing.formationX, 2.4, 0, 'clash');
        sound.playAction('bodyImpact');
        this.spawnBurst(this.playerX, 0.8, -1, 0xff5852, 4, 3.5);
      }
      this.updatePlayerSquadVisuals(dt);
      if (this.squadCount <= 0) this.handleDefeat();
      else if (battle.chestOpened) {
        bankCrossing(this.save, this.crossing.course);
        writeSave(this.save);
        this.phase = 'victory';
        this.steeringPointer = null;
        sound.playVictory();
        this.emitHud();
      } else if (battle.lost || battle.breaches.length) this.emitHud();
      else this.updateHudTimer(dt);
      return;
    }

    // Streaming & wave tracking
    if (this.isEndless) {
      const chunk = this.currentEndlessChunk();
      if (chunk && chunk.wave > this.endlessCurrentWave) {
        this.endlessCurrentWave = chunk.wave;
        for (const gate of this.gates) {
          if (!gate.triggered && gate.op === 'mystery' && MYSTERY_PRIZES[gate.mysteryPrize] === 'jackpot') {
            this.showMysteryPrize(gate);
          }
        }
        this.refHordeHp = Math.round(24 * Math.pow(1.115, chunk.wave - 1));
        this.showBanner(`WAVE ${chunk.wave} — ${Math.round(this.distance)}m`);
      }
      this.streamEndlessChunks();
    } else {
      this.streamCampaignEntities();
    }

    // Cascade cumulative streak decay
    if (this.cascadeStreakTimer > 0) {
      this.cascadeStreakTimer -= dt;
      if (this.cascadeStreakTimer <= 0) {
        this.cascadeStreakTotal = 0;
      }
    }

    // Combat & world updates
    if (this.riflePickup) {
      this.rifleTime = Math.max(0, this.rifleTime - dt);
      if (this.rifleTime === 0) this.riflePickup = null;
    }
    if (this.ammo && (this.ammoTime -= dt) <= 0) this.ammo = null;
    this.updateSquadFiring(dt);
    this.updateSuperWeapons(dt, scrollDz);
    this.updateGates(dt, scrollDz);
    this.updateBarrels(dt, scrollDz);
    this.updateObstacles(dt, scrollDz);
    this.updateKnights(edt, scrollDz);
    this.updateHordes(edt, scrollDz);
    this.turncoats.update(edt, this.getAnchoredBoss(), this.squadCount,
      this.squadCount * getFireRate(this.save) * this.fireRateBonus * getBulletDamage(this.save) * this.damageBonus,
      this.hordes, this.layout.laneXs, this.layout.bridgeWidth / 2);
    this.updateHazards(edt, scrollDz);
    this.updateKegs(dt, scrollDz);
    this.updateTurrets(dt, scrollDz);
    this.updateZones(dt, edt, scrollDz);
    this.updatePylons(dt);
    this.updateCommanderPassives(dt);
    this.updateUltimates(dt, scrollDz);
    this.updateTesla(dt);
    this.updateMysteryEffects(dt, scrollDz);
    this.updateCombo(dt);
    this.updateProjectiles(dt);
    this.updateIdlePunisher(dt);
    this.updateTutorial(dt);
    // Once beaten it sinks in real time, so Bullet Time cannot leave it standing behind the victory screen
    this.colossus?.update(this.colossus.step === 'collapse' ? dt : edt, scrollDz, this.distance);
    if (this.winningSquad) this.squadCount = this.winningSquad.count;
    this.breaks.update(dt, scrollDz, this.distance, this.targetX);
    this.updatePlayerSquadVisuals(dt);
    this.ghosts.step(dt, this.distance, this.playerX, this.squadCount, clampX);

    // Periodic memory cleanup for retired entities (crucial for long stages & infinite Endless runs!)
    this.cleanupTimer += dt;
    if (this.cleanupTimer >= 0.45) {
      this.cleanupTimer = 0;
      this.retireExpiredEntities();
    }

    // Campaign: the Stage Boss is dead -> brief explosion beat, then Victory. No scrolling past leftovers.
    if (this.victoryTimer >= 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.handleVictory();
      }
      return;
    }

    // Defeat check
    if (this.squadCount <= 0) {
      this.handleDefeat();
      return;
    }

    this.updateHudTimer(dt);
  }

  private updateHudTimer(dt: number): void {
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  /** Real punishment for standing still: camp in one spot and enemy artillery zeroes in on the squad. */
  private updateIdlePunisher(dt: number): void {
    // A squad with nowhere left to go is not idling
    if (this.breaks.busy || Math.abs(this.playerX - this.idleAnchorX) > IDLE_RADIUS) {
      this.idleAnchorX = this.playerX;
      this.idleTimer = 0;
      return;
    }
    // Grace period on the opening cascade and during the victory beat (and Boot Camp teaches
    // "hold your lane and shoot", so recruits are never shelled for standing still)
    if (this.distance < 45 || this.victoryTimer >= 0 || this.isTutorial || this.isGateTrial) return;

    this.idleTimer += dt;
    if (this.idleTimer >= IDLE_LIMIT) {
      this.idleTimer = IDLE_LIMIT - IDLE_REPEAT;
      this.spawnAimedMortar(this.playerX, 0.15, 1.4, 'ARTILLERY!', null, ARTILLERY_RADIUS, 'artillery');
      this.popText('ARTILLERY · LEAVE THE RING', '#fff1ff', this.playerX, 2.6, 0, 'idle');
    }
  }

  /** Surviving an anchored campaign boss brings relief to a depleted squad. */
  private colossusHost(): ColossusHost {
    const engine = this;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {
      reduced,
      get layout() { return engine.layout; },
      get playerX() { return engine.playerX; },
      get troops() { return engine.squadCount; },
      get dps() { return engine.squadDps(); },
      get bossNear() { return engine.knights.some(k => k.isBoss && !k.dead && k.z > -45); },
      addTroops: n => { this.squadCount += n; },
      loseTroops: n => {
        // Greed makes the giant hit harder too, but only once it is the boss
        const curse = this.knights.find(k => k.giant === CHEST && !k.dead)?.curse ?? 0;
        const blow = curse ? Math.round(this.squadCount * cursedBlow(n / Math.max(1, this.squadCount), curse)) : n;
        const loss = this.applyTroopDamage(blow, 'colossus');
        if (loss > 0) this.breakCombo();
        return loss;
      },
      enlist: (part, spec) => {
        this.spawnKnightEntity(spec, this.distance, part);
        return this.knights[this.knights.length - 1];
      },
      expose: entity => {
        const k = entity as KnightEntity;
        k.burnTimer = k.burnPool = k.dotBank = k.chillTimer = k.bloomDamage = 0;
        if (!this.knights.includes(k)) this.knights.push(k);
      },
      pay: base => {
        const gold = this.contract ? 0 : this.bounty(base);
        this.runCoins += gold;
        return gold;
      },
      charge: amount => this.addOverdrive(amount),
      crush: x => {
        for (const h of this.hordes) if (!h.dead && Math.abs(h.x - x) < 2 && h.z > -16 && h.z < -5) this.damageHorde(h, this.squadDps() * 2, h.x, h.z);
      },
      fellLandmarks: side => {
        for (const span of this.env.propChunks) span.fell(side, -44, 4, !this.env.motes.visible);
      },
      closeCall: () => this.closeCall(),
      banner: text => this.showBanner(text),
      pop: (text, color, x, y, z) => this.popText(text, color, x, y, z),
      burst: (x, y, z, color, amount, speed) => this.spawnBurst(x, y, z, color, amount, speed),
      debris: (x, y, z, color, amount, speed, size, life) => this.spawnDebris(x, y, z, color, amount, speed, size, life),
      ring: (x, z, radius, color, life) => this.shocks.ring(x, z, radius, color, life),
      deck: (x, z) => this.damageDeck(x, z, true),
      shake: strength => { if (!reduced) this.shakeStrength = Math.max(this.shakeStrength, strength); },
      play: cue => {
        switch (cue) {
          case 'grip': sound.playAction('stoneChip'); break;
          case 'raise': sound.playAction('incoming'); break;
          case 'swing': sound.playAction('swing'); break;
          case 'slam': sound.playMechSlam(); break;
          case 'seize': sound.playAction('ironCrash'); break;
          case 'freed': sound.playCapture(); break;
          case 'gold': sound.playAction('coins'); break;
          case 'crack': sound.playShieldShatter(); break;
          case 'roar': sound.playSlowBoom(true); break;
        }
      },
    };
  }

  private updateBossRelief(boss: KnightEntity | null, dt: number): void {
    const world = this.stage.worldId ?? Math.min(WORLDS.length, Math.ceil(this.stageRank() / STAGES_PER_WORLD));
    const target = 24 + 6 * (world - 1);
    if (!boss || this.isEndless || this.contract || this.isTutorial || this.squadCount <= 0 || this.squadCount >= target) {
      this.bossReliefTime = 0;
      return;
    }
    this.bossReliefTime += dt;
    if (this.bossReliefTime < 5) return;
    this.bossReliefTime -= 5;
    const troops = Math.min(6, target - this.squadCount);
    this.squadCount += troops;
    this.popText(`+${troops} REINFORCEMENTS`, '#86eeff', this.playerX, 2.5, 0.7, 'reinforce');
  }

  /** Builds the world to come from one wave before this world's last is placed, so the pieces can stay small. */
  private stageNextWorld(): void {
    let wave = this.endlessNextWave;
    if (getEndlessBiome(wave) === this.env.biome && getEndlessLaneCount(wave) === this.env.laneCount) wave += 1;
    const biome = getEndlessBiome(wave);
    const laneCount = getEndlessLaneCount(wave);
    if (biome === this.env.biome && laneCount === this.env.laneCount) return;
    this.nextWorld.advance(biome, laneCount, this.busyMs);
  }

  private advanceEndlessEnvironment(): void {
    // A boss killed while its wave was still being placed: the wave count below needs the rest of it
    while (this.endlessSpawning && !this.endlessSpawning.next().done);
    this.endlessSpawning = null;
    const wave = this.endlessNextWave;
    const biome = getEndlessBiome(wave);
    const laneCount = getEndlessLaneCount(wave);
    const widened = laneCount !== this.env.laneCount;
    if (this.applyEnvironment(biome, laneCount)) {
      // Clear lingering mortar markers that were aimed with the old layout
      for (const hz of this.hazards) {
        if (hz.state === 'queued') hz.state = 'done';
      }
      const label = this.env.theme.label.toUpperCase();
      this.showBanner(widened ? `${label} FRONT — BRIDGE WIDENS TO 3 LANES!` : `ENTERING THE ${label} FRONT`);
      this.spawnBurst(this.playerX, 1.6, -4, this.env.theme.glowA, 26, 9);
    }
  }

  // -------------------------------------------------------------------------
  // Player fire & super-weapons
  // -------------------------------------------------------------------------

  /** Marketplace upgrade damage multiplier for a super-weapon (Lv.1 = 1.0x, Lv.5 = 1.88x). */
  private weaponDamage(kind: SuperWeaponKind): number {
    return this.isTutorial ? 1 : getWeaponDamageMultiplier(this.save, kind);
  }

  /** Cache duration plus the Marketplace upgrade bonus for a timed super-weapon. */
  private weaponDuration(kind: SuperWeaponKind, base: number): number {
    return this.isTutorial ? base : base + getWeaponDurationBonus(this.save, kind);
  }

  private updateSquadFiring(dt: number): void {
    const titan = this.titanTime > 0;
    const fever = this.feverTime > 0;
    const rawRate = this.isTutorial ? 2.6 : getFireRate(this.save);
    const rawDmg = this.isTutorial ? 1.15 : getBulletDamage(this.save);
    const baseRate =
      rawRate *
      this.fireRateBonus *
      (this.riflePickup === 'minigun' ? 1.4 : 1.0) *
      // Vanguard passive, and the squad's own clock races ahead during Bullet Time
      (this.commanderId === 'vanguard' && !this.isTutorial ? getVanguardFireRateMult(this.commanderLevel()) : 1) *
      (this.chronoTime > 0 ? CHRONO_FIRE_SCALE : 1);
    // TITAN SQUAD doubles damage; FEVER MODE adds another 25%
    const baseDmg =
      rawDmg *
      this.damageBonus *
      (this.riflePickup === 'minigun' ? 1.2 * this.weaponDamage('minigun') : 1.0) *
      (titan ? 2 : 1) *
      (fever ? 1.25 : 1);

    const effectiveVolleyPerSec = Math.min(30, Math.max(3.2, Math.sqrt(this.squadCount) * baseRate * 1.1));
    const totalDps = this.squadCount * baseRate * baseDmg;
    const damagePerProjectile = totalDps / effectiveVolleyPerSec;

    this.fireAccumulator += effectiveVolleyPerSec * dt;
    let shotsToFire = Math.floor(this.fireAccumulator);
    if (shotsToFire > 4) shotsToFire = 4;
    this.fireAccumulator -= shotsToFire;

    const formationRadius = Math.min(1.65, 0.32 + Math.sqrt(this.squadCount) * 0.12);
    const muzzleLimit = this.layout.bridgeWidth / 2 - 0.6;
    const crossfire = Math.abs(this.playerX) >= this.layout.clampX - 0.65 ? this.perkCounts.crossfire ?? 0 : 0;

    for (let i = 0; i < shotsToFire; i++) {
      const spreadX = (Math.random() - 0.5) * formationRadius * 1.5;
      const startX = THREE.MathUtils.clamp(this.playerX + spreadX, -muzzleLimit, muzzleLimit);
      const startZ = -0.6 - Math.random() * 0.45;
      const bulletKind = this.riflePickup === 'minigun' || titan || fever ? 'gold' : 'bullet';
      this.volleyCount += 1;
      // v2: muzzle flash at the front rank's rifles (rounds start deeper in the block, where it would be hidden)
      this.fxSprites.muzzle(startX, 1.05, Math.min(startZ, 0.1 - this.formationRadius), this.ammo ? AMMO_COLORS[this.ammo] : bulletKind === 'gold' ? 0xffc23a : undefined);
      if (crossfire > 0) {
        const diagonal = this.spawnProjectile(startX, 0.95, startZ, -Math.sign(this.playerX) * 10, -48,
          damagePerProjectile * PERK_EFFECTS.crossfireDamage(crossfire), 'ricochet', 0);
        if (diagonal) diagonal.rail = true;
      }
      // Chrono passive: every 6th volley is a piercing 2x crit rail round.
      // Blast Crits perk: every Nth volley is a fireball that splashes.
      const crit = this.commanderId === 'chrono' && this.volleyCount % CHRONO_CRIT_EVERY === 0;
      const fireball = !crit && this.explosiveEvery > 0 && this.volleyCount % this.explosiveEvery === 0;

      if (crit) {
        this.spawnProjectile(
          startX,
          1.0,
          startZ,
          0,
          -96,
          damagePerProjectile * getChronoCritMult(this.commanderLevel()),
          'crit',
          0, this.playerX
        );
        this.spawnBurst(startX, 1.0, startZ - 0.3, 0xb47aff, 2, 4);
      } else if (this.riflePickup === 'spread') {
        const splitDmg = damagePerProjectile * 0.42 * this.weaponDamage('spread');
        if (fireball) this.spawnProjectile(startX, 0.95, startZ, 0, -44, splitDmg, 'fireball', FIREBALL_RADIUS, this.playerX);
        else this.spawnProjectile(startX, 0.9, startZ, 0, -48, splitDmg, bulletKind, 0, this.playerX);
        this.spawnProjectile(startX, 0.9, startZ, -6.2, -47, splitDmg, bulletKind, 0);
        this.spawnProjectile(startX, 0.9, startZ, 6.2, -47, splitDmg, bulletKind, 0);
      } else if (fireball) {
        this.spawnProjectile(startX, 0.95, startZ, 0, -44, damagePerProjectile, 'fireball', FIREBALL_RADIUS, this.playerX);
      } else {
        this.spawnProjectile(startX, 0.9, startZ, 0, -48, damagePerProjectile, bulletKind, 0, this.playerX);
      }

      if (i === 0) {
        sound.playShot(this.riflePickup === 'minigun' ? 'minigun' : titan ? 'heavy' : this.riflePickup === 'spread' ? 'spread' : 'normal');
      }
    }
  }

  private updateSuperWeapons(dt: number, scrollDz: number): void {
    // Support DPS scales with the squad (~55-90% bonus encounter DPS) rather than flat numbers
    const squadBaseDps = this.squadDps();
    const clampX = this.layout.clampX;

    // 1. Attack Helicopter Gunship
    if (this.chopperTime > 0) {
      this.chopperTime = Math.max(0, this.chopperTime - dt);
      this.chopperVisual.root.visible = true;

      const chopperLimit = clampX * 0.78;
      const targetChopperX = THREE.MathUtils.clamp(this.playerX * 0.72, -chopperLimit, chopperLimit);
      const prevX = this.chopperVisual.root.position.x;
      const nextX = THREE.MathUtils.lerp(prevX, targetChopperX, Math.min(1, dt * 6));
      this.chopperVisual.root.position.set(
        nextX,
        5.35 + Math.sin(this.animTime * 4.2) * 0.2,
        -1.6 + Math.cos(this.animTime * 2.7) * 0.25
      );
      this.chopperVisual.root.rotation.z = THREE.MathUtils.clamp((prevX - nextX) * 2.4, -0.32, 0.32);
      this.chopperVisual.root.rotation.x = -0.15;
      this.chopperVisual.mainRotor.rotation.y += dt * 34;
      this.chopperVisual.tailRotor.rotation.x += dt * 42;

      // Twin rotary autocannons (~35% encounter DPS)
      this.chopperFireTimer += dt;
      if (this.chopperFireTimer >= 0.14) {
        this.chopperFireTimer = 0;
        const cx = this.chopperVisual.root.position.x;
        const aim = this.findPriorityTarget(cx, 0.45);
        const vx = aim ? THREE.MathUtils.clamp((aim.x - cx) * 2.2, -16, 16) : 0;
        const cannonDmg = Math.max(8, squadBaseDps * 0.028) * this.weaponDamage('helicopter');
        this.spawnProjectile(cx - 0.65, 4.3, -2.2, vx, -56, cannonDmg, 'gold', 0);
        this.spawnProjectile(cx + 0.65, 4.3, -2.2, vx, -56, cannonDmg, 'gold', 0);
        sound.playHelicopterCannon();
      }

      // Homing Explosive Rockets every 1.1s (~35% encounter DPS + splash)
      this.chopperRocketTimer += dt;
      if (this.chopperRocketTimer >= 1.1) {
        this.chopperRocketTimer = 0;
        const cx = this.chopperVisual.root.position.x;
        const aim = this.findPriorityTarget(cx, 0.45);
        const vx = aim ? THREE.MathUtils.clamp((aim.x - cx) * 2.4, -18, 18) : 0;
        const rocketDmg = Math.max(45, squadBaseDps * 0.38) * this.weaponDamage('helicopter');
        this.spawnProjectile(cx, 4.0, -2.4, vx, -44, rocketDmg, 'rocket', 2.4);
        sound.playAction('rocket');
      }

      if (this.chopperTime <= 0) {
        this.chopperVisual.root.visible = false;
      }
    }

    // 2. Armored Tank Support (~55% encounter DPS + splash shells)
    if (this.tankTime > 0) {
      this.tankTime = Math.max(0, this.tankTime - dt);
      this.tankVisual.root.visible = true;

      const desiredTankX = THREE.MathUtils.clamp(
        this.playerX + (this.playerX > 0 ? -1.75 : 1.75),
        -(clampX - 0.15),
        clampX - 0.15
      );
      const tankX = THREE.MathUtils.lerp(this.tankVisual.root.position.x, desiredTankX, Math.min(1, dt * 6));
      this.tankVisual.root.position.set(tankX, Math.abs(Math.sin(this.animTime * 14)) * 0.04, 1.4);

      this.tankFireTimer += dt;
      if (this.tankFireTimer >= 1.15) {
        this.tankFireTimer = 0;
        const aim = this.findPriorityTarget(tankX, 0.45);
        const vx = aim ? THREE.MathUtils.clamp((aim.x - tankX) * 1.9, -15, 15) : 0;
        this.tankVisual.turret.rotation.y = -vx * 0.03;
        const shellDmg = Math.max(58, squadBaseDps * 0.62) * this.weaponDamage('tank');
        this.spawnProjectile(tankX, 1.05, 0.1, vx, -46, shellDmg, 'shell', 2.9);
        this.fxSprites.muzzle(tankX, 1.05, -0.3, 0xffb347, true);
        this.spawnBurst(tankX, 1.05, -0.3, 0xffcc44, 6, 4);
        sound.playAction('cannon');
      }

      if (this.tankTime <= 0) {
        this.tankVisual.root.visible = false;
      }
    }

    // 3. Plasma Laser Beam: continuous piercing beam straight down the squad's lane
    if (this.laserTime > 0) {
      this.laserTime = Math.max(0, this.laserTime - dt);
      const beam = this.laserVisual;
      beam.root.visible = true;
      beam.root.position.set(this.playerX, 0.95, -0.9);
      const flicker = 1 + Math.sin(this.animTime * 46) * 0.14;
      beam.root.scale.set(flicker, 1, LASER_REACH);
      beam.muzzle.scale.set(1 / flicker, 1, 1 / LASER_REACH);
      const glowMat = beam.glow.material as THREE.MeshBasicMaterial;
      glowMat.opacity = 0.34 + Math.sin(this.animTime * 30) * 0.1;

      this.laserTick -= dt;
      if (this.laserTick <= 0) {
        this.laserTick = 0.1;
        this.applyLaserTick(Math.max(4, squadBaseDps * 0.85 * 0.1) * this.weaponDamage('laser'));
        sound.playLaserPulse();
      }

      if (this.laserTime <= 0) {
        beam.root.visible = false;
      }
    }

    // 4. Carpet Bomber Jet
    this.updateAirstrike(dt, scrollDz, squadBaseDps);

    // 5. Railgun Snipers: timed piercing rounds
    if (this.riflePickup === 'sniper') {
      this.sniperTimer += dt;
      if (this.sniperTimer >= RAIL_FIRE_INTERVAL) {
        this.sniperTimer = 0;
        const aim = this.findPriorityTarget(this.playerX, 0.9);
        let dirX = 0;
        let dirZ = -1;
        if (aim) {
          const dx = aim.x - this.playerX;
          const dz = Math.min(-4, aim.z + 0.8);
          const len = Math.hypot(dx, dz);
          dirX = dx / len;
          dirZ = dz / len;
        }
        const railDmg = Math.max(26, squadBaseDps * 0.22) * this.weaponDamage('sniper');
        this.spawnProjectile(this.playerX, 1.15, -0.8, dirX * 118, dirZ * 118, railDmg, 'rail', 0);
        this.spawnBurst(this.playerX, 1.15, -1.0, 0xc28bff, 5, 4.5);
        this.spawnBurst(this.playerX, 1.15, -1.0, 0xffd447, 3, 3.5);
        sound.playShot('sniper');
      }
    }

    // 6. Twin Combat Drones flanking the squad
    if (this.droneTime > 0) {
      this.droneTime = Math.max(0, this.droneTime - dt);
      const droneLimit = this.layout.bridgeWidth / 2 - 0.5;
      for (let i = 0; i < this.droneVisuals.length; i++) {
        const drone = this.droneVisuals[i];
        const side = i === 0 ? -1 : 1;
        drone.root.visible = true;
        const desiredX = THREE.MathUtils.clamp(this.playerX + side * 2.2, -droneLimit, droneLimit);
        const dronePosX = THREE.MathUtils.lerp(drone.root.position.x, desiredX, Math.min(1, dt * 7));
        drone.root.position.set(
          dronePosX,
          2.55 + Math.sin(this.animTime * 5.2 + i * 2.1) * 0.16,
          -0.5 + Math.cos(this.animTime * 3.1 + i) * 0.14
        );
        for (const rotor of drone.rotors) rotor.rotation.y += dt * 48;

        const aim = this.findPriorityTarget(dronePosX, 0.2);
        let dirX = 0;
        let dirZ = -1;
        if (aim) {
          const dx = aim.x - dronePosX;
          const dz = Math.min(-3, aim.z + 1.2);
          const len = Math.hypot(dx, dz);
          dirX = dx / len;
          dirZ = dz / len;
        }
        // Nose (-Z) swivels toward the current target
        drone.root.rotation.y = THREE.MathUtils.lerp(
          drone.root.rotation.y,
          Math.atan2(-dirX, -dirZ),
          Math.min(1, dt * 10)
        );
        drone.root.rotation.z = Math.sin(this.animTime * 4 + i) * 0.08;

        this.droneFireTimers[i] += dt;
        if (this.droneFireTimers[i] >= 0.15) {
          this.droneFireTimers[i] = 0;
          if (aim) {
            const droneDmg = Math.max(5, squadBaseDps * 0.045) * this.weaponDamage('drone');
            this.spawnProjectile(dronePosX, 2.3, -0.9, dirX * 62, dirZ * 62, droneDmg, 'drone', 0);
            sound.playAction('droneShot');
          }
        }
      }

      if (this.droneTime <= 0) {
        for (const d of this.droneVisuals) d.root.visible = false;
      }
    }
  }

  /** Damages everything standing in the beam. Pierces all targets and ignores Shieldbearer shields. */
  private applyLaserTick(dmg: number): void {
    const px = this.playerX;
    const laneHalf = this.layout.laneCount === 3 ? 1.9 : 2.15;

    for (const k of this.knights) {
      if (k.dead || k.z > 1 || k.z < -LASER_REACH) continue;
      if (Math.abs(k.x - px) <= 1.0 * k.scale + 0.7) {
        this.damageKnight(k, dmg, px, k.z, 'pierce');
      }
    }
    for (const b of this.barrels) {
      if (b.broken || b.z > 1 || b.z < -LASER_REACH) continue;
      if (Math.abs(b.x - px) <= laneHalf) {
        this.damageBarrel(b, dmg, px);
      }
    }
    for (const h of this.hordes) {
      if (h.dead || h.z > 1.5 || h.z < -LASER_REACH) continue;
      if (Math.abs(h.x - px) <= laneHalf) {
        this.damageHorde(h, dmg * 1.25, px, h.z + 0.6);
      }
    }
    for (const g of this.gates) {
      if (g.triggered || g.z > 0 || g.z < -LASER_REACH) continue;
      if (Math.abs(g.x - px) > g.width * 0.5) continue;
      if (g.op === 'mystery') this.rollMysteryGate(g, dmg, px);
      else if (g.shootable && g.value < g.maxValue) this.chargeGate(g, dmg, px);
    }
    for (const kg of this.kegs) {
      if (kg.exploded || kg.z > 1 || kg.z < -LASER_REACH) continue;
      if (Math.abs(kg.x - px) <= 1.2) this.damageKeg(kg, dmg, px);
    }
    for (const t of this.turrets) {
      if (t.captured || t.gone || t.z > 1 || t.z < -LASER_REACH) continue;
      if (Math.abs(t.x - px) <= 1.9) this.damageTurret(t, dmg, px);
    }
    for (const py of this.pylons) {
      if (py.active && Math.abs(py.x - px) <= PYLON_HIT_HALF + 0.4) this.damagePylon(py, dmg, px);
    }
  }

  /** Two strafing passes, 4 bombs each: a rolling carpet of 8 explosions across ALL lanes ahead. */
  private updateAirstrike(dt: number, scrollDz: number, squadBaseDps: number): void {
    if (!this.airstrikeActive && this.airstrikeQueued > 0) {
      this.airstrikeQueued -= 1;
      this.airstrikeActive = true;
      this.airstrikeElapsed = 0;
      this.airstrikeDropped = 0;
      this.airstrikePass = -1;
    }

    if (this.airstrikeActive) {
      this.airstrikeElapsed += dt;
      const pass = this.airstrikeElapsed < AIRSTRIKE_PASS_GAP ? 0 : 1;
      const local = (this.airstrikeElapsed - pass * AIRSTRIKE_PASS_GAP) / AIRSTRIKE_PASS_TIME;
      const jet = this.jetVisual;

      if (pass !== this.airstrikePass) {
        this.airstrikePass = pass;
        sound.playAirstrikeRoar();
        this.shakeStrength = Math.max(this.shakeStrength, 0.16);
      }

      if (local <= 1) {
        const dir = pass === 0 ? 1 : -1;
        const sweep = this.layout.clampX * 0.6;
        jet.root.visible = true;
        jet.root.position.set(
          THREE.MathUtils.lerp(-sweep * dir, sweep * dir, local),
          9.4 - Math.sin(local * Math.PI) * 1.9,
          THREE.MathUtils.lerp(20, -84, local)
        );
        jet.root.rotation.set(0.05, -dir * 0.06, -dir * 0.32 * Math.cos(local * Math.PI));
        const flame = 0.8 + Math.sin(this.animTime * 60) * 0.25;
        for (const g of jet.engineGlow) g.scale.set(1, flame, 1);
      } else {
        jet.root.visible = false;
      }

      // Release bombs in sequence under the jet
      while (this.airstrikeDropped < AIRSTRIKE_BOMBS) {
        const idx = this.airstrikeDropped;
        const dropPass = Math.floor(idx / 4);
        const slot = idx % 4;
        const dropAt = dropPass * AIRSTRIKE_PASS_GAP + 0.5 + slot * 0.4;
        if (this.airstrikeElapsed < dropAt) break;

        const lanes = this.layout.laneXs;
        const bomb = this.bombs[idx];
        bomb.active = true;
        bomb.t = 0;
        bomb.sx = jet.root.position.x;
        bomb.sy = jet.root.position.y - 0.5;
        bomb.sz = jet.root.position.z;
        bomb.tx = lanes[(idx + dropPass) % lanes.length];
        bomb.tz = -(9 + slot * 9.5);
        bomb.damage = Math.max(140, squadBaseDps * 1.5) * this.weaponDamage('airstrike');
        bomb.mesh.visible = true;
        this.airstrikeDropped += 1;
      }

      if (this.airstrikeElapsed >= AIRSTRIKE_DURATION) {
        this.airstrikeActive = false;
        jet.root.visible = false;
      }
    }

    // Falling bombs ride along with the scrolling bridge
    for (const bomb of this.bombs) {
      if (!bomb.active) continue;
      bomb.t += dt / 0.45;
      bomb.tz += scrollDz;
      const p = Math.min(1, bomb.t);
      bomb.mesh.position.set(
        THREE.MathUtils.lerp(bomb.sx, bomb.tx, p),
        THREE.MathUtils.lerp(bomb.sy, 0.4, p * p),
        THREE.MathUtils.lerp(bomb.sz, bomb.tz, p)
      );
      bomb.mesh.rotation.set(Math.PI * 0.5 * (1 - p) + Math.PI, 0, this.animTime * 6);
      if (p >= 1) {
        bomb.active = false;
        bomb.mesh.visible = false;
        this.detonateCarpetBomb(bomb.tz, bomb.damage);
      }
    }
  }

  private scrollSpans(scrollDz: number): void {
    this.env.bridgeTexture.offset.y += scrollDz * this.env.deckScrollFactor;
    this.env.chasmTexture.offset.y += scrollDz * (this.env.chasmTexture.repeat.y / 280) * 0.55;

    for (const chunk of this.env.propChunks) {
      chunk.position.z += scrollDz;
      if (chunk.position.z > 32) {
        chunk.reset();
        chunk.position.z -= this.env.propChunks.length * this.env.chunkLength;
      }
    }
  }

  private damageDeck(x: number, z: number, heavy = false): void {
    if (this.crossing || !this.env.motes.visible) return;
    this.battlefield.strike(this.env.propChunks, this.layout.bridgeWidth / 2, x, z, heavy);
  }

  private detonateCarpetBomb(z: number, dmg: number): void {
    this.damageDeck(0, z, true);
    const band = 4.8;
    sound.playExplosion(true);
    this.shakeStrength = Math.max(this.shakeStrength, 0.3);
    for (const lx of this.layout.laneXs) {
      this.spawnBurst(lx, 1.0, z, 0xff8822, 12, 10);
      this.spawnBurst(lx, 1.3, z, 0xffee55, 7, 7.5);
      this.spawnBurst(lx, 0.6, z, 0x2a2a2e, 5, 8);
    }

    for (const k of this.knights) {
      if (!k.dead && Math.abs(k.z - z) <= band + k.scale) {
        this.damageKnight(k, dmg, k.x, k.z, 'explosive');
      }
    }
    for (const b of this.barrels) {
      if (!b.broken && Math.abs(b.z - z) <= band) {
        this.damageBarrel(b, dmg, b.x);
      }
    }
    for (const h of this.hordes) {
      if (!h.dead && Math.abs(h.z - z) <= band + 1) {
        this.damageHorde(h, dmg * 1.3, h.x, h.z);
      }
    }
    // Carpet bombs also flatten lane blockers
    for (const o of this.obstacles) {
      if (!o.hit && Math.abs(o.z - z) <= band) {
        this.shatterObstacle(o);
      }
    }
    for (const kg of this.kegs) {
      if (!kg.exploded && Math.abs(kg.z - z) <= band) this.damageKeg(kg, dmg, kg.x);
    }
    for (const t of this.turrets) {
      if (!t.captured && !t.gone && Math.abs(t.z - z) <= band) this.damageTurret(t, dmg, t.x);
    }
  }

  /**
   * Closest worthwhile target for a support weapon. Returns a shared scratch object (valid until the
   * next call): the chopper, tank, drones and mech all ask several times a second and used to allocate
   * a result plus one candidate object per improvement every time.
   */
  private findPriorityTarget(fromX: number, xWeight: number): { x: number; z: number } | null {
    const aim = this.aimScratch;
    let bestScore = Infinity;

    for (const k of this.knights) {
      if (k.dead || k.z < -58 || k.z > 2) continue;
      const score = -k.z + Math.abs(k.x - fromX) * xWeight;
      if (score < bestScore) {
        bestScore = score;
        aim.x = k.x;
        aim.z = k.z;
      }
    }
    for (const b of this.barrels) {
      if (b.broken || b.z < -56 || b.z > 2) continue;
      const score = -b.z + Math.abs(b.x - fromX) * (xWeight + 0.1);
      if (score < bestScore) {
        bestScore = score;
        aim.x = b.x;
        aim.z = b.z;
      }
    }
    for (const h of this.hordes) {
      if (h.dead || h.z < -55 || h.z > 2) continue;
      const score = -h.z + Math.abs(h.x - fromX) * (xWeight + 0.1);
      if (score < bestScore) {
        bestScore = score;
        aim.x = h.x;
        aim.z = h.z;
      }
    }
    return bestScore === Infinity ? null : aim;
  }

  // -------------------------------------------------------------------------
  // Gates
  // -------------------------------------------------------------------------

  private updateGates(dt: number, scrollDz: number): void {
    this.rollableGates.length = 0;
    // Backing through a gate presents its face between the camera and the
    // army. Resolve from the rear line so the number never hides the squad.
    const retreat = this.crossing?.leg === 'retreat';
    const pickupZ = retreat ? DEFENSE_LINE_Z + 1.2 : 1.2;
    const headroom = Math.max(this.titanBlend, regimentRank(this.squadCount) >= 4 ? 1 : 0);
    this.gateHeadroom += (headroom - this.gateHeadroom) * Math.min(1, dt * 6);
    for (const gate of this.gates) {
      if (gate.triggered) {
        if (gate.pickupFlash > 0) {
          gate.pickupFlash = Math.max(0, gate.pickupFlash - dt);
          gate.z += scrollDz;
          gate.visual.root.position.z = gate.z;
          // Only collapse after the choice resolves, so the slab clears the formation.
          const life = gate.pickupFlash / GATE_PICKUP_FLASH;
          if (!gate.visual.panelMat.transparent) gate.visual.panelMat.transparent = true;
          gate.visual.panelMat.opacity = .97 * life * life;
          gate.visual.root.scale.set(1 + .12 * Math.sin(Math.PI * life), life, life);
          gate.visual.root.visible = gate.pickupFlash > 0;
        }
        continue;
      }
      if (gate.op === 'mystery' && !gate.mysteryLocked && gate.z > -76) this.rollableGates.push(gate);
      gate.z += scrollDz;
      gate.visual.root.position.z = gate.z;
      if (!retreat) gate.visual.root.position.y = gateLift(gate.z, this.squadFrontOz, this.gateHeadroom, gate.compact);
      if (gate.crowned && !this.crownHintShown && gate.z > -46 && gate.z < -20 && !this.bannerText) {
        this.crownHintShown = true;
        this.showBanner('TAKE 3 CROWNS · WIN +100 G');
      }
      this.positionMovingGate(gate);
      if (gate.rollCooldown > 0) gate.rollCooldown -= dt;
      if (gate.rollFlash > 0) {
        // Gold flash on the frame after a roll, fading back to the purple marquee glow
        gate.rollFlash = Math.max(0, gate.rollFlash - dt);
        const f = gate.rollFlash / 0.2;
        this.tmpColor.setHex(0x8a3cff).lerp(MYSTERY_FLASH_GOLD, f);
        gate.visual.frameMat.emissive.copy(this.tmpColor);
        gate.visual.frameMat.emissiveIntensity = 0.9 + f * 1.6;
      }

      const appear = this.stepAppear(gate, dt) * (gate.compact ? this.cascadeHeight(gate.z) : 1);
      if (gate.flashTimer > 0) {
        gate.flashTimer -= dt;
        const s = 1 + gate.flashTimer * 0.5;
        gate.visual.root.scale.set(s, s * appear, 1);
      } else {
        gate.visual.root.scale.set(1, appear, 1);
      }

      if (retreat && gate.z < pickupZ) {
        if (!gate.visual.panelMat.transparent) gate.visual.panelMat.transparent = true;
        gate.visual.panelMat.opacity = .97 * THREE.MathUtils.smoothstep(gate.z, 0, pickupZ);
      }
      if (gate.z >= -1.0 && gate.z <= pickupZ && !this.gateDormant(gate)) {
        // A deal like this is never struck by brushing the post
        const halfW = gate.width * 0.5 + (gate.greed || gate.cashOut ? -0.15 : 0.35);
        if (this.crossing) {
          const x = this.crossing.formationX;
          if (gate.x * x > 0 && Math.abs(x - gate.x) <= gate.width / 2 + this.crossing.halfWidth) this.triggerGate(gate);
        } else if (Math.abs(this.playerX - gate.x) <= halfW) {
          this.triggerGate(this.pickClosestSibling(gate));
        }
      } else if (retreat ? gate.z < -1 : gate.z > 4.5) {
        gate.triggered = true;
        gate.visual.root.visible = false;
      }
    }
  }

  /** On 3-lane rows the trigger zones touch, so always resolve to the card the squad is actually under. */
  private pickClosestSibling(gate: GateEntity): GateEntity {
    if (gate.compact) return gate;
    let best = gate;
    let bestDist = Math.abs(this.playerX - gate.x);
    for (const other of this.gates) {
      if (other === gate || other.triggered || other.compact || this.gateDormant(other)) continue;
      if (other.rowZ !== gate.rowZ) continue;
      const d = Math.abs(this.playerX - other.x);
      if (d < bestDist && d <= other.width * 0.5 + 0.35) {
        best = other;
        bestDist = d;
      }
    }
    return best;
  }

  /**
   * Shoot-to-roll: bullets bank damage on a `?` gate, and every ~0.2s of squad fire (never faster
   * than once per 0.28s) advances the card to the next prize in the roulette. Stop shooting, or step
   * out of the lane, and the card stays put: walking through pays whatever it shows.
   */
  private rollMysteryGate(gate: GateEntity, dmg: number, hitX: number): void {
    if (gate.triggered || gate.mysteryLocked || this.phase !== 'playing') return;
    this.idleTimer = 0;
    this.idleTimer = 0;
    const threshold = Math.max(6, this.squadDps() * MYSTERY_ROLL_FIRE_SECONDS);
    // Banked damage is capped at one roll, so the reel stops the moment the shooting does
    gate.rollAccum = Math.min(threshold, gate.rollAccum + dmg);
    if (Math.random() < 0.35) this.spawnBurst(hitX, 1.3, gate.z + 0.2, 0xffd447, 1, 3.5);
    if (gate.rollAccum < threshold || gate.rollCooldown > 0) return;

    gate.rollAccum = 0;
    gate.rollCooldown = MYSTERY_ROLL_COOLDOWN;
    // Next prize in the list, skipping ones that would be wasted right now
    for (let step = 0; step < MYSTERY_PRIZES.length; step++) {
      gate.mysteryPrize = (gate.mysteryPrize + 1) % MYSTERY_PRIZES.length;
      if (this.mysteryPrizeUsable(MYSTERY_PRIZES[gate.mysteryPrize])) break;
    }
    this.showMysteryPrize(gate);
    gate.rollFlash = 0.2;
    gate.flashTimer = 0.12;
    sound.playMetalHit();
    this.spawnBurst(gate.x, 1.5, gate.z, 0xffd447, 6, 5.5);
  }

  /** No surprise hordes while a boss is on the bridge, and no OVERDRIVE refill on a full meter. */
  private mysteryPrizeUsable(effect: MysteryEffect): boolean {
    if (effect === 'ambush') return !this.isBossAlive();
    if (effect === 'overdrive') return this.overdrive < 100 && !this.ultimateBusy();
    return true;
  }

  private recordGateChoice(positive: boolean): void {
    if (this.env.motes.visible && !this.isGateTrial && !this.isTutorial) {
      this.gateWave.collect(positive, this.animTime);
    }
  }

  private triggerGate(gate: GateEntity): void {
    if (gate.triggered) return;
    gate.triggered = true;
    gate.pickupFlash = GATE_PICKUP_FLASH;
    gate.visual.frameMat.color.setHex(0xffffff);
    gate.visual.frameMat.emissive.setHex(0xffeaaa);
    gate.visual.frameMat.emissiveIntensity = 1.8;
    this.shocks.ring(gate.x, gate.z, gate.width * 0.65, 0xffe69a, GATE_PICKUP_FLASH);

    if (!gate.compact) {
      for (const other of this.gates) {
        if (!other.triggered && !other.compact && other.rowZ === gate.rowZ) {
          other.triggered = true;
          other.visual.root.visible = false;
        }
      }
    }
    if (gate.crowned && this.victoryTimer < 0) {
      this.crowns++;
      this.showBanner(`CROWN ${this.crowns}/3 · +${crownGold(this.crowns)} G ON VICTORY`);
      this.spawnBurst(gate.x, 2.95, gate.z, 0xffcc39, 14, 4);
    }
    if (gate.greed || gate.cashOut) {
      this.claimGreed(gate);
      return;
    }
    if (gate.op === 'mystery') {
      this.claimMystery(gate);
      return;
    }

    const positive = isGatePositive(gate.op, gate.value);
    this.recordGateChoice(positive);
    const label = formatGateLabel(gate.op, gate.value);

    if (gate.op === 'add') {
      this.losses.add('gate', Math.min(this.squadCount, -gate.value));
      this.squadCount = Math.max(0, this.squadCount + gate.value);
    } else if (gate.op === 'mul') {
      const multiplied = Math.max(1, Math.round(this.squadCount * gate.value));
      this.squadCount = this.crossing ? multiplied : Math.min(9999, multiplied);
    } else if (gate.op === 'firerate') {
      this.fireRateBonus += gate.value / 100;
    } else if (gate.op === 'damage') {
      this.damageBonus += gate.value / 100;
    }

    if (positive) {
      const precision = this.perkCounts.precision ?? 0;
      if (precision && !gate.compact && Math.abs(this.playerX - gate.x) <= gate.width / 6) {
        const before = this.overdrive;
        this.addOverdrive(PERK_EFFECTS.precisionCharge(precision), true);
        if (this.overdrive > before) this.popText('PRECISION!', '#9affdb', gate.x, 2.8, 0, 'precision');
        if (this.pairs.has('watchtower') && ++this.centeredGates % PAIR_EFFECTS.watchtowerGates === 0) {
          this.aegisCharges += 1;
          this.aegisFlash = 1;
          this.popText('+1 SHIELD', '#ffd447', gate.x, 2.8, 0, 'precision');
        }
      }
      if (gate.compact && gate.op === 'add') {
        this.cascadeStreakTotal += gate.value;
        this.cascadeStreakTimer = 0.75;
        sound.playGateCue('small', 'latch');
        this.spawnBurst(gate.x, 1.0, 0, 0x3ec8ff, 5, 5.5);
        // Single cumulative climbing popup in dedicated slot so labels never overlap!
        this.popText(`+${this.cascadeStreakTotal}`, '#4ee2ff', gate.x, 2.1, gate.z, 'cascade');
      } else {
        const isBig = gate.op === 'mul' || gate.value >= 10 || gate.op !== 'add';
        sound.playGateCue(isBig ? 'big' : 'small', 'latch');
        if (this.env.motes.visible) this.gateShards.open(gate.x, gate.width, isBig);
        this.spawnBurst(gate.x, 1.0, 0, 0x3ec8ff, 14, 6);
        if (gate.op === 'damage' || gate.op === 'firerate') {
          this.shakeStrength = Math.max(this.shakeStrength, 0.16);
          this.onFx('flash-cyan');
        } else {
          this.popText(label, '#4ee2ff', gate.x, 1.9, 0);
        }
      }
    } else {
      sound.playGateCue('loss', 'latch');
      this.shakeStrength = Math.max(this.shakeStrength, 0.14);
      this.spawnBurst(gate.x, 1.0, 0, 0xff3b3b, 14, 6.5);
      this.popText(label, '#ff5c5c', gate.x, 1.9, 0);
    }
  }

  /** Shootable gates charge up to a hard cap (+5..+10). */
  private chargeGate(g: GateEntity, dmg: number, hitX: number): void {
    if (g.op === 'mystery' || g.value >= g.maxValue) return;
    this.idleTimer = 0;
    g.damageAccum += dmg;
    g.flashTimer = 0.07;
    if (g.damageAccum >= g.hitsPerStep) {
      const steps = Math.floor(g.damageAccum / g.hitsPerStep);
      g.damageAccum -= steps * g.hitsPerStep;
      const wasNeg = g.value < 0;
      g.value = Math.min(g.maxValue, g.value + steps);
      const isMaxed = g.value >= g.maxValue;
      g.visual.refresh(g.op, g.value, isMaxed);
      if (isMaxed || (wasNeg && g.value >= 0)) {
        sound.playGateCue('big');
        this.spawnBurst(g.x, 1.5, g.z, isMaxed ? 0xffd447 : 0x3ec8ff, 12, 6.5);
      } else {
        sound.playMetalHit();
      }
    }
    this.spawnImpact(hitX, 1.1, g.z + 0.2, 'gate');
  }

  // -------------------------------------------------------------------------
  // Barrel caches & super-weapon pickups
  // -------------------------------------------------------------------------

  private updateBarrels(dt: number, scrollDz: number): void {
    const crashHalf = this.layout.laneCount === 3 ? 1.9 : 2.15;

    for (const b of this.barrels) {
      if (b.collected) continue;
      b.z += scrollDz;
      b.rewardZ = b.z - 1.25;
      b.visual.root.position.z = b.z;
      b.visual.root.scale.setScalar(this.stepAppear(b, dt));

      b.visual.rewardPickup.position.y = (b.broken ? 1.55 : 2.45) + Math.sin(this.animTime * 4.4 + b.x) * 0.2;
      b.visual.rewardModel.rotation.y = this.animTime * 1.8 + b.x;

      if (b.shakeTimer > 0) {
        b.shakeTimer -= dt;
        b.visual.barrelsGroup.position.x = (Math.random() - 0.5) * 0.16;
      } else {
        b.visual.barrelsGroup.position.x = 0;
      }

      b.visual.hitFlash.update(dt);

      if (!b.broken) {
        // Crashing into unbroken barrels hurts your squad AND DESTROYS the cache reward!
        if (b.z >= -1.0 && b.z <= 1.2 && Math.abs(this.playerX - b.x) < crashHalf) {
          const loss = this.loseTroops(0.2, 6, 'cache');
          this.popText(loss > 0 ? `-${loss} · CACHE LOST!` : 'CACHE LOST!', '#ff5c5c', b.x, 1.8, 0);
          this.shakeStrength = Math.max(this.shakeStrength, 0.28);
          this.breakBarrels(b, false);
        } else if (b.z > 6) {
          b.collected = true;
          b.visual.root.visible = false;
        }
      } else if (!b.destroyedByCrash) {
        // Shot open! Golden super-weapon pickup glides toward player as it approaches
        const distX = Math.abs(this.playerX - b.x);
        if (b.rewardZ > -9 && distX < 3.8) {
          b.x = THREE.MathUtils.lerp(b.x, this.playerX, Math.min(1, dt * 6));
          b.visual.root.position.x = b.x;
        }
        if (b.rewardZ >= -3.4 && b.rewardZ <= 2.4 && Math.abs(this.playerX - b.x) < 3.2) {
          this.collectSuperWeapon(b);
        } else if (b.rewardZ > 5.5) {
          b.collected = true;
          b.visual.root.visible = false;
        }
      }
    }
  }

  private breakBarrels(b: BarrelEntity, earnedByShooting: boolean): void {
    b.broken = true;
    b.visual.barrelsGroup.visible = false;
    b.visual.hpSprite.sprite.visible = false;
    sound.playAction('ironCrash');
    if (earnedByShooting) sound.playExplosion(true);
    this.shakeStrength = Math.max(this.shakeStrength, earnedByShooting ? 0.3 : 0.25);
    this.fxSprites.blast(b.x, 1, b.z, 0xff8c22, 1.3);
    this.spawnDebris(b.x, 1, b.z, 0x51658f, 14, 8.5, 1.5, 0.8);
    this.spawnDebris(b.x, 1, b.z, 0xffad4b, 12, 9, 0.9, 0.7);
    this.spawnDebris(b.x, 0.7, b.z, 0x303236, 6, 7, 1.1, 0.7);

    if (earnedByShooting) {
      const gold = this.bounty(b.coinReward);
      this.runCoins += gold;
      if (gold > 0) this.popText(`+${gold.toLocaleString('en-US')}G`, '#ffd84d', b.x, 2.0, b.z);
      this.addCombo(3);
      this.addOverdrive(14);
    } else {
      // Cache destroyed by ramming — no free super-weapon!
      b.destroyedByCrash = true;
      b.collected = true;
      b.visual.rewardPickup.visible = false;
      b.visual.root.visible = false;
    }
  }

  /** Stop the previous pickup before another weapon or mystery power takes its place. */
  private clearPickup(): void {
    this.ammo = null;
    this.ammoTime = 0;
    this.riflePickup = null;
    this.rifleTime = 0;
    this.chopperFireTimer = 0;
    this.chopperRocketTimer = 0;
    this.tankFireTimer = 0;
    this.droneFireTimers[0] = 0;
    this.droneFireTimers[1] = 0.08;
    this.sniperTimer = 0;
    this.chopperTime = 0;
    this.tankTime = 0;
    this.laserTime = 0;
    this.droneTime = 0;
    this.airstrikeActive = false;
    this.airstrikeQueued = 0;
    this.airstrikeElapsed = 0;
    this.airstrikeDropped = 0;
    this.airstrikePass = -1;
    this.teslaTime = 0;
    this.teslaTimer = 0;
    this.teslaOvercharge = 0;
    this.titanTime = 0;
    this.meteorQueue = 0;
    this.meteorTimer = 0;
    this.hideSupportEffects();
  }

  private hideSupportEffects(): void {
    this.chopperVisual.root.visible = false;
    this.tankVisual.root.visible = false;
    this.laserVisual.root.visible = false;
    this.jetVisual.root.visible = false;
    for (const d of this.droneVisuals) d.root.visible = false;
    for (const b of this.bombs) {
      b.active = false;
      b.mesh.visible = false;
    }

    for (const m of this.meteors) {
      m.active = false;
      m.mesh.visible = false;
    }
  }

  private collectSuperWeapon(b: BarrelEntity): void {
    b.collected = true;
    b.visual.root.visible = false;
    const px = this.playerX;
    const escorts = PERK_EFFECTS.escortTroops(this.perkCounts.escort ?? 0);
    if (escorts) {
      this.squadCount += escorts;
      this.popText(`ESCORT +${escorts}`, '#9affdb', px, 2.4, 0, 'escort');
    }
    sound.playPowerup();
    this.shakeStrength = Math.max(this.shakeStrength, 0.36);
    this.onFx('flash-gold');
    this.shocks.ring(px, 0, 5.2, 0xffd84d, 0.45);
    this.spawnBurst(px, 1.6, 0, 0xffe44d, 22, 8);
    this.clearPickup();
    if (isAmmo(b.reward)) {
      this.ammo = b.reward;
      this.ammoTime = AMMO_SECONDS;
      this.showBanner(WEAPON_LABELS[b.reward] + ' LOADED');
      return;
    }
    const duration = this.weaponDuration(b.reward, b.rewardDuration);

    switch (b.reward) {
      case 'helicopter':
        this.chopperMaxTime = duration;
        this.chopperTime = duration;
        this.chopperVisual.root.position.set(px * 0.7, 9.0, 2);
        break;
      case 'tank':
        this.tankMaxTime = duration;
        this.tankTime = duration;
        this.tankVisual.root.position.set(px, 0, 1.4);
        break;
      case 'minigun':
      case 'spread':
      case 'sniper':
        this.riflePickup = b.reward;
        this.rifleMaxTime = duration;
        this.rifleTime = duration;
        this.sniperTimer = RAIL_FIRE_INTERVAL;
        break;
      case 'laser':
        this.laserMaxTime = duration;
        this.laserTime = duration;
        this.laserTick = 0;
        break;
      case 'airstrike':
        this.airstrikeQueued += 1;
        // A bombing run is a fixed 6s, so upgrade time is banked: every 6s of it buys a bonus run
        // (Lv.5 = +6s = two runs per cache)
        this.airstrikeBank += getWeaponDurationBonus(this.save, 'airstrike');
        while (this.airstrikeBank >= AIRSTRIKE_DURATION) {
          this.airstrikeBank -= AIRSTRIKE_DURATION;
          this.airstrikeQueued += 1;
        }
        break;
      case 'drone':
        this.droneMaxTime = duration;
        this.droneTime = duration;
        this.droneVisuals.forEach((d, i) => {
          if (!d.root.visible) d.root.position.set(px + (i === 0 ? -2.2 : 2.2), 7, 1.5);
        });
        break;
      case 'tesla':
        this.teslaMaxTime = duration;
        this.teslaTime = duration;
        this.teslaTimer = 0;
        sound.playZap('surge');
        this.shocks.ring(px, 0, 5, 0x7fe4ff, 0.5);
        break;
    }
    this.emitHud();
  }

  // -------------------------------------------------------------------------
  // Lane blockers / pillars
  // -------------------------------------------------------------------------

  private animateObstacle(o: ObstacleEntity): void {
    const pulse = 0.6 + Math.sin(this.animTime * 7 + o.x) * 0.4;
    (o.visual.chevron.material as THREE.MeshBasicMaterial).opacity = 0.5 + pulse * 0.45;
    // Chevrons flow toward the squad
    o.visual.chevronTexture.offset.y = -(this.animTime * 1.3) % 1;
    o.visual.beacon.scale.setScalar(0.8 + pulse * 0.6);
  }

  private updateObstacles(dt: number, scrollDz: number): void {
    for (const o of this.obstacles) {
      if (o.hit) continue;
      o.z += scrollDz;
      if (o.slideFrom !== undefined) {
        const rail = this.layout.bridgeWidth / 2 - o.width / 2;
        o.x = slidingBlockX(o.z, o.slideFrom, rail);
        // Aim the warning tape along the current leg of the skid.
        o.visual.chevron.rotation.order = 'YXZ';
        o.visual.chevron.rotation.y = Math.atan((rail + Math.abs(o.slideFrom)) / BLOCK_CROSSING_LENGTH)
          * Math.sign(o.slideFrom) * (o.z < BLOCK_BANK_Z ? -1 : 1);
      }
      o.visual.root.position.set(o.x, 0, o.z);
      o.visual.root.scale.setScalar(this.stepAppear(o, dt));
      if (this.crossing && o.z > 3) {
        o.hit = true;
        o.visual.root.visible = false;
        continue;
      }
      if (o.z < -80) continue;
      this.animateObstacle(o);

      if (o.z >= -1.0 && o.z <= 1.2 && Math.abs((this.crossing?.formationX ?? this.playerX) - o.x) < o.width / 2 + (this.crossing?.halfWidth ?? 0.3)) {
        const loss = this.loseTroops(o.damagePercent, 5, 'barrier');
        if (loss > 0) this.popLoss('CRASH!', loss, '#ff5c5c');
        this.shakeStrength = Math.max(this.shakeStrength, 0.32);
        this.shatterObstacle(o);
      }
    }
  }

  private shatterObstacle(o: ObstacleEntity): void {
    sound.playAction(o.biome === 'frost' ? 'iceBreak' : o.biome === 'toxic' ? 'ironCrash' : 'rubbleFall');
    o.hit = true;
    o.visual.root.visible = false;
    this.spawnBurst(o.x, 1.2, o.z, this.env.theme.glowA, 14, 8.5);
    this.spawnBurst(o.x, 0.8, o.z, this.env.theme.pillar, 16, 7.5);
    this.spawnBurst(o.x, 1.4, o.z, 0xffb300, 8, 6.5);
  }

  // -------------------------------------------------------------------------
  // Enemies
  // -------------------------------------------------------------------------

  private updateKnights(dt: number, scrollDz: number): void {
    const anchoredBoss = this.getAnchoredBoss();
    const bossAnchored = anchoredBoss !== null;
    const holdZ = this.actHoldZ(anchoredBoss);

    for (const k of this.knights) {
      if (k.dead) continue;
      if (k.giant !== undefined) {
        const dot = this.stepDot(k);
        if (dot > 0) this.damageKnight(k, dot, k.x, k.z, 'dot');
        continue;
      }

      // The next act waits its turn: nothing behind an anchored mid-boss moves, casts or attacks
      if (!k.isBoss && k.z < holdZ) {
        k.visual.root.position.set(k.x, 0, k.z);
        k.visual.root.scale.setScalar(this.stepAppear(k, dt));
        continue;
      }

      const anchored = k.isBoss && k.z >= BOSS_ANCHOR_Z;
      if (anchored) {
        if (!k.bossArrived) {
          k.bossArrived = true;
          if (k.isMidBoss) {
            this.showBanner(k.curse ? `MID-BOSS! CURSED ×${2 ** k.curse} · ${k.bossTitle.toUpperCase()}` : `MID-BOSS! ${k.bossTitle.toUpperCase()}`);
            this.onFx('flash-red');
            this.shakeStrength = Math.max(this.shakeStrength, 0.4);
            this.shocks.ring(k.x, k.z, 7, 0xff5a3a, 0.5);
            sound.playMaceSlam();
          } else {
            this.showBanner(k.curse ? `BOSS! CURSED ×${2 ** k.curse} · ${k.bossTitle.toUpperCase()}` : `BOSS! ${k.bossTitle.toUpperCase()}`);
          }
          if (k.curse) {
            this.onFx('flash-red');
            this.shakeStrength = Math.max(this.shakeStrength, 0.55);
            this.shocks.ring(k.x, k.z, 10, 0xffb52e, 0.7);
            this.spawnBurst(k.x, 4, k.z, 0xffb52e, 22, 9);
          }
        }
        // The Dreadnought controls its own position during the charge, then retreats to this anchor.
        if (k.bossState !== 'special') k.z = THREE.MathUtils.lerp(k.z, -11.4, Math.min(1, dt * 3));
        this.updateBossPhases(k, dt);
      } else if (k.isBoss) {
        // Walking in: a boss never uses its archetype's AI
        k.z += scrollDz;
        if (k.z > ACTIVATION_Z) k.z += k.speed * this.pace(k) * dt;
      } else if (k.archetype === 'charger') {
        this.updateCharger(k, dt, scrollDz);
      } else if (k.archetype === 'bombardier') {
        this.updateBombardier(k, dt, scrollDz, bossAnchored);
      } else if (k.archetype === 'necromancer') {
        this.updateNecromancer(k, dt, scrollDz, bossAnchored);
      } else if (k.archetype === 'sawblade') {
        this.updateSawblade(k, dt, scrollDz);
      } else {
        k.z += scrollDz;
        if (k.z > ACTIVATION_Z) k.z += k.speed * this.pace(k) * dt;
      }
      if (k.dead) continue;

      // Chill, burn and corrosion run on the squad's clock (Bullet Time does not slow them)
      if (k.chillTimer > 0 || k.burnTimer > 0 || k.dotBank > 0) {
        const dot = this.stepDot(k);
        if (dot > 0) {
          this.spawnBurst(k.x + (Math.random() - 0.5) * k.scale, (1.1 + Math.random()) * k.scale, k.z + 0.3, k.dotColor, 2, 3.2);
          this.damageKnight(k, dot, k.x, k.z, 'dot');
          if (k.dead) continue;
        }
      }

      k.visual.root.position.set(k.x, 0, k.z);
      k.visual.root.scale.setScalar(this.stepAppear(k, dt) * cursedScale(k.curse));
      if (k.curse) this.curseCrown.rotation.y = this.animTime * 0.9;

      if (k.z < -90) continue; // far up the bridge: nothing to animate yet

      k.legend?.update(dt, k.hp / k.maxHp, this.animTime);
      // Walk / hover cycle
      const rushing = k.archetype === 'charger' && k.chargeState === 'rush';
      const saw = k.archetype === 'sawblade' && !k.isBoss;
      const caster = (k.archetype === 'bombardier' || k.archetype === 'necromancer') && !k.isBoss;
      k.animPhase += dt * (k.bossState === 'vulnerable' ? 1.8 : rushing ? 16 : 5.0);
      if (saw) {
        this.animateSawblade(k, dt);
      } else if (caster) {
        k.visual.body.position.y = 0.28 + Math.sin(k.animPhase * 0.6) * 0.14;
        if (k.castFlash > 0) k.castFlash -= dt;
        const castPeriod = k.archetype === 'necromancer' ? 4.4 : 1.9;
        const charge = 1 - THREE.MathUtils.clamp(k.castTimer / castPeriod, 0, 1);
        if (k.visual.castOrb) {
          k.visual.castOrb.scale.setScalar(0.7 + charge * 0.9 + (k.castFlash > 0 ? 0.8 : 0));
        }
        k.visual.rightArm.rotation.x = THREE.MathUtils.lerp(
          k.visual.rightArm.rotation.x,
          k.castFlash > 0 ? -2.2 : -0.5 - charge * 0.6,
          Math.min(1, dt * 10)
        );
      } else {
        // The far model stands still, so the walk grows out of that pose once the joints take over
        const awake = THREE.MathUtils.clamp((k.z - JOINTED_Z) / 5, 0, 1);
        const stride = (rushing ? 0.9 : 0.4) * awake;
        k.visual.leftLeg.rotation.x = Math.sin(k.animPhase) * stride;
        k.visual.rightLeg.rotation.x = -Math.sin(k.animPhase) * stride;
        k.visual.leftArm.rotation.x = -Math.sin(k.animPhase) * 0.32 * awake;
      }

      // Boss shield visual
      k.visual.shieldAura.visible = k.isBoss && (k.bossState === 'shielded' || k.z < BOSS_ANCHOR_Z);
      if (k.visual.shieldAura.visible) {
        k.visual.shieldAura.rotation.y += dt * 1.8;
      }

      if (k.archetype === 'charger' && !k.isBoss) {
        this.animateCharger(k, dt);
      } else if (k.bossState === 'special' && k.frostAttack?.kind === 'charge') {
        k.visual.torso.rotation.x = 0.55;
        k.visual.rightArm.rotation.x = -0.5;
      } else if (!caster && !saw) {
        this.updateSlamCycle(k, dt);
      }

      // The hit pulse is a layer of its own, so a target under fire still shows its state glow
      k.visual.hitFlash.update(dt);
      const vulnerable = k.bossState === 'vulnerable';
      // Chilled enemies wear a frosty blue sheen
      const chilled = !vulnerable && this.isChilled(k);
      for (const m of k.visual.flashMaterials) {
        m.emissive.setHex(vulnerable ? 0x664400 : chilled ? 0x2a8fe0 : k.visual.baseEmissive);
        m.emissiveIntensity = vulnerable ? 0.35 : chilled ? 0.5 : k.visual.baseEmissiveIntensity;
      }

      // Direct body collision if the squad walks straight into an enemy
      const bodyRadius = (caster ? 1.2 : 1.65) * k.scale;
      if (!k.isBoss && !rushing && !saw && k.z >= -1.8 && k.z <= 1.8 && Math.abs(this.playerX - k.x) <= bodyRadius) {
        k.contactTimer -= dt;
        if (k.contactTimer <= 0) {
          k.contactTimer = 0.5;
          const loss = this.loseTroops(0.16, 4, 'contact');
          if (loss > 0) {
            this.shakeStrength = Math.max(this.shakeStrength, 0.22);
            sound.playAction('bodyImpact');
            this.spawnBurst(this.playerX, 0.9, 0, 0xff3b3b, 12, 7);
            this.popLoss('', loss);
          }
        }
      }

      // Slipped past the squad: the stronger it still is, the harder it hits the rear ranks
      // (a dodged sawblade just rolls off the back of the bridge)
      if (!k.isBoss && !saw && k.z > BREACH_Z) {
        const hpRatio = THREE.MathUtils.clamp(k.hp / k.maxHp, 0.25, 1);
        this.breachDefenseLine(k.x, Math.max(4, Math.round(this.squadCount * (0.12 + 0.16 * hpRatio))), k.archetype);
        k.dead = true;
        k.visual.root.visible = false;
      }
    }
  }

  /**
   * While a mid-boss is anchored the bridge is stopped, so enemies of the next act would otherwise
   * walk into the fight on their own. Everything further up the bridge than this z holds its ground
   * until the mid-boss falls. (-Infinity = no hold. The final boss has nothing behind it.)
   */
  private actHoldZ(anchoredBoss: KnightEntity | null): number {
    return anchoredBoss && anchoredBoss.isMidBoss ? anchoredBoss.z - 6 : Number.NEGATIVE_INFINITY;
  }

  /** Telegraphed mace slam cycle for Knights, Shieldbearers and Bosses (0.60-0.68s windup). */
  private updateSlamCycle(k: KnightEntity, dt: number): void {
    const canAttack = k.z > -38 && k.z < 2.2 && (!k.isBoss || k.bossState === 'normal');

    if (k.slamWindup > 0) {
      if (k.slamWindup > 0.22 && k.slamWindup - dt <= 0.22) sound.playAction('swing');
      k.slamWindup -= dt;
      // Remember how late the squad was still standing in the danger zone (CLOSE CALL check)
      if (this.slamThreatens(k)) k.slamLastInside = Math.max(0, k.slamWindup);
      const p = 1 - Math.max(0, k.slamWindup) / k.slamWindupTotal;

      // Show & grow red ground telegraph ring
      k.visual.slamRing.visible = true;
      k.visual.slamFill.visible = true;
      k.visual.slamFill.scale.setScalar(0.2 + p * 0.8);

      // Raise spiked mace high overhead
      k.visual.rightArm.rotation.x = THREE.MathUtils.lerp(-0.45, -2.5, p);
      k.visual.torso.rotation.x = THREE.MathUtils.lerp(0.15, -0.22, p);

      if (k.slamWindup <= 0) {
        // IMPACT!
        k.visual.slamRing.visible = false;
        k.visual.slamFill.visible = false;
        k.slamRecovery = 0.32;
        k.slamCycleTimer = k.isBoss ? 1.1 : 1.25;
        this.executeKnightSlamImpact(k);
      }
    } else if (k.slamRecovery > 0) {
      k.slamRecovery -= dt;
      k.visual.rightArm.rotation.x = -0.2;
      k.visual.torso.rotation.x = 0.4;
    } else {
      k.visual.slamRing.visible = false;
      k.visual.slamFill.visible = false;
      const idleArm = k.bossState === 'vulnerable' ? 0.2 : MARCH_POSE.weapon;
      const idleTorso = k.bossState === 'vulnerable' ? 0.35 : MARCH_POSE.torso;
      k.visual.rightArm.rotation.x = THREE.MathUtils.lerp(k.visual.rightArm.rotation.x, idleArm, dt * 6);
      k.visual.torso.rotation.x = THREE.MathUtils.lerp(k.visual.torso.rotation.x, idleTorso, dt * 6);

      if (canAttack) {
        k.slamCycleTimer -= dt;
        if (k.slamCycleTimer <= 0) {
          k.slamWindup = k.slamWindupTotal;
          k.slamLastInside = Infinity;
        }
      }
    }
  }

  /** Charger: march in, plant, paint a red lane rush arrow, then sprint straight down the lane. */
  private updateCharger(k: KnightEntity, dt: number, scrollDz: number): void {
    const prevZ = k.z;

    if (k.chargeState === 'approach') {
      k.z += scrollDz;
      if (k.z > ACTIVATION_Z) k.z += k.speed * this.pace(k) * dt;
      if (k.z > -36) {
        k.chargeState = 'telegraph';
        k.chargeTimer = 0.9;
        sound.playGateCue('loss');
        this.popText('CHARGE!', '#ff6a3c', k.x, 3.4 * k.scale, k.z);
      }
    } else if (k.chargeState === 'telegraph') {
      k.z += scrollDz;
      k.chargeTimer -= dt;
      if (k.chargeTimer <= 0) {
        k.chargeState = 'rush';
        sound.playAction('mechStep');
        this.spawnBurst(k.x, 0.4, k.z, 0xff7a1a, 12, 8);
      }
    } else {
      k.z += scrollDz + 30 * this.pace(k) * dt;
      if (Math.random() < 0.7) this.spawnBurst(k.x, 0.3, k.z - 1.2, 0xff8a2a, 2, 4);

      if (prevZ < -0.6 && k.z >= -0.6) {
        if (Math.abs(this.playerX - k.x) <= 1.75) {
          // Trampled!
          const loss = this.loseTroops(k.slamPercent, 6, 'charger');
          sound.playMaceSlam();
          this.shakeStrength = Math.max(this.shakeStrength, 0.42);
          this.spawnBurst(this.playerX, 1.0, 0, 0xff5a1a, 22, 9.5);
          this.spawnBurst(this.playerX, 1.0, 0, 0xff3b3b, 14, 8);
          if (loss > 0) this.popLoss('TRAMPLED!', loss, '#ff4d4d');
          k.dead = true;
          k.visual.root.visible = false;
          return;
        }
      }
      // A sidestepped charger that wasn't killed still triggers the defense-line breach check in updateKnights
    }
  }

  private animateCharger(k: KnightEntity, dt: number): void {
    const arrow = k.visual.rushArrow;
    const showArrow = k.chargeState !== 'approach' && k.z < -1.5;
    if (arrow) {
      arrow.mesh.visible = showArrow;
      if (showArrow) {
        // Stretch the arrow from the charger all the way past the squad
        const length = Math.max(2, -k.z + 3 - 1.2);
        arrow.mesh.scale.set(1, length, 1);
        arrow.texture.repeat.set(1, length / 3.2);
        arrow.texture.offset.y = -(this.animTime * 3.4) % 1;
        const flash = k.chargeState === 'telegraph' ? 0.55 + Math.abs(Math.sin(this.animTime * 16)) * 0.4 : 0.95;
        (arrow.mesh.material as THREE.MeshBasicMaterial).opacity = flash;
      }
    }

    // Four legs: diagonal pairs at a walk, then fore and hind in turn once it gallops
    const v = k.visual;
    const swing = Math.sin(k.animPhase);
    const ease = Math.min(1, dt * 12);
    let lean = 0;
    let bound = 0;
    let left = v.rightLeg.rotation.x;
    let right = v.leftLeg.rotation.x;
    if (k.chargeState === 'telegraph') {
      // Head down, pawing the deck
      lean = 0.2;
      left = 0.12;
      right = 0.35 + Math.sin(this.animTime * 15) * 0.55;
      v.leftLeg.rotation.x = v.rightLeg.rotation.x = -0.18;
    } else if (k.chargeState === 'rush') {
      lean = 0.1 + Math.cos(k.animPhase) * 0.1;
      bound = Math.max(0, swing) * 0.26;
      left = -swing * 0.95;
      right = -Math.sin(k.animPhase - 0.5) * 0.95;
      v.rightLeg.rotation.x = Math.sin(k.animPhase - 0.4) * 0.9;
    }
    v.body.position.y = bound;
    v.torso.rotation.x = THREE.MathUtils.lerp(v.torso.rotation.x, lean, ease);
    // Forelegs hang from the chest: undo its lean so they stay planted
    v.leftArm.rotation.x = left - v.torso.rotation.x;
    v.rightArm.rotation.x = right - v.torso.rotation.x;
  }

  /** Bombardier: floats in, holds its distance and lobs plasma mortars at the squad's lane. */
  private updateBombardier(k: KnightEntity, dt: number, scrollDz: number, bossAnchored: boolean): void {
    k.z += scrollDz;
    if (k.z > ACTIVATION_Z) k.z += k.speed * this.pace(k) * (bossAnchored ? 2.4 : 1) * dt;

    const holdZ = -27;
    if (!bossAnchored && k.holdTimer > 0 && k.z > holdZ) {
      k.z = holdZ;
      k.holdTimer -= dt;
    }

    if (k.z > -42 && k.z < -5) {
      k.castTimer -= dt;
      if (k.castTimer <= 0) {
        k.castTimer = 1.9;
        k.castFlash = 0.28;
        const limit = this.layout.clampX - 0.2;
        const targetX = THREE.MathUtils.clamp(this.playerX, -limit, limit);
        const from = { x: k.x + 0.9 * k.scale, y: 4.2 * k.scale, z: k.z };
        this.spawnAimedMortar(targetX, k.slamPercent, 1.0, 'PLASMA!', from);
        this.spawnBurst(from.x, from.y, from.z, 0xff4a3a, 8, 5);
        sound.playLaserPulse();
      }
    }
  }

  private updateBossPhases(k: KnightEntity, dt: number): void {
    k.bossPhaseTimer -= dt;
    const sweepLimit = this.layout.clampX - 1.0;

    const attack = k.frostAttack;
    if (attack && k.bossState === 'special') {
      const outcome = attack.step(dt, k, this.playerX);
      if (outcome === 'active') return;
      attack.hide();
      k.shattered = outcome === 'shattered';
      k.bossState = 'normal';
      k.bossPhaseTimer = 4.6;
      k.slamCycleTimer = 1.1;
      if (k.shattered) {
        k.bossState = 'vulnerable';
        k.bossPhaseTimer = SHATTER_STUN;
        sound.playShieldShatter();
        this.shocks.ring(k.x, k.z, 5, 0x8ceaff, 0.5);
        this.spawnBurst(k.x, 1.4, k.z, 0xadf4ff, 24, 9);
        this.showBanner('ARMOR SHATTERED! 2× DAMAGE');
      } else if (attack.kind === 'disc') {
        k.bossState = 'vulnerable';
        k.bossPhaseTimer = 3.4;
        this.showBanner('SOVEREIGN EXPOSED — 1.5× DAMAGE!');
      }
      return;
    }
    if (k.bossState === 'normal') {
      // Sweep between lanes toward player so player must actively dodge telegraphed slams
      k.x = THREE.MathUtils.lerp(k.x, THREE.MathUtils.clamp(this.playerX, -sweepLimit, sweepLimit), dt * 1.6);
      if (k.bossPhaseTimer <= 0) {
        k.slamWindup = 0;
        k.visual.slamRing.visible = false;
        k.visual.slamFill.visible = false;
        if (attack) {
          k.bossState = 'special';
          attack.begin(k);
          this.showBanner(attack.kind === 'charge' ? 'BAIT THE CHARGE INTO THE ICICLE!' : (this.contract ? 'TWIN DISCS — WATCH BOTH RAILS!' : 'BANK SHOT — WATCH THE MARKED RAIL!'));
          return;
        }
        if (k.signatureBiome) {
          this.beginWorldBossMove(k);
          return;
        }
        k.bossState = 'shielded';
        k.bossPhaseTimer = 3.2;
        k.bossMortarTimer = 0.45;
        if (this.isTutorial) {
          this.showBanner('BOSS SHIELDED — DODGE MORTARS!');
        } else {
          // Two shield pylons rise on the curbs: smash both to break the shield early
          this.spawnPylons(k);
          this.showBanner('BOSS SHIELDED — SMASH BOTH PYLONS!');
        }
      }
    } else if (k.signatureBiome && (k.bossState === 'special' || k.bossState === 'shielded')) {
      if (k.signatureBiome === 'toxic' && k.bossState === 'shielded') {
        if (k.bossPhaseTimer <= 0) this.triggerBloomSlam(k);
        return;
      }
      if (k.signatureBiome === 'magma') {
        k.bossMortarTimer -= dt;
        if (k.bossMortarTimer <= 0) {
          this.spawnFissure();
          k.bossMortarTimer = this.contract ? 2.2 : 3.2;
        }
      }
      if (k.signatureBiome === 'hollow') this.stepGraveToll(k, dt);
      if (k.signatureBiome === 'holiday') {
        // One parcel at a time, always at your feet, and none so late that it lands on the opening after it.
        k.bossMortarTimer -= dt;
        if (k.bossMortarTimer <= 0 && k.bossPhaseTimer > 1.2) {
          k.bossMortarTimer = 0.95;
          const limit = this.layout.clampX - 0.6;
          this.spawnAimedMortar(THREE.MathUtils.clamp(this.playerX, -limit, limit), k.slamPercent * 0.75, 1.2, 'SPECIAL DELIVERY!', null, 1.7, 'gift');
        }
      }
      if (k.signatureBiome === 'titan' && k.bossState === 'special' && k.bossMortarTimer > 0) {
        k.bossMortarTimer -= dt;
        if (k.bossMortarTimer <= 0) {
          // The rails have just been hit. Only now is the middle marked, with a full warning of its own.
          for (const x of tideRings(this.layout.clampX, 'middle')) this.spawnAimedMortar(x, 0.18, TIDE_TURN, 'BACKWASH!', null, tideRadius(this.layout.clampX), 'wave');
          this.showBanner('BACKWASH — BREAK FOR A RAIL!');
        }
      }
      if (k.bossPhaseTimer <= 0) {
        if (k.signatureBiome === 'toxic' && !k.shattered) {
          k.bossState = 'normal';
          k.bossPhaseTimer = 3.2;
          return;
        }
        this.retractPylons();
        k.bossState = 'vulnerable';
        k.bossPhaseTimer = 3.8;
        this.showBanner('BOSS EXPOSED — OPEN FIRE!');
      }
    } else if (k.bossState === 'shielded') {
      k.x = THREE.MathUtils.lerp(k.x, 0, dt * 2.2);
      k.bossMortarTimer -= dt;
      if (k.bossMortarTimer <= 0) {
        k.bossMortarTimer = 1.05;
        const limit = this.layout.clampX - 0.6;
        const aimX = THREE.MathUtils.clamp(this.playerX, -limit, limit);
        this.spawnAimedMortar(aimX, k.slamPercent * 0.9, 1.0, 'MORTAR!', null);
        if (this.layout.laneCount === 3) {
          // Wider bridge, wider barrage: a second shell cuts off one escape lane
          const lanes = this.layout.laneXs.filter((lx) => Math.abs(lx - aimX) > 1.9);
          const flankX = lanes[Math.floor(Math.random() * lanes.length)];
          if (flankX !== undefined) {
            this.spawnAimedMortar(flankX, k.slamPercent * 0.9, 1.0, 'MORTAR!', null);
          }
        }
      }
      if (k.bossPhaseTimer <= 0) {
        k.bossState = 'vulnerable';
        k.bossPhaseTimer = 3.4;
        this.retractPylons();
        this.showBanner('BOSS EXPOSED — 1.5× DAMAGE!');
      }
    } else {
      // Vulnerable recovery window!
      if (k.bossPhaseTimer <= 0) {
        k.bossState = 'normal';
        k.shattered = false;
        k.bossPhaseTimer = 4.6;
        k.slamCycleTimer = 0.45;
      }
    }
  }

  private beginWorldBossMove(k: KnightEntity): void {
    const biome = k.signatureBiome;
    k.bossState = 'special';
    k.bossMortarTimer = 0.2;
    k.bossPhaseTimer = 5.2;
    if (biome === 'canyon') {
      const bait = this.playerX;
      const side = bait >= 0 ? -1 : 1;
      this.spawnAimedMortar(bait, 0.18, 1.1, 'ROCKFALL!', null, 1.8);
      this.spawnAimedMortar(bait + side * 3.0, 0.18, this.contract ? 2.2 : 2.65, 'AFTERSHOCK!', null, 1.6);
      k.bossPhaseTimer = this.contract ? 2.7 : 3.1;
      this.showBanner('ROCKFALL — DODGE THE SECOND RING!');
    } else if (biome === 'magma') {
      k.bossState = 'shielded';
      k.bossPhaseTimer = 7;
      this.spawnPylons(k);
      this.showBanner('BREAK THE PYLONS — WATCH THE FISSURES!');
    } else if (biome === 'toxic') {
      const bloom = this.freeZone();
      if (bloom) {
        this.armZone(bloom, 'bloom', k.x, this.contract ? -5.8 : -2.0, 1.6, this.contract ? 1.5 : 3.8);
        bloom.bossVent = true;
      }
      k.bossState = 'shielded';
      k.bloomDamage = 0;
      k.bossPhaseTimer = 5.2;
      this.showBanner(this.contract ? 'FIRE THROUGH THE BLOOM TO BREAK ARMOR!' : 'DIP INTO ACID TO CRACK THE ARMOR!');
    } else if (biome === 'crimson') {
      const side = this.playerX < 0 ? -1 : 1;
      const rail = this.layout.clampX - 0.7;
      const volleys = this.contract ? 5 : 3;
      for (let i = 0; i < volleys; i++) {
        this.spawnAimedMortar(side * rail * (1 - 2 * i / (volleys - 1)), 0.19, 1.05 + i * (this.contract ? 0.45 : 0.65), 'ROYAL VOLLEY!', {x:k.x,y:3,z:k.z}, 1.65);
      }
      k.bossPhaseTimer = 3.2;
      this.showBanner('ROYAL VOLLEY — CROSS BEHIND THE BLASTS!');
    } else if (biome === 'hollow') {
      k.bossPhaseTimer = this.graveToll.begin(!!this.contract);
      this.showBanner('MIDNIGHT TOLL — STAND IN THE LANTERN LIGHT!');
    } else if (biome === 'holiday') {
      k.bossPhaseTimer = 4.4;
      this.showBanner('SPECIAL DELIVERY — KEEP MOVING!');
    } else if (biome === 'titan') {
      k.bossMortarTimer = TIDE_TURN;
      k.bossPhaseTimer = 2 * TIDE_TURN + 0.5;
      for (const x of tideRings(this.layout.clampX, 'rails')) this.spawnAimedMortar(x, 0.18, TIDE_TURN, 'ANCHOR DROP!', null, tideRadius(this.layout.clampX), 'anchor');
      this.showBanner('ANCHOR DROP — HOLD THE MIDDLE!');
    }
  }

  /** Each toll lights one neighbouring lane and opens a grave in every other. */
  private stepGraveToll(k: KnightEntity, dt: number): void {
    const toll = this.graveToll.step(dt, this.layout.laneXs, this.playerX, -0.4);
    if (!toll) return;
    for (const x of toll.graves) this.spawnAimedMortar(x, 0.18, toll.warning, 'GRAVE!', null, GRAVE_RADIUS, 'grave');
    sound.playToll();
    this.shocks.ring(k.x, k.z, 7, 0xb6ffdc, 0.5);
  }

  private triggerBloomSlam(k: KnightEntity): void {
    for (const zone of this.zones) {
      if (zone.kind !== 'bloom') continue;
      zone.active = false;
      zone.visual.mesh.visible = false;
    }
    k.bossState = 'special';
    k.bossPhaseTimer = 1.3;
    this.spawnAimedMortar(k.x, k.slamPercent * .85, 1.25, 'SPORE SLAM!', {x:k.x, y:3, z:k.z}, 1.8);
    this.showBanner(k.shattered ? 'ARMOR BROKEN — DODGE THE SLAM!' : 'SPORE SLAM — CLEAR THE RING!');
  }

  private executeKnightSlamImpact(k: KnightEntity): void {
    const impactX = k.x;
    const impactZ = k.z + 1.55 * k.scale;

    this.damageDeck(impactX, impactZ, k.isBoss);
    sound.playMaceSlam(k.isBoss);
    this.shakeStrength = Math.max(this.shakeStrength, k.isBoss ? 0.34 : 0.2);

    // Stone rock chunks + bright golden sparks right off the mace impact!
    this.spawnBurst(impactX, 0.25, impactZ, 0x3b352e, 14, 7.5);
    this.spawnBurst(impactX, 0.35, impactZ, 0xffd242, 14, 8.5);

    // Anchored bosses send a shockwave down their lane band; giants hit the telegraphed circle
    const caught = this.slamThreatens(k);
    const lateDodge = !caught && k.slamLastInside <= CLOSE_CALL_WINDOW;
    k.slamLastInside = Infinity;

    if (k.isBoss) {
      if (caught) {
        const minLoss = this.contract ? Math.min(5, 2 + (this.stage.worldId ?? 1)) : 5;
        const loss = this.loseTroops(k.slamPercent, minLoss, 'boss');
        if (loss > 0) {
          this.spawnBurst(this.playerX, 0.9, 0, 0xff3b3b, 16, 8);
          this.popLoss('SLAM!', loss);
        }
      } else if (lateDodge) {
        this.closeCall();
      }
      // Visual shockwave dust down the lane
      for (let dz = 2; dz <= 10; dz += 2.6) {
        this.spawnBurst(impactX, 0.25, impactZ + dz, 0xff7722, 4, 5.5);
      }
      return;
    }

    // Giant Knight / Shieldbearer slam: 22-30% squad loss if the squad is inside the telegraphed circle!
    if (caught) {
      const loss = this.loseTroops(k.slamPercent, 4, 'slam');
      if (loss > 0) {
        this.spawnBurst(this.playerX, 0.9, 0, 0xff3b3b, 16, 8);
        this.popLoss('SLAM!', loss);
      }
    } else if (lateDodge) {
      // Stepped out of the red ring at the last instant
      this.closeCall();
    } else if (Math.hypot(this.playerX - impactX, impactZ) <= k.slamRadius + 3.2) {
      // Clean dodge of a slam that was aimed at the squad keeps the killstreak rolling
      this.addCombo(2);
    }
  }

  /** True while the squad stands where this enemy's slam will land. */
  private slamThreatens(k: KnightEntity): boolean {
    if (k.isBoss) return Math.abs(this.playerX - k.x) <= (this.layout.laneCount === 3 ? 2.3 : 2.05);
    return Math.hypot(this.playerX - k.x, k.z + 1.55 * k.scale) <= k.slamRadius + 0.85;
  }

  private updateHazards(dt: number, scrollDz: number): void {
    for (const hz of this.hazards) {
      if (hz.state === 'done') continue;

      if (hz.state === 'queued') {
        if (this.distance >= hz.triggerDistance) {
          hz.state = 'falling';
          hz.timer = hz.duration;
          hz.z = -1.2;
          hz.visual = this.acquireHazardVisual(hz.style);
          hz.visual.root.position.set(hz.x, 0, hz.z);
          this.stageRoot.add(hz.visual.root);
        }
        continue;
      }

      // Falling shell toward the locked target zone
      if (!hz.plasma && hz.style !== 'grave' && hz.timer > 0.42 && hz.timer - dt <= 0.42) sound.playAction('incoming');
      hz.timer -= dt;
      hz.z += scrollDz * 0.08;
      if (Math.hypot(this.playerX - hz.x, hz.z) <= hz.radius) hz.lastInside = Math.max(0, hz.timer);
      if (hz.visual) {
        hz.visual.root.position.set(hz.x, 0, hz.z);
        const p = 1 - Math.max(0, hz.timer) / hz.duration;
        hz.visual.fill.scale.setScalar((0.15 + p * 0.85) * (hz.radius / MORTAR_RADIUS));
        if (hz.fromX !== null) {
          // Plasma shot arcs from the bombardier's staff to the target ring
          hz.visual.orb.position.set(
            (hz.fromX - hz.x) * (1 - p),
            Math.max(0.4, hz.fromY * (1 - p) + Math.sin(p * Math.PI) * 5.5),
            (hz.fromZ - hz.z) * (1 - p)
          );
        } else if (hz.style === 'grave') {
          hz.visual.orb.position.y = -2.4 * (1 - p);
        } else {
          hz.visual.orb.position.y = Math.max(0.4, (1 - p) * 16);
        }
      }

      if (hz.timer <= 0) {
        hz.state = 'done';
        if (hz.visual) hz.visual.root.visible = false;
        this.damageDeck(hz.x, hz.z);
        sound.playExplosion(false);
        this.shakeStrength = Math.max(this.shakeStrength, 0.2);
        this.spawnBurst(hz.x, 0.5, hz.z, hz.plasma ? 0xff2a4a : 0xff6622, 18, 8.5);
        this.spawnBurst(hz.x, 0.8, hz.z, hz.plasma ? 0xffa0b0 : 0xffee55, 10, 6.5);

        const blastDist = Math.hypot(this.playerX - hz.x, hz.z);
        if (blastDist <= hz.radius) {
          const loss = this.loseTroops(hz.damagePercent, 4, hz.style === 'artillery' ? 'idle' : 'mortar');
          if (loss > 0) this.popLoss(hz.label, loss, '#ff5c5c');
        } else if (hz.lastInside <= CLOSE_CALL_WINDOW) {
          // Left the blast circle in the last instant before impact
          this.closeCall();
        } else if (blastDist <= hz.radius + 2.6) {
          this.addCombo(1);
        }
      }
    }
  }

  private updateHordes(dt: number, scrollDz: number): void {
    const contactHalf = this.layout.laneCount === 3 ? 1.9 : 2.3;
    const holdZ = this.actHoldZ(this.getAnchoredBoss());

    for (const h of this.hordes) {
      if (h.dead) continue;
      h.z += scrollDz;
      if (h.z > ACTIVATION_Z && (h.z >= holdZ || h.turncoat)) h.z += h.speed * this.pace(h) * dt;
      h.appearScale = this.stepAppear(h, dt);
      h.marching = this.phase === 'playing' && h.z > ACTIVATION_Z;
      h.hpBar.sprite.position.set(h.x, 2.55 * h.appearScale, h.z);

      if (h.chillTimer > 0 || h.burnTimer > 0 || h.dotBank > 0) {
        const dot = this.stepDot(h);
        if (dot > 0) {
          this.spawnBurst(h.x + (Math.random() - 0.5) * 2, 0.9, h.z + (Math.random() - 0.5) * 2, h.dotColor, 2, 3.2);
          this.damageHorde(h, dot, h.x, h.z);
          if (h.dead) continue;
        }
      }

      if (h.z >= -1.8 && h.z <= 1.8 && Math.abs(this.playerX - h.x) <= contactHalf) {
        h.contactTimer -= dt;
        if (h.contactTimer <= 0 && this.victoryTimer < 0) {
          h.contactTimer = 0.13;
          const clash = Math.min(3, h.count, this.squadCount);
          if (this.applyTroopDamage(clash, h.turncoat ? 'turncoats' : 'raiders') > 0) this.breakCombo();
          h.count = Math.max(0, h.count - clash);
          h.hpBar.update(h.count);
          this.spawnBurst((this.playerX + h.x) * 0.5, 0.8, 0, 0xff4444, 7, 6);
          if (h.count <= 0) {
            this.killHorde(h);
          }
        }
      }

      // The survivors pour through the defense line and maul the rear of the squad
      if (!h.dead && h.z > BREACH_Z) {
        this.breachRaiders(h.x, h.count, h.turncoat);
        this.retireHorde(h);
      }
    }
  }

  private retireHorde(h: TurncoatHorde): void {
    h.dead = true;
    h.drawn = false;
    (h as HordeEntity).hpBar.sprite.visible = false;
  }

  private breachRaiders(x: number, survivors: number, turncoat = false): void {
    this.breachDefenseLine(x, Math.max(3, Math.ceil(survivors * 0.55)), turncoat ? 'turncoats' : 'raiders');
  }

  /**
   * An enemy crossed the defense line behind the squad. Costs troops (capped at the squad size, never
   * during the victory beat), flashes the line crimson and retires the enemy via the caller.
   */
  private breachDefenseLine(x: number, rawLoss: number, enemy: string): void {
    if (this.victoryTimer >= 0 || this.squadCount <= 0) return;
    const loss = this.applyTroopDamage(rawLoss, enemy === 'raiders' || enemy === 'turncoats' ? enemy : 'breach');
    if (loss === 0) {
      this.shocks.ring(x, DEFENSE_LINE_Z, 4.2, 0xffd447, 0.45);
      return;
    }
    this.runBreaches += 1;
    this.breachFlash = 1;
    this.breakCombo();

    // Unmistakable on a phone speaker and in peripheral vision: dedicated impact + two-tone klaxon,
    // a crimson edge-vignette flash, a hard shake and a red shockwave tearing out of the breach point
    sound.playBreach();
    this.onFx('flash-red');
    this.shakeStrength = Math.max(this.shakeStrength, 0.55);
    this.shocks.ring(x, DEFENSE_LINE_Z, 5.4, 0xff2338, 0.5);
    this.shocks.ring(x, DEFENSE_LINE_Z, 2.6, 0xffb3a8, 0.32);

    // Red sparks rip along the line around the breach point
    const half = this.layout.bridgeWidth / 2 - 0.5;
    for (let i = -2; i <= 2; i++) {
      const bx = THREE.MathUtils.clamp(x + i * 0.75, -half, half);
      this.spawnBurst(bx, 0.35, DEFENSE_LINE_Z, i === 0 ? 0xffb3a8 : 0xff2338, i === 0 ? 10 : 7, 7.5);
    }
    // Enemies often cross side by side: one label with the total, not two printed over each other
    const total = this.breachTally.add(loss);
    const label = this.crossing
      ? `BREACH · ${this.squadCount + total} − ${total} = ${this.squadCount}`
      : `${total > loss ? '' : `${enemy.toUpperCase()} `}BREACH · −${total}`;
    // Short and near the middle: the overdrive button covers the right end of this row on small phones
    this.popText(label, '#ff92a0', x * 0.15, 0.7, DEFENSE_LINE_Z - 0.6, 'breach');
  }

  /** Calm cyan pulse that snaps to a thick crimson flare whenever the line is breached. */
  private updateDefenseLine(dt: number): void {
    this.breachFlash = Math.max(0, this.breachFlash - dt * 1.5);
    const f = Math.min(1, this.breachFlash * 1.5);
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 3.2);
    const line = this.defenseLine;

    this.tmpColor.copy(LINE_CYAN).lerp(LINE_CRIMSON, f);
    line.coreMat.color.copy(this.tmpColor);
    line.glowMat.color.copy(this.tmpColor);
    line.capMat.color.copy(this.tmpColor);
    line.coreMat.opacity = Math.min(1, 0.55 + 0.2 * pulse + 0.4 * f);
    line.glowMat.opacity = Math.min(1, 0.2 + 0.1 * pulse + 0.7 * f);
    line.core.scale.z = 1 + f * 3.4;
    line.glow.scale.z = 1 + f * 2.2;
  }

  private killHorde(h: HordeEntity): void {
    h.dead = true;
    h.drawn = false;
    h.hpBar.sprite.visible = false;
    this.kills += h.maxCount;
    const gold = this.bounty(h.coinReward);
    this.runCoins += gold;
    sound.playExplosion(false);
    this.spawnBurst(h.x, 0.9, h.z, 0xff4030, 16, 7.5);
    if (gold > 0) this.popText(`+${gold.toLocaleString('en-US')}G`, '#ffd84d', h.x, 2.0, h.z);
    if (this.isChilled(h)) this.iceShatter(h.x, h.z, 0.9);
  }

  // -------------------------------------------------------------------------
  // Projectiles & damage
  // -------------------------------------------------------------------------

  private spawnProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    kind: Projectile['kind'],
    aoeRadius: number,
    gateAimX?: number
  ): Projectile | null {
    for (let n = 0; n < MAX_PROJECTILES; n++) {
      const i = (this.projCursor + n) % MAX_PROJECTILES;
      const p = this.projectiles[i];
      if (!p.active) {
        this.projCursor = (i + 1) % MAX_PROJECTILES;
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vz = vz;
        p.damage = damage;
        p.kind = kind;
        p.ammo = (kind === 'bullet' || kind === 'gold' || kind === 'crit' || kind === 'fireball') ? this.ammo : null;
        p.gateAimX = gateAimX;
        p.banked = false;
        let bloomed = false;
        if (this.env.biome === 'toxic' && !this.contract && y <= 3.7 && vz < 0) {
          for (let zIdx = 0; zIdx < this.zones.length; zIdx++) {
            const zone = this.zones[zIdx];
            if (zone.active && zone.kind === 'bloom' && this.squadInBloom(zone)) {
              bloomed = true;
              break;
            }
          }
        }
        p.bloomed = bloomed;
        if (p.bloomed) p.damage *= 2;
        if (p.ammo === 'bankshot') p.vx = (x >= 0 ? 1 : -1) * 16;
        p.life = 1.45;
        p.flown = 0;
        p.aoeRadius = aoeRadius;
        p.pierced.length = 0;
        p.ignore = null;
        p.rail = false;
        return p;
      }
    }
    return null;
  }

  /**
   * Uploads only the first `count` instances of an InstancedMesh and draws exactly that many.
   * The projectile / particle pools used to rewrite and re-upload all 320 + 440 instance matrices and
   * colours every frame, live or not, and the squad re-uploaded all 150 trooper slots at any head-count.
   */
  private commitInstances(mesh: THREE.InstancedMesh, count: number): void {
    mesh.count = count;
    if (count === 0) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, count * 3);
      mesh.instanceColor.needsUpdate = true;
    }
  }

  private updateProjectiles(dt: number): void {
    const boundX = this.layout.bridgeWidth / 2 + 1.4;
    const maxRangeZ = this.isTutorial ? -42 : -74;
    const rail = this.layout.bridgeWidth / 2 - 0.2;
    const sporeContract = this.contract?.trophy === 'spore';
    const goldScale = this.titanTime > 0 ? 1.5 : this.feverTime > 0 ? 1.2 : 1;

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      const prevZ = p.z;
      const prevX = p.x;
      p.x += p.vx * dt;
      if (p.ammo === 'bankshot' && !p.banked) {
        if (Math.abs(p.x) >= rail) {
          p.x = Math.sign(p.x) * (2 * rail - Math.abs(p.x));
          p.vx *= -1;
          p.banked = true;
          p.flown = 0;
        }
      }
      p.z += p.vz * dt;
      if (p.kind === 'rocket' && p.y > 1.1) {
        p.y = Math.max(1.0, p.y - dt * 5.2);
      } else if ((p.kind === 'drone' || p.kind === 'plasma') && p.y > 1.0) {
        p.y = Math.max(1.0, p.y - dt * (p.kind === 'plasma' ? 6 : 3.2));
      }
      p.life -= dt;
      if (!p.bloomed && sporeContract && p.y <= 3.7 && p.vz < 0) {
        p.bloomed = this.shotCrossesBloom(p, prevX, prevZ);
      }

      this.hitRound = p;
      if (p.life <= 0 || p.z < maxRangeZ || Math.abs(p.x) > boundX || this.resolveProjectileHits(p, prevZ)) {
        p.active = false;
        continue;
      }

      const speed = Math.hypot(p.vx, p.vz) || 1;
      p.flown += speed * dt;
      this.tracers.add(
        p.kind, p.ammo ?? null, this.chronoTime > 0, !!p.bloomed,
        p.x, p.y, p.z, p.vx / speed, p.vz / speed, p.kind === 'gold' ? goldScale : 1, p.flown
      );
    }
    this.hitRound = null;

    this.tracers.commit();
  }

  private shotCrossesBloom(p: Projectile, prevX: number, prevZ: number): boolean {
    const dz = prevZ - p.z;
    if (dz <= 0) return false;
    for (const zone of this.zones) {
      if (!zone.active || zone.kind !== 'bloom') continue;
      // Clip this frame's path to the cloud depth before testing lateral travel.
      const enter = Math.max(0, (prevZ - zone.z - zone.halfL) / dz);
      const leave = Math.min(1, (prevZ - zone.z + zone.halfL) / dz);
      if (enter > leave) continue;
      const x1 = THREE.MathUtils.lerp(prevX, p.x, enter);
      const x2 = THREE.MathUtils.lerp(prevX, p.x, leave);
      if (Math.min(x1, x2) <= zone.x + zone.halfW && Math.max(x1, x2) >= zone.x - zone.halfW) return true;
    }
    return false;
  }

  /** Returns true when the projectile is spent. Railgun rounds keep flying until they pierce 3 targets. */
  private resolveProjectileHits(p: Projectile, prevZ: number): boolean {
    // Ricochets can fly back toward the squad, so the swept test spans this frame's travel either way
    const zLo = Math.min(p.z, prevZ);
    const zHi = Math.max(p.z, prevZ);
    const maxPierced = p.ammo === 'piercing' ? 2 : RAIL_PIERCE_TARGETS;
    const piercing = p.ammo === 'piercing' || p.kind === 'rail' || p.kind === 'crit';
    const explosive = p.aoeRadius > 0;
    // Fireball rounds and Skip Shots go off several times a second: their splash skips the camera shake
    const loud = p.kind !== 'fireball' && p.kind !== 'ricochet';
    const source: DamageSource =
      piercing || p.kind === 'plasma' ? 'pierce' : explosive ? 'explosive' : 'bullet';
    const laneHalf = this.layout.laneCount === 3 ? 1.9 : 2.1;

    if (this.gateDefense) {
      const hit = this.gateDefense.hit(p.x, prevZ, p.z, p.gateAimX, p.damage);
      if (!hit) return false;
      if (hit === 'wall') return true;
      if (hit === 'burst') {
        const battle = this.gateDefense;
        this.popText('⚡ ×' + battle.chain, '#72ffff', battle.giantX, 2, battle.giantZ, 'trial-arc');
        this.spawnBurst(battle.giantX, 1.3, battle.giantZ, 0x85ffff, 36, 8);
        this.shakeStrength = .19;
        sound.playZap('surge');
      } else if (hit === 'sealed') sound.playGateCue('big', 'latch');
      else if (hit === 'lock') sound.playMetalHit();
      this.spawnImpact(p.x, 0.8, p.z, hit === 'body' ? 'raider' : 'power');
      return true;
    }

    // Shoot-to-roll `?` gates: each round that crosses the card banks its damage toward the next roll
    // and flies on, so a `?` gate never shields the enemies behind it
    for (const g of this.rollableGates) {
      if (g.triggered) continue;
      // Exactly one hit per round: the frame its path crosses the card (which scrolled this frame too)
      if (p.z > g.z || prevZ <= g.z - this.frameScroll) continue;
      if (Math.abs(p.x - g.x) > g.width * 0.5) continue;
      this.rollMysteryGate(g, p.damage, p.x);
    }

    // 0. Lane blockers soak up standard fire (railgun rounds pass straight through)
    if (!piercing) {
      for (const o of this.obstacles) {
        if (o.hit || !sweptCross(zLo, zHi, o.z, 0.8) || Math.abs(p.x - o.x) > o.width / 2) continue;
        this.spawnImpact(p.x, 1.1, o.z + 0.8, 'stone');
        if (explosive) this.applyAoeExplosion(p.x, o.z + 0.8, p.damage * 0.55, p.aoeRadius);
        else sound.playAction(o.biome === 'frost' ? 'iceChip' : o.biome === 'toxic' ? 'ironHit' : 'stoneChip');
        return true;
      }
    }

    // 0b. Nuke kegs & hostile Tesla turrets
    for (const kg of this.kegs) {
      if (kg.exploded || kg.fuse >= 0) continue;
      if (!sweptCross(zLo, zHi, kg.z, 0.85) || Math.abs(p.x - kg.x) > 1.45) continue;
      if (piercing) {
        if (p.pierced.includes(kg)) continue;
        p.pierced.push(kg);
        this.damageKeg(kg, p.damage, p.x);
        if (p.pierced.length >= maxPierced) return true;
        continue;
      }
      this.damageKeg(kg, p.damage, p.x);
      return true;
    }
    for (const t of this.turrets) {
      if (t.captured || t.gone) continue;
      // Generous hit box: fire from the outer lane clips it, hugging the curb hits with every round
      if (!sweptCross(zLo, zHi, t.z, 0.7) || Math.abs(p.x - t.x) > (this.layout.laneCount === 3 ? 1.95 : 1.8)) continue;
      if (piercing) {
        if (p.pierced.includes(t)) continue;
        p.pierced.push(t);
        this.damageTurret(t, p.damage, p.x);
        if (p.pierced.length >= maxPierced) return true;
        continue;
      }
      this.damageTurret(t, p.damage, p.x);
      if (explosive) this.applyAoeExplosion(p.x, p.z, p.damage * 0.55, p.aoeRadius);
      return true;
    }

    // 0c. Boss shield pylons
    for (const py of this.pylons) {
      if (!py.active) continue;
      if (!sweptCross(zLo, zHi, py.z, 0.75) || Math.abs(p.x - py.x) > PYLON_HIT_HALF) continue;
      if (piercing) {
        if (p.pierced.includes(py)) continue;
        p.pierced.push(py);
        this.damagePylon(py, p.damage, p.x);
        if (p.pierced.length >= maxPierced) return true;
        continue;
      }
      this.damagePylon(py, p.damage, p.x);
      if (explosive) this.applyAoeExplosion(p.x, p.z, p.damage * 0.55, p.aoeRadius, loud);
      return true;
    }

    // 1. Knights, Shieldbearers, Chargers, Bombardiers & Bosses
    for (const k of this.knights) {
      if (k.dead || k === p.ignore) continue;
      const radius =
        (k.archetype === 'bombardier' || k.archetype === 'necromancer' ? 1.15 : 1.45) * k.scale;
      if (!sweptCross(zLo, zHi, k.z, radius) || Math.abs(p.x - k.x) > radius + 0.35) continue;
      if (piercing && p.pierced.includes(k)) continue;
      this.applyHitEffects(k, p);
      if (p.bloomed) {
        k.bloomDamage += p.damage;
        if (k.signatureBiome === 'toxic' && k.bossState === 'shielded' && k.bloomDamage >= k.maxHp * .025) {
          k.shattered = true;
          sound.playShieldShatter();
          this.triggerBloomSlam(k);
        } else if (k.visual.towerShield?.visible && k.bloomDamage >= k.maxHp * .08) {
          k.visual.towerShield.visible = false;
          this.spawnBurst(k.x, 1.8, k.z, 0xffc776, 16, 7);
          this.popText('ARMOR CRACKED', '#ffce7b', k.x, 2.4, k.z, 'armor');
        }
      }
      if (piercing) {
        p.pierced.push(k);
        // Railgun rounds hit giants extra hard; the Chrono crit already carries its 2x
        this.damageKnight(k, p.damage * (p.kind === 'rail' ? RAIL_KNIGHT_BONUS : 1), p.x, k.z, 'pierce');
        if (p.pierced.length >= maxPierced) return true;
        continue;
      }
      this.damageKnight(k, p.damage, p.x, p.z, source);
      if (explosive) this.applyAoeExplosion(p.x, p.z, p.damage * 0.55, p.aoeRadius, loud);
      this.tryRicochet(p, k, p.x, k.z);
      return true;
    }

    // 2. Barrel Barricades
    for (const b of this.barrels) {
      if (b.broken) continue;
      if (!sweptCross(zLo, zHi, b.z, 1.0) || Math.abs(p.x - b.x) > laneHalf) continue;
      if (piercing) {
        if (p.pierced.includes(b)) continue;
        p.pierced.push(b);
        this.damageBarrel(b, p.damage, p.x);
        if (p.pierced.length >= maxPierced) return true;
        continue;
      }
      this.damageBarrel(b, p.damage, p.x);
      if (explosive) this.applyAoeExplosion(p.x, p.z, p.damage * 0.55, p.aoeRadius);
      return true;
    }

    // 3. Red Infantry Hordes
    for (const h of this.hordes) {
      if (h.dead || h === p.ignore) continue;
      if (!sweptCross(zLo, zHi, h.z, 1.7) || Math.abs(p.x - h.x) > laneHalf) continue;
      if (piercing && p.pierced.includes(h)) continue;
      this.applyHitEffects(h, p);
      if (piercing) {
        p.pierced.push(h);
        this.damageHorde(h, p.damage, p.x, h.z);
        if (p.pierced.length >= maxPierced) return true;
        continue;
      }
      if (!explosive) sound.playAction('bodyImpact');
      this.damageHorde(h, p.damage, p.x, p.z);
      if (explosive) this.applyAoeExplosion(p.x, p.z, p.damage * 0.65, p.aoeRadius, loud);
      this.tryRicochet(p, h, p.x, h.z);
      return true;
    }

    // 4. Gates absorb standard fire only while they can still charge.
    if (!piercing) {
      for (const g of this.gates) {
        if (g.triggered || !g.shootable || g.value >= g.maxValue) continue;
        if (!sweptCross(zLo, zHi, g.z, 0.6) || Math.abs(p.x - g.x) > g.width * 0.5) continue;
        this.chargeGate(g, p.damage, p.x);
        return true;
      }
    }

    return false;
  }

  private damageKnight(k: KnightEntity, rawDmg: number, hitX: number, hitZ: number, source: DamageSource): void {
    if (k.dead) return;
    let dmg = this.commanderId === 'breaker' ? rawDmg * getGiantDamageMult(this.commanderLevel()) : rawDmg;
    if (k.giant !== undefined) {
      dmg = this.colossus!.strike(k.giant, dmg);
      if (k.giant !== CHEST || dmg <= 0) {
        if (source !== 'dot') {
          sound.playMetalHit();
          this.spawnImpact(hitX, 1.4 + Math.random(), k.z + 1, k.giant === CHEST ? 'shield' : 'armor');
        }
        return;
      }
    }
    if (k.isBoss) {
      if (k.z < BOSS_ANCHOR_Z) dmg *= BOSS_ENTRY_DAMAGE_SCALE;
      else if (k.bossState === 'shielded' || (k.bossState === 'special' && k.frostAttack?.kind === 'charge')) dmg *= 0.45;
      else if (k.bossState === 'vulnerable') dmg *= k.shattered ? SHATTER_DAMAGE : 1.5;
    }
    // Shieldbearer: the tower shield halves standard bullets; piercing & explosive damage bypass it
    const blocked = k.archetype === 'shieldbearer' && k.bloomDamage < k.maxHp * .08 && !k.isBoss && source === 'bullet';
    if (blocked) dmg *= 0.5;

    const dealt = Math.min(dmg, Math.max(0, k.hp));
    k.hp -= dmg;
    if (!k.isBoss) k.visual.hpBar.update(k.hp);
    if (source !== 'dot') {
      k.visual.hitFlash.strike();
      const bossShielded = k.isBoss && (k.bossState === 'shielded' || k.z < BOSS_ANCHOR_Z);
      if (blocked || bossShielded) sound.playAction('shieldHit');
      else sound.playMetalHit();
      // On the plate that faces the squad, not at the edge of the (wider) hit box
      const reach = 0.8 * k.scale;
      const front = (blocked ? 1.55 : 0.9) * k.scale;
      this.spawnImpact(
        k.x + THREE.MathUtils.clamp(hitX - k.x, -reach, reach), (1.5 + Math.random()) * k.scale,
        THREE.MathUtils.clamp(hitZ, k.z + front * 0.9, k.z + front * 1.1), blocked || bossShielded ? 'shield' : 'armor'
      );
    }

    // Damage feeds the OVERDRIVE meter: chipping a giant counts, and hammering an anchored boss
    // is worth most of a full charge over the whole fight
    if (!k.isBoss) this.addOverdrive((dealt / k.maxHp) * 6);
    else if (k.z >= BOSS_ANCHOR_Z) this.addOverdrive((dmg / k.maxHp) * 70);

    if (k.hp <= 0) {
      k.dead = true;
      k.frostAttack?.hide();
      const gold = this.bounty(k.coinReward);
      this.kills += k.isBoss ? 25 : 5;
      this.runCoins += gold;
      // The armour comes apart: big plates in its own colour, gold trim, dark iron
      const size = Math.min(2, k.scale);
      this.fxSprites.blast(k.x, 1.6 * size, k.z, k.visual.bodyColor, 1.15 * size);
      this.spawnDebris(k.x, 1.7 * size, k.z, k.visual.bodyColor, 16, 9.5, 1.5 * size, 0.9);
      this.spawnDebris(k.x, 1.9 * size, k.z, 0xffc23a, 12, 9.5, 0.85 * size, 0.8);
      this.spawnDebris(k.x, 1.3 * size, k.z, 0x2c2430, 8, 7, 1.3 * size, 0.9);
      this.addReinforceKills(k.isBoss ? 25 : 5);
      if (this.hitRound?.ammo === 'spectral') this.powers.release(k, this.hitRound.damage, true);
      // Frozen solid: it bursts apart (on the Frost front the shards cut into everything nearby)
      if (this.isChilled(k)) this.iceShatter(k.x, k.z, 1.6 * k.scale);

      if (!k.isBoss) {
        k.visual.root.visible = false;
        sound.playExplosion(true);
        this.shakeStrength = Math.max(this.shakeStrength, 0.25);
        if (gold > 0) this.popText(`+${gold.toLocaleString('en-US')}G`, '#ffd84d', k.x, 3.0, k.z);
        this.addCombo(5);
        this.addOverdrive(k.archetype === 'sawblade' ? 12 : 8);
        if (k.archetype === 'sawblade') this.shocks.ring(k.x, k.z, 5, 0xffb040, 0.5);
        return;
      }

      if (k.isMidBoss) {
        this.defeatMidBoss(k, gold);
        this.payGreedJackpot(k.x, k.z, true);
        return;
      }

      // The boss stays on screen for the world's finisher before victory or the next wave.
      this.addCombo(10);
      this.startFinisher(k);

      if (this.isEndless) {
        const bonusTroops = 6;
        this.squadCount += bonusTroops;
        this.popText(`BOSS SLAIN! +${bonusTroops} · +${gold.toLocaleString('en-US')}G`, '#ffd84d', k.x, 3.0, k.z);
        this.showBanner(`WAVE ${this.endlessCurrentWave} BOSS DEFEATED!`);
      } else {
        this.popText(this.contract ? 'CONTRACT COMPLETE!' : `BOSS DEFEATED! +${gold.toLocaleString('en-US')}G`, '#ffd84d', k.x, 3.0, k.z);
        this.showBanner(`${k.bossTitle.toUpperCase()} DEFEATED!`);
        // A wiped squad cannot claim the win, even if its last volley lands
        if (this.squadCount > 0) {
          // Lock the survivors at the winning hit, before lingering effects or timers resolve.
          this.winningSquad = { count: this.squadCount, titanBlend: this.titanBlend };
          this.victoryTimer = FINISHER_REAL * FINISHER_SCALE + 0.32 + (k.giant === undefined ? 0 : COLLAPSE_SECONDS);
        }
        for (const hz of this.hazards) {
          if (hz.state !== 'done') {
            hz.state = 'done';
            if (hz.visual) hz.visual.root.visible = false;
          }
        }
      }
      this.payGreedJackpot(k.x, k.z, false);
    }
  }

  /**
   * Mid-boss down: a fat bounty, +8 reinforcements and the bridge rolls straight on into the second
   * half of the stage. No slow-mo finisher and no Victory: those belong to the final boss alone.
   */
  private defeatMidBoss(k: KnightEntity, gold: number): void {
    k.visual.root.visible = false;
    this.squadCount += MID_BOSS_TROOPS;
    this.addCombo(10);
    this.addOverdrive(20);

    sound.playExplosion(true);
    sound.playPowerup();
    this.onFx('flash-gold');
    this.shakeStrength = Math.max(this.shakeStrength, 0.6);
    this.shocks.ring(k.x, k.z, 11, 0xffe07a, 0.6);
    this.shocks.dome(k.x, k.z, 5.5, 0xffb050, 0.5);
    this.fxSprites.blast(k.x, 2.6, k.z, 0xff8822, 2.4);
    this.spawnDebris(k.x, 2.6, k.z, k.visual.bodyColor, 24, 12, 2.2, 1.1);
    // Gold fountain
    for (let i = 0; i < 5; i++) {
      this.spawnBurst(k.x + (Math.random() - 0.5) * 4, 1.6 + Math.random() * 2.4, k.z + 1, 0xffd447, 9, 8);
    }
    this.spawnBurst(this.playerX, 1.6, 0, 0x3ec8ff, 16, 7);

    this.popText(`MID-BOSS SLAIN! +${MID_BOSS_TROOPS}`, '#ffd84d', k.x, 3.2, k.z);
    this.popText(`+${gold.toLocaleString('en-US')}G`, '#ffd84d', k.x, 2.2, k.z - 2);
    this.showBanner(`${k.bossTitle.toUpperCase()} DEFEATED! +${MID_BOSS_TROOPS} TROOPS`);

    // Its mortars die with it; mortars scripted further down the bridge stay queued
    for (const hz of this.hazards) {
      if (hz.state === 'falling') {
        hz.state = 'done';
        if (hz.visual) hz.visual.root.visible = false;
      }
    }
    // The spoils of the duel: pick 1 of 3 perks for the rest of the run
    if (!this.isTutorial) this.perkDraftTimer = PERK_DRAFT_DELAY;
    this.emitHud();
  }

  private damageBarrel(b: BarrelEntity, dmg: number, hitX: number): void {
    if (b.broken) return;
    this.idleTimer = 0;
    b.hp -= dmg;
    b.visual.hitFlash.strike();
    b.shakeTimer = 0.09;
    b.visual.hpSprite.update(b.hp);
    sound.playBarrelHit();
    this.spawnImpact(hitX, 0.6 + Math.random() * 0.8, b.z + 0.8, 'cache');

    if (b.hp <= 0) {
      this.breakBarrels(b, true);
    }
  }

  private damageHorde(h: HordeEntity, dmg: number, hitX: number, hitZ: number): void {
    if (h.dead) return;
    const before = h.count;
    let remaining = dmg;
    while (remaining > 0 && h.count > 0) {
      if (remaining >= h.currentFrontHp) {
        remaining -= h.currentFrontHp;
        h.count -= 1;
        h.currentFrontHp = h.hpPerEnemy;
      } else {
        h.currentFrontHp -= remaining;
        remaining = 0;
      }
    }
    h.hpBar.update(h.count);
    this.spawnImpact(hitX, 0.7 + Math.random() * 0.5, hitZ, 'raider');
    const felled = before - h.count;
    if (felled > 0) {
      this.addCombo(felled);
      this.addOverdrive(felled * 0.45);
      this.addReinforceKills(felled);
      if (h.turncoat) this.turncoats.fell(felled, h.x, h.z);
      if (this.hitRound?.ammo === 'spectral') this.powers.release(h, this.hitRound.damage, false);
    }
    if (h.count <= 0) {
      this.killHorde(h);
    }
  }

  private applyAoeExplosion(x: number, z: number, dmg: number, radius: number, loud = true): void {
    sound.playExplosion(false);
    if (loud) this.shakeStrength = Math.max(this.shakeStrength, 0.16);
    this.spawnBurst(x, 1.1, z, 0xff8822, loud ? 14 : 8, 8.5);
    this.spawnBurst(x, 1.2, z, 0xffee55, loud ? 8 : 5, 6.5);

    for (const k of this.knights) {
      if (!k.dead && Math.hypot(k.x - x, k.z - z) <= radius + 1.1) {
        this.damageKnight(k, dmg, k.x, k.z, 'explosive');
      }
    }
    for (const b of this.barrels) {
      if (!b.broken && Math.hypot(b.x - x, b.z - z) <= radius + 1.1) {
        this.damageBarrel(b, dmg, b.x);
      }
    }
    for (const h of this.hordes) {
      if (!h.dead && Math.hypot(h.x - x, h.z - z) <= radius + 1.3) {
        this.damageHorde(h, dmg * 1.3, h.x, h.z);
      }
    }
    for (const kg of this.kegs) {
      if (!kg.exploded && Math.hypot(kg.x - x, kg.z - z) <= radius + 1.1) {
        this.damageKeg(kg, dmg, kg.x);
      }
    }
    for (const t of this.turrets) {
      if (!t.captured && !t.gone && Math.hypot(t.x - x, t.z - z) <= radius + 1.3) {
        this.damageTurret(t, dmg, t.x);
      }
    }
    for (const py of this.pylons) {
      if (py.active && Math.hypot(py.x - x, py.z - z) <= radius + 1.2) this.damagePylon(py, dmg, py.x);
    }
  }

  // -------------------------------------------------------------------------
  // CRAZY EXPANSION — shared helpers
  // -------------------------------------------------------------------------

  /** Squad damage per second before support weapons; every toy scales off this. */
  private squadDps(): number {
    return Math.max(12, this.squadCount) * getFireRate(this.save) * getBulletDamage(this.save) * this.damageBonus;
  }

  // -------------------------------------------------------------------------
  // Killstreak combo & FEVER MODE
  // -------------------------------------------------------------------------

  private comboTierFor(combo: number): number {
    let tier = 0;
    while (tier < COMBO_TIERS.length && combo >= COMBO_TIERS[tier]) tier++;
    return tier;
  }

  private addCombo(n: number): void {
    this.combo += n;
    this.comboTimer = COMBO_WINDOW;
    if (this.feverTime > 0) {
      // Every kill during FEVER keeps the fire burning a little longer
      this.feverTime = Math.min(FEVER_DURATION, this.feverTime + n * 0.08);
      return;
    }
    const tier = this.comboTierFor(this.combo);
    if (tier <= this.comboTier) return;
    this.comboTier = tier;
    if (tier >= 3) {
      this.feverTime = FEVER_DURATION;
      if (this.env.motes.visible && !this.isTutorial) this.phoenix.launch(this.playerX);
      sound.playComboUp(true);
      this.onFx('flash-gold');
      this.shocks.ring(this.playerX, 0, 6.5, 0xffd447, 0.6);
      this.spawnBurst(this.playerX, 1.6, 0, 0xffd447, 22, 9);
      this.popText('FEVER MODE!', '#ffd447', this.playerX, 3.2, 0, 'combo');
      this.showBanner('FEVER MODE! ×4 GOLD · +25% DAMAGE');
    } else {
      sound.playComboUp(false);
      this.popText(`COMBO ×${COMBO_MULT[tier]}!`, '#ffd447', this.playerX, 3.2, 0, 'combo');
    }
  }

  /** Any troop loss (slams, mortars, crashes, breaches, melee) ends the streak on the spot. */
  private breakCombo(): void {
    if (this.combo >= COMBO_TIERS[0]) {
      this.popText('COMBO LOST', '#ff8a7a', this.playerX, 4, 0, 'combo');
    }
    this.combo = 0;
    this.comboTimer = 0;
    this.comboTier = 0;
    this.feverTime = 0;
  }

  private bounty(base: number): number {
    const total = base + Math.round(base * COMBO_GOLD_BONUS[this.comboTier]);
    return this.isEndless ? Math.round(total * 0.5) : total;
  }

  private updateCombo(dt: number): void {
    // The OVERDRIVE meter also trickles up on its own, so even a battered squad gets its big moment
    this.addOverdrive(dt * 1.6);

    if (this.feverTime > 0) {
      this.feverTime -= dt;
      if (this.feverTime <= 0) {
        // Fever burns out back down to a x3 streak
        this.feverTime = 0;
        this.combo = COMBO_TIERS[1];
        this.comboTier = 2;
        this.comboTimer = COMBO_WINDOW;
      }
      return;
    }
    if (this.combo <= 0) return;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      return;
    }
    this.combo = Math.max(0, this.combo - dt * 12);
    this.comboTier = Math.min(2, this.comboTierFor(this.combo));
  }

  // -------------------------------------------------------------------------
  // OVERDRIVE meter & ultimates
  // -------------------------------------------------------------------------

  private ultimateBusy(): boolean {
    return (
      this.mechState !== 'idle' ||
      this.ionState !== 'idle' ||
      this.domeTime > 0 ||
      this.napalmActive ||
      this.chronoTime > 0 ||
      this.powers.busy
    );
  }

  private addOverdrive(amount: number, raw = false, announceReady = true): void {
    if (this.overdrive >= 100 || this.ultimateBusy() || this.victoryTimer >= 0) return;
    // Overdrive + perk: every stack charges the meter 35% faster
    let chargeRate = 1;
    if (this.ultNext === 'napalm') chargeRate = NAPALM_CHARGE_RATE;
    if (this.ultNext === 'chrono' && this.usedBulletTime) chargeRate = CHRONO_RECHARGE_RATE;
    const gain = raw ? amount : amount * chargeRate * this.overdriveRate * this.siphonRate * COMBO_CHARGE_BONUS[this.comboTier];
    // Boot Camp: the meter visibly charges but holds short of full until the OVERDRIVE lesson
    const cap = this.isTutorial && !this.tutorialUltGranted ? TUTORIAL_OVERDRIVE_CAP : 100;
    if (this.overdrive >= cap) return;
    this.overdrive = Math.min(cap, this.overdrive + gain);
    if (this.overdrive >= 100 && !this.overdriveAnnounced) {
      this.overdriveAnnounced = true;
      sound.playUltReady();
      if (announceReady) this.showBanner(ULT_READY_BANNERS[this.ultNext]);
    }
  }

  /**
   * Fires the charged ultimate of the selected commander: Vanguard alternates Titanfall mech <->
   * orbital ion cannon, Paladin raises the Aegis Dome, Pyromancer the Napalm Firewall, Chrono Bullet Time.
   */
  triggerUltimate(): boolean {
    if (
      this.phase !== 'playing' ||
      !!this.crossing || this.isGateTrial ||
      this.perkDraft !== null ||
      this.overdrive < 100 ||
      this.victoryTimer >= 0 ||
      this.squadCount <= 0 ||
      this.ultimateBusy()
    ) {
      return false;
    }
    sound.unlock();
    this.overdrive = 0;
    this.overdriveAnnounced = false;
    if (this.isTutorial) this.tutorialUltUsed = true;
    // Each ultimate in a run takes a little longer to recharge
    this.overdriveRate = Math.max(0.5, this.overdriveRate * 0.84);
    // Bloom deals damage over time without locking out the next charge.
    this.ascension?.start(window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      this.ultNext === 'bloom' ? BURN_SECONDS : 0);
    switch (this.ultNext) {
      case 'mech':
        this.ultNext = 'ion';
        this.startMechDrop();
        break;
      case 'ion':
        this.ultNext = 'mech';
        this.startIonStrike();
        break;
      case 'aegis':
        this.startAegisDome();
        break;
      case 'napalm':
        this.startNapalm();
        break;
      case 'bloom':
        this.startSporeBloom();
        break;
      case 'chrono':
        this.startBulletTime();
        break;
      case 'muster':
        this.powers.startMuster(this.commanderLevel());
        break;
      case 'fist':
        this.powers.startFist(this.commanderLevel());
        break;
    }
    this.emitHud();
    return true;
  }

  private updateUltimates(dt: number, scrollDz: number): void {
    this.updateMech(dt, scrollDz);
    this.updateIon(dt);
    this.updateDome(dt);
    this.updateNapalm(dt);
    this.updateBulletTime(dt);
    this.powers.update(dt, scrollDz);
  }

  // --- TITANFALL WAR MECH ---

  private startMechDrop(): void {
    const limit = this.layout.bridgeWidth / 2 - 1.3;
    this.mechSide = this.playerX > 0 ? -1 : 1;
    this.mechX = THREE.MathUtils.clamp(this.playerX + this.mechSide * 2.6, -limit, limit);
    this.mechZ = MECH_LAND_Z;
    this.mechState = 'falling';
    this.mechTimer = 0;
    this.mechCannonTimer = 0;
    const m = this.mech;
    m.root.visible = true;
    m.root.position.set(this.mechX, 46, this.mechZ);
    m.root.rotation.set(0, 0, 0);
    m.torso.rotation.set(0, 0, 0);
    m.leftLeg.rotation.x = -0.35;
    m.rightLeg.rotation.x = 0.25;
    for (const t of m.thrusters) t.visible = true;
    sound.playOrbitalDrop();
    this.showBanner('TITANFALL — STAND BY FOR IMPACT!');
    // Landing-zone marker closes in under the falling mech
    this.shocks.ring(this.mechX, this.mechZ, 4.4, 0x6ff2ff, MECH_FALL_TIME);
  }

  private mechDuration(): number {
    return getVanguardMechDuration(this.commanderId === 'vanguard' ? this.commanderLevel() : 1);
  }

  /** The mech slams into the deck: bridge-wide shockwave, knockback, flipped turrets, swatted mortars. */
  private mechImpact(): void {
    const m = this.mech;
    this.mechState = 'active';
    this.mechTime = this.mechDuration();
    this.mechCannonTimer = 0.35;
    this.mechRocketTimer = 0.55;
    this.mechStepPhase = 0;
    this.mechStepCount = 0;
    m.root.position.y = 0;
    m.leftLeg.rotation.x = 0;
    m.rightLeg.rotation.x = 0;
    for (const t of m.thrusters) t.visible = false;

    const x = this.mechX;
    const z = this.mechZ;
    this.damageDeck(x, z, true);
    sound.playMechSlam();
    this.shakeStrength = Math.max(this.shakeStrength, 0.95);
    this.onFx('flash-white');
    this.shocks.ring(x, z, 16, 0xffd27a, 0.8);
    this.shocks.ring(x, z, 9.5, 0x6ff2ff, 0.5);
    this.shocks.dome(x, z, 5.5, 0xffb050, 0.5);
    this.spawnBurst(x, 0.6, z, 0xffd27a, 26, 13);
    this.spawnBurst(x, 0.4, z, 0x8a8478, 22, 10);
    this.spawnBurst(x, 1.0, z, 0xffffff, 14, 9);
    for (const lx of this.layout.laneXs) this.spawnBurst(lx, 0.3, z - 3.5, 0x8a8478, 6, 7);

    const dmg = Math.max(500, this.squadDps() * 5);
    const farZ = z - 24;
    for (const k of this.knights) {
      if (k.dead || k.z < farZ || k.z > 4) continue;
      this.damageKnight(k, dmg, k.x, k.z, 'explosive');
      // Survivors are hurled back up the bridge
      if (!k.dead && !k.isBoss && k.chargeState !== 'rush') k.z -= 7;
    }
    for (const h of this.hordes) {
      if (h.dead || h.z < farZ || h.z > 4) continue;
      this.damageHorde(h, dmg * 1.3, h.x, h.z);
      if (!h.dead) h.z -= 7;
    }
    for (const b of this.barrels) {
      if (!b.broken && b.z >= farZ && b.z <= 2) this.damageBarrel(b, dmg, b.x);
    }
    for (const o of this.obstacles) {
      if (!o.hit && o.z >= farZ && o.z <= 2) this.shatterObstacle(o);
    }
    for (const kg of this.kegs) {
      if (!kg.exploded && kg.z >= farZ && kg.z <= 2) this.lightKeg(kg, 0.1 + Math.abs(kg.z - z) * 0.02);
    }
    for (const t of this.turrets) {
      if (!t.captured && !t.gone && t.z >= farZ && t.z <= 4) this.captureTurret(t);
    }
    for (const py of this.pylons) {
      if (py.active) this.damagePylon(py, dmg, py.x);
    }
    // Incoming shells are swatted out of the air by the blast
    for (const hz of this.hazards) {
      if (hz.state === 'falling') {
        hz.state = 'done';
        if (hz.visual) hz.visual.root.visible = false;
      }
    }

    this.popText('TITANFALL!', '#ffd447', x, 4.8, z);
    this.showBanner('TITAN MECH ONLINE — ROCKETS + PLASMA CANNON!');
  }

  private updateMech(dt: number, _scrollDz: number): void {
    if (this.mechState === 'idle') return;
    const m = this.mech;

    if (this.mechState === 'falling') {
      this.mechTimer += dt;
      const p = Math.min(1, this.mechTimer / MECH_FALL_TIME);
      m.root.position.set(this.mechX, 46 * (1 - p * p), this.mechZ);
      const flame = 1.8 + Math.sin(this.animTime * 70) * 0.5;
      for (const t of m.thrusters) t.scale.set(1.2, flame, 1.2);
      this.spawnBurst(this.mechX, m.root.position.y + 1.5, this.mechZ + 0.9, 0xffb040, 2, 4);
      // Re-entry streak: a crackling drop beam marks the landing zone before the mech is in frame
      this.mechCannonTimer -= dt;
      if (this.mechCannonTimer <= 0) {
        this.mechCannonTimer = 0.07;
        this.lightning.strike(this.mechX, 34, this.mechZ - 2, this.mechX, 0.3, this.mechZ, 0xffc23a, 0.12, 1.8);
      }
      if (p >= 1) this.mechImpact();
      return;
    }

    if (this.mechState === 'leaving') {
      this.mechTimer += dt;
      const p = Math.min(1, this.mechTimer / 0.75);
      m.root.position.y = p * p * 44;
      const flame = 2 + Math.sin(this.animTime * 70) * 0.5;
      for (const t of m.thrusters) t.scale.set(1.2, flame, 1.2);
      this.spawnBurst(this.mechX, Math.max(0.3, m.root.position.y - 0.5), this.mechZ + 0.9, 0xffb040, 2, 5);
      if (p >= 1) {
        this.mechState = 'idle';
        m.root.visible = false;
        for (const t of m.thrusters) t.visible = false;
      }
      return;
    }

    // --- Active: marches alongside the squad, plasma cannon + shoulder rockets ---
    this.mechTime -= dt;
    const limit = this.layout.bridgeWidth / 2 - 1.3;
    let desiredX = this.playerX + this.mechSide * 2.6;
    if (Math.abs(desiredX) > limit + 0.7) {
      // No room on this flank: stride across to the other side of the squad
      this.mechSide = -this.mechSide;
      desiredX = this.playerX + this.mechSide * 2.6;
    }
    desiredX = THREE.MathUtils.clamp(desiredX, -limit, limit);
    this.mechX = THREE.MathUtils.lerp(this.mechX, desiredX, Math.min(1, dt * 4.5));
    this.mechZ = THREE.MathUtils.lerp(this.mechZ, MECH_WALK_Z, Math.min(1, dt * 1.6));

    const moving = this.squadAdvancing || Math.abs(desiredX - this.mechX) > 0.25;
    if (moving) this.mechStepPhase += dt * 7.5;
    const swing = moving ? Math.sin(this.mechStepPhase) * 0.55 : 0;
    const legEase = Math.min(1, dt * 14);
    m.leftLeg.rotation.x = THREE.MathUtils.lerp(m.leftLeg.rotation.x, swing, legEase);
    m.rightLeg.rotation.x = THREE.MathUtils.lerp(m.rightLeg.rotation.x, -swing, legEase);
    const bob = moving ? Math.abs(Math.cos(this.mechStepPhase)) * 0.14 : Math.sin(this.animTime * 2.2) * 0.03;
    m.root.position.set(this.mechX, bob, this.mechZ);
    m.shieldArm.rotation.x = -swing * 0.4;

    // Every footfall thumps the deck
    const stepIndex = Math.floor(this.mechStepPhase / Math.PI);
    if (stepIndex !== this.mechStepCount) {
      this.mechStepCount = stepIndex;
      sound.playAction('mechStep');
      this.shakeStrength = Math.max(this.shakeStrength, 0.07);
      this.spawnBurst(this.mechX + (stepIndex % 2 === 0 ? -0.62 : 0.62), 0.15, this.mechZ, 0x8a8478, 3, 3.5);
    }

    const dps = this.squadDps();
    const muzzleX = this.mechX + m.cannonOffset.x;
    const muzzleZ = this.mechZ + m.cannonOffset.z;
    const aim = this.findPriorityTarget(this.mechX, 0.3);
    let dirX = 0;
    let dirZ = -1;
    if (aim) {
      const dx = aim.x - muzzleX;
      const dz = Math.min(-3, aim.z + 1.9);
      const len = Math.hypot(dx, dz);
      dirX = dx / len;
      dirZ = dz / len;
    }
    m.torso.rotation.y = THREE.MathUtils.lerp(
      m.torso.rotation.y,
      THREE.MathUtils.clamp(Math.atan2(-dirX, -dirZ), -0.6, 0.6),
      Math.min(1, dt * 8)
    );
    m.cannonArm.rotation.x = THREE.MathUtils.lerp(m.cannonArm.rotation.x, 0, Math.min(1, dt * 12));
    m.reactorMat.color.setHex(Math.sin(this.animTime * 18) > 0 ? 0x6ff2ff : 0xc8fbff);

    this.mechCannonTimer -= dt;
    if (this.mechCannonTimer <= 0 && aim) {
      this.mechCannonTimer = 0.17;
      this.spawnProjectile(
        muzzleX,
        m.cannonOffset.y,
        muzzleZ,
        dirX * 72,
        dirZ * 72,
        Math.max(10, dps * 0.085),
        'plasma',
        0
      );
      m.cannonArm.rotation.x = 0.18;
      this.spawnBurst(muzzleX, m.cannonOffset.y, muzzleZ - 0.3, 0x9ff6ff, 1, 4);
      sound.playLaserPulse();
    }

    this.mechRocketTimer -= dt;
    if (this.mechRocketTimer <= 0 && aim) {
      this.mechRocketTimer = 0.95;
      const rocketDmg = Math.max(60, dps * 0.5);
      for (const off of m.podOffsets) {
        const px = this.mechX + off.x;
        const vx = THREE.MathUtils.clamp((aim.x - px) * 2.2, -18, 18);
        this.spawnProjectile(px, off.y, this.mechZ + off.z, vx, -44, rocketDmg, 'rocket', 2.6);
        this.spawnBurst(px, off.y, this.mechZ + off.z, 0xffb040, 4, 5);
      }
      sound.playAction('rocket');
    }

    if (this.mechTime <= 0) {
      this.mechState = 'leaving';
      this.mechTimer = 0;
      for (const t of m.thrusters) t.visible = true;
      sound.playAirstrikeRoar();
      this.popText('MECH EXTRACTING', '#9fe8ff', this.mechX, 4.8, this.mechZ);
    }
  }

  // --- ORBITAL ION CANNON ---

  private startIonStrike(): void {
    this.ionState = 'charge';
    this.ionTimer = 0;
    this.ionZ = ION_NEAR_Z;
    this.ionHit.clear();
    const ultMult = this.commanderId === 'vanguard' ? getVanguardUltMult(this.commanderLevel()) : 1;
    this.ionDamage = Math.max(450, this.squadDps() * 4.2) * ultMult;
    const v = this.ion;
    v.root.visible = true;
    v.root.position.set(0, 0, ION_NEAR_Z);
    v.scorch.visible = false;
    sound.playIonCannon(ION_PASS_OUT + ION_PASS_BACK);
    this.showBanner('ORBITAL ION CANNON — FIRING!');
    this.shocks.ring(0, ION_NEAR_Z, 5.5, 0x6ff2ff, ION_CHARGE);
  }

  private updateIon(dt: number): void {
    if (this.ionState === 'idle') return;
    const v = this.ion;
    this.ionTimer += dt;
    const flick = 1 + Math.sin(this.animTime * 62) * 0.13;

    if (this.ionState === 'charge') {
      // Thin targeting beam swells into the full column
      const p = Math.min(1, this.ionTimer / ION_CHARGE);
      const w = 0.1 + p * 0.3;
      v.pillar.scale.set(w, 1, w);
      v.halo.scale.set(w, 1, w);
      v.core.scale.set(0.4 + p * 0.6, 1, 0.4 + p * 0.6);
      v.flare.scale.set(0.3 + p * 0.5, 0.25 + p * 0.2, 0.3 + p * 0.5);
      v.root.position.set(0, 0, ION_NEAR_Z);
      if (p >= 1) {
        this.ionState = 'out';
        this.ionTimer = 0;
        this.onFx('flash-cyan');
        sound.playExplosion(true);
        this.shakeStrength = Math.max(this.shakeStrength, 0.6);
      }
      return;
    }

    const out = this.ionState === 'out';
    const p = Math.min(1, this.ionTimer / (out ? ION_PASS_OUT : ION_PASS_BACK));
    const e = p * p * (3 - 2 * p);
    const prevZ = this.ionZ;
    this.ionZ = out
      ? THREE.MathUtils.lerp(ION_NEAR_Z, ION_FAR_Z, e)
      : THREE.MathUtils.lerp(ION_FAR_Z, ION_NEAR_Z, e);
    // The column weaves across the lanes while a scorch line burns the full width of the deck
    const beamX = Math.sin(this.animTime * 4.4) * this.layout.clampX * 0.75;
    v.root.position.set(beamX, 0, this.ionZ);
    v.scorch.visible = true;
    v.scorch.position.x = -beamX;
    v.scorch.scale.x = this.layout.bridgeWidth;
    v.pillar.scale.set(flick, 1, flick);
    v.halo.scale.set(flick * 1.05, 1, flick * 1.05);
    v.core.scale.set(flick, 1, flick);
    v.flare.scale.set(1.25 * flick, 0.6, 1.25 * flick);
    v.scorchMat.opacity = 0.55 + Math.sin(this.animTime * 40) * 0.2;
    this.shakeStrength = Math.max(this.shakeStrength, 0.3);

    const half = this.layout.bridgeWidth / 2 - 0.6;
    this.spawnBurst((Math.random() * 2 - 1) * half, 0.3, this.ionZ, 0x6ff2ff, 3, 7);
    this.spawnBurst((Math.random() * 2 - 1) * half, 0.3, this.ionZ, 0xff8a2a, 3, 6);
    this.spawnBurst(beamX, 0.6, this.ionZ, 0xffffff, 2, 9);
    if (Math.random() < 0.2) this.shocks.ring(beamX, this.ionZ, 4.5, 0x6ff2ff, 0.4);

    this.ionSweep(Math.min(prevZ, this.ionZ) - 2.4, Math.max(prevZ, this.ionZ) + 2.4);

    if (p >= 1) {
      if (out) {
        this.ionState = 'back';
        this.ionTimer = 0;
        this.ionHit.clear();
      } else {
        this.ionState = 'idle';
        v.root.visible = false;
        this.shocks.ring(0, ION_NEAR_Z, 7, 0x6ff2ff, 0.5);
      }
    }
  }

  /** Everything the ion curtain passes over is hit once per pass, in every lane. */
  private ionSweep(zMin: number, zMax: number): void {
    const dmg = this.ionDamage;
    const hit = this.ionHit;
    for (const k of this.knights) {
      if (k.dead || hit.has(k) || k.z < zMin - k.scale || k.z > zMax + k.scale) continue;
      hit.add(k);
      this.spawnBurst(k.x, 2.0, k.z, 0x9ff6ff, 8, 8);
      this.damageKnight(k, dmg, k.x, k.z, 'pierce');
    }
    for (const h of this.hordes) {
      if (h.dead || hit.has(h) || h.z < zMin - 1.5 || h.z > zMax + 1.5) continue;
      hit.add(h);
      this.damageHorde(h, dmg * 1.4, h.x, h.z);
    }
    for (const b of this.barrels) {
      if (b.broken || hit.has(b) || b.z < zMin || b.z > zMax) continue;
      hit.add(b);
      this.damageBarrel(b, dmg * 0.6, b.x);
    }
    for (const kg of this.kegs) {
      if (kg.exploded || kg.fuse >= 0 || kg.z < zMin || kg.z > zMax) continue;
      this.lightKeg(kg, 0.02);
    }
    for (const t of this.turrets) {
      if (t.captured || t.gone || t.z < zMin || t.z > zMax) continue;
      this.captureTurret(t);
    }
    for (const o of this.obstacles) {
      if (!o.hit && o.z >= zMin && o.z <= zMax) this.shatterObstacle(o);
    }
    for (const py of this.pylons) {
      if (!py.active || hit.has(py) || py.z < zMin || py.z > zMax) continue;
      hit.add(py);
      this.damagePylon(py, dmg, py.x);
    }
  }

  // -------------------------------------------------------------------------
  // Chain lightning (Tesla cannon + captured turrets)
  // -------------------------------------------------------------------------

  /** True when detonating this keg would actually catch an enemy. */
  private kegHasVictims(kg: KegEntity): boolean {
    const r = KEG_BLAST_RADIUS - 1;
    for (const k of this.knights) {
      if (!k.dead && Math.abs(k.z - kg.z) <= r) return true;
    }
    for (const h of this.hordes) {
      if (!h.dead && Math.abs(h.z - kg.z) <= r) return true;
    }
    return false;
  }

  /** Nearest un-zapped target within `range` of (cx, cz). Result lives in the reusable chainPick. */
  private findChainTarget(cx: number, cz: number, range: number, includeProps: boolean): ChainPick | null {
    const pick = this.chainPick;
    const visited = this.chainVisited;
    pick.ref = null;
    let best = range;

    for (const k of this.knights) {
      if (k.dead || k.z < -62 || k.z > 3 || visited.includes(k)) continue;
      const d = Math.hypot(k.x - cx, k.z - cz);
      if (d < best) {
        best = d;
        pick.ref = k;
        pick.type = 0;
        pick.x = k.x;
        pick.y = 2.1 * k.scale;
        pick.z = k.z;
      }
    }
    for (const h of this.hordes) {
      if (h.dead || h.z < -62 || h.z > 3 || visited.includes(h)) continue;
      const d = Math.hypot(h.x - cx, h.z - cz);
      if (d < best) {
        best = d;
        pick.ref = h;
        pick.type = 1;
        pick.x = h.x;
        pick.y = 1.0;
        pick.z = h.z + 0.4;
      }
    }
    for (const kg of this.kegs) {
      if (kg.exploded || kg.fuse >= 0 || kg.z < -62 || kg.z > 1 || visited.includes(kg)) continue;
      const d = Math.hypot(kg.x - cx, kg.z - cz);
      // Only worth a bolt when the blast would catch someone
      if (d < best && this.kegHasVictims(kg)) {
        best = d;
        pick.ref = kg;
        pick.type = 3;
        pick.x = kg.x;
        pick.y = 1.2;
        pick.z = kg.z;
      }
    }
    if (includeProps) {
      for (const b of this.barrels) {
        if (b.broken || b.z < -62 || b.z > 1 || visited.includes(b)) continue;
        const d = Math.hypot(b.x - cx, b.z - cz);
        if (d < best) {
          best = d;
          pick.ref = b;
          pick.type = 2;
          pick.x = b.x;
          pick.y = 0.9;
          pick.z = b.z;
        }
      }
      for (const t of this.turrets) {
        if (t.captured || t.gone || t.z < -62 || t.z > 3 || visited.includes(t)) continue;
        const d = Math.hypot(t.x - cx, t.z - cz);
        if (d < best) {
          best = d;
          pick.ref = t;
          pick.type = 4;
          pick.x = t.x;
          pick.y = 2.6;
          pick.z = t.z;
        }
      }
    }
    return pick.ref ? pick : null;
  }

  /**
   * Jagged bolt that leaps target to target across ALL lanes. Each jump deals 85% of the previous one.
   * Lightning pierces shields. Returns the number of targets struck.
   */
  private chainLightning(
    ox: number,
    oy: number,
    oz: number,
    maxTargets: number,
    dmg: number,
    firstRange: number,
    jumpRange: number,
    color: number,
    includeProps: boolean
  ): number {
    this.chainVisited.length = 0;
    let cx = ox;
    let cy = oy;
    let cz = oz;
    let range = firstRange;
    let d = dmg;
    let hits = 0;

    for (let i = 0; i < maxTargets; i++) {
      const t = this.findChainTarget(cx, cz, range, includeProps);
      if (!t || !t.ref) break;
      const ref = t.ref;
      const tx = t.x;
      const ty = t.y;
      const tz = t.z;
      this.chainVisited.push(ref);
      this.lightning.strike(cx, cy, cz, tx, ty, tz, color, 0.18, i === 0 ? 1.3 : 1);
      this.spawnBurst(tx, ty, tz, color, 3, 5);

      if (t.type === 0) this.damageKnight(ref as KnightEntity, d, tx, tz, 'pierce');
      else if (t.type === 1) this.damageHorde(ref as HordeEntity, d * 1.25, tx, tz);
      else if (t.type === 2) this.damageBarrel(ref as BarrelEntity, d, tx);
      else if (t.type === 3) this.damageKeg(ref as KegEntity, d * 3, tx);
      else this.damageTurret(ref as TurretEntity, d * 1.5, tx);

      cx = tx;
      cy = ty;
      cz = tz;
      range = jumpRange;
      d *= 0.85;
      hits++;
    }
    if (hits > 0) sound.playZap();
    return hits;
  }

  private updateTesla(dt: number): void {
    if (this.teslaOvercharge > 0) this.teslaOvercharge = Math.max(0, this.teslaOvercharge - dt);
    if (this.teslaTime <= 0) return;
    this.teslaTime = Math.max(0, this.teslaTime - dt);
    this.teslaTimer -= dt;
    if (this.teslaTimer > 0) return;

    const over = this.teslaOvercharge > 0;
    this.teslaTimer = over ? 0.22 : 0.4;
    const px = this.playerX;
    const hits = this.chainLightning(
      px,
      1.35,
      -0.7,
      TESLA_JUMPS,
      Math.max(10, this.squadDps() * 0.3) * this.weaponDamage('tesla'),
      54,
      TESLA_JUMP_RANGE,
      over ? 0xb07bff : 0x2fc8ff,
      true
    );
    if (hits === 0 && Math.random() < 0.6) {
      // Nothing in range: the coils still spit idle arcs ahead of the squad
      sound.playZap('idle');
      this.lightning.strike(
        px,
        1.35,
        -0.7,
        px + (Math.random() - 0.5) * 3.4,
        0.3 + Math.random() * 1.6,
        -2.6 - Math.random() * 2.4,
        0x7fe4ff,
        0.1,
        0.6
      );
    }
  }

  // -------------------------------------------------------------------------
  // Nuke kegs
  // -------------------------------------------------------------------------

  private damageKeg(kg: KegEntity, dmg: number, hitX: number): void {
    if (kg.exploded || kg.fuse >= 0) return;
    this.idleTimer = 0;
    kg.hp -= dmg;
    kg.visual.hitFlash.strike();
    kg.visual.hpSprite.update(kg.hp);
    sound.playBarrelHit();
    this.spawnImpact(hitX, 0.6 + Math.random() * 0.8, kg.z + 0.75, 'cache');
    if (kg.hp <= 0) this.detonateKeg(kg);
  }

  /** Starts the short chain-reaction fuse on a keg caught in another blast. */
  private lightKeg(kg: KegEntity, fuse: number): void {
    if (kg.exploded || kg.fuse >= 0) return;
    kg.fuse = Math.max(0.01, fuse);
    if (fuse >= 0.15) sound.playAction('fuse');
    kg.visual.hpSprite.sprite.visible = false;
  }

  /** Multi-lane shockwave: every enemy, cache, blocker, turret and keg within the radius gets hit. */
  private detonateKeg(kg: KegEntity): void {
    if (kg.exploded) return;
    kg.exploded = true;
    kg.fuse = -1;
    kg.visual.root.visible = false;

    const x = kg.x;
    const z = kg.z;
    const r = KEG_BLAST_RADIUS;
    sound.playNuke();
    this.shakeStrength = Math.max(this.shakeStrength, 0.7);
    this.onFx('flash-gold');
    this.shocks.ring(x, z, r + 1.5, 0xff8a2a, 0.7);
    this.shocks.ring(x, z, r * 0.65, 0xfff0b0, 0.45);
    this.shocks.dome(x, z, r * 0.62, 0xffa040, 0.5);
    this.fxSprites.blast(x, 1.3, z, 0xff7a1a, 2.6);
    this.spawnDebris(x, 1.2, z, 0xc2261a, 18, 13, 1.8, 1.1);
    this.spawnDebris(x, 1.6, z, 0xffb52e, 16, 12, 1, 0.8);
    this.spawnDebris(x, 0.8, z, 0x2a2a2e, 12, 9, 1.4, 1);
    for (const lx of this.layout.laneXs) if (Math.abs(lx - x) > 1) this.fxSprites.blast(lx, 0.6, z, 0xff8a2a, 0.9);

    for (const k of this.knights) {
      if (!k.dead && Math.abs(k.z - z) <= r + k.scale) this.damageKnight(k, kg.blast, k.x, k.z, 'explosive');
    }
    for (const h of this.hordes) {
      if (!h.dead && Math.abs(h.z - z) <= r + 1.5) this.damageHorde(h, kg.blast * 1.25, h.x, h.z);
    }
    for (const b of this.barrels) {
      if (!b.broken && Math.abs(b.z - z) <= r) this.damageBarrel(b, kg.blast * 0.5, b.x);
    }
    for (const o of this.obstacles) {
      if (!o.hit && Math.abs(o.z - z) <= r) this.shatterObstacle(o);
    }
    // The EMP flips hostile turrets, and neighbouring kegs go up a beat later
    for (const t of this.turrets) {
      if (!t.captured && !t.gone && Math.abs(t.z - z) <= r) this.captureTurret(t);
    }
    for (const other of this.kegs) {
      if (other === kg || other.exploded || other.fuse >= 0) continue;
      const dz = Math.abs(other.z - z);
      if (dz <= r + 2) this.lightKeg(other, KEG_CHAIN_FUSE + dz * 0.025);
    }

    this.runCoins += this.bounty(8);
    this.addCombo(3);
    this.addOverdrive(7);
    this.popText('KA-BOOM!', '#ffb347', x, 3.0, z);
  }

  private updateKegs(dt: number, scrollDz: number): void {
    for (const kg of this.kegs) {
      if (kg.exploded) continue;
      kg.z += scrollDz;
      kg.visual.root.position.z = kg.z;
      kg.visual.root.scale.setScalar(this.stepAppear(kg, dt));
      if (kg.z < -82) continue;

      const lit = kg.fuse >= 0;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * (lit ? 44 : 6) + kg.x);
      kg.visual.hitFlash.update(dt);
      kg.visual.shellMat.emissiveIntensity = 0.35 + pulse * 0.45 + (lit ? 1.3 : 0);
      kg.visual.coreMat.color.setHex(pulse > 0.5 ? 0xfff2a0 : 0xff8a2a);
      kg.visual.body.scale.setScalar(lit ? 1.12 + pulse * 0.14 : 1 + pulse * 0.025);

      if (lit) {
        kg.fuse -= dt;
        if (kg.fuse <= 0) {
          this.detonateKeg(kg);
          continue;
        }
      }

      // Ramming a live keg sets it off right in the squad's face
      if (kg.z >= -1.0 && kg.z <= 1.2 && Math.abs(this.playerX - kg.x) < 1.3) {
        const loss = this.loseTroops(0.25, 6, 'keg');
        if (loss > 0) this.popLoss('BLAST!', loss, '#ff5c5c');
        this.detonateKeg(kg);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Capturable Tesla turrets
  // -------------------------------------------------------------------------

  private damageTurret(t: TurretEntity, dmg: number, hitX: number): void {
    if (t.captured || t.gone) return;
    this.idleTimer = 0;
    t.hp -= dmg;
    t.visual.hitFlash.strike();
    t.visual.hpSprite.update(t.hp);
    sound.playMetalHit();
    this.spawnImpact(THREE.MathUtils.clamp(hitX, t.x - 0.5, t.x + 0.5), 1.4 + Math.random() * 0.8, t.z + 0.4, 'armor');
    if (t.hp <= 0) this.captureTurret(t);
  }

  private captureTurret(t: TurretEntity): void {
    if (t.captured || t.gone) return;
    t.captured = true;
    t.zapTimer = 0.15;
    t.visual.setCaptured(true);
    sound.playCapture();
    this.shocks.ring(t.x, t.z, 6, 0x39d4ff, 0.55);
    this.spawnBurst(t.x, t.visual.orbY, t.z, 0x39d4ff, 18, 8);
    this.spawnBurst(t.x, 1.2, t.z, 0xffffff, 8, 6);
    this.runCoins += this.bounty(6);
    this.addCombo(3);
    this.addOverdrive(8);
    this.popText('TURRET CAPTURED!', '#5ee6ff', t.x, 4.4, t.z);
  }

  private updateTurrets(dt: number, scrollDz: number): void {
    for (const t of this.turrets) {
      if (t.gone) continue;
      t.z += scrollDz;
      t.visual.root.position.z = t.z;
      t.visual.root.scale.setScalar(this.stepAppear(t, dt));
      if (t.z < -86) continue;
      if (t.z > 11) {
        t.gone = true;
        t.visual.root.visible = false;
        continue;
      }

      t.visual.hitFlash.update(dt);
      t.visual.coil.rotation.y += dt * (t.captured ? 9 : 2.2);
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * (t.captured ? 14 : 5) + t.z);
      t.visual.orb.scale.setScalar(0.85 + pulse * 0.4 + t.visual.hitFlash.value * 0.4);
      if (!t.captured) continue;

      t.zapTimer -= dt;
      if (t.zapTimer > 0 || t.z > 7) continue;
      t.zapTimer = 0.42;
      const hits = this.chainLightning(
        t.x,
        t.visual.orbY,
        t.z,
        3,
        Math.max(10, this.squadDps() * 0.34),
        TURRET_RANGE,
        12,
        0x2fc8ff,
        false
      );
      if (hits === 0 && Math.random() < 0.4) {
        this.lightning.strike(
          t.x,
          t.visual.orbY,
          t.z,
          t.x + (Math.random() - 0.5) * 2.4,
          t.visual.orbY + 0.4 + Math.random() * 1.2,
          t.z + (Math.random() - 0.5) * 2.4,
          0x5ee6ff,
          0.09,
          0.55
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // Mystery `?` roulette gates
  // -------------------------------------------------------------------------

  /** Walking through a `?` gate pays exactly the prize its card is showing. */
  private claimMystery(gate: GateEntity): void {
    let effect = MYSTERY_PRIZES[gate.mysteryPrize] ?? 'titan';
    // The bridge can change between the last roll and the walk-through (a boss spawning in, the
    // meter filling up): swap a prize that just became useless for one that always pays
    if (!gate.mysteryLocked && !this.mysteryPrizeUsable(effect)) effect = effect === 'ambush' ? 'jackpot' : 'titan';
    this.recordGateChoice(effect !== 'ambush');
    this.applyMystery(effect);
  }

  private applyMystery(effect: MysteryEffect): void {
    const px = this.playerX;
    sound.playRoulette();
    this.shakeStrength = Math.max(this.shakeStrength, 0.32);
    this.onFx(effect === 'tesla' ? 'flash-cyan' : 'flash-gold');
    this.shocks.ring(px, 0, 6.5, 0xc48bff, 0.6);
    this.spawnBurst(px, 1.6, 0, 0xc48bff, 18, 8);
    this.spawnBurst(px, 1.6, 0, 0xffd447, 14, 7);

    if (effect === 'titan' || effect === 'meteor' || effect === 'tesla') this.clearPickup();
    switch (effect) {
      case 'titan':
        this.titanTime = TITAN_DURATION;
        break;
      case 'meteor':
        this.meteorQueue = METEOR_COUNT;
        this.meteorTimer = METEOR_FIRST_DELAY;
        this.meteorDamage = Math.max(160, this.squadDps() * 1.6);
        sound.playAirstrikeRoar();
        break;
      case 'tesla':
        this.teslaMaxTime = 8;
        this.teslaTime = 8;
        this.teslaOvercharge = 8;
        this.teslaTimer = 0;
        sound.playZap('surge');
        break;
      case 'jackpot': {
        const jackpotGold = this.jackpotGold();
        this.runCoins += jackpotGold;
        sound.playJackpot();
        for (let i = 0; i < 4; i++) {
          this.spawnBurst(px + (Math.random() - 0.5) * 3, 2.4 + Math.random(), -0.5, 0xffd447, 8, 7);
        }
        break;
      }
      case 'ambush':
        this.spawnAmbush();
        sound.playGateCue('loss');
        this.showBanner('AMBUSH SURGE — WIPE THEM OUT FOR BIG GOLD!');
        break;
      case 'overdrive':
        this.addOverdrive(60, true, false);
        break;
    }
    this.emitHud();
  }

  /** AMBUSH SURGE: fast raider packs burst out of the smoke in every lane, each worth a fat bounty. */
  private spawnAmbush(): void {
    const lanes = this.layout.laneXs;
    const tier = this.isEndless ? this.endlessDifficultyWave : 1 + this.campaignTier();
    const count = 12 + Math.round(Math.min(10, tier));
    for (let i = 0; i < lanes.length; i++) {
      const z = -48 - i * 6;
      const horde = this.spawnHordeAt(lanes[i], z, count, this.refHordeHp, 4.6, 55, this.layout.laneCount);
      horde.appear = 0;
      this.shocks.ring(lanes[i], z, 3.6, 0xff4a3a, 0.6);
      this.spawnBurst(lanes[i], 0.8, z, 0xff4a3a, 12, 7);
    }
  }

  private pickMeteorTarget(): { x: number; z: number } {
    const spots: Array<{ x: number; z: number }> = [];
    for (const k of this.knights) {
      if (!k.dead && k.z > -56 && k.z < -3) spots.push({ x: k.x, z: k.z });
    }
    for (const h of this.hordes) {
      if (!h.dead && h.z > -56 && h.z < -3) spots.push({ x: h.x, z: h.z });
    }
    if (spots.length > 0) return spots[Math.floor(Math.random() * spots.length)];
    const lanes = this.layout.laneXs;
    return { x: lanes[Math.floor(Math.random() * lanes.length)], z: -10 - Math.random() * 34 };
  }

  private updateMysteryEffects(dt: number, scrollDz: number): void {
    if (this.titanTime > 0) this.titanTime = Math.max(0, this.titanTime - dt);

    // ORBITAL METEOR STRIKE: friendly fireballs streak in on live targets
    if (this.meteorQueue > 0) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        const m = this.meteors.find((mm) => !mm.active);
        if (m) {
          this.meteorTimer = METEOR_INTERVAL;
          this.meteorQueue -= 1;
          const aim = this.pickMeteorTarget();
          m.active = true;
          m.t = 0;
          m.tx = aim.x + (Math.random() - 0.5) * 1.2;
          m.tz = aim.z;
          m.sx = m.tx + (Math.random() - 0.5) * 12;
          m.sy = 30;
          m.sz = m.tz - 16;
          m.mesh.visible = true;
          // Flame trail (+Y) points back along the inbound path
          this.tmpVec.set(m.sx - m.tx, m.sy, m.sz - m.tz).normalize();
          m.mesh.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.tmpVec);
        }
      }
    }

    for (const m of this.meteors) {
      if (!m.active) continue;
      m.t += dt / METEOR_FLIGHT;
      m.tz += scrollDz;
      m.sz += scrollDz;
      const p = Math.min(1, m.t);
      m.mesh.position.set(
        THREE.MathUtils.lerp(m.sx, m.tx, p),
        THREE.MathUtils.lerp(m.sy, 0.4, p),
        THREE.MathUtils.lerp(m.sz, m.tz, p)
      );
      if (p < 1) continue;
      m.active = false;
      m.mesh.visible = false;
      sound.playExplosion(true);
      this.shakeStrength = Math.max(this.shakeStrength, 0.32);
      this.shocks.ring(m.tx, m.tz, 4.6, 0xff8a2a, 0.45);
      this.applyAoeExplosion(m.tx, m.tz, this.meteorDamage, 3.4);
      for (const o of this.obstacles) {
        if (!o.hit && Math.hypot(o.x - m.tx, o.z - m.tz) <= 3.4) this.shatterObstacle(o);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Cinematic slow-mo boss finisher
  // -------------------------------------------------------------------------

  private startFinisher(k: KnightEntity): void {
    this.damageDeck(k.x, k.z, true);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const art = k.downfall!;
    this.finisher = { k, art, real: FINISHER_REAL, burst: 0, reduced };
    this.graveToll.hide();
    k.visual.hpBar.sprite.visible = false;
    k.visual.slamRing.visible = false;
    k.visual.slamFill.visible = false;
    k.visual.shieldAura.visible = false;
    sound.playSlowBoom(true);
    if (!reduced) {
      this.shakeStrength = Math.max(this.shakeStrength, 0.34);
      this.shocks.ring(k.x, k.z, 9, art.colors[1], 0.3);
    }
  }

  /** The entire defeat uses the same real-time clock as the slow-motion window. */
  private updateFinisher(realDt: number): void {
    const f = this.finisher;
    if (!f) return;
    const { k, art, reduced } = f;
    const [mid, light] = art.colors;
    const previous = f.real;
    f.real -= realDt;
    k.z += this.frameScroll;
    const p = 1 - Math.max(0, f.real) / FINISHER_REAL;
    k.visual.root.position.set(k.x, 0, k.z);
    art.update(p, reduced);
    k.visual.hitFlash.update(realDt);
    for (const m of k.visual.flashMaterials) {
      m.emissive.setHex(mid);
      m.emissiveIntensity = reduced ? 0.25 : 0.08 + 0.34 * Math.sin(p * Math.PI);
    }

    // One material-specific impact, even if a long frame skips over the cue.
    if (previous > FINISHER_REAL * 0.44 && f.real <= FINISHER_REAL * 0.44) {
      switch (art.world) {
        case 'magma': sound.playLava(true); break;
        case 'frost': sound.playAction('iceBreak'); break;
        case 'toxic': sound.playAction('corrosion'); break;
        case 'crimson': sound.playAction('ironCrash'); break;
        case 'canyon': sound.playAction('rubbleFall'); break;
        case 'hollow': sound.playAction('rubbleFall'); sound.playToll(); break;
        case 'titan': sound.playBreaker(); break;
        case 'holiday': sound.playCapture(); break;
      }
    }
    f.burst -= realDt;
    if (!reduced && f.burst <= 0) {
      f.burst = 0.12;
      const x = k.x + Math.cos(p * 21) * 1.6 * k.scale;
      const y = art.world === 'magma' ? 0.4 : (1.2 + p * 2.4) * k.scale;
      this.spawnBurst(x, y, k.z, light, 8, 7);
    }
    if (f.real > 0) return;

    this.finisher = null;
    k.visual.root.visible = false;
    sound.playExplosion(true);
    if (!reduced) {
      this.shakeStrength = Math.max(this.shakeStrength, 0.42);
      this.shocks.ring(k.x, k.z, 14, light, 0.7);
      this.shocks.ring(k.x, k.z, 8, mid, 0.45);
      this.fxSprites.blast(k.x, 2.4, k.z, light, 2.8);
      this.spawnDebris(k.x, 2.4, k.z, mid, 32, 14, 2, 1.2);
      this.spawnDebris(k.x, 3.0, k.z, light, 24, 12, 1.1, 1);
    }
    // Endless: the biome swap / bridge widening waits until the body is gone
    if (this.isEndless) {
      this.endlessEnvCheck = true;
      // Endless roguelike pacing: a perk draft follows the boss kill
      this.endlessBossKills += 1;
      if (this.endlessBossKills % ENDLESS_DRAFT_EVERY_BOSSES === 0) this.perkDraftTimer = 0.45;
    }
  }

  // -------------------------------------------------------------------------
  // New enemy archetypes: Sawblade Siege Roller & Necromancer
  // -------------------------------------------------------------------------

  /** Giant death-wheel: once it revs up it barrels straight down its lane. Melt it or get out of the way. */
  private updateSawblade(k: KnightEntity, dt: number, scrollDz: number): void {
    const prevZ = k.z;
    k.z += scrollDz;
    if (k.z <= ACTIVATION_Z) return;
    k.z += k.speed * this.pace(k) * dt;

    if (!k.sawRevved) {
      k.sawRevved = true;
      sound.playSawRev();
      this.popText('SAWBLADE!', '#ff6a3c', k.x, 4.4 * k.scale, k.z);
    }

    // It chews straight through lane blockers and sets off any keg it touches
    for (const o of this.obstacles) {
      if (!o.hit && Math.abs(o.x - k.x) < 1.7 && Math.abs(o.z - k.z) < 1.4) this.shatterObstacle(o);
    }
    for (const kg of this.kegs) {
      if (!kg.exploded && kg.fuse < 0 && Math.abs(kg.x - k.x) < 1.7 && Math.abs(kg.z - k.z) < 1.3) {
        this.lightKeg(kg, 0.02);
      }
    }

    if (prevZ < -0.6 && k.z >= -0.6) {
      if (Math.abs(this.playerX - k.x) <= 1.85) {
        const loss = this.loseTroops(k.slamPercent, 6, 'saw');
        sound.playExplosion(true);
        this.shakeStrength = Math.max(this.shakeStrength, 0.45);
        this.spawnBurst(this.playerX, 1.0, 0, 0xffb040, 22, 10);
        this.spawnBurst(this.playerX, 1.0, 0, 0xff3b3b, 14, 8);
        if (loss > 0) this.popLoss('SHREDDED!', loss, '#ff4d4d');
        k.dead = true;
        k.visual.root.visible = false;
        return;
      }
      this.addCombo(4);
      this.popText('DODGED!', '#7dffb0', this.playerX, 2.5, 0, 'dodge');
    }

    if (k.z > 9) {
      k.dead = true;
      k.visual.root.visible = false;
    }
  }

  private animateSawblade(k: KnightEntity, dt: number): void {
    const rolling = k.sawRevved;
    k.visual.body.rotation.x += dt * (rolling ? 15 : 2.5);
    if (rolling && Math.random() < 0.65) {
      this.spawnBurst(
        k.x + (Math.random() - 0.5) * 0.4,
        0.15,
        k.z + 0.5,
        Math.random() < 0.5 ? 0xffb040 : 0xffe9a0,
        1,
        5.5
      );
    }
    const arrow = k.visual.rushArrow;
    if (!arrow) return;
    const show = k.z > ACTIVATION_Z - 10 && k.z < -1.5;
    arrow.mesh.visible = show;
    if (!show) return;
    // Red warning strip from the wheel all the way past the squad
    const length = Math.max(2, -k.z + 3 - 1.4);
    arrow.mesh.scale.set(1, length, 1);
    arrow.texture.repeat.set(1, length / 3.2);
    arrow.texture.offset.y = -(this.animTime * 4.2) % 1;
    (arrow.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.abs(Math.sin(this.animTime * 14)) * 0.4;
  }

  /** Necromancer: hangs back and keeps raising packs of fallen raiders until someone snipes it. */
  private updateNecromancer(k: KnightEntity, dt: number, scrollDz: number, bossAnchored: boolean): void {
    k.z += scrollDz;
    if (k.z > ACTIVATION_Z) k.z += k.speed * this.pace(k) * (bossAnchored ? 2.4 : 1) * dt;

    const holdZ = -31;
    if (!bossAnchored && k.summonsLeft > 0 && k.holdTimer > 0 && k.z > holdZ) {
      k.z = holdZ;
      k.holdTimer -= dt;
    }
    if (bossAnchored || k.summonsLeft <= 0 || k.z < -46 || k.z > -9) return;

    k.castTimer -= dt;
    if (k.castTimer > 0) return;
    k.castTimer = 4.4;
    k.castFlash = 0.4;
    k.summonsLeft -= 1;

    const tier = this.isEndless ? Math.min(9, this.endlessDifficultyWave * 0.6) : this.campaignTier();
    const sz = k.z + 6;
    const horde = this.spawnHordeAt(k.x, sz, Math.round(8 + tier), this.refHordeHp, 3.2, 8, this.layout.laneCount);
    horde.appear = 0;
    this.lightning.strike(k.x + 0.9 * k.scale, 4.2 * k.scale, k.z, k.x, 0.3, sz, 0x8dff5a, 0.3, 1.3);
    this.shocks.ring(k.x, sz, 3.4, 0x8dff5a, 0.6);
    this.spawnBurst(k.x, 0.5, sz, 0x8dff5a, 16, 7);
    sound.playSummon();
    this.popText('RISE!', '#9dff6a', k.x, 4.6 * k.scale, k.z);
  }

  // -------------------------------------------------------------------------
  // Boot Camp (interactive tutorial)
  // -------------------------------------------------------------------------

  /**
   * Runs the guided lessons: picks the coaching card for the current stretch of bridge, spotlights the
   * object it talks about, keeps the squad alive and hands over a full OVERDRIVE meter for the finale.
   */
  private updateTutorial(dt: number): void {
    if (!this.isTutorial) {
      if (this.stage.id === 1 && this.save.unlockedStage === 1 && !this.save.tutorialCompleted) this.updateCoachLessons();
      return;
    }

    // Safety net: Boot Camp can be fumbled but never failed
    this.tutorialFloorCooldown -= dt;
    if (this.squadCount < TUTORIAL_MIN_SQUAD && this.victoryTimer < 0) {
      this.squadCount = TUTORIAL_MIN_SQUAD;
      if (this.tutorialFloorCooldown <= 0) {
        this.tutorialFloorCooldown = 2.5;
        this.popText('REINFORCEMENTS!', '#7fe9ff', this.playerX, 2.9, 0.4, 'coach');
      }
    }

    // Final lesson: the Training Warlord has anchored, so the meter snaps to 100%
    if (!this.tutorialUltGranted && this.getAnchoredBoss()) {
      this.tutorialUltGranted = true;
      this.overdrive = 100;
      this.overdriveAnnounced = true;
      sound.playUltReady();
      this.spawnBurst(this.playerX, 1.6, 0, 0xffd447, 18, 8);
    }
    if (this.tutorialUltGranted && !this.tutorialUltUsed && this.victoryTimer < 0) {
      this.tutorialUltWait += dt;
      if (this.tutorialUltWait > TUTORIAL_ULT_WAIT) this.triggerUltimate();
    }

    this.updateCoachLessons();
  }

  private updateCoachLessons(): void {
    const lessons = this.stage.tutorial ?? [];
    let index = -1;
    for (let i = 0; i < lessons.length; i++) {
      if (this.distance >= lessons[i].from && this.distance < lessons[i].to) index = i;
    }
    // The OVERDRIVE card waits for the meter, and everything is cleared away once the boss is down
    const finalTutorialLesson = this.isTutorial && index === lessons.length - 1;
    if (finalTutorialLesson && !this.tutorialUltGranted) index = -1;
    if (this.victoryTimer >= 0 || this.finisher) index = -1;

    const lesson = lessons[index];
    this.updateCoachMarker(lesson?.focus ?? null);
    if (!lesson) {
      if (this.coachCard) {
        this.coachCard = null;
        this.emitHud();
      }
      return;
    }

    // React to the actual gate or pickup. A missed item never earns a success prompt.
    const focus = lesson.focus[0];
    let { title, text } = lesson;
    const spotUltimate = finalTutorialLesson && !this.tutorialUltUsed;
    if (focus === 'upgrade' && (this.fireRateBonus > 1 || this.damageBonus > 1)) {
      const speed = this.fireRateBonus > 1;
      const gain = Math.round(((speed ? this.fireRateBonus : this.damageBonus) - 1) * 100);
      title = (speed ? 'Fire rate' : 'Shot damage') + ' +' + gain + '%';
      text = 'Gate boosts add up for this run. Market upgrades stay between runs.';
    } else if (focus === 'charge' && this.gates.some(g => g.shootable && g.value > 0 && !g.triggered)) {
      title = 'Gate charged';
      text = 'Cross the blue gate to collect the troops shown on it.';
    } else if (focus === 'barrel' && this.barrels.some(b => b.broken && !b.collected)) {
      title = 'Collect the pickup';
      text = 'Steer through the glowing pickup. The timer above shows how long it lasts.';
    } else if (focus === 'turret' && (this.turrets.every(t => t.captured || t.gone || t.z >= 0))) {
      title = 'Titan squad';
      text = 'This gate doubles damage. Shoot unlocked ? gates to change the prize.';
    } else if (finalTutorialLesson && this.tutorialUltUsed) {
      const shielded = this.getAnchoredBoss()?.bossState === 'shielded';
      title = shielded ? 'Dodge the red circles' : 'Finish the Warlord';
      text = shielded ? 'Keep moving while the shield is up.' : 'Stay in line with the boss. Dodge the slam, then move back to attack.';
    }
    if (this.coachCard?.step === index + 1 && this.coachCard.title === title) return;
    if (this.coachCard?.step !== index + 1) sound.playGateCue('small');
    this.coachCard = { step: index + 1, total: lessons.length, title, text, spotUltimate, spotUpgrades: focus === 'upgrade' };
    this.emitHud();
  }

  /** Nearest live object of a lesson's focus kind that is in view ahead of the squad (or null). */
  private findCoachTarget(kind: TutorialFocus): { x: number; z: number; rx: number; rz: number; arrowY: number } | null {
    const t = this.coachTarget;
    let near = 2.5;
    let bestZ = -74;
    let found = false;
    const take = (x: number, z: number, rx: number, rz: number, arrowY: number): void => {
      if (z <= bestZ || z > near) return;
      bestZ = z;
      found = true;
      t.x = x;
      t.z = z;
      t.rx = rx;
      t.rz = rz;
      t.arrowY = arrowY;
    };

    switch (kind) {
      case 'cascade':
        for (const g of this.gates) {
          if (!g.triggered && g.compact) take(g.x, g.z, g.width / 2 + 0.25, 0.95, 2.7 + g.visual.root.position.y);
        }
        break;
      case 'upgrade':
        // Mark both choices equally so the player can pick either lane.
        for (const g of this.gates) {
          if (!g.triggered && (g.op === 'damage' || g.op === 'firerate')) take(0, g.z, this.layout.bridgeWidth / 2, 1.15, 0);
        }
        break;
      case 'charge':
        for (const g of this.gates) {
          if (!g.triggered && g.shootable) take(g.x, g.z, g.width / 2 + 0.3, 1.15, 3.7 + g.visual.root.position.y);
        }
        break;
      case 'mystery':
        for (const g of this.gates) {
          if (!g.triggered && g.op === 'mystery') take(g.x, g.z, g.width / 2 + 0.3, 1.15, 3.7 + g.visual.root.position.y);
        }
        break;
      case 'knight':
        for (const k of this.knights) {
          if (!k.dead && !k.isBoss) take(k.x, k.z, 2.1 * k.scale, 2.1 * k.scale, 5.7 * k.scale);
        }
        break;
      case 'boss':
        for (const k of this.knights) {
          if (!k.dead && k.isBoss) take(k.x, k.z, 2.4 * k.scale, 2.4 * k.scale, 6.0 * k.scale);
        }
        break;
      case 'horde':
        for (const h of this.hordes) {
          if (!h.dead) take(h.x, h.z, 2.2, 2.0, 3.6);
        }
        break;
      case 'obstacle':
        for (const o of this.obstacles) {
          if (!o.hit) take(o.x, o.z, o.width / 2 + 0.35, 1.5, 4.7);
        }
        break;
      case 'keg':
        for (const kg of this.kegs) {
          if (!kg.exploded) take(kg.x, kg.z, 1.5, 1.5, 3.9);
        }
        break;
      case 'barrel':
        for (const b of this.barrels) {
          if (!b.collected) take(b.x, b.z, 2.3, 1.35, 4.1);
        }
        break;
      case 'turret':
        for (const tr of this.turrets) {
          if (!tr.captured && !tr.gone) take(tr.x, tr.z, 1.35, 1.35, 5.2);
        }
        break;
      case 'line':
        // The whole defense line glows; no arrow (it sits right behind the squad)
        near = DEFENSE_LINE_Z;
        take(0, DEFENSE_LINE_Z, this.layout.bridgeWidth / 2 - 0.15, 0.85, 0);
        break;
    }
    return found ? t : null;
  }

  /** Pulsing gold ground ring + bobbing arrow on whatever the current lesson is teaching. */
  private updateCoachMarker(focus: TutorialFocus[] | null): void {
    const m = this.coachMarker;
    let target: { x: number; z: number; rx: number; rz: number; arrowY: number } | null = null;
    if (focus) {
      for (const kind of focus) {
        target = this.findCoachTarget(kind);
        if (target) break;
      }
    }
    if (!target) {
      m.root.visible = false;
      return;
    }

    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 6.5);
    const swell = 1 + pulse * 0.1;
    m.root.visible = true;
    m.root.position.set(target.x, 0, target.z);
    m.ring.scale.set(target.rx * swell, 1, target.rz * swell);
    m.disc.scale.set(target.rx * swell, 1, target.rz * swell);
    m.ringMat.opacity = 0.5 + pulse * 0.4;
    m.discMat.opacity = 0.1 + pulse * 0.12;
    m.arrow.visible = target.arrowY > 0;
    if (m.arrow.visible) {
      m.arrow.position.y = target.arrowY + Math.sin(this.animTime * 5.2) * 0.28;
      m.arrow.rotation.y = this.animTime * 2.4;
    }
  }

  // -------------------------------------------------------------------------
  // Squad visuals, particles, camera
  // -------------------------------------------------------------------------

  private updatePlayerSquadVisuals(dt: number): void {
    this.playerRoot.position.x = this.crossing?.formationX ?? this.playerX;
    if (this.crossing) this.playerRoot.scale.x = CROSSING_SQUAD_SCALE * this.crossing.spread;
    else this.breaks.pose(this.playerRoot, dt);
    this.squadCounter.update(this.squadCount);

    // TITAN SQUAD: troopers swell into 1.6x golden juggernauts (fewer are drawn so they never overlap)
    if (this.winningSquad) this.titanBlend = this.winningSquad.titanBlend;
    else this.titanBlend += ((this.titanTime > 0 ? 1 : 0) - this.titanBlend) * Math.min(1, dt * 7);
    const tb = this.titanBlend < 0.002 ? 0 : this.titanBlend;
    const size = (1 + TITAN_SCALE * tb) * (1 + (QUALITY.trooperScale - 1) * (1 - tb));
    // Titans stand on the first 64 slots; wider-spaced (mobile) slots need less extra room for them
    const spread = 1 + (1.42 / FORMATION_SPREAD - 1) * tb;
    const cap = tb > 0.04 ? 64 : this.crossing ? CROSSING_VISIBLE_SOLDIERS : MAX_VISIBLE_SOLDIERS;
    this.squadCounter.sprite.position.y = 2.0 + 1.25 * tb;

    const visible = Math.min(cap, Math.max(0, Math.floor(this.squadCount)));

    // Run while the bridge scrolls; plant feet and hold the firing line at a boss, on the title and at results
    const strideTarget = this.triumph || (this.phase === 'playing' && this.squadAdvancing) ? 1 : 0;
    this.strideBlend += (strideTarget - this.strideBlend) * Math.min(1, dt * 9);
    const stride = this.strideBlend;
    const backpedalling = this.crossing?.leg === 'retreat';
    const stepPhase = this.animTime * 11.5 / Math.PI;
    if (strideTarget && !this.perkDraft && visible && Math.floor(stepPhase) !== Math.floor(stepPhase - dt * 11.5 / Math.PI)) {
      sound.playAction('stride');
    }

    // Update GPU stride uniforms (zero per-frame matrix math or GPU instance uploads during steady marching)
    this.squadAnim.uSquadTime.value = this.animTime;
    this.squadAnim.uSquadStride.value = stride;
    this.squadAnim.uSquadBackpedal.value = backpedalling ? 1 : 0;

    // Static formation slot matrices only need rebuilding when size, spread, or formation changes.
    // Pre-filling all slots at once means collecting a 10-gate staircase uploads zero GPU bytes.
    const fullRebuild =
      size !== this.squadLayoutSize ||
      spread !== this.squadLayoutSpread ||
      this.soldierOffsets !== this.squadLayoutOffsets ||
      this.squadLayoutSlots < this.soldierOffsets.length;

    if (fullRebuild || visible !== this.soldierBodies.count) {
      let front = 0, rear = 0;
      for (let i = 0; i < visible; i++) {
        const oz = this.soldierOffsets[i].oz * spread;
        if (oz < front) front = oz;
        if (oz > rear) rear = oz;
      }
      this.squadFrontOz = front;
      this.squadRearOz = rear;
    }
    const front = this.squadFrontOz;
    const rear = this.squadRearOz;

    if (fullRebuild) {
      const total = this.soldierOffsets.length;
      const hipY = SOLDIER_HIP_Y * size;
      const legDx = SOLDIER_LEG_X * size;
      for (let i = 0; i < total; i++) {
        const o = this.soldierOffsets[i];
        const ox = o.ox * spread;
        const oz = o.oz * spread;
        writeStaticSlot(this.soldierBodies, i, ox, hipY, oz, size);
        writeStaticSlot(this.soldierLegs, i * 2, ox - legDx, hipY, oz, size);
        writeStaticSlot(this.soldierLegs, i * 2 + 1, ox + legDx, hipY, oz, size);
        writeStaticSlot(this.soldierShadows, i, ox, 0, oz, size);
      }
      this.commitInstances(this.soldierBodies, total);
      this.commitInstances(this.soldierLegs, total * 2);
      this.commitInstances(this.soldierShadows, total);
      this.squadLayoutSize = size;
      this.squadLayoutSpread = spread;
      this.squadLayoutOffsets = this.soldierOffsets;
      this.squadLayoutSlots = total;
    }
    this.soldierBodies.count = visible;
    this.soldierLegs.count = visible * 2;
    this.soldierShadows.count = visible;

    this.animateCommander(dt, visible, size, spread, stride, front);
    this.gateWave.update(this.animTime, this.formationRadius);
    // These effects are stage children. Follow the same world-space march as the original soldiers.
    const squadZ = this.playerRoot.position.z;
    if (this.trophyVisual) {
      const leader = this.soldierOffsets[0];
      this.trophyVisual.update(this.playerRoot.position.x + this.playerRoot.scale.x * (this.commander ? 0 : leader.ox * spread),
        squadZ + this.playerRoot.scale.z * (this.commander ? this.commanderZ : leader.oz * spread), this.playerRoot.scale.y * size * (this.commander ? COMMANDER_SCALE : 1),
        visible > 0);
    }
    this.squadRearZ = rear + 0.23 * size;
    this.trailVisual?.update(dt, this.playerRoot.position.x, squadZ + this.playerRoot.scale.z * (rear + .16 * size), this.playerRoot.scale.x * Math.min(4.2, 1.8 + this.formationRadius), visible > 0);
    this.gearGlints?.update(dt, this.playerRoot.position.x, squadZ + this.playerRoot.scale.z * front, squadZ + this.playerRoot.scale.z * rear,
      this.playerRoot.scale.x * Math.max(0.3, this.formationRadius * 0.85), this.playerRoot.scale.y * size * 1.08, visible > 0);

    // Titan armor burns gold
    const glowPulse = tb * (0.82 + 0.18 * Math.sin(this.animTime * 9));
    for (const mat of [this.armorMat, this.legArmorMat]) {
      mat.color.setRGB(1, 1, 1).lerp(ARMOR_TITAN_TINT, glowPulse).multiplyScalar(albedoScale(mat));
      mat.emissive.copy(ARMOR_BASE_GLOW).lerp(ARMOR_TITAN_GLOW, tb);
      mat.emissiveIntensity = 0.5 + 0.65 * tb;
    }

    this.veterans = Math.min(this.veterans, visible);
    this.regiment.update(this.squadCount, this.animTime, this.veterans);
    this.soldierRifles.count = visible;

    this.updateRifleGlow();
  }

  /** Rifles heat up gold with the Minigun and crackle violet-gold with the Railgun. */
  private updateRifleGlow(): void {
    const m = this.rifleMat;
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 7);
    if (this.riflePickup === 'sniper') {
      const gold = 0.12 + 0.38 * pulse;
      m.color.setRGB(2.0, 1.25, 2.3).lerp(RIFLE_GOLD_TINT, gold).multiplyScalar(albedoScale(m));
      m.emissive.setHex(0x8f4dff).lerp(RIFLE_GOLD_GLOW, gold);
      m.emissiveIntensity = 0.85 + 0.35 * pulse;
    } else if (this.riflePickup === 'minigun' || this.feverTime > 0 || this.titanTime > 0) {
      m.color.copy(RIFLE_GOLD_TINT).multiplyScalar(albedoScale(m));
      m.emissive.copy(RIFLE_GOLD_GLOW);
      m.emissiveIntensity = 0.6 + 0.3 * pulse;
    } else {
      m.color.setScalar(albedoScale(m));
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
  }

  private spawnBurst(x: number, y: number, z: number, color: number, amount: number, speed: number): void {
    this.fxSprites.burst(x, y, z, color, amount, speed);
    this.spawnDebris(x, y, z, color, amount, speed, 1, 0.6);
  }

  /** A hit by the round in flight (or by a beam or splash, which have none): sparks, and now and then a chip. */
  private spawnImpact(x: number, y: number, z: number, surface: ImpactSurface): void {
    const p = this.hitRound;
    const speed = p ? Math.hypot(p.vx, p.vz) || 1 : 1;
    const tint = !p ? undefined : p.ammo ? AMMO_COLORS[p.ammo] : HIT_TINT[p.kind];
    this.fxSprites.impact(x, y, z, surface, p ? p.vx / speed : 0, p ? p.vz / speed : -1, p ? HIT_POWER[p.kind] ?? 0.35 : 0.3, tint);
    if (Math.random() < 0.5) this.spawnDebris(x, y, z, CHIP_COLOR[surface], 1, 5, 0.5, 0.4);
  }

  /** Tumbling splinters. `size` is relative to a 0.26 m chunk, `life` is the longest any of them lasts. */
  private spawnDebris(x: number, y: number, z: number, color: number, amount: number, speed: number, size: number, life: number): void {
    // Lighter profiles throw less debris per blast (keep small hits visible)
    const scale = QUALITY.mobile && sceneryCut(this.resolution.step) >= 2 ? 0.35 : QUALITY.burstScale;
    const count = scale < 1 ? Math.min(amount, Math.max(2, Math.round(amount * scale))) : amount;
    let spawned = 0;
    for (let n = 0; n < MAX_PARTICLES && spawned < count; n++) {
      const i = (this.particleCursor + n) % MAX_PARTICLES;
      const pt = this.particles[i];
      if (!pt.active) {
        this.particleCursor = (i + 1) % MAX_PARTICLES;
        pt.active = true;
        pt.x = x + (Math.random() - 0.5) * 0.7 * size;
        pt.y = y + (Math.random() - 0.5) * 0.7 * size;
        pt.z = z + (Math.random() - 0.5) * 0.7 * size;
        const angle = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        pt.vx = Math.cos(angle) * spd;
        pt.vy = speed * (0.4 + Math.random() * 0.75);
        pt.vz = Math.sin(angle) * spd;
        const s = size * (0.6 + Math.random() * 0.6);
        pt.sx = s * (0.7 + Math.random() * 0.7);
        pt.sy = s * (0.2 + Math.random() * 0.35);
        pt.sz = s * (0.7 + Math.random() * 0.7);
        pt.color = color;
        pt.maxLife = life * (0.5 + Math.random() * 0.5);
        pt.life = pt.maxLife;
        pt.gravity = 19;
        spawned++;
      }
    }
  }

  private updateParticles(dt: number): void {
    let drawn = 0;
    const m = this.particleMesh.instanceMatrix.array as Float32Array;
    const col = this.particleMesh.instanceColor!.array as Float32Array;
    const tmp = this.tmpColor;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;

      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }

      pt.vy -= pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt + this.frameScroll;
      if (pt.y < 0.08) {
        // One low bounce, then it slides to rest on the deck
        pt.y = 0.08;
        pt.vy *= -0.35;
        pt.vx *= 0.55;
        pt.vz *= 0.55;
      }

      // Full size for most of its life, then gone quickly
      const s = Math.min(1, (pt.life / pt.maxLife) * 2.5);
      const sx = pt.sx * s, sy = pt.sy * s, sz = pt.sz * s;
      const ax = pt.life * 8;
      const ay = pt.life * 6;
      const ca = Math.cos(ax), sa = Math.sin(ax);
      const cb = Math.cos(ay), sb = Math.sin(ay);
      const o = drawn * 16;
      m[o] = cb * sx;     m[o + 1] = sa * sb * sx;  m[o + 2] = -ca * sb * sx; m[o + 3] = 0;
      m[o + 4] = 0;       m[o + 5] = ca * sy;       m[o + 6] = sa * sy;       m[o + 7] = 0;
      m[o + 8] = sb * sz; m[o + 9] = -sa * cb * sz; m[o + 10] = ca * cb * sz; m[o + 11] = 0;
      m[o + 12] = pt.x; m[o + 13] = pt.y;   m[o + 14] = pt.z;    m[o + 15] = 1;
      tmp.setHex(pt.color);
      const co = drawn * 3;
      col[co] = tmp.r; col[co + 1] = tmp.g; col[co + 2] = tmp.b;
      drawn++;
    }

    this.particleMesh.count = drawn;
    if (drawn > 0) {
      uploadFirst(this.particleMesh.instanceMatrix, drawn * 16);
      uploadFirst(this.particleMesh.instanceColor!, drawn * 3);
    }
    this.fxSprites.update(dt, this.camera, this.frameScroll, this.layout.bridgeWidth / 2);
  }

  private updateCamera(dt: number): void {
    // Smoothly re-frame when the bridge switches between 2 and 3 lanes
    const ease = Math.min(1, dt * 2.6);
    this.camY = THREE.MathUtils.lerp(this.camY, this.camTargetY, ease);
    this.camZ = THREE.MathUtils.lerp(this.camZ, this.camTargetZ, ease);
    this.camFov = THREE.MathUtils.lerp(this.camFov, this.camTargetFov, ease);
    // Slow-mo boss finisher: the camera punches in on the kill
    this.camPunch = THREE.MathUtils.lerp(this.camPunch, this.finisher && !this.finisher.reduced ? 1 : 0, Math.min(1, dt * (this.finisher ? 9 : 5)));
    const fov = this.camFov - this.camPunch * 6.5;
    if (Math.abs(this.camera.fov - fov) > 0.005) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    // Subtle lateral follow keeps every lane and both curbs completely visible in portrait mode
    const camX = (this.crossing?.formationX ?? this.playerX) * this.camFollow;
    let sx = 0;
    let sy = 0;
    if (this.shakeStrength > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeStrength;
      sy = (Math.random() - 0.5) * this.shakeStrength;
      this.shakeStrength = Math.max(0, this.shakeStrength - dt * 1.65);
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, camX, Math.min(1, dt * 6)) + sx;
    this.camera.position.y = this.camY + sy;
    this.retreatFraming = THREE.MathUtils.lerp(this.retreatFraming, this.crossing?.leg === 'retreat' ? 1 : 0, ease);
    this.camera.position.z = this.camZ + 5 * this.retreatFraming;
    const sweep = this.triumph?.framing ?? 0;
    // Keep the full crest in frame when the keep grows to fit the Titan standards.
    const keepScale = this.triumph?.heightScale ?? 1;
    const closeZ = (this.camZ * 0.47 + 10) * keepScale - 10;
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, 5.7 * keepScale, sweep);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, closeZ, sweep);
    this.env.sky.scale.setScalar(1 + sweep);
    this.camera.lookAt(camX * 0.35, THREE.MathUtils.lerp(CAM_LOOK_Y, 4.04 * keepScale, sweep), this.bridgeLookZ + 11 * this.retreatFraming + sweep * 5.5);
    if (this.breaks.roll) this.camera.rotateZ(this.breaks.roll);
  }

  // -------------------------------------------------------------------------
  // Results & HUD
  // -------------------------------------------------------------------------

  private handleVictory(): void {
    this.victoryTimer = -1;
    this.phase = 'victory';
    this.steeringPointer = null;
    if (this.isGateTrial) {
      sound.playVictory();
      this.emitHud();
      return;
    }
    let totalEarned = this.runCoins + crownGold(this.crowns) + this.stage.clearBonusCoins + Math.min(200, Math.round(this.squadCount * 1.2));
    if (this.contract) {
      this.save.trophies = [...new Set([...(this.save.trophies ?? []), this.contract.trophy])];
      totalEarned = 0;
    }
    if (this.isTutorial) {
      // Graduation: a one-time gold bonus. Replays still pay the small clear reward, never the bonus.
      this.graduationBonus = this.save.tutorialCompleted ? 0 : TUTORIAL_GRADUATION_BONUS;
      totalEarned += this.graduationBonus;
      this.save.tutorialCompleted = true;
    }
    this.runCoins = totalEarned;
    this.save.gold += totalEarned;
    if (!this.isEndless && !this.isTutorial) recordReach(this.save, this.stage.id, 1);
    // Boot Camp never touches campaign progress or the selected stage
    if (!this.isEndless && !this.isTutorial && !this.contract) {
      // 3-star mastery: clear it, hold the defense line all run, finish with a 25+ squad
      this.earnedStars =
        1 + (this.runBreaches === 0 ? 1 : 0) + (this.squadCount >= STAR_SQUAD_TARGET ? 1 : 0);
    }
    if (isHoliday(this.stage.id)) {
      // The event keeps its own stars and never moves the campaign along
      const alreadyOwned = ownsUniform(this.save, 'holiday');
      const best = this.save.holidayStars?.[this.stage.id] ?? 0;
      this.save.holidayStars = { ...this.save.holidayStars, [this.stage.id]: Math.max(best, this.earnedStars) };
      if (!alreadyOwned && ownsUniform(this.save, 'holiday')) this.uniformReward = 'holiday';
      recordHolidayResult(this.save, this.earnedStars, this.squadCount);
      this.save.selectedStage = nextHolidayStage(this.stage.id) ?? this.stage.id;
    } else if (!this.isEndless && !this.isTutorial && !this.contract) {
      if (!this.save.stageStars) this.save.stageStars = {};
      recordKeep(this.save, this.stage.id, this.squadCount, this.crowns);
      const alreadyOwned = ownsUniform(this.save, this.stage.biome);
      if (this.earnedStars === 2 && (this.save.stageStars[this.stage.id] ?? 0) <= 2) {
        this.save.twoStarGoal ??= {};
        this.save.twoStarGoal[this.stage.id] = this.runBreaches === 0 ? 'defense' : 'squad';
      }
      this.save.stageStars[this.stage.id] = Math.max(this.save.stageStars[this.stage.id] ?? 0, this.earnedStars);
      if (!alreadyOwned && ownsUniform(this.save, this.stage.biome)) this.uniformReward = this.stage.biome;
      const recruit = commanderAtStage(this.stage.id);
      if (recruit && grantCommander(this.save, recruit)) this.recruited = recruit.id;
      const afterBoss = nextAfterBoss(this.save, this.stage.id);
      if (afterBoss !== undefined) {
        this.save.selectedStage = afterBoss;
      } else {
        const next = this.stage.id + 1;
        this.save.unlockedStage = Math.max(this.save.unlockedStage, next);
        this.save.selectedStage = next;
      }
    }
    writeSave(this.save);
    sound.playVictory();
    this.spawnBurst(this.playerX, 2.0, 0, 0xffe44d, 30, 10);
    this.spawnBurst(this.playerX, 2.0, 0, 0x3ec8ff, 30, 10);
    // Rewards are already saved. The march can be skipped or interrupted without replaying a win.
    if (this.finishLineGroup && !this.crossing && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Fit the gate to the actual rendered ranks, including Titan size and standards.
      // Never rescale the player group or replace its meshes for the victory shot.
      const { array } = this.soldierBodies.instanceMatrix;
      let extent = 0;
      for (let i = 0; i < this.soldierBodies.count; i++) {
        extent = Math.max(extent, Math.abs(array[i * 16 + 12]) + .34 * array[i * 16]);
      }
      const { halfWidth, height } = this.regiment.standardBounds();
      this.triumph = new Triumph(
        this.finishLineGroup, this.layout.bridgeWidth / 2, Math.max(extent, halfWidth), height, this.crowns === 3,
      );
      this.container.parentElement?.classList.add('capturing-keep');
      for (const child of this.stageRoot.children) {
        if (child !== this.finishLineGroup && child !== this.trailVisual?.root &&
            child !== this.gearGlints?.root && child !== this.trophyVisual?.root) child.visible = false;
      }
      this.defenseLine.root.visible = false;
      this.mech.root.visible = this.ion.root.visible = this.dome.root.visible = this.firewall.root.visible = false;
      for (const zone of this.zones) zone.visual.mesh.visible = false;
      this.colossus?.hide();
      for (const pylon of this.pylons) pylon.visual.root.visible = false;
      this.tracers.clear();
      this.hideSupportEffects();
      this.lightning.clear();
    }
    this.emitHud();
  }

  private updateTriumph(scene: Triumph, dt: number): void {
    const before = scene.time;
    this.frameScroll = scene.advance(dt);
    this.scrollSpans(this.frameScroll);
    this.battlefield.update(dt, this.frameScroll, this.env.biome, this.env.propChunks);
    this.playerX *= Math.exp(-dt * 4);
    this.playerRoot.position.z = scene.squadZ;
    // Keep the survivor count just behind the last rank until it passes the threshold.
    this.updatePlayerSquadVisuals(dt);
    const counter = this.squadCounter.sprite;
    const follow = THREE.MathUtils.smoothstep(scene.time, 0, 1.35);
    counter.position.y = THREE.MathUtils.lerp(counter.position.y, 0.38, follow);
    counter.position.z = THREE.MathUtils.lerp(1.8, this.squadRearZ + 1.6, follow);
    counter.visible = scene.squadZ + this.squadRearZ + 0.6 > this.finishLineGroup!.position.z;
    if (before < .94 && scene.time >= .94) {
      sound.playAction('rubbleFall');
      this.shakeStrength = .26;
      this.spawnBurst(0, 2, this.finishLineGroup!.position.z, 0xffb54c, 44, 9);
    }
    if (before < 1.88 && scene.time >= 1.88) {
      this.battlefield.celebrate();
    }
    if (scene.done) this.endTriumph();
  }

  private endTriumph(): void {
    this.triumph = null;
    this.container.parentElement?.classList.remove('capturing-keep');
  }

  private recordEndlessDistance(): void {
    const metres = Math.round(this.distance);
    this.save.bestEndlessDistance = Math.max(this.save.bestEndlessDistance, metres);
    if (this.endlessRun.day) {
      this.save.dailyEndlessBest = betterDailyBest(this.save.dailyEndlessBest, { day: this.endlessRun.day, metres });
      this.ghosts.finish(this.distance, this.phase === 'defeat');
    }
  }

  /** Distance starts at zero even when veterans enter at a later wave. */
  private endlessDistancePay(): number {
    return Math.floor(this.distance / 8);
  }

  private fieldPay(): number {
    const progress = THREE.MathUtils.clamp(this.distance / this.campaignGoal, 0, 1);
    return Math.round(this.stage.clearBonusCoins * 0.35 * progress);
  }

  /** How close this run came, against the best try so far. Only things with a finish have one. */
  private measureReach(): Reach | null {
    if (this.isEndless || this.isTutorial || this.isGateTrial) return null;
    const boss = this.colossus?.barTarget() ?? this.knights.find(k => k.isBoss && !k.dead && k.z > -54);
    const left = boss ? Math.max(0, boss.hp / boss.maxHp) : null;
    const last = boss && !boss.isMidBoss ? left : null;
    let now: number;
    // A contract opens at its boss and a crossing has none
    if (this.contract) now = 1 - (last ?? 1);
    else if (this.crossing) now = this.crossing.progress(this.distance);
    else now = stageReach(this.distance / this.campaignGoal, last);
    return {
      now, best: furthestBefore(this.save, this.stage.id),
      boss: boss ? { name: boss.bossTitle, left: left! } : null,
      bossAt: this.contract || this.crossing ? null : ROAD_SHARE,
    };
  }

  private handleDefeat(): void {
    this.reach = this.measureReach();
    if (this.reach) recordReach(this.save, this.stage.id, this.reach.now);
    this.phase = 'defeat';
    this.steeringPointer = null;
    if (this.isGateTrial) {
      sound.playDefeat();
      this.emitHud();
      return;
    }
    if (this.isEndless) {
      this.runCoins += this.endlessDistancePay();
    } else {
      // Field pay for ground gained, so a failed push still funds the next upgrade
      this.runCoins += this.fieldPay();
    }
    if (this.contract) this.runCoins = 0;
    this.save.gold += this.runCoins;
    if (isHoliday(this.stage.id)) recordHolidayResult(this.save, 0, 0);
    if (this.isEndless) {
      this.recordEndlessDistance();
    }
    writeSave(this.save);
    sound.playDefeat();
    this.emitHud();
  }

  private getActiveBuffs(): ActiveWeaponBuff[] {
    const buffs: ActiveWeaponBuff[] = [];
    if (this.ammo) buffs.push({kind: this.ammo, label: WEAPON_LABELS[this.ammo], remaining: this.ammoTime, maxDuration: AMMO_SECONDS});
    const timed = (kind: SuperWeaponKind, remaining: number, maxDuration: number) => {
      if (remaining > 0) buffs.push({ kind, label: WEAPON_LABELS[kind], remaining, maxDuration });
    };
    timed('helicopter', this.chopperTime, this.chopperMaxTime);
    timed('tank', this.tankTime, this.tankMaxTime);
    timed('laser', this.laserTime, this.laserMaxTime);
    const airstrikeRemaining =
      (this.airstrikeActive ? Math.max(0, AIRSTRIKE_DURATION - this.airstrikeElapsed) : 0) +
      this.airstrikeQueued * AIRSTRIKE_DURATION;
    timed('airstrike', airstrikeRemaining, AIRSTRIKE_DURATION);
    timed('drone', this.droneTime, this.droneMaxTime);
    if (this.teslaOvercharge > 0) {
      buffs.push({ kind: 'overcharge', label: 'TESLA OVERCHARGE', remaining: this.teslaOvercharge, maxDuration: this.teslaMaxTime });
    } else {
      timed('tesla', this.teslaTime, this.teslaMaxTime);
    }
    const meteorTime = this.meteorQueue > 0
      ? this.meteorTimer + (this.meteorQueue - 1) * METEOR_INTERVAL + METEOR_FLIGHT
      : this.meteors.reduce((time, m) => m.active ? Math.max(time, (1 - m.t) * METEOR_FLIGHT) : time, 0);
    if (meteorTime > 0) {
      buffs.push({
        kind: 'meteor',
        label: 'METEOR STRIKE',
        remaining: meteorTime,
        maxDuration: METEOR_FIRST_DELAY + (METEOR_COUNT - 1) * METEOR_INTERVAL + METEOR_FLIGHT,
      });
    }
    if (this.mechState === 'active') {
      buffs.push({ kind: 'mech', label: 'TITAN MECH', remaining: this.mechTime, maxDuration: this.mechDuration() });
    }
    if (this.titanTime > 0) {
      buffs.push({ kind: 'titan', label: 'TITAN SQUAD 2×', remaining: this.titanTime, maxDuration: TITAN_DURATION });
    }
    if (this.domeTime > 0) {
      buffs.push({
        kind: 'aegis',
        label: 'AEGIS DOME',
        remaining: this.domeTime,
        maxDuration: getPaladinDomeDuration(this.commanderLevel()),
      });
    }
    if (this.chronoTime > 0) {
      buffs.push({
        kind: 'chrono',
        label: 'BULLET TIME',
        remaining: this.chronoTime,
        maxDuration: getChronoDuration(this.commanderLevel()),
      });
    }
    if (this.riflePickup) timed(this.riflePickup, this.rifleTime, this.rifleMaxTime);
    return buffs;
  }

  private emitHud(): void {
    if (this.intro) return;
    this.syncCombatAudio();
    const boss = this.colossus?.barTarget() ?? this.knights.find((k) => k.isBoss && !k.dead && k.z > -54);
    const day = this.isEndless ? this.endlessRun.day : null;
    const fallen = this.turncoats.hud(this.hordes);
    const dailyBest = this.save.dailyEndlessBest;
    const bestDistance = day ? (dailyBest?.day === day ? dailyBest.metres : 0) : this.save.bestEndlessDistance;

    let progress: number;
    if (this.isEndless) {
      const chunk = this.currentEndlessChunk();
      progress = chunk ? THREE.MathUtils.clamp((this.distance - chunk.startZ) / chunk.length, 0, 1) : 0;
    } else {
      progress = this.crossing?.progress(this.distance) ?? THREE.MathUtils.clamp(this.distance / this.campaignGoal, 0, 1);
    }

    this.onHud({
      phase: this.phase,
      stageId: this.stage.id,
      stageName: this.stage.name,
      biome: this.squadBiome,
      laneCount: this.env.laneCount,
      isEndless: this.isEndless,
      isTutorial: this.isTutorial,
      trial: this.gateDefense ? {
        remaining: this.gateDefense.remaining, recruits: this.gateDefense.recruits, missed: this.gateDefense.missed,
        sealed: this.gateDefense.sealed, progress: this.gateDefense.progress, shattered: this.gateDefense.shattered,
      } : null,
      coach: this.phase === 'playing' && !this.isGateTrial ? this.coachCard : null,
      graduationBonus: this.graduationBonus,
      crowns: this.crowns,
      endlessWave: this.endlessCurrentWave,
      endlessDaily: !!day,
      race: this.ghosts.view,
      distanceMeters: Math.round(this.distance),
      bestEndlessDistance: bestDistance,
      squadCount: Math.max(0, Math.floor(this.squadCount)),
      fireRateGainPct: Math.round((this.fireRateBonus - 1) * 100),
      damageGainPct: Math.round((this.damageBonus - 1) * 100),
      progress,
      gold: this.save.gold,
      runCoins: this.runCoins,
      kills: this.kills,
      buffs: this.getActiveBuffs(),
      commanderId: this.commanderId,
      ionActive: this.ionState !== 'idle',
      napalmActive: this.napalmActive,
      bannerText: this.bannerText,
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
      bossHpValue: boss ? Math.max(0, Math.ceil(boss.hp)) : null,
      bossShattered: boss?.shattered ?? false,
      bossName: boss ? boss.bossTitle.toUpperCase() : null,
      bossState: boss ? (boss.z < BOSS_ANCHOR_Z ? 'shielded' : boss.bossState) : null,
      defeat: this.phase === 'defeat' ? this.losses.report() : null,
      bossIsMidBoss: boss ? boss.isMidBoss : false,
      overdrive: this.overdrive / 100,
      ultimateReady: this.overdrive >= 100 && !this.ultimateBusy() && this.victoryTimer < 0,
      ultimateKind: this.ultNext,
      ultimateActive: this.ultimateBusy(),
      combo: Math.floor(this.combo),
      comboMult: COMBO_MULT[this.comboTier],
      comboRatio:
        this.feverTime > 0
          ? this.feverTime / FEVER_DURATION
          : THREE.MathUtils.clamp(this.comboTimer / COMBO_WINDOW, 0, 1),
      fever: this.feverTime > 0,
      perkDraft: this.phase === 'playing' ? this.perkDraft : null,
      perkRerollCost: this.perkDraft && !this.perkRerolled ? this.perkRerollCost() : null,
      activePerks: this.activePerks,
      earnedStars: this.earnedStars,
      uniformReward: this.uniformReward,
      recruited: this.recruited,
      runBreaches: this.runBreaches,
      aegisCharges: this.aegisCharges,
      greed: { multiplier: this.greed.multiplier, jackpot: this.greed.prize(this.greedStake(), boss?.isMidBoss), won: this.greed.won },
      reach: this.phase === 'defeat' ? this.reach : null,
      fallen: fallen && { ...fallen, ...this.projectToScreen(this.playerX, 1, 0) },
    });
  }

  // =========================================================================
  // GRAND EXPANSION — run state
  // =========================================================================

  /** Fresh run: every perk, shield, zone, pylon and commander timer back to zero. */
  private resetExpansionState(): void {
    this.ascension?.reset();
    this.powers.reset();
    this.perkCounts = {};
    this.activePerks = [];
    this.perkDraft = null;
    this.perkDraftTimer = -1;
    this.endlessBossKills = 0;
    this.reinforceProgress = 0;
    this.bounces = this.centeredGates = 0;
    this.reach = null;
    this.aegisCharges = 0;
    this.aegisFlash = 0;
    this.shatterDepth = 0;
    this.refreshPerkStats();

    this.paladinRegen = 0;
    this.volleyCount = 0;
    this.domeTime = 0;
    this.domeFlash = 0;
    this.dome.root.visible = false;
    this.napalmActive = false;
    this.napalmHit.clear();
    this.firewall.root.visible = false;
    this.chronoTime = 0;
    this.chronoPulse = 0;
    this.simDt = 0;

    for (const zn of this.zones) {
      zn.active = false;
      zn.visual.mesh.visible = false;
    }
    this.zoneNextAt = this.stage.id === 22 ? 0 : 55 + this.terrainRandom() * 20;
    this.fissureTimer = 7;
    this.onIce = false;
    this.slideV = 0;
    this.bloomExposure = 0;
    this.retractPylons();
    this.closeCallCooldown = 0;
    this.runBreaches = 0;
    this.uniformReward = null;
    this.recruited = null;
    this.earnedStars = 0;
  }

  /**
   * Picks the score for the moment: march while pushing down the bridge, boss theme once a boss is
   * on screen, the fever track during FEVER MODE and silence everywhere else. Doubles as the
   * `visibilitychange` handler so a hidden tab goes quiet at once.
   */
  private syncCombatAudio = (): void => {
    const playing = this.phase === 'playing' && !document.hidden;
    const fighting = playing && !this.perkDraft;
    sound.setRunSpeed(this.intro ? 1 : this.runSpeed);
    sound.setCombatLoops(fighting && this.chopperTime > 0, fighting && this.riflePickup === 'minigun');
    sound.setMusicWorld(this.env.biome);
    sound.setAmbience(playing && this.squadBiome === 'titan' ? 'storm' : null);
    let mode: MusicMode = 'off';
    if (playing) {
      mode = 'march';
      if (this.feverTime > 0) {
        mode = 'fever';
      } else {
        for (const k of this.knights) {
          if (k.isBoss && !k.dead && k.z > -54) {
            mode = 'boss';
            break;
          }
        }
      }
    }
    if (this.intro && !document.hidden && this.phase !== 'paused') mode = 'boss';
    if (mode === this.musicMode) return;
    this.musicMode = mode;
    sound.setMusicMode(mode);
  };

  // =========================================================================
  // GRAND EXPANSION — commanders
  // =========================================================================

  /** Commander whose passive and ultimate are live (null when none is unlocked/equipped or in Boot Camp). */
  private activeCommanderId(): CommanderId | null {
    if (this.isTutorial || this.crossing) return null;
    const id = this.save.selectedCommander;
    if (!id || !this.save.unlockedCommanders.includes(id)) return null;
    return id;
  }

  private commanderLevel(): number {
    return this.commanderId ? getCommanderLevel(this.save, this.commanderId) : 1;
  }

  /** (Re)builds or clears the hero model when the commander changed. Returns true on a swap. */
  private applyCommander(): boolean {
    const id = this.activeCommanderId();
    if ((this.commander?.id ?? null) === id && this.commanderId === id) return false;
    if (this.commander) {
      this.playerRoot.remove(this.commander.root);
      disposeObject3D(this.commander.root);
      this.commander = null;
      this.ascension = null;
    }
    this.commanderId = id;
    if (id) {
      this.commander = buildCommanderModel(id);
      this.ascension = new Ascension(this.commander.torso, id);
      this.playerRoot.add(this.commander.root);
    }
    return true;
  }

  /** The ultimate a run starts on for the current commander. */
  private baseUltimate(): UltimateKind {
    switch (this.commanderId) {
      case 'paladin':
        return 'aegis';
      case 'pyromancer':
        return 'napalm';
      case 'chrono':
        return 'chrono';
      case 'blight':
        return 'bloom';
      case 'warden':
        return 'muster';
      case 'breaker':
        return 'fist';
      case 'vanguard':
      case null:
        return 'mech';
    }
  }

  /** Strides at the front-centre of the squad, 1.42x a trooper, in step with the ranks behind. */
  private animateCommander(dt: number, visible: number, size: number, spread: number, stride: number, front: number): void {
    // The formation is an ellipse of staggered slots (wider than deep): how far it reaches
    const area = Math.max(1, visible) * 0.46 * 0.35 * FORMATION_SPREAD * FORMATION_SPREAD * spread * spread;
    this.formationRadius = Math.sqrt((area * 1.12) / Math.PI);
    const c = this.commander;
    if (!c) return;

    const frontZ = this.isGateTrial ? front : -Math.sqrt(area / (Math.PI * 1.12));
    const targetZ = frontZ - 0.5 * size;
    this.commanderZ = dt > 0 ? THREE.MathUtils.lerp(this.commanderZ, targetZ, Math.min(1, dt * 5)) : targetZ;
    c.root.visible = this.squadCount > 0;
    c.root.position.set(0, 0, this.commanderZ);
    const power = this.ascension?.update(dt, this.ultimateBusy(), this.animTime) ?? 0;
    c.root.scale.setScalar(COMMANDER_SCALE * size * (1 + power * 0.22));

    const w = this.animTime * 10.5;
    const swing = Math.sin(w) * 0.72 * stride;
    c.leftLeg.rotation.x = swing;
    c.rightLeg.rotation.x = -swing;
    c.torso.position.y =
      Math.abs(Math.cos(w)) * 0.035 * stride + Math.sin(this.animTime * 2.2) * 0.008 * (1 - stride);
    c.torso.rotation.set(-0.12 * stride, swing * 0.07, 0);
    // Heartbeat glow on the visor / weapon, flaring while the ultimate is live
    c.glowMat.color.setScalar(0.84 + power * 0.42 + 0.16 * Math.sin(this.animTime * 6));
  }

  private enemyEngaged(): boolean {
    for (const k of this.knights) if (!k.dead && k.z > ACTIVATION_Z) return true;
    for (const h of this.hordes) if (!h.dead && h.z > ACTIVATION_Z) return true;
    return false;
  }

  private updateCommanderPassives(dt: number): void {
    if (this.victoryTimer >= 0 || this.squadCount <= 0) return;
    const c = this.commander;
    if (this.commanderId === 'paladin') {
      // Rallying aura: +1 trooper every N seconds while enemies are on the field (scales with level)
      const regenSec = getPaladinRegenSeconds(this.commanderLevel());
      if (this.enemyEngaged()) this.paladinRegen += dt;
      if (this.paladinRegen >= regenSec) {
        this.paladinRegen -= regenSec;
        this.squadCount += 1;
        this.popText('+1', '#ffe07a', this.playerX, 2.6, this.commanderZ, 'regen');
        this.spawnBurst(this.playerX, 1.4, this.commanderZ + 0.6, 0xffe07a, 4, 3.5);
      }
    } else if (this.commanderId === 'pyromancer' && c && Math.random() < dt * 3.5) {
      // Embers drift off the staff head
      const s = c.root.scale.x;
      this.spawnBurst(this.playerX + c.spark.x * s, c.spark.y * s, this.commanderZ + c.spark.z * s, 0xff8a2a, 1, 1.8);
    }
  }

  // --- PALADIN: GOLDEN AEGIS DOME ---

  private startAegisDome(): void {
    const px = this.playerX;
    this.domeTime = getPaladinDomeDuration(this.commanderLevel());
    this.domeFlash = 1;
    this.squadCount += DOME_TROOPS;
    sound.playAegisDome();
    this.onFx('flash-gold');
    this.shakeStrength = Math.max(this.shakeStrength, 0.6);
    this.shocks.ring(px, 0, 16, 0xffd447, 0.8);
    this.shocks.ring(px, 0, 8.5, 0xfff0a8, 0.45);
    this.shocks.dome(px, 0, 6.5, 0xffc93a, 0.5);
    this.spawnBurst(px, 1.4, 0, 0xffd447, 26, 12);
    this.spawnBurst(px, 2.0, 0, 0xffffff, 12, 9);

    // Golden shockwave: every lane within 15m is blasted and thrown back up the bridge
    const dmg = Math.max(380, this.squadDps() * 3.6);
    const farZ = -15;
    for (const k of this.knights) {
      if (k.dead || k.z < farZ || k.z > 4) continue;
      this.damageKnight(k, dmg, k.x, k.z, 'explosive');
      if (!k.dead && !k.isBoss && k.chargeState !== 'rush') k.z -= 6;
    }
    for (const h of this.hordes) {
      if (h.dead || h.z < farZ || h.z > 4) continue;
      this.damageHorde(h, dmg * 1.3, h.x, h.z);
      if (!h.dead) h.z -= 6;
    }
    for (const kg of this.kegs) {
      if (!kg.exploded && kg.z >= farZ && kg.z <= 2) this.lightKeg(kg, 0.12);
    }
    for (const t of this.turrets) {
      if (!t.captured && !t.gone && t.z >= farZ && t.z <= 4) this.captureTurret(t);
    }
    for (const py of this.pylons) {
      if (py.active) this.damagePylon(py, dmg, py.x);
    }
    this.popText(`AEGIS DOME! +${DOME_TROOPS}`, '#ffd447', px, 3.6, 0);
    this.showBanner('AEGIS DOME — SQUAD AND DEFENSE LINE PROTECTED!');
  }

  /** The dome itself, or (dome down) a thin gold ring showing banked Aegis perk charges. */
  private updateDome(dt: number): void {
    this.domeFlash = Math.max(0, this.domeFlash - dt * 3);
    this.aegisFlash = Math.max(0, this.aegisFlash - dt * 2.5);
    const v = this.dome;
    const active = this.domeTime > 0;
    if (active) {
      this.domeTime = Math.max(0, this.domeTime - dt);
      if (this.domeTime <= 0) {
        this.shocks.ring(this.playerX, 0, 5, 0xffd447, 0.45);
        this.popText('DOME DOWN', '#ffe07a', this.playerX, 3.0, 0, 'aegis');
      }
    }
    if (!active && this.aegisCharges <= 0 && this.aegisFlash <= 0) {
      v.root.visible = false;
      return;
    }

    v.root.visible = true;
    v.root.position.set(this.playerX, 0, -0.2);
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 5);
    v.shell.visible = active;
    v.lattice.visible = active;
    if (active) {
      const domeMax = getPaladinDomeDuration(this.commanderLevel());
      const grow = Math.min(1, (domeMax - this.domeTime) * 4);
      // Fades out over the last 0.6s, flickering as a warning for the final 1.5s
      const fade = Math.min(1, this.domeTime / 0.6) * (this.domeTime < 1.5 ? 0.7 + 0.3 * Math.sin(this.animTime * 26) : 1);
      const r = Math.max(DOME_RADIUS, this.formationRadius + 0.8) * (0.3 + 0.7 * grow * (2 - grow));
      v.shell.scale.set(r, r * 0.82, r);
      v.lattice.scale.set(r, r * 0.82, r);
      v.lattice.rotation.y += dt * 0.6;
      v.ring.scale.set(r, 1, r);
      v.shellMat.opacity = (0.15 + 0.06 * pulse + 0.4 * this.domeFlash) * fade;
      v.latticeMat.opacity = (0.34 + 0.18 * pulse + 0.5 * this.domeFlash) * fade;
      v.ringMat.opacity = 0.9 * fade;
    } else {
      const r = this.formationRadius + 0.55 + this.aegisFlash * 1.4;
      v.ring.scale.set(r, 1, r);
      v.ringMat.opacity = this.aegisCharges > 0 ? 0.36 + 0.24 * pulse + this.aegisFlash * 0.4 : this.aegisFlash * 0.8;
    }
  }

  // --- PYROMANCER: NAPALM FIREWALL ---

  private startNapalm(): void {
    this.napalmActive = true;
    this.napalmTimer = 0;
    this.napalmZ = NAPALM_NEAR_Z;
    this.napalmHit.clear();
    this.napalmDamage = Math.max(350, this.squadDps() * 4) * getPyroDamageMult(this.commanderLevel());
    this.firewall.root.visible = true;
    this.firewall.root.position.set(0, 0, NAPALM_NEAR_Z);
    sound.playNapalm(NAPALM_SWEEP_TIME);
    this.onFx('flash-gold');
    this.shakeStrength = Math.max(this.shakeStrength, 0.6);
    this.shocks.ring(this.playerX, -1, 7, 0xff7a1a, 0.5);
    this.popText('NAPALM!', '#ff8a3a', this.playerX, 3.4, -1.5);
    this.showBanner('NAPALM FIREWALL — EVERY LANE BURNS!');
  }

  private updateNapalm(dt: number): void {
    if (!this.napalmActive) return;
    const v = this.firewall;
    this.napalmTimer += dt;
    const p = Math.min(1, this.napalmTimer / NAPALM_SWEEP_TIME);
    const prevZ = this.napalmZ;
    // Lunges forward, then rolls away at a steady pace
    this.napalmZ = THREE.MathUtils.lerp(NAPALM_NEAR_Z, NAPALM_FAR_Z, Math.pow(p, 1.15));

    const width = this.layout.bridgeWidth;
    const flick = 1 + Math.sin(this.animTime * 37) * 0.12;
    // Roars up in the first eighth of the sweep and gutters out over the last tenth
    const rise = Math.min(1, p * 8) * (p > 0.9 ? (1 - p) * 10 : 1);
    v.root.position.set(0, 0, this.napalmZ);
    v.front.scale.set(width, Math.max(0.01, 4.8 * flick * rise), 1);
    v.back.scale.set(width * 1.04, Math.max(0.01, 5.8 * (2 - flick) * rise), 1);
    v.scorch.scale.x = width;
    v.frontTex.offset.x = (v.frontTex.offset.x + dt * 1.3) % 1;
    v.backTex.offset.x = (v.backTex.offset.x - dt * 0.9 + 1) % 1;
    v.frontMat.opacity = 0.95 * rise;
    v.backMat.opacity = 0.7 * rise;
    v.scorchMat.opacity = (0.6 + Math.sin(this.animTime * 40) * 0.2) * rise;
    this.shakeStrength = Math.max(this.shakeStrength, 0.26);

    // Embers thrown up along the wall, smoke and guttering flames in its wake
    const half = width / 2 - 0.5;
    this.spawnBurst((Math.random() * 2 - 1) * half, 0.5, this.napalmZ, 0xff6a1a, 4, 9);
    this.spawnBurst((Math.random() * 2 - 1) * half, 0.3, this.napalmZ + 1.6, 0xffc23a, 3, 6);
    this.spawnBurst((Math.random() * 2 - 1) * half, 0.3, this.napalmZ + 3.2, 0x2a1a14, 2, 4);

    this.napalmSweep(Math.min(prevZ, this.napalmZ) - 1.6, Math.max(prevZ, this.napalmZ) + 1.6);

    if (p >= 1) {
      this.napalmActive = false;
      v.root.visible = false;
      this.napalmHit.clear();
    }
  }

  /** The Titanbreaker's fist: full damage under the hand, half further out. */
  private titanSlam(x: number, z: number, damage: number): void {
    this.damageDeck(x, z, true);
    this.applyAoeExplosion(x, z, damage * 0.5, FIST_FAR, false);
    this.applyAoeExplosion(x, z, damage * 0.5, FIST_NEAR);
    for (const o of this.obstacles) {
      if (!o.hit && Math.abs(o.z - z) < FIST_FAR && o.z <= 2) this.shatterObstacle(o);
    }
  }

  /** Everything the firewall rolls over is hit once and left burning. Midnight Muster charges through without the fire. */
  private napalmSweep(zMin: number, zMax: number, dmg = this.napalmDamage, hit: Set<object> = this.napalmHit, burn = true): void {
    for (const k of this.knights) {
      if (k.dead || hit.has(k) || k.z < zMin - k.scale || k.z > zMax + k.scale) continue;
      hit.add(k);
      this.spawnBurst(k.x, 2.0 * k.scale, k.z, burn ? 0xff7a1a : 0x9dffd2, 10, 9);
      this.damageKnight(k, dmg, k.x, k.z, 'explosive');
      if (burn && !k.dead) {
        // Scorched: knights and bosses keep burning after the wall has passed
        k.burnPool += dmg * 0.5;
        k.burnTimer = BURN_SECONDS;
        k.dotColor = 0xff7a1a;
      }
    }
    for (const h of this.hordes) {
      if (h.dead || hit.has(h) || h.z < zMin - 1.5 || h.z > zMax + 1.5) continue;
      hit.add(h);
      this.damageHorde(h, dmg * 1.8, h.x, h.z);
      if (burn && !h.dead) {
        h.burnPool += dmg * 0.6;
        h.burnTimer = BURN_SECONDS;
        h.dotColor = 0xff7a1a;
      }
    }
    for (const b of this.barrels) {
      if (b.broken || hit.has(b) || b.z < zMin || b.z > zMax) continue;
      hit.add(b);
      this.damageBarrel(b, dmg * 0.6, b.x);
    }
    for (const kg of this.kegs) {
      if (kg.exploded || kg.fuse >= 0 || kg.z < zMin || kg.z > zMax) continue;
      this.lightKeg(kg, 0.02);
    }
    for (const t of this.turrets) {
      if (t.captured || t.gone || t.z < zMin || t.z > zMax) continue;
      this.captureTurret(t);
    }
    for (const o of this.obstacles) {
      if (!o.hit && o.z >= zMin && o.z <= zMax) this.shatterObstacle(o);
    }
    for (const py of this.pylons) {
      if (!py.active || hit.has(py) || py.z < zMin || py.z > zMax) continue;
      hit.add(py);
      this.damagePylon(py, dmg, py.x);
    }
  }

  // --- CHRONO: BULLET TIME ---

  private startSporeBloom(): void {
    const damage = this.squadDps() * (2 + this.commanderLevel());
    for (const targets of [this.knights, this.hordes]) {
      for (const enemy of targets) {
        if (enemy.dead || enemy.z < -58 || enemy.z > 6) continue;
        enemy.burnPool += damage;
        enemy.burnTimer = BURN_SECONDS;
        enemy.dotColor = 0xa3ee65;
        this.spawnBurst(enemy.x, 1.2, enemy.z, enemy.dotColor, 10, 5);
      }
    }
    this.shocks.ring(this.playerX, 0, 7, 0xa3ee65, 0.6);
    this.showBanner('SPORE BLOOM!');
  }

  private startBulletTime(): void {
    this.usedBulletTime = true;
    const px = this.playerX;
    this.chronoTime = getChronoDuration(this.commanderLevel());
    this.chronoPulse = 0.5;
    sound.playTimeWarp(true);
    this.onFx('flash-cyan');
    this.shakeStrength = Math.max(this.shakeStrength, 0.35);
    this.shocks.ring(px, 0, 17, 0xb47aff, 0.9);
    this.shocks.ring(px, 0, 9, 0x7dffea, 0.55);
    this.spawnBurst(px, 1.6, 0, 0xb47aff, 22, 10);
    this.spawnBurst(px, 1.6, 0, 0x7dffea, 14, 8);
    this.popText('BULLET TIME!', '#b47aff', px, 3.4, 0);
    this.showBanner('BULLET TIME — ENEMIES CRAWL, SQUAD FIRES 1.65× FASTER!');
  }

  private updateBulletTime(dt: number): void {
    if (this.chronoTime <= 0) return;
    this.chronoTime = Math.max(0, this.chronoTime - dt);
    // Violet / cyan time ripples keep rolling out from the squad
    this.chronoPulse -= dt;
    if (this.chronoPulse <= 0) {
      this.chronoPulse = 0.75;
      this.shocks.ring(this.playerX, 0, 6, Math.floor(this.chronoTime * 1.34) % 2 === 0 ? 0xb47aff : 0x7dffea, 0.7);
    }
    if (this.chronoTime <= 0) {
      sound.playTimeWarp(false);
      this.onFx('flash-cyan');
      this.shocks.ring(this.playerX, 0, 10, 0x7dffea, 0.5);
      this.popText('TIME RESUMES', '#7dffea', this.playerX, 3.0, 0, 'chrono');
    }
  }

  // =========================================================================
  // GRAND EXPANSION — mid-run roguelike perk draft
  // =========================================================================

  /** Recomputes the numbers every perk drives from how many copies have been drafted. */
  private refreshPerkStats(): void {
    const n = (id: PerkId): number => this.perkCounts[id] ?? 0;
    this.ricochetChance = PERK_EFFECTS.ricochetChance(n('ricochet'));
    this.chillSlow = PERK_EFFECTS.chillSlow(n('cryo'));
    this.chillSeconds = PERK_EFFECTS.chillSeconds(n('cryo'));
    this.reinforceEvery = PERK_EFFECTS.reinforceEvery(n('reinforce'));
    this.explosiveEvery = PERK_EFFECTS.explosiveEvery(n('explosive'));
    this.siphonRate = PERK_EFFECTS.siphonRate(n('siphon'));
    this.pairs = new Set(activePairs(this.perkCounts).map(pair => pair.id));
  }

  /** Freezes the fight and deals three perk cards. Returns false when no draft can open right now. */
  private openPerkDraft(): boolean {
    if (this.isGateTrial || this.isTutorial || this.perkDraft || this.phase !== 'playing') return false;
    if (this.squadCount <= 0 || this.victoryTimer >= 0) return false;
    this.perkRerolled = false;
    this.perkDraft = rollPerkChoices(this.perkCounts, [], hasAmmo(this.save, 'cryoAmmo'));
    this.steeringPointer = null;
    this.bannerText = null;
    this.bannerTimer = 0;
    sound.playGateCue('big');
    this.onFx('flash-gold');
    this.emitHud();
    return true;
  }

  private perkRerollCost(): number {
    const stage = this.isEndless ? this.endlessCurrentWave : Math.round(this.stageRank());
    return 50 + 25 * (stage - 1);
  }

  rerollPerks(): void {
    if (this.phase !== 'playing' || !this.perkDraft || this.perkRerolled) return;
    const cost = this.perkRerollCost();
    if (this.runCoins + this.save.gold < cost) return;

    const choices = rollPerkChoices(this.perkCounts, this.perkDraft, hasAmmo(this.save, 'cryoAmmo'));
    const fromRun = Math.min(this.runCoins, cost);
    this.runCoins -= fromRun;
    if (fromRun < cost) {
      this.save.gold -= cost - fromRun;
      writeSave(this.save);
    }
    this.perkDraft = choices;
    this.perkRerolled = true;
    sound.playGateCue('big');
    this.emitHud();
  }

  /** The player tapped one of the three draft cards: bank the perk and resume the fight. */
  pickPerk(id: PerkId): void {
    if (!this.perkDraft) return;
    const card = this.perkDraft.find((c) => c.id === id);
    if (!card) return;
    this.perkDraft = null;

    const stacks = (this.perkCounts[id] ?? 0) + 1;
    this.perkCounts[id] = stacks;
    this.activePerks = [...this.activePerks, id];
    if (id === 'aegis') {
      this.aegisCharges += 1;
      this.aegisFlash = 1;
    }
    this.refreshPerkStats();

    const px = this.playerX;
    sound.unlock();
    sound.playPowerup();
    const cryo = id === 'cryo';
    const color = cryo ? 0x66caff : 0xffd447;
    this.onFx(cryo ? 'flash-cyan' : 'flash-gold');
    this.shocks.ring(px, 0, 6.5, color, 0.55);
    this.spawnBurst(px, 1.6, 0, color, 20, 8);
    this.spawnBurst(px, 1.6, 0, 0x3ec8ff, 12, 7);
    this.shakeStrength = Math.max(this.shakeStrength, 0.25);
    if (card.pairs.length) this.showBanner('PAIR! ' + card.pairs.map(pair => pair.name.toUpperCase()).join(' + '));
    // No dt spike on the frame the fight resumes
    this.lastFrameTime = performance.now();
    this.emitHud();
  }

  /** Reinforce perk: every N kills calls a fresh trooper into the squad. */
  private addReinforceKills(kills: number): void {
    if (this.reinforceEvery <= 0 || this.victoryTimer >= 0 || this.squadCount <= 0) return;
    this.reinforceProgress += kills * (this.pairs.has('supplyline') && this.pickupRunning ? PAIR_EFFECTS.supplylineKills : 1);
    if (this.reinforceProgress < this.reinforceEvery) return;
    const troops = Math.floor(this.reinforceProgress / this.reinforceEvery);
    this.reinforceProgress -= troops * this.reinforceEvery;
    this.squadCount += troops;
    this.popText(`+${troops}`, '#4ee2ff', this.playerX, 2.5, 0.7, 'reinforce');
    this.spawnBurst(this.playerX, 1.2, 0.7, 0x3ec8ff, 5, 4.5);
  }

  private isChilled(e: { chillTimer: number }): boolean {
    return e.chillTimer > 0;
  }

  /** Movement multiplier of a chilled enemy. */
  private pace(e: { chillTimer: number }): number {
    return this.isChilled(e) ? 1 - this.chillSlow : 1;
  }

  /** What a round does to the enemy it hits besides damage: Cryo chill, Pyromancer ignite. */
  private applyHitEffects(
    e: { chillTimer: number; burnTimer: number; burnPool: number; dotColor: number },
    p: Projectile
  ): void {
    if (p.bloomed) {
      e.burnPool += p.damage * .45;
      e.burnTimer = BURN_SECONDS;
      e.dotColor = 0xffb747;
    }
    if (p.ammo === 'quake') this.powers.round(p.x, p.z, p.damage);
    if (p.ammo === 'cryoAmmo' || (p.kind === 'fireball' && this.pairs.has('deepfreeze'))) e.chillTimer = this.chillSeconds;
    if (p.ammo === 'ember') {
      e.burnPool += p.damage * 0.5;
      e.burnTimer = BURN_SECONDS;
      e.dotColor = 0xff8734;
    }
    if (p.ammo === 'corrosive') {
      const spread = (target: KnightEntity | HordeEntity) => {
        if (target.dead || Math.hypot(target.x - p.x, target.z - p.z) > 4.5) return;
        target.burnPool += p.damage * 0.4;
        target.burnTimer = BURN_SECONDS;
        target.dotColor = 0x9bf85d;
      };
      this.knights.forEach(spread);
      this.hordes.forEach(spread);
    }
    if (this.commanderId === 'blight') {
      e.burnPool += p.damage * blightPoison(this.commanderLevel());
      e.burnTimer = BURN_SECONDS;
      e.dotColor = 0xa3ee65;
    }
    if (this.commanderId !== 'pyromancer') return;
    const k = p.kind;
    if (k !== 'bullet' && k !== 'gold' && k !== 'fireball' && k !== 'ricochet') return;
    e.burnPool += p.damage * BURN_BONUS * getPyroDamageMult(this.commanderLevel());
    e.burnTimer = BURN_SECONDS;
    e.dotColor = 0xff7a1a;
  }

  /**
   * Advances an enemy's chill and burn clocks on the squad's (unslowed) time. Returns the damage over
   * time due right now: burn and acid are banked and paid out a few times a second, not every frame.
   */
  private stepDot(e: {
    chillTimer: number;
    burnTimer: number;
    burnPool: number;
    dotBank: number;
    dotTick: number;
  }): number {
    const dt = this.simDt;
    if (e.chillTimer > 0) e.chillTimer -= dt;
    if (e.burnTimer > 0) {
      const part = e.burnTimer <= dt ? e.burnPool : (e.burnPool * dt) / e.burnTimer;
      e.burnPool -= part;
      e.dotBank += part;
      e.burnTimer -= dt;
    }
    if (e.dotBank <= 0) return 0;
    e.dotTick -= dt;
    if (e.dotTick > 0) return 0;
    e.dotTick = DOT_TICK;
    const due = e.dotBank;
    e.dotBank = 0;
    return due;
  }

  /** Ricochet perk: a bullet that hit an enemy may skip on toward another one, in any lane. */
  private tryRicochet(p: Projectile, from: object, x: number, z: number): void {
    const bounces = p.kind === 'bullet' || p.kind === 'gold' || (!!p.rail && this.pairs.has('pinball'));
    if (this.ricochetChance <= 0 || !bounces) return;
    if (Math.random() >= this.ricochetChance) return;
    let best = RICOCHET_RANGE;
    let tx = 0;
    let tz = 0;
    for (const k of this.knights) {
      if (k.dead || k === from || k.z < -62 || k.z > 2.5) continue;
      const d = Math.hypot(k.x - x, k.z - z);
      if (d < best) {
        best = d;
        tx = k.x;
        tz = k.z;
      }
    }
    for (const h of this.hordes) {
      if (h.dead || h === from || h.z < -62 || h.z > 2.5) continue;
      const d = Math.hypot(h.x - x, h.z - z);
      if (d < best) {
        best = d;
        tx = h.x;
        tz = h.z;
      }
    }
    if (best >= RICOCHET_RANGE || best < 0.5) return;
    const inv = RICOCHET_SPEED / best;
    const blast = this.pairs.has('skipshot') && ++this.bounces % PAIR_EFFECTS.skipshotEvery === 0 ? FIREBALL_RADIUS : 0;
    const shot = this.spawnProjectile(x, 1.0, z, (tx - x) * inv, (tz - z) * inv, p.damage * RICOCHET_DAMAGE, 'ricochet', blast);
    if (!shot) return;
    sound.playAction('ricochet');
    shot.ignore = from;
    // Just long enough to reach the target it was aimed at
    shot.life = best / RICOCHET_SPEED + 0.2;
  }

  /** A frozen enemy bursts apart. On the Frost front, or anywhere with Deep Freeze, the shards also cut into everything around it. */
  private iceShatter(x: number, z: number, y: number): void {
    sound.playShatter();
    this.spawnBurst(x, y, z, 0xbff4ff, 12, 8);
    this.spawnBurst(x, y, z, 0xffffff, 6, 6);
    // Chain reactions are fun, runaway recursion is not: shards of shards stop at two links
    if ((this.env.biome !== 'frost' && !this.pairs.has('deepfreeze')) || this.shatterDepth >= 2) return;
    this.shatterDepth += 1;
    this.shocks.ring(x, z, ICE_SHATTER_RADIUS + 0.6, 0x9fe8ff, 0.35);
    const dmg = Math.max(14, this.squadDps() * 0.35);
    for (const k of this.knights) {
      if (!k.dead && Math.hypot(k.x - x, k.z - z) <= ICE_SHATTER_RADIUS + 0.8 * k.scale) {
        this.damageKnight(k, dmg, k.x, k.z, 'explosive');
      }
    }
    for (const h of this.hordes) {
      if (!h.dead && Math.hypot(h.x - x, h.z - z) <= ICE_SHATTER_RADIUS + 1.2) {
        this.damageHorde(h, dmg * 1.3, h.x, h.z);
      }
    }
    this.shatterDepth -= 1;
  }

  /** The timed Dome takes priority over stored one-hit Shield charges. */
  private absorbHit(): boolean {
    const px = this.playerX;
    if (this.domeTime > 0) {
      this.domeFlash = 1;
      sound.playAegisBlock();
      this.spawnBurst(px, 2.4, -0.4, 0xffe07a, 10, 7);
      this.popText('DOME BLOCKED!', '#ffe07a', px, 2.7, 0, 'aegis');
      return true;
    }
    if (this.aegisCharges <= 0) return false;
    this.aegisCharges -= 1;
    this.aegisFlash = 1;
    sound.playAegisBlock();
    this.onFx('flash-gold');
    this.shocks.ring(px, 0, 4.4, 0xffd447, 0.45);
    this.shocks.dome(px, 0, 2.8, 0xffe07a, 0.35);
    this.spawnBurst(px, 1.6, 0, 0xffd447, 16, 8);
    this.popText('AEGIS BLOCKED!', '#ffd447', px, 2.7, 0, 'aegis');
    this.emitHud();
    return true;
  }

  /** A weapon, ammo or support pickup from a cache is still on its timer. */
  private get pickupRunning(): boolean {
    return !!this.ammo || !!this.riflePickup || this.chopperTime > 0 || this.tankTime > 0 || this.laserTime > 0
      || this.droneTime > 0 || this.teslaTime > 0 || this.airstrikeActive || this.airstrikeQueued > 0;
  }

  /** Stepped out of a slam ring / blast circle in the final 0.3s: +10% OVERDRIVE (more with Adrenaline) and +4 combo. */
  private closeCall(): void {
    if (this.closeCallCooldown > 0 || this.victoryTimer >= 0 || this.squadCount <= 0) return;
    this.closeCallCooldown = 0.35;
    const recruits = PERK_EFFECTS.rescueTroops(this.perkCounts.rescue ?? 0);
    this.squadCount += recruits;
    this.popText(recruits ? `CLOSE CALL! +${recruits} TROOPS` : 'CLOSE CALL!', '#7dffea', this.playerX, 3.0, 0, 'dodge');
    this.addOverdrive(this.pairs.has('adrenaline') ? PAIR_EFFECTS.adrenalineCharge : 10, true);
    this.addCombo(4);
    sound.playCloseCall();
    this.shocks.ring(this.playerX, 0, 2.8, 0x7dffea, 0.3);
    this.spawnBurst(this.playerX, 1.4, 0, 0x7dffea, 8, 6);
  }

  // =========================================================================
  // GRAND EXPANSION — biome terrain zones (lava fissures and spore blooms)
  // =========================================================================

  private freeZone(): ZoneEntity | null {
    for (const zn of this.zones) if (!zn.active) return zn;
    return null;
  }

  private armZone(zn: ZoneEntity, kind: TerrainZoneKind, x: number, z: number, halfW: number, halfL: number): void {
    zn.active = true;
    zn.kind = kind;
    zn.bossVent = false;
    zn.x = zn.fromX = zn.toX = x;
    zn.z = z;
    zn.halfW = halfW;
    zn.halfL = halfL;
    zn.timer = 0;
    zn.erupted = false;
    zn.lastInside = Infinity;
    zn.announced = false;
    const v = zn.visual;
    v.setKind(kind);
    v.mat.opacity = 0;
    v.mesh.scale.set(halfW * 2, 1, halfL * 2);
    v.mesh.position.set(x, 0.03, z);
    v.mesh.visible = true;
  }

  private squadInBloom(zone: ZoneEntity): boolean {
    return Math.abs(this.playerX - zone.x) <= zone.halfW && zone.z - zone.halfL <= .8 && zone.z + zone.halfL >= -1.2;
  }

  private spawnBloomEncounter(): void {
    if (this.zones.some(zone => zone.active && zone.kind === 'bloom')) return;
    const pool = this.freeZone();
    if (!pool) return;
    const lanes = this.layout.laneXs;
    const opening = this.stage.id === 22 && this.distance < 5;
    const late = this.isEndless || this.stage.id >= 26;
    const halfLength = opening ? 10 : late ? 17 : 13;
    const z = opening ? -18 : -47;
    // A stationary outer lane and the two adjoining lanes form one encounter.
    // When the moving pool changes lanes, its former lane becomes the escape.
    const fixed = this.terrainRandom() < .5 ? 0 : lanes.length - 1;
    const opposite = lanes.length - 1 - fixed;
    const lane = opening ? 0 : lanes.length === 3 && this.terrainRandom() < .5 ? 1 : opposite;
    this.armZone(pool, 'bloom', lanes[lane], z, 2.06, halfLength);
    if (opening) return; // The authored shieldbearer waits behind the first pool.
    if (lanes.length === 3) {
      const second = this.freeZone();
      if (second) this.armZone(second, 'bloom', lanes[fixed], z - 4, 2.06, halfLength);
      if (this.stage.id >= 23 || this.isEndless) {
        pool.toX = lanes[lane === 1 ? opposite : 1];
        // Start near first contact. The pool changes lanes once in about a third of a second.
        pool.shiftStartZ = -halfLength - 3 + this.terrainRandom() * 9;
      }
    }
    if (!this.knights.some(k => !k.dead && Math.abs(k.x - pool.x) < 1.5 && k.z < z && k.z > z - 32) &&
        !this.hordes.some(h => !h.dead && Math.abs(h.x - pool.x) < 1.5 && h.z < z && h.z > z - 32)) {
      this.spawnHordeAt(pool.x, z - halfLength - 8, late ? 10 : 7, this.refHordeHp, 2.6, 12, this.layout.laneCount);
    }
  }

  /** Lava fissure: cracks open under the lane the squad is in, then erupts 1.15s later. */
  private spawnFissure(): void {
    const zn = this.freeZone();
    if (!zn) return;
    let x = this.layout.laneXs[0];
    for (const lx of this.layout.laneXs) {
      if (Math.abs(lx - this.playerX) < Math.abs(x - this.playerX)) x = lx;
    }
    this.armZone(zn, 'lava', x, -12, 1.55, 15);
    zn.timer = LAVA_TELEGRAPH;
    sound.playLava(false);
    this.popText('LAVA FISSURE!', '#ff8a3a', x, 2.4, -3, 'zone');
  }

  private inZone(zn: ZoneEntity, x: number, z: number): boolean {
    return Math.abs(x - zn.x) <= zn.halfW + 0.3 && Math.abs(z - zn.z) <= zn.halfL;
  }

  private updateZones(dt: number, edt: number, scrollDz: number): void {
    if (this.closeCallCooldown > 0) this.closeCallCooldown -= dt;
    const biome = this.env.biome;
    const live = !this.isTutorial && this.victoryTimer < 0;

    const anchored = this.getAnchoredBoss();
    if (live && biome === 'toxic' && !this.contract && !anchored) {
      if (this.distance >= this.zoneNextAt) {
        this.zoneNextAt = this.distance + (this.stage.id === 22 && this.distance < 5 ? 54 : 84) + this.terrainRandom() * 8;
        this.spawnBloomEncounter();
      }
    } else if (live && biome === 'magma' && this.distance > 40) {
      this.fissureTimer -= edt;
      if (this.fissureTimer <= 0) {
        this.fissureTimer = 5.5 + this.terrainRandom() * 3.5;
        // Bosses bring their own barrage
        if (!anchored) this.spawnFissure();
      }
    }

    let inBloom = false;
    for (const zn of this.zones) {
      if (!zn.active) continue;
      zn.z += scrollDz;
      const v = zn.visual;
      v.mesh.position.z = zn.z;
      const inX = Math.abs(this.playerX - zn.x) <= zn.halfW;

      if (zn.kind === 'lava') {
        this.updateFissure(zn, edt, inX);
        continue;
      }

      if (zn.z - zn.halfL > 9 || (!zn.bossVent && anchored)) {
        zn.active = false;
        v.mesh.visible = false;
        continue;
      }
      if (zn.fromX !== zn.toX) {
        const t = THREE.MathUtils.smoothstep(zn.z, zn.shiftStartZ, zn.shiftStartZ + 3.6);
        zn.x = THREE.MathUtils.lerp(zn.fromX, zn.toX, t);
        v.mesh.position.x = zn.x;
      }
      const nearSquad = zn.z + zn.halfL > -12;
      v.mat.opacity = nearSquad ? .72 + .28 * Math.cos(this.animTime * 15) : .84;
      const inside = this.squadInBloom(zn);
      if (inside && !zn.announced && !this.contract) {
        zn.announced = true;
        this.popText('ACID ROUNDS ×2', '#ffcf76', zn.x, 2, -3, 'zone');
      }
      if (inside) inBloom = true;
    }
    if (inBloom && live) {
      this.bloomExposure += dt;
      if (this.bloomExposure >= BLOOM_GRACE_SECONDS) {
        this.bloomExposure = 0;
        const exposed = Math.max(0, Math.floor(this.squadCount) - 1);
        const loss = this.applyTroopDamage(Math.min(exposed, Math.max(2, Math.ceil(this.squadCount * .06))), 'ground');
        if (loss > 0) {
          sound.playAction('corrosion');
          this.popText(`ACID -${loss}`, '#ffca6c', this.playerX, 2.2, 0, 'zone');
        }
      }
    } else {
      this.bloomExposure = 0;
    }
  }

  private updateFissure(zn: ZoneEntity, edt: number, inX: boolean): void {
    const v = zn.visual;
    zn.timer -= edt;
    if (zn.erupted) {
      v.mat.opacity = Math.max(0, zn.timer / 0.5);
      if (zn.timer <= 0) {
        zn.active = false;
        v.mesh.visible = false;
      }
      return;
    }

    if (inX) zn.lastInside = Math.max(0, zn.timer);
    // The crack glows brighter and flickers faster as the eruption builds
    const p = 1 - Math.max(0, zn.timer) / LAVA_TELEGRAPH;
    v.mat.opacity = 0.4 + 0.6 * p * (0.65 + 0.35 * Math.abs(Math.sin(this.animTime * (9 + p * 20))));
    if (Math.random() < 0.25) {
      this.spawnBurst(
        zn.x + (Math.random() - 0.5) * 1.6,
        0.15,
        zn.z + (Math.random() * 2 - 1) * zn.halfL,
        0xff8a2a,
        1,
        2.6 + p * 3
      );
    }
    if (zn.timer > 0) return;

    // ERUPTION
    zn.erupted = true;
    zn.timer = 0.5;
    v.mat.opacity = 1;
    sound.playLava(true);
    this.shakeStrength = Math.max(this.shakeStrength, 0.34);
    for (let dz = zn.halfL; dz >= -zn.halfL; dz -= 5) {
      this.spawnBurst(zn.x + (Math.random() - 0.5), 0.4, zn.z + dz, 0xff6a1a, 8, 11);
      this.spawnBurst(zn.x + (Math.random() - 0.5), 0.6, zn.z + dz, 0xffd24a, 4, 8);
    }
    this.shocks.ring(zn.x, 0, 3.4, 0xff7a1a, 0.4);

    // Enemies caught in the lane are scorched as well
    const dmg = Math.max(40, this.squadDps() * 0.9);
    for (const k of this.knights) {
      if (!k.dead && this.inZone(zn, k.x, k.z)) this.damageKnight(k, dmg, k.x, k.z, 'explosive');
    }
    for (const h of this.hordes) {
      if (!h.dead && this.inZone(zn, h.x, h.z)) this.damageHorde(h, dmg * 1.3, h.x, h.z);
    }

    if (inX) {
      const loss = this.loseTroops(LAVA_DAMAGE, 3, 'ground');
      if (loss > 0) {
        this.spawnBurst(this.playerX, 0.9, 0, 0xff5a1a, 14, 8);
        this.popLoss('LAVA!', loss, '#ff5c3a');
      }
    } else if (zn.lastInside <= CLOSE_CALL_WINDOW) {
      this.closeCall();
    }
  }

  // =========================================================================
  // GRAND EXPANSION — boss shield pylons
  // =========================================================================

  /** A boss just raised its shield: two shootable pylons rise on the curbs ahead of the squad. */
  private spawnPylons(boss: KnightEntity): void {
    const half = this.layout.bridgeWidth / 2 - 0.6;
    // Proportional to the boss, but never more than ~1.1s of the squad's own fire each
    const hp = Math.ceil(Math.max(10, Math.min(boss.maxHp * 0.035, this.squadDps() * 1.1)));
    this.pylonBoss = boss;
    for (let i = 0; i < this.pylons.length; i++) {
      const py = this.pylons[i];
      py.active = true;
      py.x = (i === 0 ? -1 : 1) * half;
      py.z = PYLON_Z;
      py.hp = hp;
      py.maxHp = hp;
      py.visual.hitFlash.reset();
      py.appear = 0;
      py.linkTimer = i * 0.15;
      py.visual.root.visible = true;
      py.visual.root.position.set(py.x, 0, py.z);
      py.visual.root.scale.setScalar(0.001);
      py.visual.hpBar.reset(hp, hp);
      this.shocks.ring(py.x, py.z, 3, 0x5ee6ff, 0.45);
      this.spawnBurst(py.x, 1.2, py.z, 0x5ee6ff, 10, 6);
    }
    sound.playPylons();
  }

  private retractPylons(): void {
    this.pylonBoss = null;
    for (const py of this.pylons) {
      py.active = false;
      py.visual.root.visible = false;
    }
  }

  private damagePylon(py: PylonEntity, dmg: number, hitX: number): void {
    if (!py.active) return;
    py.hp -= dmg;
    py.visual.hitFlash.strike();
    py.visual.hpBar.update(py.hp);
    sound.playMetalHit();
    this.spawnImpact(THREE.MathUtils.clamp(hitX, py.x - 0.4, py.x + 0.4), 1.5 + Math.random() * 0.9, py.z + 0.4, 'power');
    if (py.hp > 0) return;

    py.active = false;
    py.visual.root.visible = false;
    sound.playExplosion(false);
    this.shakeStrength = Math.max(this.shakeStrength, 0.3);
    this.shocks.ring(py.x, py.z, 4.5, 0x5ee6ff, 0.45);
    this.spawnBurst(py.x, py.visual.crystalY, py.z, 0x5ee6ff, 18, 9);
    this.spawnBurst(py.x, 1.2, py.z, 0xffc83a, 10, 7);
    this.addCombo(2);
    if (this.pylons.some((other) => other.active)) {
      this.popText('PYLON DOWN — 1 LEFT!', '#7dffea', py.x, 4.2, py.z);
      return;
    }
    this.shatterBossShield();
  }

  /** Both pylons destroyed: the shield bursts and the boss reels, taking double damage. */
  private shatterBossShield(): void {
    const k = this.pylonBoss;
    this.pylonBoss = null;
    if (!k || k.dead || k.bossState !== 'shielded') return;
    k.bossState = 'vulnerable';
    k.shattered = true;
    k.bossPhaseTimer = SHATTER_STUN;
    k.visual.hitFlash.reset();
    k.visual.hitFlash.strike();
    // Its mortar barrage dies with the shield
    for (const hz of this.hazards) {
      if (hz.state === 'falling') {
        hz.state = 'done';
        if (hz.visual) hz.visual.root.visible = false;
      }
    }
    if (k.signatureBiome === 'magma') {
      for (const zone of this.zones) {
        if (zone.active && zone.kind === 'lava' && !zone.erupted) {
          zone.active = false;
          zone.visual.mesh.visible = false;
        }
      }
    }
    sound.playShieldShatter();
    this.onFx('flash-cyan');
    this.shakeStrength = Math.max(this.shakeStrength, 0.6);
    this.shocks.ring(k.x, k.z, 10, 0x7dffea, 0.55);
    this.shocks.dome(k.x, k.z, 4.8 * Math.min(1.4, k.scale), 0x9ff6ff, 0.4);
    this.spawnBurst(k.x, 2.6 * k.scale, k.z, 0x9ff6ff, 28, 12);
    this.spawnBurst(k.x, 2.0 * k.scale, k.z, 0xffffff, 14, 9);
    this.addCombo(5);
    this.addOverdrive(12);
    this.popText('SHIELD SHATTERED! 2× DMG', '#7dffea', k.x, 4.8 * k.scale, k.z);
    this.showBanner('SHIELD SHATTERED! 2× DMG');
  }

  private updatePylons(dt: number): void {
    const boss = this.pylonBoss;
    if (!boss) return;
    // The shield ran its course (or the boss fell) before both pylons went down
    if (boss.dead || boss.bossState !== 'shielded') {
      this.retractPylons();
      return;
    }
    for (const py of this.pylons) {
      if (!py.active) continue;
      const v = py.visual;
      v.root.scale.setScalar(this.stepAppear(py, dt));
      v.hitFlash.update(dt);
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 9 + py.x);
      const s = 0.9 + pulse * 0.2 + v.hitFlash.value * 0.3;
      v.crystal.rotation.y += dt * 3.2;
      v.crystal.position.y = v.crystalY + Math.sin(this.animTime * 3 + py.x) * 0.12;
      v.crystal.scale.set(s, s * 1.55, s);
      v.glowMat.color.setHex(0x5ee6ff).lerp(WHITE, v.hitFlash.value);
      v.ringMat.opacity = 0.45 + pulse * 0.4;
      // Power link feeding the boss's shield
      py.linkTimer -= dt;
      if (py.linkTimer <= 0) {
        py.linkTimer = 0.3;
        this.lightning.strike(py.x, v.crystalY, py.z, boss.x, 2.6 * boss.scale, boss.z, 0x5ee6ff, 0.16, 0.8);
      }
    }
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.syncCombatAudio);
    sound.setCombatLoops(false, false);
    sound.setMusicMode('off');
    this.musicMode = 'off';
    this.clearStage();
    this.renderer.dispose();
  }
}
