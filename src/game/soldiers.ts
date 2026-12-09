import { FIELD_ARMOR, UNIFORMS } from './uniforms';
import type { BiomeId } from './types';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lit, type LitMaterial } from './perf';

/**
 * Low-poly armored infantry built from vertex-colored boxes merged into single BufferGeometries, so a
 * whole army renders through a handful of InstancedMesh draw calls (body, legs, rifle, contact shadow).
 *
 * Every part is authored around the HIP joint (origin = hip, +Y up, facing -Z), so the engine can lean
 * the upper body and swing each leg from the hip with nothing more than an instance matrix.
 */

/** World-space height of the hip joint above the bridge deck. */
export const SOLDIER_HIP_Y = 0.42;
/** Sideways distance of each leg from the body centreline. */
export const SOLDIER_LEG_X = 0.085;

export interface FormationSlot {
  ox: number;
  oz: number;
  phase: number;
}

/** A box part that can hide faces of its neighbours (unit transform inverse + half extents). */
interface Occluder {
  inverse: THREE.Matrix4;
  hx: number;
  hy: number;
  hz: number;
}

interface Part {
  geo: THREE.BufferGeometry;
  occluder: Occluder | null;
}

/** Which never-seen faces `build()` strips. The chase camera is always above and behind the squad. */
interface CullOptions {
  /** Model is turned around to march toward the camera (+Z). */
  faceCamera?: boolean;
  /** Drop faces pointing straight down / straight away from the camera (upper bodies and rifles only:
   * legs swing far enough for boot soles and shin fronts to come into view). */
  directional?: boolean;
}

class PartBuilder {
  private parts: Part[] = [];
  private color = new THREE.Color();

  private push(
    geo: THREE.BufferGeometry,
    hex: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    half: [number, number, number] | null
  ): this {
    if (rx !== 0) geo.rotateX(rx);
    if (ry !== 0) geo.rotateY(ry);
    if (rz !== 0) geo.rotateZ(rz);
    geo.translate(x, y, z);
    geo.deleteAttribute('uv');

    // THREE.Color converts the sRGB hex into the linear working space vertex colors are expected in
    this.color.setHex(hex);
    const count = geo.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = this.color.r;
      colors[i * 3 + 1] = this.color.g;
      colors[i * 3 + 2] = this.color.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    let occluder: Occluder | null = null;
    if (half) {
      // Same order the geometry was transformed in: rotate X, then Y, then Z, then translate
      const m = new THREE.Matrix4().makeTranslation(x, y, z);
      m.multiply(new THREE.Matrix4().makeRotationZ(rz));
      m.multiply(new THREE.Matrix4().makeRotationY(ry));
      m.multiply(new THREE.Matrix4().makeRotationX(rx));
      occluder = { inverse: m.invert(), hx: half[0], hy: half[1], hz: half[2] };
    }
    this.parts.push({ geo, occluder });
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    return this.push(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz, [w / 2, h / 2, d / 2]);
  }

  /** Faceted cylinder; `turn` spins it so a flat facet (not an edge) faces forward. */
  cyl(rTop: number, rBottom: number, h: number, sides: number, x: number, y: number, z: number, hex: number): this {
    return this.push(new THREE.CylinderGeometry(rTop, rBottom, h, sides), hex, x, y, z, 0, Math.PI / sides, 0, null);
  }

  cone(r: number, h: number, x: number, y: number, z: number, hex: number, rx = 0, rz = 0): this {
    return this.push(new THREE.ConeGeometry(r, h, 4), hex, x, y, z, rx, 0, rz, null);
  }

