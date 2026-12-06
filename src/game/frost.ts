import * as THREE from 'three';
import { lit } from './perf';
import type { FrostBossMove } from './types';

const CHARGE_TRACK = 2;
const CHARGE_LOCK = 0.75;
const SPIKE_Z = 1.65;
const DISC_WARNING = 1.4;
const DISC_SPEED = 10;
const DISC_RADIUS = 0.88;
const BANK_Z = 2;
const DISC_END_Z = -2.8;

type Position = { x: number; z: number };
type FrostEvent = 'locked' | 'bounce' | 'hit';
type Outcome = 'active' | 'finished' | 'shattered';

export const BLOCK_BANK_Z = -11;
export const BLOCK_CROSSING_LENGTH = 13;

// Cover the same path at any scroll speed, including during Bullet Time.
export function slidingBlockX(z: number, startX: number, rail: number): number {
  const side = Math.sign(startX);
  const progress = THREE.MathUtils.clamp(1 + (z - BLOCK_BANK_Z) / BLOCK_CROSSING_LENGTH, 0, 2);
  const travel = (1 - Math.abs(1 - progress)) * (Math.abs(startX) + rail);
  return startX - side * travel;
}

function warningStrip() {
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffae3a, transparent: true, opacity: 0.55, depthWrite: false }));
  strip.geometry.rotateX(-Math.PI / 2);
  return strip;
}

function placeStrip(strip: THREE.Mesh, x: number, z: number, endX: number, endZ: number, width: number): void {
  strip.position.set((x + endX) / 2, 0.08, (z + endZ) / 2);
  strip.rotation.y = Math.atan2(endX - x, endZ - z);
  strip.scale.set(width, 1, Math.hypot(endX - x, endZ - z));
}

