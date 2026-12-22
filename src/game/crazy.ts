import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HitFlash } from './hitFlash';
import { lit, mergeStaticMeshes, type LitMaterial } from './perf';
import { createBarrelHpSprite } from './textures';

// ---------------------------------------------------------------------------
// CRAZY EXPANSION — pooled FX (chain lightning, shockwaves) and set-piece models
// (nuke kegs, Tesla turrets, Titanfall mech, orbital ion cannon, meteors).
// Everything here is either built once and reused, or freed through disposeObject3D.
// ---------------------------------------------------------------------------

function sharedMat<T extends THREE.Material>(mat: T): T {
  mat.userData.shared = true;
  return mat;
}

function sharedGeo<T extends THREE.BufferGeometry>(geo: T): T {
  geo.userData.shared = true;
  return geo;
}

// ---------------------------------------------------------------------------
// Chain lightning: every bolt on screen is drawn with just 2 instanced draw calls
// ---------------------------------------------------------------------------

const MAX_BOLTS = 20;
const MAX_BOLT_SEGMENTS = 9;
const MAX_LIGHTNING_INSTANCES = MAX_BOLTS * MAX_BOLT_SEGMENTS;

interface Bolt {
  active: boolean;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  color: number;
  life: number;
  maxLife: number;
  thickness: number;
  segments: number;
  jitterTimer: number;
  /** (segments + 1) jagged points, xyz packed. */
  pts: Float32Array;
}

export class LightningPool {
  readonly root = new THREE.Group();
  private core: THREE.InstancedMesh;
  private glow: THREE.InstancedMesh;
  private bolts: Bolt[] = [];
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();
  private white = new THREE.Color(0xffffff);
  private drawn = 0;

