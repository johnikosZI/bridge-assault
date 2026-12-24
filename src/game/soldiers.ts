import { FIELD_ARMOR, UNIFORMS, ownsUniform, type ArmorPalette } from './uniforms';
import type { BiomeId, SaveData } from './types';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shadowStandIn } from './groundShadows';
import { lit, type LitMaterial } from './perf';
import { NO_GEAR, equippedLoadout, loadoutKey, type GunId, type HatId, type Loadout, type PackId } from './gear';
import { addAnchor, addCoffin, addDiver, addGraveWatch, addSleighGuard, addPumpkin, addTitanHunter, harpoonGun, reaperRifle } from './worldGear';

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

/** The two legs share a hip and rotate around X in opposite directions. Write both
 * transforms straight into the instance buffer, with just one sine/cosine pair. */
export function poseLegs(legs: THREE.InstancedMesh, slot: number, x: number, y: number, z: number, swing: number, size: number): void {
  const m = legs.instanceMatrix.array;
  const c = Math.cos(swing) * size, s = Math.sin(swing) * size;
  // All other components stay at the identity values set by InstancedMesh.
  for (let side = -1, i = slot * 32; side <= 1; side += 2, i += 16) {
    m[i] = size;
    m[i + 5] = m[i + 10] = c;
    m[i + 6] = -side * s;
    m[i + 9] = side * s;
    m[i + 12] = x + side * SOLDIER_LEG_X * size;
    m[i + 13] = y;
    m[i + 14] = z;
  }
}

/** Same XYZ rotation as Object3D, written directly to the instance buffer
 * without the intermediate quaternion and matrix copy for every marcher. */
export function poseBody(mesh: THREE.InstancedMesh, slot: number, x: number, y: number, z: number,
  tilt: number, turn: number, roll: number, size: number): void {
  const m = mesh.instanceMatrix.array, i = slot * 16;
  const a = Math.cos(tilt) * size, b = Math.sin(tilt) * size;
  const c = Math.cos(turn), d = Math.sin(turn);
  const e = Math.cos(roll), f = Math.sin(roll);
  m[i] = c * e * size;
  m[i + 1] = a * f + b * e * d;
  m[i + 2] = b * f - a * e * d;
  m[i + 4] = -c * f * size;
  m[i + 5] = a * e - b * f * d;
  m[i + 6] = b * e + a * f * d;
  m[i + 8] = d * size;
  m[i + 9] = -b * c;
  m[i + 10] = a * c;
  m[i + 12] = x;
  m[i + 13] = y;
  m[i + 14] = z;
}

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

export class PartBuilder {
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

  /** Faceted cylinder with a rotation (bedrolls, canisters lying on their side). */
  rod(r: number, len: number, sides: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    return this.push(new THREE.CylinderGeometry(r, r, len, sides), hex, x, y, z, rx, ry, rz, null);
  }

  /** Tapered faceted cylinder or cone (rTop 0) with a rotation: hat crowns, horns, thrusters. */
  taper(rTop: number, rBottom: number, h: number, sides: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    return this.push(new THREE.CylinderGeometry(rTop, rBottom, h, sides), hex, x, y, z, rx, ry, rz, null);
  }

  /** Low-poly half sphere (helmet shells, shoulder caps), base at y, scaled to `r`*`sx` x `h` x `r`*`sz`. */
  dome(r: number, h: number, sides: number, x: number, y: number, z: number, hex: number, sx = 1, sz = 1): this {
    const geo = new THREE.SphereGeometry(1, sides, 3, 0, Math.PI * 2, 0, Math.PI / 2);
    geo.scale(r * sx, h, r * sz);
    return this.push(geo, hex, x, y, z, 0, Math.PI / sides, 0, null);
  }

