import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

class PartBuilder {
  private parts: THREE.BufferGeometry[] = [];
  private color = new THREE.Color();

  private push(geo: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): this {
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
    this.parts.push(geo);
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    return this.push(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
  }

  /** Faceted cylinder; `turn` spins it so a flat facet (not an edge) faces forward. */
  cyl(rTop: number, rBottom: number, h: number, sides: number, x: number, y: number, z: number, hex: number): this {
    return this.push(new THREE.CylinderGeometry(rTop, rBottom, h, sides), hex, x, y, z, 0, Math.PI / sides, 0);
  }

  cone(r: number, h: number, x: number, y: number, z: number, hex: number, rx = 0, rz = 0): this {
    return this.push(new THREE.ConeGeometry(r, h, 4), hex, x, y, z, rx, 0, rz);
  }

  /** Merges every part into one geometry. `faceCamera` turns the model around to march toward +Z. */
  build(faceCamera = false): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false);
    if (!merged) throw new Error('Soldier geometry merge failed');
    for (const p of this.parts) p.dispose();
    this.parts = [];
    if (faceCamera) merged.rotateY(Math.PI);
    merged.computeBoundingSphere();
    // Shared across every army / horde: disposeObject3D must leave it alone
    merged.userData.shared = true;
    return merged;
  }
}

// ---------------------------------------------------------------------------
// Player trooper: steel-blue tactical knight with a two-handed carbine
// ---------------------------------------------------------------------------

const T_SUIT = 0x1b2638; // dark undersuit
const T_PLATE = 0x3f7fd0; // steel-blue armor
const T_PLATE_LIGHT = 0x8dbcf2;
const T_SILVER = 0xb9d2ee;
const T_TRIM = 0xf2f7fd;
const T_PACK = 0x2a3344;
const T_GLOW = 0x4fe3ff;

export interface TrooperGeometry {
  body: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  rifle: THREE.BufferGeometry;
}

let trooperCache: TrooperGeometry | null = null;

