import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GhostFigure } from '../ghosts';
import { QUALITY } from '../perf';
import { buildFormationSlots, SOLDIER_HIP_Y, SOLDIER_LEG_X } from '../soldiers';

const CAP = QUALITY.mobile ? 72 : 110;
/** Out of sight either way: lost in the haze in front, or behind the camera. */
export const GHOST_FAR = 78;
const GHOST_NEAR = -9;
const FALL_SECONDS = 1.3;

/** One toy soldier around the hip. Parts the camera sees first come first (see the draw order below). */
function soldier(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, limb = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    g.deleteAttribute('uv');
    g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(24).fill(limb), 1));
    parts.push(g);
  };
  const helmet = new THREE.SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 0.47, 0);
  helmet.deleteAttribute('uv');
  helmet.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(helmet.attributes.position.count), 1));
  box(0.25, 0.26, 0.13, 0, 0.2, 0.17);
  parts.push(helmet);
  box(0.42, 0.32, 0.22, 0, 0.16, 0);
  box(0.14, 0.38, 0.18, -SOLDIER_LEG_X, -0.21, 0, -1);
  box(0.14, 0.38, 0.18, SOLDIER_LEG_X, -0.21, 0, 1);
  box(0.06, 0.09, 0.5, 0.05, 0.18, -0.3);
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/**
 * A friend's recorded squad as a pale, see-through army: one instanced draw.
 *
 * It is drawn last, writing depth, nearest soldier first. Each pixel is therefore tinted once, however
 * deep the crowd, so even a full army leaves the gates and enemies behind it easy to read.
 */
export class GhostArmy implements GhostFigure {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly slots = buildFormationSlots(CAP, 0.46 * Math.sqrt(150 / CAP) * 0.9, 0.35 * Math.sqrt(150 / CAP) * 0.9, 1.12)
    .map((s, rank) => ({ ...s, rank })).sort((a, b) => b.oz - a.oz);
  private readonly places: THREE.InstancedBufferAttribute;
  private readonly uniforms = {
    time: { value: 0 }, stride: { value: 0 }, glow: { value: 0 }, fall: { value: 0 }, strength: { value: 1 },
  };
  private drawn = -1;

  constructor() {
    const geometry = new THREE.InstancedBufferGeometry();
    const body = soldier();
    geometry.index = body.index;
    for (const name of ['position', 'normal', 'limb']) geometry.setAttribute(name, body.getAttribute(name));
    this.places = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('place', this.places);
    geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      uniforms: this.uniforms,
      vertexShader: `
        attribute float limb;
        attribute vec3 place;
        uniform float time, stride, fall;
        varying vec3 facing;
        varying vec3 toEye;
        varying float height;
        void main() {
          vec3 p = position, n = normal;
          float beat = time * 11.5 + place.z;
          // Legs swing from the hip in opposite directions; everyone topples back as the army falls
          float turn = limb * sin(beat) * 0.78 * stride + fall * 1.2;
          float c = cos(turn), s = sin(turn);
          p.yz = mat2(c, s, -s, c) * p.yz;
          n.yz = mat2(c, s, -s, c) * n.yz;
          p.y += ${SOLDIER_HIP_Y.toFixed(2)} + abs(cos(beat)) * 0.055 * stride + fall * fall * 1.1;
          p.xz += place.xy;
          vec4 view = modelViewMatrix * vec4(p, 1.);
          facing = normalMatrix * n;
          toEye = -view.xyz;
          height = p.y;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform float glow, fall, strength;
        varying vec3 facing;
        varying vec3 toEye;
        varying float height;
        void main() {
          float away = length(toEye);
          float edge = 1. - clamp(dot(normalize(facing), toEye / away), 0., 1.);
          // Deep blue boots to white helmets, so the army shows up on snow as well as on lava
          vec3 tint = mix(vec3(.08, .38, 1.), vec3(.58, .86, 1.), smoothstep(.1, .95, height + edge * .25));
          tint = mix(tint, vec3(1., .93, .6), glow * .7);
          float alpha = (.36 + .2 * edge + .14 * glow) * strength * (1. - fall);
          // Never a pane of blue across the lens, and gone into the haze before enemies fade in
          alpha *= smoothstep(9., 16., away) * (1. - smoothstep(66., ${(GHOST_FAR + 18).toFixed(1)}, away));
          if (alpha < .01) discard;
          // Shines rather than covers: more light added than is taken from what lies behind
          gl_FragColor = vec4(tint * alpha * 1.35, alpha);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 60;
    this.mesh.visible = false;
  }

  show(x: number, ahead: number, squad: number, marching: boolean, dt: number): void {
    const u = this.uniforms;
    u.time.value += dt;
    u.stride.value += ((marching ? 1 : 0) - u.stride.value) * Math.min(1, dt * 9);
    u.glow.value = Math.max(0, u.glow.value - dt * 1.1);
    // Side by side the player must still find their own troops at a glance
    const beside = Math.min(1, Math.abs(ahead) / 6);
    u.strength.value = 0.8 + 0.2 * beside;
    this.muster(Math.min(CAP, Math.max(1, Math.floor(squad))));
    this.mesh.position.set(x, 0, -ahead);
    this.mesh.visible = ahead < GHOST_FAR && ahead > GHOST_NEAR;
  }

  private muster(count: number): void {
    if (count === this.drawn) return;
    this.drawn = count;
    const out = this.places.array as Float32Array;
    let i = 0;
    for (const slot of this.slots) {
      if (slot.rank >= count) continue;
      out[i++] = slot.ox;
      out[i++] = slot.oz;
      out[i++] = slot.phase;
    }
    this.places.clearUpdateRanges();
    this.places.addUpdateRange(0, i);
    this.places.needsUpdate = true;
    this.mesh.geometry.instanceCount = count;
  }

  celebrate(): void {
    this.uniforms.glow.value = 1;
  }

  fall(dt: number, ahead: number): void {
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.fall.value = Math.min(1, u.fall.value + dt / FALL_SECONDS);
    this.mesh.position.z = -ahead;
    this.mesh.visible = u.fall.value < 1 && ahead < GHOST_FAR && ahead > GHOST_NEAR;
  }

  hide(): void {
    this.mesh.visible = false;
    this.uniforms.fall.value = this.uniforms.glow.value = 0;
  }
}
