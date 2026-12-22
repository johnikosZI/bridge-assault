import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Facets, noise } from '../game/art/facets';
import { QUALITY, lit } from '../game/perf';
import { FORK_FROM, FORK_TO } from './climbRun';

/**
 * The giant of Colossus Climb and the storm around it. One profile describes the whole climb: up the
 * right leg, over the hip, along the back and up the nape to the crown. The body is lofted round that
 * profile, and everything that moves on the giant is placed with the same numbers.
 */

// ---------------------------------------------------------------------------
// The surface
// ---------------------------------------------------------------------------

/** Metres climbed, slope in degrees (90 is a wall, less leans away), half-width, depth, sideways shift. */
const PROFILE: Array<[h: number, slope: number, w: number, d: number, cx: number]> = [
  [-24, 88, 8.4, 7.6, 0],
  [2, 86, 8.6, 7.6, 0],
  [34, 88, 9.8, 9.2, 0],
  [60, 97, 8.7, 7.4, 0],
  [78, 90, 9, 7.6, 0],
  [128, 86, 10.8, 10, 0],
  [160, 80, 12.4, 12, 0],
  [184, 68, 25, 17, -8],
  [208, 74, 32, 20, -14],
  [236, 72, 31, 19, -14],
  [286, 62, 43, 22, -14],
  [316, 50, 45, 20, -14],
  [332, 54, 26, 15, -14],
  [344, 78, 13, 11, -14],
  [356, 96, 13.4, 13, -14],
  [385, 87, 15.5, 16, -14],
  [396, 80, 14.6, 15, -14],
  [405, 48, 11, 10, -14],
  [411, 14, 5, 4, -14],
];
const FROM = PROFILE[0][0];
export const TOP = PROFILE[PROFILE.length - 1][0];
const CELL = 0.5;
const CELLS = Math.round((TOP - FROM) / CELL) + 1;
/** Height of the ankle above the sea. */
const ANKLE = 5;
/** Superellipse power: a broad flat back with rounded edges. */
const SQUARE = 3.2;
export const LEG_GAP = 27;

const table = {
  y: new Float32Array(CELLS), z: new Float32Array(CELLS), sin: new Float32Array(CELLS), cos: new Float32Array(CELLS),
  w: new Float32Array(CELLS), d: new Float32Array(CELLS), cx: new Float32Array(CELLS),
};
{
  let key = 0, y = 0, z = 0;
  for (let i = 0; i < CELLS; i++) {
    const h = FROM + i * CELL;
    while (key < PROFILE.length - 2 && h > PROFILE[key + 1][0]) key++;
    const a = PROFILE[key], b = PROFILE[key + 1];
    const k = THREE.MathUtils.smoothstep(h, a[0], b[0]);
    const mix = (n: number) => a[n] + (b[n] - a[n]) * k;
    const slope = THREE.MathUtils.degToRad(mix(1));
    table.sin[i] = Math.sin(slope);
    table.cos[i] = Math.cos(slope);
    table.y[i] = y;
    table.z[i] = z;
    y += table.sin[i] * CELL;
    z -= table.cos[i] * CELL;
    table.w[i] = mix(2);
    table.d[i] = mix(3);
    table.cx[i] = mix(4);
  }
  const zero = Math.round(-FROM / CELL);
  const y0 = table.y[zero] - ANKLE, z0 = table.z[zero];
  for (let i = 0; i < CELLS; i++) {
    table.y[i] -= y0;
    table.z[i] -= z0;
  }
}

/** A point on the giant's skin with its own axes: outward normal, up along the climb, and right. */
export interface Spot {
  x: number; y: number; z: number;
  nx: number; ny: number; nz: number;
  tx: number; ty: number; tz: number;
  rx: number; ry: number; rz: number;
}
export const newSpot = (): Spot => ({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 1, tx: 0, ty: 1, tz: 0, rx: 1, ry: 0, rz: 0 });

function read(column: Float32Array, h: number): number {
  const at = THREE.MathUtils.clamp((h - FROM) / CELL, 0, CELLS - 1.001);
  const i = Math.floor(at);
  return column[i] + (column[i + 1] - column[i]) * (at - i);
}

export function spot(x: number, h: number, lift: number, out: Spot): Spot {
  const s = read(table.sin, h), c = read(table.cos, h);
  const w = read(table.w, h), d = read(table.d, h);
  const u = Math.min(0.96, Math.abs(x) / w);
  const rest = 1 - Math.pow(u, SQUARE);
  const drop = d * (1 - Math.pow(rest, 1 / SQUARE));
  const slope = Math.min(1.6, d / w * Math.pow(u, SQUARE - 1) * Math.pow(rest, 1 / SQUARE - 1)) * Math.sign(x);
  const inv = 1 / Math.hypot(1, slope);
  // Outward is (0, cos, sin) and up the climb is (0, sin, -cos)
  out.nx = slope * inv;
  out.ny = c * inv;
  out.nz = s * inv;
  out.rx = inv;
  out.ry = -slope * c * inv;
  out.rz = -slope * s * inv;
  out.tx = 0;
  out.ty = s;
  out.tz = -c;
  out.x = read(table.cx, h) + x + out.nx * lift;
  out.y = read(table.y, h) - c * drop + out.ny * lift;
  out.z = read(table.z, h) - s * drop + out.nz * lift;
  return out;
}

const scratch = newSpot();

/** Matrix that stands a part on the skin: +X right, +Y up the climb, +Z outward. */
export function placeOn(m: THREE.Matrix4, x: number, h: number, lift: number, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  const p = spot(x, h, lift, scratch);
  const e = m.elements;
  e[0] = p.rx * sx; e[1] = p.ry * sx; e[2] = p.rz * sx; e[3] = 0;
  e[4] = p.tx * sy; e[5] = p.ty * sy; e[6] = p.tz * sy; e[7] = 0;
  e[8] = p.nx * sz; e[9] = p.ny * sz; e[10] = p.nz * sz; e[11] = 0;
  e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1;
  return m;
}

