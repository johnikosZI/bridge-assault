import * as THREE from 'three';
import { Facets, noise, painted } from './facets';

// World 6, The Hollow March. Everything here is a moonlit silhouette with one green-white
// lamp in it, so red armour and the blue squad stay the only saturated things on screen.

/** Shadow, middle, light, metal, lamp, fabric (same order as the span palettes). */
export const HOLLOW_COLORS = [0x1c1b40, 0x41467f, 0x8389c4, 0xa9aed8, 0xc8ffe4, 0x5a3f9e];
/** The Hollow King marches under the red army's colours, bleached bone and grave light. */
export const HOLLOW_KING = [0x24123a, 0x84172f, 0xc8283f, 0xe2e2f4, 0xb6ffdc, 0xd92a45];

/** Cold turf on the cliff tops, dark enough for the pale stones to stand out on it. */
export const TURF = 0x4a5f96;

const IRON = 0x1d1c3a, BARK = 0x2a2550, BONE = 0xe2e2f4, MOSS = 0x4f8a86;

type V3 = [number, number, number];

/** A tapered four-sided limb between two points, for everything that is not upright. */
function limb(b: Facets, from: V3, to: V3, r0: number, r1: number, color: number) {
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(d.x) > 0.9) u.set(0, -Math.sign(d.x), 0);
  u.addScaledVector(d, -u.dot(d)).normalize();
  const w = u.clone().cross(d);
  const ring = (p: V3, r: number, k: number): V3 => {
    const a = (k * Math.PI) / 2, s = Math.sin(a) * r, c = Math.cos(a) * r;
    return [p[0] + u.x * s + w.x * c, p[1] + u.y * s + w.y * c, p[2] + u.z * s + w.z * c];
  };
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
    const light = 0.5 + 0.55 * Math.max(0, -0.77 * (u.x * s + w.x * c) + 0.64 * (u.z * s + w.z * c));
    b.triangle(ring(from, r0, k), ring(from, r0, k + 1), ring(to, r1, k), color, light);
    if (r1) b.triangle(ring(to, r1, k), ring(from, r0, k + 1), ring(to, r1, k + 1), color, light);
  }
}

/** A round-shouldered headstone. `y` is the ground it leans out of. */
function headstone(b: Facets, x: number, y: number, z: number, w: number, h: number, lean: number, stone: number, rune: number | null) {
  const u = w * Math.SQRT1_2, v = w * 0.24;
  b.loft(x, z, 4, [
    [y - 0.6, u * 1.1, v * 1.2, stone],
    [y + h * 0.7, u, v, stone, lean],
    [y + h * 0.9, u * 0.8, v, stone, lean * 1.25],
    [y + h, u * 0.42, v, stone, lean * 1.4],
  ]);
  if (rune === null) return;
  b.block(x + lean * 0.8, y + h * 0.6, z + v * 0.9, w * 0.5, h * 0.08, 0.1, rune);
  b.block(x + lean * 0.62, y + h * 0.42, z + v * 0.95, w * 0.34, h * 0.07, 0.1, rune);
}

/** Bent post, hook and caged ghost light. The hook always swings away from the road. */
function lantern(b: Facets, x: number, y: number, z: number, s: number, tall: number) {
  const [, , , trim, fire] = HOLLOW_COLORS;
  const bend: V3[] = [[x, y, z], [x + s * 0.16, y + tall * 0.55, z], [x + s * 0.02, y + tall * 0.9, z], [x + s * 0.42, y + tall * 1.06, z], [x + s * 0.86, y + tall * 0.98, z]];
  for (let i = 1; i < bend.length; i++) limb(b, bend[i - 1], bend[i], 0.12 - i * 0.012, 0.11 - i * 0.012, i > 2 ? trim : IRON);
  const cx = x + s * 0.86, cy = y + tall * 0.98 - 0.62;
  b.loft(cx, z, 5, [[cy + 0.28, 0.33, 0.33, IRON], [cy + 0.62, 0, 0, IRON]]);
  b.loft(cx, z, 5, [[cy - 0.42, 0.17, 0.17, fire], [cy + 0.02, 0.25, 0.25, fire], [cy + 0.28, 0.2, 0.2, fire]]);
  // The pane that faces the squad burns brighter than any lit stone
  b.triangle([cx - 0.17, cy - 0.4, z + 0.27], [cx + 0.17, cy - 0.4, z + 0.27], [cx + 0.24, cy + 0.24, z + 0.27], 0xf4fff9, 1.15);
  b.triangle([cx - 0.17, cy - 0.4, z + 0.27], [cx + 0.24, cy + 0.24, z + 0.27], [cx - 0.24, cy + 0.24, z + 0.27], fire, 1.15);
  b.block(cx, cy - 0.47, z, 0.42, 0.1, 0.42, IRON);
  for (const k of [-1, 1]) b.block(cx + k * 0.22, cy - 0.07, z + 0.2, 0.05, 0.72, 0.05, IRON);
}

