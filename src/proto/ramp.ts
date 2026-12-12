import * as THREE from 'three';
import { preloadModels } from '../game/characterModels';
import { upgradeIcons } from '../ui/upgradeBar';
import { Compactor, drum, type Lane } from './compactor';
import { rampShooters } from './rampFormation';
import { foundryRails } from './scenery';
import { FxSprites } from '../game/fxSprites';
import {
  buildBridgeEnvironment,
  buildDefenseLine,
  buildEnemyModel,
  buildGateModel,
  buildRewardPickupModel,
  buildRollingBarrel,
  disposeObject3D,
  type GateVisual,
  type KnightVisual,
} from '../game/models';
import { QUALITY, lit } from '../game/perf';
import {
  SOLDIER_HIP_Y,
  SOLDIER_LEG_X,
  buildFormationSlots,
  createRifleMaterial,
  createTrooperMaterial,
  getRaiderGeometry,
  getRaiderMaterials,
  getEquippedTrooperGeometry,
} from '../game/soldiers';
import { createBarrelHpSprite, createRewardLabelSprite, detailTexturesReady } from '../game/textures';
import type { CacheReward } from '../game/types';
import { Stage, makeLabel, type Game, type Label } from './kit';

// ---------------------------------------------------------------------------
// Tuning: every number that shapes a run lives in these two tables.
// The squad holds the line at z = 0; everything else rolls or marches toward it from -Z.
// ---------------------------------------------------------------------------

const T = {
  startTroops: 2,
  /** Soldiers that actually fire; a bigger squad scales bullet damage by squad / maxMuzzles instead. */
  maxMuzzles: 12,
  /** Shots per second per muzzle. */
  fireRate: 3.2,
  bulletDamage: 1,
  bulletSpeed: 42,
  smgRateMult: 2,
  /** Rocket upgrade: every Nth shot of a muzzle splashes. */
  rocketEvery: 4,
  rocketRadius: 2.2,
  rocketMult: 2.5,
  /** Rifle upgrade: targets a bullet passes through, and it ignores juggernaut shields. */
  riflePierce: 3,
  /** Share of a bullet a juggernaut's tower shield absorbs. */
  shieldBlock: 0.9,
  /** Bonus damage per "power" barrel. */
  powerBonus: 0.25,
  hordeSpeed: 3.2,
  juggernautSpeed: 2.6,
  barrelSpeed: 4.2,
  /** Half-length of the stretch of left lane a cracked barrel's blast clears. */
  blastReach: 5.5,
  /** Share of a juggernaut's full HP the blast strips. */
  blastJuggernaut: 0.5,
  /** Share of the squad an uncracked barrel crushes when it reaches the line. */
  barrelCrush: 0.25,
  /** Ramp rise per metre. */
  rampSlope: 0.045,
  /** Lane widths the squad crosses per screen-width of drag. */
  dragWidths: 1.15,
  keySpeed: 9,
  spawnDistance: 46,
};

type Reward = 'smg' | 'rocket' | 'rifle' | 'power';

interface Wave {
  /** Seconds into the run. The next wave starts early once the bridge is clear. */
  at: number;
  name: string;
  /** Shootable +N gate in the left lane: +1 trooper per `per` damage, up to `max`. */
  gate: { t: number; start: number; max: number; per: number; offset?: number };
  raiders: Array<{ t: number; count: number; hp: number; offset?: number }>;
  /** `cost` is the troopers lost if it reaches the line (its negative label). */
  juggernauts: Array<{ t: number; hp: number; cost: number; offset?: number }>;
  barrels: Array<{ t: number; hp: number; reward: Reward; offset: number; gold?: boolean }>;
}

/** Three waves, about 75-90 s from 2 troopers. */
const WAVES: Wave[] = [
  {
    at: 0,
    name: 'Recruit',
    gate: { t: 0, start: 3, max: 20, per: 2.8, offset: -5 },
    raiders: [{ t: 0, count: 42, hp: 1, offset: -1 }, { t: 0, count: 21, hp: 2, offset: 10 }],
    juggernauts: [{ t: 0, hp: 165, cost: 8, offset: 6 }],
    barrels: [
      { t: 0, hp: 34, reward: 'smg', offset: -11, gold: true },
      { t: 0, hp: 96, reward: 'power', offset: -1 },
      { t: 0, hp: 170, reward: 'rocket', offset: 10, gold: true },
    ],
  },
  {
    at: 28,
    name: 'Shield wall',
    gate: { t: 0, start: 5, max: 30, per: 14 },
    raiders: [{ t: 1.8, count: 35, hp: 8 }, { t: 8, count: 28, hp: 8 }, { t: 15, count: 35, hp: 10 }],
    juggernauts: [{ t: 5, hp: 480, cost: 12 }, { t: 13, hp: 620, cost: 14 }],
    barrels: [
      { t: 1, hp: 180, reward: 'rocket', offset: -5 },
      { t: 1, hp: 280, reward: 'power', offset: 5 },
      { t: 1, hp: 420, reward: 'rifle', offset: 16, gold: true },
      { t: 12, hp: 380, reward: 'power', offset: 7 },
    ],
  },
  {
    at: 62,
    name: 'Last stand',
    gate: { t: 0, start: 8, max: 40, per: 30 },
    raiders: [{ t: 1.8, count: 42, hp: 22 }, { t: 8, count: 42, hp: 22 }, { t: 15, count: 42, hp: 28 }, { t: 21, count: 35, hp: 28 }],
    juggernauts: [{ t: 4, hp: 1050, cost: 24 }, { t: 11, hp: 1250, cost: 28 }, { t: 18, hp: 1500, cost: 32 }],
    barrels: [
      { t: 1, hp: 450, reward: 'rifle', offset: -5, gold: true },
      { t: 1, hp: 650, reward: 'power', offset: 5 },
      { t: 1, hp: 900, reward: 'power', offset: 16, gold: true },
      { t: 15, hp: 800, reward: 'power', offset: 5, gold: true },
    ],
  },
];

const REWARD_INFO: Record<Reward, { label: string; model: CacheReward; text: string }> = {
  smg: { label: 'SMG', model: 'minigun', text: 'SMG · 2× fire rate' },
  rocket: { label: 'ROCKET', model: 'spread', text: 'ROCKETS · splash every 4th shot' },
  rifle: { label: 'RIFLE', model: 'sniper', text: 'RIFLE · pierces shields' },
  power: { label: 'POWER', model: 'laser', text: 'POWER · +25% damage' },
};

