import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { QUALITY, lit } from '../game/perf';

/**
 * Instanced crowds for the swarm prototype: one low-poly figure per soldier, a uniform spatial hash
 * for neighbour queries, and the steering helpers both armies share.
 */

export interface InfantryPalette {
  tunic: number;
  head: number;
  visor: number;
  legs: number;
  weapon: number;
}

/** Bridge Assault trooper blues and raider reds. */
export const BLUE_ARMY: InfantryPalette = { tunic: 0x2a7bf0, head: 0x8fd0ff, visor: 0x10233f, legs: 0x1c3a6e, weapon: 0xd8dde2 };
export const RED_ARMY: InfantryPalette = { tunic: 0xe63e4a, head: 0xff7771, visor: 0x351b2b, legs: 0x542631, weapon: 0xa8acae };

/** Copy of `src/game/infantry.ts` with the colours as an argument. Feet at y = 0, facing +Z. */
export function infantryGeometry(palette: InfantryPalette): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  function part(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    geometry.translate(x, y, z);
    const tint = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  part(new THREE.BoxGeometry(0.26, 0.26, 0.18), palette.tunic, 0, 0.31, 0);
  part(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 6), palette.head, 0, 0.53, 0);
  part(new THREE.BoxGeometry(0.19, 0.045, 0.035), palette.visor, 0, 0.52, 0.12);
  for (const side of [-1, 1]) part(new THREE.BoxGeometry(0.095, 0.18, 0.13), palette.legs, side * 0.072, 0.095, 0);
  part(new THREE.BoxGeometry(0.07, 0.35, 0.07), palette.weapon, 0.18, 0.34, 0.04);
  const geometry = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return geometry;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Slot `i` of a sunflower (Vogel) disc: even density at any count, filled from the centre out. */
export function sunflowerX(i: number, spacing: number): number {
  return spacing * Math.sqrt(i + 0.5) * Math.cos(i * GOLDEN_ANGLE);
}
export function sunflowerZ(i: number, spacing: number): number {
  return spacing * Math.sqrt(i + 0.5) * Math.sin(i * GOLDEN_ANGLE);
}

// ---------------------------------------------------------------------------
// Uniform spatial hash
// ---------------------------------------------------------------------------

const TABLE = 4096;

export class SpatialHash {
  private head = new Int32Array(TABLE);
  private next: Int32Array;
  private cx: Int32Array;
  private cz: Int32Array;
  private x: Float32Array = new Float32Array(0);
  private z: Float32Array = new Float32Array(0);

  constructor(capacity: number, private cell: number) {
    this.next = new Int32Array(capacity);
    this.cx = new Int32Array(capacity);
    this.cz = new Int32Array(capacity);
  }

  private bucket(cx: number, cz: number): number {
    return ((cx * 73856093) ^ (cz * 19349663)) & (TABLE - 1);
  }

  build(x: Float32Array, z: Float32Array, count: number): void {
    this.x = x;
    this.z = z;
    this.head.fill(-1);
    for (let i = 0; i < count; i++) {
      const cx = Math.floor(x[i] / this.cell);
      const cz = Math.floor(z[i] / this.cell);
      this.cx[i] = cx;
      this.cz[i] = cz;
      const b = this.bucket(cx, cz);
      this.next[i] = this.head[b];
      this.head[b] = i;
    }
  }

  /** Index of the nearest item within `radius` of the point that `accept` allows, or -1. */
  nearest(px: number, pz: number, radius: number, accept?: (i: number) => boolean): number {
    const reach = Math.ceil(radius / this.cell);
    const pcx = Math.floor(px / this.cell);
    const pcz = Math.floor(pz / this.cell);
    let best = -1;
    let bestD = radius * radius;
    for (let gx = pcx - reach; gx <= pcx + reach; gx++) {
      for (let gz = pcz - reach; gz <= pcz + reach; gz++) {
        for (let i = this.head[this.bucket(gx, gz)]; i >= 0; i = this.next[i]) {
          // Two cells can share a bucket: only take items that really live in this cell
          if (this.cx[i] !== gx || this.cz[i] !== gz) continue;
          const dx = this.x[i] - px;
          const dz = this.z[i] - pz;
          const d = dx * dx + dz * dz;
          if (d < bestD && (!accept || accept(i))) {
            bestD = d;
            best = i;
          }
        }
      }
    }
    return best;
  }

  /**
   * Position-based separation: pushes item `i` away from every neighbour closer than `radius`.
   * Writes the push into `out` (x, z) and returns nothing; each pair shares the overlap half each.
   */
  separation(i: number, radius: number, out: { x: number; z: number }): void {
    const px = this.x[i];
    const pz = this.z[i];
    const pcx = this.cx[i];
    const pcz = this.cz[i];
    let ox = 0;
    let oz = 0;
    for (let gx = pcx - 1; gx <= pcx + 1; gx++) {
      for (let gz = pcz - 1; gz <= pcz + 1; gz++) {
        for (let j = this.head[this.bucket(gx, gz)]; j >= 0; j = this.next[j]) {
          if (j === i || this.cx[j] !== gx || this.cz[j] !== gz) continue;
          let dx = px - this.x[j];
          let dz = pz - this.z[j];
          let d = dx * dx + dz * dz;
          if (d >= radius * radius) continue;
          if (d < 1e-6) {
            // Stacked exactly (fresh spawns): split along a direction that differs per pair
            dx = ((i * 7 + j * 13) % 11) - 5;
            dz = ((i * 5 + j * 3) % 7) - 3 || 1;
            d = dx * dx + dz * dz;
            const s = 0.01 / Math.sqrt(d);
            dx *= s;
            dz *= s;
            d = 0.0001;
          }
          const dist = Math.sqrt(d);
          const push = ((radius - dist) / dist) * 0.5;
          ox += dx * push;
          oz += dz * push;
        }
      }
    }
    out.x = ox;
    out.z = oz;
  }
}

