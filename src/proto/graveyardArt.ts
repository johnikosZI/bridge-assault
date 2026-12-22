import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Facets, noise } from '../game/art/facets';
import { SOLDIER_HIP_Y, SOLDIER_LEG_X, type TrooperGeometry } from '../game/soldiers';
import { BELL, CANDLES, GRAVES, LAMPS } from './graveyardRun';

/**
 * Scenery and materials of Graveyard Shift.
 *
 * No real point lights: every surface asks the same small shader function how much warm light reaches
 * it. The moving lantern is worked out per pixel (so its edge stays soft and exact), and everything that
 * stands still (lamps, candles, graves about to open) is painted into one tiny light map.
 */

type Point = [number, number, number];

// ---------------------------------------------------------------------------
// Light
// ---------------------------------------------------------------------------

/** Yard covered by the light map and the painted ground. */
const FIELD = { x: -9, z: -17, w: 18, d: 27 };
const MAP_W = 48, MAP_H = 72;

const poolBytes = new Uint8Array(MAP_W * MAP_H * 4);
const poolTexture = new THREE.DataTexture(poolBytes, MAP_W, MAP_H);
poolTexture.magFilter = poolTexture.minFilter = THREE.LinearFilter;
poolTexture.needsUpdate = true;

export const light = {
  /** x, z, radius, strength. */
  lantern: { value: new THREE.Vector4(0, 0, 3, 1) },
  warm: { value: new THREE.Color(1, 0.6, 0.24) },
  /** Light over the whole yard: the bell, then the dawn. */
  flood: { value: new THREE.Color(0, 0, 0) },
  time: { value: 0 },
  pools: { value: poolTexture },
  field: { value: new THREE.Vector4(FIELD.x, FIELD.z, FIELD.w, FIELD.d) },
};

const LIGHT_GLSL = /* glsl */ `
uniform vec4 uLantern;
uniform vec3 uWarm;
uniform vec3 uFlood;
uniform sampler2D uPools;
uniform vec4 uField;
float lanternFall(vec2 p) {
  float d = distance(p, uLantern.xy) / uLantern.z;
  return uLantern.w * (1.0 - smoothstep(0.66, 1.03, d)) * (1.0 - 0.62 * min(d, 1.0));
}
vec3 yardLight(vec3 p, vec3 n) {
  vec2 to = uLantern.xy - p.xz;
  float facing = 0.3 + 0.7 * max(0.0, dot(n, normalize(vec3(to.x, 1.7 - p.y, to.y))));
  vec3 pool = texture2D(uPools, (p.xz - uField.xy) / uField.zw).rgb;
  return uWarm * lanternFall(p.xz) * facing + pool * pool * (0.45 + 0.55 * abs(n.y)) * 2.2 + uFlood;
}
`;

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

function bindLight(shader: Shader): void {
  Object.assign(shader.uniforms, {
    uLantern: light.lantern, uWarm: light.warm, uFlood: light.flood, uPools: light.pools, uField: light.field, uTime: light.time,
  });
}

/** Adds the lantern and the light map to a Lambert material. `extra` patches it further. */
function lanternLit<M extends THREE.MeshLambertMaterial>(material: M, key: string, extra?: (shader: Shader) => void): M {
  material.onBeforeCompile = (shader) => {
    bindLight(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vYard;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 yard = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          yard = instanceMatrix * yard;
        #endif
        vYard = (modelMatrix * yard).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vYard;' + LIGHT_GLSL)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * yardLight(vYard, inverseTransformDirection(normal, viewMatrix));
        #include <opaque_fragment>`);
    extra?.(shader);
  };
  material.customProgramCacheKey = () => 'graveyard-' + key;
  return material;
}

export const stoneMaterial = lanternLit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'stone');
export const troopMaterial = lanternLit(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1d3f7a, emissiveIntensity: 0.55 }), 'stone');

/** Shades: red and see-through with a drifting hem; `aGhost` = freed 0..1, opacity, heavy. */
export function shadeMaterial(): THREE.MeshLambertMaterial {
  return lanternLit(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true }), 'shade', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aGhost;\nvarying vec3 vGhost;\nvarying float vHem;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGhost = aGhost;
        vHem = position.y;
        float loose = max(0.0, 0.62 - position.y);
        float beat = uTime * 4.0 + instanceMatrix[3].x * 5.0 + instanceMatrix[3].z * 3.0;
        transformed.x += sin(beat + position.y * 9.0) * loose * 0.24;
        transformed.z += cos(beat * 0.8 + position.y * 7.0) * loose * 0.2 - loose * loose * 0.5;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGhost;\nvarying float vHem;')
      .replace('#include <color_fragment>', `
        float eye = step(1.5, vColor.g);
        float shadeOf = dot(vColor, vec3(0.4, 0.4, 0.2));
        vec3 red = mix(vec3(0.42, 0.01, 0.03), vec3(1.0, 0.13, 0.1), shadeOf);
        vec3 blue = mix(vec3(0.02, 0.12, 0.5), vec3(0.35, 0.75, 1.0), shadeOf);
        diffuseColor.rgb = mix(red, blue, smoothstep(0.35, 1.0, vGhost.x));
        diffuseColor.a = vGhost.y * mix(smoothstep(-0.05, 0.42, vHem) * 0.9, 1.0, eye);`)
      .replace('#include <emissivemap_fragment>', `
        float rim = pow(1.0 - abs(normal.z), 1.6);
        vec3 aura = mix(vec3(1.0, 0.09, 0.07), vec3(0.2, 0.62, 1.0), smoothstep(0.35, 1.0, vGhost.x));
        totalEmissiveRadiance = aura * (0.24 + 1.15 * rim) + vec3(1.0, 0.85, 0.5) * vGhost.x * 0.55;
        if (eye > 0.5) totalEmissiveRadiance = mix(vec3(3.0, 2.1, 0.8), vec3(1.6, 2.6, 3.2), smoothstep(0.35, 1.0, vGhost.x));`)
      // Its own glow carries it in the dark; the lantern must not bleach the red away before it is free
      .replace('diffuseColor.rgb * yardLight(vYard', '0.45 * diffuseColor.rgb * yardLight(vYard');
  });
}

