import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { laneToX, type GateVisual } from './models';
import { createHpBarSprite, formatGateLabel } from './textures';
import { lit } from './perf';
import type { GateOp, GateSpec } from './types';
import { RALLY_POINT, WAVE_RELEASE, type Crossing } from './crossings';

// One low-poly figure per instance lets the final army cover the deck on phones.
function infantryGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  function part(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    geometry.translate(x, y, z);
    const tint = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  part(new THREE.BoxGeometry(0.26, 0.26, 0.18), 0xe63e4a, 0, 0.31, 0);
  part(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 6), 0xff7771, 0, 0.53, 0);
  part(new THREE.BoxGeometry(0.19, 0.045, 0.035), 0x351b2b, 0, 0.52, 0.12);
  for (const side of [-1, 1]) part(new THREE.BoxGeometry(0.095, 0.18, 0.13), 0x542631, side * 0.072, 0.095, 0);
  part(new THREE.BoxGeometry(0.07, 0.35, 0.07), 0xa8acae, 0.18, 0.34, 0.04);
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

class Formation {
  readonly root = new THREE.Group();
  readonly counter;
  readonly mesh;
  private readonly dummy = new THREE.Object3D();
  readonly initial: number;
  count: number;
  passed = false;
  contactCooldown = 0;

  constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    public at: number,
    public x: number,
    size: number,
    readonly wall: boolean,
  ) {
    this.initial = this.count = size;
    this.mesh = new THREE.InstancedMesh(geometry, material, size);
    this.mesh.frustumCulled = false;
    this.counter = createHpBarSprite(size, size);
    this.counter.sprite.position.y = wall ? 2.4 : 1.4;
    this.counter.sprite.scale.set(wall ? 4 : 2.7, wall ? 1.25 : 0.9, 1);
    this.root.add(this.mesh, this.counter.sprite);
    const columns = 34;
    for (let i = 0; i < this.count; i++) {
      if (this.wall) {
        const row = Math.floor(i / columns);
        // Stagger the surviving files as each rank breaks.
        this.dummy.position.set((((i * 13) % columns) - 16.5 + (row % 2) * 0.35) * 0.34, 0, -row * 0.36);
      } else {
        const r = 0.18 * Math.sqrt(i),
          theta = i * 2.4;
        this.dummy.position.set(r * Math.cos(theta), 0, r * Math.sin(theta));
      }
      this.dummy.rotation.y = 0.15 * Math.sin(i * 1.9);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.draw(0, 0);
  }

  approach(dt: number, distance: number, squadX: number, charging: boolean) {
    const gap = this.at - distance;
    if (gap > (charging ? 24 : 8) || gap < -1) return;
    if (!this.wall) {
      const step = (charging ? 5.5 : 0.8) * dt;
      this.x += THREE.MathUtils.clamp(squadX - this.x, -step, step);
    }
    if (charging) this.at = Math.max(distance + 1.1, this.at - 2.8 * dt);
  }

  draw(distance: number, time: number) {
    this.root.position.set(this.x, 0, distance - this.at);
    this.root.visible = !this.passed && this.count > 0 && this.root.position.z > (this.wall ? -150 : -65);
    if (!this.root.visible) return;
    this.mesh.position.y = 0.018 * Math.sin(time * 11);
    if (this.mesh.count !== this.count) {
      this.mesh.count = this.count;
      this.counter.update(this.count);
    }
  }
}

