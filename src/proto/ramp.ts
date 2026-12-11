import * as THREE from 'three';
import { preloadModels } from '../game/characterModels';
import { FxSprites } from '../game/fxSprites';
import {
  buildEnemyModel,
  buildGateModel,
  buildRewardPickupModel,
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
  getTrooperGeometry,
} from '../game/soldiers';
import { createBarrelHpSprite, createChasmTexture, createRockTexture, detailTexturesReady, flushSpriteRedraws } from '../game/textures';
import type { CacheReward } from '../game/types';
import { Stage, makeLabel, mulberry, type Game, type Label } from './kit';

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
  shieldBlock: 0.8,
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
  gate: { t: number; start: number; max: number; per: number };
  raiders: Array<{ t: number; count: number; hp: number }>;
  /** `cost` is the troopers lost if it reaches the line (its negative label). */
  juggernauts: Array<{ t: number; hp: number; cost: number }>;
  barrels: Array<{ t: number; hp: number; reward: Reward; gold?: boolean }>;
}

/** Three waves, about 75-90 s from 2 troopers. */
const WAVES: Wave[] = [
  {
    at: 0,
    name: 'Recruit',
    gate: { t: 0, start: 3, max: 20, per: 3 },
    raiders: [{ t: 1.8, count: 14, hp: 1 }, { t: 8, count: 14, hp: 2 }],
    juggernauts: [],
    barrels: [{ t: 1, hp: 22, reward: 'smg' }],
  },
  {
    at: 28,
    name: 'Shield wall',
    gate: { t: 0, start: 5, max: 30, per: 14 },
    raiders: [{ t: 1.8, count: 35, hp: 8 }, { t: 8, count: 28, hp: 8 }, { t: 15, count: 35, hp: 10 }],
    juggernauts: [{ t: 5, hp: 420, cost: 10 }, { t: 13, hp: 520, cost: 10 }],
    barrels: [{ t: 2, hp: 280, reward: 'rocket' }, { t: 11, hp: 380, reward: 'power' }],
  },
  {
    at: 62,
    name: 'Last stand',
    gate: { t: 0, start: 8, max: 40, per: 30 },
    raiders: [{ t: 1.8, count: 42, hp: 22 }, { t: 8, count: 42, hp: 22 }, { t: 15, count: 42, hp: 28 }, { t: 21, count: 35, hp: 28 }],
    juggernauts: [{ t: 4, hp: 900, cost: 20 }, { t: 11, hp: 900, cost: 20 }, { t: 18, hp: 1200, cost: 24 }],
    barrels: [{ t: 1, hp: 800, reward: 'rifle', gold: true }, { t: 9, hp: 700, reward: 'power' }, { t: 17, hp: 900, reward: 'power', gold: true }],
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
/** The curb and the ramp both end here, so the squad can weave between lanes at the line. */
const RAMP_START = 4;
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
const RAIDER_COLUMNS = 7;

function rampY(z: number): number {
  return Math.max(0, -z - RAMP_START) * T.rampSlope;
}

// ---------------------------------------------------------------------------
// Scenery helpers
// ---------------------------------------------------------------------------

function stoneTexture(): THREE.CanvasTexture {
  const texture = createRockTexture('frost');
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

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

const barrelParts = new Map<boolean, { geometry: THREE.BufferGeometry; material: THREE.Material }>();

/** Stave cylinder lying across the lane: planks around the drum, two hoops. Shared by every barrel of a kind. */
function barrelDrum(gold: boolean): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  const cached = barrelParts.get(gold);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry(gold ? 5 : 3);
  const shades = gold ? ['#e0ac22', '#f2c53d', '#c9951a', '#ffd95e'] : ['#8a5a2b', '#9c6a35', '#7a4d23', '#a8763f'];
  const staves = 14;
  for (let i = 0; i < staves; i++) {
    ctx.fillStyle = shades[Math.floor(rand() * shades.length)];
    ctx.fillRect((i * 256) / staves, 0, 256 / staves + 1, 128);
    ctx.fillStyle = gold ? 'rgba(120,80,0,0.55)' : 'rgba(40,22,8,0.6)';
    ctx.fillRect((i * 256) / staves, 0, 2, 128);
  }
  for (const y of [16, 96]) {
    ctx.fillStyle = gold ? '#fff3b0' : '#3a3d44';
    ctx.fillRect(0, y, 256, 16);
    ctx.fillStyle = gold ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, y + 2, 256, 3);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = lit({
    map,
    roughness: gold ? 0.3 : 0.75,
    metalness: gold ? 0.6 : 0.05,
    emissive: gold ? 0x7a5200 : 0x1a0d04,
    emissiveIntensity: gold ? 0.7 : 0.3,
  });
  material.userData.shared = true;
  const geometry = new THREE.CylinderGeometry(BARREL_RADIUS, BARREL_RADIUS, BARREL_WIDTH, 16);
  geometry.rotateZ(Math.PI / 2);
  geometry.userData.shared = true;
  const parts = { geometry, material };
  barrelParts.set(gold, parts);
  return parts;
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
  spin: THREE.Mesh;
  mount: THREE.Object3D;
  hpSprite: { sprite: THREE.Sprite; update: (hp: number) => void };
  label: Label;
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
  /** Slot indices of the soldiers that fire: the front rank first. */
  private muzzles: number[] = [];
  private muzzlesFor = -1;
  private muzzleTimer = new Float32Array(32);
  private muzzleShots = new Uint16Array(32);
  private halfWidth = 0.3;
  private bodies: THREE.InstancedMesh;
  private rifles: THREE.InstancedMesh;
  private legs: THREE.InstancedMesh;
  private squadLabel = makeLabel('2', '#7fd0ff', 1.3);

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
    const trooper = getTrooperGeometry();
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
    stage.scene.add(
      this.bodies, this.rifles, this.legs, this.raiderBodies, this.raiderLegs, this.bulletMesh, this.fx.group, this.squadLabel.sprite
    );
    stage.tune(T);
    this.reset();
  }

  // -- scenery (built once) -------------------------------------------------

  private buildScenery(): void {
    const scene = this.stage.scene;
    const length = DECK_FAR + 12;
    const midZ = -(DECK_FAR - 12) / 2;

    // Emerald chasm far below
    this.chasm = createChasmTexture('toxic');
    this.chasm.wrapS = this.chasm.wrapT = THREE.RepeatWrapping;
    this.chasm.repeat.set(5, 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(170, 260), new THREE.MeshBasicMaterial({ map: this.chasm }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -16, -70);
    scene.add(floor);

    // One stone slab under both lanes; the ramp wedge sits on its right half
    const deckTex = stoneTexture();
    deckTex.repeat.set(2, length / 5);
    const stone = lit({ map: deckTex, color: 0x93a596, roughness: 0.9 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(LANE_HALF * 2 + 0.6, 1.2, length), stone);
    slab.position.set(0, -0.6, midZ);
    slab.receiveShadow = true;
    scene.add(slab);

    const ramp = new THREE.Mesh(rampGeometry(), lit({ map: stoneTexture(), color: 0xb7c4ad, roughness: 0.9 }));
    ramp.receiveShadow = true;
    scene.add(ramp);

    const trim = lit({ color: 0x55645a, roughness: 0.8, emissive: 0x0d3a22, emissiveIntensity: 0.5 });
    scene.add(alongRamp(0.34, 0.5, 0, 0.18, trim)); // centre curb
    scene.add(alongRamp(0.4, 0.8, LANE_HALF + 0.1, 0.3, trim)); // right parapet rides the ramp
    const leftParapet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, length), trim);
    leftParapet.position.set(-LANE_HALF - 0.1, 0.4, midZ);
    const rightFlat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, RAMP_START + 12), trim);
    rightFlat.position.set(LANE_HALF + 0.1, 0.4, (12 - RAMP_START) / 2);
    scene.add(leftParapet, rightFlat);

    // Hold line
    const line = new THREE.Mesh(new THREE.BoxGeometry(LANE_HALF * 2, 0.04, 0.22), new THREE.MeshBasicMaterial({ color: 0x5ff0ff }));
    line.position.set(0, 0.03, -0.75);
    scene.add(line);

    // Piers under the bridge and rock spires rising out of the chasm
    const rockMat = lit({ map: stoneTexture(), flatShading: true, roughness: 0.95, color: 0x4f6a58 });
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const spires = 22;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, spires + 5);
    const rand = mulberry(41);
    const d = this.dummy;
    for (let i = 0; i < spires; i++) {
      const side = i % 2 ? -1 : 1;
      const s = 3 + rand() * 4;
      d.position.set(side * (11 + rand() * 22), -14 + s * 1.2, 6 - rand() * 120);
      d.scale.set(s, s * (2 + rand() * 1.8), s);
      d.rotation.set(rand() * 0.3, rand() * 6.28, rand() * 0.3);
      d.updateMatrix();
      rocks.setMatrixAt(i, d.matrix);
    }
    for (let i = 0; i < 5; i++) {
      d.position.set(0, -9.5, 4 - i * 24);
      d.scale.set(3.4, 9, 3.4);
      d.rotation.set(0, rand() * 6.28, 0);
      d.updateMatrix();
      rocks.setMatrixAt(spires + i, d.matrix);
    }
    d.rotation.set(0, 0, 0);
    d.scale.setScalar(1);
    scene.add(rocks);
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
    this.squad = Math.max(1, Math.round(T.startTroops));
    this.squadX = LEFT_X;
    this.squadVx = 0;
    this.muzzlesFor = -1;
    this.smg = this.rocket = this.rifle = false;
    this.power = 0;
    this.clock = 0;
    this.wave = 0;
    this.nextEvent = 0;

    this.events = [];
    WAVES.forEach((wave, index) => {
      const add = (t: number, run: () => void) => this.events.push({ time: wave.at + t, wave: index, run });
      add(wave.gate.t, () => this.spawnGate(wave.gate.start, wave.gate.max, wave.gate.per));
      for (const r of wave.raiders) add(r.t, () => this.spawnRaiders(r.count, r.hp));
      for (const j of wave.juggernauts) add(j.t, () => this.spawnJuggernaut(j.hp, j.cost));
      for (const b of wave.barrels) add(b.t, () => this.spawnBarrel(b.hp, b.reward, Boolean(b.gold)));
    });
    this.events.sort((a, b) => a.time - b.time);
  }

  private discard(root: THREE.Object3D): void {
    this.stage.scene.remove(root);
    disposeObject3D(root);
  }

  private spawnGate(start: number, max: number, per: number): void {
    const visual = buildGateModel('add', start, GATE_WIDTH, false, true);
    visual.root.position.set(LEFT_X, 0, -T.spawnDistance);
    this.stage.scene.add(visual.root);
    this.gates.push({ visual, z: -T.spawnDistance, start, max, per, charge: 0, value: start });
  }

  private spawnRaiders(count: number, hp: number): void {
    const step = (LANE_HALF - 1) / (RAIDER_COLUMNS - 1);
    for (let i = 0; i < count && this.raiders < RAIDER_CAP; i++) {
      const row = Math.floor(i / RAIDER_COLUMNS);
      const col = i % RAIDER_COLUMNS;
      const n = this.raiders++;
      this.rx[n] = -LANE_HALF + 0.5 + (col + (row % 2 ? 0.5 : 0)) * step * 0.93 + (Math.random() - 0.5) * 0.12;
      this.rz[n] = -T.spawnDistance - row * 0.62 - Math.random() * 0.15;
      this.rHp[n] = hp;
      this.rPhase[n] = Math.random() * 6.28;
    }
  }

  private spawnJuggernaut(hp: number, cost: number): void {
    const visual = buildEnemyModel('shieldbearer', hp, 2.2, { isBoss: true, biome: 'toxic' });
    const label = makeLabel(`-${cost}`, '#ff4a3a', 1.5);
    label.sprite.position.set(0, 8, 0);
    visual.root.add(label.sprite);
    visual.root.position.set(LEFT_X, 0, -T.spawnDistance);
    visual.root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = QUALITY.shadows;
    });
    visual.slamRing.visible = visual.slamFill.visible = visual.shieldAura.visible = false;
    this.stage.scene.add(visual.root);
    this.juggernauts.push({ visual, label, x: LEFT_X, z: -T.spawnDistance, hp, maxHp: hp, cost, flash: 0 });
  }

  private spawnBarrel(hp: number, reward: Reward, gold: boolean): void {
    const info = REWARD_INFO[reward];
    const root = new THREE.Group();
    const drum = barrelDrum(gold);
    const spin = new THREE.Mesh(drum.geometry, drum.material);
    spin.castShadow = QUALITY.shadows;
    root.add(spin);

    // The HP number and the weapon ride on top and stay upright while the drum spins under them
    const hpSprite = createBarrelHpSprite(hp);
    hpSprite.sprite.position.set(0, 0.15, BARREL_RADIUS + 0.25);
    root.add(hpSprite.sprite);
    const mount = buildRewardPickupModel(info.model);
    mount.position.set(0, BARREL_RADIUS + 1.05, 0);
    root.add(mount);
    const label = makeLabel(info.label, gold ? '#ffd84d' : '#ffffff', 0.8);
    label.sprite.position.set(0, BARREL_RADIUS + 2.15, 0);
    root.add(label.sprite);

    const z = -T.spawnDistance;
    root.position.set(RIGHT_X, rampY(z) + BARREL_RADIUS, z);
    this.stage.scene.add(root);
    this.barrels.push({ root, spin, mount, hpSprite, label, z, hp, reward });
  }

  // -- squad ----------------------------------------------------------------

  private gain(n: number): void {
    this.squad += n;
    const { stage } = this;
    stage.popup(this.squadX, 1.8, SQUAD_Z, `+${n}`, '#5ff0ff');
    stage.sfx.chime();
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
    stage.sfx.hurt();
    stage.shake(0.25 + Math.min(0.6, lost * 0.04));
    this.fx.burst(this.squadX, 0.7, SQUAD_Z - 0.4, 0xff5a3a, 5 + Math.min(12, lost), 4);
  }

  private refreshMuzzles(visible: number): void {
    if (visible === this.muzzlesFor) return;
    this.muzzlesFor = visible;
    const order = Array.from({ length: visible }, (_, i) => i);
    order.sort((a, b) => this.slots[a].oz - this.slots[b].oz || Math.abs(this.slots[a].ox) - Math.abs(this.slots[b].ox));
    this.muzzles = order.slice(0, Math.min(visible, Math.round(T.maxMuzzles), this.muzzleTimer.length));
    this.halfWidth = 0.3;
    for (let i = 0; i < visible; i++) this.halfWidth = Math.max(this.halfWidth, Math.abs(this.slots[i].ox) * TROOPER_SCALE + 0.3);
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
    const last = --this.raiders;
    this.rx[i] = this.rx[last];
    this.rz[i] = this.rz[last];
    this.rHp[i] = this.rHp[last];
    this.rPhase[i] = this.rPhase[last];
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

  private crackBarrel(b: Barrel): void {
    const { stage } = this;
    const info = REWARD_INFO[b.reward];
    if (b.reward === 'smg') this.smg = true;
    else if (b.reward === 'rocket') this.rocket = true;
    else if (b.reward === 'rifle') this.rifle = true;
    else this.power++;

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
    stage.popup(RIGHT_X, y + 1.5, b.z, info.text, '#ffd84d');
    if (killed) stage.popup(LEFT_X, 1.6, b.z, `BLAST ×${killed}`, '#ff9a3a');
    stage.sfx.boom();
    stage.shake(0.85);
    stage.hitstop(40);
    this.discard(b.root);
  }

  // -- simulation -----------------------------------------------------------

  update(dt: number): void {
    const { stage } = this;
    if (stage.isEnded) {
      stage.consumeDrag();
      return;
    }

    // Spawns; a cleared bridge pulls the next wave forward
    this.clock += dt;
    const fieldClear = !this.raiders && !this.juggernauts.length && !this.barrels.length && !this.gates.length;
    const upcoming = this.events[this.nextEvent];
    if (fieldClear && upcoming && upcoming.wave > this.wave) this.clock = Math.max(this.clock, upcoming.time - 1.2);
    while (this.nextEvent < this.events.length && this.events[this.nextEvent].time <= this.clock) {
      const event = this.events[this.nextEvent++];
      if (event.wave !== this.wave) {
        this.wave = event.wave;
        stage.popup(0, 3, -8, `WAVE ${this.wave + 1}`, '#ffffff');
      }
      event.run();
    }

    // Squad: relative drag + keys
    const visible = Math.min(VISIBLE_CAP, this.squad);
    this.refreshMuzzles(visible);
    const before = this.squadX;
    const reach = Math.max(0.2, LANE_HALF - 0.15 - this.halfWidth);
    this.squadX += stage.consumeDrag() * T.dragWidths * LANE_HALF * 2 + stage.keyAxis * T.keySpeed * dt;
    this.squadX = THREE.MathUtils.clamp(this.squadX, -reach, reach);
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
      this.fx.muzzle(x, 0.62 * TROOPER_SCALE, SQUAD_Z + slot.oz * TROOPER_SCALE - 0.45, rocket ? 0xff8a30 : undefined, rocket);
      fired = true;
    }
    if (fired) stage.sfx.shot();

    this.stepBullets(dt);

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
        stage.sfx.thud();
      }
      this.discard(g.visual.root);
      this.gates.splice(i, 1);
    }

    for (let i = this.raiders - 1; i >= 0; i--) {
      const z = this.rz[i];
      if (z < -0.45) this.rz[i] = z + T.hordeSpeed * dt;
      // Past the curb the horde closes on the squad wherever it stands
      if (z > -RAMP_START - 1) {
        const dx = this.squadX - this.rx[i];
        const slide = (z < -0.45 ? 2.6 : 5.5) * dt;
        this.rx[i] += Math.abs(dx) < slide ? dx : Math.sign(dx) * slide;
        if (this.rz[i] >= -0.45 && Math.abs(dx) < this.halfWidth + 0.35) {
          this.killRaider(i, true);
          this.lose(1, '');
        }
      }
    }

    for (let i = this.juggernauts.length - 1; i >= 0; i--) {
      const j = this.juggernauts[i];
      j.z += T.juggernautSpeed * dt;
      j.flash -= dt;
      if (j.z > -RAMP_START - 1) {
        const dx = this.squadX - j.x;
        j.x += Math.sign(dx) * Math.min(Math.abs(dx), 2 * dt);
      }
      const dead = j.hp <= 0;
      if (!dead && j.z < -1.4) continue;
      if (dead) {
        this.fx.burst(j.x, 2.2, j.z, 0xff5a3a, 26, 8);
        stage.popup(j.x, 4, j.z, 'DOWN', '#ffd84d');
        stage.sfx.boom();
        stage.shake(0.5);
        stage.hitstop(40);
      } else {
        this.fx.burst(j.x, 1.5, j.z, 0xff3a2a, 24, 8);
        stage.sfx.boom();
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
        b.label.dispose();
        this.barrels.splice(i, 1);
        continue;
      }
      b.z += T.barrelSpeed * dt;
      b.root.position.set(RIGHT_X, rampY(b.z) + BARREL_RADIUS, b.z);
      b.spin.rotation.x += (T.barrelSpeed / BARREL_RADIUS) * dt;
      b.mount.rotation.y += dt * 1.6;
      if (b.z < -0.9) continue;
      // An uncracked barrel flattens whoever is standing in the right lane
      if (this.squadX + this.halfWidth > 0.2) {
        this.lose(Math.max(1, Math.ceil(this.squad * T.barrelCrush)), 'crushed');
        stage.sfx.thud();
      } else stage.popup(RIGHT_X, 1.6, 0, 'DODGED', '#ffffff');
      this.fx.burst(RIGHT_X, 0.8, -0.6, 0xc08a4a, 16, 6);
      b.label.dispose();
      this.discard(b.root);
      this.barrels.splice(i, 1);
    }

    // Result
    if (this.squad <= 0) {
      stage.end(false, 'DEFEAT', `Overrun in wave ${this.wave + 1} of ${WAVES.length}`);
    } else if (this.nextEvent >= this.events.length && !this.raiders && !this.juggernauts.length && !this.barrels.length && !this.gates.length) {
      stage.end(true, 'VICTORY', `Bridge held with <b>${this.squad}</b> troopers`);
    }

    stage.setCount(this.squad);
    const guns = [this.smg && 'SMG', this.rocket && 'ROCKET', this.rifle && 'RIFLE', this.power > 0 && `POWER×${this.power}`].filter(Boolean);
    stage.setStatus(`Wave ${this.wave + 1}/${WAVES.length} · ${WAVES[this.wave].name} · <b>${guns.length ? guns.join(' + ') : 'CARBINE'}</b>`);
  }

  private stepBullets(dt: number): void {
    const { stage } = this;
    const travel = T.bulletSpeed * dt;
    for (let i = this.bullets - 1; i >= 0; i--) {
      const x = this.bx[i];
      const z0 = this.bz[i];
      const z1 = z0 - travel;
      const damage = this.bDamage[i];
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
        for (let j = 0; j < this.juggernauts.length; j++) {
          const jug = this.juggernauts[j];
          if (jug.hp <= 0 || Math.abs(x - jug.x) > JUGGERNAUT_HALF) continue;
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

      if (kind < 0) {
        this.bz[i] = z1;
        if (z1 < -T.spawnDistance - 8) this.removeBullet(i);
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
            stage.sfx.clash((value - gate.start) * (20 / Math.max(1, gate.max - gate.start)));
          }
          if (value >= gate.max) {
            stage.popup(LEFT_X, 3.2, gate.z, 'MAX', '#5ff0ff');
            stage.sfx.chime();
          }
        }
        pierces = false;
      } else if (kind === 1) {
        this.hurtJuggernaut(this.juggernauts[index], damage * (this.rifle ? 1 : 1 - T.shieldBlock));
        if (Math.random() < 0.3) this.fx.burst(x, 1.4, hitZ, this.rifle ? 0xfff0a0 : 0x9aa4b8, 3, 2.5);
      } else if (kind === 2) {
        this.rHp[index] -= damage;
        if (this.rHp[index] <= 0) this.killRaider(index, true);
      } else {
        const barrel = this.barrels[index];
        barrel.hp -= damage;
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
    this.squadLabel.sprite.visible = this.squad > 0;
    this.squadLabel.set(String(this.squad));
    this.squadLabel.sprite.position.set(this.squadX, 2.1, SQUAD_Z + 0.9);

    // Raiders
    d.scale.setScalar(1);
    for (let i = 0; i < this.raiders; i++) {
      const w = time * 9.5 + this.rPhase[i];
      const swing = Math.sin(w) * 0.72;
      const y = SOLDIER_HIP_Y + Math.abs(Math.cos(w)) * 0.05;
      d.position.set(this.rx[i], y, this.rz[i]);
      d.rotation.set(0.15, swing * 0.12, swing * 0.06);
      d.updateMatrix();
      this.raiderBodies.setMatrixAt(i, d.matrix);
      d.position.set(this.rx[i] - SOLDIER_LEG_X, y, this.rz[i]);
      d.rotation.set(swing, 0, 0);
      d.updateMatrix();
      this.raiderLegs.setMatrixAt(i * 2, d.matrix);
      d.position.set(this.rx[i] + SOLDIER_LEG_X, y, this.rz[i]);
      d.rotation.set(-swing, 0, 0);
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
    flushSpriteRedraws(performance.now());

    const cx = this.squadX * 0.16;
    stage.setCamera(cx, 13.5, 12.5, cx, 0.8, -11);
  }
}

async function boot(): Promise<void> {
  const stage = new Stage({
    title: 'Split-Lane Barrel Ramp',
    background: 0x0d2119,
    fogDensity: 0.013,
    horizontalFov: 34,
    sky: 0xe6fff0,
    ground: 0x1f7a4a,
    sunIntensity: 1.5,
  });
  // Juggernaut and weapon models are optional: the procedural fallbacks appear if they are slow
  await Promise.all([preloadModels(2500), detailTexturesReady(1200)]);
  const game = new RampGame(stage);
  // `?debug=1`: poke at the run from the console
  if (stage.debug) (window as unknown as { __proto?: unknown }).__proto = game;
  stage.start(game);
}

void boot();