/** The King: `uBurn` 0..1 is how badly the light hurts, `uFade` his opacity. */
export const kingLook = { burn: { value: 0 }, fade: { value: 0 } };
export const kingMaterial = lanternLit(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true }), 'king', (shader) => {
  shader.uniforms.uBurn = kingLook.burn;
  shader.uniforms.uFade = kingLook.fade;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vHem;\nuniform float uTime;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vHem = position.y;
      float loose = max(0.0, 1.5 - position.y);
      transformed.x += sin(uTime * 2.6 + position.y * 3.4 + position.z * 2.0) * loose * 0.16;
      transformed.z += cos(uTime * 2.1 + position.y * 2.8 + position.x * 2.0) * loose * 0.14;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vHem;\nuniform float uBurn;\nuniform float uFade;')
    .replace('#include <color_fragment>', `
      float eye = step(1.5, vColor.g);
      diffuseColor.rgb *= vColor;
      diffuseColor.a = uFade * mix(smoothstep(-0.1, 0.9, vHem), 1.0, eye);`)
    .replace('#include <emissivemap_fragment>', `
      float rim = pow(1.0 - abs(normal.z), 1.8);
      totalEmissiveRadiance = mix(vec3(0.16, 0.75, 0.5), vec3(1.0, 0.62, 0.2), uBurn) * rim * (0.75 + uBurn * 0.55) + vColor * (0.14 + 0.2 * uBurn);
      if (eye > 0.5) totalEmissiveRadiance = mix(vec3(0.7, 3.0, 1.7), vec3(3.4, 2.2, 0.8), uBurn);`)
    .replace('diffuseColor.rgb * yardLight(vYard', '0.2 * diffuseColor.rgb * yardLight(vYard');
});

const poolRgb = new Float32Array(MAP_W * MAP_H * 3);

/** Repaints the light map: `add` drops a round pool, `commit` uploads it. Only call when something changed. */
export const pools = {
  clear(): void {
    poolRgb.fill(0);
  },
  add(x: number, z: number, radius: number, r: number, g: number, b: number): void {
    const sx = FIELD.w / MAP_W, sz = FIELD.d / MAP_H;
    const i0 = Math.max(0, Math.floor((x - radius - FIELD.x) / sx)), i1 = Math.min(MAP_W - 1, Math.ceil((x + radius - FIELD.x) / sx));
    const j0 = Math.max(0, Math.floor((z - radius - FIELD.z) / sz)), j1 = Math.min(MAP_H - 1, Math.ceil((z + radius - FIELD.z) / sz));
    for (let j = j0; j <= j1; j++) {
      const dz = FIELD.z + (j + 0.5) * sz - z;
      for (let i = i0; i <= i1; i++) {
        const dx = FIELD.x + (i + 0.5) * sx - x;
        const t = 1 - (dx * dx + dz * dz) / (radius * radius);
        if (t <= 0) continue;
        const o = (j * MAP_W + i) * 3, k = t * t;
        poolRgb[o] += r * k;
        poolRgb[o + 1] += g * k;
        poolRgb[o + 2] += b * k;
      }
    }
  },
  commit(): void {
    // Stored as a square root: eight bits then hold the dim outer rings without visible steps
    for (let i = 0, o = 0; i < poolRgb.length; i += 3, o += 4) {
      poolBytes[o] = 255 * Math.sqrt(Math.min(1, poolRgb[i]));
      poolBytes[o + 1] = 255 * Math.sqrt(Math.min(1, poolRgb[i + 1]));
      poolBytes[o + 2] = 255 * Math.sqrt(Math.min(1, poolRgb[i + 2]));
      poolBytes[o + 3] = 255;
    }
    poolTexture.needsUpdate = true;
  },
};

// ---------------------------------------------------------------------------
// Sculpting
// ---------------------------------------------------------------------------

/** Tapered five-sided branch between two points. */
function limb(b: Facets, from: Point, to: Point, r0: number, r1: number, color: number, sides = 5): void {
  const axis = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  const u = new THREE.Vector3(0, 0, 1);
  if (Math.abs(axis.z) > 0.9) u.set(1, 0, 0);
  u.cross(axis).normalize();
  const v = new THREE.Vector3().crossVectors(axis, u);
  const at = (base: Point, r: number, i: number): Point => {
    const a = i / sides * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
    return [base[0] + u.x * c + v.x * s, base[1] + u.y * c + v.y * s, base[2] + u.z * c + v.z * s];
  };
  for (let i = 0; i < sides; i++) {
    b.triangle(at(from, r0, i), at(from, r0, i + 1), at(to, r1, i), color);
    if (r1 > 0.004) b.triangle(at(to, r1, i), at(from, r0, i + 1), at(to, r1, i + 1), color);
  }
}

/** Slab cut to an outline (x, y pairs, counter-clockwise, star-shaped about its middle). */
function slab(b: Facets, outline: number[][], x: number, z: number, depth: number, color: number, edge: number, yaw = 0, lean = 0, tip = 0): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const n = outline.length;
  let mx = 0, my = 0;
  for (const [px, py] of outline) { mx += px / n; my += py / n; }
  const put = (px: number, py: number, pz: number): Point => {
    const lx = px + py * lean, lz = pz + py * tip;
    return [x + lx * c + lz * s, py, z - lx * s + lz * c];
  };
  for (let i = 0; i < n; i++) {
    const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % n];
    const h = depth / 2;
    b.triangle(put(mx, my, h), put(ax, ay, h), put(bx, by, h), color);
    b.triangle(put(mx, my, -h), put(bx, by, -h), put(ax, ay, -h), color);
    b.triangle(put(ax, ay, h), put(ax, ay, -h), put(bx, by, h), edge);
    b.triangle(put(bx, by, h), put(ax, ay, -h), put(bx, by, -h), edge);
  }
}

const ROUND = [[-0.36, 0], [0.36, 0], [0.36, 0.62], [0.27, 0.82], [0, 0.93], [-0.27, 0.82], [-0.36, 0.62]];
const GOTHIC = [[-0.33, 0], [0.33, 0], [0.33, 0.6], [0.18, 0.86], [0, 1.08], [-0.18, 0.86], [-0.33, 0.6]];
const CROSS = [[-0.11, 0], [0.11, 0], [0.11, 0.52], [0.36, 0.52], [0.36, 0.74], [0.11, 0.74], [0.11, 1.08], [-0.11, 1.08], [-0.11, 0.74], [-0.36, 0.74], [-0.36, 0.52], [-0.11, 0.52]];

function tomb(b: Facets, x: number, z: number, i: number, rand: () => number): void {
  const stone = [0xc3cbdc, 0xd2d6dc, 0xb2bdd2, 0xd8d3cc][i % 4];
  const yaw = (rand() - 0.5) * 0.4, lean = (rand() - 0.5) * 0.24, tip = -0.06 - rand() * 0.1;
  b.block(x, 0.07, z, 0.95, 0.15, 0.42, 0x6d7484, 0.93);
  slab(b, [ROUND, CROSS, GOTHIC][i % 3], x, z, 0.19, stone, 0x8e98ae, yaw, lean, tip);
  if (i % 3 !== 1) {
    // A shield where a name would be: these were soldiers
    slab(b, [[0, 0.32], [0.13, 0.45], [0.13, 0.62], [-0.13, 0.62], [-0.13, 0.45]], x, z + 0.11, 0.03, 0x4b5468, 0x4b5468, yaw, lean, tip);
  }
  // Mound with a helmet resting on some of them
  b.loft(x, z + 0.82, 8, [[0, 0.42, 0.62, 0x54432f], [0.1, 0.33, 0.5, 0x66543a], [0.15, 0.14, 0.26, 0x66543a]]);
  if (i % 4 === 2) {
    b.loft(x + 0.05, z + 0.7, 7, [[0.13, 0.17, 0.18, 0x3f5f93], [0.24, 0.15, 0.16, 0x4b70aa], [0.3, 0.06, 0.07, 0x5b84c4]]);
  }
}