export function getTrooperGeometry(): TrooperGeometry {
  if (trooperCache) return trooperCache;

  const body = new PartBuilder()
    // Belt, hip pouches & dark waist so the chestplate reads as a separate armor piece
    .box(0.29, 0.085, 0.185, 0, 0.03, 0, T_PACK)
    .box(0.07, 0.09, 0.12, 0.165, 0.02, 0.02, 0xa58a55)
    .box(0.07, 0.09, 0.12, -0.165, 0.02, 0.02, 0xa58a55)
    .box(0.235, 0.11, 0.165, 0, 0.125, 0, T_SUIT)
    // Chestplate + raised front plate
    .box(0.33, 0.2, 0.225, 0, 0.275, 0, T_PLATE)
    .box(0.21, 0.12, 0.03, 0, 0.29, -0.12, T_PLATE_LIGHT)
    .box(0.19, 0.045, 0.19, 0, 0.395, 0, T_SUIT)
    // Field pack, bedroll & cyan squad beacon (what the chase camera sees most)
    .box(0.215, 0.2, 0.105, 0, 0.265, 0.16, T_PACK)
    .box(0.235, 0.06, 0.085, 0, 0.39, 0.165, 0xa9bdd4)
    .box(0.07, 0.07, 0.02, 0, 0.27, 0.218, T_GLOW)
    // Broad angled pauldrons with bright trim ridges
    .box(0.11, 0.085, 0.205, 0.19, 0.385, 0, T_SILVER, 0, 0, -0.28)
    .box(0.11, 0.085, 0.205, -0.19, 0.385, 0, T_SILVER, 0, 0, 0.28)
    .box(0.045, 0.03, 0.215, 0.178, 0.436, 0, T_TRIM, 0, 0, -0.28)
    .box(0.045, 0.03, 0.215, -0.178, 0.436, 0, T_TRIM, 0, 0, 0.28)
    // Faceted helmet: silver brim band, dark visor slit, fore-aft crest, rear neck guard
    .cyl(0.105, 0.135, 0.19, 8, 0, 0.515, 0, 0x4a8ee0)
    .cyl(0.142, 0.142, 0.04, 8, 0, 0.435, 0, 0xd5e2f0)
    .box(0.05, 0.05, 0.26, 0, 0.625, 0.005, T_TRIM)
    .box(0.19, 0.045, 0.03, 0, 0.515, -0.112, 0x070b12)
    .box(0.2, 0.07, 0.04, 0, 0.455, 0.125, T_PLATE)
    // Right arm: tucked elbow, gauntlet on the pistol grip
    .box(0.095, 0.2, 0.105, 0.195, 0.27, 0, T_SUIT, 0.15)
    .box(0.085, 0.085, 0.2, 0.1275, 0.19, -0.075, T_PLATE_LIGHT, 0, 0.733)
    // Left arm: reaching across to the handguard
    .box(0.095, 0.105, 0.19, -0.1925, 0.285, -0.065, T_SUIT, -0.6)
    .box(0.085, 0.085, 0.245, -0.095, 0.225, -0.215, T_PLATE_LIGHT, 0, -0.841)
    .build();

  const leg = new PartBuilder()
    .box(0.125, 0.19, 0.14, 0, -0.105, 0, T_SUIT)
    .box(0.14, 0.07, 0.165, 0, -0.215, -0.008, T_SILVER)
    .box(0.135, 0.15, 0.15, 0, -0.31, 0, T_PLATE)
    .box(0.145, 0.065, 0.215, 0, -0.39, -0.03, 0x121722)
    .build();

  // Carbine held on the centreline so the barrel slots between the troopers one rank ahead
  const rx = 0.02;
  const ry = 0.228;
  const rifle = new PartBuilder()
    .box(0.05, 0.085, 0.15, rx + 0.02, ry, 0.03, 0x232a35) // stock
    .box(0.06, 0.095, 0.2, rx, ry + 0.003, -0.15, 0x39424f) // receiver
    .box(0.04, 0.1, 0.055, rx, ry - 0.078, -0.16, 0x1a1f28, 0.2) // magazine
    .box(0.028, 0.035, 0.11, rx, ry + 0.066, -0.16, T_GLOW) // sight
    .box(0.052, 0.065, 0.15, rx, ry, -0.32, 0x566376) // handguard
    .box(0.028, 0.028, 0.11, rx, ry + 0.006, -0.445, 0xaab7c8) // barrel
    .box(0.044, 0.044, 0.045, rx, ry + 0.006, -0.49, 0x1a1f28) // muzzle brake
    .build();

  trooperCache = { body, leg, rifle };
  return trooperCache;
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
    .build(true);

  const leg = new PartBuilder()
    .box(0.13, 0.19, 0.145, 0, -0.105, 0, 0x1e1517)
    .box(0.145, 0.07, 0.17, 0, -0.215, -0.01, R_CRIMSON)
    .box(0.14, 0.15, 0.155, 0, -0.31, 0, 0x7d1212)
    .box(0.15, 0.065, 0.22, 0, -0.39, -0.03, 0x120c0d)
    .build(true);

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

export function createTrooperMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.18,
    // Faint cool lift keeps the squad readable on the dark magma & crimson decks
    emissive: 0x1d3f66,
    emissiveIntensity: 0.5,
  });
}

export function createRifleMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0.3,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
}

let raiderMatCache: { body: THREE.MeshStandardMaterial; shadow: THREE.MeshBasicMaterial } | null = null;

/** One material pair shared by every horde on the bridge. */
export function getRaiderMaterials(): { body: THREE.MeshStandardMaterial; shadow: THREE.MeshBasicMaterial } {
  if (raiderMatCache) return raiderMatCache;
  raiderMatCache = {
    body: shared(
      new THREE.MeshStandardMaterial({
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
export function buildFormationSlots(count: number, dx: number, dz: number, aspect: number): FormationSlot[] {
  const span = Math.ceil(Math.sqrt(count)) + 3;
  const candidates: Array<{ ox: number; oz: number; d: number }> = [];
  for (let row = -span; row <= span; row++) {
    const shift = row % 2 === 0 ? 0 : 0.5;
    for (let col = -span; col <= span; col++) {
      const ox = (col + shift) * dx;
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