  /**
   * Removes the triangles nobody can ever see, then drops the vertices only they used:
   *  - faces buried inside a neighbouring box (plates sunk into the chest, stacked leg segments...)
   *  - with `directional`: undersides and faces pointing away from the chase camera
   * The silhouette and every visible face are untouched; a trooper just stops paying for ~40% of
   * its triangles (x150 troopers and x50 raiders per horde, every frame).
   */
  private stripHiddenFaces(options: CullOptions): void {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const n = new THREE.Vector3();
    const centroid = new THREE.Vector3();
    const probe = new THREE.Vector3();
    const local = new THREE.Vector3();
    const awaySign = options.faceCamera ? -1 : 1;

    const buried = (self: Part): boolean => {
      // All probes (the triangle pulled in 1% and pushed 3mm off its own surface) inside ONE other box
      for (const other of this.parts) {
        if (other === self || !other.occluder) continue;
        const o = other.occluder;
        let inside = true;
        for (const v of [a, b, c, centroid]) {
          probe.copy(v).lerp(centroid, 0.01).addScaledVector(n, 0.003);
          local.copy(probe).applyMatrix4(o.inverse);
          if (Math.abs(local.x) > o.hx - 1e-4 || Math.abs(local.y) > o.hy - 1e-4 || Math.abs(local.z) > o.hz - 1e-4) {
            inside = false;
            break;
          }
        }
        if (inside) return true;
      }
      return false;
    };

    for (const part of this.parts) {
      const geo = part.geo;
      const index = geo.index;
      const position = geo.getAttribute('position');
      if (!index) continue;

      const kept: number[] = [];
      for (let i = 0; i < index.count; i += 3) {
        const ia = index.getX(i);
        const ib = index.getX(i + 1);
        const ic = index.getX(i + 2);
        a.fromBufferAttribute(position, ia);
        b.fromBufferAttribute(position, ib);
        c.fromBufferAttribute(position, ic);
        n.subVectors(b, a).cross(probe.subVectors(c, a)).normalize();
        centroid.copy(a).add(b).add(c).multiplyScalar(1 / 3);

        if (options.directional && (n.y < -0.95 || n.z * awaySign < -0.92)) continue;
        if (buried(part)) continue;
        kept.push(ia, ib, ic);
      }
      if (kept.length === index.count) continue;

      // Compact: keep only the vertices the surviving triangles reference
      const remap = new Map<number, number>();
      for (const old of kept) if (!remap.has(old)) remap.set(old, remap.size);
      const compacted = new THREE.BufferGeometry();
      for (const name of Object.keys(geo.attributes)) {
        const source = geo.getAttribute(name);
        const data = new Float32Array(remap.size * source.itemSize);
        for (const [old, next] of remap) {
          for (let k = 0; k < source.itemSize; k++) data[next * source.itemSize + k] = source.getComponent(old, k);
        }
        compacted.setAttribute(name, new THREE.BufferAttribute(data, source.itemSize));
      }
      compacted.setIndex(kept.map((old) => remap.get(old)!));
      geo.dispose();
      part.geo = compacted;
    }
    this.parts = this.parts.filter((part) => part.geo.index!.count > 0);
  }

  /** Merges every part into one geometry. `faceCamera` turns the model around to march toward +Z. */
  build(options: CullOptions = {}): THREE.BufferGeometry {
    this.stripHiddenFaces(options);
    const merged = mergeGeometries(
      this.parts.map((part) => part.geo),
      false
    );
    if (!merged) throw new Error('Soldier geometry merge failed');
    for (const p of this.parts) p.geo.dispose();
    this.parts = [];
    if (options.faceCamera) merged.rotateY(Math.PI);
    merged.computeBoundingSphere();
    // Shared across every army / horde: disposeObject3D must leave it alone
    merged.userData.shared = true;
    return merged;
  }
}

// ---------------------------------------------------------------------------
// Player trooper: steel-blue tactical knight with a two-handed carbine
// ---------------------------------------------------------------------------

export interface TrooperGeometry {
  body: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  rifle: THREE.BufferGeometry;
}

const trooperCache = new Map<string, TrooperGeometry>();