/** Middle of the body at a height, for pivots. */
function core(h: number): THREE.Vector3 {
  const d = read(table.d, h);
  return new THREE.Vector3(read(table.cx, h), read(table.y, h) - read(table.cos, h) * d, read(table.z, h) - read(table.sin, h) * d);
}

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function asTexture(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Riveted plates with weathering, near white so the vertex colours choose the metal. */
function plateTexture(): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size, size);
  const random = noise(91);
  ctx.fillStyle = '#d2d0c8';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const r = 4 + random() * 26;
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,250,235,0.05)' : 'rgba(30,52,52,0.06)';
    ctx.beginPath();
    ctx.ellipse(random() * size, random() * size, r, r * (0.4 + random()), random() * 3, 0, 7);
    ctx.fill();
  }
  const rows = 4;
  const tall = size / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * tall;
    const shift = row % 2 ? size / 4 : 0;
    // Verdigris that has run down from the seam
    for (let i = 0; i < 16; i++) {
      const x = random() * size, run = 20 + random() * 90, wide = 3 + random() * 9;
      const streak = ctx.createLinearGradient(0, y, 0, y + run);
      streak.addColorStop(0, random() < 0.6 ? 'rgba(70,190,170,0.42)' : 'rgba(20,34,36,0.4)');
      streak.addColorStop(1, 'rgba(60,170,155,0)');
      ctx.fillStyle = streak;
      ctx.fillRect(x, y, wide, run);
    }
    const seam = (x0: number, y0: number, w: number, h: number) => {
      ctx.fillStyle = 'rgba(12,22,26,0.78)';
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(255,248,225,0.5)';
      if (w > h) ctx.fillRect(x0, y0 + h, w, 3);
      else ctx.fillRect(x0 + w, y0, 3, h);
    };
    seam(0, y, size, 6);
    for (let k = 0; k < 2; k++) seam(shift + k * size / 2, y, 6, tall);
    for (let k = 0; k < 16; k++) {
      const x = k * size / 16 + 16;
      ctx.fillStyle = 'rgba(12,22,26,0.6)';
      ctx.beginPath(); ctx.arc(x + 1, y + 22, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#efe9d6';
      ctx.beginPath(); ctx.arc(x, y + 20, 4.6, 0, 7); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,245,0.16)';
  for (let i = 0; i < 60; i++) {
    const x = random() * size, y = random() * size;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + random() * 50 - 25, y + random() * 30); ctx.stroke();
  }
  return asTexture(c, true);
}

