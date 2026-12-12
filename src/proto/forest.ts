import * as THREE from 'three';
import { ForestRun } from './forestRun';
import { forestVerge, forestGate, sunCourt } from './scenery';
import { royalStandard, gateCrown } from '../game/art/regiment';
import { atmosphere } from '../game/art/atmosphere';
import { FxSprites } from '../game/fxSprites';
import { buildCastleFinish, buildGateModel, type GateVisual } from '../game/models';
import { QUALITY, lit } from '../game/perf';
import { createTrooperMaterial, getEquippedTrooperGeometry, getRaiderGeometry, getRaiderMaterials } from '../game/soldiers';
import { createBridgeTexture, createRockTexture, detailTexturesReady } from '../game/textures';
import {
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
  startTroops: 144,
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
  /** `dz` > 0 puts the rock that far in front of the beat line (the swarm meets it first). */
  boulders?: Array<{ x: number; r: number; dz?: number }>;
  gates?: GateSpec[];
  clusters?: Array<{ x: number; n: number; dz?: number }>;
}

/** Advance through the forest, regroup at the gate pairs, then break the castle garrison. */
const CASTLE_AT = 268;
const PLAZA_FROM = CASTLE_AT - 30;
const BEATS: Beat[] = [
  { at: 18, boulders: [{ x: 0.6, r: 1.5 }] },
  { at: 37, clusters: [{ x: 0, n: 36 }] },
  { at: 64, boulders: [{ x: -0.5, r: 1.2, dz: 3.5 }], clusters: [{ x: -3.1, n: 24 }, { x: 3.1, n: 34, dz: 4 }] },
  { at: 104, boulders: [{ x: -0.8, r: 1.2, dz: 2 }], gates: [{ x: -3.4, w: 3, op: 'mul', v: 3 }, { x: 2.45, w: 4.9, op: 'mul', v: 2 }] },
  { at: 123, boulders: [{ x: 0.85, r: 1.25, dz: 2.4 }], gates: [{ x: -2.15, w: 5.1, op: 'add', v: 90 }, { x: 3.4, w: 3, op: 'mul', v: 2 }] },
  { at: 185, boulders: [{ x: 0, r: 1.7, dz: 4.2 }], clusters: [{ x: -2.4, n: 34 }, { x: 2.6, n: 38, dz: 6 }] },
  { at: 224, boulders: [{ x: 0, r: 1.0, dz: 2 }], gates: [{ x: -2.85, w: 4.1, op: 'add', v: 55 }, { x: 2.85, w: 4.1, op: 'mul', v: 2 }] },
];
/** Castle garrison: three clusters on the plaza in front of the gate. */
const GARRISON: Array<{ x: number; n: number; dz: number }> = [
  { x: -5.2, n: 39, dz: 8 },
  { x: 0, n: 57, dz: 16 },
  { x: 5.2, n: 43, dz: 10 },
];

// The start-troop tuning slider goes up to three times the authored value.
const BLUE_CAP = BEATS.reduce((count, beat) => Math.max(count,
  ...(beat.gates ?? []).map(gate => gate.op === 'mul' ? count * gate.v : count + gate.v)), T.startTroops * 3);
const BLUE_DRAW_LIMIT = QUALITY.mobile ? 300 : 450;
const RED_CAP = BEATS.reduce((count, beat) => count + (beat.clusters ?? []).reduce((sum, cluster) => sum + cluster.n, 0),
  GARRISON.reduce((sum, cluster) => sum + cluster.n, 0));
const DOOR_HALF = 1.55;
const WALL_STANDOFF = 0.45;
const RED_SPACING = 0.4;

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
  visual: GateVisual;
}

interface GateRow {
  z: number;
  gates: Gate[];
}

