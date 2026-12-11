import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FxSprites } from '../game/fxSprites';
import { buildCastleFinish, buildGateModel, type GateVisual } from '../game/models';
import { QUALITY, lit, paint } from '../game/perf';
import { createRockTexture, detailTexturesReady } from '../game/textures';
import {
  BLUE_ARMY,
  RED_ARMY,
  Crowd,
  pushOutOfBoulders,
  steerAroundBoulders,
  sunflowerX,
  sunflowerZ,
  type Boulder,
} from './crowd';
import { Stage, makeLabel, mulberry, type Game, type Label } from './kit';

// ---------------------------------------------------------------------------
// Tuning: every number that shapes a run lives in these two tables.
// Distances are metres along the road from the start line (the swarm runs toward -Z).
// ---------------------------------------------------------------------------

const T = {
  startTroops: 30,
  /** Leader advance, m/s. */
  runSpeed: 5.2,
  /** Share of the run speed kept while any soldier is in melee. */
  engagedAdvance: 0.25,
  /** Road widths the leader crosses per screen-width of drag. */
  dragWidths: 1.25,
  keySpeed: 9,
  /** A soldier's top speed when catching up or charging. */
  unitSpeed: 8,
  formationSpacing: 0.32,
  separationRadius: 0.46,
  /** A soldier breaks formation for an enemy cluster whose edge is this close. */
  targetRange: 6,
  aggroRange: 9.5,
  redSpeed: 2.6,
  contactRange: 0.62,
  /** Seconds two soldiers grind before the 1-for-1 trade lands. */
  clashTime: 0.14,
  /** Enemies killed per blue lost when a cluster is hit from two sides. */
  flankBonus: 1.25,
  /** How one-sided the contact directions may be and still count as a flank (0 = surrounded, 1 = one side). */
  flankSpread: 0.6,
  slowMoKills: 10,
  slowMoScale: 0.4,
  /** Seconds between battering hits on the castle gate (each hit spends one soldier). */
  batterInterval: 0.05,
  castleGateHp: 25,
  roadHalf: 5.2,
  plazaHalf: 8.6,
};

interface GateSpec {
  x: number;
  w: number;
  op: 'mul' | 'add';
  v: number;
}
interface Beat {
  at: number;
  note: string;
  /** `dz` > 0 puts the rock that far in front of the beat line (the swarm meets it first). */
  boulders?: Array<{ x: number; r: number; dz?: number }>;
  gates?: GateSpec[];
  clusters?: Array<{ x: number; n: number; dz?: number }>;
}

/** Seven beats, about 60-75 s from 30 troops to the castle gate. */
const CASTLE_AT = 268;
const PLAZA_FROM = CASTLE_AT - 30;
const BEATS: Beat[] = [
  { at: 28, note: 'Pick a gate', boulders: [{ x: 0, r: 0.9, dz: 0.4 }], gates: [{ x: -2.85, w: 4.1, op: 'mul', v: 2 }, { x: 2.85, w: 4.1, op: 'add', v: 20 }] },
  { at: 60, note: 'First clash', clusters: [{ x: 0, n: 24 }] },
  { at: 92, note: 'Straddle the rock', boulders: [{ x: -1.3, r: 1.4, dz: 0.6 }], gates: [{ x: -4.0, w: 2.2, op: 'add', v: 30 }, { x: 2.55, w: 4.6, op: 'mul', v: 2 }] },
  { at: 126, note: 'Two lobes', boulders: [{ x: 0, r: 1.25, dz: 4.5 }], clusters: [{ x: -3.1, n: 22 }, { x: 3.1, n: 30 }] },
  { at: 160, note: 'Greed gate', boulders: [{ x: -1.7, r: 1.2, dz: 0.5 }], gates: [{ x: -3.9, w: 2.4, op: 'mul', v: 3 }, { x: 1.85, w: 5.4, op: 'mul', v: 2 }] },
  { at: 196, note: 'Wrap and flank', boulders: [{ x: 0, r: 1.7, dz: 4.2 }], clusters: [{ x: 0, n: 70 }] },
  { at: 232, note: 'Last muster', boulders: [{ x: 0, r: 1.0, dz: 0.4 }], gates: [{ x: -2.85, w: 4.1, op: 'add', v: 40 }, { x: 2.85, w: 4.1, op: 'mul', v: 2 }] },
];
/** Castle garrison: three clusters on the plaza in front of the gate. */
const GARRISON: Array<{ x: number; n: number; dz: number }> = [
  { x: -5.2, n: 28, dz: 9 },
  { x: 0, n: 40, dz: 11.5 },
  { x: 5.2, n: 28, dz: 9 },
];