/** A bare, wind-bent tree. Limbs fork once and end in points. */
function deadTree(b: Facets, x: number, y: number, z: number, s: number, h: number, color = BARK) {
  const knee: V3 = [x + s * h * 0.07, y + h * 0.36, z];
  const crook: V3 = [x - s * h * 0.03, y + h * 0.62, z + h * 0.03];
  limb(b, [x, y - 3, z], knee, h * 0.085, h * 0.055, color);
  limb(b, knee, crook, h * 0.055, h * 0.04, color);
  const boughs: [V3, number, number, number][] = [
    [knee, -0.24, 0.3, 0.1], [knee, 0.34, 0.2, -0.05], [crook, 0.3, 0.3, 0.08], [crook, -0.2, 0.36, -0.08], [crook, 0.08, 0.42, 0],
  ];
  for (const [root, dx, dy, dz] of boughs) {
    const mid: V3 = [root[0] + s * dx * h * 0.6, root[1] + dy * h * 0.42, root[2] + dz * h];
    const tip: V3 = [root[0] + s * dx * h, root[1] + dy * h, root[2] + dz * h * 1.6];
    limb(b, root, mid, h * 0.034, h * 0.022, color);
    limb(b, mid, tip, h * 0.022, 0, color);
    limb(b, mid, [mid[0] + s * dx * h * 0.44, mid[1] + h * 0.05, mid[2]], h * 0.016, 0, color);
  }
}

/** Family crypt: stepped plinth, four posts, steep gable and a door somebody left a light on behind. */
function crypt(b: Facets, x: number, z: number) {
  const [dark, stone, light, trim, fire] = HOLLOW_COLORS;
  b.block(x, -8.2, z, 3.9, 14.4, 3.9, dark, 0.86);
  b.block(x, -0.82, z, 3.7, 0.4, 3.8, light);
  b.block(x, -0.44, z, 3.25, 0.4, 3.35, stone);
  b.block(x, 1.05, z, 2.5, 2.7, 2.5, stone, 0.97);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.block(x + sx * 1.2, 1.0, z + sz * 1.24, 0.34, 2.6, 0.34, light, 0.86);
    b.block(x + sx * 1.2, 2.34, z + sz * 1.24, 0.48, 0.2, 0.48, trim);
  }
  b.block(x, 2.58, z, 3.1, 0.32, 3.2, light);
  // Gable: two slopes and the pediment that faces the squad.
  const r = 1.72, top = 4.35, f = z + 1.72, n = z - 1.72;
  for (const k of [-1, 1]) {
    const lit = k < 0 ? 0.92 : 0.56;
    b.triangle([x + k * r, 2.72, f], [x + k * r, 2.72, n], [x, top, n], dark, lit * 1.5, true);
    b.triangle([x + k * r, 2.72, f], [x, top, n], [x, top, f], dark, lit * 1.5, true);
  }
  b.triangle([x - r, 2.72, f], [x + r, 2.72, f], [x, top, f], stone, 0.9);
  b.gem(x, 3.24, f + 0.02, 0.3, 0.74, fire);
  b.gem(x, top + 0.42, z + 1.5, 0.2, 1.0, trim);
  b.block(x, 0.72, z + 1.26, 1.14, 2.0, 0.16, IRON);
  b.block(x, 0.68, z + 1.34, 0.84, 1.74, 0.14, fire, 0.9);
  for (const k of [-0.2, 0.2]) b.block(x + k, 0.7, z + 1.44, 0.07, 1.74, 0.06, IRON);
}