  /** Box whose top and bottom widths differ (cloaks, coat hems, coffin lids). */
  wedge(top: number, bottom: number, h: number, d: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    const geo = new THREE.BoxGeometry(1, h, d);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getY(i) > 0 ? top : bottom));
    geo.computeVertexNormals();
    return this.push(geo, hex, x, y, z, rx, ry, rz, null);
  }

  /** Squashed ball with every other meridian drawn in by `rib` (a pumpkin; rib 0 is a round helmet). */
  gourd(r: number, h: number, sides: number, x: number, y: number, z: number, hex: number, rib = 0.1): this {
    const geo = new THREE.SphereGeometry(1, sides, 5);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const pull = 1 - (i % (sides + 1)) % 2 * rib;
      p.setXYZ(i, p.getX(i) * r * pull, p.getY(i) * h, p.getZ(i) * r * pull);
    }
    geo.computeVertexNormals();
    return this.push(geo, hex, x, y, z, 0, 0, 0, null);
  }

  /** Small faceted ball (gloves, lenses). */
  ball(r: number, x: number, y: number, z: number, hex: number, sy = 1): this {
    const geo = new THREE.SphereGeometry(1, 5, 3);
    geo.scale(r, r * sy, r);
    return this.push(geo, hex, x, y, z, 0, 0, 0, null);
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
// Player trooper: chunky toy soldier with a round helmet and a two-handed carbine
// ---------------------------------------------------------------------------

export interface TrooperGeometry {
  body: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
  rifle: THREE.BufferGeometry;
}

const trooperCache = new Map<string, TrooperGeometry>();

export function getEquippedTrooperGeometry(save: SaveData, mobile = false): TrooperGeometry {
  const uniform = save.equippedUniform;
  const owned = uniform && ownsUniform(save, uniform) ? uniform : null;
  const gear = equippedLoadout(save);
  return mobile ? mobileTrooper(owned, gear) : getTrooperGeometry(owned, false, gear);
}

/** The equipped trooper turned around to march at the squad (turncoats.ts). */
export function getTurnedTrooperGeometry(save: SaveData): TrooperGeometry {
  const uniform = save.equippedUniform;
  return mobileTrooper(uniform && ownsUniform(save, uniform) ? uniform : null, equippedLoadout(save), true);
}

/** From the phone chase camera each soldier is about 20 pixels high. Preserve
 * the helmet stripe, loadout, uniform and independent stride, but leave out
 * details hidden by the pack or smaller than a pixel in a moving formation. */
function mobileTrooper(uniform: BiomeId | null, gear: Loadout, turned = false): TrooperGeometry {
  const key = (turned ? 'turned:' : 'march:') + (uniform ?? 'standard') + ':' + loadoutKey(gear);
  const cached = trooperCache.get(key);
  if (cached) return cached;
  const a = uniform ? UNIFORMS[uniform].palette : FIELD_ARMOR;
  const b = new PartBuilder()
    .box(.31, .32, .22, 0, .155, 0, a.plate)
    .box(.27, .2, .23, 0, .43, 0, 0xf2c39b);
  for (const s of [-1, 1]) {
    b.box(.11, .19, .16, s*.2, .187, -.022, a.suit, -.26)
      .box(.135, .083, .192, s*.194, .269, 0, a.shoulder)
      .box(.098, .09, .22, s*.103, .154, -.173, a.panel, 0, .65*s);
  }
  if (gear.hat) addHat(b, gear.hat, a, false);
  else {
    b.dome(.19, .18, 7, 0, .49, 0, a.helmet, 1.06, 1.12)
      .box(.31, .12, .08, 0, .44, .1, a.helmet)
      .cyl(.214, .214, .044, 7, 0, .49, 0, a.panel)
      .box(.058, .036, .25, 0, .663, 0, a.trim)
      .box(.058, .04, .146, 0, .61, .15, a.trim, .8)
      .box(.126, .04, .032, 0, .51, .207, a.beacon);
    if (uniform === 'crimson') b.box(.046, .114, .245, 0, .7, .025, a.beacon);
  }
  if (gear.pack || uniform === 'toxic') addPack(b, gear.pack, a, false);
  else {
    b.box(.247,.24,.13,0,.193,.165,a.pack)
      .box(.29,.087,.1,0,.322,.165,0xa9bdd4);
    for (const s of [-1,1]) b.box(.12,.044,.02,.046*s,.19,.238,a.beacon,0,0,.48*s);
  }
  if (uniform === 'toxic' && !gear.pack) {
    for (const s of [-1,1]) b.box(.083,.225,.08,.08*s,.21,.26,a.panel).box(.084,.036,.085,.08*s,.287,.26,a.beacon);
  }
  if (uniform === 'crimson' && !gear.pack) b.box(.26,.24,.02,0,.12,.26,a.shoulder,-.12);
  if (uniform === 'canyon' || uniform === 'frost') b.box(.26,.054,.23,0,.335,0,a.trim);
  else if (uniform === 'hollow') addGraveWatch(b, a, {hat: !gear.hat, pack: !gear.pack}, false);
  else if (uniform === 'titan') addTitanHunter(b, a, {hat: !gear.hat, pack: !gear.pack}, false);
  else if (uniform === 'holiday') addSleighGuard(b, a, {hat: !gear.hat, pack: !gear.pack}, false);
  // Faces hidden from the chase camera are dropped, so a trooper marching at it needs his own cut (and eyes).
  if (turned) for (const s of [-1,1]) b.box(.062,.042,.05,s*.062,.435,-.13,0xffffff);
  const cull = {directional: true, faceCamera: turned};
  const leg = new PartBuilder()
    .box(.14,.335,.165,0,-.167,0,a.plate)
    .box(.16,.085,.23,0,-.378,-.03,0x121722).build({faceCamera: turned});
  const gun = gear.gun ? buildGun(gear.gun, a, false) : new PartBuilder()
    .box(.078,.103,.39,.02,.185,-.16,0x39424f)
    .box(.045,.043,.16,.02,.19,-.427,0xaab7c8);
  const geometry = { body: b.build(cull), leg, rifle: gun.build(cull) };
  trooperCache.set(key, geometry);
  return geometry;
}

export function getTrooperGeometry(uniform: BiomeId | null = null, portrait = false, gear: Loadout = NO_GEAR): TrooperGeometry {
  const key = (uniform ?? 'standard') + (portrait ? '-portrait' : '') + ':' + loadoutKey(gear);
  const cached = trooperCache.get(key);
  if (cached) return cached;
  const armor = uniform ? UNIFORMS[uniform].palette : FIELD_ARMOR;

  // Chunky toy soldier proportions: a big round helmet over a face,
  // a short rounded vest, capped shoulders, gloves and a backpack with a bedroll (what the chase camera sees).
  const SKIN = 0xf2c39b;
  const GLOVE = 0x3b3128;
  const upper = new PartBuilder()
    // Belt, pouches and a short belly
    .box(0.3, 0.07, 0.2, 0, 0.02, 0, armor.pack)
    .box(0.075, 0.08, 0.11, 0.165, 0.02, -0.01, 0xa58a55)
    .box(0.075, 0.08, 0.11, -0.165, 0.02, -0.01, 0xa58a55)
    .box(0.26, 0.1, 0.18, 0, 0.09, 0, armor.suit)
    // Rounded vest: two crossed boxes read as a chamfered barrel from every angle
    .box(0.33, 0.17, 0.21, 0, 0.21, 0, armor.plate)
    .box(0.28, 0.19, 0.25, 0, 0.21, 0, armor.plate)
    .box(0.17, 0.09, 0.03, 0, 0.215, -0.13, armor.panel)
    .box(0.2, 0.04, 0.18, 0, 0.31, 0, armor.suit)
    // Capped shoulders
    .dome(0.085, 0.07, 6, 0.185, 0.27, 0, armor.shoulder, 1, 1.15)
    .dome(0.085, 0.07, 6, -0.185, 0.27, 0, armor.shoulder, 1, 1.15)
    // Big head: face and eyes
    .box(0.27, 0.2, 0.23, 0, 0.43, -0.005, SKIN)
    .box(0.036, 0.05, 0.02, 0.06, 0.43, -0.123, 0x161a22)
    .box(0.036, 0.05, 0.02, -0.06, 0.43, -0.123, 0x161a22)
    // Right arm: elbow tucked, glove on the pistol grip
    .box(0.1, 0.15, 0.11, 0.2, 0.19, 0, armor.suit, 0.2)
    .box(0.09, 0.085, 0.17, 0.13, 0.14, -0.08, armor.panel, 0, 0.7)
    .ball(0.052, 0.07, 0.15, -0.16, GLOVE)
    // Left arm: reaching across to the handguard
    .box(0.1, 0.11, 0.17, -0.195, 0.2, -0.06, armor.suit, -0.55)
    .box(0.09, 0.085, 0.2, -0.1, 0.165, -0.2, armor.panel, 0, -0.84)
    .ball(0.052, -0.005, 0.17, -0.29, GLOVE);
  addHat(upper, gear.hat, armor, portrait);
  addPack(upper, gear.pack, armor, portrait);
  if (uniform === 'frost' || uniform === 'canyon') {
    // Scarf and a diagonal chest strap
    upper.box(0.25, 0.05, 0.22, 0, 0.335, 0, armor.trim)
      .box(0.05, 0.26, 0.02, 0.0, 0.2, -0.128, armor.shoulder, 0, 0, 0.62);
    if (!gear.pack) upper.box(0.06, 0.13, 0.025, 0.06, 0.29, 0.14, armor.trim, 0, 0, -0.2);
  } else if (uniform === 'magma') {
    // Glowing seams on the vest (and the standard backpack)
    for (const side of [-1, 1]) {
      upper.box(0.016, 0.13, 0.016, side * 0.075, 0.215, -0.147, armor.beacon, 0, 0, -side * 0.3);
      if (!gear.pack) upper.box(0.022, 0.15, 0.014, side * 0.08, 0.2, 0.228, armor.beacon, 0, 0, side * 0.25);
    }
  } else if (uniform === 'toxic') {
    // Twin air tanks and a mask filter
    if (!gear.pack) {
      for (const side of [-1, 1]) {
        upper.cyl(0.045, 0.045, 0.2, 8, side * 0.08, 0.2, 0.245, armor.panel)
          .cyl(0.047, 0.047, 0.026, 8, side * 0.08, 0.27, 0.245, armor.beacon);
      }
    }
    upper.rod(0.045, 0.05, 8, 0, 0.375, -0.135, armor.panel, Math.PI / 2);
  } else if (uniform === 'crimson') {
    // Plume (on the standard helmet) and a short cape
    if (!gear.hat) upper.box(0.04, 0.1, 0.24, 0, 0.69, 0.02, armor.trim).box(0.03, 0.06, 0.18, 0, 0.75, 0.03, armor.beacon);
    if (!gear.pack) upper.box(0.26, 0.24, 0.02, 0, 0.12, 0.24, armor.shoulder, -0.12);
  } else if (uniform === 'hollow') {
    addGraveWatch(upper, armor, {hat: !gear.hat, pack: !gear.pack}, true);
  } else if (uniform === 'titan') {
    addTitanHunter(upper, armor, {hat: !gear.hat, pack: !gear.pack}, true);
  } else if (uniform === 'holiday') {
    addSleighGuard(upper, armor, {hat: !gear.hat, pack: !gear.pack}, true);
  }
  const body = upper.build({ directional: !portrait });

  const leg = new PartBuilder()
    .box(0.13, 0.18, 0.15, 0, -0.1, 0, armor.suit)
    .box(0.145, 0.06, 0.165, 0, -0.2, -0.01, armor.shoulder)
    .box(0.14, 0.13, 0.15, 0, -0.3, 0, armor.plate)
    .box(0.16, 0.08, 0.23, 0, -0.38, -0.03, 0x121722)
    .build();

  const rifle = buildGun(gear.gun, armor, portrait).build({ directional: !portrait });

  const geometry = { body, leg, rifle };
  trooperCache.set(key, geometry);
  return geometry;
}


// Prestige pieces share enamel, gold and crystal vertex colors. Small inlays
// are exclusive to portraits, where the front faces and fine details show up.
const ENAMEL = 0x19204c, GOLD = 0xffad22, SUN = 0xffe085, GEM = 0x22eaff;

// Head of the trooper is a 0.27 x 0.2 x 0.23 box centred 0.43 above the hip (top at 0.53).
function addHat(b: PartBuilder, hat: HatId | null, armor: ArmorPalette, portrait: boolean): void {
  if (!hat) {
    // Standard round helmet: back skirt, shell, brim, strap band and goggles pushed up on the front
    b.box(0.3, 0.11, 0.08, 0, 0.45, 0.1, armor.helmet)
      .dome(0.185, 0.18, 8, 0, 0.49, 0, armor.helmet, 1.06, 1.12)
      .cyl(0.214, 0.214, 0.034, 8, 0, 0.49, 0, armor.panel)
      .cyl(0.19, 0.19, 0.036, 8, 0, 0.555, 0, armor.suit)
      .box(0.056, 0.037, 0.22, 0, 0.663, 0, armor.trim)
      .box(0.056, 0.037, 0.14, 0, 0.612, 0.144, armor.trim, 0.8)
      .box(0.13, 0.038, 0.035, 0, 0.5, 0.203, armor.beacon)
      .box(0.22, 0.06, 0.05, 0, 0.565, -0.185, armor.trim)
      .ball(0.038, 0.054, 0.565, -0.212, armor.visor)
      .ball(0.038, -0.054, 0.565, -0.212, armor.visor);
    return;
  }
  const STEEL = 0x9fb0c2;
  if (hat === 'hardhat') {
    b.box(0.3, 0.1, 0.08, 0, 0.46, 0.1, 0x3b3128)
      .dome(0.18, 0.17, 8, 0, 0.5, 0, 0xffc21a, 1.05, 1.1)
      .cyl(0.215, 0.215, 0.028, 8, 0, 0.5, 0, 0xf0b000)
      .box(0.24, 0.03, 0.12, 0, 0.505, -0.2, 0xf0b000)
      .box(0.045, 0.05, 0.3, 0, 0.645, 0.01, 0xffd54a)
      .ball(0.035, 0, 0.6, -0.2, 0xfff4c0);
  } else if (hat === 'beret') {
    b.box(0.29, 0.09, 0.07, 0, 0.47, 0.1, 0x2b241e)
      .cyl(0.175, 0.17, 0.05, 8, 0, 0.535, 0, 0x7c1d2b)
      .dome(0.19, 0.08, 8, 0.03, 0.555, 0.01, 0x8f2232, 1.08, 1.0)
      .box(0.05, 0.055, 0.02, 0.07, 0.555, -0.172, 0xffcf4a);
  } else if (hat === 'viking') {
    b.box(0.3, 0.1, 0.08, 0, 0.46, 0.1, STEEL)
      .dome(0.18, 0.17, 8, 0, 0.5, 0, STEEL, 1.05, 1.08)
      .cyl(0.2, 0.2, 0.04, 8, 0, 0.51, 0, 0x6b4a2e)
      .box(0.03, 0.12, 0.03, 0, 0.47, -0.135, STEEL)
      .box(0.035, 0.035, 0.36, 0, 0.66, 0, 0x6b4a2e);
    for (const side of [-1, 1]) {
      b.taper(0.0, 0.05, 0.2, 6, side * 0.235, 0.62, 0, 0xf1e6cc, 0, 0, -side * 0.6)
        .taper(0.05, 0.055, 0.06, 6, side * 0.185, 0.56, 0, 0xd9c9a6, 0, 0, -side * 1.0);
    }
  } else if (hat === 'knight') {
    b.box(0.31, 0.24, 0.27, 0, 0.45, 0, STEEL)
      .dome(0.17, 0.1, 8, 0, 0.57, 0, STEEL, 1.05, 1.0)
      .box(0.22, 0.03, 0.02, 0, 0.46, -0.142, 0x10141b)
      .box(0.03, 0.09, 0.02, 0, 0.4, -0.142, 0x10141b)
      .box(0.32, 0.03, 0.28, 0, 0.35, 0, 0x7d8da0)
      .box(0.05, 0.13, 0.24, 0, 0.71, 0.04, 0xd8282c)
      .box(0.04, 0.08, 0.1, 0, 0.69, 0.18, 0xb01d22, 0.5);
  } else if (hat === 'sunCrown') {
    b.box(.31, .21, .29, 0, .445, 0, ENAMEL)
      .dome(.185, .145, 8, 0, .53, 0, 0x35358a)
      .cyl(.218, .198, .071, 8, 0, .538, 0, GOLD)
      .cone(.093, .23, 0, .665, 0, SUN)
      .box(.095, .095, .036, 0, .555, .194, GEM, 0, 0, Math.PI / 4);
    for (const side of [-1, 1]) {
      b.cone(.076, .23, side * .215, .624, 0, GOLD, 0, -side * .53);
      if (portrait) {
        b.box(.113, .032, .014, side * .077, .452, -.146, GEM, 0, 0, side * .18)
          .box(.035, .132, .04, side * .143, .402, -.14, GOLD, 0, 0, -side * .15)
          .cone(.04, .125, side * .125, .632, -.115, SUN, 0, -side * .2);
      }
    }
    if (portrait) {
      b.box(.119, .119, .042, 0, .563, -.202, SUN, 0, 0, Math.PI / 4)
        .box(.076, .076, .044, 0, .563, -.215, GEM, 0, 0, Math.PI / 4);
    }
  } else if (hat === 'pumpkin') {
    addPumpkin(b, portrait);
  } else if (hat === 'diver') {
    addDiver(b, portrait);
  } else {
    hat satisfies 'wizard';
    // Wizard: wide brim, bent cone, gold band and a little star
    b.box(0.29, 0.1, 0.07, 0, 0.46, 0.1, 0x3a2a6a)
      .cyl(0.27, 0.27, 0.03, 8, 0, 0.52, 0, 0x45307d)
      .taper(0.12, 0.17, 0.16, 8, 0, 0.61, 0, 0x553a9a)
      .taper(0.05, 0.12, 0.17, 8, 0, 0.765, 0.03, 0x5d42a8, 0.2)
      .taper(0.0, 0.05, 0.13, 6, 0, 0.9, 0.09, 0x6a4bbd, 0.55)
      .cyl(0.172, 0.172, 0.04, 8, 0, 0.56, 0, 0xffc83d)
      .box(0.05, 0.05, 0.02, 0.07, 0.64, -0.155, 0xfff0a0, 0, 0, 0.78);
  }
}

// The standard pack sits behind the vest at z 0.165, y 0.2 (the chase camera sees it most).
function addPack(b: PartBuilder, pack: PackId | null, armor: ArmorPalette, portrait: boolean): void {
  if (!pack) {
    b.box(0.24, 0.2, 0.12, 0, 0.2, 0.165, armor.pack)
      .box(0.25, 0.05, 0.13, 0, 0.285, 0.165, armor.panel)
      .rod(0.052, 0.3, 8, 0, 0.335, 0.165, 0xa9bdd4, 0, 0, Math.PI / 2)
      .box(0.115, 0.04, 0.02, 0.043, 0.19, 0.228, armor.beacon, 0, 0, 0.48)
      .box(0.115, 0.04, 0.02, -0.043, 0.19, 0.228, armor.beacon, 0, 0, -0.48);
  } else if (pack === 'radio') {
    b.box(0.25, 0.26, 0.13, 0, 0.21, 0.17, 0x3d4a32)
      .box(0.18, 0.08, 0.02, 0, 0.26, 0.24, 0x1f2619)
      .box(0.04, 0.04, 0.02, -0.05, 0.26, 0.252, 0xff5a3a)
      .box(0.04, 0.04, 0.02, 0.04, 0.26, 0.252, 0x7dff8a)
      .box(0.016, 0.5, 0.016, 0.085, 0.58, 0.2, 0x1a1f28, 0.18)
      .ball(0.025, 0.085, 0.83, 0.245, 0xff3a2a);
  } else if (pack === 'medic') {
    b.box(0.25, 0.24, 0.13, 0, 0.2, 0.17, 0xf2f4f6)
      .box(0.26, 0.05, 0.14, 0, 0.32, 0.17, 0xc9d1d8)
      .box(0.14, 0.04, 0.02, 0, 0.2, 0.24, 0xe02a2a)
      .box(0.04, 0.14, 0.02, 0, 0.2, 0.241, 0xe02a2a);
  } else if (pack === 'crate') {
    b.box(0.29, 0.26, 0.17, 0, 0.22, 0.19, 0x9a6a3a)
      .box(0.3, 0.035, 0.18, 0, 0.3, 0.19, 0x5b636e)
      .box(0.3, 0.035, 0.18, 0, 0.14, 0.19, 0x5b636e)
      .box(0.12, 0.05, 0.02, 0, 0.22, 0.28, 0xffd54a);
  } else if (pack === 'sunWings') {
    b.box(.205, .205, .098, 0, .203, .17, ENAMEL, 0, 0, Math.PI / 4);
    // Each feather fans out from a common pivot behind the jewel.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const angle = .78 + i * .44, length = .46 - i * .085;
        b.cone(.084, length, side * (.056 + Math.sin(angle) * length / 2),
          .19 + Math.cos(angle) * length / 2, .22 + i * .01, [SUN, GOLD, 0xe97417][i], 0, -side * angle);
        if (portrait) {
          b.cone(.03, length * .68, side * (.065 + Math.sin(angle) * length * .34),
            .19 + Math.cos(angle) * length * .34, .276 + i * .01, SUN, 0, -side * angle);
        }
      }
    }
    b.box(.156, .156, .046, 0, .182, .302, GOLD, 0, 0, Math.PI / 4)
      .box(.1, .1, .056, 0, .182, .319, 0x168aff, 0, 0, Math.PI / 4);
    if (portrait) b.box(.06, .06, .04, 0, .19, .344, GEM, 0, 0, Math.PI / 4);
  } else if (pack === 'coffin') {
    addCoffin(b, portrait);
  } else if (pack === 'anchor') {
    addAnchor(b, portrait);
  } else {
    pack satisfies 'rocket';
    // Rocket pack: twin tanks, nozzles and hot exhaust glow
    b.box(0.2, 0.18, 0.06, 0, 0.22, 0.14, 0x3a4250);
    for (const side of [-1, 1]) {
      b.cyl(0.06, 0.06, 0.28, 8, side * 0.075, 0.23, 0.2, 0xc9d3de)
        .taper(0.0, 0.06, 0.07, 8, side * 0.075, 0.405, 0.2, 0xe23b2b)
        .taper(0.05, 0.035, 0.05, 8, side * 0.075, 0.065, 0.2, 0x262b33)
        .taper(0.04, 0.0, 0.08, 6, side * 0.075, 0.0, 0.2, 0xffa53a);
    }
  }
}

