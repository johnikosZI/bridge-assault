import * as THREE from 'three';
import { TRAILS, trailSwatch } from './trails';
import type { TrailId } from './types';

const ROWS = 16;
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

/** How each trail's sparkles behave: rise speed, sway, size, spawn rate. */
const SPARKLE: Record<TrailId, {rise: number; sway: number; size: number; rate: number; life: number}> = {
  dust: {rise: 0.35, sway: 0.25, size: 0.38, rate: 26, life: 1.1},
  cinder: {rise: 1.5, sway: 0.5, size: 0.34, rate: 34, life: 0.9},
  wake: {rise: 0.15, sway: 0.1, size: 0.46, rate: 24, life: 0.8},
  spores: {rise: 0.5, sway: 0.6, size: 0.42, rate: 20, life: 1.6},
  standard: {rise: 0.6, sway: 0.3, size: 0.36, rate: 32, life: 1.0},
};

/** A pool of additive glint points that twinkle and fade. */
class Glints {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly vel: Float32Array;
  private readonly age: Float32Array;
  private readonly life: Float32Array;
  private readonly tint: THREE.Color[];
  private next = 0;
  private time = 0;

  constructor(readonly count: number, size: number, colors: THREE.Color[]) {
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.age = new Float32Array(count).fill(1);
    this.life = new Float32Array(count).fill(1);
    this.tint = Array.from({length: count}, (_, i) => colors[i % colors.length]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.PointsMaterial({
      size, map: glint(), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void {
    const i = this.next;
    this.next = (this.next + 1) % this.count;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.age[i] = 0;
    this.life[i] = life * (0.7 + Math.random() * 0.6);
  }

  update(dt: number, sway: number): void {
    this.time += dt;
    for (let i = 0; i < this.count; i++) {
      const a = (this.age[i] += dt) / this.life[i];
      const k = i * 3;
      if (a >= 1) {
        this.col[k] = this.col[k + 1] = this.col[k + 2] = 0;
        continue;
      }
      this.pos[k] += (this.vel[k] + Math.sin(this.time * 3 + i) * sway) * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      // Pop in, twinkle, fade out
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * 18 + i * 2.7);
      const b = Math.min(1, a * 6) * (1 - a) * twinkle * 1.6;
      const c = this.tint[i];
      this.col[k] = c.r * b;
      this.col[k + 1] = c.g * b;
      this.col[k + 2] = c.b * b;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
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
    const texture = new THREE.CanvasTexture(trailSwatch(kind));
    texture.colorSpace = THREE.SRGBColorSpace;
    const trail = TRAILS.find(t => t.id === kind)!;
    const highlight = new THREE.Color(trail.highlight);
    const material = new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide});
    const time = this.time;
    material.onBeforeCompile = shader => {
      shader.uniforms.uTime = time;
      shader.uniforms.uGlint = {value: highlight};
      shader.fragmentShader = 'uniform float uTime;\nuniform vec3 uGlint;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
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
    this.sparkles = new Glints(64, SPARKLE[kind].size, [new THREE.Color(trail.highlight), new THREE.Color(trail.color)]);
    this.root.add(this.sparkles.points);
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
    const positions = this.root.geometry.attributes.position;
    for (let i = 0; i <= ROWS; i++) {
      const z = rear + LENGTH * i / ROWS;
      positions.setXYZ(i * 2, this.pathX[i] - width / 2, .105, z);
      positions.setXYZ(i * 2 + 1, this.pathX[i] + width / 2, .105, z);
    }
    positions.needsUpdate = true;

    // Sparkles favour the ribbon's edges near the squad
    const s = SPARKLE[this.kind];
    this.carry += dt * s.rate;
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
  private readonly glints = new Glints(24, 0.42, [new THREE.Color(0xfff3c4), new THREE.Color(0xffffff), new THREE.Color(0xbfe9ff)]);
  private carry = 0;

  constructor() {
    this.root.add(this.glints.points);
  }

  update(dt: number, x: number, front: number, rear: number, halfWidth: number, height: number, visible: boolean): void {
    this.root.visible = visible;
    if (!visible) return;
    this.carry += dt * 7;
    while (this.carry >= 1) {
      this.carry -= 1;
      this.glints.spawn(x + (Math.random() * 2 - 1) * halfWidth, height * (0.85 + Math.random() * 0.25),
        front + Math.random() * (rear - front), 0, 0.2, 0, 0.45);
    }
    this.glints.update(dt, 0);
  }
}