/** What rises in the King's red rings. Its foot is the origin. */
export function tombGeometry() {
  const b = new Facets();
  headstone(b, 0, 0, 0, 1.7, 2.3, 0, 0xb9bee6, 0xff3b45);
  return b.geometry();
}

/** The two roadside set pieces. `variant` is the one that topples as the squad arrives. */
export function hollowLandmark(b: Facets, x: number, z: number, s: number, variant: number) {
  const [dark, stone, light, , fire] = HOLLOW_COLORS;
  if (variant) return crypt(b, x, z);
  b.loft(x + s * 0.4, z, 7, [
    [-18, 2.6, 3.2, dark], [-2.4, 2.4, 3, stone], [-1.3, 2.2, 2.8, MOSS], [-0.7, 1.4, 1.9, MOSS],
  ]);
  deadTree(b, x + s * 0.8, -0.8, z - 1, s, 7.2);
  headstone(b, x - s * 1.1, -1.2, z + 1.5, 1.05, 1.8, -s * 0.24, light, fire);
  headstone(b, x + s * 0.5, -0.9, z + 1.9, 0.86, 1.25, s * 0.2, stone, null);
  headstone(b, x - s * 0.2, -0.8, z + 0.2, 0.8, 1.5, s * 0.1, light, null);
}