// Guns are held on the centreline (x 0.02, y 0.185 above the hip) with the muzzle near z -0.5.
function buildGun(gun: GunId | null, armor: ArmorPalette, portrait: boolean): PartBuilder {
  const x = 0.02;
  const y = 0.185;
  const g = new PartBuilder();
  if (!gun) {
    return g
      .box(0.06, 0.095, 0.15, x + 0.02, y, 0.03, 0x232a35) // stock
      .box(0.075, 0.11, 0.21, x, y + 0.003, -0.15, 0x39424f) // receiver
      .box(0.05, 0.11, 0.06, x, y - 0.085, -0.16, 0x1a1f28, 0.2) // magazine
      .box(0.034, 0.04, 0.11, x, y + 0.074, -0.16, armor.beacon) // sight
      .box(0.064, 0.075, 0.15, x, y, -0.32, 0x566376) // handguard
      .box(0.034, 0.034, 0.1, x, y + 0.006, -0.44, 0xaab7c8) // barrel
      .box(0.054, 0.054, 0.05, x, y + 0.006, -0.49, 0x1a1f28); // muzzle brake
  }
  if (gun === 'smg') {
    return g
      .box(0.08, 0.12, 0.26, x, y, -0.17, 0x2c333e)
      .box(0.045, 0.2, 0.05, x, y - 0.13, -0.2, 0x15191f, 0.12)
      .box(0.05, 0.08, 0.05, x, y - 0.06, -0.06, 0x15191f, -0.3)
      .box(0.036, 0.036, 0.14, x, y + 0.01, -0.36, 0x8995a5)
      .box(0.03, 0.035, 0.06, x, y + 0.08, -0.12, armor.beacon)
      .box(0.012, 0.06, 0.12, x, y + 0.0, 0.02, 0x2c333e);
  }
  if (gun === 'shotgun') {
    return g
      .box(0.06, 0.1, 0.17, x + 0.015, y - 0.01, 0.04, 0x8a5a32)
      .box(0.07, 0.1, 0.16, x, y, -0.12, 0x3a3f47)
      .box(0.035, 0.035, 0.36, x, y + 0.03, -0.37, 0x8c97a6)
      .box(0.03, 0.03, 0.32, x, y - 0.01, -0.35, 0x5d6672)
      .box(0.06, 0.055, 0.12, x, y - 0.015, -0.32, 0x8a5a32)
      .box(0.02, 0.025, 0.02, x, y + 0.06, -0.52, armor.beacon);
  }
  if (gun === 'assault') {
    return g
      .box(0.055, 0.1, 0.17, x + 0.015, y - 0.01, 0.04, 0x3f4a3a)
      .box(0.075, 0.11, 0.23, x, y, -0.15, 0x48553f)
      .box(0.045, 0.06, 0.14, x, y + 0.085, -0.15, 0x2b3228)
      .box(0.045, 0.12, 0.055, x, y - 0.09, -0.15, 0x15191f, 0.35)
      .box(0.045, 0.07, 0.05, x, y - 0.165, -0.11, 0x15191f, 0.7)
      .box(0.06, 0.07, 0.17, x, y, -0.34, 0x2b3228)
      .box(0.03, 0.03, 0.12, x, y + 0.006, -0.47, 0x9aa6b5)
      .box(0.025, 0.06, 0.025, x, y + 0.05, -0.4, armor.beacon);
  }
  if (gun === 'starLance') {
    g.box(.088, .112, .365, x, y, -.137, ENAMEL)
      .box(.12, .15, .068, x, y, -.32, GOLD)
      .cone(.068, .202, x, y, -.545, GEM, -Math.PI / 2)
      .cone(.068, .068, x, y, -.41, 0x398dff, Math.PI / 2);
    for (const side of [-1, 1]) {
      g.cone(.06, .27, x, y + side * .09, -.423, SUN, -Math.PI / 2 + .21 * side);
      if (portrait) g.box(.021, .048, .22, x + side * .044, y, -.17, GEM);
    }
    return g;
  }
  if (gun === 'reaper') return reaperRifle(g, x, y, portrait);
  if (gun === 'harpoon') return harpoonGun(g, x, y, portrait);
  // Long rifle
  gun satisfies 'sniper';
  return g
    .box(0.05, 0.11, 0.2, x + 0.012, y - 0.01, 0.06, 0x5b3d24)
    .box(0.065, 0.09, 0.22, x, y, -0.13, 0x2e343c)
    .box(0.04, 0.07, 0.05, x, y - 0.075, -0.12, 0x15191f)
    .rod(0.032, 0.2, 8, x, y + 0.09, -0.13, 0x15191f, Math.PI / 2)
    .rod(0.04, 0.03, 8, x, y + 0.09, -0.24, armor.beacon, Math.PI / 2)
    .box(0.03, 0.03, 0.46, x, y + 0.01, -0.46, 0x7d8896)
    .box(0.045, 0.045, 0.05, x, y + 0.01, -0.69, 0x15191f)
    .box(0.014, 0.12, 0.014, x - 0.03, y - 0.06, -0.5, 0x2e343c, 0.35)
    .box(0.014, 0.12, 0.014, x + 0.03, y - 0.06, -0.5, 0x2e343c, 0.35);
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

/** On phones, distant raiders are only a few pixels tall. Their helmet, crest,
 * raised arm, shield and boots share a single pose until they approach. */
let distantRaider: THREE.BufferGeometry | undefined;
export function getDistantRaider(): THREE.BufferGeometry {
  return distantRaider ??= new PartBuilder()
    .box(.29, .43, .16, 0, -.21, 0, R_DARK)
    .box(.45, .41, .24, 0, .2, 0, R_PLATE)
    .box(.28, .25, .24, 0, .51, 0, R_CHAR)
    .box(.2, .05, .025, 0, .52, -.13, 0xffc233)
    .cone(.07, .19, 0, .7, 0, R_HOT)
    .box(.24, .32, .06, -.17, .21, -.2, R_CRIMSON)
    .box(.08, .6, .09, .21, .69, -.11, R_CHAR, -.24)
    .box(.05, .21, .21, .21, .98, -.24, R_HOT)
    .build({faceCamera:true, directional:true});
}

// Between the static silhouette and the detailed close-up, keep the march
// animated but omit subpixel rivets, plate seams and individual fingers.
let marchingRaider: RaiderGeometry | undefined;
export function getMarchingRaider(): RaiderGeometry {
  if (marchingRaider) return marchingRaider;
  const body = new PartBuilder()
    .box(.36, .36, .24, 0, .2, 0, R_PLATE)
    .box(.56, .11, .23, 0, .38, 0, R_CHAR)
    .box(.26, .21, .24, 0, .51, 0, R_CHAR)
    .box(.2, .045, .025, 0, .52, -.13, 0xffc233)
    .cone(.06, .18, 0, .70, 0, R_HOT)
    .cone(.04, .2, .175, .61, 0, R_BONE, 0, -.75)
    .cone(.04, .2, -.175, .61, 0, R_BONE, 0, .75)
    .box(.25, .33, .06, -.175, .21, -.2, R_CRIMSON)
    .box(.08, .08, .03, -.175, .21, -.245, R_BONE)
    .box(.08, .6, .09, .21, .69, -.11, R_CHAR, -.24)
    .box(.05, .21, .21, .21, .98, -.24, R_HOT)
    .build({ faceCamera: true, directional: true });
  const leg = new PartBuilder()
    .box(.14, .36, .16, 0, -.18, 0, R_DARK)
    .box(.15, .065, .22, 0, -.39, -.03, R_CRIMSON)
    .build({ faceCamera: true });
  return marchingRaider = { body, leg };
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
// Shared shadow stand-in + materials
// ---------------------------------------------------------------------------

let shadowGeoCache: THREE.BufferGeometry | null = null;

/** Rough standing soldier (boots, chest, helmet, rifle) that casts for a real one, on a footprint that grounds the front rank. */
export function getSoldierShadowGeometry(): THREE.BufferGeometry {
  if (shadowGeoCache) return shadowGeoCache;
  const parts = [
    new THREE.CircleGeometry(0.24, 8).rotateX(-Math.PI / 2),
    new THREE.CylinderGeometry(0.17, 0.13, 0.44, 5, 1, true).translate(0, 0.22, 0),
    new THREE.CylinderGeometry(0.15, 0.21, 0.4, 5, 1, true).translate(0, 0.64, 0),
    new THREE.CylinderGeometry(0.08, 0.13, 0.26, 5, 1).translate(0, 0.95, 0),
    new THREE.PlaneGeometry(0.07, 0.62).rotateX(-Math.PI / 2).translate(0.1, 0.62, -0.32),
  ];
  const geo = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  geo.userData.shared = true;
  shadowGeoCache = geo;
  return geo;
}

function shared<T extends THREE.Material>(mat: T): T {
  mat.userData.shared = true;
  return mat;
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

// ---------------------------------------------------------------------------
// GPU-driven stride animation for player squad & batched enemy hordes
// ---------------------------------------------------------------------------

export interface SquadAnimUniforms {
  uSquadTime: { value: number };
  uSquadStride: { value: number };
  uSquadBackpedal: { value: number };
}

export function createSquadAnimUniforms(): SquadAnimUniforms {
  return {
    uSquadTime: { value: 0 },
    uSquadStride: { value: 0 },
    uSquadBackpedal: { value: 0 },
  };
}

/**
 * Animates instanced squad bodies, rifles, regiment mail, and legs on the GPU using gl_InstanceID,
 * so static formation instance matrices only upload when head-count, spread, or Titan scale changes.
 */
export function applySquadAnimShader(
  material: THREE.Material,
  uniforms: SquadAnimUniforms,
  kind: 'body' | 'leg'
): void {
  const isLeg = kind === 'leg';
  const prevKey = material.customProgramCacheKey?.bind(material);
  const prevCompile = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() + '|' : ''}squad-anim-${kind}`;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const decl = /* glsl */ `
uniform float uSquadTime;
uniform float uSquadStride;
uniform float uSquadBackpedal;
`;
    const poseCalc = isLeg
      ? /* glsl */ `
  float sSlot = floor(float(gl_InstanceID) * 0.5);
  float sSide = mod(float(gl_InstanceID), 2.0) * 2.0 - 1.0;
  float sPhase = fract(sin(sSlot * 12.9898 + 1.0) * 43758.5453) * 1.6;
  float sW = uSquadTime * 11.5 + sPhase;
  float sDir = uSquadBackpedal > 0.5 ? -0.78 : 0.78;
  float sSwing = sin(sW) * sDir * uSquadStride;
  float sBob = abs(cos(sW)) * 0.055 * uSquadStride + sin(uSquadTime * 2.4 + sPhase * 4.0) * 0.012 * (1.0 - uSquadStride);
  float sC = cos(sSwing);
  float sS = sin(sSwing);
`
      : /* glsl */ `
  float sPhase = fract(sin(float(gl_InstanceID) * 12.9898 + 1.0) * 43758.5453) * 1.6;
  float sW = uSquadTime * 11.5 + sPhase;
  float sDir = uSquadBackpedal > 0.5 ? -0.78 : 0.78;
  float sSwing = sin(sW) * sDir * uSquadStride;
  float sBob = abs(cos(sW)) * 0.055 * uSquadStride + sin(uSquadTime * 2.4 + sPhase * 4.0) * 0.012 * (1.0 - uSquadStride);
  float sTilt = (uSquadBackpedal > 0.5 ? 0.09 : -0.14) * uSquadStride;
  float sTurn = sSwing * 0.09;
  float sCa = cos(sTilt), sSa = sin(sTilt);
  float sCc = cos(sTurn), sSc = sin(sTurn);
`;
    const rotateVec = (v: string) =>
      isLeg
        ? /* glsl */ `
  {
    float ny = sC * ${v}.y + sSide * sS * ${v}.z;
    float nz = -sSide * sS * ${v}.y + sC * ${v}.z;
    ${v}.y = ny;
    ${v}.z = nz;
  }
`
        : /* glsl */ `
  {
    float rx = sCc * ${v}.x + sSc * ${v}.z;
    float rz = -sSc * ${v}.x + sCc * ${v}.z;
    float ry = sCa * ${v}.y - sSa * rz;
    float rz2 = sSa * ${v}.y + sCa * rz;
    ${v} = vec3(rx, ry, rz2);
  }
`;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${decl}`);
    const isLit = !(material as THREE.MeshBasicMaterial).isMeshBasicMaterial && shader.vertexShader.includes('#include <beginnormal_vertex>');
    if (isLit) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${poseCalc}\n${rotateVec('objectNormal')}`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${rotateVec('transformed')}\ntransformed.y += sBob;`
      );
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${poseCalc}\n${rotateVec('transformed')}\ntransformed.y += sBob;`
      );
    }
  };
}

/** Writes a pure uniform-scale + translation matrix directly into an InstancedMesh buffer. */
export function writeStaticSlot(
  mesh: THREE.InstancedMesh,
  slot: number,
  x: number,
  y: number,
  z: number,
  scale: number
): void {
  const m = mesh.instanceMatrix.array;
  const i = slot * 16;
  m[i] = scale;
  m[i + 1] = 0;
  m[i + 2] = 0;
  m[i + 3] = 0;
  m[i + 4] = 0;
  m[i + 5] = scale;
  m[i + 6] = 0;
  m[i + 7] = 0;
  m[i + 8] = 0;
  m[i + 9] = 0;
  m[i + 10] = scale;
  m[i + 11] = 0;
  m[i + 12] = x;
  m[i + 13] = y;
  m[i + 14] = z;
  m[i + 15] = 1;
}

function wrapSharedBufferGeometry(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) geo.setAttribute(name, attr);
  if (src.index) geo.setIndex(src.index);
  if (src.boundingSphere) geo.boundingSphere = src.boundingSphere.clone();
  geo.userData.shared = true;
  return geo;
}

function applyRaiderAnimShader(
  material: THREE.Material,
  timeUniform: { value: number },
  kind: 'body' | 'leg'
): void {
  const isLeg = kind === 'leg';
  const prevKey = material.customProgramCacheKey?.bind(material);
  const prevCompile = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() + '|' : ''}raider-anim-${kind}`;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile(shader, renderer);
    shader.uniforms.uRaiderTime = timeUniform;
    const decl = /* glsl */ `
uniform float uRaiderTime;
attribute vec2 aRaiderAnim;
`;
    const poseCalc = isLeg
      ? /* glsl */ `
  float rPhase = aRaiderAnim.x;
  float rMarch = abs(aRaiderAnim.y);
  float rSide = aRaiderAnim.y >= 0.0 ? 1.0 : -1.0;
  float rW = uRaiderTime * 9.5 + rPhase;
  float rSwing = sin(rW) * 0.72 * rMarch;
  float rBob = abs(cos(rW)) * 0.05 * rMarch;
  float rC = cos(rSwing), rS = sin(rSwing);
`
      : /* glsl */ `
  float rPhase = aRaiderAnim.x;
  float rMarch = aRaiderAnim.y;
  float rW = uRaiderTime * 9.5 + rPhase;
  float rSwing = sin(rW) * 0.72 * rMarch;
  float rBob = abs(cos(rW)) * 0.05 * rMarch;
  float rTilt = 0.15 * rMarch;
  float rTurn = rSwing * 0.12;
  float rRoll = rSwing * 0.06;
  float rCa = cos(rTilt), rSa = sin(rTilt);
  float rCc = cos(rTurn), rSc = sin(rTurn);
  float rCe = cos(rRoll), rSe = sin(rRoll);
`;
    const rotateVec = (v: string) =>
      isLeg
        ? /* glsl */ `
  {
    float ny = rC * ${v}.y + rSide * rS * ${v}.z;
    float nz = -rSide * rS * ${v}.y + rC * ${v}.z;
    ${v}.y = ny;
    ${v}.z = nz;
  }
`
        : /* glsl */ `
  {
    float x1 = rCe * ${v}.x - rSe * ${v}.y;
    float y1 = rSe * ${v}.x + rCe * ${v}.y;
    float x2 = rCc * x1 + rSc * ${v}.z;
    float z2 = -rSc * x1 + rCc * ${v}.z;
    float y3 = rCa * y1 - rSa * z2;
    float z3 = rSa * y1 + rCa * z2;
    ${v} = vec3(x2, y3, z3);
  }
`;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${decl}`);
    const isLit = !(material as THREE.MeshBasicMaterial).isMeshBasicMaterial && shader.vertexShader.includes('#include <beginnormal_vertex>');
    if (isLit) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${poseCalc}\n${rotateVec('objectNormal')}`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${rotateVec('transformed')}\ntransformed.y += rBob;`
      );
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${poseCalc}\n${rotateVec('transformed')}\ntransformed.y += rBob;`
      );
    }
  };
}