export function getTrooperGeometry(uniform: BiomeId | null = null, portrait = false): TrooperGeometry {
  const key = (uniform ?? 'standard') + (portrait ? '-portrait' : '');
  const cached = trooperCache.get(key);
  if (cached) return cached;
  const armor = uniform ? UNIFORMS[uniform].palette : FIELD_ARMOR;

  const upper = new PartBuilder()
    // Belt, hip pouches & dark waist so the chestplate reads as a separate armor piece
    .box(0.29, 0.085, 0.185, 0, 0.03, 0, armor.pack)
    .box(0.07, 0.09, 0.12, 0.165, 0.02, 0.02, 0xa58a55)
    .box(0.07, 0.09, 0.12, -0.165, 0.02, 0.02, 0xa58a55)
    .box(0.235, 0.11, 0.165, 0, 0.125, 0, armor.suit)
    // Chestplate + raised front plate
    .box(0.33, 0.2, 0.225, 0, 0.275, 0, armor.plate)
    .box(0.21, 0.12, 0.03, 0, 0.29, -0.12, armor.panel)
    .box(0.19, 0.045, 0.19, 0, 0.395, 0, armor.suit)
    // Field pack, bedroll & cyan squad beacon (what the chase camera sees most)
    .box(0.215, 0.2, 0.105, 0, 0.265, 0.16, armor.pack)
    .box(0.235, 0.06, 0.085, 0, 0.39, 0.165, 0xa9bdd4)
    .box(0.07, 0.07, 0.02, 0, 0.27, 0.218, armor.beacon)
    // Broad angled pauldrons with bright trim ridges
    .box(0.11, 0.085, 0.205, 0.19, 0.385, 0, armor.shoulder, 0, 0, -0.28)
    .box(0.11, 0.085, 0.205, -0.19, 0.385, 0, armor.shoulder, 0, 0, 0.28)
    .box(0.045, 0.03, 0.215, 0.178, 0.436, 0, armor.trim, 0, 0, -0.28)
    .box(0.045, 0.03, 0.215, -0.178, 0.436, 0, armor.trim, 0, 0, 0.28)
    // Faceted helmet: silver brim band, dark visor slit, fore-aft crest, rear neck guard
    .cyl(0.105, 0.135, 0.19, uniform ? 16 : 8, 0, 0.515, 0, armor.helmet)
    .cyl(0.142, 0.142, 0.04, 8, 0, 0.435, 0, 0xd5e2f0)
    .box(0.05, 0.05, 0.26, 0, 0.625, 0.005, armor.trim)
    .box(0.19, 0.045, 0.03, 0, 0.515, -0.112, armor.visor)
    .box(0.2, 0.07, 0.04, 0, 0.455, 0.125, armor.plate)
    // Right arm: tucked elbow, gauntlet on the pistol grip
    .box(0.095, 0.2, 0.105, 0.195, 0.27, 0, armor.suit, 0.15)
    .box(0.085, 0.085, 0.2, 0.1275, 0.19, -0.075, armor.panel, 0, 0.733)
    // Left arm: reaching across to the handguard
    .box(0.095, 0.105, 0.19, -0.1925, 0.285, -0.065, armor.suit, -0.6)
    .box(0.085, 0.085, 0.245, -0.095, 0.225, -0.215, armor.panel, 0, -0.841);
  if (uniform) {
    // Wrap the visor around the temples so the color reads from the chase camera.
    for (const side of [-1, 1]) {
      upper.box(0.021, 0.044, 0.115, side * 0.121, 0.51, -0.045, armor.visor);
      upper.box(0.019, 0.023, 0.13, side * 0.173, 0.32, 0.028, armor.trim, 0.18 * side);
    }
    // Stepped breastplate, helmet ridge and inset shoulder bands are visible in the larger portrait.
    upper.box(0.17, 0.05, 0.024, 0, 0.33, -0.14, armor.shoulder)
      .box(0.077, 0.04, 0.03, 0, 0.26, -0.137, armor.trim)
      .box(0.028, 0.016, 0.22, 0, 0.656, 0.005, armor.panel);
    for (const side of [-1, 1]) {
      upper.box(0.026, 0.012, 0.056, side * 0.20, 0.433, -0.025, armor.panel, 0, 0, -side * 0.28);
    }
    if (uniform === 'frost' || uniform === 'canyon') {
      upper.box(0.09, 0.03, 0.012, -0.052, 0.30, -0.144, armor.suit, 0, 0, -0.42);
      upper.box(0.055, 0.026, 0.012, 0.07, 0.279, -0.144, armor.plate, 0, 0, -0.42);
      upper.box(0.075, 0.014, 0.10, -0.044, 0.612, 0.006, armor.panel, 0, 0.52);
      upper.box(0.083, 0.05, 0.012, -0.05, 0.30, 0.216, armor.suit, 0, 0, -0.5);
    } else if (uniform === 'magma') {
      for (const side of [-1, 1]) {
        upper.box(0.012, 0.09, 0.014, side * 0.068, 0.282, -0.144, armor.beacon, 0, 0, -side * 0.35);
        upper.box(0.022, 0.15, 0.014, side * 0.072, 0.28, 0.218, armor.beacon, 0, 0, side * 0.27);
      }
    } else if (uniform === 'toxic') {
      for (const side of [-1, 1]) {
        upper.cyl(0.045, 0.045, 0.19, 8, side * 0.098, 0.28, 0.206, armor.panel);
        upper.cyl(0.047, 0.047, 0.026, 8, side * 0.098, 0.32, 0.206, armor.beacon);
      }
    } else {
      upper.box(0.024, 0.12, 0.024, 0, 0.293, -0.15, armor.trim, 0, 0, -0.48);
      upper.box(0.095, 0.16, 0.022, 0, 0.12, 0.17, armor.panel);
      upper.box(0.09, 0.025, 0.026, 0, 0.055, 0.17, armor.trim);
    }
  }
  const body = upper.build({ directional: !portrait });

  const leg = new PartBuilder()
    .box(0.125, 0.19, 0.14, 0, -0.105, 0, armor.suit)
    .box(0.14, 0.07, 0.165, 0, -0.215, -0.008, armor.shoulder)
    .box(0.135, 0.15, 0.15, 0, -0.31, 0, armor.plate)
    .box(0.145, 0.065, 0.215, 0, -0.39, -0.03, 0x121722)
    .build();

  // Carbine held on the centreline so the barrel slots between the troopers one rank ahead
  const rx = 0.02;
  const ry = 0.228;
  const rifle = new PartBuilder()
    .box(0.05, 0.085, 0.15, rx + 0.02, ry, 0.03, 0x232a35) // stock
    .box(0.06, 0.095, 0.2, rx, ry + 0.003, -0.15, 0x39424f) // receiver
    .box(0.04, 0.1, 0.055, rx, ry - 0.078, -0.16, 0x1a1f28, 0.2) // magazine
    .box(0.028, 0.035, 0.11, rx, ry + 0.066, -0.16, armor.beacon) // sight
    .box(0.052, 0.065, 0.15, rx, ry, -0.32, 0x566376) // handguard
    .box(0.028, 0.028, 0.11, rx, ry + 0.006, -0.445, 0xaab7c8) // barrel
    .box(0.044, 0.044, 0.045, rx, ry + 0.006, -0.49, 0x1a1f28) // muzzle brake
    .build({ directional: !portrait });

  const geometry = { body, leg, rifle };
  trooperCache.set(key, geometry);
  return geometry;
}

