import * as THREE from 'three';
import { createGateTexture } from './textures';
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
const MAX_PICKUPS = 32;
const QUEUED_GATES = 10;
const PICKUP_WIDTH = 1.65;
const PICKUP_SPEED = 5.6;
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
  private readonly label?: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture };
  private readonly panel = new THREE.Group();

  constructor(root: THREE.Group, readonly side: -1 | 1, readonly strength: number) {
    root.add(this.panel);
    this.panel.position.z = MOUTH_Z;
    bar(this.panel, 0x294556, HALF_MOUTH, 1.04, 0.34, 0, 0.68, 0);
    for (const y of [0.28, 0.99]) bar(this.panel, 0xecaf49, HALF_MOUTH, 0.13, 0.39, 0, y, 0);
    if (side > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 192;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      this.label = { canvas, map };
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({map}));
      sign.scale.set(2.55, 1.53, 1);
      sign.position.set(side * 3.18, 2.05, MOUTH_Z + 0.2);
      root.add(sign);
    }
    this.draw();
  }

  get open() { return this.amount >= 1; }

  draw(leftEdge = 0) {
    const travel = this.open ? 1 : 0;
    const blueEdge = this.side * HALF_MOUTH * (2 - travel);
    const redEdge = this.side < 0 ? -HALF_MOUTH * (1 - travel) : lerp(HALF_MOUTH, leftEdge, travel);
    this.panel.position.x = (blueEdge + redEdge) / 2;
    this.panel.scale.x = Math.abs(blueEdge - redEdge) / HALF_MOUTH;
    if (!this.label) return;
    const count = this.open ? 'SHUT' : String(Math.ceil(this.strength * (1 - this.amount)));
    if (count === this.lastLabel) return;
    this.lastLabel = count;
    const c = this.label.canvas.getContext('2d')!;
    c.fillStyle = '#0b2c43'; c.fillRect(0, 0, 320, 192);
    c.fillStyle = this.open ? '#63f7cc' : this.amount >= 0.9 ? '#ffc564' : '#6bd9ff'; c.fillRect(0, 0, 320, 10);
    c.font = 'bold 90px system-ui'; c.textAlign = 'center'; c.fillText(count, 160, 100, 305);
    c.fillStyle = '#fff'; c.font = 'bold 42px system-ui';
    c.fillText('FINAL GATE', 160, 159, 300);
    this.label.map.needsUpdate = true;
  }
}