function tree(b: Facets, x: number, z: number, h: number, lean: number, rand: () => number): void {
  const bark = 0x3d3340, pale = 0x51455a;
  let from: Point = [x, 0, z];
  let r = 0.11 * h ** 0.8;
  for (let k = 0; k < 4; k++) b.loft(x + Math.cos(k * 1.7) * r, z + Math.sin(k * 1.7) * r, 4, [[0, r * 0.7, r * 0.7, bark], [0.3, 0, 0, bark, -Math.cos(k * 1.7) * r * 0.6, -Math.sin(k * 1.7) * r * 0.6]]);
  for (let k = 0; k < 4; k++) {
    const to: Point = [from[0] + lean * h * 0.1 + (rand() - 0.5) * 0.5, from[1] + h * 0.23, from[2] + (rand() - 0.5) * 0.4];
    limb(b, from, to, r, r * 0.72, k % 2 ? pale : bark, 6);
    r *= 0.72;
    if (k) {
      for (const s of [-1, 1]) {
        const a = s * (0.5 + rand() * 0.9) + lean * 0.5, reach = h * (0.17 + rand() * 0.13);
        const elbow: Point = [to[0] + Math.sin(a) * reach, to[1] + Math.cos(a) * reach * 0.45 + 0.1, to[2] + (rand() - 0.4) * reach];
        limb(b, to, elbow, r * 0.62, r * 0.34, bark, 4);
        for (const t of [-0.55, 0.5]) {
          limb(b, elbow, [elbow[0] + Math.sin(a + t) * reach * 0.8, elbow[1] + Math.cos(a + t) * reach * 0.62, elbow[2] + (rand() - 0.5) * 0.5], r * 0.32, 0, pale, 3);
        }
      }
    }
    from = to;
  }
  limb(b, from, [from[0] + lean * 0.4, from[1] + h * 0.16, from[2]], r, 0, pale, 4);
}

const IRON = 0x3a4056;

function lampPost(b: Facets, x: number, z: number): void {
  const s = Math.sign(x);
  b.loft(x, z, 6, [[0, 0.24, 0.24, 0x6a7080], [0.18, 0.2, 0.2, 0x7b8294], [0.22, 0.07, 0.07, IRON]]);
  // Crooked, with a hook leaning over the yard
  limb(b, [x, 0.2, z], [x + 0.07 * s, 1.2, z], 0.065, 0.055, IRON);
  limb(b, [x + 0.07 * s, 1.2, z], [x - 0.02 * s, 2.15, z], 0.055, 0.05, IRON);
  limb(b, [x - 0.02 * s, 2.15, z], [x - 0.3 * s, 2.42, z], 0.05, 0.04, IRON, 4);
  limb(b, [x - 0.3 * s, 2.42, z], [x - 0.5 * s, 2.3, z], 0.04, 0.03, IRON, 4);
  const lx = x - 0.48 * s;
  b.loft(lx, z, 4, [[2.18, 0.26, 0.26, 0x565e78], [2.32, 0.05, 0.05, 0x565e78]]);
  b.loft(lx, z, 4, [[1.68, 0.17, 0.17, 0x565e78], [1.74, 0.17, 0.17, 0x565e78]]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) limb(b, [lx + dx * 0.11, 1.72, z + dz * 0.11], [lx + dx * 0.15, 2.2, z + dz * 0.15], 0.016, 0.016, IRON, 3);
}
/** Where a lamp's flame hangs. */
export const LAMP_FLAME = LAMPS.map(({ x, z }) => ({ x: x - 0.48 * Math.sign(x), y: 1.86, z }));
export const CANDLE_TOP = 1.02;

function pumpkin(b: Facets, x: number, z: number, r: number): void {
  b.loft(x, z, 9, [[0, r * 0.62, r * 0.62, 0xb4531a], [r * 0.45, r, r, 0xe07a24], [r * 1.0, r * 0.95, r * 0.95, 0xe8872c], [r * 1.45, r * 0.45, r * 0.45, 0xc4611c]]);
  limb(b, [x, r * 1.4, z], [x + r * 0.2, r * 1.8, z], r * 0.14, r * 0.09, 0x5a6b34, 4);
}

