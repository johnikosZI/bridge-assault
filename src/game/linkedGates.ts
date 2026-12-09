import * as THREE from 'three';
import { infantryGeometry } from './infantry';
import type { StageDefinition } from './types';

export const LINKED_GATE_TRIAL: StageDefinition = {
  id: -1, name: 'Linked Gates Trial', subtitle: 'Hold the bridge and seal the horde behind the gates.',
  biome: 'canyon', laneCount: 2, length: 1, scrollSpeed: 0, clearBonusCoins: 0,
  gates: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [], knights: [], hordes: [],
};

const MOUTH_Z = -12;
const HALF_MOUTH = 2.1;
const ARMY = 640;
const RUNNERS = 32;
const RECRUIT_FILE = 24;
const lerp = THREE.MathUtils.lerp;
function flare(depth: number) {
  const t = Math.min(1, Math.max(0, depth / 16));
  return HALF_MOUTH + 7.6 * t * t * (3 - 2 * t);
}

function bar(parent: THREE.Object3D, color: number, w: number, h: number, d: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({color}));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// The reservoir and both recruit channels follow the same curved walls used by the crowd.
function channel(root: THREE.Group, from: (d: number) => number, to: (d: number) => number, color: number, y: number) {
  const points: number[] = [], indices: number[] = [];
  for (let d = 0; d <= 26; d++) {
    points.push(from(d), y, MOUTH_Z - d, to(d), y, MOUTH_Z - d);
    if (d) { const i = d * 2; indices.push(i-2, i-1, i, i-1, i+1, i); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  root.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color, side: THREE.DoubleSide})));
}

class Gate {
  amount = 0;
  private lastLabel = '';
  private readonly canvas = document.createElement('canvas');
  private readonly map;
  private readonly panel = new THREE.Group();

  constructor(root: THREE.Group, readonly side: -1 | 1, readonly strength: number) {
    root.add(this.panel);
    this.panel.position.z = MOUTH_Z;
    bar(this.panel, 0x294556, HALF_MOUTH, 1.04, 0.34, 0, 0.68, 0);
    for (const y of [0.28, 0.99]) bar(this.panel, 0xecaf49, HALF_MOUTH, 0.13, 0.39, 0, y, 0);
    this.canvas.width = 320; this.canvas.height = 192;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({map: this.map}));
    sign.scale.set(2.55, 1.53, 1);
    sign.position.set(side * 3.18, 2.05, MOUTH_Z + 0.2);
    root.add(sign);
    this.draw();
  }

  get open() { return this.amount >= 1; }

  draw(leftEdge = 0) {
    const blueEdge = this.side * HALF_MOUTH * (2 - this.amount);
    const redEdge = this.side < 0 ? -HALF_MOUTH * (1 - this.amount) : lerp(HALF_MOUTH, leftEdge, this.amount);
    this.panel.position.x = (blueEdge + redEdge) / 2;
    this.panel.scale.x = Math.abs(blueEdge - redEdge) / HALF_MOUTH;
    const count = this.open ? 'OPEN' : String(Math.ceil(this.strength * (1 - this.amount)));
    if (count === this.lastLabel) return;
    this.lastLabel = count;
    const c = this.canvas.getContext('2d')!;
    c.fillStyle = '#0b2c43'; c.fillRect(0, 0, 320, 192);
    c.fillStyle = this.open ? '#63f7cc' : '#6bd9ff'; c.fillRect(0, 0, 320, 10);
    c.font = 'bold 90px system-ui'; c.textAlign = 'center'; c.fillText(count, 160, 100, 305);
    c.fillStyle = '#fff'; c.font = 'bold 42px system-ui';
    c.fillText(this.side < 0 ? 'RECRUITS' : 'FINAL GATE', 160, 159, 300);
    this.map.needsUpdate = true;
  }
}