interface Raider { x: number; z: number; file: number; loose: boolean; hp: number; }
interface RecruitGate { x: number; z: number; }
type Impact = 'body' | 'lock' | 'opened' | 'wall' | null;
export class GateDefense {
  readonly root = new THREE.Group();
  readonly gates;
  readonly enemies: Raider[] = [];
  private readonly depths: number[] = [];
  private readonly pickups: RecruitGate[] = [];
  private readonly red = new THREE.InstancedMesh(infantryGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), ARMY);
  private readonly pickupMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(PICKUP_WIDTH, 0.9, 0.13),
    new THREE.MeshBasicMaterial({ map: createGateTexture('add', 1, { compact: true, aspect: PICKUP_WIDTH / 0.9 }).texture }),
    MAX_PICKUPS + QUEUED_GATES,
  );
  private readonly raiderMatrix = new THREE.Matrix4().makeScale(1.22, 1.22, 1.22);
  private readonly pickupMatrix = new THREE.Matrix4();
  private readonly liveTint = new THREE.Color(0xffffff);
  private readonly missedTint = new THREE.Color(0x556579);
  private recruitCredit = 0;
  private releaseCredit = 0;
  elapsed = 0;
  recruits = 0;
  missed = 0;
  kills = 0;
  remaining = ARMY;
  get sealed() { return this.gates[1].open; }
  get progress() { return this.gates[1].amount; }

  constructor(dps: number) {
    this.gates = [new Gate(this.root, -1, 1), new Gate(this.root, 1, Math.ceil(dps * 17))];
    channel(this.root, d => -flare(d), flare, 0x6b6052, 0.30);
    for (const side of [-1, 1]) {
      channel(this.root, d => side * flare(d), d => side * (flare(d) + HALF_MOUTH), side < 0 ? 0x235274 : 0x564935, 0.31);
      channel(this.root, d => side * flare(d), d => side * (flare(d) + 0.12), 0xbfa973, 0.39);
      channel(this.root, d => side * (flare(d) + 2.04), d => side * (flare(d) + 2.16), 0x82a2ac, 0.4);
    }
    for (const mesh of [this.red, this.pickupMesh]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(mesh);
    }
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

  step(dt: number, playerX: number) {
    this.elapsed += dt;
    const [left, right] = this.gates;
    const lo = left.open ? 0 : -HALF_MOUTH;
    const hi = right.open ? lo : HALF_MOUTH;
    const buildup = Math.min(1, this.elapsed / 20);
    const latePush = THREE.MathUtils.clamp((this.elapsed - 28) / 25, 0, 1);
    const flow = (hi - lo) * (0.26 + 1.22 * buildup + 1.35 * latePush);
    this.releaseCredit = Math.min(1.99, this.releaseCredit + dt * flow);
    let queued = 0, losses = 0, joined = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!e.loose) {
        const depth = this.depths[queued++];
        e.z = Math.min(MOUTH_Z - depth, e.z + dt * 3.2);
        const upstream = Math.max(0, MOUTH_Z - e.z);
        const t = THREE.MathUtils.clamp((upstream - 0.85) / 7, 0, 1);
        const width = flare(upstream);
        // At the mouth, aim each figure inside the posts, including the last file in the queue.
        const target = lerp(lerp(lo + 0.2, -width, t), lerp(hi - 0.2, width, t), e.file);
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
        if (e.z >= 0.45) { e.hp = 0; this.remaining--; losses++; }
      }
    }

    if (left.open) {
      this.recruitCredit += dt * 3.8;
      if (this.recruitCredit >= 1 && this.pickups.length < MAX_PICKUPS) {
        this.recruitCredit--;
        this.pickups.push({ x: -1.5 * HALF_MOUTH, z: MOUTH_Z });
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      const before = pickup.z;
      pickup.z += dt * PICKUP_SPEED;
      if (before < 0 && pickup.z >= 0) {
        if (Math.abs(pickup.x - playerX) <= PICKUP_WIDTH / 2) {
          this.pickups.splice(i, 1);
          joined++;
          this.recruits++;
          continue;
        }
        this.missed++;
      }
      if (pickup.z > 5) this.pickups.splice(i, 1);
    }
    this.draw();
    return { losses, joined };
  }

  hit(x: number, fromZ: number, toZ: number, aim: number | undefined, dmg: number): Impact {
    const gate = this.gates[x < 0 ? 0 : 1];
    const atGate = aim !== undefined && Math.abs(aim) >= 2.15 && Math.sign(aim) === gate.side &&
      Math.abs(x) >= 2.05 && !gate.open && fromZ > MOUTH_Z && toZ <= MOUTH_Z;
    const mouthLeft = this.gates[0].open ? 0 : -HALF_MOUTH;
    const wall = fromZ > MOUTH_Z && toZ <= MOUTH_Z && (x < mouthLeft || x > HALF_MOUTH);
    const end = wall || atGate ? MOUTH_Z : toZ;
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
    if (!atGate) return wall ? 'wall' : null;
    gate.amount = gate.side < 0 ? 1 : Math.min(1, gate.amount + dmg / gate.strength);
    this.gates[0].draw();
    this.gates[1].draw(this.gates[0].open ? 0 : -HALF_MOUTH);
    return gate.open ? 'opened' : 'lock';
  }

  private draw() {
    let n = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const ground = e.z <= MOUTH_Z ? 0.31 : 0;
      const stride = 0.038 * Math.abs(Math.sin(this.elapsed * 10 + e.file * 12));
      this.red.setMatrixAt(n++, this.raiderMatrix.setPosition(e.x, ground + stride, e.z));
    }
    this.red.count = n;
    this.red.instanceMatrix.needsUpdate = true;
    let cards = 0;
    for (const pickup of this.pickups) {
      this.placePickup(cards++, pickup.x, pickup.z, 0.52);
    }
    for (let rank = 0; rank < QUEUED_GATES; rank++) {
      const depth = (rank + 1 - this.recruitCredit) * 1.7;
      this.placePickup(cards++, -flare(depth) - HALF_MOUTH / 2, MOUTH_Z - depth, 0.85);
    }
    this.pickupMesh.count = cards;
    this.pickupMesh.instanceMatrix.needsUpdate = true;
    this.pickupMesh.instanceColor!.needsUpdate = true;
  }

  private placePickup(index: number, x: number, z: number, height: number) {
    this.pickupMesh.setMatrixAt(index, this.pickupMatrix.setPosition(x, height, z));
    this.pickupMesh.setColorAt(index, z >= 0 ? this.missedTint : this.liveTint);
  }

}
