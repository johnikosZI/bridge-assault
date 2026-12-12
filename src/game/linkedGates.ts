import * as THREE from 'three';
import { createGateTexture } from './textures';
import { stormGiant } from './art/stormGiant';
import { fortressBasin, shutter } from './art/sluice';
import { getDistantRaider, getMarchingRaider, getRaiderMaterials, poseBody, poseLegs, SOLDIER_HIP_Y } from './soldiers';
import type { StageDefinition } from './types';

export const LINKED_GATE_TRIAL: StageDefinition = {
  id: -1, name: 'Linked Gates Trial', subtitle: 'Hold the bridge and seal the horde behind the gates.',
  biome: 'canyon', laneCount: 2, length: 1, scrollSpeed: 0, clearBonusCoins: 0,
  gates: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [], knights: [], hordes: [],
};

const MOUTH_Z = -12;
const HALF_MOUTH = 2.1;
export const RAIDERS = 640;
const MAX_PICKUPS = 12;
const QUEUED_GATES = 5;
export const PICKUP_VALUE = 2;
const PICKUPS_PER_SECOND = 3.8 / PICKUP_VALUE;
const PICKUP_WIDTH = 1.65;
const PICKUP_SPEED = 5.6;
const lerp = THREE.MathUtils.lerp;
function flare(depth: number) {
  const t = Math.min(1, Math.max(0, depth / 16));
  return HALF_MOUTH + 7.6 * t * t * (3 - 2 * t);
}

class FinalGate {
  amount = 0;
  private lastLabel = '';
  private readonly label: { canvas: HTMLCanvasElement; map: THREE.CanvasTexture };
  private readonly panel = shutter(HALF_MOUTH);

  constructor(root: THREE.Group, readonly strength: number) {
    root.add(this.panel);
    this.panel.position.z = MOUTH_Z;
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 116;
    const map = new THREE.CanvasTexture(canvas);
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    map.colorSpace = THREE.SRGBColorSpace;
    this.label = { canvas, map };
    // Render in front of the post finials even on narrow phone cameras.
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({
      map, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    }));
    sign.renderOrder = 26;
    sign.scale.set(2.62, 1.58, 1);
    sign.position.set(3.18, 2.81, MOUTH_Z + 0.2);
    root.add(sign);
    this.draw();
  }

  get sealed() { return this.amount >= 1; }

  draw(surge = false) {
    // The shutter parks beside the right post, then covers the whole red channel.
    this.panel.position.x = this.sealed ? 0 : 1.5 * HALF_MOUTH;
    this.panel.scale.x = this.sealed ? 2 : 1;
    // Keep large saves legible. Only upload when a whole percentage changes.
    const count = this.sealed ? '100%' : Math.floor(this.amount * 100) + '%';
    const caption = this.sealed ? 'SEALED' : surge ? '3× LOCK' : 'LOCK';
    if (count + caption === this.lastLabel) return;
    this.lastLabel = count + caption;
    const c = this.label.canvas.getContext('2d')!;
    const tint = this.sealed ? '#67ffd1' : surge ? '#69ffff' : '#ffdd73';
    c.clearRect(0,0,192,116);
    c.fillStyle = '#151b2a';
    c.beginPath();
    c.roundRect(2,2,188,112,18);
    c.fill();
    c.strokeStyle = tint;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = '#fff';
    c.font = '850 55px Inter, system-ui';
    c.textAlign = 'center';
    c.fillText(count,96,61,160);
    c.fillStyle = tint;
    c.font = '800 26px Inter, system-ui';
    c.fillText(caption,96,96);
    this.label.map.needsUpdate = true;
  }
}