  constructor() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      toneMapped: false,
    });
    // Normal blending keeps the halo a saturated electric colour even over the bright bridge deck
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      toneMapped: false,
    });
    this.core = new THREE.InstancedMesh(geo, coreMat, MAX_LIGHTNING_INSTANCES);
    this.glow = new THREE.InstancedMesh(geo, glowMat, MAX_LIGHTNING_INSTANCES);
    for (const mesh of [this.glow, this.core]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.renderOrder = 6;
      // Allocate the per-instance colour buffer up front
      mesh.setColorAt(0, this.white);
      this.root.add(mesh);
    }
    for (let i = 0; i < MAX_BOLTS; i++) {
      this.bolts.push({
        active: false,
        ax: 0,
        ay: 0,
        az: 0,
        bx: 0,
        by: 0,
        bz: 0,
        color: 0xffffff,
        life: 0,
        maxLife: 1,
        thickness: 1,
        segments: 3,
        jitterTimer: 0,
        pts: new Float32Array((MAX_BOLT_SEGMENTS + 1) * 3),
      });
    }
  }

  /** Jagged bolt from A to B that crackles (re-forks) a few times before fading. */
  strike(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color = 0x7fe4ff,
    life = 0.17,
    thickness = 1
  ): void {
    let bolt: Bolt | null = null;
    let oldest: Bolt = this.bolts[0];
    for (const b of this.bolts) {
      if (!b.active) {
        bolt = b;
        break;
      }
      if (b.life < oldest.life) oldest = b;
    }
    // Pool exhausted: recycle the bolt that is closest to fading out
    if (!bolt) bolt = oldest;

    const dist = Math.hypot(bx - ax, by - ay, bz - az);
    bolt.active = true;
    bolt.ax = ax;
    bolt.ay = ay;
    bolt.az = az;
    bolt.bx = bx;
    bolt.by = by;
    bolt.bz = bz;
    bolt.color = color;
    bolt.life = life;
    bolt.maxLife = life;
    bolt.thickness = thickness;
    bolt.segments = THREE.MathUtils.clamp(Math.ceil(dist / 1.7), 3, MAX_BOLT_SEGMENTS);
    bolt.jitterTimer = 0;
    this.jitter(bolt);
  }

  private jitter(b: Bolt): void {
    const n = b.segments;
    const dist = Math.hypot(b.bx - b.ax, b.by - b.ay, b.bz - b.az);
    const amp = Math.min(1.05, 0.22 + dist * 0.07);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Ends stay locked on the source and the target; the middle forks the most
      const wobble = i === 0 || i === n ? 0 : amp * Math.sin(t * Math.PI);
      b.pts[i * 3] = b.ax + (b.bx - b.ax) * t + (Math.random() - 0.5) * 2 * wobble;
      b.pts[i * 3 + 1] = Math.max(0.2, b.ay + (b.by - b.ay) * t + (Math.random() - 0.5) * 1.4 * wobble);
      b.pts[i * 3 + 2] = b.az + (b.bz - b.az) * t + (Math.random() - 0.5) * 2 * wobble;
    }
  }

  update(dt: number): void {
    let n = 0;
    const d = this.dummy;
    for (const b of this.bolts) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        continue;
      }
      b.jitterTimer -= dt;
      if (b.jitterTimer <= 0) {
        b.jitterTimer = 0.045;
        this.jitter(b);
      }
      const fade = Math.sqrt(b.life / b.maxLife);
      const coreT = 0.075 * b.thickness * fade;
      const glowT = 0.3 * b.thickness * fade;
      this.color.setHex(b.color);

      for (let i = 0; i < b.segments; i++) {
        const x0 = b.pts[i * 3];
        const y0 = b.pts[i * 3 + 1];
        const z0 = b.pts[i * 3 + 2];
        const x1 = b.pts[i * 3 + 3];
        const y1 = b.pts[i * 3 + 4];
        const z1 = b.pts[i * 3 + 5];
        const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
        if (len < 0.001) continue;
        d.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        d.lookAt(x1, y1, z1);
        d.scale.set(coreT, coreT, len * 1.04);
        d.updateMatrix();
        this.core.setMatrixAt(n, d.matrix);
        d.scale.set(glowT, glowT, len * 1.04);
        d.updateMatrix();
        this.glow.setMatrixAt(n, d.matrix);
        this.glow.setColorAt(n, this.color);
        this.core.setColorAt(n, this.white);
        n++;
      }
    }

    if (n === 0 && this.drawn === 0) return;
    this.drawn = n;
    this.core.count = n;
    this.glow.count = n;
    this.core.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
    if (this.core.instanceColor) this.core.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const b of this.bolts) b.active = false;
    this.core.count = 0;
    this.glow.count = 0;
    this.drawn = 0;
  }
}

// ---------------------------------------------------------------------------
// Shockwave rings + blast domes (nukes, mech landing, ion cannon, captures)
// ---------------------------------------------------------------------------

const MAX_RINGS = 10;
const MAX_DOMES = 4;

interface Shock {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
  duration: number;
  radius: number;
  x: number;
  z: number;
}

export class ShockwavePool {
  readonly root = new THREE.Group();
  private rings: Shock[] = [];
  private domes: Shock[] = [];

  constructor() {
    const ringGeo = new THREE.RingGeometry(0.8, 1, 44);
    ringGeo.rotateX(-Math.PI / 2);
    const domeGeo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);