/** Everything that never moves, in one mesh and one draw call. */
export function buildYard(): THREE.Mesh {
  const b = new Facets(false);
  const rand = noise(4177);
  GRAVES.forEach(({ x, z }, i) => tomb(b, x, z - 0.5, i, rand));
  for (const { x, z } of LAMPS) lampPost(b, x, z);

  // Iron fence, with gaps where rails have dropped
  const spear = (x: number, z: number, h: number, lean: number) => {
    limb(b, [x, 0, z], [x + lean, h, z], 0.03, 0.026, IRON, 3);
    b.gem(x + lean, h + 0.08, z, 0.055, 0.26, 0x5b6482);
  };
  for (const s of [-1, 1]) {
    for (let z = -14.6; z < 5; z += 0.62) {
      if (rand() < 0.1) continue;
      spear(s * 5.95 + (rand() - 0.5) * 0.05, z, 0.92 + rand() * 0.08, (rand() - 0.5) * 0.14);
    }
    for (let z = -14.6; z < 5; z += 3.9) {
      b.block(s * 5.95, 0.6, z, 0.36, 1.2, 0.36, 0x7a8194, 0.92);
      b.block(s * 5.95, 1.24, z, 0.48, 0.12, 0.48, 0x98a0b2);
      limb(b, [s * 5.95, 0.74, z], [s * 5.95, 0.74, z + 3.9], 0.024, 0.024, IRON, 3);
      limb(b, [s * 5.95, 0.24, z], [s * 5.95, 0.24, z + 3.9], 0.024, 0.024, IRON, 3);
    }
    // Back wall and the gate pillars
    b.block(s * 5.6, 0.55, -15.1, 7.4, 1.1, 0.5, 0x5d6478);
    b.block(s * 5.6, 1.14, -15.1, 7.5, 0.13, 0.66, 0x848ca0);
    b.block(s * 1.75, 1.35, -15.1, 0.66, 2.7, 0.66, 0x737b90, 0.9);
    b.block(s * 1.75, 2.76, -15.1, 0.9, 0.18, 0.9, 0x98a0b2);
    b.gem(s * 1.75, 3.15, -15.1, 0.25, 0.7, 0xaab2c4);
    for (let i = 0; i < 6; i++) spear(s * (0.22 + i * 0.24), -15.1, 1.5 + 0.55 * Math.sin(i / 5 * Math.PI * 0.5 + 0.9), 0);
    // Arch over the gate
    let last: Point = [s * 1.6, 2.7, -15.1];
    for (let i = 1; i <= 5; i++) {
      const a = i / 5 * Math.PI / 2, next: Point = [s * 1.6 * Math.cos(a), 2.7 + 0.85 * Math.sin(a), -15.1];
      limb(b, last, next, 0.05, 0.05, IRON, 4);
      last = next;
    }
  }
  b.gem(0, 3.85, -15.1, 0.16, 0.7, 0x98a0b2);

  tree(b, -6.7, -12.6, 5.4, 0.7, rand);
  tree(b, 6.9, -7.4, 5, -0.8, rand);
  tree(b, -6.9, -3.1, 4.4, 0.6, rand);
  tree(b, 6.6, 0.5, 3.9, -0.5, rand);
  tree(b, 1.9, -16.6, 5.2, 0.5, rand);
  tree(b, -3.6, -16.9, 4.6, -0.5, rand);

  // Belfry
  const { x, z } = BELL;
  b.block(x, 0.12, z - 0.35, 1.7, 0.24, 1.1, 0x747c90, 0.94);
  for (const s of [-1, 1]) {
    limb(b, [x + s * 0.62, 0.2, z - 0.35], [x + s * 0.55, 2.5, z - 0.35], 0.11, 0.09, 0x6b4a35, 4);
    b.triangle([x, 3.25, z - 0.35], [x + s * 0.95, 2.4, z + 0.2], [x + s * 0.95, 2.4, z - 0.9], 0x4c5a86);
    b.triangle([x, 3.25, z - 0.35], [x, 3.25, z - 0.36], [x + s * 0.95, 2.4, z + 0.2], 0x4c5a86);
    b.triangle([x, 3.2, z + 0.22], [x, 3.25, z - 0.35], [x + s * 0.95, 2.4, z + 0.2], 0x5b6a9a);
  }
  limb(b, [x - 0.7, 2.45, z - 0.35], [x + 0.7, 2.45, z - 0.35], 0.08, 0.08, 0x7d5a40, 4);

  // Chapel steps, candle plinths and two lanterns that smile
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const tone = [0x6f7688, 0x7b8295, 0x667083, 0x848a9c][Math.floor(rand() * 4)];
      b.block((i - 4 + (row % 2) * 0.4) * 1.4, 0.05 + row * 0.13, 6.4 + row * 0.95, 1.35, 0.14 + row * 0.02, 0.9, tone, 0.97);
    }
  }
  // Runner up to the chapel door
  b.block(0, 0.14, 6.45, 1.5, 0.02, 0.85, 0x7a2036);
  b.block(0, 0.28, 7.4, 1.5, 0.02, 0.85, 0x7a2036);
  b.block(0, 0.41, 8.35, 1.5, 0.02, 0.85, 0x7a2036);
  for (const c of CANDLES) {
    b.loft(c.x, c.z, 8, [[0.1, 0.33, 0.33, 0x5c6274], [0.2, 0.3, 0.3, 0x6c7386], [0.42, 0.2, 0.2, 0x6c7386], [0.5, 0.3, 0.3, 0x7d8498]]);
    b.loft(c.x, c.z, 8, [[0.5, 0.135, 0.135, 0xb59a6c], [0.86, 0.125, 0.125, 0xcdb27e], [0.9, 0.05, 0.05, 0xd8b878]]);
    b.loft(c.x + 0.1, c.z + 0.06, 5, [[0.5, 0.06, 0.06, 0xb59a6c], [0.72, 0, 0, 0xcdb27e]]);
  }
  for (const s of [-1, 1]) {
    b.block(s * 5.75, 0.95, 6.5, 0.85, 1.9, 0.85, 0x7a8296, 0.9);
    b.block(s * 5.75, 1.95, 6.5, 1.1, 0.2, 1.1, 0x9aa2b5);
    pumpkin(b, s * 4.95, 5.75, 0.27);
    pumpkin(b, s * 5.3, 5.35, 0.18);
  }
  const yard = new THREE.Mesh(b.geometry(), stoneMaterial);
  yard.matrixAutoUpdate = false;
  yard.frustumCulled = false;
  return yard;
}

/** The bell swings about its beam, so its origin is the hook. */
export function buildBell(): THREE.Mesh {
  const b = new Facets(false);
  b.loft(0, 0, 10, [[-0.95, 0.42, 0.42, 0xd99a3a], [-0.88, 0.36, 0.36, 0xc98a30], [-0.62, 0.27, 0.27, 0xb87a28], [-0.32, 0.24, 0.24, 0xd99a3a], [-0.18, 0.1, 0.1, 0x8a5a20], [0, 0.05, 0.05, 0x8a5a20]]);
  b.gem(0, -0.98, 0, 0.1, 0.24, 0x70481c);
  const bell = new THREE.Mesh(b.geometry(), stoneMaterial);
  bell.position.set(BELL.x, 2.4, BELL.z - 0.35);
  return bell;
}

/** The lantern itself: iron cage round a pane that is always lit. Its origin is the hook. */
export function buildLantern(): THREE.Group {
  const b = new Facets(false);
  b.loft(0, 0, 6, [[-0.2, 0.2, 0.2, 0xe8b04a], [-0.08, 0.05, 0.05, 0xe8b04a], [0, 0.03, 0.03, 0xe8b04a]]);
  b.loft(0, 0, 6, [[-0.62, 0.2, 0.2, 0xe8b04a], [-0.55, 0.17, 0.17, 0xc98a30]]);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    limb(b, [Math.cos(a) * 0.17, -0.56, Math.sin(a) * 0.17], [Math.cos(a) * 0.17, -0.19, Math.sin(a) * 0.17], 0.018, 0.018, 0x9a6a28, 3);
  }
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 6), new THREE.MeshBasicMaterial({ color: 0xffe6a0, toneMapped: false, fog: false }));
  pane.position.y = -0.38;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(b.geometry(), stoneMaterial), pane);
  group.userData.pane = pane.material;
  return group;
}