interface Raider { x: number; z: number; file: number; loose: boolean; hp: number; }
interface RecruitGate { x: number; z: number; missed: boolean; }
type Impact = 'giant' | 'burst' | 'body' | 'lock' | 'sealed' | 'wall' | null;
export class GateDefense {
  readonly root = new THREE.Group();
  private readonly finalGate: FinalGate;
  readonly enemies: Raider[] = [];
  private readonly depths: number[] = [];
  private readonly pickups: RecruitGate[] = [];
  private readonly ranks = new THREE.InstancedMesh(getDistantRaider(), getRaiderMaterials().body, RAIDERS);
  private readonly front = new THREE.InstancedMesh(getMarchingRaider().body, getRaiderMaterials().body, RAIDERS);
  private readonly legs = new THREE.InstancedMesh(getMarchingRaider().leg, getRaiderMaterials().body, RAIDERS * 2);
  private readonly pickupMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(PICKUP_WIDTH, 1.14, 0.13),
    new THREE.MeshBasicMaterial({ map: createGateTexture('add', PICKUP_VALUE, { aspect: PICKUP_WIDTH / 1.14 }).texture }),
    MAX_PICKUPS + QUEUED_GATES,
  );
  private readonly raiderMatrix = new THREE.Matrix4().makeScale(.82, .82, .82);
  private readonly pickupMatrix = new THREE.Matrix4().makeRotationX(-.42);
  private readonly liveTint = new THREE.Color(0xffffff);
  private readonly missedTint = new THREE.Color(0x556579);
  private recruitCredit = 0.5;
  private giant = stormGiant();
  private nextCharge = 4;
  private chargeAge = 0;
  private giantMax = 0;
  private flash = 0;
  private surge = 0;
  giantHp = 0;
  giantX = 0;
  giantZ = 0;
  shattered = 0;
  slams = 0;
  chain = 0;
  private releaseCredit = 0;
  private readonly returning: Raider[] = [];
  private readonly breachCost: number;
  private breachCount = 0;
  elapsed = 0;
  recruits = 0;
  missed = 0;
  kills = 0;
  get remaining() { return RAIDERS - this.kills; }
  get sealed() { return this.finalGate.sealed; }
  get progress() { return this.finalGate.amount; }

  constructor(private dps: number, private startingSquad: number) {
    // Price breaches from the opening army so catching a recruit always helps.
    this.breachCost = Math.max(2 / 3, startingSquad / 48);
    this.finalGate = new FinalGate(this.root, Math.ceil(dps * 10));
    this.root.add(fortressBasin(MOUTH_Z, flare), this.giant.root);
    for (const mesh of [this.ranks, this.front, this.legs, this.pickupMesh]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(mesh);
    }
    // Increasing numbers of files fit behind the curved walls. A vacated rank closes up from behind.
    for (let rank = 0; this.depths.length < RAIDERS; rank++) {
      const depth = 0.3 + rank * 0.57;
      const files = Math.floor(flare(depth) * 2 / 0.50);
      for (let file = 0; file < files && this.depths.length < RAIDERS; file++) {
        const i = this.depths.length;
        this.depths.push(depth);
        const f = ((file + 0.25 + 0.5 * ((rank * 0.618) % 1)) / files);
        this.enemies.push({ x: lerp(-flare(depth), flare(depth), f), z: MOUTH_Z - depth, file: f,
          loose: rank < 2, hp: Math.max(1, dps * 0.058) });
        if (rank < 2) this.enemies[i].z = MOUTH_Z + 3.1 - rank * 1.65 + 0.4 * f;
      }
    }
    this.draw();
  }

  // Put the existing parapets outside the horde instead of crossing its supply lanes.
  frameBasin(spans: THREE.Group[], length: number, bridgeWidth: number) {
    for (const [i, span] of spans.entries()) {
      span.position.z = MOUTH_Z + (1 - i) * length;
      if (i === 1) span.scale.x = (flare(length) + 2.2) / (bridgeWidth / 2);
    }
  }

  // The giant is separate from the 640. Its charge punishes a blind sweep, while
  // shattering it clears the nearest ranks and opens a short window on the lock.
  private advanceGiant(dt: number, squad: number) {
    if (this.surge > 0) {
      this.surge = Math.max(0, this.surge - dt);
      if (!this.surge) this.finalGate.draw();
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt);
      this.giant.explode(this.flash / .42);
    }
    if (this.elapsed >= this.nextCharge && !this.giantHp && this.remaining > 25) {
      this.nextCharge = this.elapsed + 8 + Math.random() * 1.6;
      this.giantX = Math.random() < .5 ? -1.1 : 1.1;
      this.giantZ = MOUTH_Z + .7;
      this.chargeAge = 0;
      this.giantHp = this.giantMax = this.dps * Math.max(.55, squad / Math.max(12, this.startingSquad)) * .72;
    }
    if (!this.giantHp) return false;
    this.chargeAge += dt;
    const charging = this.chargeAge > 3.4;
    this.giantZ += (charging ? 7.8 : 1.7) * dt;
    if (this.giantZ >= -.5) {
      this.giantHp = 0;
      this.slams++;
      this.giant.root.visible = false;
      return true;
    }
    this.giant.march(this.giantX, this.giantZ, this.chargeAge, this.giantHp / this.giantMax, charging);
    return false;
  }

  private discharge() {
    this.shattered++;
    this.flash = .42;
    this.giant.explode(1);
    this.surge = 3;
    this.finalGate.draw(true);
    this.chain = 0;
    // Clear the charge lane first, then arc back through the mouth. A breach
    // never scores here unless its raider is actually caught in this blast.
    for (const loose of [true, false]) {
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.loose !== loose || e.z < MOUTH_Z - 4) continue;
        e.hp = 0;
        this.kills++;
        if (++this.chain >= 32) return;
      }
    }
  }

  step(
    dt: number,
    squad: number,
    rearZ: number,
    touches: (x: number, fromZ: number, toZ: number, halfWidth: number) => boolean,
  ) {
    this.elapsed += dt;
    const slam = this.advanceGiant(dt, squad);
    const buildup = Math.min(1, this.elapsed / 20);
    const latePush = THREE.MathUtils.clamp((this.elapsed - 28) / 25, 0, 1);
    const flow = 2 * HALF_MOUTH * (1.0 + 0.65 * buildup + 1.4 * latePush);
    this.releaseCredit = Math.min(6, this.releaseCredit + dt * flow);
    // Admit a group together so the mouth reads as a crowd several raiders wide.
    let releases = !this.sealed && this.releaseCredit >= 3 ? Math.floor(this.releaseCredit) : 0;
    let queued = 0, kept = 0;
    const priorBreaches = this.breachCount;
    const caught: RecruitGate[] = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!e.loose) {
        const depth = this.depths[queued++];
        e.z = Math.min(MOUTH_Z - depth, e.z + dt * 3.2);
        const upstream = Math.max(0, MOUTH_Z - e.z);
        const t = THREE.MathUtils.clamp((upstream - 0.85) / 7, 0, 1);
        const width = flare(upstream);
        // At the mouth, aim each figure inside the posts, including the last file in the queue.
        const halfWidth = lerp(HALF_MOUTH - 0.2, width, t);
        const target = lerp(-halfWidth, halfWidth, e.file);
        e.x = THREE.MathUtils.damp(e.x, target, 9, dt);
        if (releases > 0 && e.z > MOUTH_Z - 0.85 && Math.abs(e.x) < HALF_MOUTH) {
          releases--;
          this.releaseCredit--;
          e.loose = true;
          e.z = MOUTH_Z;
        }
      } else {
        e.z += dt * (2.55 + e.file * 0.45);
        // Past the choke, raiders fan back out to assault the whole defense line.
        const approach = THREE.MathUtils.clamp((e.z - MOUTH_Z - 1) / 7, 0, 1);
        e.x = THREE.MathUtils.damp(e.x, lerp(e.x, (e.file - 0.5) * 4.5, approach), 2.8, dt);
        if (e.z >= 0.45) {
          this.breachCount++;
          this.returning.push(e);
          continue;
        }
      }
      this.enemies[kept++] = e;
    }
    this.enemies.length = kept;
    // Rejoin behind the last queued rank, with the damage already dealt to this raider.
    for (const e of this.returning) {
      const depth = this.depths[queued++];
      e.x = (2 * e.file - 1) * flare(depth);
      e.z = MOUTH_Z - depth;
      e.loose = false;
      this.enemies.push(e);
    }
    this.returning.length = 0;
    const losses = Math.floor(this.breachCount * this.breachCost) - Math.floor(priorBreaches * this.breachCost);

    this.recruitCredit += dt * PICKUPS_PER_SECOND;
    if (this.recruitCredit >= 1 && this.pickups.length < MAX_PICKUPS) {
      this.recruitCredit--;
      this.pickups.push({ x: -1.5 * HALF_MOUTH, z: MOUTH_Z, missed: false });
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      const before = pickup.z;
      pickup.z += dt * PICKUP_SPEED;
      if (!pickup.missed && touches(pickup.x, before, pickup.z, PICKUP_WIDTH / 2)) {
        this.pickups.splice(i, 1);
        caught.push(pickup);
        this.recruits++;
        continue;
      }
      if (!pickup.missed && pickup.z > rearZ) {
        pickup.missed = true;
        this.missed++;
      }
      if (pickup.z > 5) this.pickups.splice(i, 1);
    }
    this.draw();
    return { losses, caught, slam };
  }

  hit(x: number, fromZ: number, toZ: number, aim: number | undefined, dmg: number): Impact {
    const crossesMouth = fromZ > MOUTH_Z && toZ <= MOUTH_Z;
    const atGate = crossesMouth && !this.sealed && aim !== undefined && aim >= 2.15 && x >= 2.05;
    const wall = crossesMouth && (this.sealed || Math.abs(x) > HALF_MOUTH);
    const end = wall || atGate ? MOUTH_Z : toZ;
    let closest: Raider | undefined;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.z > fromZ + 0.24 || e.z < end - 0.24 || Math.abs(e.x - x) > 0.43) continue;
      if (!closest || e.z > closest.z) closest = e;
    }
    if (this.giantHp > 0 && Math.abs(x - this.giantX) <= 1.03 &&
        fromZ >= this.giantZ - .5 && end <= this.giantZ + .65 && (!closest || closest.z < this.giantZ + .65)) {
      this.giantHp = Math.max(0, this.giantHp - dmg);
      if (this.giantHp > 0) return 'giant';
      this.discharge();
      return 'burst';
    }
    if (closest) {
      closest.hp -= dmg;
      if (closest.hp <= 0) this.kills++;
      return 'body';
    }
    if (!atGate) return wall ? 'wall' : null;
    const gate = this.finalGate;
    gate.amount = Math.min(1, gate.amount + dmg * (this.surge > 0 ? 3 : 1) / gate.strength);
    gate.draw(this.surge > 0);
    return gate.sealed ? 'sealed' : 'lock';
  }

  private draw() {
    let rank = 0, front = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!e.loose) {
        this.ranks.setMatrixAt(rank++, this.raiderMatrix.setPosition(e.x, .31 + SOLDIER_HIP_Y * .82, e.z));
        continue;
      }
      const stride = .73 * Math.sin(this.elapsed * 10 + e.file * 12);
      const y = SOLDIER_HIP_Y + .05 * Math.abs(stride);
      poseBody(this.front, front, e.x, y, e.z, .12, stride * .14, 0, 1);
      poseLegs(this.legs, front++, e.x, y, e.z, stride, 1);
    }
    this.upload(this.ranks, rank);
    this.upload(this.front, front);
    this.upload(this.legs, front * 2);
    let cards = 0;
    for (const pickup of this.pickups) {
      this.placePickup(cards++, pickup.x, pickup.z, 0.6, pickup.missed);
    }
    for (let rank = 0; rank < QUEUED_GATES; rank++) {
      const depth = (rank + 1 - this.recruitCredit) * 3.1;
      this.placePickup(cards++, -flare(depth) - HALF_MOUTH / 2, MOUTH_Z - depth, 0.85);
    }
    this.pickupMesh.count = cards;
    this.pickupMesh.instanceMatrix.needsUpdate = true;
    this.pickupMesh.instanceColor!.needsUpdate = true;
  }

  private upload(mesh: THREE.InstancedMesh, count: number) {
    mesh.count = count;
    if (!count) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private placePickup(index: number, x: number, z: number, height: number, missed = false) {
    this.pickupMesh.setMatrixAt(index, this.pickupMatrix.setPosition(x, height, z));
    this.pickupMesh.setColorAt(index, missed ? this.missedTint : this.liveTint);
  }

}