class ForestGame implements Game {
  private blue: Crowd;
  private red = new Crowd(RED_CAP, getRaiderGeometry(), getRaiderMaterials().body);
  private blueDead = new Uint8Array(BLUE_CAP);
  private redDead = new Uint8Array(RED_CAP);
  private fx = new FxSprites();
  private boulders: Boulder[] = [];
  private gateRows: GateRow[] = [];
  private nextGateRow = 0;
  private clusters: Cluster[] = [];
  private course = new ForestRun();
  private doorLabel = makeLabel('', '#ffd84d', 1.7);
  private door!: THREE.Mesh;
  private standard = royalStandard();
  private crest = gateCrown();
  private sparks = atmosphere('canyon', T.roadHalf);

  private leaderX = 0;
  private leaderD = 0;
  private engaged = 0;
  private doorHp = 0;
  private batterCooldown = 0;
  private won = false;
  private camWide = 0;
  private v = { x: 0, z: 0 };
  private sep = { x: 0, z: 0 };
  private pos = { x: 0, z: 0 };

  constructor(private stage: Stage) {
    this.blue = new Crowd(BLUE_CAP, getEquippedTrooperGeometry(stage.settings, QUALITY.mobile), createTrooperMaterial(), BLUE_DRAW_LIMIT);
    stage.followCount(0, 2, 0);
    this.buildScenery();
    stage.scene.add(this.blue.mesh, this.red.mesh, this.fx.group, this.course.root);
    stage.tune(T);
    this.reset();
  }

  // -- scenery (built once) -------------------------------------------------