    const make = (geo: THREE.BufferGeometry, list: Shock[], count: number, y: number) => {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide, forceSinglePass: true,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.position.y = y;
        mesh.renderOrder = 5;
        this.root.add(mesh);
        list.push({ mesh, mat, active: false, t: 0, duration: 1, radius: 1, x: 0, z: 0 });
      }
    };
    make(ringGeo, this.rings, MAX_RINGS, 0.14);
    make(domeGeo, this.domes, MAX_DOMES, 0.05);
  }

  private take(list: Shock[]): Shock {
    let best = list[0];
    for (const s of list) {
      if (!s.active) return s;
      if (s.t / s.duration > best.t / best.duration) best = s;
    }
    return best;
  }

  ring(x: number, z: number, radius: number, color: number, duration = 0.6): void {
    const s = this.take(this.rings);
    s.active = true;
    s.t = 0;
    s.duration = duration;
    s.radius = radius;
    s.x = x;
    s.z = z;
    s.mat.color.setHex(color);
    s.mesh.visible = true;
  }

  /** Expanding fireball hemisphere for the really big booms. */
  dome(x: number, z: number, radius: number, color: number, duration = 0.5): void {
    const s = this.take(this.domes);
    s.active = true;
    s.t = 0;
    s.duration = duration;
    s.radius = radius;
    s.x = x;
    s.z = z;
    s.mat.color.setHex(color);
    s.mesh.visible = true;
  }

  update(dt: number, scrollDz: number): void {
    for (const s of this.rings) {
      if (!s.active) continue;
      s.t += dt;
      s.z += scrollDz;
      const p = Math.min(1, s.t / s.duration);
      if (p >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const e = 1 - (1 - p) * (1 - p) * (1 - p);
      const r = Math.max(0.01, s.radius * e);
      s.mesh.position.set(s.x, 0.14, s.z);
      s.mesh.scale.set(r, 1, r);
      s.mat.opacity = (1 - p) * 0.95;
    }
    for (const s of this.domes) {
      if (!s.active) continue;
      s.t += dt;
      s.z += scrollDz;
      const p = Math.min(1, s.t / s.duration);
      if (p >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const e = 1 - (1 - p) * (1 - p);
      const r = Math.max(0.01, s.radius * e);
      s.mesh.position.set(s.x, 0.05, s.z);
      s.mesh.scale.set(r, r * 0.8, r);
      s.mat.opacity = (1 - p) * (1 - p) * 0.6;
    }
  }

  clear(): void {
    for (const s of [...this.rings, ...this.domes]) {
      s.active = false;
      s.mesh.visible = false;
    }
  }
}

// ---------------------------------------------------------------------------
// Nuke keg
// ---------------------------------------------------------------------------

export interface KegVisual {
  root: THREE.Group;
  body: THREE.Group;
  shellMat: LitMaterial;
  coreMat: THREE.MeshBasicMaterial;
  hitFlash: HitFlash;
  hpSprite: { sprite: THREE.Sprite; update: (hp: number) => void };
}

let kegGeoCache: {
  /** Drum + cap, already stacked. */
  shell: THREE.BufferGeometry;
  /** Both hazard bands, already placed. */
  bands: THREE.BufferGeometry;
  core: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
} | null = null;
let kegBandMat: LitMaterial | null = null;
let kegRingMat: THREE.MeshBasicMaterial | null = null;
let kegSignMat: THREE.SpriteMaterial | null = null;

function getKegSignMaterial(): THREE.SpriteMaterial {
  if (kegSignMat) return kegSignMat;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  // Yellow radiation trefoil disc
  ctx.fillStyle = '#ffd21a';
  ctx.beginPath();
  ctx.arc(48, 48, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141008';
  ctx.stroke();
  ctx.fillStyle = '#141008';
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(48, 48);
    ctx.arc(48, 48, 36, a - 0.52, a + 0.52);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffd21a';
  ctx.beginPath();
  ctx.arc(48, 48, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141008';
  ctx.beginPath();
  ctx.arc(48, 48, 7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  kegSignMat = sharedMat(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  return kegSignMat;
}

/** Fat glowing-red volatile barrel with hazard bands, a pulsing core and a radiation badge. */
export function buildNukeKegModel(initialHp: number): KegVisual {
  if (!kegGeoCache) {
    const ring = new THREE.RingGeometry(1.25, 1.45, 30);
    ring.rotateX(-Math.PI / 2);
    // Static parts are stacked and merged ONCE here, then shared by every keg on the bridge
    const drum = new THREE.CylinderGeometry(0.68, 0.74, 1.5, 14).translate(0, 0.78, 0);
    const cap = new THREE.CylinderGeometry(0.5, 0.66, 0.2, 14).translate(0, 1.62, 0);
    const bandParts = [0.36, 1.2].map((by) =>
      new THREE.TorusGeometry(0.73, 0.07, 6, 18).rotateX(Math.PI / 2).translate(0, by, 0)
    );
    kegGeoCache = {
      shell: sharedGeo(mergeGeometries([drum, cap], false)),
      bands: sharedGeo(mergeGeometries(bandParts, false)),
      core: sharedGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.26, 10)),
      ring: sharedGeo(ring),
    };
    for (const part of [drum, cap, ...bandParts]) part.dispose();
    kegBandMat = sharedMat(
      lit({ color: 0xffc81a, emissive: 0x7a4a00, emissiveIntensity: 0.6, roughness: 0.4 })
    );
    kegRingMat = sharedMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3a1a,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        side: THREE.DoubleSide, forceSinglePass: true,
      })
    );
  }
  const geo = kegGeoCache;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shellMat = lit({
    color: 0xc2161a,
    emissive: 0xff2a0a,
    emissiveIntensity: 0.5,
    roughness: 0.35,
    metalness: 0.5,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });

  const shell = new THREE.Mesh(geo.shell, shellMat);
  shell.castShadow = true;
  body.add(shell);
  body.add(new THREE.Mesh(geo.bands, kegBandMat!));
  const core = new THREE.Mesh(geo.core, coreMat);
  core.position.y = 1.78;
  body.add(core);

  const sign = new THREE.Sprite(getKegSignMaterial());
  sign.scale.set(0.82, 0.82, 1);
  sign.position.set(0, 0.8, 0.8);
  body.add(sign);

  const ring = new THREE.Mesh(geo.ring, kegRingMat!);
  ring.position.y = 0.06;
  root.add(ring);

  const hpSprite = createBarrelHpSprite(initialHp);
  hpSprite.sprite.scale.set(1.75, 0.76, 1);
  hpSprite.sprite.position.set(0, 2.5, 0);
  root.add(hpSprite.sprite);

  return { root, body, shellMat, coreMat, hpSprite, hitFlash: new HitFlash([shellMat]) };
}