// ---------------------------------------------------------------------------
// Red horde raider: horned crimson-and-charcoal brute with a raised axe and shield
// ---------------------------------------------------------------------------

const R_CHAR = 0x2a1d1f; // charcoal
const R_DARK = 0x1a1213;
const R_PLATE = 0x8a1313; // dark-red armor
const R_CRIMSON = 0xc9281f;
const R_HOT = 0xff4a3a;
const R_BONE = 0xeadfc8;

export interface RaiderGeometry {
  body: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
}

let raiderCache: RaiderGeometry | null = null;

export function getRaiderGeometry(): RaiderGeometry {
  if (raiderCache) return raiderCache;

  // Authored facing -Z like the trooper, then turned around to march toward the squad (+Z)
  const body = new PartBuilder()
    .box(0.3, 0.085, 0.19, 0, 0.03, 0, R_DARK)
    .box(0.13, 0.17, 0.025, 0, -0.04, -0.105, R_CRIMSON) // ragged tabard
    .box(0.24, 0.11, 0.17, 0, 0.125, 0, R_CHAR)
    .box(0.35, 0.2, 0.235, 0, 0.275, 0, R_PLATE)
    .box(0.11, 0.13, 0.03, 0, 0.285, -0.125, R_HOT) // chest sigil
    .box(0.2, 0.16, 0.04, 0, 0.28, 0.13, R_CHAR)
    // Broad jagged shoulders: charcoal plates, crimson rims, bone spikes
    .box(0.15, 0.1, 0.23, 0.22, 0.385, 0, R_CHAR, 0, 0, -0.32)
    .box(0.15, 0.1, 0.23, -0.22, 0.385, 0, R_CHAR, 0, 0, 0.32)
    .box(0.16, 0.03, 0.24, 0.23, 0.335, 0, R_CRIMSON, 0, 0, -0.32)
    .box(0.16, 0.03, 0.24, -0.23, 0.335, 0, R_CRIMSON, 0, 0, 0.32)
    .cone(0.042, 0.17, 0.26, 0.475, 0, R_BONE, 0, -0.45)
    .cone(0.042, 0.17, -0.26, 0.475, 0, R_BONE, 0, 0.45)
    // Horned helmet: crimson brow band, burning eye slit, swept horns, red crest spike
    .cyl(0.1, 0.14, 0.2, 6, 0, 0.515, 0, 0x2e2224)
    .cyl(0.147, 0.147, 0.045, 6, 0, 0.445, 0, 0xb71c1c)
    .box(0.16, 0.04, 0.03, 0, 0.52, -0.105, 0xffc233)
    .cone(0.04, 0.2, 0.175, 0.61, 0, R_BONE, 0, -0.75)
    .cone(0.04, 0.2, -0.175, 0.61, 0, R_BONE, 0, 0.75)
    .cone(0.045, 0.16, 0, 0.695, 0, 0xff3b2e)
    // Weapon arm thrown up with a red-hot war axe
    .box(0.1, 0.2, 0.105, 0.21, 0.44, -0.04, R_CHAR, -0.47)
    .box(0.09, 0.14, 0.09, 0.21, 0.585, -0.1, R_PLATE, -0.3)
    .box(0.032, 0.5, 0.04, 0.21, 0.86, -0.14, 0x4a3530, -0.25)
    .box(0.03, 0.2, 0.2, 0.21, 0.983, -0.264, R_HOT, -0.25)
    .box(0.032, 0.22, 0.035, 0.21, 0.956, -0.371, 0xffb09a, -0.25)
    // Shield arm: charcoal rim, crimson face, bone boss
    .box(0.1, 0.2, 0.105, -0.21, 0.27, -0.02, R_CHAR, 0.2)
    .box(0.09, 0.09, 0.17, -0.2, 0.2, -0.11, R_PLATE)
    .box(0.25, 0.33, 0.03, -0.175, 0.21, -0.2, R_DARK)
    .box(0.2, 0.28, 0.03, -0.175, 0.21, -0.222, 0xc21d1d)
    .box(0.08, 0.08, 0.03, -0.175, 0.21, -0.245, R_BONE)
    .build({ faceCamera: true, directional: true });

  const leg = new PartBuilder()
    .box(0.13, 0.19, 0.145, 0, -0.105, 0, 0x1e1517)
    .box(0.145, 0.07, 0.17, 0, -0.215, -0.01, R_CRIMSON)
    .box(0.14, 0.15, 0.155, 0, -0.31, 0, 0x7d1212)
    .box(0.15, 0.065, 0.22, 0, -0.39, -0.03, 0x120c0d)
    .build({ faceCamera: true });

  raiderCache = { body, leg };
  return raiderCache;
}