  private buildScenery(): void {
    const scene = this.stage.scene;
    this.crest.position.set(0, 0.18, 0);
    this.crest.scale.setScalar(0.85);
    this.standard.add(this.crest);
    scene.add(this.standard, this.sparks);
    const length = CASTLE_AT + 70;
    const midZ = -(length / 2 - 25);

    const groundTexture = createRockTexture('canyon');
    groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.repeat.set(28, length / 6);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, length + 60), lit({ map: groundTexture, color: 0x86c48b, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, midZ);
    ground.receiveShadow = true;
    scene.add(ground);

    const deck = createBridgeTexture('canyon');
    deck.repeat.set(1, length / 14);
    const roadMat = lit({ map: deck, color: 0xe1efc9, roughness: 0.88 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(T.roadHalf * 2 + 1, length), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, midZ);
    road.receiveShadow = true;
    scene.add(road);

    // The road opens into a plaza in front of the castle
    const plazaTex = deck.clone();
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
      if (beat.gates) {
        const z = -beat.at;
        const gates = beat.gates.map(gate => {
          const visual = buildGateModel(gate.op, gate.v, gate.w);
          visual.root.position.set(gate.x, 0, z);
          scene.add(visual.root);
          return { ...gate, visual };
        });
        this.gateRows.push({ z, gates });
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

    scene.add(forestVerge(T.roadHalf, T.plazaHalf, PLAZA_FROM, CASTLE_AT, this.boulders));

    // Castle: finish gate from the main game, a curtain wall and a wooden door to batter down
    const castleZ = -CASTLE_AT;
    const castle = buildCastleFinish(6.4, 'canyon');
    castle.position.set(0, 0, castleZ);
    const court = sunCourt();
    court.position.z = castleZ;
    scene.add(castle, court);
    this.door = forestGate();
    this.door.position.set(0, 0, castleZ + 0.2);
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
    this.nextGateRow = 0;
    this.engaged = 0;
    this.doorHp = Math.round(T.castleGateHp);
    this.batterCooldown = 0;
    this.won = false;
    this.camWide = 0;
    this.door.visible = true;
    this.doorLabel.sprite.visible = true;
    for (let i = 0; i < Math.round(T.startTroops); i++) {
      this.blue.add(sunflowerX(i, T.formationSpacing), sunflowerZ(i, T.formationSpacing), Math.PI);
    }
    this.stage.setCount(this.blue.count);
    this.stage.setProgress(0);
    this.course.reset();
    const specs = [...BEATS.flatMap((b) => b.clusters ?? []), ...GARRISON];
    this.clusters.forEach((c, id) => {
      c.aggro = false;
      c.fx = c.fz = c.fc = c.flanked = 0;
      c.flankShown = false;
      c.label.sprite.visible = true;
      for (let i = 0; i < specs[id].n; i++) this.red.add(c.x + sunflowerX(i, RED_SPACING), c.z + sunflowerZ(i, RED_SPACING), 0, id);
    });
    for (const row of this.gateRows) for (const gate of row.gates) gate.visual.root.visible = true;
  }

  private halfWidth(d: number): number {
    return d > PLAZA_FROM ? T.plazaHalf : T.roadHalf;
  }

  private collectGate(): void {
    const row = this.gateRows[this.nextGateRow];
    if (!row || -this.leaderD > row.z || !this.blue.count) return;
    this.nextGateRow++;

    let selected: Gate | undefined;
    let closest = Infinity;
    for (const gate of row.gates) {
      gate.visual.root.visible = false;
      const distance = Math.abs(this.leaderX - gate.x);
      if (distance <= gate.w / 2 + 0.35 && distance < closest) {
        selected = gate;
        closest = distance;
      }
    }
    if (!selected) {
      this.stage.popup(this.leaderX, 2.4, row.z, 'Missed gate');
      return;
    }

    const before = this.blue.count;
    const after = selected.op === 'mul' ? Math.round(before * selected.v) : before + selected.v;
    this.reinforce(after);
    this.stage.popup(this.leaderX, 2.4, row.z, '+' + (this.blue.count - before), '#7fd0ff');
    this.stage.sfx.playGateCue('big', 'latch');
    this.fx.burst(selected.x, 1.4, row.z, 0x4fc3ff, 14, 5);
  }

  private reinforce(after: number) {
    const edge = this.halfWidth(this.leaderD) - 0.25;
    for (let i = this.blue.count; i < Math.min(after, BLUE_CAP); i++) {
      const x = THREE.MathUtils.clamp(this.leaderX + sunflowerX(i, T.formationSpacing), -edge, edge);
      const z = -this.leaderD + sunflowerZ(i, T.formationSpacing);
      this.blue.add(x, z, Math.PI);
    }
    this.blue.rebuildHash();
  }

  private runCourse() {
    const x = this.leaderX, z = -this.leaderD;
    const event = this.course.contact(this.leaderD, x);
    if (!event) return;
    const stage = this.stage;
    if (event === 'crown') {
      this.fx.burst(x, 1.25, z, 0xffd644, 24, 6);
      stage.sfx.playPowerup();
      return;
    }
    if (event === 'smash') {
      const before = this.blue.count;
      this.reinforce(before + 12);
      stage.popup(x, 2.8, z, '+' + (this.blue.count - before), '#ffdc53');
      this.fx.burst(x, 1, z, 0xffd44b, 38, 9);
      stage.sfx.playJackpot();
    } else {
      const loss = Math.min(this.blue.count, Math.max(12, Math.ceil(this.blue.count * .36)));
      for (let i = 0; i < loss; i++) this.blue.remove(this.blue.count - 1);
      stage.popup(x, 2.8, z, '−' + loss, '#ff6655');
      this.fx.burst(x, 1, z, 0xff5522, 28, 7);
      stage.sfx.playMaceSlam();
    }
    stage.sfx.playAction('rubbleFall');
    stage.shake(.54);
    stage.hitstop(52);
  }

  update(dt: number): void {
    const { stage, blue, red } = this;
    const castleZ = -CASTLE_AT;

    // Leader: relative drag + keys, always advancing (slowed while the swarm fights)
    const half = this.halfWidth(this.leaderD);
    const drag = stage.consumeDrag();
    if (!this.won) this.leaderX += drag * T.dragWidths * half * 2 + stage.keyAxis * T.keySpeed * dt;
    this.leaderX = THREE.MathUtils.clamp(this.leaderX, -(half - 0.7), half - 0.7);
    if (this.won) this.leaderX *= 1 - Math.min(1, dt * 4);
    const advance = T.runSpeed * (this.engaged > 0 ? T.engagedAdvance : 1);
    this.engaged -= dt;
    const stopAt = this.won ? CASTLE_AT + 11 : CASTLE_AT - 3.2;
    this.leaderD = Math.min(stopAt, this.leaderD + advance * dt);
    this.runCourse();
    const leaderZ = -this.leaderD;
    const holding = this.leaderD >= stopAt;
    if (!holding && !stage.isEnded) stage.sfx.playAction('stride');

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
    let allInside = true;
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
      // Let the rear ranks close up at the bottleneck as the front fans out inside.
      const spacing = this.won && holding && z > castleZ - 1 ? 0 : 0.7;
      pos.x = x + blue.vx[i] * dt + this.sep.x * spacing;
      pos.z = z + blue.vz[i] * dt + this.sep.z * spacing;
      pushOutOfBoulders(pos, this.boulders);
      const d = -pos.z;
      const edge = this.halfWidth(d) - 0.25;
      pos.x = THREE.MathUtils.clamp(pos.x, -edge, edge);
      // Castle wall: only the doorway opens, and only once the door is down
      if (pos.z < castleZ + WALL_STANDOFF && (!doorOpen || (pos.z > castleZ - 1 && Math.abs(pos.x) > DOOR_HALF))) {
        if (z >= castleZ + WALL_STANDOFF || !doorOpen) pos.z = castleZ + WALL_STANDOFF;
        else pos.x = THREE.MathUtils.clamp(pos.x, -DOOR_HALF, DOOR_HALF);
      }
      if (pos.z > castleZ - 1) allInside = false;
      blue.x[i] = pos.x;
      blue.z[i] = pos.z;
    }
    this.collectGate();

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
          stage.sfx.playPowerup();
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
      stage.sfx.playAction('swing');
      stage.sfx.playMetalHit();
      stage.shake(0.05 + Math.min(0.12, kills * 0.03));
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
        stage.sfx.playAction('stoneChip');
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
      stage.sfx.playAction('rubbleFall');
      stage.shake(0.9);
      stage.hitstop(40);
    } else if (this.won && holding && allInside) {
      stage.end(true, 'Keep captured', `<b>${blue.count}</b> survivors · ${this.course.crowns} / 4 crowns · ${this.course.smashes} boulders smashed`);
    } else if (!this.won && blue.count === 0 && !stage.isEnded) {
      stage.end(false, 'DEFEAT', `The swarm fell ${Math.round(this.leaderD)} m down the road`);
    }

    // ---- HUD ----
    stage.setCount(blue.count);
    stage.setProgress(this.leaderD / (CASTLE_AT + 11));
  }

