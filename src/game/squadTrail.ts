import * as THREE from 'three';
import { QUALITY } from './perf';
import { TRAILS, trailSwatch } from './trails';
import type { TrailId } from './types';

const ROWS = QUALITY.mobile ? 10 : 16;
const LENGTH = 4.8;

// Shared 4-point glint star used by trail sparkles and gear glints.
let glintTexture: THREE.CanvasTexture | null = null;
function glint(): THREE.CanvasTexture {
  if (glintTexture) return glintTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const halo = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  halo.addColorStop(0, 'rgba(255,255,255,1)');
  halo.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#fff';
  for (const [w, h] of [[3, 30], [30, 3]]) {
    ctx.beginPath();
    ctx.ellipse(32, 32, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  glintTexture = new THREE.CanvasTexture(c);
  glintTexture.userData.shared = true;
  return glintTexture;
}

const trailTextures = new Map<TrailId, THREE.CanvasTexture>();
function getTrailTexture(kind: TrailId): THREE.CanvasTexture {
  let tex = trailTextures.get(kind);
  if (!tex) {
    tex = new THREE.CanvasTexture(trailSwatch(kind));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    trailTextures.set(kind, tex);
  }
  return tex;
}

/** How each trail's sparkles behave: rise speed, sway, size, spawn rate. */
const SPARKLE: Record<TrailId, {rise: number; sway: number; size: number; rate: number; life: number}> = {
  dust: {rise: 0.35, sway: 0.25, size: 0.38, rate: 26, life: 1.1},
  cinder: {rise: 1.5, sway: 0.5, size: 0.34, rate: 34, life: 0.9},
  wake: {rise: 0.15, sway: 0.1, size: 0.46, rate: 24, life: 0.8},
  spores: {rise: 0.5, sway: 0.6, size: 0.42, rate: 20, life: 1.6},
  standard: {rise: 0.6, sway: 0.3, size: 0.36, rate: 32, life: 1.0},
  wisps: {rise: 0.9, sway: 0.7, size: 0.44, rate: 20, life: 1.5},
  tide: {rise: 0.25, sway: 0.35, size: 0.42, rate: 30, life: 0.9},
};

/** A pool of additive glint points that packs live points tightly so dead ones cost zero GPU work. */
class Glints {
  readonly points: THREE.Points;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly vz: Float32Array;
  private readonly age: Float32Array;
  private readonly life: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly colAttr: THREE.BufferAttribute;
  private readonly tint: THREE.Color[];
  private next = 0;
  private time = 0;

  constructor(readonly count: number, size: number, colors: THREE.Color[]) {
    this.px = new Float32Array(count);
    this.py = new Float32Array(count);
    this.pz = new Float32Array(count);
    this.vx = new Float32Array(count);
    this.vy = new Float32Array(count);
    this.vz = new Float32Array(count);
    this.age = new Float32Array(count).fill(1);
    this.life = new Float32Array(count).fill(1);
    this.tint = Array.from({length: count}, (_, i) => colors[i % colors.length]);
    const geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.posAttr);
    geometry.setAttribute('color', this.colAttr);
    geometry.setDrawRange(0, 0);
    const material = new THREE.PointsMaterial({
      size, map: glint(), vertexColors: true, transparent: true, alphaTest: 0.02, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void {
    const i = this.next;
    this.next = (this.next + 1) % this.count;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = 0;
    this.life[i] = life * (0.7 + Math.random() * 0.6);
  }

  update(dt: number, sway: number): void {
    this.time += dt;
    const pos = this.posAttr.array as Float32Array;
    const col = this.colAttr.array as Float32Array;
    let drawn = 0;
    for (let i = 0; i < this.count; i++) {
      const a = (this.age[i] += dt) / this.life[i];
      if (a >= 1) continue;
      this.px[i] += (this.vx[i] + Math.sin(this.time * 3 + i) * sway) * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      // Pop in, twinkle, fade out
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * 18 + i * 2.7);
      const b = Math.min(1, a * 6) * (1 - a) * twinkle * 1.6;
      const c = this.tint[i];
      const k = drawn * 3;
      pos[k] = this.px[i];
      pos[k + 1] = this.py[i];
      pos[k + 2] = this.pz[i];
      col[k] = c.r * b;
      col[k + 1] = c.g * b;
      col[k + 2] = c.b * b;
      drawn++;
    }
    this.points.geometry.setDrawRange(0, drawn);
    if (drawn === 0) return;
    this.posAttr.clearUpdateRanges();
    this.posAttr.addUpdateRange(0, drawn * 3);
    this.posAttr.needsUpdate = true;
    this.colAttr.clearUpdateRanges();
    this.colAttr.addUpdateRange(0, drawn * 3);
    this.colAttr.needsUpdate = true;
  }
}

// A single ground ribbon, with its front edge at the rear rank and its tail following turns. A light
// sweep runs down it, cells twinkle, and themed sparkles lift off its edges.
export class SquadTrail {
  readonly root: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly pathX = new Float32Array(ROWS + 1);
  private initialized = false;
  private readonly time = {value: 0};
  private readonly sparkles: Glints;
  private carry = 0;

  constructor(readonly kind: TrailId) {
    const texture = getTrailTexture(kind);
    const trail = TRAILS.find(t => t.id === kind)!;
    const highlight = new THREE.Color(trail.highlight);
    const material = new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true});
    const time = this.time;
    material.customProgramCacheKey = () => 'squad-trail-ribbon';
    material.onBeforeCompile = shader => {
      shader.uniforms.uTime = time;
      shader.uniforms.uGlint = {value: highlight};
      shader.fragmentShader = 'uniform float uTime;\nuniform vec3 uGlint;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        if (diffuseColor.a < 0.015) discard;
        float sweep = pow(max(0.0, sin(vMapUv.y * 5.0 + uTime * 4.5)), 14.0);
        vec2 cell = floor(vMapUv * vec2(14.0, 30.0));
        float h = fract(sin(dot(cell + floor(uTime * 7.0), vec2(12.9898, 78.233))) * 43758.5453);
        float twinkle = step(0.965, h);
        diffuseColor.rgb += uGlint * (sweep * 0.55 + twinkle * 0.9) * diffuseColor.a;`);
    };
    const geometry = new THREE.PlaneGeometry(1, 1, 1, ROWS);
    (geometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.root = new THREE.Mesh(geometry, material);
    this.root.frustumCulled = false;
    this.root.renderOrder = 1;
    const sparkleCap = QUALITY.mobile ? 28 : 64;
    this.sparkles = new Glints(sparkleCap, SPARKLE[kind].size, [new THREE.Color(trail.highlight), new THREE.Color(trail.color)]);
    this.root.add(this.sparkles.points);
  }

  initTextures(initTexture: (tex: THREE.Texture) => void): void {
    initTexture(getTrailTexture(this.kind));
    initTexture(glint());
  }

  update(dt: number, x: number, rear: number, width: number, visible: boolean): void {
    this.root.visible = visible;
    if (!visible) return;
    if (!this.initialized || dt === 0) this.pathX.fill(x);
    this.initialized = true;
    this.time.value += dt;
    const blend = 1 - Math.exp(-32 * dt);
    for (let i = ROWS; i > 0; i--) this.pathX[i] += (this.pathX[i - 1] - this.pathX[i]) * blend;
    this.pathX[0] = x;
    const positions = this.root.geometry.attributes.position as THREE.BufferAttribute;
    const arr = positions.array as Float32Array;
    const half = width * 0.5;
    for (let i = 0; i <= ROWS; i++) {
      const z = rear + LENGTH * i / ROWS;
      const cx = this.pathX[i];
      const o = i * 6;
      arr[o] = cx - half; arr[o + 1] = 0.105; arr[o + 2] = z;
      arr[o + 3] = cx + half; arr[o + 4] = 0.105; arr[o + 5] = z;
    }
    positions.needsUpdate = true;

    // Sparkles favour the ribbon's edges near the squad
    const s = SPARKLE[this.kind];
    const rate = QUALITY.mobile ? s.rate * 0.65 : s.rate;
    this.carry += dt * rate;
    while (this.carry >= 1) {
      this.carry -= 1;
      const t = Math.pow(Math.random(), 1.6);
      const row = Math.min(ROWS, Math.round(t * ROWS));
      const side = Math.random() < 0.5 ? -1 : 1;
      const px = this.pathX[row] + side * width * (0.22 + Math.random() * 0.26);
      this.sparkles.spawn(px, 0.15 + Math.random() * 0.15, rear + LENGTH * t, 0, s.rise, 0.6, s.life);
    }
    this.sparkles.update(dt, s.sway);
  }
}

/** Occasional glints over the squad's helmets while any bought gear is worn. */
export class GearGlints {
  readonly root: THREE.Group = new THREE.Group();
  private readonly glints = new Glints(QUALITY.mobile ? 12 : 24, 0.42, [new THREE.Color(0xfff3c4), new THREE.Color(0xffffff), new THREE.Color(0xbfe9ff)]);
  private carry = 0;

  constructor() {
    this.root.add(this.glints.points);
  }

  initTextures(initTexture: (tex: THREE.Texture) => void): void {
    initTexture(glint());
  }

  update(dt: number, x: number, front: number, rear: number, halfWidth: number, height: number, visible: boolean): void {
    this.root.visible = visible;
    if (!visible) return;
    this.carry += dt * (QUALITY.mobile ? 5 : 7);
    while (this.carry >= 1) {
      this.carry -= 1;
      this.glints.spawn(x + (Math.random() * 2 - 1) * halfWidth, height * (0.85 + Math.random() * 0.25),
        front + Math.random() * (rear - front), 0, 0.2, 0, 0.45);
    }
    this.glints.update(dt, 0);
  }
}