// ---------------------------------------------------------------------------
// Crowd
// ---------------------------------------------------------------------------

export interface Boulder {
  x: number;
  z: number;
  r: number;
}

const BOULDER_SKIN = 0.32;
const BOULDER_FEELER = 1.7;

/**
 * Bends a desired velocity around the boulders: the inward part fades out as a soldier closes in and
 * comes back as sideways slide, so a swarm parts and wraps instead of piling up. `tieBreak` picks a
 * side for a dead-centre approach (alternate it per soldier and the swarm splits evenly).
 */
export function steerAroundBoulders(
  x: number,
  z: number,
  v: { x: number; z: number },
  boulders: readonly Boulder[],
  tieBreak: number
): void {
  for (const b of boulders) {
    const dx = x - b.x;
    const dz = z - b.z;
    const reach = b.r + BOULDER_SKIN + BOULDER_FEELER;
    const d2 = dx * dx + dz * dz;
    if (d2 > reach * reach || d2 < 1e-6) continue;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const nz = dz / d;
    const radial = v.x * nx + v.z * nz;
    if (radial >= 0) continue;
    const w = Math.min(1, 1 - (d - b.r - BOULDER_SKIN) / BOULDER_FEELER);
    // Tangent pointing the way the soldier already drifts; a head-on approach uses its side of the rock
    let tx = -nz;
    let tz = nx;
    const along = v.x * tx + v.z * tz;
    const lateral = Math.abs(along) > 0.35 ? along : Math.abs(dx) > 0.12 ? dx * (tx > 0 ? 1 : -1) : tieBreak * (tx > 0 ? 1 : -1);
    if (lateral < 0) {
      tx = -tx;
      tz = -tz;
    }
    const inward = -radial * w;
    v.x += nx * inward + tx * inward * 0.95;
    v.z += nz * inward + tz * inward * 0.95;
  }
}

/** Hard constraint: nothing stands inside a boulder. */
export function pushOutOfBoulders(pos: { x: number; z: number }, boulders: readonly Boulder[]): void {
  for (const b of boulders) {
    const dx = pos.x - b.x;
    const dz = pos.z - b.z;
    const min = b.r + BOULDER_SKIN;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 0.001;
    pos.x = b.x + (dx / d) * min;
    pos.z = b.z + (dz / d) * min;
  }
}

/** Struct-of-arrays soldiers drawn by one InstancedMesh. Removal swaps the last soldier in. */
export class Crowd {
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vz: Float32Array;
  /** Free per-soldier number (the red army keeps its cluster id here). */
  readonly tag: Int16Array;
  /** Free per-soldier timer (melee wind-up). */
  readonly timer: Float32Array;
  readonly mesh: THREE.InstancedMesh;
  readonly hash: SpatialHash;
  count = 0;

  private heading: Float32Array;
  private phase: Float32Array;
  private dummy = new THREE.Object3D();

  constructor(readonly capacity: number, palette: InfantryPalette, private scale = 1) {
    this.x = new Float32Array(capacity);
    this.z = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vz = new Float32Array(capacity);
    this.tag = new Int16Array(capacity);
    this.timer = new Float32Array(capacity);
    this.heading = new Float32Array(capacity);
    this.phase = new Float32Array(capacity);
    this.hash = new SpatialHash(capacity, 1);
    const material = lit({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
    this.mesh = new THREE.InstancedMesh(infantryGeometry(palette), material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = QUALITY.shadows;
    this.mesh.count = 0;
    this.dummy.rotation.order = 'YXZ';
  }

  /** Adds a soldier; returns its index, or -1 when the army is at its cap. */
  add(x: number, z: number, heading: number, tag = 0): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.z[i] = z;
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.tag[i] = tag;
    this.timer[i] = 0;
    this.heading[i] = heading;
    this.phase[i] = Math.random() * Math.PI * 2;
    return i;
  }

  remove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last];
    this.z[i] = this.z[last];
    this.vx[i] = this.vx[last];
    this.vz[i] = this.vz[last];
    this.tag[i] = this.tag[last];
    this.timer[i] = this.timer[last];
    this.heading[i] = this.heading[last];
    this.phase[i] = this.phase[last];
  }

  clear(): void {
    this.count = 0;
  }

  rebuildHash(): void {
    this.hash.build(this.x, this.z, this.count);
  }

  /** Writes the instance matrices: soldiers face where they move and bob as they run. */
  sync(time: number, dt: number, restHeading: number): void {
    const d = this.dummy;
    d.scale.setScalar(this.scale);
    const turn = Math.min(1, dt * 10);
    for (let i = 0; i < this.count; i++) {
      const speed = Math.hypot(this.vx[i], this.vz[i]);
      const want = speed > 0.6 ? Math.atan2(this.vx[i], this.vz[i]) : restHeading;
      let delta = want - this.heading[i];
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      this.heading[i] += delta * turn;
      const run = Math.min(1, speed / 3);
      const w = time * 12 + this.phase[i];
      d.position.set(this.x[i], Math.abs(Math.sin(w)) * 0.07 * run * this.scale, this.z[i]);
      d.rotation.set(0.14 * run, this.heading[i], Math.sin(w) * 0.08 * run);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, this.count * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