interface Raider { x: number; z: number; file: number; loose: boolean; hp: number; }
interface Runner { x: number; z: number; }
type Impact = 'body' | 'lock' | 'opened' | null;
export class GateDefense {
  readonly root = new THREE.Group();
  readonly gates;
  readonly enemies: Raider[] = [];
  private readonly depths: number[] = [];
  private readonly runners: Runner[] = [];
  private readonly red = this.armyMesh(false, ARMY);
  private readonly blue = this.armyMesh(true, RUNNERS + 2 * RECRUIT_FILE);
  private readonly dummy = new THREE.Object3D();
  private readonly recruitCredit = [0, 0];
  private releaseCredit = 0;
  elapsed = 0;
  recruits = 0;
  kills = 0;
  remaining = ARMY;
  get sealed() { return this.gates[1].open; }
  get progress() { return 1 - (1 - this.gates[0].amount / 2) * (1 - this.gates[1].amount); }

  constructor(dps: number) {
    this.gates = [new Gate(this.root, -1, Math.ceil(dps * 3.1)), new Gate(this.root, 1, Math.ceil(dps * 17))];
    channel(this.root, d => -flare(d), flare, 0x6b6052, 0.30);
    for (const side of [-1, 1]) {
      channel(this.root, d => side * flare(d), d => side * (flare(d) + HALF_MOUTH), 0x235274, 0.31);
      channel(this.root, d => side * flare(d), d => side * (flare(d) + 0.12), 0xbfa973, 0.39);
      channel(this.root, d => side * (flare(d) + 2.04), d => side * (flare(d) + 2.16), 0x82a2ac, 0.4);
    }
    this.root.add(this.red, this.blue);
    // Increasing numbers of files fit behind the curved walls. A vacated rank closes up from behind.
    for (let rank = 0; this.depths.length < ARMY; rank++) {
      const depth = 0.3 + rank * 0.57;
      const files = Math.floor(flare(depth) * 2 / 0.50);
      for (let file = 0; file < files && this.depths.length < ARMY; file++) {
        const i = this.depths.length;
        this.depths.push(depth);
        const f = ((file + 0.25 + 0.5 * ((rank * 0.618) % 1)) / files);
        this.enemies.push({ x: lerp(-flare(depth), flare(depth), f), z: MOUTH_Z - depth, file: f,
          loose: i < 5, hp: Math.max(1, dps * 0.058) });
        if (i < 5) this.enemies[i].z = MOUTH_Z + 1.1 + i * 0.8;
      }
    }
    this.draw();
  }

  private armyMesh(friendly: boolean, capacity: number) {
    const mesh = new THREE.InstancedMesh(infantryGeometry(friendly), new THREE.MeshLambertMaterial({ vertexColors: true }), capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }

  step(dt: number, playerX: number) {
    this.elapsed += dt;
    const [left, right] = this.gates;
    const lo = -HALF_MOUTH * (1 - left.amount);
    const hi = lerp(HALF_MOUTH, lo, right.amount);
    this.releaseCredit = Math.min(1.99, this.releaseCredit + dt * (hi - lo) * (0.26 + 1.22 * Math.min(1, this.elapsed / 20)));
    let queued = 0, losses = 0, joined = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!e.loose) {
        const depth = this.depths[queued++];
        e.z = Math.min(MOUTH_Z - depth, e.z + dt * 3.2);
        const upstream = Math.max(0, MOUTH_Z - e.z);
        const t = Math.min(1, upstream / 7);
        const width = flare(upstream);
        const target = lerp(lerp(lo, -width, t), lerp(hi, width, t), e.file);
        e.x = THREE.MathUtils.damp(e.x, target, 9, dt);
        if (this.releaseCredit >= 1 && hi-lo > 0.23 && e.z > MOUTH_Z - 0.85 && e.x > lo && e.x < hi) {
          this.releaseCredit--;
          e.loose = true;
          e.z = MOUTH_Z;
        }
      } else {
        e.z += dt * (2.55 + e.file * 0.45);
        // Past the choke, raiders fan back out to assault the whole defense line.
        const approach = THREE.MathUtils.clamp((e.z - MOUTH_Z - 1) / 7, 0, 1);
        e.x = THREE.MathUtils.damp(e.x, lerp(e.x, (e.file - 0.5) * 4.5, approach), 2.8, dt);
        if (e.z >= 0.45) { e.hp = 0; this.remaining--; losses++; this.kills++; }
      }
    }