export interface BatchedHordeSource {
  x: number;
  z: number;
  count: number;
  dead: boolean;
  drawn: boolean;
  appearScale: number;
  marching: boolean;
  offsets: FormationSlot[];
  /** Drawn by TurncoatRanks instead. */
  turncoat?: boolean;
  /** Height of the ground under the pack, where the deck leans. */
  lift?: number;
}

/**
 * Renders every active raider horde on the bridge in a single global batch (3 draw calls on desktop,
 * up to 4 on mobile with distant proxy LOD), animating the charge cycle on the GPU.
 */
export class HordeBatch {
  readonly root = new THREE.Group();
  private timeUniform = { value: 0 };
  private nearBodies: THREE.InstancedMesh;
  private nearLegs: THREE.InstancedMesh;
  private nearShadows: THREE.InstancedMesh;
  private distantBodies: THREE.InstancedMesh | null;
  private bodyAnim: THREE.InstancedBufferAttribute;
  private legAnim: THREE.InstancedBufferAttribute;
  private maxRaiders: number;

  constructor(mobile: boolean, maxRaiders: number) {
    this.maxRaiders = maxRaiders;
    const raiderGeo = mobile ? getMarchingRaider() : getRaiderGeometry();
    const baseMats = getRaiderMaterials();

    const bodyMat = shared(baseMats.body.clone());
    applyRaiderAnimShader(bodyMat, this.timeUniform, 'body');
    const legMat = shared(baseMats.body.clone());
    applyRaiderAnimShader(legMat, this.timeUniform, 'leg');

    const bodyGeo = wrapSharedBufferGeometry(raiderGeo.body);
    this.bodyAnim = new THREE.InstancedBufferAttribute(new Float32Array(maxRaiders * 2), 2);
    this.bodyAnim.setUsage(THREE.DynamicDrawUsage);
    bodyGeo.setAttribute('aRaiderAnim', this.bodyAnim);

    const legGeo = wrapSharedBufferGeometry(raiderGeo.leg);
    this.legAnim = new THREE.InstancedBufferAttribute(new Float32Array(maxRaiders * 4), 2);
    this.legAnim.setUsage(THREE.DynamicDrawUsage);
    legGeo.setAttribute('aRaiderAnim', this.legAnim);

    this.nearBodies = new THREE.InstancedMesh(bodyGeo, bodyMat, maxRaiders);
    this.nearLegs = new THREE.InstancedMesh(legGeo, legMat, maxRaiders * 2);
    this.nearShadows = shadowStandIn(new THREE.InstancedMesh(getSoldierShadowGeometry(), undefined, maxRaiders));

    this.distantBodies = mobile
      ? new THREE.InstancedMesh(getDistantRaider(), baseMats.body, maxRaiders)
      : null;

    for (const inst of [this.nearBodies, this.nearLegs, this.nearShadows, ...(this.distantBodies ? [this.distantBodies] : [])]) {
      inst.frustumCulled = false;
      inst.count = 0;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(inst);
    }
  }