// ---------------------------------------------------------------------------
// Capturable Tesla turret
// ---------------------------------------------------------------------------

export interface TurretVisual {
  root: THREE.Group;
  coil: THREE.Group;
  orb: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  ringMat: LitMaterial;
  hpSprite: { sprite: THREE.Sprite; update: (hp: number) => void };
  /** World-space height of the discharge orb (lightning origin). */
  orbY: number;
  hitFlash: HitFlash;
  setCaptured: (captured: boolean) => void;
}

let turretGeoCache: {
  /** Base + pylon + 4 fins, already assembled. */
  stand: THREE.BufferGeometry;
  /** The three coil rings, already stacked (local to the spinning coil group). */
  coil: THREE.BufferGeometry;
  orb: THREE.BufferGeometry;
} | null = null;

const TURRET_RED = 0xff2f2a;
const TURRET_BLUE = 0x39d4ff;

export function buildTeslaTurretModel(initialHp: number): TurretVisual {
  if (!turretGeoCache) {
    // 6 stand parts and 3 coil rings are assembled ONCE here and shared by every turret
    const standParts: THREE.BufferGeometry[] = [
      new THREE.CylinderGeometry(0.62, 0.78, 0.5, 8).translate(0, 0.25, 0),
      new THREE.CylinderGeometry(0.16, 0.26, 2.3, 8).translate(0, 1.6, 0),
    ];
    for (let i = 0; i < 4; i++) {
      standParts.push(
        new THREE.BoxGeometry(0.1, 0.9, 0.5).translate(0, 0.85, 0.42).rotateY((i / 4) * Math.PI * 2)
      );
    }
    const coilParts = [0.58, 0.46, 0.34].map((r, i) =>
      new THREE.TorusGeometry(r, 0.075, 6, 18).rotateX(Math.PI / 2).translate(0, 0.3 + i * 0.42, 0)
    );
    turretGeoCache = {
      stand: sharedGeo(mergeGeometries(standParts, false)),
      coil: sharedGeo(mergeGeometries(coilParts, false)),
      orb: sharedGeo(new THREE.SphereGeometry(0.34, 12, 10)),
    };
    for (const part of [...standParts, ...coilParts]) part.dispose();
  }
  const geo = turretGeoCache;
  const root = new THREE.Group();

  const ringMat = lit({
    color: 0xd8dde6,
    emissive: TURRET_RED,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.85,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: TURRET_RED, toneMapped: false });

  // Its own copy: each turret flashes separately when hit
  const standMat = lit({ color: 0x232a36, roughness: 0.45, metalness: 0.7 });
  const stand = new THREE.Mesh(geo.stand, standMat);
  stand.castShadow = true;
  root.add(stand);

  const coil = new THREE.Group();
  coil.position.y = 1.5;
  root.add(coil);
  coil.add(new THREE.Mesh(geo.coil, ringMat));

  const orbY = 3.15;
  const orb = new THREE.Mesh(geo.orb, glowMat);
  orb.position.y = orbY;
  root.add(orb);

  const hpSprite = createBarrelHpSprite(initialHp);
  hpSprite.sprite.scale.set(1.6, 0.7, 1);
  hpSprite.sprite.position.set(0, 4.05, 0);
  root.add(hpSprite.sprite);

  const setCaptured = (captured: boolean) => {
    const c = captured ? TURRET_BLUE : TURRET_RED;
    glowMat.color.setHex(c);
    ringMat.emissive.setHex(c);
    ringMat.emissiveIntensity = captured ? 1.3 : 0.9;
    hpSprite.sprite.visible = !captured;
  };

  return { root, coil, orb, glowMat, ringMat, hpSprite, orbY, setCaptured, hitFlash: new HitFlash([standMat, ringMat]) };
}