// ---------------------------------------------------------------------------
// Shared contact shadow + materials
// ---------------------------------------------------------------------------

let shadowGeoCache: THREE.BufferGeometry | null = null;

/** Flat dark blob that sits just above the deck under every soldier. */
export function getContactShadowGeometry(): THREE.BufferGeometry {
  if (shadowGeoCache) return shadowGeoCache;
  const geo = new THREE.CircleGeometry(0.25, 10);
  geo.rotateX(-Math.PI / 2);
  geo.scale(1, 1, 1.2);
  geo.userData.shared = true;
  shadowGeoCache = geo;
  return geo;
}

function shared<T extends THREE.Material>(mat: T): T {
  mat.userData.shared = true;
  return mat;
}

export function createContactShadowMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
}

export function createTrooperMaterial(): LitMaterial {
  return lit({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.18,
    // Faint cool lift keeps the squad readable on the dark magma & crimson decks
    emissive: 0x1d3f66,
    emissiveIntensity: 0.5,
  });
}

export function createRifleMaterial(): LitMaterial {
  return lit({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0.3,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
}

let raiderMatCache: { body: LitMaterial; shadow: THREE.MeshBasicMaterial } | null = null;

/** One material pair shared by every horde on the bridge. */
export function getRaiderMaterials(): { body: LitMaterial; shadow: THREE.MeshBasicMaterial } {
  if (raiderMatCache) return raiderMatCache;
  raiderMatCache = {
    body: shared(
      lit({
        vertexColors: true,
        roughness: 0.55,
        metalness: 0.15,
        emissive: 0x5a0d0a,
        emissiveIntensity: 0.45,
      })
    ),
    shadow: shared(createContactShadowMaterial()),
  };
  return raiderMatCache;
}

// ---------------------------------------------------------------------------
// Formation
// ---------------------------------------------------------------------------

/**
 * Staggered ranks filled outward from the centre, so a squad of any size stays a tight, tidy block.
 * `aspect` > 1 squashes the block front-to-back (wider than it is deep).
 */
export function buildFormationSlots(count: number, dx: number, dz: number, aspect: number, halfWidth = Infinity): FormationSlot[] {
  const span = Math.ceil(Math.sqrt(count)) + 3;
  const rowSpan = Math.max(span, Math.ceil(count / (1 + 2 * Math.floor(halfWidth / dx))));
  const candidates: Array<{ ox: number; oz: number; d: number }> = [];
  for (let row = -rowSpan; row <= rowSpan; row++) {
    const shift = row % 2 === 0 ? 0 : 0.5;
    for (let col = -span; col <= span; col++) {
      const ox = (col + shift) * dx;
      if (Math.abs(ox) > halfWidth) continue;
      const oz = row * dz;
      candidates.push({ ox, oz, d: ox * ox + oz * aspect * (oz * aspect) });
    }
  }
  candidates.sort((a, b) => a.d - b.d);
  return candidates.slice(0, count).map((c) => ({
    ox: c.ox,
    oz: c.oz,
    // Loose cadence: neighbours are slightly out of step so the march feels alive, not robotic
    phase: Math.random() * 1.6,
  }));
}