const LANE_HALF = 4.5;
const LEFT_X = -LANE_HALF / 2;
const RIGHT_X = LANE_HALF / 2;
/** Leave three seconds of open deck for a visible diagonal charge across lanes. */
const RAMP_START = 10;
const DECK_FAR = 100;
const SQUAD_Z = 0.7;
const GATE_WIDTH = 4.1;
const BARREL_RADIUS = 0.85;
const BARREL_WIDTH = 3.3;
const JUGGERNAUT_HALF = 1.9;
const TROOPER_SCALE = 1.15;
const VISIBLE_CAP = QUALITY.mobile ? 36 : 54;
const RAIDER_CAP = 180;
const BULLET_CAP = 220;
const RAIDER_COLUMNS = 5;
const RAIDER_SPACING = 0.56;
const RAIL_CLEARANCE = 0.68;

function rampY(z: number): number {
  return Math.max(0, -z - RAMP_START) * T.rampSlope;
}

// ---------------------------------------------------------------------------
// Scenery helpers
// ---------------------------------------------------------------------------

/** The ramp as one wedge: sloped top plus the two retaining walls, with UVs that tile every 6 m. */
function rampGeometry(): THREE.BufferGeometry {
  const far = -DECK_FAR;
  const h = rampY(far);
  const a = [0, 0, -RAMP_START];
  const b = [LANE_HALF, 0, -RAMP_START];
  const c = [LANE_HALF, h, far];
  const d = [0, h, far];
  const e = [0, 0, far];
  const f = [LANE_HALF, 0, far];
  const tris = [a, b, c, a, c, d, a, d, e, b, f, c];
  const positions: number[] = [];
  const uvs: number[] = [];
  tris.forEach((p, i) => {
    positions.push(p[0], p[1], p[2]);
    if (i < 6) uvs.push(p[0] / LANE_HALF, -p[2] / 6);
    else uvs.push(-p[2] / 6, p[1] / 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A box laid along the ramp (rising toward -Z) from the ramp start to the far end. */
function alongRamp(width: number, height: number, x: number, lift: number, material: THREE.Material): THREE.Mesh {
  const run = DECK_FAR - RAMP_START;
  const rise = rampY(-DECK_FAR);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, Math.hypot(run, rise)), material);
  mesh.rotation.x = Math.atan2(rise, run);
  mesh.position.set(x, rise / 2 + lift, -(RAMP_START + run / 2));
  return mesh;
}

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

interface GateEntity {
  visual: GateVisual;
  z: number;
  start: number;
  max: number;
  per: number;
  charge: number;
  value: number;
}

interface Juggernaut {
  visual: KnightVisual;
  label: Label;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  cost: number;
  flash: number;
}

interface Barrel {
  root: THREE.Group;
  spin: THREE.Group;
  mount: THREE.Object3D;
  hpSprite: { sprite: THREE.Sprite; update: (hp: number) => void };
  z: number;
  hp: number;
  reward: Reward;
}

interface SpawnEvent {
  time: number;
  wave: number;
  run: () => void;
}

function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, shadow: boolean): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = shadow && QUALITY.shadows;
  mesh.count = 0;
  return mesh;
}

function flush(mesh: THREE.InstancedMesh, count: number, stride = 1): void {
  mesh.count = count * stride;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * stride * 16);
  mesh.instanceMatrix.needsUpdate = true;
}

class RampGame implements Game {
  private fx = new FxSprites();
  private dummy = new THREE.Object3D();
  private tint = new THREE.Color();
  private chasm!: THREE.Texture;

  // Squad
  private squad = 0;
  private squadX = LEFT_X;
  private squadVx = 0;
  private slots = buildFormationSlots(VISIBLE_CAP, 0.46, 0.44, 1);
  /** The outside flanks plus an even spread of interior slots. */
  private muzzles: number[] = [];
  private muzzlesFor = -1;
  private muzzleTimer = new Float32Array(32);
  private muzzleShots = new Uint16Array(32);
  private leftEdge = 0;
  private rightEdge = 0;
  private bodies: THREE.InstancedMesh;
  private rifles: THREE.InstancedMesh;
  private legs: THREE.InstancedMesh;
  private boss = new Compactor();
  private roller = drum(true);
  private cracked = 0;
  private rollKills = 0;
  private queuedRolls = 0;
  private rollTrail = 0;
  private dodges = 0;

  // Weapons
  private smg = false;
  private rocket = false;
  private rifle = false;
  private power = 0;

  // Bullets
  private bx = new Float32Array(BULLET_CAP);
  private bz = new Float32Array(BULLET_CAP);
  private bDamage = new Float32Array(BULLET_CAP);
  private bPierce = new Int8Array(BULLET_CAP);
  private bRocket = new Uint8Array(BULLET_CAP);
  private bullets = 0;
  private bulletMesh: THREE.InstancedMesh;

  // Raiders
  private rx = new Float32Array(RAIDER_CAP);
  private rz = new Float32Array(RAIDER_CAP);
  private rHp = new Float32Array(RAIDER_CAP);
  private rPhase = new Float32Array(RAIDER_CAP);
  private rRow = new Uint16Array(RAIDER_CAP);
  private rVx = new Float32Array(RAIDER_CAP);
  private raiders = 0;
  private raiderBodies: THREE.InstancedMesh;
  private raiderLegs: THREE.InstancedMesh;

  private gates: GateEntity[] = [];
  private juggernauts: Juggernaut[] = [];
  private barrels: Barrel[] = [];

  private events: SpawnEvent[] = [];
  private nextEvent = 0;
  private clock = 0;
  private wave = 0;
  private gateTick = 0;