const BLUE_CAP = QUALITY.mobile ? 300 : 450;
const RED_CAP = 420;
const TREE_COUNT = 300;
const DOOR_HALF = 1.55;
const WALL_STANDOFF = 0.45;
const RED_SPACING = 0.4;

// ---------------------------------------------------------------------------
// Procedural ground
// ---------------------------------------------------------------------------

function speckle(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count: number, colors: string[], min: number, max: number): void {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const r = min + rand() * (max - min);
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, r, r * (0.6 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function dirtRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry(11);
  const base = ctx.createLinearGradient(0, 0, 256, 0);
  base.addColorStop(0, '#6f5a3a');
  base.addColorStop(0.12, '#a5855a');
  base.addColorStop(0.5, '#b8966a');
  base.addColorStop(0.88, '#a5855a');
  base.addColorStop(1, '#6f5a3a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 512);
  speckle(ctx, 256, 512, rand, 900, ['rgba(70,52,30,0.16)', 'rgba(214,184,138,0.16)', 'rgba(120,96,62,0.2)'], 1, 5);
  // Two cart ruts
  for (const x of [88, 168]) {
    const rut = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    rut.addColorStop(0, 'rgba(60,44,26,0)');
    rut.addColorStop(0.5, 'rgba(60,44,26,0.3)');
    rut.addColorStop(1, 'rgba(60,44,26,0)');
    ctx.fillStyle = rut;
    ctx.fillRect(x - 14, 0, 28, 512);
  }
  speckle(ctx, 256, 512, rand, 70, ['#8f8676', '#746c5e', '#a59c8b'], 1.5, 4);
  // Grass creeping in from both verges
  for (let i = 0; i < 260; i++) {
    const side = rand() < 0.5 ? 0 : 1;
    const x = side ? 256 - rand() * rand() * 30 : rand() * rand() * 30;
    ctx.fillStyle = rand() < 0.5 ? '#4f8a3a' : '#3f7430';
    ctx.fillRect(x, rand() * 512, 2 + rand() * 3, 3 + rand() * 6);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function grassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry(23);
  ctx.fillStyle = '#4c8a38';
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 256, rand, 500, ['rgba(92,160,62,0.35)', 'rgba(44,104,40,0.35)', 'rgba(130,180,70,0.22)'], 2, 9);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(160,210,90,0.5)' : 'rgba(34,84,34,0.5)';
    ctx.fillRect(rand() * 256, rand() * 256, 1.5, 3 + rand() * 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function pineGeometry(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.CylinderGeometry(0.16, 0.24, 1.1, 5).translate(0, 0.55, 0), 0x5b4027),
    paint(new THREE.ConeGeometry(1.15, 1.9, 7).translate(0, 1.85, 0), 0x2f6b3a),
    paint(new THREE.ConeGeometry(0.9, 1.6, 7).translate(0, 2.8, 0), 0x3a7d44),
    paint(new THREE.ConeGeometry(0.6, 1.3, 7).translate(0, 3.65, 0), 0x4a9152),
  ];
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged;
}

// ---------------------------------------------------------------------------
// Run state
// ---------------------------------------------------------------------------

interface Cluster {
  x: number;
  z: number;
  garrison: boolean;
  /** Live soldiers and their centroid, refreshed every step. */
  n: number;
  cx: number;
  cz: number;
  radius: number;
  aggro: boolean;
  /** Nearest blue soldier seen this step. */
  nearX: number;
  nearZ: number;
  nearD: number;
  /** Decayed sum of contact directions (centroid -> attacker) and contact count: the flank test. */
  fx: number;
  fz: number;
  fc: number;
  flanked: number;
  flankShown: boolean;
  label: Label;
}

interface Gate extends GateSpec {
  z: number;
  bit: number;
  used: boolean;
  visual: GateVisual;
}

class ForestGame implements Game {
  private blue = new Crowd(BLUE_CAP, BLUE_ARMY, 1.25);
  private red = new Crowd(RED_CAP, RED_ARMY, 1.25);
  private blueDead = new Uint8Array(BLUE_CAP);
  private redDead = new Uint8Array(RED_CAP);
  private fx = new FxSprites();
  private boulders: Boulder[] = [];
  private gates: Gate[] = [];
  private clusters: Cluster[] = [];
  private squadLabel = makeLabel('30', '#7fd0ff', 1.5);
  private doorLabel = makeLabel('', '#ffd84d', 1.7);
  private door!: THREE.Mesh;

  private leaderX = 0;
  private leaderD = 0;
  private engaged = 0;
  private clashStep = 0;
  private clashQuiet = 0;
  private doorHp = 0;
  private batterCooldown = 0;
  private won = false;
  private camWide = 0;
  private v = { x: 0, z: 0 };
  private sep = { x: 0, z: 0 };
  private pos = { x: 0, z: 0 };

  constructor(private stage: Stage) {
    this.buildScenery();
    stage.scene.add(this.blue.mesh, this.red.mesh, this.fx.group, this.squadLabel.sprite);
    stage.tune(T);
    this.reset();
  }

  // -- scenery (built once) -------------------------------------------------

  private buildScenery(): void {
    const scene = this.stage.scene;
    const length = CASTLE_AT + 70;
    const midZ = -(length / 2 - 25);

    const grass = grassTexture();
    grass.repeat.set(40, length / 4);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, length + 60), lit({ map: grass, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, midZ);
    ground.receiveShadow = true;
    scene.add(ground);

    const dirt = dirtRoadTexture();
    dirt.repeat.set(1, length / 14);
    const roadMat = lit({ map: dirt, roughness: 1 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(T.roadHalf * 2 + 1, length), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, midZ);
    road.receiveShadow = true;
    scene.add(road);

    // The road opens into a plaza in front of the castle
    const plazaTex = dirtRoadTexture();
    plazaTex.repeat.set(1, 3);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(T.plazaHalf * 2 + 1.2, 34), lit({ map: plazaTex, roughness: 1 }));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.012, -(PLAZA_FROM + 15));
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Gameplay boulders + gates from the pacing table
    const rockMat = lit({ map: createRockTexture('canyon'), flatShading: true, roughness: 0.95 });
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const rand = mulberry(7);
    let bit = 1;
    for (const beat of BEATS) {
      for (const b of beat.boulders ?? []) {
        const z = -(beat.at - (b.dz ?? 0));
        this.boulders.push({ x: b.x, z, r: b.r });
        const rock = new THREE.Mesh(rockGeo, rockMat);
        rock.scale.set(b.r * 1.08, b.r * 0.95, b.r * 1.08);
        rock.position.set(b.x, b.r * 0.42, z);
        rock.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
        rock.castShadow = QUALITY.shadows;
        rock.receiveShadow = true;
        scene.add(rock);
      }
      for (const g of beat.gates ?? []) {
        const visual = buildGateModel(g.op, g.v, g.w);
        visual.root.position.set(g.x, 0, -beat.at);
        scene.add(visual.root);
        this.gates.push({ ...g, z: -beat.at, bit, used: false, visual });
        bit <<= 1;
      }
      for (const c of beat.clusters ?? []) this.addCluster(c.x, -(beat.at + (c.dz ?? 0)), false);
    }
    for (const c of GARRISON) this.addCluster(c.x, -(CASTLE_AT - c.dz), true);

    // Verge rocks (decoration only)
    const decoCount = 46;
    const deco = new THREE.InstancedMesh(rockGeo, rockMat, decoCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < decoCount; i++) {
      const side = rand() < 0.5 ? -1 : 1;
      const d = rand() * (length - 10) - 14;
      const edge = (d > PLAZA_FROM - 2 ? T.plazaHalf : T.roadHalf) + 1.2;
      const s = 0.45 + rand() * 1.1;
      dummy.position.set(side * (edge + rand() * 7), s * 0.3, -d);
      dummy.scale.set(s, s * (0.6 + rand() * 0.5), s);
      dummy.rotation.set(rand(), rand() * 6.28, rand());
      dummy.updateMatrix();
      deco.setMatrixAt(i, dummy.matrix);
    }
    deco.castShadow = QUALITY.shadows;
    deco.receiveShadow = true;
    scene.add(deco);

    // Pines: one instanced draw
    const pines = new THREE.InstancedMesh(pineGeometry(), lit({ vertexColors: true, flatShading: true, roughness: 0.95 }), TREE_COUNT);
    const tint = new THREE.Color();
    dummy.rotation.set(0, 0, 0);
    for (let i = 0; i < TREE_COUNT; i++) {
      const side = i % 2 ? -1 : 1;
      const d = rand() * (length + 20) - 22;
      const nearCastle = d > PLAZA_FROM - 3 && d < CASTLE_AT + 4;
      const edge = (nearCastle ? T.plazaHalf : T.roadHalf) + 1.9;
      // Dense along the verge, thinning toward the horizon
      const out = edge + Math.pow(rand(), 1.6) * 30;
      const s = 0.85 + rand() * 0.95;
      dummy.position.set(side * out, 0, -d);
      dummy.scale.set(s, s * (0.9 + rand() * 0.4), s);
      dummy.rotation.y = rand() * Math.PI * 2;
      dummy.updateMatrix();
      pines.setMatrixAt(i, dummy.matrix);
      pines.setColorAt(i, tint.setHSL(0.31 + rand() * 0.05, 0.25, 0.42 + rand() * 0.2));
    }
    pines.castShadow = QUALITY.shadows;
    scene.add(pines);

    // Castle: finish gate from the main game, a curtain wall and a wooden door to batter down
    const castleZ = -CASTLE_AT;
    const castle = buildCastleFinish(6.4, 'canyon');
    castle.position.set(0, 0, castleZ);
    scene.add(castle);
    const stone = lit({ color: 0x69645c, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(22, 4.6, 1.4), stone);
      wall.position.set(side * 15.4, 2.3, castleZ);
      wall.castShadow = QUALITY.shadows;
      scene.add(wall);
    }
    this.door = new THREE.Mesh(
      new THREE.BoxGeometry(3.7, 4.3, 0.5),
      lit({ color: 0x7a4a22, roughness: 0.8, emissive: 0x2a1405, emissiveIntensity: 0.4 })
    );
    this.door.position.set(0, 2.15, castleZ + 0.2);
    scene.add(this.door);
    this.doorLabel.sprite.position.set(0, 3.1, castleZ + 1.1);
    scene.add(this.doorLabel.sprite);
  }

  private addCluster(x: number, z: number, garrison: boolean): void {
    const label = makeLabel('0', '#ffffff', 1.5);
    this.stage.scene.add(label.sprite);
    this.clusters.push({
      x, z, garrison, n: 0, cx: x, cz: z, radius: 1, aggro: false,
      nearX: 0, nearZ: 0, nearD: Infinity, fx: 0, fz: 0, fc: 0, flanked: 0, flankShown: false, label,
    });
  }

  // -- run ------------------------------------------------------------------

  reset(): void {
    this.blue.clear();
    this.red.clear();
    this.fx.reset();
    this.leaderX = 0;
    this.leaderD = 0;
    this.engaged = 0;
    this.clashStep = 0;
    this.doorHp = Math.round(T.castleGateHp);
    this.batterCooldown = 0;
    this.won = false;
    this.camWide = 0;
    this.door.visible = true;
    this.doorLabel.sprite.visible = true;
    for (let i = 0; i < Math.round(T.startTroops); i++) {
      this.blue.add(sunflowerX(i, T.formationSpacing), sunflowerZ(i, T.formationSpacing), Math.PI, 0);
    }
    const specs = [...BEATS.flatMap((b) => b.clusters ?? []), ...GARRISON];
    this.clusters.forEach((c, id) => {
      c.aggro = false;
      c.fx = c.fz = c.fc = c.flanked = 0;
      c.flankShown = false;
      c.label.sprite.visible = true;
      for (let i = 0; i < specs[id].n; i++) this.red.add(c.x + sunflowerX(i, RED_SPACING), c.z + sunflowerZ(i, RED_SPACING), 0, id);
    });
    for (const g of this.gates) {
      g.used = false;
      g.visual.root.visible = true;
    }
  }

  private halfWidth(d: number): number {
    return d > PLAZA_FROM ? T.plazaHalf : T.roadHalf;
  }

  update(dt: number): void {
    const { stage, blue, red } = this;
    const castleZ = -CASTLE_AT;

    // Leader: relative drag + keys, always advancing (slowed while the swarm fights)
    const half = this.halfWidth(this.leaderD);
    this.leaderX += stage.consumeDrag() * T.dragWidths * half * 2 + stage.keyAxis * T.keySpeed * dt;
    this.leaderX = THREE.MathUtils.clamp(this.leaderX, -(half - 0.7), half - 0.7);
    if (this.won) this.leaderX *= 1 - Math.min(1, dt * 4);
    const advance = T.runSpeed * (this.engaged > 0 ? T.engagedAdvance : 1);
    this.engaged -= dt;
    const stopAt = this.won ? CASTLE_AT + 9 : CASTLE_AT - 3.2;
    this.leaderD = Math.min(stopAt, this.leaderD + advance * dt);
    const leaderZ = -this.leaderD;
    const holding = this.leaderD >= stopAt;

    // Cluster centroids
    for (const c of this.clusters) {
      c.n = 0;
      c.cx = 0;
      c.cz = 0;
      c.nearD = Infinity;
    }
    for (let i = 0; i < red.count; i++) {
      const c = this.clusters[red.tag[i]];
      c.n++;
      c.cx += red.x[i];
      c.cz += red.z[i];
    }
    let garrisonLeft = 0;
    for (const c of this.clusters) {
      if (!c.n) continue;
      c.cx /= c.n;
      c.cz /= c.n;
      c.radius = RED_SPACING * Math.sqrt(c.n) + 0.3;
      if (c.garrison) garrisonLeft += c.n;
      // Sampled nearest blue: wakes the cluster and gives its soldiers somewhere to charge
      for (let i = 0; i < blue.count; i += 3) {
        const d = Math.hypot(blue.x[i] - c.cx, blue.z[i] - c.cz);
        if (d < c.nearD) {
          c.nearD = d;
          c.nearX = blue.x[i];
          c.nearZ = blue.z[i];
        }
      }
      if (c.nearD < T.aggroRange + c.radius) c.aggro = true;
      c.fx *= 0.92;
      c.fz *= 0.92;
      c.fc *= 0.92;
      c.flanked -= dt;
    }

    blue.rebuildHash();
    red.rebuildHash();

    // ---- Blue soldiers ----
    const follow = Math.min(1, dt * 12);
    const doorOpen = this.doorHp <= 0;
    const siege = !doorOpen && garrisonLeft === 0 && this.leaderD > CASTLE_AT - 16;
    const v = this.v;
    const pos = this.pos;
    for (let i = 0; i < blue.count; i++) {
      const x = blue.x[i];
      const z = blue.z[i];
      let tx = this.leaderX + sunflowerX(i, T.formationSpacing);
      let tz = leaderZ + sunflowerZ(i, T.formationSpacing);
      let feed = holding ? 0 : -advance;

      if (siege) {
        tx = THREE.MathUtils.clamp(x, -DOOR_HALF + 0.3, DOOR_HALF - 0.3);
        tz = castleZ + WALL_STANDOFF;
        feed = 0;
      } else if (this.won) {
        // Victory lap: funnel through the broken doorway
        if (z > castleZ - 1) tx = THREE.MathUtils.clamp(tx, -DOOR_HALF + 0.4, DOOR_HALF - 0.4);
      } else {
        // Enemy-contact targeting: each soldier charges the cluster nearest to it, so a swarm
        // facing two clusters splits into two lobes on its own
        let best: Cluster | null = null;
        let bestD = T.targetRange;
        for (const c of this.clusters) {
          if (!c.n) continue;
          const d = Math.hypot(c.cx - x, c.cz - z) - c.radius;
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        if (best) {
          const j = red.hash.nearest(x, z, 2.4);
          tx = j >= 0 ? red.x[j] : best.cx;
          tz = j >= 0 ? red.z[j] : best.cz;
          feed = 0;
        }
      }

      v.x = (tx - x) * 6;
      v.z = (tz - z) * 6 + feed;
      const speed = Math.hypot(v.x, v.z);
      if (speed > T.unitSpeed) {
        v.x *= T.unitSpeed / speed;
        v.z *= T.unitSpeed / speed;
      }
      steerAroundBoulders(x, z, v, this.boulders, i & 1 ? 1 : -1);
      blue.vx[i] += (v.x - blue.vx[i]) * follow;
      blue.vz[i] += (v.z - blue.vz[i]) * follow;

      blue.hash.separation(i, T.separationRadius, this.sep);
      pos.x = x + blue.vx[i] * dt + this.sep.x * 0.7;
      pos.z = z + blue.vz[i] * dt + this.sep.z * 0.7;
      pushOutOfBoulders(pos, this.boulders);
      const d = -pos.z;
      const edge = this.halfWidth(d) - 0.25;
      pos.x = THREE.MathUtils.clamp(pos.x, -edge, edge);
      // Castle wall: only the doorway opens, and only once the door is down
      if (pos.z < castleZ + WALL_STANDOFF && (!doorOpen || Math.abs(pos.x) > DOOR_HALF)) {
        if (z >= castleZ + WALL_STANDOFF || !doorOpen) pos.z = castleZ + WALL_STANDOFF;
        else pos.x = THREE.MathUtils.clamp(pos.x, -DOOR_HALF, DOOR_HALF);
      }
      blue.x[i] = pos.x;
      blue.z[i] = pos.z;

      // Gates. Multiply pays per soldier (a swarm straddling a rock blends both gates);
      // add pays once, to the first soldier through.
      let mask = blue.tag[i];
      let clones = 0;
      let bonus = 0;
      for (const g of this.gates) {
        if (mask & g.bit || pos.z > g.z) continue;
        mask |= g.bit;
        if (g.used || Math.abs(pos.x - g.x) > g.w / 2) continue;
        if (g.op === 'mul') clones += g.v - 1;
        else {
          bonus += g.v;
          g.used = true;
          g.visual.root.visible = false;
          stage.popup(g.x, 2.4, g.z, `+${g.v}`, '#7fd0ff');
          stage.sfx.chime();
          this.fx.burst(g.x, 1.4, g.z, 0x4fc3ff, 14, 5);
        }
      }
      if (mask !== blue.tag[i]) {
        blue.tag[i] = mask;
        if (clones > 0) {
          stage.sfx.chime();
          if (i % 6 === 0) stage.popup(pos.x, 1.6, pos.z, `×${clones + 1}`, '#7fd0ff');
        }
        for (let k = 0; k < clones + bonus; k++) {
          const spread = k < clones ? 0.25 : 1.4;
          blue.add(pos.x + (Math.random() - 0.5) * spread, pos.z - Math.random() * spread, Math.PI, mask);
        }
      }
    }

    // ---- Red soldiers ----
    for (let i = 0; i < red.count; i++) {
      const c = this.clusters[red.tag[i]];
      if (!c.aggro || this.won) {
        red.vx[i] = 0;
        red.vz[i] = 0;
        continue;
      }
      const x = red.x[i];
      const z = red.z[i];
      const j = blue.hash.nearest(x, z, 3);
      const tx = j >= 0 ? blue.x[j] : c.nearX;
      const tz = j >= 0 ? blue.z[j] : c.nearZ;
      const dist = Math.hypot(tx - x, tz - z) || 1;
      const sp = dist < T.contactRange * 0.8 ? 0 : T.redSpeed;
      red.vx[i] += (((tx - x) / dist) * sp - red.vx[i]) * follow;
      red.vz[i] += (((tz - z) / dist) * sp - red.vz[i]) * follow;
      red.hash.separation(i, T.separationRadius, this.sep);
      pos.x = x + red.vx[i] * dt + this.sep.x * 0.7;
      pos.z = z + red.vz[i] * dt + this.sep.z * 0.7;
      pushOutOfBoulders(pos, this.boulders);
      const edge = this.halfWidth(-pos.z) - 0.25;
      red.x[i] = THREE.MathUtils.clamp(pos.x, -edge, edge);
      red.z[i] = Math.max(castleZ + WALL_STANDOFF, pos.z);
    }

    // ---- Melee: 1-for-1 on the front line ----
    let kills = 0;
    const alive = (j: number) => !this.blueDead[j];
    for (let i = 0; i < red.count && !this.won; i++) {
      const j = blue.hash.nearest(red.x[i], red.z[i], T.contactRange, alive);
      if (j < 0) {
        red.timer[i] = Math.max(0, red.timer[i] - dt);
        continue;
      }
      this.engaged = 0.3;
      const c = this.clusters[red.tag[i]];
      c.aggro = true;
      const dx = blue.x[j] - c.cx;
      const dz = blue.z[j] - c.cz;
      const dl = Math.hypot(dx, dz) || 1;
      c.fx += dx / dl;
      c.fz += dz / dl;
      c.fc += 1;
      red.timer[i] += dt;
      if (red.timer[i] < T.clashTime) continue;
      this.redDead[i] = 1;
      // Flanked clusters trade badly: only 1 blue falls per `flankBonus` reds
      if (!(c.flanked > 0 && Math.random() > 1 / T.flankBonus)) this.blueDead[j] = 1;
      kills++;
      if (kills <= 3) this.fx.burst((red.x[i] + blue.x[j]) / 2, 0.6, (red.z[i] + blue.z[j]) / 2, 0xff8a2a, 4, 3.2);
    }
    for (const c of this.clusters) {
      if (c.fc >= 5 && Math.hypot(c.fx, c.fz) / c.fc < T.flankSpread) {
        c.flanked = 0.45;
        if (!c.flankShown && c.n > 3) {
          c.flankShown = true;
          stage.popup(c.cx, 2.6, c.cz, `FLANK ×${T.flankBonus}`, '#ffd84d');
          stage.sfx.chime();
        }
      }
    }
    for (let i = red.count - 1; i >= 0; i--) {
      if (!this.redDead[i]) continue;
      this.redDead[i] = 0;
      red.remove(i);
    }
    for (let i = blue.count - 1; i >= 0; i--) {
      if (!this.blueDead[i]) continue;
      this.blueDead[i] = 0;
      blue.remove(i);
    }
    if (kills) {
      this.clashQuiet = 0;
      this.clashStep += kills * 0.35;
      stage.sfx.clash(this.clashStep);
      stage.shake(0.05 + Math.min(0.12, kills * 0.03));
    } else {
      this.clashQuiet += dt;
      if (this.clashQuiet > 0.7) this.clashStep = 0;
    }
    garrisonLeft = 0;
    for (let i = 0; i < red.count; i++) if (this.clusters[red.tag[i]].garrison) garrisonLeft++;

    // ---- Castle gate: every battering hit spends one soldier ----
    this.batterCooldown -= dt;
    if (siege && this.batterCooldown <= 0) {
      for (let i = 0; i < blue.count; i++) {
        if (blue.z[i] > castleZ + WALL_STANDOFF + 0.25 || Math.abs(blue.x[i]) > DOOR_HALF) continue;
        this.fx.burst(blue.x[i], 0.9, castleZ + 0.6, 0xffb347, 5, 3.5);
        blue.remove(i);
        this.doorHp--;
        this.batterCooldown = T.batterInterval;
        this.engaged = 0.3;
        stage.sfx.thud();
        stage.shake(0.1);
        break;
      }
    }

    // ---- Slow-mo on the last kills, then the result ----
    const finaleLeft = garrisonLeft + Math.max(0, this.doorHp);
    const finale = this.leaderD > PLAZA_FROM && finaleLeft > 0 && finaleLeft <= T.slowMoKills && this.engaged > 0;
    if (!stage.isEnded) stage.timeScale = finale ? T.slowMoScale : 1;

    if (!this.won && this.doorHp <= 0) {
      this.won = true;
      this.door.visible = false;
      this.doorLabel.sprite.visible = false;
      this.fx.burst(0, 2, castleZ + 0.4, 0xffd84d, 26, 8);
      stage.sfx.boom();
      stage.shake(0.9);
      stage.hitstop(40);
      stage.end(true, 'VICTORY', `The gate is down with <b>${blue.count}</b> soldiers standing`);
    } else if (!this.won && blue.count === 0 && !stage.isEnded) {
      stage.end(false, 'DEFEAT', `The swarm fell ${Math.round(this.leaderD)} m down the road`);
    }

    // ---- HUD ----
    stage.setCount(blue.count);
    let beat = 0;
    while (beat < BEATS.length - 1 && this.leaderD > BEATS[beat].at + 8) beat++;
    const atCastle = this.leaderD > BEATS[BEATS.length - 1].at + 8;
    stage.setStatus(
      atCastle
        ? `Castle · garrison <b>${garrisonLeft}</b> · gate <b>${Math.max(0, this.doorHp)}</b>`
        : `Beat ${beat + 1}/${BEATS.length} · ${BEATS[beat].note}${blue.count >= BLUE_CAP ? ' · <b>MAX</b>' : ''}`
    );
  }

  frame(dt: number): void {
    const { stage, blue, red } = this;
    blue.sync(stage.time, dt, Math.PI);
    red.sync(stage.time, dt, 0);

    // Count over the swarm
    let sx = 0;
    let sz = 0;
    for (let i = 0; i < blue.count; i++) {
      sx += blue.x[i];
      sz += blue.z[i];
    }
    this.squadLabel.sprite.visible = blue.count > 0;
    if (blue.count) {
      this.squadLabel.set(String(blue.count));
      this.squadLabel.sprite.position.set(sx / blue.count, 2.5, sz / blue.count);
    }
    // Readable risk: white when the swarm outnumbers a cluster, red when the cluster is stronger
    for (const c of this.clusters) {
      c.label.sprite.visible = c.n > 0;
      if (!c.n) continue;
      c.label.set(String(c.n), c.flanked > 0 ? '#ffd84d' : blue.count > c.n ? '#ffffff' : '#ff4a3a');
      c.label.sprite.position.set(c.cx, 2.6, c.cz);
    }
    this.doorLabel.set(`GATE ${Math.max(0, this.doorHp)}`);

    this.fx.update(dt * stage.timeScale, stage.camera, 0, T.plazaHalf);

    // Chase camera; pulls back and up over the plaza so the whole garrison fits
    const wideTarget = this.leaderD > PLAZA_FROM - 6 ? 1 : 0;
    this.camWide += (wideTarget - this.camWide) * Math.min(1, dt * 1.6);
    const cx = this.leaderX * (0.45 - 0.3 * this.camWide);
    const z = -this.leaderD;
    stage.setCamera(cx, 17 + 6.5 * this.camWide, z + 13.5 + 5.5 * this.camWide, cx, 0, z - 6.5 - 1.5 * this.camWide);
  }
}

async function boot(): Promise<void> {
  const stage = new Stage({
    title: 'Forest Swarm Clash',
    background: 0xa9d6ee,
    fogDensity: 0.011,
    horizontalFov: 31,
    sky: 0xfff6dc,
    ground: 0x56703c,
    sunIntensity: 1.75,
  });
  await detailTexturesReady(1200);
  const game = new ForestGame(stage);
  // `?debug=1`: poke at the run from the console
  if (stage.debug) (window as unknown as { __proto?: unknown }).__proto = game;
  stage.start(game);
}

void boot();