function skyTexture(): THREE.CanvasTexture {
  const w = 1024, h = 512;
  const [c, ctx] = canvas(w, h);
  const random = noise(417);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0d2933');
  g.addColorStop(0.3, '#1b4a55');
  g.addColorStop(0.44, '#4b8f92');
  g.addColorStop(0.495, '#b8d8c4');
  g.addColorStop(0.52, '#3b7678');
  g.addColorStop(1, '#0a2229');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Banks of cloud, larger and darker overhead, each lit from the gap along the horizon
  for (let i = 0; i < 260; i++) {
    const k = random();
    const y = 20 + k * 205;
    const r = (1 - k) * 110 + 26;
    const x = random() * w;
    for (const wrap of [-w, 0, w]) {
      const blob = ctx.createRadialGradient(x + wrap, y, 0, x + wrap, y, r);
      const dark = random() < 0.62;
      blob.addColorStop(0, dark ? 'rgba(10,32,42,0.34)' : 'rgba(150,205,196,0.17)');
      blob.addColorStop(1, 'rgba(20,50,58,0)');
      ctx.fillStyle = blob;
      ctx.save();
      ctx.translate(0, y * 0.62);
      ctx.scale(1, 0.38);
      ctx.fillRect(x + wrap - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
  }
  // Browsers dither canvas gradients, and stretched over the dome that dither is a visible grid. Averaging hides it.
  let from = c;
  for (const k of [2, 4]) {
    const [small, to] = canvas(w / k, h / k);
    to.imageSmoothingQuality = 'high';
    to.drawImage(from, 0, 0, w / k, h / k);
    from = small;
  }
  return asTexture(from);
}

function puffTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(256, 128);
  const random = noise(33);
  for (let i = 0; i < 46; i++) {
    const a = random() * 6.28, k = Math.sqrt(random());
    const x = 128 + Math.cos(a) * k * 82, y = 66 + Math.sin(a) * k * 26, r = 20 + random() * 24;
    const g = ctx.createRadialGradient(x, y - 4, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return asTexture(c);
}

/** The shadow of an open hand, fingers to the right, inside a hatched border that reads without colour. */
function handShadow(): THREE.CanvasTexture {
  const [c, ctx] = canvas(256, 256);
  ctx.strokeStyle = '#ffd9b0';
  ctx.lineWidth = 9;
  ctx.setLineDash([26, 15]);
  ctx.strokeRect(8, 8, 240, 240);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(4,10,16,0.86)';
  ctx.shadowColor = 'rgba(4,10,16,1)';
  ctx.shadowBlur = 14;
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  round(0, 72, 60, 112, 10);
  round(38, 46, 100, 164, 28);
  for (let i = 0; i < 4; i++) round(120, 48 + i * 41, 112 - Math.abs(i - 1.4) * 15, 34, 16);
  ctx.save();
  ctx.translate(84, 56);
  ctx.rotate(-0.72);
  round(0, -16, 88, 34, 16);
  ctx.restore();
  return asTexture(c);
}

/** Chevrons running down a falling rock's column. */
function columnTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(64, 64);
  ctx.fillStyle = 'rgba(255,96,48,0.32)';
  ctx.fillRect(4, 0, 56, 64);
  ctx.fillStyle = '#ffd9b0';
  ctx.fillRect(0, 0, 5, 64);
  ctx.fillRect(59, 0, 5, 64);
  ctx.beginPath();
  ctx.moveTo(12, 12); ctx.lineTo(32, 32); ctx.lineTo(52, 12); ctx.lineTo(52, 28); ctx.lineTo(32, 48); ctx.lineTo(12, 28);
  ctx.fill();
  return asTexture(c, true);
}

/** Upward chevrons on the bold route, and the light under a chain worth grabbing. */
function liftTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas(64, 64);
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(10, 44); ctx.lineTo(32, 20); ctx.lineTo(54, 44); ctx.lineTo(54, 54); ctx.lineTo(32, 32); ctx.lineTo(10, 54);
  ctx.fill();
  return asTexture(c, true);
}

// ---------------------------------------------------------------------------
// Decals that hug the skin
// ---------------------------------------------------------------------------

/** A flat marking draped over the giant. Moving it rewrites a few dozen vertices. */
export class Decal {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private point = newSpot();

  constructor(texture: THREE.Texture, private across: number, private along: number, additive = false) {
    const geometry = new THREE.PlaneGeometry(1, 1, across, along);
    geometry.deleteAttribute('normal');
    (geometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  /** `turn` rotates the picture on the skin. */
  place(x: number, h: number, width: number, height: number, turn = 0, lift = 0.16): void {
    const at = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const out = at.array as Float32Array;
    const c = Math.cos(turn), s = Math.sin(turn);
    let o = 0;
    for (let j = 0; j <= this.along; j++) {
      const v = (0.5 - j / this.along) * height;
      for (let i = 0; i <= this.across; i++) {
        const u = (i / this.across - 0.5) * width;
        const p = spot(x + u * c - v * s, h + u * s + v * c, lift, this.point);
        out[o++] = p.x;
        out[o++] = p.y;
        out[o++] = p.z;
      }
    }
    at.needsUpdate = true;
    this.mesh.visible = true;
  }
}

// ---------------------------------------------------------------------------
// The giant
// ---------------------------------------------------------------------------

const STONE = [0x566c69, 0x5f7773, 0x4e6361];
const VERDIGRIS = [0x4d9486, 0x438a7e, 0x5a9d8d];
const BRONZE = [0xb57f42, 0xa87238, 0xc18b4a];
const GOLD = 0xe9b14e;
const DARK = 0x24363a;

const ink = new THREE.Color();
const shade = new THREE.Color();
const pick = (list: number[], k: number) => list[Math.floor(k * 0.999 * list.length)];

/** Lofts the profile between two heights. `swell` stands it proud of the skin, as armour does. */
function tube(from: number, to: number, rise: number, sides: number, options: {
  shift?: number; swell?: number; paint?: (h: number, k: number, x: number) => number; origin?: THREE.Vector3; cap?: boolean;
} = {}): THREE.BufferGeometry {
  const { shift = 0, swell = 0, origin } = options;
  const random = noise(Math.round(from * 13 + 700 + shift));
  // Barnacled stone at the waterline, green bronze above it, and burnished metal toward the crown.
  // Broad drifting patches, so the plates read as one weathered body and hazards stand out on it.
  const weathered = (h: number, k: number, x: number) => {
    const wet = 1 - THREE.MathUtils.smoothstep(h, 14, 105);
    const bright = THREE.MathUtils.smoothstep(h, 60, 340);
    const patch = Math.sin(h * 0.085 + Math.sin(x * 0.19 + h * 0.03) * 1.7) * 0.5 + Math.sin(x * 0.31 - h * 0.047) * 0.35;
    ink.setHex(pick(VERDIGRIS, k)).lerp(shade.setHex(pick(BRONZE, k)), THREE.MathUtils.smoothstep(patch + bright * 0.9 - 0.25, -0.25, 0.6));
    return ink.lerp(shade.setHex(pick(STONE, k)), wet * THREE.MathUtils.smoothstep(patch, -1.1, 0.1));
  };
  const rows = Math.max(1, Math.round((to - from) / rise));
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [];
  const ring = (row: number) => {
    const h = from + (to - from) * row / rows;
    const w = read(table.w, h) + swell, d = read(table.d, h) + swell;
    const s = read(table.sin, h), c = read(table.cos, h);
    const mid = core(h);
    return Array.from({ length: sides }, (_, i) => {
      const a = i / sides * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = w * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / SQUARE);
      const out = d * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / SQUARE);
      return [mid.x + x + shift, mid.y + c * out, mid.z + s * out, x / 11, h / 11, x];
    });
  };
  const push = (p: number[]) => {
    positions.push(p[0] - (origin?.x ?? 0), p[1] - (origin?.y ?? 0), p[2] - (origin?.z ?? 0));
    uvs.push(p[3], p[4]);
  };
  let low = ring(0);
  for (let row = 1; row <= rows; row++) {
    const high = ring(row);
    const h = from + (to - from) * (row - 0.5) / rows;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      push(low[j]); push(low[i]); push(high[j]);
      push(low[i]); push(high[i]); push(high[j]);
      const k = random();
      if (options.paint) ink.setHex(options.paint(h, k, low[i][5]));
      else weathered(h, k, low[i][5]);
      ink.multiplyScalar(0.92 + random() * 0.15);
      for (let v = 0; v < 6; v++) colors.push(ink.r, ink.g, ink.b);
    }
    low = high;
  }
  if (options.cap) {
    const mid = low.reduce((sum, p) => sum.map((v, i) => v + p[i] / sides), [0, 0, 0, 0, 0, 0]);
    for (let i = 0; i < sides; i++) {
      push(low[(i + 1) % sides]); push(low[i]); push(mid);
      ink.setHex(BRONZE[0]);
      for (let v = 0; v < 3; v++) colors.push(ink.r, ink.g, ink.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

const matrix = new THREE.Matrix4();

/** Stands a facet sculpt on the skin and hands back plain coloured geometry. */
function fixed(build: (b: Facets) => void, x: number, h: number, lift = 0, scale = 1): THREE.BufferGeometry {
  const b = new Facets(false);
  build(b);
  return b.geometry().applyMatrix4(placeOn(matrix, x, h, lift, scale));
}

/** Facets grow upward; this turns a sculpt so it grows out of the skin instead. */
const outward = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);

function limb(rings: Array<[number, number, number, number, number?, number?]>, sides = 9): THREE.BufferGeometry {
  const b = new Facets(false);
  b.loft(0, 0, sides, rings);
  return b.geometry();
}

export class Colossus {
  readonly root = new THREE.Group();
  readonly head = new THREE.Group();
  readonly crown = new THREE.Group();
  readonly arms = [new THREE.Group(), new THREE.Group()];
  private eyes: THREE.MeshBasicMaterial;
  /** The plate texture is mid-grey, so the tint is lifted to give the painted colours back. */
  private skin = lit({ map: plateTexture(), color: new THREE.Color().setScalar(1.9), vertexColors: true, roughness: 0.62, metalness: 0.15 });
  private plain = lit({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  readonly headHome = new THREE.Vector3();
  readonly crownHome = new THREE.Vector3();

  constructor() {
    const cuff = (h: number, to: number, swell: number, color: number, shift = 0) =>
      tube(h, to, (to - h) / 2, 26, { swell, shift, paint: () => color });
    const body = [
      tube(FROM, 180, 2.8, 26), tube(180, 346, 3.6, 40),
      // A neck inside the neck, or the sky shows through when the head turns
      tube(330, 358, 7, 16, { swell: -1.6, paint: () => DARK }),
      // The other leg wades alongside and is hidden by the skirt at the hip
      tube(FROM, 178, 4.4, 18, { shift: -LEG_GAP }),
    ];
    for (const shift of [0, -LEG_GAP]) body.push(
      cuff(25, 27.5, 0.3, BRONZE[0], shift), cuff(61, 63, 0.3, GOLD, shift), cuff(74, 77, 0.35, BRONZE[2], shift),
      cuff(117, 119, 0.3, BRONZE[0], shift),
    );
    body.push(cuff(186, 190, 0.35, GOLD), cuff(202, 203.4, 0.3, BRONZE[1]), cuff(328, 331, 0.4, GOLD), cuff(341, 345, 0.45, BRONZE[2]));
    const trunk = new THREE.Mesh(merged(body), this.skin);
    trunk.frustumCulled = false;
    this.root.add(trunk, new THREE.Mesh(this.furniture(), this.plain));

    // Head, on a pivot in the neck so it can look over its shoulder
    const pivot = core(348);
    this.headHome.copy(pivot);
    this.head.position.copy(pivot);
    const skull = merged([
      tube(346, TOP, 2.6, 24, { origin: pivot, cap: true, }),
      tube(351, 355, 2, 24, { origin: pivot, swell: 0.4, paint: () => GOLD }),
    ]);
    const { face, light } = this.face(pivot);
    this.eyes = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false });
    const crown = this.buildCrown(pivot);
    this.crown.add(crown);
    this.head.add(new THREE.Mesh(skull, this.skin), new THREE.Mesh(face, this.plain), new THREE.Mesh(light, this.eyes), this.crown);
    this.root.add(this.head);

    for (const side of [-1, 1]) this.buildArm(side);
  }

  /** Fins, straps, shoulder plates and weed: one mesh for everything bolted to the trunk. */
  private furniture(): THREE.BufferGeometry {
    const random = noise(58);
    const parts: THREE.BufferGeometry[] = [];
    // The ridge that splits the back in two
    for (let h = FORK_FROM; h <= FORK_TO; h += 3.4) {
      const k = Math.sin((h - FORK_FROM) / (FORK_TO - FORK_FROM) * Math.PI);
      const tall = 1.5 + k * 2.4;
      const g = outward(limb([[-0.4, 0.75, 1.7, BRONZE[1]], [tall * 0.55, 0.5, 1.45, BRONZE[2], 0, -0.4], [tall, 0.06, 0.2, GOLD, 0, -1.3]], 6));
      parts.push(g.applyMatrix4(placeOn(matrix, 0, h, 0)));
    }
    // Skirt plates round the hip
    for (let i = -5; i <= 5; i++) parts.push(fixed(b => {
      b.block(0, -5, 0, 4.1, 10.6, 0.36, i % 2 ? BRONZE[0] : BRONZE[1], 0.94);
      b.block(0, -9.4, 0.22, 3, 0.7, 0.2, GOLD);
    }, i * 4.4, 186, 0.1));
    // Knee guard studs, back buckles
    for (const [h, reach, gap] of [[62, 6, 3], [75.5, 6, 3], [188, 15, 5], [329.5, 14, 4]]) {
      for (let x = -reach; x <= reach; x += gap) parts.push(outward(limb([[0, 0.62, 0.62, DARK], [0.5, 0.5, 0.5, GOLD], [0.85, 0.12, 0.12, 0xffe2a0]], 6)).applyMatrix4(placeOn(matrix, x, h, 0.2)));
    }
    // Weed and rope hanging from the leg, all outside the climbing track
    for (let i = 0; i < 46; i++) {
      const side = random() < 0.5 ? -1 : 1;
      const h = 4 + random() * random() * 170;
      const long = 3 + random() * 7;
      parts.push(fixed(b => {
        const color = random() < 0.7 ? 0x2f6a55 : 0x5b7a45;
        b.loft(0, 0, 4, [[-long, 0.05, 0.05, color, random() - 0.5], [-long * 0.5, 0.34, 0.14, color], [0, 0.2, 0.2, color]]);
      }, side * (7.1 + random() * 1.4), h, 0.25));
    }
    // Shoulder blades: two broad plates the climb passes between
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) parts.push(fixed(b => {
      b.block(0, 0, 0.3, 13 - k * 1.4, 8.4, 1.3, k % 2 ? BRONZE[1] : VERDIGRIS[1], 0.86);
      b.block(0, -3.9, 1.1, 11 - k * 1.4, 0.7, 0.4, GOLD);
    }, side * (17 + k * 1.2), 274 + k * 11, 0));
    return merged(parts);
  }

  private face(pivot: THREE.Vector3): { face: THREE.BufferGeometry; light: THREE.BufferGeometry } {
    // Built looking along +Z, then turned to look away from the climb
    const b = new Facets(false), glow = new Facets(false);
    const mid = core(374).sub(pivot);
    const front = 15.6;
    b.block(0, 9.6, front, 23, 3.4, 5, BRONZE[1], 0.9);
    b.block(0, 11.8, front + 0.4, 20, 1.2, 5, GOLD, 0.95);
    b.block(0, 1.5, front + 1.6, 4, 14, 4.6, BRONZE[2], 0.55);
    for (const s of [-1, 1]) {
      b.block(s * 5.6, 3.8, front - 1, 7.4, 6.4, 1.4, 0x0c1a20);
      b.block(s * 8.6, -5.4, front - 1.4, 7, 15, 4, BRONZE[0], 0.8);
      b.block(s * 9.4, -5.8, front + 0.8, 1.3, 13, 1.2, GOLD);
      glow.gem(s * 5.5, 4.2, front + 0.5, 3.1, 3, 0x9ffff0);
      glow.gem(s * 5.5, 4.2, front + 1.6, 1.5, 1.7, 0xffffff);
    }
    // A bronze beard of waves
    for (let i = -3; i <= 3; i++) {
      b.loft(i * 2.7, front - 0.4, 5, [
        [-27 + Math.abs(i) * 4, 0.1, 0.1, VERDIGRIS[1], i * 0.6, 1.8],
        [-15, 2, 1.8, VERDIGRIS[2], 0, 1.2],
        [-6, 2, 1.9, VERDIGRIS[0]],
      ]);
    }
    b.block(0, -4.8, front + 0.8, 10.6, 1.8, 2.6, 0x0c1a20);
    const settle = (g: THREE.BufferGeometry) => g.rotateY(Math.PI).translate(mid.x, mid.y, mid.z);
    // Ear fins
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      b.loft(s * 15.6, -3 + k * 1.6, 4, [[-6 + k * 5, 0.8, 3.4, BRONZE[2]], [2 + k * 6, 0.1, 0.2, GOLD, s * 6, -7]]);
    }
    return { face: settle(b.geometry()), light: settle(glow.geometry()) };
  }

  private buildCrown(pivot: THREE.Vector3): THREE.Mesh {
    const mid = core(390);
    this.crownHome.copy(mid).sub(pivot);
    this.crown.position.copy(this.crownHome);
    const parts = [
      tube(386, 393.4, 2.5, 24, { origin: mid, swell: 0.55, paint: (h) => h > 390 ? GOLD : 0xc88c36 }),
      tube(386, 386.9, 0.9, 24, { origin: mid, swell: 1, paint: () => 0xffdb86 }),
      tube(392.6, 393.5, 0.9, 24, { origin: mid, swell: 1, paint: () => 0xffdb86 }),
    ].map(g => { g.deleteAttribute('uv'); return g; });
    const w = read(table.w, 393) + 0.6, d = read(table.d, 393) + 0.6;
    // Planked over inside the band. The skull hides it until the crown is a raft.
    const deck = new Facets(false);
    for (let i = 0; i < 24; i++) {
      const p = (k: number): [number, number, number] => {
        const a = k / 24 * Math.PI * 2, c = Math.cos(a), t = Math.sin(a);
        return [w * Math.sign(c) * Math.pow(Math.abs(c), 2 / SQUARE), 0.4, d * Math.sign(t) * Math.pow(Math.abs(t), 2 / SQUARE)];
      };
      deck.triangle([0, 1.4, 0], p(i + 1), p(i), i % 2 ? 0x9a6a35 : 0xb07b3e);
    }
    parts.push(deck.geometry());
    for (let i = 0; i < 13; i++) {
      const a = (i + 0.5) / 13 * Math.PI * 2 + Math.PI / 2;
      const c = Math.cos(a), s = Math.sin(a);
      const tall = i % 2 ? 9 : 14;
      const b = new Facets(false);
      b.loft(0, 0, 5, [[-1, 1.9, 1.3, 0xc88c36], [tall * 0.5, 1.15, 0.8, GOLD, c * 0.8, s * 0.8], [tall, 0, 0, 0xffe7a6, c * 2.4, s * 2.4]]);
      b.gem(c * 1.4, 0.4, 1.1 * s, 0.7, 2, 0x64f5e0);
      parts.push(b.geometry().translate(
        w * Math.sign(c) * Math.pow(Math.abs(c), 2 / SQUARE), 3, d * Math.sign(s) * Math.pow(Math.abs(s), 2 / SQUARE)));
    }
    const mesh = new THREE.Mesh(merged(parts), lit({ vertexColors: true, roughness: 0.4, metalness: 0.1, emissive: 0x5a3500, emissiveIntensity: 0.45 }));
    return mesh;
  }

  private buildArm(side: number): void {
    const group = this.arms[side < 0 ? 0 : 1];
    const at = core(306);
    group.position.set(at.x + side * 45, at.y + 4, at.z);
    const shoulder = limb([[-15, 13, 13, BRONZE[1]], [-9, 17, 17, GOLD], [-7, 16, 16, BRONZE[0]], [5, 14, 14, BRONZE[2]], [13, 7, 7, GOLD], [15, 2, 2, GOLD]], 10);
    const upper = limb([[-72, 8.6, 8.6, VERDIGRIS[1]], [-50, 11, 11, VERDIGRIS[0]], [-12, 10.4, 10.4, VERDIGRIS[2]]], 9);
    const elbow = limb([[-84, 8, 8, BRONZE[1]], [-76, 11, 11, GOLD], [-68, 8, 8, BRONZE[1]]], 8);
    const fore = limb([[-58, 11, 11, GOLD], [-52, 9.4, 9.4, BRONZE[0]], [-10, 11.4, 11.4, BRONZE[1]], [0, 8, 8, VERDIGRIS[1]]], 9);
    const fist = limb([[-16, 7, 8, BRONZE[2]], [-10, 11, 12, BRONZE[0]], [0, 9, 10, VERDIGRIS[1]]], 7);
    fist.translate(0, -56, 0);
    for (const g of [fore, fist]) g.rotateX(-0.62).translate(0, -76, 0);
    const arm = new THREE.Mesh(merged([shoulder, upper, elbow, fore, fist]), this.plain);
    group.rotation.z = side * 0.2;
    group.add(arm);
    this.root.add(group);
  }

  /** `yaw` turns the head over its shoulder; `anger` runs from calm teal eyes to white-hot. */
  look(yaw: number, pitch: number, anger: number): void {
    this.head.rotation.set(pitch, yaw, 0, 'YXZ');
    this.eyes.color.setRGB(1 + anger * 1.6, 1 + anger * 0.3, 1 - anger * 0.35);
  }
}

/** Open hand with its fingers along +X and its palm toward -Z, plus a forearm that leaves the frame. */
export function buildHand(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, turn = 0, taper = 0.88) => {
    const b = new Facets(false);
    b.block(0, 0, 0, w, h, d, color, taper);
    parts.push(b.geometry().rotateZ(turn).translate(x, y, z));
  };
  box(-0.7, 0, 0.7, 4.4, 5.6, 1.7, BRONZE[0]);
  box(-0.8, 0, 1.55, 3.2, 4.3, 0.6, VERDIGRIS[0]);
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * 1.42;
    const long = 1 - Math.abs(i - 1.6) * 0.1;
    box(2, y, 1, 1.5, 1.3, 1.5, GOLD);
    box(3.3 * long + 0.3, y, 0.95, 1.9 * long, 1.12, 1.2, BRONZE[2]);
    box(4.9 * long + 0.3, y, 0.5, 1.7 * long, 0.98, 1.05, VERDIGRIS[1]);
  }
  box(-0.1, 3.5, 0.6, 3, 1.35, 1.35, BRONZE[1], 0.75);
  box(1.4, 4.9, 0.4, 2, 1.15, 1.1, VERDIGRIS[1], 0.5);
  const cuffs = limb([[0, 2.5, 2, GOLD], [1.6, 3, 2.5, BRONZE[1]], [3, 2.6, 2.2, VERDIGRIS[0]], [24, 4.8, 4.8, BRONZE[0]], [26, 5.6, 5.6, GOLD], [28, 5.2, 5.2, VERDIGRIS[1]], [60, 6.2, 6.2, BRONZE[1]]], 8);
  // The wrist bends so the forearm lifts away from the body
  cuffs.rotateZ(Math.PI / 2).rotateY(0.42).translate(-2.7, 0, 0.9);
  parts.push(cuffs);
  const mesh = new THREE.Mesh(merged(parts), lit({ vertexColors: true, roughness: 0.55, metalness: 0.1, emissive: 0x2a1a08, emissiveIntensity: 0.5 }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Small parts, all drawn as instances
// ---------------------------------------------------------------------------

export const parts = {
  rung: () => { const b = new Facets(false); b.block(0, 0, 0.12, 1.3, 0.16, 0.24, 0xffffff); return b.geometry(); },
  barnacle: () => outward(limb([[0, 0.5, 0.5, 0x8d9c90], [0.42, 0.26, 0.26, 0xd9dcc6], [0.44, 0.17, 0.17, 0x26383a]], 6)),
  ledge: () => {
    const b = new Facets(false);
    b.block(0, -0.28, 0.72, 4.4, 0.42, 1.5, 0x9fb1a8);
    b.block(0, -0.62, 0.5, 3.4, 0.4, 0.9, 0x5a7370);
    b.block(-2, 0.9, 0.5, 0.14, 2.3, 0.14, 0x6c4227);
    b.triangle([-1.94, 2, 0.5], [-1.94, 1, 0.5], [-0.7, 1.5, 0.7], 0x2f8cff, 1, true);
    b.block(0, -0.04, 1.42, 4.3, 0.12, 0.12, 0x76dcff);
    return b.geometry();
  },
  /** Unit pit and lid, stretched to each plate's size. */
  pit: () => {
    const b = new Facets(false);
    b.block(0, 0, 0.02, 1, 1, 0.1, 0x120a08);
    for (let i = 0; i < 5; i++) b.block(0, -0.38 + i * 0.19, 0.1, 0.84, 0.075, 0.06, i % 2 ? 0xff8a2c : 0xffc45a);
    for (const s of [-1, 1]) {
      b.block(s * 0.49, 0, 0.14, 0.05, 1.04, 0.3, 0xffb14d);
      b.block(0, s * 0.49, 0.14, 1.02, 0.045, 0.3, 0xffb14d);
    }
    return b.geometry();
  },
  /** Hinged along its top edge, which is the origin. */
  lid: () => {
    const b = new Facets(false);
    b.block(0, -0.5, 0.16, 0.95, 0.96, 0.28, BRONZE[0], 0.97);
    b.block(0, -0.5, 0.34, 0.6, 0.62, 0.12, BRONZE[1], 0.94);
    b.block(0, -0.93, 0.36, 0.8, 0.05, 0.14, 0xffb14d);
    for (const x of [-0.4, 0.4]) for (const y of [-0.1, -0.9]) b.gem(x, y, 0.36, 0.04, 0.1, 0xffe2a0);
    return b.geometry();
  },
  link: () => new THREE.TorusGeometry(0.4, 0.13, 5, 8).scale(1, 1.42, 1),
  rock: () => {
    const g = new THREE.IcosahedronGeometry(1.25, 0);
    const p = g.attributes.position;
    const color = new Float32Array(p.count * 3);
    const random = noise(12);
    for (let i = 0; i < p.count; i += 3) {
      ink.setHex(random() < 0.6 ? pick(STONE, random()) : 0x93a398);
      for (let v = 0; v < 3; v++) color.set([ink.r, ink.g, ink.b], (i + v) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.deleteAttribute('uv');
    return g;
  },
  /** A carved seal: a toothed ring round an arrowhead that points to the crown. */
  rune: () => {
    const b = new Facets(false);
    const flat = (r0: number, r1: number, n: number, z: number, color: number, gap = 0) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, c = (i + 1 - gap) / n * Math.PI * 2;
        const p = (r: number, t: number): [number, number, number] => [Math.cos(t) * r, Math.sin(t) * r, z];
        b.triangle(p(r0, a), p(r1, a), p(r1, c), color);
        b.triangle(p(r0, a), p(r1, c), p(r0, c), color);
      }
    };
    flat(0, 1.7, 16, 0.1, 0x1c3a40);
    flat(1.36, 1.62, 16, 0.16, 0xffffff);
    flat(1.7, 1.95, 12, 0.13, 0xffffff, 0.5);
    for (const s of [-1, 1]) {
      b.triangle([0, 1.1, 0.2], [s * 0.85, -0.1, 0.2], [s * 0.3, -0.05, 0.2], 0xffffff);
      b.triangle([0, 1.1, 0.2], [0, 0.45, 0.2], [s * 0.3, -0.05, 0.2], 0xffffff);
      b.triangle([s * 0.55, -0.45, 0.2], [0, -0.1, 0.2], [0, -0.95, 0.2], 0xffffff);
    }
    return b.geometry();
  },
  /** Arm reaching up from the shoulder, with a glove at the end. */
  arm: () => {
    const b = new Facets(false);
    b.block(0, 0.16, 0, 0.12, 0.34, 0.13, 0x3a6bb5);
    b.block(0, 0.38, -0.02, 0.14, 0.13, 0.15, 0xf2c39b);
    return b.geometry();
  },
  chute: () => {
    const b = new Facets(false);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, c = (i + 1) / 8 * Math.PI * 2;
      const p = (r: number, t: number, y: number): [number, number, number] => [Math.cos(t) * r, y, Math.sin(t) * r];
      const color = i % 2 ? 0xffffff : 0xff6b4a;
      b.triangle(p(1.15, a, 2.1), p(0.7, a, 2.65), p(1.15, c, 2.1), color, 1, true);
      b.triangle(p(1.15, c, 2.1), p(0.7, a, 2.65), p(0.7, c, 2.65), color, 1, true);
      b.triangle(p(0.7, a, 2.65), [0, 2.85, 0], p(0.7, c, 2.65), color, 1, true);
      if (i % 2) b.triangle(p(1.15, a, 2.1), [0, 0.8, 0], p(1.1, a + 0.05, 2.1), 0xe8f3f5, 1, true);
    }
    return b.geometry();
  },
  /** One gout of the final splash, pointing up: a stalk with a rolling head, so a row of them makes foam. */
  spray: () => limb([[0, 0.42, 0.42, 0x9fd8d0], [0.4, 0.3, 0.3, 0xc4ebe4], [0.62, 0.5, 0.5, 0xdcf7f1], [0.84, 0.42, 0.42, 0xf2fffc], [0.97, 0.18, 0.18, 0xffffff], [1, 0, 0, 0xffffff]], 7),
};

export const textures = { hand: handShadow, column: columnTexture, lift: liftTexture };

// ---------------------------------------------------------------------------
// Storm
// ---------------------------------------------------------------------------

const HAZE = new THREE.Color(0x5b9796);
const seaFog = `
  float seaHaze(float d) { return 1.0 - exp(-d * d * density * density); }`;

export class Storm {
  readonly root = new THREE.Group();
  private sea: THREE.ShaderMaterial;
  private sky: THREE.MeshBasicMaterial;
  private clouds: THREE.InstancedMesh;
  private rain: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private fork: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private cloudAt: Array<{ x: number; y: number; z: number; s: number; v: number }> = [];
  private place = new THREE.Matrix4();
  /** 0..1 brightness of the current strike. */
  flash = 0;

  constructor() {
    this.sky = new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false, dithering: true });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), this.sky);
    dome.renderOrder = -10;
    dome.frustumCulled = false;

    // Rings of vertices that widen with distance: close swells are smooth, the horizon costs little
    const rings = 46, spokes = 72;
    const at: number[] = [], index: number[] = [];
    for (let r = 0; r <= rings; r++) {
      const radius = 1180 * Math.pow(r / rings, 2.3);
      for (let s = 0; s < spokes; s++) {
        const a = (s + (r % 2) * 0.5) / spokes * Math.PI * 2;
        at.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        if (r === rings) continue;
        const n = (s + 1) % spokes, i = r * spokes;
        index.push(i + s, i + n, i + spokes + s, i + n, i + spokes + n, i + spokes + s);
      }
    }
    const water = new THREE.BufferGeometry();
    water.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    water.setIndex(index);
    this.sea = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        time: { value: 0 }, flash: { value: 0 }, density: { value: 0.002 }, haze: { value: HAZE.clone() },
        legs: { value: new THREE.Vector4(core(0).x, core(0).z, core(0).x - LEG_GAP, core(0).z) },
        ring: { value: new THREE.Vector4(0, 0, 0, 0) },
      },
      vertexShader: `
        uniform float time; uniform vec4 ring;
        varying vec3 at; varying float crest; varying float away;
        void main() {
          vec3 p = position;
          float near = 1.0 - smoothstep(300.0, 1100.0, length(p.xz));
          float a = sin(p.x * 0.052 + p.z * 0.031 + time * 0.9);
          float b = sin(p.z * 0.083 - p.x * 0.027 + time * 1.25 + a);
          float c = sin((p.x + p.z) * 0.17 + time * 1.9);
          float gap = length(p.xz - ring.xy) - ring.z;
          float swell = ring.w * exp(-gap * gap * 0.004);
          p.y += (a * 1.5 + b * 1.4 + c * 0.45) * (0.35 + near) + swell * 14.0;
          crest = (a + b) * 0.36 + c * 0.2 + swell * 2.0;
          at = p;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          away = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        uniform float time, flash, density; uniform vec3 haze; uniform vec4 legs;
        varying vec3 at; varying float crest; varying float away;
        ${seaFog}
        void main() {
          float ripple = sin(at.x * 0.9 + sin(at.z * 0.7 + time) * 1.6) * sin(at.z * 1.1 - time * 1.4 + sin(at.x * 0.5));
          float streak = sin(at.x * 0.21 + at.z * 0.06 + sin(at.z * 0.13) * 2.0);
          vec3 color = mix(vec3(0.012, 0.09, 0.11), vec3(0.05, 0.27, 0.28), smoothstep(-0.7, 0.8, crest));
          color += vec3(0.05, 0.12, 0.11) * smoothstep(0.35, 0.9, ripple) * (1.0 - smoothstep(60.0, 260.0, away));
          float foam = smoothstep(0.52, 0.86, crest + ripple * 0.16 + streak * 0.13);
          float leg = min(length(at.xz - legs.xy), length(at.xz - legs.zw));
          foam = max(foam, 1.0 - smoothstep(8.0, 15.0 + 2.5 * sin(time * 2.0 + at.x) + ripple * 2.5, leg));
          color = mix(color, vec3(0.62, 0.83, 0.79), foam * 0.8);
          color = mix(color, haze, seaHaze(away));
          gl_FragColor = vec4(color * (1.0 + flash * 0.7), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sea = new THREE.Mesh(water, this.sea);
    sea.frustumCulled = false;

    const random = noise(208);
    const count = QUALITY.mobile ? 16 : 24;
    this.clouds = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({
      map: puffTexture(), color: 0x9cc9c4, transparent: true, opacity: 0.62, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }), count);
    this.clouds.frustumCulled = false;
    this.clouds.renderOrder = 4;
    for (let i = 0; i < count; i++) {
      // Kept beside and behind the climb, never between it and the camera
      this.cloudAt.push({ x: random() * 360 - 180, y: 40 + (i + random()) / count * 380, z: -70 - random() * 170, s: 26 + random() * 42, v: 3 + random() * 5 });
    }

    const drops = QUALITY.mobile ? 150 : 260;
    const streaks: number[] = [], tails: number[] = [];
    for (let i = 0; i < drops; i++) {
      const x = random() * 44 - 22, y = random() * 50, z = random() * 34 - 38;
      streaks.push(x, y, z, x, y, z);
      tails.push(0, 1);
    }
    const rain = new THREE.BufferGeometry();
    rain.setAttribute('position', new THREE.Float32BufferAttribute(streaks, 3));
    rain.setAttribute('tail', new THREE.Float32BufferAttribute(tails, 1));
    this.rain = new THREE.LineSegments(rain, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
      vertexShader: `
        uniform float time; attribute float tail; varying float ink;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - time * 46.0, 50.0) - 25.0;
          p.x += p.y * -0.16;
          ink = tail;
          p += vec3(-0.22, 1.4, 0.0) * tail;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float ink; void main() { gl_FragColor = vec4(0.72, 0.9, 0.9, 0.05 + 0.3 * (1.0 - ink)); }',
    }));
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 7;

    const b = new Facets(false);
    const path = [[0, 0], [-14, -34], [6, -48], [-10, -96], [14, -112], [2, -170], [16, -190], [6, -240]];
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1], [u, v] = path[i];
      const wide = 2.4 - i * 0.24;
      b.triangle([x - wide, y, 0], [x + wide, y, 0], [u + wide, v, 0], 0xeafffb, 1, true);
      b.triangle([x - wide, y, 0], [u + wide, v, 0], [u - wide, v, 0], 0xeafffb, 1, true);
    }
    this.fork = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false, transparent: true, depthWrite: false }));
    this.fork.renderOrder = -5;
    this.fork.visible = false;

    this.root.add(dome, sea, brokenBridge(), this.clouds, this.fork, this.rain);
  }

  /** `strike` is seconds since the last lightning, `density` matches the scene's fog. */
  update(time: number, strike: number, density: number, camera: THREE.Vector3, calm: boolean): void {
    this.flash = calm ? 0 : Math.max(0, 1 - strike * 3.2) * (strike > 0.09 && strike < 0.15 ? 0.25 : 1);
    this.sea.uniforms.time.value = time;
    this.sea.uniforms.flash.value = this.flash;
    this.sea.uniforms.density.value = density;
    this.sky.color.setScalar(1 + this.flash * 0.8);
    this.fork.visible = this.flash > 0.02;
    const side = Math.floor(time / 9) % 2 ? 1 : -1;
    this.fork.position.set(camera.x + side * 190, camera.y + 170, -560);
    this.fork.material.opacity = Math.min(1, this.flash * 1.4);
    this.rain.material.uniforms.time.value = time % 1000;
    this.rain.position.copy(camera);
    for (let i = 0; i < this.cloudAt.length; i++) {
      const c = this.cloudAt[i];
      const x = (c.x + time * c.v + 200) % 400 - 200;
      const fade = Math.min(1, (200 - Math.abs(x)) / 60);
      this.place.makeScale(c.s * (0.6 + fade * 0.4), c.s * (0.6 + fade * 0.4), 1).setPosition(x, c.y, c.z);
      this.clouds.setMatrixAt(i, this.place);
    }
    this.clouds.instanceMatrix.needsUpdate = true;
  }

  /** The wave thrown up when the giant falls: centre, radius and strength. */
  wave(x: number, z: number, radius: number, power: number): void {
    (this.sea.uniforms.ring.value as THREE.Vector4).set(x, z, radius, power);
  }
}

/** The causeway of Titan's Reach, for scale: its towers do not reach the giant's knee. */
function brokenBridge(): THREE.Mesh {
  const b = new Facets();
  const stone = 0x4b6a6c, pale = 0x6d8f8b;
  for (let i = -9; i <= 9; i++) {
    const x = i * 34 + 6, z = -128 - Math.abs(i) * 2;
    b.loft(x, z, 6, [[-8, 5, 6, stone], [14, 3.6, 4.6, stone], [16, 5.4, 6, pale], [19, 5.4, 6, pale]]);
    if (i % 3 === 0) b.loft(x, z, 6, [[19, 3.6, 3.6, stone], [38, 3, 3, pale], [40, 4, 4, stone], [50, 0, 0, 0x2d4a50]]);
    // The spans the giant has already walked through
    if (Math.abs(i) < 2) continue;
    b.block(x + 17, 17.6, z, 30, 2.6, 8, pale);
    b.block(x + 17, 19.6, z + 3.6, 30, 1.4, 0.8, stone);
  }
  const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  mesh.frustumCulled = false;
  return mesh;
}