  constructor(private stage: Stage) {
    const trooper = getEquippedTrooperGeometry(stage.settings, QUALITY.mobile);
    const trooperMat = createTrooperMaterial();
    this.bodies = instanced(trooper.body, trooperMat, VISIBLE_CAP, true);
    this.rifles = instanced(trooper.rifle, createRifleMaterial(), VISIBLE_CAP, false);
    this.legs = instanced(trooper.leg, trooperMat, VISIBLE_CAP * 2, true);
    const raider = getRaiderGeometry();
    const raiderMat = getRaiderMaterials().body;
    this.raiderBodies = instanced(raider.body, raiderMat, RAIDER_CAP, true);
    this.raiderLegs = instanced(raider.leg, raiderMat, RAIDER_CAP * 2, false);
    this.bulletMesh = instanced(new THREE.BoxGeometry(0.1, 0.1, 0.75), new THREE.MeshBasicMaterial({ color: 0xffffff }), BULLET_CAP, false);
    this.bulletMesh.setColorAt(0, new THREE.Color(0xffffff));

    this.buildScenery();
    stage.followCount(LEFT_X, 2.1, SQUAD_Z + 2.05);
    stage.scene.add(
      this.bodies, this.rifles, this.legs, this.raiderBodies, this.raiderLegs, this.bulletMesh, this.fx.group, this.boss.root, this.roller
    );
    stage.tune(T);
    this.reset();
  }

  // -- scenery (built once) -------------------------------------------------

  private buildScenery(): void {
    const scene = this.stage.scene;
    const env = buildBridgeEnvironment('toxic', 2, { from: -12, to: DECK_FAR });
    this.chasm = env.chasmTexture;
    scene.add(env.root);

    // The right half of the standard Toxic deck rises into the rolling-barrel lane.
    const rampTexture = env.bridgeTexture.clone();
    rampTexture.repeat.set(0.5, 1);
    rampTexture.offset.x = 0.5;
    const ramp = new THREE.Mesh(rampGeometry(), lit({
      map: rampTexture, roughness: 0.88, metalness: 0.45,
      emissive: 0x4dff3a, emissiveMap: rampTexture, emissiveIntensity: 0.2,
    }));
    ramp.receiveShadow = true;
    scene.add(ramp);

    const trim = lit({ color: env.theme.curb, roughness: 0.8, metalness: 0.32 });
    scene.add(alongRamp(0.34, 0.5, 0, 0.18, trim));
    scene.add(alongRamp(0.4, 0.8, LANE_HALF + 0.1, 0.3, trim));

    scene.add(foundryRails(LANE_HALF, RAMP_START, DECK_FAR, T.rampSlope));

    const line = buildDefenseLine();
    line.root.position.z = -0.75;
    scene.add(line.root);
  }

  // -- run ------------------------------------------------------------------

  reset(): void {
    for (const g of this.gates) this.discard(g.visual.root);
    for (const j of this.juggernauts) this.discard(j.visual.root);
    for (const b of this.barrels) this.discard(b.root);
    this.gates = [];
    this.juggernauts = [];
    this.barrels = [];
    this.raiders = 0;
    this.bullets = 0;
    this.fx.reset();
    this.boss.reset();
    this.roller.visible = false;
    this.cracked = this.rollKills = this.queuedRolls = this.rollTrail = this.dodges = 0;
    this.squad = Math.max(1, Math.round(T.startTroops));
    this.squadX = LEFT_X;
    this.squadVx = 0;
    this.muzzlesFor = -1;
    this.muzzleTimer.fill(0);
    this.muzzleShots.fill(0);
    this.gateTick = 0;
    this.smg = this.rocket = this.rifle = false;
    this.power = 0;
    this.clock = 0;
    this.wave = 0;
    this.stage.setCount(this.squad);
    this.stage.setProgress(0);
    this.stage.setLoadout([]);
    this.waveStatus();
    this.nextEvent = 0;

    this.events = [];
    WAVES.forEach((wave, index) => {
      const add = (t: number, run: () => void) => this.events.push({ time: wave.at + t, wave: index, run });
      add(wave.gate.t, () => this.spawnGate(wave.gate.start, wave.gate.max, wave.gate.per, wave.gate.offset));
      for (const r of wave.raiders) add(r.t, () => this.spawnRaiders(r.count, r.hp, r.offset));
      for (const j of wave.juggernauts) add(j.t, () => this.spawnJuggernaut(j.hp, j.cost, j.offset));
      for (const b of wave.barrels) add(b.t, () => this.spawnBarrel(b.hp, b.reward, b.offset, Boolean(b.gold)));
    });
    this.events.sort((a, b) => a.time - b.time);
  }

  private discard(root: THREE.Object3D): void {
    this.stage.scene.remove(root);
    disposeObject3D(root);
  }

  private spawnGate(start: number, max: number, per: number, offset = 0): void {
    const visual = buildGateModel('add', start, GATE_WIDTH, false, true);
    const z = -T.spawnDistance - offset;
    visual.root.position.set(LEFT_X, 0, z);
    this.stage.scene.add(visual.root);
    this.gates.push({ visual, z, start, max, per, charge: 0, value: start });
  }

  private spawnRaiders(count: number, hp: number, offset = 0): void {
    const firstRow = this.raiders ? this.rRow[this.raiders - 1] + 1 : 0;
    for (let i = 0; i < count && this.raiders < RAIDER_CAP; i++) {
      const row = Math.floor(i / RAIDER_COLUMNS);
      const col = i % RAIDER_COLUMNS;
      const n = this.raiders++;
      this.rRow[n] = firstRow + row;
      this.rVx[n] = 0;
      const width = Math.min(RAIDER_COLUMNS, count - row * RAIDER_COLUMNS);
      const slot = col - (width - 1) / 2;
      this.rx[n] = LEFT_X + slot * RAIDER_SPACING + (row % 2 ? 0.32 : -0.32) + (Math.random() - 0.5) * 0.06;
      this.rz[n] = -T.spawnDistance - offset - row * 0.62 - Math.random() * 0.15;
      this.rHp[n] = hp;
      this.rPhase[n] = Math.random() * 6.28;
    }
  }