function treasureChest(color: number) {
  const root = new THREE.Group(),
    lid = new THREE.Group();
  function box(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
  ) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: tint }));
    part.position.set(x, y, z);
    parent.add(part);
  }
  box(root, 0, 0.51, 0, 2.2, 0.9, 1.35, 0x783e24);
  for (const x of [-0.78, 0.78]) box(root, x, 0.52, 0, 0.19, 0.95, 1.39, 0xffc45a);
  lid.position.set(0, 0.98, -0.68);
  box(lid, 0, 0.22, 0.68, 2.28, 0.46, 1.4, 0xb26b32);
  for (const x of [-0.78, 0.78]) box(lid, x, 0.22, 0.68, 0.2, 0.49, 1.43, 0xffcf71);
  box(lid, 0, 0.03, 1.41, 0.36, 0.43, 0.1, 0xffcf71);
  box(root, 0, 0.98, 0, 1.8, 0.12, 1.1, color);
  const ammo = new THREE.Group();
  for (const x of [-0.42, 0, 0.42]) {
    box(ammo, x, 0, 0, 0.25, 0.66, 0.26, 0xc79849);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), new THREE.MeshBasicMaterial({ color }));
    tip.position.set(x, 0.48, 0);
    ammo.add(tip);
  }
  ammo.rotation.z = -0.12;
  ammo.position.y = 0.5;
  root.add(lid, ammo);
  return { root, lid, ammo };
}

export class CrossingBattle {
  readonly root = new THREE.Group();
  private readonly guards: Formation[];
  private readonly relief: Formation[];
  private readonly wave: Formation;
  private readonly chest;
  private readonly tracers: THREE.InstancedMesh;
  private readonly tracerTransform = new THREE.Object3D();
  private volley = 0;
  private opening = 0;
  private pushStart = RALLY_POINT;
  halfWidth = 1;
  leg: 'outbound' | 'retreat' | 'push' = 'outbound';
  formationX = 0;