/** One tall shape per side of a span: a cracked bell tower, or a hill with a great bare tree. */
export function hollowSkyline(b: Facets, x: number, z: number, s: number, h: number) {
  const [dark, stone, light, trim, fire] = HOLLOW_COLORS;
  if (h < 14) {
    b.loft(x, z, 8, [[-19, 8.5, 7.5, dark], [h * 0.1, 6, 5, stone], [h * 0.3, 3.4, 3, MOSS], [h * 0.38, 1.8, 1.6, MOSS]], h);
    deadTree(b, x, h * 0.34, z, s, h * 1.15);
    for (const k of [-1, 1]) headstone(b, x + k * 2.9, h * 0.24, z + 2.6, 1.7, 2.6, k * 0.3, light, k === s ? fire : null);
    return;
  }
  const lean = -s * h * 0.045;
  b.loft(x, z, 4, [
    [-19, 3.6, 3.6, dark], [h * 0.52, 2.7, 2.7, stone], [h * 0.55, 3.1, 3.1, light], [h * 0.58, 2.9, 2.9, stone],
    [h * 0.6, 0.7, 0.7, dark], [h * 0.8, 0.7, 0.7, dark],
  ]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.block(x + i * 1.65, h * 0.69, z + j * 1.65, 0.7, h * 0.22, 0.7, stone);
  // The bell hangs in the open belfry and is the only lamp up there.
  b.loft(x, z + 1.2, 7, [[h * 0.62, 1.05, 0.9, fire], [h * 0.7, 0.62, 0.55, fire], [h * 0.75, 0, 0, trim]]);
  b.loft(x, z, 4, [
    [h * 0.8, 3.1, 3.1, light], [h * 0.83, 2.9, 2.9, dark], [h * 1.12, 1.1, 1.1, dark, lean], [h * 1.4, 0, 0, trim, lean * 3],
  ]);
  b.block(x - s * 0.2, h * 0.3, z + 1.96, 0.9, 2.6, 0.5, fire, 0.7);
}

/** Leaning stones and stumps scattered over the cliff tops. */
export function hollowCliffTop(b: Facets, x: number, h: number, z: number, i: number, rand: () => number) {
  const [, stone, light, , fire] = HOLLOW_COLORS;
  if (i % 4 === 3) deadTree(b, x, h, z, rand() > 0.5 ? 1 : -1, 3.6 + rand() * 2.4);
  else headstone(b, x, h, z, 0.9 + rand() * 0.6, 1.3 + rand() * 1.5, (rand() - 0.5) * 0.7, i % 2 ? stone : light, i % 3 ? null : fire);
}

/** Replaces the gem on every main parapet post. */
export function hollowPost(b: Facets, x: number, z: number, s: number) {
  lantern(b, x, 1, z, s, 2.5);
}

/** Lane blocker: iron railings and a row of old headstones on one kerb. */
export function graveWall(width: number) {
  const b = new Facets();
  const [dark, stone, light, trim, fire] = HOLLOW_COLORS;
  b.block(0, 0.2, 0, width, 0.4, 1.7, dark, 0.94);
  b.block(0, 0.44, 0, width * 0.95, 0.12, 1.6, light);
  const rows = Math.max(3, Math.round(width / 1.15));
  for (let i = 0; i < rows; i++) {
    const x = ((i + 0.5) / rows - 0.5) * width * 0.94, tall = i % 2 ? 1.75 : 2.35;
    headstone(b, x, 0.5, 0.1, (width / rows) * 0.86, tall, (i % 2 ? 0.14 : -0.1), i % 2 ? light : 0xb9bee6, fire);
  }
  const bars = Math.round(width / 0.42);
  for (let i = 0; i <= bars; i++) {
    const x = (i / bars - 0.5) * width * 0.96;
    b.block(x, 1.35, -0.55, 0.09, 1.9, 0.09, IRON);
    b.gem(x, 2.42, -0.55, 0.11, 0.5, trim);
  }
  for (const y of [0.9, 1.95]) b.block(0, y, -0.55, width * 0.97, 0.1, 0.12, stone);
  return painted(b);
}

// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------

/** Where the moon stands on the painted backdrop, in metres. Phones only see the sky
 * between the ridge and the status bar, so it rises right on the horizon. */
export const MOON = { x: 27, y: 9, r: 12.5 };

/** A huge pale moon, low enough to clear the HUD, with soft seas and bars of cloud across it. */
export function paintMoon(ctx: CanvasRenderingContext2D, color: string, { x, y, r }: { x: number; y: number; r: number } = MOON) {
  const disc = (px: number, py: number, pr: number) => {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, 2 * Math.PI);
    ctx.fill();
  };
  ctx.save();
  ctx.fillStyle = color;
  disc(x, y, r);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.clip();
  const body = ctx.createRadialGradient(x - r * 0.3, y + r * 0.3, r * 0.2, x, y, r * 1.05);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.65, color);
  body.addColorStop(1, '#a9b4ec');
  ctx.fillStyle = body;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(126, 138, 206, 0.34)';
  for (const [dx, dy, k] of [[-0.42, 0.18, 0.27], [-0.12, 0.42, 0.17], [0.3, 0.1, 0.21], [0.05, -0.32, 0.3], [-0.5, -0.4, 0.15], [0.52, -0.34, 0.14], [0.44, 0.5, 0.11]]) {
    disc(x + dx * r, y + dy * r, k * r);
  }
  ctx.fillStyle = 'rgba(96, 102, 178, 0.42)';
  for (const [dy, h, dx] of [[-0.3, 0.05, -0.6], [0.34, 0.09, 0.5]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * r, y + dy * r, r * 1.1, h * r, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

/** Bare trees and leaning stones along the painted ridge, in front of the moon. */
export function paintGraveRidge(ctx: CanvasRenderingContext2D, color: string) {
  const rand = noise(611);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineCap = 'round';
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const u = x + Math.cos(a) * len, v = y + Math.sin(a) * len;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
    if (!depth) return;
    for (const k of [-1, 1]) branch(u, v, a + k * (0.35 + rand() * 0.4), len * (0.58 + rand() * 0.16), w * 0.62, depth - 1);
  };
  for (const [x, len] of [[31, 7], [-34, 8], [47, 9], [-52, 7], [66, 10], [-74, 11], [96, 10]]) branch(x, 1, Math.PI / 2 + (rand() - 0.5) * 0.5, len, 1.1, 4);
  for (let i = 0; i < 26; i++) {
    const x = (i % 2 ? 1 : -1) * (14 + rand() * 84), h = 5 + rand() * 4.5, w = 0.9 + rand() * 0.7;
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate((rand() - 0.5) * 0.3);
    ctx.fillRect(-w, -3, w * 2, h + 3);
    ctx.beginPath();
    ctx.arc(0, h, w, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Deck, low fog and the drifting dead
// ---------------------------------------------------------------------------

/** Moon-worn flagstones: mottled slabs, moss in the joints, a drift of fallen leaves. */
export function paintGraveDeck(ctx: CanvasRenderingContext2D, S: number) {
  for (let y = 0; y < S; y += 64) {
    for (let x = y % 128 ? -64 : 0; x < S; x += 128) {
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(214, 220, 255, ${0.02 + Math.random() * 0.07})` : `rgba(16, 14, 48, ${0.04 + Math.random() * 0.1})`;
      ctx.fillRect(x, y, 128, 64);
    }
  }
  for (let i = 0; i < 44; i++) {
    const x = Math.random() * S, y = Math.round(Math.random() * 8) * 64, r = 7 + Math.random() * 17;
    const moss = ctx.createRadialGradient(x, y, 1, x, y, r);
    moss.addColorStop(0, 'rgba(92, 158, 146, 0.4)');
    moss.addColorStop(1, 'rgba(92, 158, 146, 0)');
    ctx.fillStyle = moss;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 46; i++) {
    ctx.save();
    ctx.translate(Math.random() * S, Math.random() * S);
    ctx.rotate(Math.random() * 6.3);
    ctx.fillStyle = i % 3 ? 'rgba(30, 24, 66, 0.55)' : 'rgba(150, 142, 206, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.6, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Tileable banks of ground fog. White, so the haze material supplies the colour. */
export function createGroundFog(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const rand = noise(97);
  for (let i = 0; i < 30; i++) {
    const x = rand() * S, y = rand() * S, r = 26 + rand() * 46;
    // Draw across every border so the sheet repeats without a seam
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const puff = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      puff.addColorStop(0, 'rgba(255,255,255,0.42)');
      puff.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = puff;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Turn the abyss haze into a bank of ground fog lapping just under the parapet. It keeps
 * pace with the tombs standing in it, and drifts on the atmosphere's clock. */
export function layGroundFog(haze: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>, chasm: THREE.Texture, elapsed: THREE.IUniform<number>, length: number) {
  const TILE = 44;
  const map = createGroundFog();
  const tiles = length / TILE;
  map.repeat.set(haze.geometry.parameters.width / TILE, tiles);
  haze.material.map = map;
  haze.position.y = -1.6;
  haze.onBeforeRender = () => {
    // The abyss is painted at 0.55 of the road's pace. The fog stands with the scenery.
    map.offset.set(elapsed.value * 0.006, ((chasm.offset.y / chasm.repeat.y) * tiles) / 0.55);
  };
}

/** Bedsheet ghost: domed head, wavy hem, two round eyes. About 2 m tall, facing +z. */
function sheet() {
  const positions: number[] = [], ink: number[] = [];
  const sides = 8;
  const rows: [number, number][] = [[0, 0.62], [0.5, 0.5], [1.15, 0.44], [1.62, 0.34], [1.86, 0.17]];
  const at = (i: number, j: number): V3 => {
    const a = (i / sides) * Math.PI * 2, [y, r] = rows[j];
    const hem = j ? 0 : i % 2 ? -0.24 : 0.12;
    return [Math.sin(a) * r, y + hem, Math.cos(a) * r * 0.8];
  };
  const push = (p: V3, dark: number) => { positions.push(...p); ink.push(dark); };
  for (let i = 0; i < sides; i++) {
    for (let j = 1; j < rows.length; j++) {
      const a = at(i, j - 1), b = at(i + 1, j - 1), c = at(i, j), d = at(i + 1, j);
      for (const p of [a, b, c, c, b, d]) push(p, 0);
    }
    for (const p of [at(i, 4), at(i + 1, 4), [0, 1.95, 0] as V3]) push(p, 0);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const eye = (k: number): V3 => [s * 0.15 + Math.sin(k * Math.PI / 3) * 0.075, 1.38 + Math.cos(k * Math.PI / 3) * 0.12, 0.41];
    for (const p of [[s * 0.15, 1.38, 0.41] as V3, eye(i + 1), eye(i)]) push(p, 1);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('ink', new THREE.Float32BufferAttribute(ink, 1));
  return geometry;
}

/** Shy ghosts drifting between the tombs, never over the road. One draw, no CPU work:
 * they share the clock, travel and fade uniforms of the atmosphere they hang from. */
export function haunt(edge: number, clock: Record<string, THREE.IUniform>, count: number) {
  const geometry = sheet();
  const rand = noise(1306);
  const seats: number[] = [];
  for (let i = 0; i < count; i++) {
    seats.push((i % 2 ? 1 : -1) * (edge + 2.4 + rand() * 5.5), -0.4 + rand() * 2.6, ((i + rand() * 0.6) / count) * 72, rand() * 6.28);
  }
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(seats), 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { elapsed: clock.elapsed, travel: clock.travel, strength: clock.strength },
    vertexShader: `
      uniform float elapsed, travel, strength;
      attribute vec4 seat;
      attribute float ink;
      varying vec4 tone;
      void main() {
        float t = elapsed + seat.w * 3.;
        float depth = mod(seat.z + travel, 72.) - 62.;
        vec3 p = position;
        // The hem trails behind the sway of the head
        float tail = 1.95 - p.y;
        p.x += 0.16 * tail * sin(t * 1.7 - tail * 1.4);
        float turn = 0.5 * sin(t * 0.43) - 0.35 * sign(seat.x);
        p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
        p *= 1.05 + 0.25 * sin(seat.w * 5.);
        p += vec3(seat.x + 0.9 * sin(t * 0.31), seat.y + 0.4 * sin(t * 0.9), depth);
        float fade = smoothstep(-62., -40., depth) * (1. - smoothstep(0., 9., depth));
        // Now and then each one thinks better of it and vanishes
        fade *= smoothstep(-0.95, -0.35, sin(t * 0.37));
        float rise = position.y;
        tone = ink > 0.5 ? vec4(0.09, 0.09, 0.27, 0.86)
          : vec4(mix(vec3(0.55, 0.66, 0.98), vec3(0.84, 1., 0.93), smoothstep(0., 1.5, rise)), 0.2 + 0.4 * smoothstep(-0.2, 1.4, rise));
        tone.a *= fade * strength;
        gl_Position = tone.a < 0.004 ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying vec4 tone;
      void main() { gl_FragColor = tone; }`,
  });
  const ghosts = new THREE.Mesh(geometry, material);
  ghosts.frustumCulled = false;
  return ghosts;
}

// ---------------------------------------------------------------------------
// The Hollow King
// ---------------------------------------------------------------------------

/** Instead of wings: a crooked bough over each shoulder, a torn red shroud and a hanging lamp. */
export function kingBough(s: number) {
  const b = new Facets();
  const [dark, stone, light, trim, fire, cloth] = HOLLOW_KING;
  const spine: V3[] = [[0, -0.15, 0], [s * 0.85, 0.75, -0.1], [s * 1.05, 1.75, -0.2], [s * 1.85, 2.35, -0.3], [s * 2.75, 2.2, -0.35]];
  for (let i = 1; i < spine.length; i++) limb(b, spine[i - 1], spine[i], 0.27 - i * 0.045, 0.23 - i * 0.045, i > 2 ? trim : 0x8f8bb8);
  for (const [from, to, r] of [
    [spine[2], [s * 0.55, 3.0, -0.25], 0.12], [spine[2], [s * 0.35, 2.2, -0.1], 0.08], [spine[3], [s * 1.75, 3.45, -0.35], 0.11],
    [spine[3], [s * 2.35, 3.05, -0.3], 0.08], [spine[1], [s * 1.75, 1.2, -0.05], 0.1], [spine[4], [s * 3.2, 2.75, -0.35], 0.08],
  ] as [V3, V3, number][]) limb(b, from, to, r, 0, trim);
  // Four torn strips. Alternate reds keep the folds apart at a distance.
  const hang: [V3, V3, V3][] = [
    [[0, 0.1, -0.35], [s * 0.85, 0.75, -0.3], [s * 0.35, -2.3, -0.7]],
    [[s * 0.55, 0.45, -0.35], [s * 1.02, 1.6, -0.35], [s * 1.0, -1.75, -0.75]],
    [[s * 0.95, 1.2, -0.38], [s * 1.55, 2.1, -0.4], [s * 1.62, -0.95, -0.7]],
    [[s * 1.35, 1.95, -0.42], [s * 2.0, 2.33, -0.42], [s * 2.02, 0.35, -0.6]],
  ];
  for (const [i, [a, c, tip]] of hang.entries()) {
    b.triangle(a, c, tip, i % 2 ? cloth : light, i % 2 ? 0.86 : 1);
    b.triangle(a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, a[2] + 0.05], [tip[0] - s * 0.05, tip[1] + 0.7, tip[2] + 0.05], i % 2 ? stone : dark, 1);
  }
  const x = s * 2.72, y = 1.25;
  limb(b, [x, 2.2, -0.35], [x, y + 0.5, -0.35], 0.035, 0.035, trim);
  b.loft(x, -0.35, 5, [[y + 0.2, 0.4, 0.4, dark], [y + 0.62, 0, 0, dark]]);
  b.loft(x, -0.35, 5, [[y - 0.46, 0.18, 0.18, fire], [y - 0.05, 0.31, 0.31, 0xf2fff8], [y + 0.2, 0.24, 0.24, fire]]);
  b.block(x, y - 0.5, -0.35, 0.5, 0.1, 0.5, dark);
  for (const k of [-1, 1]) b.block(x + k * 0.28, y - 0.1, -0.1, 0.06, 0.76, 0.06, dark);
  return b;
}

/** Tall broken crown: nine bent tines at uneven heights around a cold flame. `y` is the brow. */
export function kingCrown(b: Facets, y: number, z: number, r: number) {
  const [dark, , , trim, fire] = HOLLOW_KING;
  b.loft(0, z, 9, [[y, r, r, dark], [y + 0.12, r * 1.08, r * 1.08, trim], [y + 0.36, r * 1.06, r * 1.06, dark]]);
  const tall = [1.75, 0.8, 1.35, 0.6, 1.15, 1.2, 0.55, 1.45, 0.9];
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9, x = Math.sin(a) * r, d = z + Math.cos(a) * r, h = tall[i];
    const out = i % 2 ? 1.05 : 1.5;
    const elbow: V3 = [x * 1.28, y + 0.2 + h * 0.6, z + (d - z) * 1.28];
    limb(b, [x, y + 0.2, d], elbow, 0.13, 0.09, trim);
    limb(b, elbow, [x * out, y + 0.3 + h, z + (d - z) * out], 0.09, 0, trim);
  }
  b.gem(0, y + 0.62, z, r * 0.52, 1.5, fire);
}

/** A red tabard down the breastplate, so he stays the enemy's colour after his plates are shot away. */
export function kingTabard(b: Facets) {
  const [, stone, light, trim, , cloth] = HOLLOW_KING;
  for (const s of [-1, 1]) {
    b.triangle([0, 1.62, 0.9], [s * 0.62, 1.62, 0.8], [s * 0.5, -0.5, 0.92], s < 0 ? cloth : light, 1, true);
    b.triangle([0, 1.62, 0.9], [s * 0.5, -0.5, 0.92], [0, -0.95, 1.02], s < 0 ? cloth : light, 0.92, true);
    b.triangle([s * 0.62, 1.62, 0.82], [s * 0.5, -0.5, 0.94], [s * 0.4, -0.42, 0.96], trim, 1, true);
    b.triangle([s * 0.5, -0.5, 0.94], [0, -0.95, 1.04], [s * 0.4, -0.42, 0.96], stone, 1, true);
  }
}

/** The guard's mace is the world's lamp: a caged light on a short crook. Hangs from the right hand. */
export function kingMace(b: Facets) {
  const [dark, , , trim, fire] = HOLLOW_KING;
  b.block(0, -1.34, 0.42, 0.2, 0.5, 0.2, dark);
  b.loft(0, 0.42, 6, [[-1.96, 0.66, 0.66, dark], [-1.58, 0.2, 0.2, trim], [-1.5, 0.14, 0.14, trim]]);
  b.loft(0, 0.42, 6, [[-2.92, 0.3, 0.3, fire], [-2.4, 0.5, 0.5, 0xf2fff8], [-1.98, 0.42, 0.42, fire]]);
  b.loft(0, 0.42, 6, [[-3.28, 0, 0, trim], [-3.02, 0.46, 0.46, dark], [-2.9, 0.46, 0.46, trim]]);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    b.block(Math.sin(a) * 0.52, -2.44, 0.42 + Math.cos(a) * 0.52, 0.09, 1.0, 0.09, dark);
  }
}

/** Gravestone pauldron for one shoulder of a Hollow guard. */
export function kingPauldron(b: Facets, s: number) {
  headstone(b, s * 1.36, 1.72, -0.05, 0.92, 1.2, s * 0.26, BONE, HOLLOW_KING[4]);
}

/** Defeat: an open stone coffin rises behind him, then its lid slides across. */
export function sculptCoffin(base: Facets, lid: Facets) {
  const [, stone, light, trim, fire] = HOLLOW_COLORS;
  const outline: [number, number][] = [[-1.05, 0], [1.05, 0], [2.05, 4.6], [1.15, 6.7], [-1.15, 6.7], [-2.05, 4.6]];
  const at = (x: number, y: number, z: number, grow: number): V3 => [x * grow, 3.3 + (y - 3.3) * grow, z];
  const plank = (b: Facets, z: number, grow: number, color: number, lit: number) => {
    const p = outline.map(([x, y]) => at(x, y, z, grow));
    for (let i = 1; i < p.length - 1; i++) b.triangle(p[0], p[i], p[i + 1], color, lit, true);
  };
  const rim = (b: Facets, z0: number, z1: number, grow: number, color: number) => {
    for (let i = 0; i < outline.length; i++) {
      const [x, y] = outline[i], [u, v] = outline[(i + 1) % outline.length];
      const shade = 0.6 + 0.4 * Math.abs(Math.sin(i * 1.3 + 1));
      b.triangle(at(x, y, z0, grow), at(u, v, z0, grow), at(x, y, z1, grow), color, shade, true);
      b.triangle(at(x, y, z1, grow), at(u, v, z0, grow), at(u, v, z1, grow), color, shade, true);
    }
  };
  // A dark lining keeps the king readable while he is still inside
  plank(base, -1.25, 1, 0x2b2160, 1);
  rim(base, -1.25, 0.85, 1, light);
  rim(base, -1.3, 0.7, 1.1, stone);
  for (const s of [-1, 1]) headstone(base, s * 2.7, 0, 0.4, 1, 1.5, s * 0.3, light, fire);
  plank(lid, 0.28, 1.1, light, 0.94);
  plank(lid, 0.34, 0.94, stone, 1);
  rim(lid, -0.1, 0.28, 1.1, trim);
  lid.gem(0, 4.35, 0.38, 0.62, 1.9, fire);
  lid.block(0, 2.7, 0.4, 1.3, 0.16, 0.1, fire);
  lid.block(0, 2.3, 0.4, 0.9, 0.16, 0.1, fire);
}

/** Full moon that climbs behind the gate in the world film. */
export function filmMoon(radius: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const halo = ctx.createRadialGradient(256, 256, 170, 256, 256, 256);
  halo.addColorStop(0, 'rgba(196, 214, 255, 0.55)');
  halo.addColorStop(1, 'rgba(196, 214, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);
  // Canvas y runs down here, unlike the metre-space sky panel
  ctx.translate(0, 512);
  ctx.scale(1, -1);
  paintMoon(ctx, '#eef3ff', { x: 256, y: 256, r: 192 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.667, radius * 2.667),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
}