/** The player's own trooper standing still, facing the far gate (-Z). */
export function standingTrooper(soldier: TrooperGeometry, rifle = true): THREE.BufferGeometry {
  const parts = [soldier.body.clone().translate(0, SOLDIER_HIP_Y, 0)];
  for (const side of [-1, 1]) parts.push(soldier.leg.clone().translate(side * SOLDIER_LEG_X, SOLDIER_HIP_Y, 0));
  if (rifle) parts.push(soldier.rifle.clone().translate(0, SOLDIER_HIP_Y, 0));
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

/** Cloak and pole for the lantern-bearer, worn over the trooper. */
export function bearerKit(): THREE.BufferGeometry {
  const b = new Facets(false);
  const gold = 0xffc04a, cloth = 0x2448b8, fold = 0x18308a;
  for (let i = 0; i < 6; i++) {
    const a0 = (-0.5 + i / 6) * 2.4, a1 = (-0.5 + (i + 1) / 6) * 2.4;
    const top = (a: number): Point => [Math.sin(a) * 0.2, 0.84, Math.cos(a) * 0.17 + 0.02];
    const hem = (a: number, k: number): Point => [Math.sin(a) * 0.4, 0.14 + k * 0.05, Math.cos(a) * 0.42 + 0.06];
    b.triangle(top(a0), hem(a0, i % 2), top(a1), i % 2 ? cloth : fold);
    b.triangle(top(a1), hem(a0, i % 2), hem(a1, (i + 1) % 2), i % 2 ? cloth : fold);
    const drop = (p: Point): Point => [p[0] * 1.02, p[1] - 0.06, p[2] * 1.02];
    b.triangle(hem(a0, i % 2), drop(hem(a0, i % 2)), hem(a1, (i + 1) % 2), gold);
    b.triangle(hem(a1, (i + 1) % 2), drop(hem(a0, i % 2)), drop(hem(a1, (i + 1) % 2)), gold);
  }
  b.gem(0, 0.86, 0.2, 0.06, 0.14, gold);
  limb(b, [0.27, 0.35, 0.18], [0.22, 1.55, -0.62], 0.032, 0.024, 0x8a5c34, 5);
  b.gem(0.22, 1.56, -0.62, 0.05, 0.16, gold);
  return b.geometry();
}
/** Tip of the bearer's pole, before he is scaled. */
export const POLE_TIP = { x: 0.22, y: 1.5, z: -0.62 };

/** A soldier's ghost facing the chapel (+Z): the squad's round helmet and shoulders over a trailing sheet. */
export function shadeGeometry(): THREE.BufferGeometry {
  const b = new Facets(false);
  const pale = 0xffffff, mid = 0xb0b0b0, dark = 0x606060;
  b.loft(0, 0, 8, [[-0.05, 0.1, 0.1, dark, 0, -0.22], [0.2, 0.23, 0.2, dark, 0, -0.08], [0.45, 0.24, 0.18, mid], [0.72, 0.21, 0.15, mid], [0.84, 0.11, 0.1, pale]]);
  // Face in shadow under the brim
  b.loft(0, 0.02, 8, [[0.8, 0.13, 0.13, 0x202020], [1.0, 0.16, 0.16, 0x202020]]);
  b.loft(0, 0, 8, [[1.0, 0.225, 0.235, mid], [1.05, 0.215, 0.23, pale], [1.13, 0.19, 0.2, pale], [1.23, 0.1, 0.11, pale]]);
  b.block(0, 1.2, 0, 0.06, 0.12, 0.34, mid);
  for (const s of [-1, 1]) {
    b.block(s * 0.24, 0.74, 0, 0.17, 0.13, 0.22, pale, 0.8);
    limb(b, [s * 0.25, 0.72, 0.02], [s * 0.27, 0.62, 0.34], 0.07, 0.05, mid, 5);
    b.gem(s * 0.27, 0.61, 0.38, 0.06, 0.14, pale);
  }
  const eyes = new Facets(false);
  for (const s of [-1, 1]) eyes.gem(s * 0.085, 0.92, 0.215, 0.058, 0.13, 0xffffff);
  const eyeGeo = eyes.geometry();
  const ink = eyeGeo.getAttribute('color') as THREE.BufferAttribute;
  // Over-bright green marks a vertex as an eye for the shader
  for (let i = 0; i < ink.count; i++) ink.setXYZ(i, 2, 2, 2);
  return mergeGeometries([b.geometry(), eyeGeo])!;
}

export const KING_CROWN = [[-0.42, 3.86], [0, 4.12], [0.42, 3.86]] as const;

export function buildKing(): { root: THREE.Group; arms: THREE.Mesh[] } {
  const b = new Facets(false);
  const robe = 0x3a3778, fold = 0x292659, trim = 0x5fb5a2, bone = 0xcfe6d6;
  b.loft(0, 0, 11, [[-0.1, 0.95, 0.8, fold, 0, -0.3], [0.7, 0.98, 0.8, robe, 0, -0.1], [1.5, 0.8, 0.64, fold], [2.2, 0.66, 0.5, robe], [2.62, 0.74, 0.5, robe], [2.86, 0.34, 0.3, robe]]);
  // Mantle, collar and a hollow under the hood
  b.loft(0, 0, 11, [[2.42, 0.93, 0.64, trim], [2.5, 0.92, 0.62, 0x4b4796], [2.84, 0.4, 0.34, 0x4b4796]]);
  b.loft(0, -0.02, 9, [[2.78, 0.34, 0.33, robe], [3.1, 0.43, 0.42, robe], [3.42, 0.4, 0.4, fold], [3.62, 0.2, 0.22, fold]]);
  b.loft(0, 0.16, 8, [[2.88, 0.2, 0.26, 0x04060c], [3.1, 0.3, 0.32, 0x04060c], [3.34, 0.22, 0.26, 0x04060c]]);
  // Crooked crown
  b.loft(0, 0, 9, [[3.42, 0.42, 0.42, 0xd3b45a], [3.56, 0.44, 0.44, 0xf0d27c]]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2, h = 0.36 + 0.16 * ((i * 3) % 4) / 3;
    limb(b, [Math.sin(a) * 0.41, 3.5, Math.cos(a) * 0.41], [Math.sin(a + 0.12) * 0.52, 3.5 + h, Math.cos(a + 0.12) * 0.52], 0.09, 0, 0xe2c268, 4);
  }
  b.gem(0, 2.45, 0.6, 0.13, 0.34, 0x7dffcf);
  const eyes = new Facets(false);
  for (const s of [-1, 1]) eyes.gem(s * 0.15, 3.12, 0.5, 0.1, 0.17, 0xffffff);
  const eyeGeo = eyes.geometry();
  const ink = eyeGeo.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < ink.count; i++) ink.setXYZ(i, 2, 2, 2);
  const root = new THREE.Group();
  root.add(new THREE.Mesh(mergeGeometries([b.geometry(), eyeGeo])!, kingMaterial));
  const arms = [-1, 1].map((s) => {
    const arm = new Facets(false);
    limb(arm, [0, 0, 0], [s * 0.42, -0.5, 0.42], 0.24, 0.2, robe, 6);
    limb(arm, [s * 0.42, -0.5, 0.42], [s * 0.36, -0.34, 0.98], 0.2, 0.36, 0x4b4796, 6);
    for (const f of [-1, 0, 1]) limb(arm, [s * 0.36, -0.34, 0.95], [s * 0.36 + f * 0.16, -0.22, 1.36], 0.08, 0.02, bone, 4);
    const mesh = new THREE.Mesh(arm.geometry(), kingMaterial);
    mesh.position.set(s * 0.68, 2.55, 0);
    root.add(mesh);
    return mesh;
  });
  root.traverse(o => { o.frustumCulled = false; });
  return { root, arms };
}