  reset(): void {
    this.nearBodies.count = 0;
    this.nearLegs.count = 0;
    this.nearShadows.count = 0;
    if (this.distantBodies) this.distantBodies.count = 0;
  }

  sync(hordes: readonly BatchedHordeSource[], animTime: number, distantZ: number, shadowY: number): void {
    this.timeUniform.value = animTime;
    let nearCount = 0;
    let distantCount = 0;
    const bodyAnimArr = this.bodyAnim.array as Float32Array;
    const legAnimArr = this.legAnim.array as Float32Array;
    const max = this.maxRaiders;

    for (let hIdx = 0; hIdx < hordes.length; hIdx++) {
      const h = hordes[hIdx];
      if (h.dead || !h.drawn || h.turncoat) continue;
      const vis = Math.max(0, Math.min(Math.ceil(h.count), h.offsets.length));
      if (vis === 0) continue;
      const s = h.appearScale;
      const ground = h.lift ?? 0;
      const useDistant = this.distantBodies !== null && h.z < distantZ;

      if (useDistant) {
        const dst = this.distantBodies!;
        for (let i = 0; i < vis && distantCount < max; i++) {
          const o = h.offsets[i];
          writeStaticSlot(dst, distantCount++, h.x + o.ox * s, SOLDIER_HIP_Y * s + ground, h.z + o.oz * s, s);
        }
        continue;
      }

      const march = h.marching ? 1 : 0;
      const hipY = SOLDIER_HIP_Y * s + ground;
      const legDx = SOLDIER_LEG_X * s;
      const shadowScale = 1.08 * s;

      for (let i = 0; i < vis && nearCount < max; i++) {
        const o = h.offsets[i];
        const rx = h.x + o.ox * s;
        const rz = h.z + o.oz * s;
        const slot = nearCount++;
        writeStaticSlot(this.nearBodies, slot, rx, hipY, rz, s);
        bodyAnimArr[slot * 2] = o.phase;
        bodyAnimArr[slot * 2 + 1] = march;

        const legBase = slot * 2;
        writeStaticSlot(this.nearLegs, legBase, rx - legDx, hipY, rz, s);
        writeStaticSlot(this.nearLegs, legBase + 1, rx + legDx, hipY, rz, s);
        legAnimArr[legBase * 2] = o.phase;
        legAnimArr[legBase * 2 + 1] = -march;
        legAnimArr[(legBase + 1) * 2] = o.phase;
        legAnimArr[(legBase + 1) * 2 + 1] = march;

        writeStaticSlot(this.nearShadows, slot, rx, shadowY + ground, rz, shadowScale);
      }
    }

    this.commit(this.nearBodies, nearCount);
    if (nearCount > 0) {
      this.bodyAnim.clearUpdateRanges();
      this.bodyAnim.addUpdateRange(0, nearCount * 2);
      this.bodyAnim.needsUpdate = true;
    }
    this.commit(this.nearLegs, nearCount * 2);
    if (nearCount > 0) {
      this.legAnim.clearUpdateRanges();
      this.legAnim.addUpdateRange(0, nearCount * 4);
      this.legAnim.needsUpdate = true;
    }
    this.commit(this.nearShadows, nearCount);
    if (this.distantBodies) this.commit(this.distantBodies, distantCount);
  }

  private commit(mesh: THREE.InstancedMesh, count: number): void {
    mesh.count = count;
    if (count === 0) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }
}

let raiderMatCache: { body: LitMaterial } | null = null;

/** One material shared by every horde on the bridge. */
export function getRaiderMaterials(): { body: LitMaterial } {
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