// ---------------------------------------------------------------------------
// TITANFALL war mech (built once, reused for every drop)
// ---------------------------------------------------------------------------

export interface MechVisual {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cannonArm: THREE.Group;
  shieldArm: THREE.Group;
  pods: THREE.Group[];
  thrusters: THREE.Mesh[];
  reactorMat: THREE.MeshBasicMaterial;
  /** Local-space muzzle heights / offsets used by the engine when spawning shots. */
  cannonOffset: THREE.Vector3;
  podOffsets: THREE.Vector3[];
}

export function buildWarMechModel(): MechVisual {
  const root = new THREE.Group();

  const armorMat = lit({
    color: 0x2f6fc4,
    emissive: 0x0d2a55,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.55,
  });
  const darkMat = lit({ color: 0x18202e, roughness: 0.55, metalness: 0.6 });
  const goldMat = lit({
    color: 0xffcf40,
    emissive: 0x7a5200,
    emissiveIntensity: 0.6,
    roughness: 0.28,
    metalness: 0.8,
  });
  const reactorMat = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb040,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const box = (w: number, h: number, d: number, mat: THREE.Material, shadow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.castShadow = shadow;
    return m;
  };

  // Blob shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Legs pivot at the hips (y = 2.0)
  const hips = new THREE.Group();
  hips.position.y = 2.0;
  root.add(hips);
  const pelvis = box(1.5, 0.5, 0.9, darkMat, true);
  hips.add(pelvis);

  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.62, -0.05, 0);
    const thigh = box(0.52, 1.05, 0.62, armorMat, true);
    thigh.position.y = -0.5;
    leg.add(thigh);
    const knee = box(0.6, 0.3, 0.72, goldMat);
    knee.position.set(0, -1.02, -0.06);
    leg.add(knee);
    const shin = box(0.46, 0.95, 0.52, darkMat, true);
    shin.position.y = -1.5;
    leg.add(shin);
    const foot = box(0.66, 0.24, 1.05, armorMat, true);
    foot.position.set(0, -1.88, -0.16);
    leg.add(foot);
    hips.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.3;
  hips.add(torso);
  const chest = box(2.0, 1.35, 1.25, armorMat, true);
  chest.position.y = 0.85;
  torso.add(chest);
  const chestPlate = box(1.3, 0.75, 0.2, goldMat);
  chestPlate.position.set(0, 0.95, -0.66);
  torso.add(chestPlate);
  const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 12), reactorMat);
  reactor.rotation.x = Math.PI / 2;
  reactor.position.set(0, 0.95, -0.79);
  torso.add(reactor);
  // The chase camera mostly sees the mech from behind and above, so the back carries the colour:
  // armored reactor pack, gold spine, glowing cyan vents
  const pack = box(1.4, 1.05, 0.5, armorMat, true);
  pack.position.set(0, 0.95, 0.8);
  torso.add(pack);
  const spine = box(0.3, 1.15, 0.12, goldMat);
  spine.position.set(0, 0.95, 1.07);
  torso.add(spine);
  for (const side of [-1, 1]) {
    const vent = box(0.34, 0.62, 0.1, reactorMat);
    vent.position.set(side * 0.42, 1.0, 1.07);
    torso.add(vent);
  }
  const collar = box(2.06, 0.14, 1.3, goldMat);
  collar.position.set(0, 1.56, 0);
  torso.add(collar);

  // Head with glowing visor
  const head = box(0.6, 0.46, 0.6, armorMat, true);
  head.position.set(0, 1.78, -0.1);
  torso.add(head);
  const visor = box(0.5, 0.13, 0.08, reactorMat);
  visor.position.set(0, 1.8, -0.42);
  torso.add(visor);
  const crest = box(0.1, 0.4, 0.5, goldMat);
  crest.position.set(0, 2.12, -0.05);
  torso.add(crest);

  // Shoulder rocket pods
  const pods: THREE.Group[] = [];
  const podOffsets: THREE.Vector3[] = [];
  for (const side of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(side * 1.28, 1.72, 0.05);
    const shell = box(0.72, 0.62, 1.1, armorMat, true);
    pod.add(shell);
    const trim = box(0.78, 0.12, 1.14, goldMat);
    trim.position.y = 0.34;
    pod.add(trim);
    for (const [tx, ty] of [
      [-0.17, 0.12],
      [0.17, 0.12],
      [-0.17, -0.14],
      [0.17, -0.14],
    ]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8), flameMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(tx, ty, -0.57);
      pod.add(tube);
    }
    torso.add(pod);
    pods.push(pod);
    podOffsets.push(new THREE.Vector3(side * 1.28, 4.0, -0.7));
  }

  // Right arm: plasma cannon
  const cannonArm = new THREE.Group();
  cannonArm.position.set(1.3, 1.05, 0);
  const upper = box(0.5, 0.7, 0.56, darkMat, true);
  upper.position.y = -0.3;
  cannonArm.add(upper);
  const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.9, 10), armorMat);
  cannon.rotation.x = Math.PI / 2;
  cannon.position.set(0, -0.72, -0.72);
  cannon.castShadow = true;
  cannonArm.add(cannon);
  for (const cz of [-0.25, -0.75, -1.25]) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.05, 6, 14), goldMat);
    coil.position.set(0, -0.72, cz);
    cannonArm.add(coil);
  }
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), reactorMat);
  muzzle.position.set(0, -0.72, -1.72);
  cannonArm.add(muzzle);
  torso.add(cannonArm);

  // Left arm: heavy bulwark
  const shieldArm = new THREE.Group();
  shieldArm.position.set(-1.3, 1.05, 0);
  const lUpper = box(0.5, 0.75, 0.56, darkMat, true);
  lUpper.position.y = -0.32;
  shieldArm.add(lUpper);
  const fist = box(0.56, 0.6, 0.6, armorMat, true);
  fist.position.set(0, -0.95, -0.25);
  shieldArm.add(fist);
  const bulwark = box(0.16, 1.6, 1.25, goldMat, true);
  bulwark.position.set(-0.36, -0.6, -0.3);
  shieldArm.add(bulwark);
  torso.add(shieldArm);

  // Drop thrusters (flare on the way down and when extracting)
  const thrusters: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const geo = new THREE.ConeGeometry(0.3, 1.5, 8);
    geo.translate(0, -0.75, 0);
    const flame = new THREE.Mesh(geo, flameMat);
    flame.position.set(side * 0.42, 0.5, 0.95);
    flame.visible = false;
    torso.add(flame);
    thrusters.push(flame);
  }

  // 43 boxes -> one mesh per material inside each rigid part (legs, torso, pods, arms)
  for (const part of [leftLeg, rightLeg, torso, cannonArm, shieldArm]) mergeStaticMeshes(part);
  for (const pod of pods) mergeStaticMeshes(pod, { transparent: true });

  return {
    root,
    hips,
    torso,
    leftLeg,
    rightLeg,
    cannonArm,
    shieldArm,
    pods,
    thrusters,
    reactorMat,
    cannonOffset: new THREE.Vector3(1.3, 2.65, -1.9),
    podOffsets,
  };
}