  private spawnJuggernaut(hp: number, cost: number, offset = 0): void {
    const visual = buildEnemyModel('shieldbearer', hp, 1.65, { isBoss: true, biome: 'toxic' });
    const label = makeLabel(`-${cost}`, '#ff4a3a', 1.5);
    label.sprite.position.set(0, 6, 0);
    visual.root.add(label.sprite);
    const z = -T.spawnDistance - offset;
    visual.root.position.set(LEFT_X, 0, z);
    visual.root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = QUALITY.shadows;
    });
    visual.slamRing.visible = visual.slamFill.visible = visual.shieldAura.visible = false;
    this.stage.scene.add(visual.root);
    this.juggernauts.push({ visual, label, x: LEFT_X, z, hp, maxHp: hp, cost, flash: 0 });
  }

  private spawnBarrel(hp: number, reward: Reward, offset: number, gold: boolean): void {
    const info = REWARD_INFO[reward];
    const root = new THREE.Group();
    const spin = buildRollingBarrel(BARREL_RADIUS, BARREL_WIDTH, gold);
    root.add(spin);

    // The HP number and the weapon ride on top and stay upright while the drum spins under them
    const hpSprite = createBarrelHpSprite(hp);
    hpSprite.sprite.position.set(0, 0.15, BARREL_RADIUS + 0.25);
    root.add(hpSprite.sprite);
    const mount = buildRewardPickupModel(info.model);
    mount.position.set(0, BARREL_RADIUS + 1.05, 0);
    root.add(mount);
    const label = createRewardLabelSprite(info.model, info.label);
    label.position.set(0, BARREL_RADIUS + 2.15, 0);
    root.add(label);

    const z = -T.spawnDistance - offset;
    root.position.set(RIGHT_X, rampY(z) + BARREL_RADIUS, z);
    this.stage.scene.add(root);
    this.barrels.push({ root, spin, mount, hpSprite, z, hp, reward });
  }

  // -- squad ----------------------------------------------------------------

  private gain(n: number): void {
    this.squad += n;
    const { stage } = this;
    stage.popup(this.squadX, 1.8, SQUAD_Z, `+${n}`, '#5ff0ff');
    stage.sfx.playGateCue(n >= 20 ? 'big' : 'small');
    for (let i = 0; i < 6; i++) {
      this.fx.burst(this.squadX + (Math.random() - 0.5) * 3, 0.4 + Math.random() * 1.4, SQUAD_Z + (Math.random() - 0.5) * 2, 0x5ff0ff, 4, 4.5);
    }
  }

  private lose(n: number, why: string): void {
    if (n <= 0 || this.squad <= 0) return;
    const lost = Math.min(this.squad, n);
    this.squad -= lost;
    const { stage } = this;
    stage.popup(this.squadX, 1.8, SQUAD_Z, `-${lost} ${why}`, '#ff5a4a');
    stage.sfx.playGateCue('loss', 'latch');
    stage.shake(0.25 + Math.min(0.6, lost * 0.04));
    this.fx.burst(this.squadX, 0.7, SQUAD_Z - 0.4, 0xff5a3a, 5 + Math.min(12, lost), 4);
  }

  private refreshMuzzles(visible: number): void {
    if (visible === this.muzzlesFor) return;
    this.muzzlesFor = visible;
    const line = rampShooters(this.slots, visible, Math.min(Math.round(T.maxMuzzles), this.muzzleTimer.length));
    this.muzzles = line.selected;
    this.leftEdge = line.left * TROOPER_SCALE - 0.3;
    this.rightEdge = line.right * TROOPER_SCALE + 0.3;
  }

  private fire(x: number, damage: number, rocket: boolean): void {
    if (this.bullets >= BULLET_CAP) return;
    const i = this.bullets++;
    this.bx[i] = x;
    this.bz[i] = SQUAD_Z - 0.9;
    this.bDamage[i] = damage;
    this.bPierce[i] = this.rifle ? Math.round(T.riflePierce) : 0;
    this.bRocket[i] = rocket ? 1 : 0;
  }

  // -- damage ---------------------------------------------------------------

  private killRaider(i: number, sparks: boolean): void {
    if (sparks) this.fx.burst(this.rx[i], 0.6, this.rz[i], 0xff5a3a, 5, 3.5);
    // Preserve left-to-right order so survivors can close ranks without
    // crossing each other. All removal passes iterate backwards.
    const end = this.raiders--;
    this.rx.copyWithin(i, i + 1, end);
    this.rz.copyWithin(i, i + 1, end);
    this.rHp.copyWithin(i, i + 1, end);
    this.rPhase.copyWithin(i, i + 1, end);
    this.rRow.copyWithin(i, i + 1, end);
    this.rVx.copyWithin(i, i + 1, end);
  }

  private advanceRaiders(dt: number): void {
    // Every row tracks the squad from spawn. As the row thins, the outer
    // fighters immediately take the empty places and turn into the fight.
    for (let end = this.raiders; end > 0;) {
      let first = end - 1;
      while (first > 0 && this.rRow[first - 1] === this.rRow[first]) first--;
      const half = (end - first - 1) * RAIDER_SPACING * 0.5;
      // A full rank banks across the lane. A lone survivor runs straight in.
      const room = LANE_HALF / 2 - RAIL_CLEARANCE - half;
      const bank = 0.34 * half * Math.sin(this.rz[first] * 0.54);
      const aim = THREE.MathUtils.clamp(this.squadX - LEFT_X, -room, room);
      const centre = LEFT_X + THREE.MathUtils.clamp(aim + bank, -room, room);
      for (let i = end - 1; i >= first; i--) {
        const z = Math.min(-0.45, this.rz[i] + T.hordeSpeed * dt);
        this.rz[i] = z;
        const offset = (i - first) * RAIDER_SPACING - half;
        // Only cross into the barrel lane once the raised divider ends.
        const open = z > -RAMP_START;
        const target = open
          ? this.squadX + THREE.MathUtils.clamp(offset, this.leftEdge, this.rightEdge)
          : centre + offset;
        const speed = open ? T.hordeSpeed : 2.6;
        const vx = THREE.MathUtils.clamp((target - this.rx[i]) * 6, -speed, speed);
        this.rVx[i] = vx;
        this.rx[i] += vx * dt;
        const dx = this.rx[i] - this.squadX;
        if (z >= -0.45 && dx >= this.leftEdge - 0.35 && dx <= this.rightEdge + 0.35) {
          this.killRaider(i, true);
          this.lose(1, '');
        }
      }
      end = first;
    }
  }

  private hurtJuggernaut(j: Juggernaut, damage: number): void {
    j.hp -= damage;
    // Under steady fire it blinks rather than staying white
    if (j.flash < -0.16) j.flash = 0.06;
    j.visual.hpBar.update(Math.max(0, j.hp));
  }

  private splash(x: number, z: number, damage: number): void {
    const r2 = T.rocketRadius * T.rocketRadius;
    for (let i = this.raiders - 1; i >= 0; i--) {
      const dx = this.rx[i] - x;
      const dz = this.rz[i] - z;
      if (dx * dx + dz * dz > r2) continue;
      this.rHp[i] -= damage;
      if (this.rHp[i] <= 0) this.killRaider(i, false);
    }
    for (const j of this.juggernauts) {
      if (Math.abs(j.z - z) < T.rocketRadius + 0.6) this.hurtJuggernaut(j, damage * (this.rifle ? 1 : 1 - T.shieldBlock));
    }
    this.fx.burst(x, 0.7, z, 0xff9a3a, 12, 6);
    this.stage.shake(0.12);
  }

  private waveStatus() {
    this.stage.setStatus(`Wave ${this.wave + 1} / ${WAVES.length} · <b>${WAVES[this.wave].name}</b>`);
  }

  private crackBarrel(b: Barrel): void {
    const { stage } = this;
    const info = REWARD_INFO[b.reward];
    if (++this.cracked % 2 === 0) this.queuedRolls++;
    if (b.reward === 'smg') this.smg = true;
    else if (b.reward === 'rocket') this.rocket = true;
    else if (b.reward === 'rifle') this.rifle = true;
    else this.power++;
    const items = [];
    if (this.smg) items.push({ icon: upgradeIcons.minigun, value: '2×', label: REWARD_INFO.smg.text });
    if (this.rocket) items.push({ icon: upgradeIcons.airstrike, value: '1/4', label: REWARD_INFO.rocket.text });
    if (this.rifle) items.push({ icon: upgradeIcons.sniper, value: 'Pierce', label: REWARD_INFO.rifle.text });
    if (this.power) {
      const value = '+' + Math.round(T.powerBonus * this.power * 100) + '%';
      items.push({ icon: upgradeIcons.damage, value, label: value + ' damage' });
    }
    stage.setLoadout(items);

    // The blast reaches across the curb into the left lane
    let killed = 0;
    for (let i = this.raiders - 1; i >= 0; i--) {
      if (Math.abs(this.rz[i] - b.z) > T.blastReach) continue;
      this.killRaider(i, killed < 8);
      killed++;
    }
    for (const j of this.juggernauts) {
      if (Math.abs(j.z - b.z) < T.blastReach + 1) this.hurtJuggernaut(j, j.maxHp * T.blastJuggernaut);
    }
    const y = rampY(b.z) + BARREL_RADIUS;
    this.fx.burst(RIGHT_X, y, b.z, 0xffa030, 30, 9);
    this.fx.burst(0, y * 0.5 + 0.5, b.z, 0xffd060, 18, 7);
    this.fx.burst(LEFT_X, 0.8, b.z, 0xff7a20, 18, 7);
    stage.popup(RIGHT_X, y + 1.5, b.z, info.label, '#ffd84d');
    if (killed) stage.popup(LEFT_X, 1.6, b.z, `BLAST ×${killed}`, '#ff9a3a');
    stage.sfx.playExplosion(true);
    stage.shake(0.85);
    stage.hitstop(40);
    this.discard(b.root);
  }

  // Every second barrel powers the return drum. It sweeps the raiders in
  // front of it and breaks against the first shield it reaches.
  private counterRoll(dt: number) {
    const { roller, stage } = this;
    if (!roller.visible && this.queuedRolls) {
      this.queuedRolls--;
      roller.visible = true;
      roller.position.set(LEFT_X, 1.05, -1.6);
      this.rollTrail = 0;
      stage.sfx.playSawRev();
      stage.shake(0.38);
      this.fx.burst(LEFT_X, 0.4, -1.8, 0x54faff, 22, 6);
    }
    if (!roller.visible) return;
    const start = roller.position.z;
    const z = start - dt * 19;
    roller.position.z = z;
    roller.rotation.x -= dt * 19;
    this.rollTrail -= dt;
    if (this.rollTrail <= 0) {
      this.rollTrail = 0.085;
      for (const side of [-1, 1]) this.fx.burst(LEFT_X + side * 1.45, 0.18, z, 0x69ffff, 4, 3.6);
    }
    let kills = 0;
    for (let i = this.raiders - 1; i >= 0; i--) {
      if (this.rx[i] > 0 || this.rz[i] > start + 1 || this.rz[i] < z - 1) continue;
      this.killRaider(i, kills++ < 3);
    }
    this.rollKills += kills;
    if (kills) stage.sfx.playAction('bodyImpact');
    for (const j of this.juggernauts) {
      if (j.hp <= 0 || j.x > 0 || j.z > start + 1 || j.z < z - 1.5) continue;
      this.hurtJuggernaut(j, 0.72 * j.maxHp);
      this.fx.burst(j.x, 1.45, j.z, 0x5affff, 28, 7);
      stage.sfx.playShieldShatter();
      stage.shake(0.46);
      roller.visible = false;
      break;
    }
    if (z < -61) roller.visible = false;
  }

  private updateBoss(dt: number) {
    const { boss, stage } = this;
    const old = boss.target;
    const hit = boss.update(dt, this.squadX, T.rampSlope, RAMP_START);
    if (old === null && boss.target !== null) stage.sfx.playAction('incoming');
    if (hit === undefined) return;
    const x = hit === 0 ? LEFT_X : RIGHT_X;
    this.fx.burst(x, 0.4, -1.1, 0xff673c, 31, 7);
    stage.sfx.playMechSlam();
    stage.shake(0.65);
    stage.hitstop(48);
    // Judge the centre of the formation so a wide squad can always dodge.
    if (this.squadX * x >= 0) {
      this.lose(Math.max(5, Math.ceil(this.squad * 0.36)), 'crushed');
    } else if (boss.counterDamage) {
      this.dodges++;
      stage.sfx.playCloseCall();
      this.fx.burst(x, 1.2, -1.1, 0x54faff, 22, 5);
      this.strikeArm(hit, x, -1.1, boss.counterDamage, false);
    }
  }

  private strikeArm(lane: Lane, x: number, z: number, damage: number, rocket: boolean) {
    const { stage, boss } = this;
    const broken = boss.hit(lane, damage * (rocket ? 1 + T.rocketMult : 1));
    if (broken) {
      this.fx.burst(x, 1.8, z, 0xffb33b, 36, 8);
      stage.shake(0.8);
      stage.hitstop(65);
      stage.sfx.playExplosion(true);
      if (boss.broken) {
        for (const side of [-1, 0, 1]) this.fx.burst(side * 2.8, 3, boss.root.position.z, 0xffda56, 35, 10);
        stage.sfx.playAction('ironCrash');
      }
    } else if (rocket || Math.random() < 0.22) {
      this.fx.burst(x, 0.94 + (lane ? rampY(z) : 0), z, rocket ? 0xff9f38 : 0x9fffff, rocket ? 7 : 2, 4);
      stage.sfx.playMetalHit();
    }
  }

  // -- simulation -----------------------------------------------------------

  update(dt: number): void {
    const { stage } = this;
    if (stage.isEnded) {
      stage.consumeDrag();
      return;
    }

    // A cleared bridge pulls the next wave forward
    this.clock += dt;
    const fieldClear = !this.raiders && !this.juggernauts.length && !this.barrels.length && !this.gates.length;
    const upcoming = this.events[this.nextEvent];
    if (fieldClear && upcoming && upcoming.wave > this.wave) this.clock = Math.max(this.clock, upcoming.time - 1.2);
    while (this.nextEvent < this.events.length && this.events[this.nextEvent].time <= this.clock) {
      const event = this.events[this.nextEvent++];
      if (event.wave !== this.wave) {
        this.wave = event.wave;
        this.waveStatus();
        stage.popup(0, 3, -8, `WAVE ${this.wave + 1}`, '#ffffff');
      }
      event.run();
    }

    // Squad: relative drag + keys
    const visible = Math.min(VISIBLE_CAP, this.squad);
    this.refreshMuzzles(visible);
    const before = this.squadX;
    const edge = LANE_HALF - 0.15;
    this.squadX += stage.consumeDrag() * T.dragWidths * LANE_HALF * 2 + stage.keyAxis * T.keySpeed * dt;
    this.squadX = THREE.MathUtils.clamp(this.squadX, -edge - this.leftEdge, edge - this.rightEdge);
    this.squadVx += ((this.squadX - before) / dt - this.squadVx) * Math.min(1, dt * 14);

    // Automatic fire: each muzzle shoots straight up its own lane
    const interval = 1 / (T.fireRate * (this.smg ? T.smgRateMult : 1));
    const damage = T.bulletDamage * Math.max(1, this.squad / T.maxMuzzles) * (1 + T.powerBonus * this.power);
    let fired = false;
    for (let m = 0; m < this.muzzles.length; m++) {
      this.muzzleTimer[m] -= dt;
      if (this.muzzleTimer[m] > 0) continue;
      this.muzzleTimer[m] += interval * (0.92 + Math.random() * 0.16);
      if (this.muzzleTimer[m] < -interval) this.muzzleTimer[m] = Math.random() * interval;
      const slot = this.slots[this.muzzles[m]];
      const x = this.squadX + slot.ox * TROOPER_SCALE;
      const rocket = this.rocket && ++this.muzzleShots[m] % Math.max(1, Math.round(T.rocketEvery)) === 0;
      this.fire(x, damage, rocket);
      if (rocket) stage.sfx.playAction('rocket');
      this.fx.muzzle(x, 0.62 * TROOPER_SCALE, SQUAD_Z + slot.oz * TROOPER_SCALE - 0.45, rocket ? 0xff8a30 : undefined, rocket);
      fired = true;
    }
    if (fired) stage.sfx.playShot(this.rifle ? 'sniper' : 'normal');

    this.stepBullets(dt);
    if (this.boss.active) this.updateBoss(dt);
    else this.counterRoll(dt);

    // Left lane: the gate rides ahead of the raiders pushing it
    this.gateTick -= dt;
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      g.z += T.hordeSpeed * dt;
      g.visual.root.position.z = g.z;
      if (g.z < -0.5) continue;
      if (this.squadX < 0.35) this.gain(g.value);
      else {
        stage.popup(LEFT_X, 2, g.z, 'MISSED', '#ff5a4a');
        this.fx.burst(LEFT_X, 1.3, g.z, 0x3aa0ff, 20, 7);
        stage.sfx.playAction('ironHit');
      }
      this.discard(g.visual.root);
      this.gates.splice(i, 1);
    }

    this.advanceRaiders(dt);

    for (let i = this.juggernauts.length - 1; i >= 0; i--) {
      const j = this.juggernauts[i];
      j.z += T.juggernautSpeed * dt;
      j.flash -= dt;
      if (j.z > -RAMP_START + 1) {
        const dx = this.squadX - j.x;
        j.x += Math.sign(dx) * Math.min(Math.abs(dx), 2 * dt);
      }
      const dead = j.hp <= 0;
      if (!dead && j.z < -1.4) continue;
      if (dead) {
        this.fx.burst(j.x, 2.2, j.z, 0xff5a3a, 26, 8);
        stage.popup(j.x, 4, j.z, 'DOWN', '#ffd84d');
        stage.sfx.playExplosion();
        stage.shake(0.5);
        stage.hitstop(40);
      } else {
        this.fx.burst(j.x, 1.5, j.z, 0xff3a2a, 24, 8);
        stage.sfx.playMaceSlam(true);
        this.lose(j.cost, 'crushed');
      }
      j.label.dispose();
      this.discard(j.visual.root);
      this.juggernauts.splice(i, 1);
    }

    // Right lane: barrels roll down the ramp
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const b = this.barrels[i];
      if (b.hp <= 0) {
        this.crackBarrel(b);
        this.barrels.splice(i, 1);
        continue;
      }
      b.z += T.barrelSpeed * dt;
      b.root.position.set(RIGHT_X, rampY(b.z) + BARREL_RADIUS, b.z);
      b.spin.rotation.x += (T.barrelSpeed / BARREL_RADIUS) * dt;
      b.mount.rotation.y += dt * 1.6;
      if (b.z < -0.9) continue;
      // An uncracked barrel flattens whoever is standing in the right lane
      if (this.squadX + this.rightEdge > 0.2) {
        this.lose(Math.max(1, Math.ceil(this.squad * T.barrelCrush)), 'crushed');
        stage.sfx.playAction('ironCrash');
      } else stage.popup(RIGHT_X, 1.6, 0, 'DODGED', '#ffffff');
      this.fx.burst(RIGHT_X, 0.8, -0.6, 0xc08a4a, 16, 6);
      this.discard(b.root);
      this.barrels.splice(i, 1);
    }

    // Read the queue and bridge from the same tick. An empty bridge just before
    // the last spawn must not bring in the boss on top of that final pack.
    if (this.squad <= 0) {
      stage.end(
        false,
        'DEFEAT',
        this.boss.active ? 'Crushed by the Compactor' : `Overrun in wave ${this.wave + 1} of ${WAVES.length}`,
      );
    } else if (this.boss.finished) {
      const survivors = this.squad === 1 ? 'survivor' : 'survivors';
      const dodges = this.dodges === 1 ? 'dodge' : 'dodges';
      stage.end(
        true,
        'Compactor crushed',
        `<b>${this.squad}</b> ${survivors} · ${this.rollKills} rolled over · ${this.dodges} ${dodges}`,
      );
    } else if (!this.boss.active && !upcoming && fieldClear) {
      this.roller.visible = false;
      this.queuedRolls = 0;
      this.boss.start();
      stage.setStatus('Finale · <b>The Compactor</b>');
      stage.sfx.playSummon();
      stage.shake(0.6);
    }

    stage.setCount(this.squad);
    const end = WAVES[this.wave + 1]?.at ?? this.events[this.events.length - 1].time + T.spawnDistance / T.hordeSpeed;
    const waveRatio = (this.clock - WAVES[this.wave].at) / (end - WAVES[this.wave].at);
    const fraction = (this.wave + Math.min(0.99, waveRatio)) / WAVES.length;
    stage.setProgress(this.boss.active ? 0.85 + 0.15 * this.boss.progress : fraction * 0.85);
  }

  private stepBullets(dt: number): void {
    const { stage } = this;
    const travel = T.bulletSpeed * dt;
    for (let i = this.bullets - 1; i >= 0; i--) {
      const x = this.bx[i];
      const z0 = this.bz[i];
      const z1 = z0 - travel;
      const damage = this.bDamage[i];
      if (this.boss.active) {
        const lane = x < 0 ? 0 : 1;
        const front = this.boss.front(lane);
        if (this.boss.health[lane] && z0 >= front - 1 && z1 <= front) {
          this.strikeArm(lane, x, front, damage, Boolean(this.bRocket[i]));
          this.removeBullet(i);
          continue;
        }
      }
      // Nearest thing in this step's sweep: 0 gate, 1 juggernaut, 2 raider, 3 barrel
      let kind = -1;
      let index = -1;
      let hitZ = -Infinity;
      if (x < 0) {
        for (let g = 0; g < this.gates.length; g++) {
          const gate = this.gates[g];
          // A maxed gate lets bullets through to the raiders behind it
          if (gate.value >= gate.max || Math.abs(x - LEFT_X) > GATE_WIDTH / 2) continue;
          if (gate.z <= z0 + 0.15 && gate.z >= z1 - 0.15 && gate.z > hitZ) {
            kind = 0;
            index = g;
            hitZ = gate.z;
          }
        }
      } else {
        for (let b = 0; b < this.barrels.length; b++) {
          const barrel = this.barrels[b];
          if (barrel.hp <= 0 || Math.abs(x - RIGHT_X) > BARREL_WIDTH / 2) continue;
          const front = barrel.z + BARREL_RADIUS;
          if (front <= z0 + 0.1 && front >= z1 - BARREL_RADIUS && front > hitZ) {
            kind = 3;
            index = b;
            hitZ = front;
          }
        }
      }

      // After the divider ends the squad can intercept a charge from either lane.
      if (x < 0 || z0 >= -RAMP_START - 0.3) {
        for (let j = 0; j < this.juggernauts.length; j++) {
          const jug = this.juggernauts[j];
          if (jug.hp <= 0 || (x >= 0 && jug.z < -RAMP_START) || Math.abs(x - jug.x) > JUGGERNAUT_HALF) continue;
          const front = jug.z + 0.7;
          if (front <= z0 + 0.1 && front >= z1 - 0.7 && front > hitZ) {
            kind = 1;
            index = j;
            hitZ = front;
          }
        }
        for (let r = 0; r < this.raiders; r++) {
          const rz = this.rz[r];
          if (rz > z0 + 0.3 || rz < z1 - 0.3 || rz <= hitZ || Math.abs(x - this.rx[r]) > 0.36) continue;
          kind = 2;
          index = r;
          hitZ = rz;
        }
      }

      if (kind < 0) {
        this.bz[i] = z1;
        if (z1 < -DECK_FAR) this.removeBullet(i);
        continue;
      }

      let pierces = this.bPierce[i] > 0;
      if (kind === 0) {
        const gate = this.gates[index];
        gate.charge += damage;
        const value = Math.min(gate.max, gate.start + Math.floor(gate.charge / gate.per));
        if (value !== gate.value) {
          gate.value = value;
          gate.visual.refresh('add', value, value >= gate.max);
          if (this.gateTick <= 0) {
            this.gateTick = 0.06;
            stage.sfx.playMetalHit();
          }
          if (value >= gate.max) {
            stage.popup(LEFT_X, 3.2, gate.z, 'MAX', '#5ff0ff');
            stage.sfx.playGateCue('big');
          }
        }
        pierces = false;
      } else if (kind === 1) {
        this.hurtJuggernaut(this.juggernauts[index], damage * (this.rifle ? 1 : 1 - T.shieldBlock));
        if (!this.rifle) stage.sfx.playAction('shieldHit');
        if (Math.random() < 0.3) this.fx.burst(x, 1.4, hitZ, this.rifle ? 0xfff0a0 : 0x9aa4b8, 3, 2.5);
      } else if (kind === 2) {
        this.rHp[index] -= damage;
        if (this.rHp[index] <= 0) this.killRaider(index, true);
      } else {
        const barrel = this.barrels[index];
        barrel.hp -= damage;
        stage.sfx.playBarrelHit();
        barrel.hpSprite.update(Math.max(0, barrel.hp));
        pierces = false;
        if (Math.random() < 0.25) this.fx.burst(x, rampY(hitZ) + 0.9, hitZ, 0xffc27a, 3, 2.5);
      }
      if (this.bRocket[i]) {
        this.splash(x, hitZ, damage * T.rocketMult);
        pierces = false;
      }
      if (pierces) {
        this.bPierce[i]--;
        // Carry on from just behind what was hit, so one target is never struck twice
        this.bz[i] = Math.min(z1, hitZ - (kind === 1 ? 1.6 : 0.35));
      } else this.removeBullet(i);
    }
  }

  private removeBullet(i: number): void {
    const last = --this.bullets;
    this.bx[i] = this.bx[last];
    this.bz[i] = this.bz[last];
    this.bDamage[i] = this.bDamage[last];
    this.bPierce[i] = this.bPierce[last];
    this.bRocket[i] = this.bRocket[last];
  }

  // -- render ---------------------------------------------------------------

  frame(dt: number): void {
    const { stage } = this;
    const d = this.dummy;
    const time = stage.time;

    // Troopers: plant and sway on the line, shuffle when the squad slides sideways
    const visible = Math.min(VISIBLE_CAP, this.squad);
    const stride = Math.min(1, Math.abs(this.squadVx) / 3.5);
    const legX = SOLDIER_LEG_X * TROOPER_SCALE;
    d.scale.setScalar(TROOPER_SCALE);
    for (let i = 0; i < visible; i++) {
      const o = this.slots[i];
      const x = this.squadX + o.ox * TROOPER_SCALE;
      const z = SQUAD_Z + o.oz * TROOPER_SCALE;
      const w = time * 11.5 + o.phase * 4;
      const swing = Math.sin(w) * 0.6 * stride;
      const bob = Math.abs(Math.cos(w)) * 0.045 * stride + Math.sin(time * 2.4 + o.phase * 4) * 0.012 * (1 - stride);
      const y = (SOLDIER_HIP_Y + bob) * TROOPER_SCALE;
      d.position.set(x, y, z);
      d.rotation.set(-0.05, 0, -this.squadVx * 0.02);
      d.updateMatrix();
      this.bodies.setMatrixAt(i, d.matrix);
      this.rifles.setMatrixAt(i, d.matrix);
      d.position.set(x - legX, y, z);
      d.rotation.set(swing, 0, 0);
      d.updateMatrix();
      this.legs.setMatrixAt(i * 2, d.matrix);
      d.position.set(x + legX, y, z);
      d.rotation.set(-swing, 0, 0);
      d.updateMatrix();
      this.legs.setMatrixAt(i * 2 + 1, d.matrix);
    }
    flush(this.bodies, visible);
    flush(this.rifles, visible);
    flush(this.legs, visible, 2);
    stage.followCount(this.squadX, 2.1, SQUAD_Z + 2.05);

    // Raiders
    d.scale.setScalar(1);
    for (let i = 0; i < this.raiders; i++) {
      const w = time * 9.5 + this.rPhase[i];
      const swing = Math.sin(w) * 0.72;
      const y = SOLDIER_HIP_Y + Math.abs(Math.cos(w)) * 0.05;
      const yaw = Math.atan2(this.rVx[i], T.hordeSpeed);
      const legX = SOLDIER_LEG_X * Math.cos(yaw);
      const legZ = SOLDIER_LEG_X * Math.sin(yaw);
      d.position.set(this.rx[i], y, this.rz[i]);
      d.rotation.set(0.15, yaw + swing * 0.12, swing * 0.06);
      d.updateMatrix();
      this.raiderBodies.setMatrixAt(i, d.matrix);
      d.position.set(this.rx[i] - legX, y, this.rz[i] + legZ);
      d.rotation.set(swing, yaw, 0);
      d.updateMatrix();
      this.raiderLegs.setMatrixAt(i * 2, d.matrix);
      d.position.set(this.rx[i] + legX, y, this.rz[i] - legZ);
      d.rotation.set(-swing, yaw, 0);
      d.updateMatrix();
      this.raiderLegs.setMatrixAt(i * 2 + 1, d.matrix);
    }
    flush(this.raiderBodies, this.raiders);
    flush(this.raiderLegs, this.raiders, 2);

    // Juggernauts: heavy stomp, white flash when hit
    for (const j of this.juggernauts) {
      const w = time * 5 + j.maxHp;
      j.visual.root.position.set(j.x, Math.abs(Math.sin(w)) * 0.12, j.z);
      j.visual.leftLeg.rotation.x = Math.sin(w) * 0.45;
      j.visual.rightLeg.rotation.x = -Math.sin(w) * 0.45;
      for (const m of j.visual.flashMaterials) {
        m.emissive.setHex(j.flash > 0 ? 0xffffff : j.visual.baseEmissive);
        m.emissiveIntensity = j.flash > 0 ? 0.55 : j.visual.baseEmissiveIntensity;
      }
    }

    // Bullets: tracers that climb the ramp in the right lane
    const tint = this.tint;
    d.rotation.set(0, 0, 0);
    for (let i = 0; i < this.bullets; i++) {
      const z = this.bz[i];
      const rocket = this.bRocket[i] === 1;
      d.position.set(this.bx[i], (this.bx[i] < 0 ? 0 : rampY(z)) + 0.72, z);
      d.scale.setScalar(rocket ? 2.4 : this.rifle ? 1.5 : 1);
      d.updateMatrix();
      this.bulletMesh.setMatrixAt(i, d.matrix);
      this.bulletMesh.setColorAt(i, tint.setHex(rocket ? 0xff7a20 : this.rifle ? 0x9ff4ff : 0xffe27a));
    }
    d.scale.setScalar(1);
    flush(this.bulletMesh, this.bullets);
    if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;

    this.chasm.offset.y -= dt * 0.012;
    this.fx.update(dt, stage.camera, 0, LANE_HALF);

    const cx = this.squadX * 0.16;
    stage.setCamera(cx, 16.5, 13, cx, 0.5, -12);
  }
}

async function boot(): Promise<void> {
  const stage = new Stage({
    title: 'Split-Lane Barrel Ramp',
    mission: 'Barrel ramp',
    objective: 'Break the first barrel on the right, then catch the left gate. Every second barrel launches a crusher. Dodge out of red lanes to damage the boss rollers.',
    biome: 'toxic',
    horizontalFov: 34,
    sunIntensity: 1.75,
  });
  // Juggernaut and weapon models are optional: the procedural fallbacks appear if they are slow
  await Promise.all([preloadModels(2500), detailTexturesReady(1200)]);
  const game = new RampGame(stage);
  // `?debug=1`: poke at the run from the console
  if (stage.debug) (window as unknown as { __proto?: unknown }).__proto = game;
  stage.start(game);
}

void boot();