// ---------------------------------------------------------------------------
// Painted ground and sky
// ---------------------------------------------------------------------------

export function buildGround(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  const W = canvas.width = 1024, H = canvas.height = 1536;
  const ctx = canvas.getContext('2d')!;
  const rand = noise(90210);
  const px = W / FIELD.w;
  const X = (x: number) => (x - FIELD.x) * px, Z = (z: number) => (z - FIELD.z) * px;
  ctx.fillStyle = '#5b6a4e';
  ctx.fillRect(0, 0, W, H);
  // Soft patches of moss, clay and bare soil
  const tones = ['#4a5a44', '#6d7a52', '#66604a', '#525f56', '#7a7a56', '#4e5348'];
  for (let i = 0; i < 260; i++) {
    const x = rand() * W, y = rand() * H, r = 30 + rand() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = tones[Math.floor(rand() * tones.length)];
    g.addColorStop(0, tone + '8c');
    g.addColorStop(1, tone + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Worn track from the gate to the chapel, then flagstones on it
  ctx.lineCap = 'round';
  for (const [width, color] of [[2.5, '#6b604a44'], [2, '#73674f66'], [1.5, '#7b6f5777']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * px;
    ctx.beginPath();
    ctx.moveTo(X(0), Z(-17));
    ctx.bezierCurveTo(X(0.5), Z(-10), X(-0.7), Z(-4), X(0), Z(8));
    ctx.stroke();
  }
  const stone = (x: number, z: number, w: number, h: number, turn: number, tone: string) => {
    ctx.save();
    ctx.translate(X(x), Z(z));
    ctx.rotate(turn);
    ctx.fillStyle = '#2b2f2acc';
    ctx.beginPath(); ctx.roundRect(-w * px / 2 - 3, -h * px / 2 - 2, w * px + 6, h * px + 8, 14); ctx.fill();
    ctx.fillStyle = tone;
    ctx.beginPath(); ctx.roundRect(-w * px / 2, -h * px / 2, w * px, h * px, 12); ctx.fill();
    ctx.fillStyle = '#ffffff1c';
    ctx.fillRect(-w * px / 2 + 6, -h * px / 2 + 3, w * px - 12, 4);
    ctx.strokeStyle = '#3c414a66';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo((rand() - 0.5) * w * px * 0.7, -h * px / 2); ctx.lineTo((rand() - 0.5) * w * px * 0.7, h * px / 2 * rand()); ctx.stroke();
    ctx.restore();
  };
  const greys = ['#8a8d92', '#7d8188', '#969690', '#858079'];
  for (let z = -15.5; z < 5; z += 0.66) {
    const bend = 0.32 * Math.sin((z + 14) * 0.42);
    const n = rand() < 0.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      if (rand() < 0.16) continue;
      stone(bend + (i - (n - 1) / 2) * 0.72 + (rand() - 0.5) * 0.2, z, n === 2 ? 0.62 : 0.9, 0.5, (rand() - 0.5) * 0.24, greys[Math.floor(rand() * 4)]);
    }
  }
  // Chapel forecourt
  for (let z = 5.35; z < 10; z += 0.72) for (let x = -8.6; x < 9; x += 0.98) stone(x + (Math.round(z / 0.72) % 2) * 0.46, z, 0.92, 0.66, 0, greys[Math.floor(rand() * 4)]);
  // Turned earth and a soft moon shadow at each headstone (the moon stands behind the gate)
  for (const { x, z } of GRAVES) {
    ctx.save();
    ctx.translate(X(x), Z(z + 0.3));
    ctx.scale(0.62, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.05 * px);
    g.addColorStop(0, '#4b3a29ee');
    g.addColorStop(0.65, '#55432fcc');
    g.addColorStop(1, '#55432f00');
    ctx.fillStyle = g;
    ctx.fillRect(-1.1 * px, -1.1 * px, 2.2 * px, 2.2 * px);
    ctx.restore();
    ctx.save();
    ctx.translate(X(x), Z(z - 0.45));
    ctx.transform(1, 0, 0.22, 1, 0, 0);
    const s = ctx.createLinearGradient(0, 0, 0, 1.3 * px);
    s.addColorStop(0, '#0a0c1eaa');
    s.addColorStop(1, '#0a0c1e00');
    ctx.fillStyle = s;
    ctx.fillRect(-0.36 * px, 0, 0.72 * px, 1.3 * px);
    ctx.restore();
  }
  // Grass blades
  for (let i = 0; i < 5200; i++) {
    const x = rand() * W, y = rand() * Z(5.1);
    if (Math.abs(x / px + FIELD.x) < 0.8 && rand() < 0.85) continue;
    ctx.strokeStyle = rand() < 0.5 ? '#8c9a6466' : '#33402f88';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 9, y - 6 - rand() * 12);
    ctx.stroke();
  }
  // Fallen leaves
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = ['#a5602c', '#c08438', '#7e3f2a'][Math.floor(rand() * 3)] + 'aa';
    ctx.beginPath();
    ctx.ellipse(rand() * W, rand() * H, 3 + rand() * 3, 2, rand() * 3, 0, 6.3);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const geometry = new THREE.PlaneGeometry(FIELD.w, FIELD.d);
  geometry.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(geometry, lanternLit(new THREE.MeshLambertMaterial({ map: texture }), 'ground'));
  ground.position.set(FIELD.x + FIELD.w / 2, 0, FIELD.z + FIELD.d / 2);
  ground.frustumCulled = false;
  return ground;
}

/** Moonlit valley behind the back wall, always square to the camera. `dawn` 0..1 brings the sun up. */
export function buildSky(dawn: { value: number }): THREE.Mesh {
  const canvas = document.createElement('canvas');
  const W = canvas.width = 1024, H = canvas.height = 640;
  const ctx = canvas.getContext('2d')!;
  const rand = noise(66);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#120e33');
  sky.addColorStop(0.55, '#2a2563');
  sky.addColorStop(0.82, '#4d4a94');
  sky.addColorStop(1, '#5a5aa0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = `rgba(226,232,255,${0.25 + rand() * 0.6})`;
    const r = 0.7 + rand() * 1.5;
    ctx.fillRect(rand() * W, rand() * H * 0.75, r, r);
  }
  const mx = 604, my = 430, mr = 92;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3.6);
  halo.addColorStop(0, '#dfe6ffb0');
  halo.addColorStop(0.3, '#9aa3f050');
  halo.addColorStop(1, '#8a90e000');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  const disc = ctx.createRadialGradient(mx - 30, my - 30, 10, mx, my, mr);
  disc.addColorStop(0, '#fffdf0');
  disc.addColorStop(0.8, '#eceafa');
  disc.addColorStop(1, '#cfd2f4');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
  ctx.fillStyle = '#c3c6e855';
  for (const [x, y, r] of [[-36, -20, 24], [22, -44, 14], [38, 16, 28], [-14, 38, 17], [-60, 26, 10], [6, 2, 10]]) {
    ctx.beginPath(); ctx.arc(mx + x, my + y, r, 0, 7); ctx.fill();
  }
  // Cloud bars across the moon
  for (let i = 0; i < 12; i++) {
    const x = rand() * W, y = 300 + rand() * 210, w = 130 + rand() * 230;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w);
    g.addColorStop(0, '#26225a99');
    g.addColorStop(1, '#26225a00');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.09);
    ctx.fillStyle = g;
    ctx.fillRect(-w, -w, w * 2, w * 2);
    ctx.restore();
  }
  // Hills, spires and bare trees
  const ridge = (base: number, rough: number, color: string, spires: boolean) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, base + Math.sin(x * 0.009 + base) * rough + Math.sin(x * 0.027) * rough * 0.4);
    ctx.lineTo(W, H);
    ctx.fill();
    if (!spires) return;
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 118 + rand() * 50, h = 34 + rand() * 62, w = 11 + rand() * 10, y = base + 26;
      ctx.fillRect(x - w, y - h, w * 2, h + 30);
      ctx.beginPath(); ctx.moveTo(x - w - 4, y - h); ctx.lineTo(x, y - h - 26 - rand() * 34); ctx.lineTo(x + w + 4, y - h); ctx.fill();
    }
  };
  ridge(542, 18, '#3b3a80', true);
  ridge(578, 14, '#2a2862', false);
  ridge(608, 10, '#1d1b48', false);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: texture }, uDawn: dawn },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float uDawn; varying vec2 vUv;
      void main() {
        vec3 night = texture2D(map, vUv).rgb;
        vec3 day = mix(vec3(1.0, 0.62, 0.28), vec3(0.28, 0.36, 0.78), smoothstep(0.2, 0.95, vUv.y));
        gl_FragColor = vec4(mix(night, night * 0.5 + day * 0.75, uDawn), 1.0);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** One sheet of ground mist. It thins wherever there is light. */
export function buildMist(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rand = noise(12);
  // Tiling value noise: a few octaves of a wrapped lattice
  const total = new Float32Array(size * size);
  for (const [cells, weight] of [[4, 0.5], [8, 0.3], [16, 0.2]]) {
    const lattice = Float32Array.from({ length: cells * cells }, rand);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size * cells, v = y / size * cells;
      const i = Math.floor(u), j = Math.floor(v);
      const a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const at = (p: number, q: number) => lattice[(q % cells) * cells + p % cells];
      total[y * size + x] += weight * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
    }
  }
  for (let i = 0; i < total.length; i++) data.fill(255 * total[i], i * 4, i * 4 + 4);
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uNoise: { value: texture }, uTint: { value: new THREE.Color(0x7f8cd8) }, uThick: { value: 1 }, uDrift: { value: new THREE.Vector2() },
      uLantern: light.lantern, uWarm: light.warm, uFlood: light.flood, uPools: light.pools, uField: light.field,
    },
    vertexShader: 'varying vec3 vYard; void main() { vYard = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vYard, 1.0); }',
    fragmentShader: `varying vec3 vYard; uniform sampler2D uNoise; uniform vec3 uTint; uniform float uThick; uniform vec2 uDrift;` + LIGHT_GLSL + `
      void main() {
        vec2 p = vYard.xz;
        float a = texture2D(uNoise, p * 0.085 + uDrift).r;
        float b = texture2D(uNoise, p * vec2(0.05, 0.07) - uDrift * 0.6 + 0.37).r;
        float n = smoothstep(0.36, 0.78, a * 0.55 + b * 0.55);
        float fall = lanternFall(p);
        // Thicker toward the gate and the edges of the yard
        float far = smoothstep(4.0, -15.0, p.y) * 0.45 + smoothstep(4.4, 7.5, abs(p.x)) * 0.55;
        float alpha = (n * 0.42 + far * 0.4) * uThick * (1.0 - 0.9 * smoothstep(0.0, 0.42, fall));
        vec3 pool = texture2D(uPools, (p - uField.xy) / uField.zw).rgb;
        gl_FragColor = vec4(uTint * 0.62 + uWarm * fall * 0.9 + pool * pool * 0.9 + uFlood * 0.3, alpha * smoothstep(8.4, 5.4, p.y));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const geometry = new THREE.PlaneGeometry(FIELD.w, FIELD.d);
  geometry.rotateX(-Math.PI / 2);
  const mist = new THREE.Mesh(geometry, material);
  mist.position.set(0, 0.42, FIELD.z + FIELD.d / 2);
  mist.frustumCulled = false;
  mist.renderOrder = 3;
  return mist;
}

// ---------------------------------------------------------------------------
// Instanced quads: marks on the ground and glows in the air
// ---------------------------------------------------------------------------

/** Unlit quads sharing one draw call. Rewritten every frame: `begin`, `put`..., `end`. */
class QuadBatch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private place: Float32Array;
  private tint: Float32Array;
  private look: Float32Array;
  private buffers: THREE.InstancedBufferAttribute[];
  private drawn = 0;

  constructor(private capacity: number, plane: THREE.BufferGeometry, material: THREE.ShaderMaterial, order: number) {
    this.place = new Float32Array(capacity * 4);
    this.tint = new Float32Array(capacity * 4);
    this.look = new Float32Array(capacity * 4);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.getAttribute('position'));
    this.buffers = [this.place, this.tint, this.look].map(a => new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    ['aPlace', 'aTint', 'aLook'].forEach((name, i) => geometry.setAttribute(name, this.buffers[i]));
    geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }

  begin(): void {
    this.drawn = 0;
  }

  protected write(p0: number, p1: number, p2: number, p3: number, r: number, g: number, b: number, a: number, l0: number, l1: number, l2: number, l3: number): void {
    if (this.drawn >= this.capacity || a <= 0.003) return;
    const o = this.drawn++ * 4, { place, tint, look } = this;
    place[o] = p0; place[o + 1] = p1; place[o + 2] = p2; place[o + 3] = p3;
    tint[o] = r; tint[o + 1] = g; tint[o + 2] = b; tint[o + 3] = a;
    look[o] = l0; look[o + 1] = l1; look[o + 2] = l2; look[o + 3] = l3;
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.drawn;
    this.mesh.visible = this.drawn > 0;
    for (const buffer of this.buffers) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, this.drawn * 4);
      buffer.needsUpdate = true;
    }
  }
}

const quad = (y0: number) => new THREE.PlaneGeometry(1, 1).translate(0, y0, 0);

/** Shadows thrown away from the lantern: x, z, heading and length, over the ground. */
export class Shadows extends QuadBatch {
  constructor(capacity: number) {
    super(capacity, quad(0.5), new THREE.ShaderMaterial({
      vertexShader: `attribute vec4 aPlace; attribute vec4 aTint; attribute vec4 aLook; varying vec2 vAt; varying float vA; varying float vFlare;
        void main() {
          vAt = vec2(position.x * 2.0, position.y); vA = aTint.a; vFlare = aLook.y;
          float wide = position.x * aLook.x * (1.0 + aLook.y * position.y);
          float s = sin(aPlace.z), c = cos(aPlace.z), l = position.y * aPlace.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + c * wide + s * l, 0.03, aPlace.y - s * wide + c * l, 1.0);
        }`,
      fragmentShader: `varying vec2 vAt; varying float vA; varying float vFlare;
        void main() {
          float side = 1.0 - smoothstep(0.55 - 0.35 * vAt.y, 1.0, abs(vAt.x));
          gl_FragColor = vec4(0.02, 0.01, 0.05, vA * side * (1.0 - smoothstep(0.25, 1.0, vAt.y)) * smoothstep(0.0, 0.08, vAt.y));
        }`,
      transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), 1);
  }

  /** `heading` points away from the light. */
  put(x: number, z: number, heading: number, length: number, width: number, alpha: number, flare = 0.6): void {
    this.write(x, z, heading, length, 0, 0, 0, alpha, width, flare, 0, 0);
  }
}

/** Glowing marks lying on the ground: soft discs (fill < 0) and dials that fill clockwise. */
export class GroundMarks extends QuadBatch {
  constructor(capacity: number) {
    super(capacity, quad(0), new THREE.ShaderMaterial({
      vertexShader: `attribute vec4 aPlace; attribute vec4 aTint; attribute vec4 aLook; varying vec2 vAt; varying vec4 vTint; varying vec2 vLook;
        void main() {
          vAt = position.xy * 2.0; vTint = aTint; vLook = aLook.xy;
          gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + position.x * aPlace.w, aPlace.y, aPlace.z - position.y * aPlace.w, 1.0);
        }`,
      fragmentShader: `varying vec2 vAt; varying vec4 vTint; varying vec2 vLook;
        void main() {
          float r = length(vAt), a;
          if (vLook.x < 0.0) { a = max(0.0, 1.0 - r); a *= a; }
          else {
            float band = smoothstep(0.0, 0.035, r - vLook.y) * smoothstep(1.0, 0.965, r);
            float turn = atan(vAt.x, vAt.y) / 6.28318 + (vAt.x < 0.0 ? 1.0 : 0.0);
            a = band * (turn <= vLook.x ? 1.0 : 0.2);
          }
          gl_FragColor = vec4(vTint.rgb * vTint.a * a, 0.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    }), 2);
  }

  glow(x: number, z: number, size: number, r: number, g: number, b: number, a: number): void {
    this.write(x, 0.05, z, size, r, g, b, a, -1, 0, 0, 0);
  }

  /** `inner` is the hole as a share of the radius. */
  dial(x: number, z: number, size: number, fill: number, inner: number, r: number, g: number, b: number, a: number, y = 0.06): void {
    this.write(x, y, z, size, r, g, b, a, Math.max(0, Math.min(1, fill)), inner, 0, 0);
  }
}