/** One reusable attack set per named boss. Positions are in bridge coordinates. */
export class FrostBossAttack {
  readonly root = new THREE.Group();
  private readonly outward = warningStrip();
  private readonly returnPath = warningStrip();
  private readonly marker = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.92, 24),
    new THREE.MeshBasicMaterial({ color: 0xffdf50, depthWrite: false, toneMapped: false }));
  private readonly prop: THREE.Mesh;
  private readonly horns = new THREE.Group();
  private readonly secondDisc?: FrostBossAttack;
  private elapsed = 0;
  private side = 1;
  private startX = 0;
  private startZ = 0;
  private markedX = 0;
  private hit = false;

  constructor(
    readonly kind: FrostBossMove,
    torso: THREE.Group,
    private readonly rail: number,
    private readonly laneX: number,
    private readonly signal: (event: FrostEvent) => void,
    private readonly rematch = false
  ) {
    const ice = lit({ color: 0x83eaff, emissive: 0x126c99, emissiveIntensity: 0.6, flatShading: true });
    this.marker.rotation.x = -Math.PI / 2;
    this.returnPath.material.color.setHex(0xff703a);
    if (kind === 'charge') {
      this.prop = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.1, 6), ice);
      this.prop.rotation.z = Math.PI;
      const glow = new THREE.MeshBasicMaterial({ color: 0xffffc0 });
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.02, 7), glow);
        horn.position.set(side * 0.5, 2.62, 0.06);
        horn.rotation.z = -side * 0.55;
        this.horns.add(horn);
      }
      torso.add(this.horns);
    } else {
      this.prop = new THREE.Mesh(new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS, 0.32, 12), ice);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 0.24),
        new THREE.MeshBasicMaterial({ color: 0xeeffff }));
      blade.position.y = 0.18;
      this.prop.add(blade);
    }
    this.root.add(this.prop, this.marker, this.outward, this.returnPath);
    if (rematch && kind === 'disc') {
      this.secondDisc = new FrostBossAttack(kind, torso, rail, laneX, signal);
      this.secondDisc.side = -1;
      this.root.add(this.secondDisc.root);
    }
    this.hide();
  }

  begin(boss: Position): void {
    this.elapsed = 0;
    this.hit = false;
    this.side *= -1;
    this.startX = boss.x;
    this.startZ = boss.z;
    const charge = this.kind === 'charge';
    this.markedX = this.side * (charge ? this.laneX : this.rail);
    this.root.visible = true;
    this.prop.visible = this.marker.visible = true;
    if (this.secondDisc) {
      this.secondDisc.begin(boss);
      this.secondDisc.root.visible = false;
    }
    this.outward.visible = true;
    this.returnPath.visible = !charge;
    this.outward.material.color.setHex(0xffae3a);
    this.marker.position.set(this.markedX, 0.12, charge ? SPIKE_Z : BANK_Z);
    this.prop.position.set(charge ? this.markedX : boss.x, charge ? 7 : 0.55, charge ? SPIKE_Z : boss.z);
    if (!charge) {
      placeStrip(this.outward, boss.x, boss.z, this.markedX, BANK_Z, 0.24);
      placeStrip(this.returnPath, this.markedX, BANK_Z, -this.markedX, DISC_END_Z, 0.24);
    } else {
      placeStrip(this.outward, boss.x, boss.z, boss.x, SPIKE_Z, 1.8);
    }
  }

  hide(): void {
    this.root.visible = false;
    this.horns.visible = false;
  }

  step(dt: number, boss: Position, playerX: number): Outcome {
    const previous = this.elapsed;
    this.elapsed += dt;
    this.marker.scale.setScalar(1 + 0.16 * Math.sin(this.elapsed * 12));
    if (this.kind === 'disc') {
      const result = this.disc(previous, playerX);
      if (!this.secondDisc) return result;
      if (result === 'finished') {
        this.prop.visible = this.marker.visible = this.returnPath.visible = false;
      }
      const secondElapsed = this.elapsed - 1.6;
      if (secondElapsed <= 0) return 'active';
      this.secondDisc.root.visible = true;
      return this.secondDisc.step(Math.min(dt, secondElapsed), boss, playerX);
    }

    this.prop.position.y = 1.5 + 5.5 * Math.max(0, 1 - this.elapsed / 0.55);
    if (previous < CHARGE_TRACK) {
      boss.x = THREE.MathUtils.lerp(boss.x, playerX, Math.min(1, dt * 6));
      placeStrip(this.outward, boss.x, boss.z, boss.x, SPIKE_Z, 1.8);
      if (this.elapsed >= CHARGE_TRACK) {
        this.horns.visible = true;
        this.outward.material.color.setHex(0xff5238);
        this.signal('locked');
      }
    }
    const rush = this.elapsed - CHARGE_TRACK - (this.rematch ? 0.45 : CHARGE_LOCK);
    if (rush <= 0) return 'active';
    boss.z = Math.min(SPIKE_Z, this.startZ + rush * (this.rematch ? 24 : 18));
    if (boss.z >= -0.9 && Math.abs(boss.x - playerX) < 1.25) this.hitOnce();
    if (boss.z < SPIKE_Z) return 'active';
    return Math.abs(boss.x - this.markedX) <= 1.2 ? 'shattered' : 'finished';
  }

  private disc(previous: number, playerX: number): Outcome {
    this.prop.rotation.y += 18 * (this.elapsed - previous);
    if (this.elapsed <= DISC_WARNING) return 'active';
    const distance = (this.elapsed - DISC_WARNING) * DISC_SPEED;
    const first = Math.hypot(this.markedX - this.startX, BANK_Z - this.startZ);
    const second = Math.hypot(2 * this.markedX, DISC_END_Z - BANK_Z);
    const returning = distance >= first;
    if (returning && (previous - DISC_WARNING) * DISC_SPEED < first) {
      this.signal('bounce');
      this.outward.visible = false;
    }
    const progress = returning ? Math.min(1, (distance - first) / second) : distance / first;
    const x = returning ? THREE.MathUtils.lerp(this.markedX, -this.markedX, progress)
      : THREE.MathUtils.lerp(this.startX, this.markedX, progress);
    const z = returning ? THREE.MathUtils.lerp(BANK_Z, DISC_END_Z, progress)
      : THREE.MathUtils.lerp(this.startZ, BANK_Z, progress);
    this.prop.position.set(x, 0.55, z);
    if (distance <= first + second && Math.hypot(x - playerX, z) <= DISC_RADIUS + 0.5) this.hitOnce();
    return distance >= first + second ? 'finished' : 'active';
  }

  private hitOnce(): void {
    if (this.hit) return;
    this.hit = true;
    this.signal('hit');
  }
}
