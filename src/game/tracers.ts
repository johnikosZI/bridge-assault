import * as THREE from 'three';
import { AMMO_COLORS } from './mastery';
import type { AmmoKind } from './types';

/**
 * Every live round in one instanced draw: a camera-facing ribbon with a white-hot core, a saturated
 * sheath and a tail that narrows and fades along the flight path.
 *
 * Blending is premultiplied: the sheath covers what is behind it (additive light alone vanishes on
 * the pale frost deck) while the halo around it only adds light, which is what glows on dark decks.
 */

export type TracerKind =
  | 'bullet' | 'gold' | 'rocket' | 'shell' | 'rail' | 'drone' | 'plasma' | 'ricochet' | 'fireball' | 'crit';

interface TracerStyle {
  /** Half-width of the sheath and length of the tail, in metres. */
  width: number;
  length: number;
  /** How far the white core takes over the head, 0..1. */
  heat: number;
  halo: number;
  color: THREE.Color;
  tail: THREE.Color;
}

const style = (width: number, length: number, heat: number, halo: number, color: number, tail: number): TracerStyle => ({
  width, length, heat, halo, color: new THREE.Color(color), tail: new THREE.Color(tail),
});

const STYLES: Record<TracerKind, TracerStyle> = {
  bullet: style(0.12, 2.6, 1, 0.5, 0x1fb4ff, 0x0a4de0),
  gold: style(0.14, 2.9, 1, 0.6, 0xffb01c, 0xe85a00),
  drone: style(0.11, 1.7, 0.9, 0.4, 0xffd05a, 0xd87a10),
  ricochet: style(0.1, 1.5, 1, 0.5, 0x8ff4ff, 0x2f9bd8),
  crit: style(0.2, 6.2, 1, 0.9, 0xa45cff, 0x18d8c0),
  rail: style(0.2, 6.8, 1, 0.9, 0xb04dff, 0xffb52e),
  fireball: style(0.36, 2.2, 0.75, 1, 0xff7a14, 0xd22a00),
  rocket: style(0.27, 2.4, 0.7, 0.9, 0xff7a20, 0xb83208),
  shell: style(0.27, 2.2, 0.9, 0.8, 0xffd840, 0xe88010),
  plasma: style(0.33, 2.6, 1, 1, 0x3fd8ff, 0x1a62ff),
};

/** Bullet Time turns the squad's ordinary rounds violet. */
const CHRONO_STYLE = style(0.12, 2.6, 1, 0.5, 0xa66cff, 0x5a1fd8);
const BLOOM = { color: new THREE.Color(0xffa92e), tail: new THREE.Color(0xe06a00) };

/** Mastery rounds keep their size and take the ammo's colour, with a deeper shade of it behind. */
const AMMO_LOOK = Object.fromEntries(
  (Object.keys(AMMO_COLORS) as AmmoKind[]).map((kind) => {
    const color = new THREE.Color(AMMO_COLORS[kind]);
    const hsl = color.getHSL({ h: 0, s: 0, l: 0 });
    return [kind, {
      color: new THREE.Color().setHSL(hsl.h, 1, Math.min(hsl.l, 0.58)),
      tail: new THREE.Color().setHSL(hsl.h, 1, 0.36),
    }];
  })
) as Record<AmmoKind, { color: THREE.Color; tail: THREE.Color }>;
// Cyan on cyan disappears on the frost deck: cryo rounds get a deep blue tail behind their white tip
AMMO_LOOK.cryoAmmo.color.setHex(0x2f9dff);
AMMO_LOOK.cryoAmmo.tail.setHex(0x0f3fd6);

const STRIDE = 16;