// ---------------------------------------------------------------------------
// Orbital ion cannon
// ---------------------------------------------------------------------------

export interface IonBeamVisual {
  root: THREE.Group;
  pillar: THREE.Mesh;
  halo: THREE.Mesh;
  core: THREE.Mesh;
  /** Flat scorch bar across the deck; scale.x = bridge width. */
  scorch: THREE.Mesh;
  flare: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  scorchMat: THREE.MeshBasicMaterial;
}

export function buildIonBeamModel(): IonBeamVisual {
  const root = new THREE.Group();
  const additive = (color: number, opacity: number) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

  const height = 70;
  const column = (rTop: number, rBottom: number, mat: THREE.Material) => {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, height, 16, 1, true);
    geo.translate(0, height / 2, 0);
    return new THREE.Mesh(geo, mat);
  };

  const pillarMat = additive(0x58e8ff, 0.62);
  const haloMat = additive(0x2f7dff, 0.24);
  const pillar = column(0.85, 1.25, pillarMat);
  const halo = column(1.9, 2.7, haloMat);
  const core = column(0.3, 0.42, additive(0xffffff, 0.95));
  root.add(halo, pillar, core);

  const scorchMat = additive(0x8ff3ff, 0.75);
  const scorchGeo = new THREE.PlaneGeometry(1, 3.2);
  scorchGeo.rotateX(-Math.PI / 2);
  const scorch = new THREE.Mesh(scorchGeo, scorchMat);
  scorch.position.y = 0.1;
  root.add(scorch);

  const flare = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 10), additive(0xd6fbff, 0.7));
  flare.position.y = 0.6;
  flare.scale.set(1, 0.55, 1);
  root.add(flare);

  for (const m of [pillar, halo, core, scorch, flare]) m.renderOrder = 7;
  return { root, pillar, halo, core, scorch, flare, pillarMat, haloMat, scorchMat };
}