  frame(dt: number): void {
    const { stage, blue, red } = this;
    blue.sync(stage.time, dt, Math.PI, -this.leaderD);
    red.sync(stage.time, dt, 0, -this.leaderD);

    // Count over the swarm
    let sx = 0;
    let sz = 0;
    for (let i = 0; i < blue.count; i++) {
      sx += blue.x[i];
      sz += blue.z[i];
    }
    this.course.frame(stage.time, dt, this.leaderD, this.leaderX);
    this.standard.visible = blue.count > 0;
    this.sparks.position.z = -this.leaderD;
    this.sparks.advance(stage.time, this.leaderD, stage.renderer.domElement.height);
    if (blue.count) {
      this.crest.visible = this.course.charged;
      const march = this.won || this.leaderD > PLAZA_FROM;
      // Steer the flag itself. Even the widest swarm has one unambiguous lane.
      this.standard.position.set(march ? sx / blue.count : this.leaderX, 2.45,
        march ? sz / blue.count - Math.min(4, Math.sqrt(blue.count) * 0.25) : -this.leaderD - 1.15);
      this.standard.rotation.y = Math.sin(stage.time * 3) * 0.22;
      stage.followCount(sx / blue.count, 1.15, sz / blue.count + 1.2);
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
    mission: 'Forest clash',
    objective: 'Steer your flag through crowns. Smash a boulder on a gold lane for 12 troops. Dodge red lanes. Save 25 troops for the gate.',
    biome: 'canyon',
    background: 0xa9d6ee,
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