const VERTEX = /* glsl */ `
attribute vec4 iHead;   // xyz, tail length
attribute vec4 iShape;  // direction xz, half-width, core heat
attribute vec4 iColor;  // rgb, halo
attribute vec3 iTail;
varying vec2 vPos;      // across, along (both in half-widths, 0 = centre of the head)
varying float vTail;    // tail length in half-widths
varying vec3 vColor;
varying vec3 vTailColor;
varying vec2 vLook;     // heat, halo
varying float vFar;
const float REACH = 2.4;
const float NOSE = 3.0;
void main() {
  vec4 head = viewMatrix * vec4(iHead.xyz, 1.0);
  vec3 dir = normalize((viewMatrix * vec4(iShape.x, 0.0, iShape.y, 0.0)).xyz);
  // Distant rounds keep a visible width instead of breaking up into dots
  float w = max(iShape.z, -head.z * 0.0024);
  float along = mix(-iHead.w, w * REACH * NOSE, position.y);
  vec3 p = head.xyz + dir * along;
  vec3 side = normalize(cross(dir, p));
  p += side * position.x * w * REACH;
  vPos = vec2(position.x * REACH, along / w);
  vTail = iHead.w / w;
  vColor = iColor.rgb;
  vTailColor = iTail;
  vLook = vec2(iShape.w, iColor.a);
  vFar = 1.0 - 0.45 * smoothstep(40.0, 85.0, -head.z);
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;

const FRAGMENT = /* glsl */ `
varying vec2 vPos;
varying float vTail;
varying vec3 vColor;
varying vec3 vTailColor;
varying vec2 vLook;
varying float vFar;
const float NOSE = 3.0; // the head is drawn out into a point along its flight
void main() {
  float k = clamp(1.0 + vPos.y / vTail, 0.0, 1.0);
  float d = length(vec2(vPos.x, max(vPos.y, 0.0) / NOSE));
  float w = mix(0.2, 1.0, k * sqrt(k));
  float body = 1.0 - smoothstep(0.6, 1.0, d / w);
  float core = (1.0 - smoothstep(0.16, 0.62, d / w)) * smoothstep(0.3, 0.95, k) * vLook.x;
  float halo = max(0.0, 1.0 - d / 2.4);
  vec3 tint = mix(vTailColor, vColor, smoothstep(0.35, 0.95, k));
  float a = body * smoothstep(0.0, 0.6, k) * vFar;
  float h = halo * halo * k * k * 0.6 * vLook.y * vFar;
  vec3 solid = linearToOutputTexel(vec4(mix(tint, vec3(1.0), core), 1.0)).rgb;
  vec3 glow = linearToOutputTexel(vec4(tint, 1.0)).rgb;
  gl_FragColor = vec4(solid * a + glow * h * (1.0 - a), a);
}`;

export class TracerBatch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly data: Float32Array;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private drawn = 0;

  constructor(private readonly max: number) {
    this.data = new Float32Array(max * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('iHead', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    geo.setAttribute('iShape', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
    geo.setAttribute('iColor', new THREE.InterleavedBufferAttribute(this.buffer, 4, 8));
    geo.setAttribute('iTail', new THREE.InterleavedBufferAttribute(this.buffer, 3, 12));
    geo.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.clear();
  }

  clear(): void {
    this.drawn = 0;
    this.commit();
  }

  /** `flown` is how far the round has travelled since it was fired or last bounced: the tail never reaches past that. */
  add(
    kind: TracerKind, ammo: AmmoKind | null, chrono: boolean, bloomed: boolean,
    x: number, y: number, z: number, dx: number, dz: number, scale: number, flown: number
  ): void {
    if (this.drawn >= this.max) return;
    const s = chrono && kind === 'bullet' ? CHRONO_STYLE : STYLES[kind];
    const look = bloomed ? BLOOM : ammo ? AMMO_LOOK[ammo] : s;
    // Cryo rounds are fatter and longer
    const cryo = ammo === 'cryoAmmo';
    const width = s.width * scale * (cryo ? 1.35 : 1) * (bloomed ? 1.4 : 1);
    const d = this.data;
    const o = this.drawn++ * STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = z;
    d[o + 3] = Math.max(width, Math.min(s.length * scale * (cryo ? 1.3 : 1), flown));
    d[o + 4] = dx; d[o + 5] = dz; d[o + 6] = width; d[o + 7] = s.heat;
    d[o + 8] = look.color.r; d[o + 9] = look.color.g; d[o + 10] = look.color.b; d[o + 11] = s.halo;
    d[o + 12] = look.tail.r; d[o + 13] = look.tail.g; d[o + 14] = look.tail.b;
  }

  /** Uploads and draws only the rounds added since the last commit. */
  commit(): void {
    const n = this.drawn;
    this.drawn = 0;
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, n * STRIDE);
    this.buffer.needsUpdate = true;
  }
}