/** Camera-facing light: halos, flames, wind streaks and falling-star style darts. */
export class Glows extends QuadBatch {
  constructor(capacity: number) {
    super(capacity, quad(0), new THREE.ShaderMaterial({
      uniforms: { uTime: light.time },
      vertexShader: `attribute vec4 aPlace; attribute vec4 aTint; attribute vec4 aLook; varying vec2 vAt; varying vec4 vTint; varying vec3 vLook;
        void main() {
          vAt = position.xy * 2.0; vTint = aTint; vLook = vec3(aLook.y, aLook.z, aLook.w);
          vec4 eye = viewMatrix * vec4(aPlace.xyz, 1.0);
          eye.xy += position.xy * vec2(aPlace.w * aLook.x, aPlace.w);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `uniform float uTime; varying vec2 vAt; varying vec4 vTint; varying vec3 vLook;
        void main() {
          float a; vec3 c = vTint.rgb;
          if (vLook.x < 0.5) { float r = max(0.0, 1.0 - dot(vAt, vAt)); a = r * r; }
          else if (vLook.x < 1.5) {
            float y = vAt.y * 0.5 + 0.5;
            float sway = sin(uTime * 7.0 + vLook.y + y * 5.0) * 0.22 * y * vLook.z;
            float w = 0.62 * sqrt(max(0.0, y)) * (1.0 - y) * 2.2;
            float e = 1.0 - abs(vAt.x - sway) / max(0.02, w);
            a = smoothstep(0.0, 0.55, e);
            c = mix(c, vec3(1.0, 0.98, 0.82), smoothstep(0.35, 1.0, e) * (1.0 - y * 0.8));
          }
          else a = (1.0 - vAt.y * vAt.y) * (1.0 - vAt.x * vAt.x) * smoothstep(-1.0, 0.6, vAt.x * vLook.y);
          gl_FragColor = vec4(c * vTint.a * max(0.0, a), 0.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }), 7);
  }

  halo(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number): void {
    this.write(x, y, z, size, r, g, b, a, 1, 0, 0, 0);
  }

  /** `sway` 0 holds the flame still (reduced motion). */
  flame(x: number, y: number, z: number, height: number, r: number, g: number, b: number, a: number, seed: number, sway: number): void {
    this.write(x, y + height * 0.5, z, height, r, g, b, a, 0.62, 1, seed, sway);
  }

  streak(x: number, y: number, z: number, length: number, dir: number, a: number): void {
    this.write(x, y, z, 0.06, 0.62, 0.72, 1, a, length / 0.06, 2, dir, 0);
  }
}