// ---------------------------------------------------------------------------
// Friendly meteor (Mystery gate: ORBITAL METEOR STRIKE)
// ---------------------------------------------------------------------------

export function buildMeteorModel(): THREE.Group {
  const root = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.55, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })
  );
  root.add(rock);
  const trailGeo = new THREE.ConeGeometry(0.62, 3.4, 8, 1, true);
  trailGeo.translate(0, 1.7, 0);
  const trail = new THREE.Mesh(
    trailGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff7a1a,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  root.add(trail);
  return root;
}

// ---------------------------------------------------------------------------
// Commander ultimates: Golden Aegis Dome (Paladin) and Napalm Firewall (Pyromancer)
// ---------------------------------------------------------------------------

export interface AegisDomeVisual {
  root: THREE.Group;
  /** Unit-radius translucent hemisphere: scale to the dome radius. */
  shell: THREE.Mesh;
  /** Faceted wire lattice just outside the shell (spins slowly). */
  lattice: THREE.Mesh;
  ring: THREE.Mesh;
  shellMat: THREE.MeshBasicMaterial;
  latticeMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

export function buildAegisDomeModel(): AegisDomeVisual {
  const root = new THREE.Group();
  const glow = (color: number, opacity: number, wireframe = false) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      wireframe,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Lines have no back to cull, so the lattice really is drawn twice
      forceSinglePass: !wireframe,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

  const shellMat = glow(0xffc93a, 0.2);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
  const latticeMat = glow(0xfff0a8, 0.5, true);
  const lattice = new THREE.Mesh(new THREE.SphereGeometry(1.015, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), latticeMat);
  const ringMat = glow(0xffe07a, 0.9);
  const ringGeo = new THREE.RingGeometry(0.93, 1.02, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.09;
  for (const m of [shell, lattice, ring]) {
    m.renderOrder = 6;
    root.add(m);
  }
  root.visible = false;
  return { root, shell, lattice, ring, shellMat, latticeMat, ringMat };
}

export interface FirewallVisual {
  root: THREE.Group;
  /** Upright flame sheets, 1 unit wide and 1 tall with the base on the deck: scale X = bridge width. */
  front: THREE.Mesh;
  back: THREE.Mesh;
  /** Burning strip on the deck under the wall. */
  scorch: THREE.Mesh;
  frontTex: THREE.CanvasTexture;
  backTex: THREE.Texture;
  frontMat: THREE.MeshBasicMaterial;
  backMat: THREE.MeshBasicMaterial;
  scorchMat: THREE.MeshBasicMaterial;
}

/** Tileable band of flame tongues on black (drawn additively, so black is simply "no fire"). */
function makeFlameTexture(): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  const heat = ctx.createLinearGradient(0, S, 0, 0);
  heat.addColorStop(0, '#fff3c0');
  heat.addColorStop(0.16, '#ffb02a');
  heat.addColorStop(0.42, '#f2480c');
  heat.addColorStop(0.74, '#8a1200');
  heat.addColorStop(1, '#000000');
  ctx.fillStyle = heat;
  ctx.fillRect(0, 0, S, S);
  // Carve the gaps between tongues out of the top (pattern repeats every 16px, so it tiles)
  ctx.fillStyle = '#000';
  const depths = [86, 58, 100, 70, 92, 52, 78, 64];
  for (let i = 0; i < 8; i++) {
    const cx = i * 16 + 8;
    ctx.beginPath();
    ctx.moveTo(cx - 10, 0);
    ctx.lineTo(cx + 10, 0);
    ctx.quadraticCurveTo(cx + 3, depths[i] * 0.55, cx + (i % 2 === 0 ? 2 : -2), depths[i]);
    ctx.quadraticCurveTo(cx - 3, depths[i] * 0.55, cx - 10, 0);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  return texture;
}

export function buildFirewallModel(): FirewallVisual {
  const root = new THREE.Group();
  const additive = (map: THREE.Texture | null, color: number, opacity: number) =>
    new THREE.MeshBasicMaterial({
      map,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

  const frontTex = makeFlameTexture();
  // Same pixels, independent scroll: the two sheets slide against each other so the fire boils
  const backTex = frontTex.clone();
  backTex.repeat.set(2, 1);
  backTex.needsUpdate = true;

  const sheet = new THREE.PlaneGeometry(1, 1);
  sheet.translate(0, 0.5, 0);
  const frontMat = additive(frontTex, 0xffffff, 0.95);
  const backMat = additive(backTex, 0xffb060, 0.7);
  const front = new THREE.Mesh(sheet, frontMat);
  const back = new THREE.Mesh(sheet, backMat);
  // The rear sheet leans away from the camera so the wall has depth from the chase view
  back.position.z = -0.9;
  back.rotation.x = -0.42;

  const scorchMat = additive(null, 0xff7a1a, 0.8);
  const scorchGeo = new THREE.PlaneGeometry(1, 4.4);
  scorchGeo.rotateX(-Math.PI / 2);
  const scorch = new THREE.Mesh(scorchGeo, scorchMat);
  scorch.position.set(0, 0.1, 0.6);

  for (const m of [scorch, back, front]) {
    m.renderOrder = 7;
    root.add(m);
  }
  root.visible = false;
  return { root, front, back, scorch, frontTex, backTex, frontMat, backMat, scorchMat };
}