    for (const [i, gate] of this.gates.entries()) {
      if (gate.amount < 0.18) continue;
      this.recruitCredit[i] += dt * gate.amount * (i === 0 ? 2.2 : 1.2);
      this.recruitCredit[i] = Math.min(1, this.recruitCredit[i]);
      if (this.recruitCredit[i] >= 1 && this.runners.length < RUNNERS) {
        this.recruitCredit[i]--;
        const edgeX = gate.side * (HALF_MOUTH * 2 - gate.amount * HALF_MOUTH * 0.5);
        this.runners.push({x: edgeX, z: MOUTH_Z});
      }
    }
    for (let i = this.runners.length - 1; i >= 0; i--) {
      const r = this.runners[i];
      r.z += dt * 5.6;
      if (r.z > -5) r.x = THREE.MathUtils.damp(r.x, playerX, 3, dt);
      if (r.z >= 0) { this.runners.splice(i, 1); joined++; this.recruits++; }
    }
    this.draw();
    return { losses, joined };
  }

  hit(x: number, fromZ: number, toZ: number, aim: number | undefined, dmg: number): Impact {
    const gate = this.gates[x < 0 ? 0 : 1];
    const atGate = aim !== undefined && Math.abs(aim) >= 2.15 && Math.sign(aim) === gate.side &&
      Math.abs(x) >= 2.05 && !gate.open && fromZ > MOUTH_Z && toZ <= MOUTH_Z;
    const end = atGate ? MOUTH_Z : toZ;
    let closest: Raider | undefined;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.z > fromZ + 0.24 || e.z < end - 0.24 || Math.abs(e.x - x) > 0.43) continue;
      if (!closest || e.z > closest.z) closest = e;
    }
    if (closest) {
      closest.hp -= dmg;
      if (closest.hp <= 0) { this.remaining--; this.kills++; }
      return 'body';
    }
    if (!atGate) return null;
    gate.amount = Math.min(1, gate.amount + dmg / gate.strength);
    this.gates[0].draw();
    this.gates[1].draw(-HALF_MOUTH * (1 - this.gates[0].amount));
    return gate.open ? 'opened' : 'lock';
  }

  private draw() {
    let n = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      this.place(this.red, n++, e.x, e.z, e.file * 12, e.z <= MOUTH_Z ? 0.31 : 0);
    }
    this.red.count = n;
    this.red.instanceMatrix.needsUpdate = true;
    this.runners.forEach((r, i) => this.place(this.blue, i, r.x, r.z, i, 0.12));
    let blues = this.runners.length;
    for (const [i, gate] of this.gates.entries()) {
      for (let rank = 0; rank < RECRUIT_FILE; rank++) {
        const depth = (rank + 1 - this.recruitCredit[i]) * 0.56;
        const center = flare(depth) + HALF_MOUTH * 0.5;
        const outlet = HALF_MOUTH * (2 - gate.amount * 0.5);
        const x = gate.side * lerp(outlet, center, Math.min(1, depth / 3));
        this.place(this.blue, blues++, x, MOUTH_Z - depth, rank, 0.31);
      }
    }
    this.blue.count = blues;
    this.blue.instanceMatrix.needsUpdate = true;
  }

  private place(mesh: THREE.InstancedMesh, i: number, x: number, z: number, phase: number, floor: number) {
    this.dummy.position.set(x, floor + 0.038 * Math.abs(Math.sin(this.elapsed * 10 + phase)), z);
    this.dummy.scale.setScalar(1.22);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
  }
}