  constructor(readonly course: Crossing) {
    const geometry = infantryGeometry();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.guards = course.guards.map(
      ([at, lane, size]) => new Formation(geometry, material, at, laneToX(lane, 3), size, false),
    );
    this.relief = course.reliefGuards.map(
      ([at, lane, size]) => new Formation(geometry, material, at, laneToX(lane, 3), size, false),
    );
    this.relief.push(
      new Formation(geometry, material, course.length - 18, 0, Math.round(course.wave * 0.48), true),
    );
    for (const guard of this.relief) guard.root.visible = false;
    this.wave = new Formation(geometry, material, WAVE_RELEASE + 12, 0, course.wave, true);
    this.guards.push(this.wave);
    this.chest = treasureChest(course.prize.color);
    this.chest.root.position.z = -course.length;
    this.tracers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.055, 0.055, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xffdc84 }),
      7,
    );
    this.tracers.frustumCulled = false;
    this.tracers.count = 0;
    this.root.add(this.chest.root, this.tracers, ...[...this.guards, ...this.relief].map((g) => g.root));
  }

  scrollStep(distance: number, stride: number): number {
    if (this.leg === 'retreat') return -Math.min(stride, distance - RALLY_POINT);
    const end = this.leg === 'outbound' ? WAVE_RELEASE : this.course.length - 1.8;
    return Math.min(stride, Math.max(0, end - distance));
  }

  progress(distance: number): number {
    const retreatLength = WAVE_RELEASE - RALLY_POINT;
    const total = this.course.length - 1.8 + 2 * retreatLength;
    let travelled = distance;
    if (this.leg === 'retreat') travelled = WAVE_RELEASE + (WAVE_RELEASE - distance);
    if (this.leg === 'push') {
      const atRally = 2 * WAVE_RELEASE - this.pushStart;
      const pushFraction = (distance - this.pushStart) / (this.course.length - 1.8 - this.pushStart);
      return (atRally + pushFraction * (total - atRally)) / total;
    }
    return travelled / total;
  }

  positionSquad(playerX: number, halfWidth: number) {
    this.halfWidth = halfWidth;
    const edge = 6 - halfWidth;
    this.formationX = THREE.MathUtils.clamp(playerX, -edge, edge);
  }

  advance(dt: number, distance: number, troops: number, time: number) {
    let lost = 0,
      kills = 0,
      fired = false;
    const waveBefore = this.wave.count;
    let nextGates: GateSpec[] | undefined;
    if (this.leg === 'outbound' && distance >= WAVE_RELEASE) {
      this.leg = 'retreat';
      nextGates = this.course.retreatGates;
    }
    if (this.leg !== 'outbound' && this.wave.count > 0) {
      // The pursuing front gains on a backpedalling squad. Contact trades troops while both keep moving.
      const chaseSpeed = this.course.scrollSpeed + 0.55;
      this.wave.at = Math.max(distance + 1.1, this.wave.at - chaseSpeed * dt);
    }
    this.volley -= dt;

    this.tracers.visible = this.volley > 0.15;
    for (const guard of this.guards) {
      if (guard !== this.wave && !guard.passed && guard.count > 0) {
        guard.approach(dt, distance, this.formationX, this.leg === 'push');
      }
      guard.draw(distance, time);
      if (guard.passed || !guard.count || troops <= lost) continue;
      guard.contactCooldown -= dt;
      const z = guard.root.position.z;
      const guardRadius = 0.18 * Math.sqrt(guard.count);
      const aligned = guard.wall || Math.abs(this.formationX - guard.x) <= this.halfWidth + guardRadius;
      if (aligned && z >= -12 && z < -2 && this.volley <= 0) {
        this.volley = 0.24;
        fired = true;
        const hit = Math.min(guard.count, Math.ceil((troops - lost) / (guard.wall ? 95 : 55)));
        guard.count -= hit;
        kills += hit;
        this.tracers.visible = true;
        this.tracers.count = Math.min(7, troops - lost);
        for (let i = 0; i < this.tracers.count; i++) {
          const t = (i + 0.5) / this.tracers.count;
          const x = guard.wall ? this.formationX : THREE.MathUtils.lerp(this.formationX, guard.x, t);
          this.tracerTransform.position.set(x + 0.55 * Math.sin(i * 4), 0.75, z * t);
          this.tracerTransform.updateMatrix();
          this.tracers.setMatrixAt(i, this.tracerTransform.matrix);
        }
        this.tracers.instanceMatrix.needsUpdate = true;
      }
      if (z >= -1.7 && z <= 1 && aligned && guard.count && guard.contactCooldown <= 0) {
        guard.contactCooldown = 0.13;
        const exchange = Math.min(
          guard.count,
          troops - lost,
          Math.ceil(guard.initial / (guard === this.wave ? 17 : 6)),
        );
        guard.count -= exchange;
        kills += exchange;
        lost += exchange;
      }
      if (z > 1) guard.passed = true;
      guard.draw(distance, time);
    }
    const waveBroken = waveBefore > 0 && this.wave.count === 0;
    if (this.leg === 'retreat' && (waveBroken || distance <= RALLY_POINT)) {
      this.leg = 'push';
      this.pushStart = distance;
      nextGates = this.course.finalGates.filter((gate) => gate.z > distance + 8);
      for (const guard of this.relief) if (guard.at > distance + 8) this.guards.push(guard);
    }
    this.chest.root.position.z = distance - this.course.length;
    if (distance >= this.course.length - 1.8) {
      this.opening += dt;
      this.chest.lid.rotation.x = -Math.min(1.85, this.opening * 2.8);
      this.chest.ammo.position.y = 0.74 + Math.min(1.6, this.opening * 1.8);
    }
    return { lost, kills, fired, waveBroken, nextGates, chestOpened: this.opening >= 1.15 };
  }
}

/** A low, circular gate keeps the next formation visible beyond the fork. */
export function buildCrossingPad(op: GateOp, value: number, width: number): GateVisual {
  const root = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const refresh = (nextOp: GateOp, nextValue: number) => {
    ctx.clearRect(0, 0, 256, 128);
    ctx.font = '900 84px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#10233c';
    const label = formatGateLabel(nextOp, nextValue);
    ctx.strokeText(label, 128, 64);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 128, 64);
    texture.needsUpdate = true;
  };
  refresh(op, value);
  const color = op === 'mul' ? 0x41dcff : 0xffbe65;
  const radius = width / 2;
  const frameMat = lit({ color, emissive: color, emissiveIntensity: 0.6 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.105, 6, 36), frameMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.15;
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.14, 36),
    new THREE.MeshBasicMaterial({ color: 0x17384c }),
  );
  pad.position.y = 0.08;
  const panelMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.74), panelMat);
  sign.rotation.x = -Math.PI / 2;
  sign.position.y = 0.17;
  root.add(pad, rim, sign);
  return { root, texture, canvas, frameMat, panelMat, refresh };
}
