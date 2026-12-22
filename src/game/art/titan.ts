import * as THREE from 'three';
import { lit } from '../perf';
import { Facets, noise } from './facets';
import { SEA_LEVEL } from './titanSea';

// Titan's Reach: a storm-broken sea bridge, its bronze moorings and the drowned giants who built it.
// Open water is left on both sides of the deck for whatever is climbing out of it. Anything that
// stands above the road there keeps within 2.6 m of the parapet or beyond 27 m, except the odd low ruin.

type Point = [number, number, number];
type Ring = [number, number, number, number, number?, number?];
type Palette = readonly number[];

/** The key light the lofted scenery is baked under, for pieces built from loose quads. */
function baked(nx: number, ny: number, nz: number) {
  return Math.min(1.25, 0.46 + 0.55 * Math.max(0, -0.77 * nx + 0.64 * nz) + 0.62 * Math.max(0, ny));
}

function quad(b: Facets, p: Point[], n: Point, color: number) {
  const [a, c, d] = p;
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const facing = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  const light = baked(...n), [e, f, g, h] = facing > 0 ? p : [p[3], p[2], p[1], p[0]];
  b.triangle(e, f, g, color, light);
  b.triangle(e, g, h, color, light);
}

/** One chain link: a square bar bent round a racetrack that lies in the plane of `t` (along) and `u` (across). */
export function chainLink(b: Facets, c: Point, t: Point, u: Point, half: number, r: number, bar: number, color: number, worn: number) {
  const w: Point = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  const ring = Array.from({ length: 9 }, (_, i) => {
    const a = (i + 0.5) * Math.PI / 4, along = Math.cos(a), across = Math.sin(a);
    const x = along * r + Math.sign(along) * (half - r), y = across * r;
    const out: Point = [0, 1, 2].map(k => t[k] * along + u[k] * across) as Point;
    const at = (o: number, s: number) => [0, 1, 2].map(k => c[k] + t[k] * x + u[k] * y + out[k] * o + w[k] * s) as Point;
    return { out, corners: [at(bar, -bar), at(bar, bar), at(-bar, bar), at(-bar, -bar)] };
  });
  for (let i = 0; i < 8; i++) {
    const { out, corners: p } = ring[i], { corners: q } = ring[i + 1];
    const normals: Point[] = [out, w, [-out[0], -out[1], -out[2]], [-w[0], -w[1], -w[2]]];
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      quad(b, [p[j], p[k], q[k], q[j]], normals[j], normals[j][1] < -0.5 ? worn : color);
    }
  }
}

/** A mooring chain as thick as a trooper is tall, slung along the outside of the parapet. */
function mooring(b: Facets, x: number, from: number, length: number, sag: number, [, , , bronze, , verdigris]: Palette) {
  const top = 0.4, count = Math.round(length / 1.95);
  const at = (u: number): Point => [x, top - sag * (1 - (2 * u - 1) ** 2), from - u * length];
  for (let i = 0; i < count; i++) {
    const a = at(i / count), c = at((i + 1) / count);
    const dy = c[1] - a[1], dz = c[2] - a[2], n = Math.hypot(dy, dz);
    const t: Point = [0, dy / n, dz / n], up: Point = [0, -dz / n, dy / n];
    chainLink(b, [x, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], t, i % 2 ? [1, 0, 0] : up, n * 0.66, 0.56, 0.17,
      i % 5 === 3 ? verdigris : bronze, 0x4c3a2c);
  }
}

function barnacles(b: Facets, rand: () => number, count: number, place: () => Point) {
  for (let i = 0; i < count; i++) {
    const [x, y, z] = place(), r = 0.07 + rand() * 0.11;
    b.loft(x, z, 5, [[y - 0.03, r, r, 0xa8b5a4], [y + r * 1.1, r * 0.5, r * 0.5, 0x1b2f33]], rand());
  }
}

type Bearing = 'trident' | 'sword' | 'broken' | 'bowed';

/** A robed bronze-helmed giant, six units tall before scaling, facing the squad. */
export function giant(b: Facets, x: number, y: number, z: number, s: number, side: number, bearing: Bearing, palette: Palette) {
  const [dark, stone, light, bronze, , verdigris] = palette;
  const loft = (sides: number, rings: Ring[], ox = 0, oz = 0) => b.loft(x + ox * s, z + oz * s, sides,
    rings.map(([h, w, d, c, dx = 0, dz = 0]) => [y + h * s, w * s, d * s, c, dx * s, dz * s]));
  loft(8, [
    [0, 1.02, 0.84, dark], [0.24, 0.98, 0.8, stone], [2.1, 0.74, 0.62, stone], [2.72, 0.6, 0.5, bronze],
    [2.94, 0.62, 0.52, stone], [3.9, 0.94, 0.62, light], [4.24, 0.9, 0.54, bronze], [4.4, 0.32, 0.32, stone],
  ]);
  // Deep pleats and a verdigris tabard keep the robe from reading as a plain column.
  for (const k of [-0.62, -0.22, 0.22, 0.62]) loft(4, [[0.1, 0.13, 0.13, dark, k, 0.76 - k * k * 0.4], [2.66, 0.07, 0.07, dark, k * 0.62, 0.42]]);
  loft(4, [[0.7, 0.34, 0.1, verdigris, 0, 0.84], [2.7, 0.3, 0.12, verdigris, 0, 0.47], [3.95, 0.4, 0.12, bronze, 0, 0.56]]);
  if (bearing === 'broken') {
    // Snapped off at the collar.
    loft(5, [[4.36, 0.34, 0.32, dark], [4.8, 0.2, 0.2, light, 0.12, -0.06]]);
  } else {
    const nod = bearing === 'bowed' ? 0.28 : 0;
    loft(7, [[4.36, 0.27, 0.27, dark], [4.66, 0.4, 0.42, light, 0, nod], [5.02, 0.43, 0.45, dark, 0, nod],
      [5.1, 0.47, 0.49, bronze, 0, nod], [5.52, 0.38, 0.4, bronze, 0, nod], [5.78, 0.12, 0.14, verdigris, 0, nod]]);
    b.triangle([x, y + 5.5 * s, z + (nod + 0.42) * s], [x, y + 6.5 * s, z + (nod - 0.1) * s], [x, y + 5.2 * s, z + (nod - 0.78) * s], bronze, 1, true);
    // Two long curls of beard.
    for (const k of [-0.13, 0.13]) loft(4, [[3.86, 0, 0, light, k * 1.7, nod + 0.54], [4.74, 0.15, 0.1, light, k, nod + 0.36]]);
  }
  for (const k of [-1, 1]) {
    loft(6, [[3.6, 0.3, 0.32, dark, k * 0.98], [3.86, 0.42, 0.44, bronze, k * 0.96], [4.3, 0.28, 0.3, light, k * 0.88]]);
    if (k === side && (bearing === 'trident' || bearing === 'sword')) {
      loft(5, [[2.5, 0.2, 0.2, bronze, k * 1.16, 0.62], [2.86, 0.24, 0.24, stone, k * 1.14, 0.5], [3.8, 0.27, 0.27, stone, k * 1.0]]);
    } else if (k !== side && bearing === 'broken') {
      loft(5, [[3.1, 0.2, 0.2, light, k * 1.08], [3.8, 0.26, 0.26, stone, k * 1.0]]);
    } else {
      loft(5, [[1.92, 0.17, 0.2, light, k * 0.92, 0.36], [2.3, 0.2, 0.2, bronze, k * 1.02, 0.22], [2.5, 0.22, 0.22, stone, k * 1.06, 0.14], [3.8, 0.27, 0.27, stone, k * 1.0]]);
    }
  }
  if (bearing === 'trident') {
    loft(5, [[0, 0.09, 0.09, bronze, side * 1.16, 0.74], [6.1, 0.09, 0.09, bronze, side * 1.16, 0.74]]);
    loft(4, [[5.9, 0.16, 0.13, bronze, side * 1.16, 0.74], [6.16, 0.72, 0.13, verdigris, side * 1.16, 0.74], [6.3, 0.6, 0.1, bronze, side * 1.16, 0.74]]);
    for (const k of [-0.5, 0, 0.5]) loft(4, [[6.2, 0.13, 0.11, bronze, side * 1.16 + k, 0.74], [k ? 7.1 : 7.6, 0, 0, bronze, side * 1.16 + k, 0.74]]);
  } else if (bearing === 'sword') {
    loft(4, [[-0.1, 0, 0, light, side * 1.1, 0.8], [0.4, 0.2, 0.07, light, side * 1.1, 0.8], [2.3, 0.22, 0.08, bronze, side * 1.13, 0.76],
      [2.36, 0.56, 0.12, bronze, side * 1.13, 0.76], [2.5, 0.12, 0.12, bronze, side * 1.13, 0.74], [3.1, 0.12, 0.12, verdigris, side * 1.13, 0.7]]);
  }
}

/** The face of a drowned giant, tipped back to look up at the bridge. */
function drownedHead(b: Facets, x: number, y: number, z: number, s: number, palette: Palette) {
  const [dark, stone, light, bronze, , verdigris] = palette;
  const loft = (sides: number, rings: Ring[]) => b.loft(x, z, sides, rings.map(([h, w, d, c, dx = 0, dz = 0]) => [y + h * s, w * s, d * s, c, dx * s, dz * s]));
  loft(8, [[-3, 2.1, 1.7, dark, 0, 0.5], [-1.5, 0.8, 0.8, stone], [-1.1, 0.98, 1.0, stone, 0, 0.2], [0.05, 1.1, 1.08, light], [0.35, 1.13, 1.1, dark, 0, -0.1],
    [0.46, 1.24, 1.2, bronze, 0, -0.14], [1.2, 0.98, 0.98, bronze, 0, -0.36], [1.74, 0.36, 0.4, verdigris, 0, -0.5]]);
  loft(4, [[-0.62, 0.3, 0.2, light, 0, 1.24], [0.4, 0.15, 0.16, light, 0, 1.02]]);
  for (const k of [-1, 1]) {
    loft(4, [[-0.12, 0.31, 0.16, dark, k * 0.5, 0.98], [0.2, 0.33, 0.16, dark, k * 0.52, 0.96]]);
    loft(5, [[-2.1, 0, 0, stone, k * 0.5, 1.2], [-0.72, 0.42, 0.34, light, k * 0.36, 0.98]]);
  }
  b.triangle([x, y + 1.5 * s, z + 0.5 * s], [x, y + 2.9 * s, z - 0.7 * s], [x, y + 0.7 * s, z - 1.6 * s], bronze, 1, true);
}

/** A stone arm breaking the surface with its fingers half closed. */
function drownedHand(b: Facets, x: number, y: number, z: number, s: number, side: number, palette: Palette) {
  const [dark, stone, light, bronze] = palette;
  const loft = (sides: number, rings: Ring[]) => b.loft(x, z, sides, rings.map(([h, w, d, c, dx = 0, dz = 0]) => [y + h * s, w * s, d * s, c, dx * s, dz * s]));
  loft(7, [[-4, 1, 1, dark, -side * 0.9], [-0.8, 0.72, 0.72, bronze, -side * 0.2], [-0.35, 0.76, 0.76, bronze, -side * 0.1], [-0.2, 0.62, 0.6, stone], [0.5, 1.06, 0.52, stone], [1.5, 1.12, 0.48, light]]);
  for (let i = 0; i < 4; i++) {
    const k = -0.84 + i * 0.56, h = [2.7, 3.2, 3.1, 2.6][i];
    loft(5, [[1.3, 0.25, 0.27, stone, k], [(h + 1.5) / 2, 0.24, 0.26, light, k * 1.08, 0.16], [h, 0.17, 0.2, light, k * 1.1, 0.72]]);
  }
  loft(5, [[0.2, 0.28, 0.3, stone, side * 0.9, 0.1], [1.1, 0.24, 0.26, light, side * 1.5, 0.4], [1.9, 0.14, 0.16, light, side * 1.4, 0.8]]);
}

/** Two piers of the older bridge and the arch between them, far outside the open water. */
function aqueduct(b: Facets, x: number, z: number, h: number, whole: boolean, [dark, stone, light, bronze]: Palette) {
  for (const dz of [-6.5, 6.5]) {
    const top = whole || dz < 0 ? h : h * 0.62;
    b.loft(x, z + dz, 6, [[-19, 3.4, 3, dark], [-6, 2.4, 2.1, stone], [top - 1.6, 1.9, 1.7, bronze], [top - 1.1, 2.4, 2.2, light], [top, 2.3, 2.1, light]]);
  }
  for (let i = 0; i < (whole ? 9 : 4); i++) {
    const a = Math.PI * (i + 0.5) / 9;
    b.block(x, h - 3.4 + 3.6 * Math.sin(a), z - 4.6 * Math.cos(a), 2.6, 1.7, 2, i % 2 ? stone : light);
  }
  if (whole) b.block(x, h + 0.9, z, 3.4, 1.1, 19, stone);
}

export interface SpanPiece { start: number; end: number; x: number; z: number; rail: boolean; time: number }

/** One side of one 26 m span. */
export function titanSpan(b: Facets, pieces: SpanPiece[], palette: Palette, rand: () => number, s: number, edge: number, index: number, length: number) {
  const [dark, stone, light, bronze, lamp, verdigris] = palette;
  const turn = index * 2 + (s > 0 ? 1 : 0);
  const x = (edge + 0.24) * s;

  // Storm-bitten parapet: about one stone in five is sheared off, and barnacles have the rest.
  for (let j = 0, n = 0; j < length; j += 3.25, n++) {
    const start = b.vertexCount;
    const size = Math.min(3.25, length - j), z = -j - size / 2;
    const post = j % 13 === 0, broken = !post && (n * 5 + turn * 3) % 9 < 2;
    b.block(x, 0.1, z, 0.7, 0.54, size - 0.03, dark);
    if (broken) {
      b.block(x, 0.45, z - size * 0.33, 0.7, 0.22, size * 0.3, stone, 0.7);
      b.block(x, 0.41, z + size * 0.36, 0.66, 0.16, size * 0.22, light, 0.6);
    } else {
      b.block(x, 0.45, z, 0.76, 0.2, size - 0.06, stone);
      b.block(x, 0.57, z, 0.5, 0.06, size - 0.14, light);
      b.block(x, 0.61, z, 0.15, 0.04, size * 0.62, bronze);
    }
    if (post) {
      // Mooring bollard with a caged storm lamp.
      b.loft(x, z, 6, [[-0.5, 0.5, 0.56, dark], [0.66, 0.44, 0.44, bronze], [0.86, 0.5, 0.5, dark], [0.98, 0.34, 0.34, lamp], [1.42, 0.3, 0.3, bronze], [1.54, 0.42, 0.42, bronze], [1.86, 0, 0, bronze]]);
    }
    barnacles(b, rand, broken ? 5 : 3, () => [x + s * (0.12 + rand() * 0.24), (broken ? 0.36 : 0.54), z + (rand() - 0.5) * size * 0.9]);
    pieces.push({ start, end: b.vertexCount, x, z, rail: true, time: -1 });
  }

  // Buttress, mooring ring and chain. Both borders of a span are anchor points, so the chain never breaks.
  const hook = s * (edge + 1.75);
  b.loft(s * (edge + 1.5), 0, 6, [[-19, 1.75, 2.6, dark], [-7, 1.5, 1.9, stone], [-1.5, 1.2, 1.6, bronze], [-1.1, 1.34, 1.74, light], [-0.5, 1.3, 1.7, light]]);
  barnacles(b, rand, 7, () => [s * (edge + 0.8 + rand() * 1.4), -0.52, (rand() - 0.5) * 2]);
  if (length > 12) {
    chainLink(b, [hook, 0.1, 0], [0, 1, 0], [0, 0, 1], 0.9, 0.86, 0.2, verdigris, dark);
    mooring(b, hook, 0, length, 5.2, palette);
  }

  const grand = (index + (s > 0 ? 1 : 0)) % 2 === 0;
  let start = b.vertexCount;
  if (grand) {
    // A sentinel on every other buttress. Now and then a strike sends a cracked one into the sea.
    const bearing = (['trident', 'broken', 'sword', 'trident', 'bowed'] as const)[turn % 5];
    b.loft(s * (edge + 1.72), 0.2, 6, [[-0.6, 1.24, 1.24, dark], [-0.1, 1.24, 1.24, bronze], [0.06, 1.14, 1.14, stone], [0.3, 1.1, 1.1, light]]);
    giant(b, s * (edge + 1.72), 0.3, 0.2, 1.02 + rand() * 0.12, s, bearing, palette);
    if (bearing === 'broken') pieces.push({ start, end: b.vertexCount, x: s * (edge + 1.72), z: 0.2, rail: false, time: -1 });
  } else {
    // Hooked bronze mast, leaning with the gale.
    const mx = s * (edge + 1.5);
    b.loft(mx, 0, 5, [[-0.6, 0.42, 0.42, dark], [-0.1, 0.24, 0.24, bronze], [3.4, 0.15, 0.15, bronze, s * 0.3], [4.5, 0.13, 0.13, bronze, s * 0.1], [5, 0.1, 0.1, bronze, -s * 0.42], [4.8, 0.08, 0.08, bronze, -s * 0.76]]);
    b.loft(mx - s * 0.76, 0, 6, [[3.62, 0.12, 0.12, bronze], [3.78, 0.32, 0.32, bronze], [3.86, 0.26, 0.26, lamp], [4.42, 0.3, 0.3, bronze], [4.52, 0.38, 0.38, verdigris], [4.84, 0, 0, bronze]]);
  }
  if (length <= 12) return;

  // Ruins of the older crossing: a leaning pillar by the road, then a face or a hand further out,
  // all of it below the deck so the water stays open.
  if (!grand) {
    const px = s * (edge + 3.6 + rand()), pz = -9 - rand() * 7, h = -1.6 - rand() * 2.4;
    start = b.vertexCount;
    b.loft(px, pz, 8, [[-19, 1.7, 1.7, dark, -s * 0.8], [-9, 1.15, 1.15, stone, -s * 0.3], [h - 0.9, 1.0, 1.0, bronze], [h - 0.5, 1.45, 1.45, light], [h, 1.4, 1.4, light, 0.1]]);
    b.loft(px + s * 1.5, pz - 3, 5, [[-19, 1.8, 1.6, dark], [h - 4, 1.1, 1, stone], [h - 3.4, 0.8, 0.7, light, s * 0.3]]);
    pieces.push({ start, end: b.vertexCount, x: px, z: pz, rail: false, time: -1 });
  }
  const far = s * (edge + 11 + rand() * 5), fz = -length * (0.3 + rand() * 0.45);
  if (turn % 4 === 1) drownedHead(b, far, SEA_LEVEL + 2.6, fz, 2.1 + rand() * 0.6, palette);
  else if (turn % 4 === 2) drownedHand(b, far, SEA_LEVEL + 1.4, fz, 1.7 + rand() * 0.4, s, palette);
  else {
    for (let i = 0; i < 3; i++) {
      const r = 1.3 + rand() * 1.6, h = SEA_LEVEL + 1.4 + rand() * 3;
      b.loft(far + s * (i * 2.6 - 2.6), fz + (rand() - 0.5) * 9, 5, [[-19, r * 1.4, r * 1.4, dark], [h - 1.2, r, r, stone], [h, r * 0.66, r * 0.7, light]], rand() * 3);
    }
  }

  // The skyline beyond the open water.
  const sx = s * (edge + 33 + rand() * 3), sz = -length * (0.3 + rand() * 0.4);
  if (turn % 3 === 0) aqueduct(b, sx, sz, 5 + rand() * 6, turn % 2 === 0, palette);
  else giant(b, sx, SEA_LEVEL - 9 - rand() * 4, sz, 4.6 + rand() * 1.5, s, (['trident', 'sword', 'broken', 'trident'] as const)[turn % 4], palette);
}

/** Two giants stand guard where the bridge comes ashore. */
export function titanGate(b: Facets, edge: number, palette: Palette) {
  const [dark, stone, light, bronze] = palette;
  for (const s of [-1, 1]) {
    const x = s * (edge + 2.9);
    b.loft(x, -1.6, 6, [[-19, 3.2, 3.2, dark], [-0.4, 2.3, 2.3, bronze], [0, 2.4, 2.4, stone], [0.9, 2.2, 2.2, light]]);
    giant(b, x, 0.9, -1.6, 2.05, s, 'trident', palette);
    b.loft(s * (edge + 0.5), 0, 6, [[-17, 1.5, 1.5, dark], [6.6, 1.2, 1.2, bronze], [6.9, 1.5, 1.5, stone], [7.7, 1.4, 1.4, light]]);
  }
}

/** What falls inside the boss's marked rings: an anchor on its chain, then the sea itself. */
export function tideShot(kind: 'anchor' | 'wave') {
  const b = new Facets(false);
  if (kind === 'wave') {
    b.loft(0, 0, 9, [[-0.4, 0, 0, 0xeafff6], [0.1, 1.05, 1.05, 0xeafff6], [0.7, 1.4, 1.4, 0x9fe9dc], [1.7, 1.12, 1.12, 0x4cc2ba], [3.4, 0.84, 0.84, 0x2b9a9c, 0.24], [5.4, 0.98, 0.98, 0x238388, -0.16], [7.6, 0.78, 0.78, 0x4cc2ba, 0.3], [9.4, 1.15, 1.15, 0xc8f7ea], [10, 0, 0, 0xeafff6]]);
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7;
      b.gem(1.5 * Math.cos(a), 1.3 + (i % 3) * 0.7, 1.5 * Math.sin(a), 0.22, 0.7, 0xeafff6);
    }
    return b.geometry();
  }
  const bronze = 0xe0a04c, light = 0xffd68a, green = 0x6fd0b2;
  b.loft(0, 0, 6, [[-0.35, 0, 0, light], [0.1, 0.34, 0.34, bronze], [0.7, 0.2, 0.2, bronze], [3, 0.16, 0.16, bronze]]);
  b.block(0, 2.6, 0, 1.7, 0.24, 0.26, green);
  for (const s of [-1, 1]) {
    b.loft(0, 0, 5, [[-0.05, 0.26, 0.28, bronze, s * 0.15], [0.2, 0.26, 0.28, bronze, s * 0.8], [0.9, 0.2, 0.22, bronze, s * 1.25], [1.7, 0, 0, light, s * 1.3]]);
    b.gem(s * 1.28, 1.1, 0, 0.36, 1, light, s * 0.1);
  }
  for (let i = 0; i < 9; i++) chainLink(b, [0, 3.5 + i * 1.05, 0], [0, 1, 0], i % 2 ? [1, 0, 0] : [0, 0, 1], 0.7, 0.34, 0.1, i % 3 === 2 ? green : bronze, bronze);
  return b.geometry();
}

/** Fallen masonry chained across the lane, with an anchor bedded in it. */
export function titanBarricade(width: number) {
  const b = new Facets(false), rand = noise(557), half = width / 2;
  const stone = 0x5d7778, light = 0x97b0a8, bronze = 0xc98a42, dark = 0x24393f;
  b.block(-half * 0.52, 0.72, 0, half * 0.94, 1.44, 1.3, stone, 0.92);
  b.block(half * 0.5, 0.58, 0.05, half * 0.98, 1.16, 1.36, 0x4d6668, 0.94);
  b.block(-half * 0.4, 1.62, -0.1, half * 0.9, 0.4, 1.1, light, 0.9);
  b.block(half * 0.62, 1.34, 0, half * 0.6, 0.4, 1.05, light, 0.84);
  // Anchor: shank, stock, ring and two swept flukes.
  b.loft(0, 0.42, 6, [[0.3, 0.2, 0.2, bronze], [2.5, 0.14, 0.14, bronze]]);
  b.block(0, 2.2, 0.42, 1.2, 0.18, 0.2, dark);
  chainLink(b, [0, 2.76, 0.42], [0, 1, 0], [1, 0, 0], 0.34, 0.32, 0.075, bronze, bronze);
  for (const s of [-1, 1]) {
    b.loft(0, 0.46, 5, [[0.2, 0.24, 0.24, bronze, s * 0.1], [0.42, 0.22, 0.22, bronze, s * 0.66], [0.98, 0.18, 0.18, bronze, s * 1.02], [1.5, 0, 0, bronze, s * 1.08]]);
    b.gem(s * 1.06, 1.2, 0.46, 0.3, 0.84, 0xe6b469, s * 0.1);
  }
  const links = Math.round(width / 0.62);
  for (let i = 0; i < links; i++) {
    const u = (i + 0.5) / links * 2 - 1;
    chainLink(b, [u * half * 0.98, 1.08 + 0.42 * u * u, 0.82], [1, 0, 0], i % 2 ? [0, 1, 0] : [0, 0, 1], 0.42, 0.22, 0.07, bronze, bronze);
  }
  barnacles(b, rand, 16, () => [(rand() * 2 - 1) * half * 0.92, 1.2 + rand() * 0.5, 0.5 + rand() * 0.15]);
  const mesh = new THREE.Mesh(b.geometry(), lit({ vertexColors: true, roughness: 0.6, metalness: 0.15 }));
  mesh.castShadow = true;
  return mesh;
}

/** The boss's end: a ring of breakers closes over it while a chain takes it down. */
export function titanDownfall(base: Facets, crown: Facets, mid: number, light: number) {
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, x = Math.cos(a), z = Math.sin(a), h = 0.75 + (i * 7 % 11) / 22;
    base.loft(2.3 * x, 2.3 * z, 5, [
      [0, 0.86, 0.86, 0x0d4650], [1.3 * h, 0.72, 0.72, 0x1c7f86, 0.4 * x, 0.4 * z], [2.5 * h, 0.5, 0.5, mid, 0.1 * x, 0.1 * z],
      [3.2 * h, 0.3, 0.3, 0xe8fff8, -0.6 * x, -0.6 * z], [3.1 * h, 0, 0, 0xe8fff8, -1.2 * x, -1.2 * z],
    ]);
    const t: Point = [-z, 0, x];
    chainLink(crown, [1.75 * x, 0, 1.75 * z], t, i % 2 ? [0, 1, 0] : [x, 0, z], 0.62, 0.32, 0.11, light, 0x8a5a2c);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    chainLink(crown, [s * (1.9 + i * 0.72), 0.3 + i * 0.86, 0], [s * 0.64, 0.77, 0], i % 2 ? [0, 0, 1] : [-s * 0.77, 0.64, 0], 0.66, 0.32, 0.11, light, 0x8a5a2c);
  }
}

/** The opening shot's own scenery: a wave taller than the gate, and two moorings dragged taut out of the sea. */
export class TitanOmen {
  readonly root = new THREE.Group();
  private readonly wave: THREE.Mesh;
  private readonly chains: THREE.Mesh;

  constructor(palette: Palette) {
    const b = new Facets(), rand = noise(4410);
    const profile = [[0, 0], [0.4, 0.3], [0.9, 0.56], [1.9, 0.78], [3.8, 0.94], [6.4, 1], [8, 0.92]];
    const tint = [0x0a333d, 0x0f4c56, 0x186c74, 0x2b949a, 0x74c9c4, 0xe9fff8];
    const columns = 22, shape = Array.from({ length: columns + 1 }, (_, i) => {
      const u = i / columns * 2 - 1, tall = 25 - 7 * u * u + rand() * 3.4;
      return profile.map(([z, y]): Point => [u * 44 + (rand() - 0.5) * 2, SEA_LEVEL + y * tall, z * 1.3 + u * u * 9 + rand() * 0.8]);
    });
    for (let i = 0; i < columns; i++) for (let j = 1; j < profile.length; j++) {
      const p = shape[i], q = shape[i + 1], shade = 0.74 + rand() * 0.4;
      b.triangle(p[j - 1], q[j - 1], q[j], tint[j - 1], shade, true);
      b.triangle(p[j - 1], q[j], p[j], tint[j - 1], shade * 0.9, true);
    }
    const flat = (facets: Facets) => new THREE.Mesh(facets.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    this.wave = flat(b);
    this.wave.position.z = -47;
    const c = new Facets();
    for (const s of [-1, 1]) {
      const from: Point = [s * 19, -13, -13], to: Point = [s * 6.4, 11, -35];
      const d = [0, 1, 2].map(k => to[k] - from[k]), n = Math.hypot(d[0], d[1], d[2]);
      const t = d.map(v => v / n) as Point, side = new THREE.Vector3(...t).cross(new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3(...t).cross(side);
      const count = Math.round(n / 1.9);
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        chainLink(c, [0, 1, 2].map(k => from[k] + d[k] * u) as Point, t, (i % 2 ? side : up).toArray() as Point, 1.32, 0.62, 0.2, i % 5 === 2 ? palette[5] : palette[3], 0x4c3a2c);
      }
    }
    this.chains = flat(c);
    this.root.add(this.wave, this.chains);
  }

  /** `age` runs from the commander's landing. */
  update(age: number) {
    const rise = THREE.MathUtils.smoothstep(age, -0.1, 0.95);
    this.wave.visible = age > -0.1;
    this.wave.position.y = SEA_LEVEL * 2.2 * (1 - rise);
    this.wave.position.z = -47 + 4 * rise + Math.sin(age * 1.4) * 0.5;
    const haul = THREE.MathUtils.smoothstep(age, 0.04, 0.34);
    this.chains.visible = haul > 0;
    // Slack to taut with one short, dying shiver.
    this.chains.position.y = -16 * (1 - haul) + (haul === 1 ? 0.24 * Math.exp(-3 * age) * Math.sin(age * 40) : 0);
  }
}

// ---------------------------------------------------------------------------
// Painted backdrop. World metres, y up, on the far panel.
// ---------------------------------------------------------------------------

function colossusOutline(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, side: number, bearing: Bearing, body: string, edge: string) {
  const s = h / 6;
  const shape = (points: [number, number][], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(x + side * px * s, y + py * s);
    ctx.fill();
  };
  shape([[-1.1, 0], [-0.66, 2.7], [-1.2, 3.7], [-0.95, 4.3], [-0.3, 4.5], [0.3, 4.5], [0.95, 4.3], [1.2, 3.7], [0.66, 2.7], [1.1, 0]], body);
  if (bearing !== 'broken') {
    const nod = bearing === 'bowed' ? 0.3 : 0;
    shape([[-0.3 + nod, 4.4], [-0.45 + nod, 4.8], [-0.46 + nod, 5.3], [-0.2 + nod, 5.8], [-0.5 + nod, 6.4], [0.3 + nod, 5.8], [0.46 + nod, 5.3], [0.4 + nod, 4.7], [0.2 + nod, 4.4]], body);
  }
  // The arm away from the sun hangs; the other one holds what is left of its weapon.
  shape([[-1.2, 3.8], [-1.35, 2.5], [-1.1, 1.7], [-0.9, 2.6], [-0.7, 3.7]], body);
  if (bearing === 'trident') {
    shape([[0.8, 4.2], [1.7, 4.0], [1.75, 3.6], [0.9, 3.3]], body);
    shape([[1.62, 0], [1.62, 6.2], [1.2, 6.3], [1.12, 7.2], [1.34, 6.55], [1.6, 6.5], [1.72, 7.6], [1.84, 6.5], [2.1, 6.55], [2.32, 7.2], [2.24, 6.3], [1.82, 6.2], [1.82, 0]], body);
  } else if (bearing === 'sword') {
    shape([[0.8, 4.2], [1.9, 5.4], [2.1, 5.2], [1.1, 3.4]], body);
    shape([[1.8, 5.2], [2.1, 5.7], [3, 8.2], [2.4, 5.5], [2.5, 5.2]], body);
  } else shape([[0.7, 4.1], [1.3, 3.6], [1.1, 2.9], [0.8, 3.2]], body);
  // The storm's bronze break catches one shoulder and the fall of the robe.
  shape([[1.1, 0], [0.66, 2.7], [1.2, 3.7], [0.95, 4.3], [0.6, 4.38], [0.9, 3.7], [0.42, 2.7], [0.72, 0]], edge);
  if (bearing !== 'broken') shape([[0.46, 5.3], [0.4, 4.7], [0.2, 4.7], [0.26, 5.3], [0.04, 5.8], [0.3, 5.8]], edge);
}

/** Storm ceiling, shafts of bronze light and a drowned host standing to the waist in the sea. */
export function paintStormscape(
  ctx: CanvasRenderingContext2D, [zenith, mid, mist, far, near, sun]: readonly string[], low: number,
  mixed: (a: string, b: string, t: number) => string,
) {
  const rand = noise(7707);
  const glow = ctx.createRadialGradient(9, 12, 3, 9, 12, 66);
  glow.addColorStop(0, sun + 'f0');
  glow.addColorStop(0.3, sun + '86');
  glow.addColorStop(0.62, '#d9914a3c');
  glow.addColorStop(1, sun + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(-160, low, 320, 80 - low);
  // Light falls through the break in slow fans.
  for (const [x, w, reach] of [[-26, 7, -44], [-9, 9, -17], [13, 12, 12], [32, 8, 42], [52, 6, 74]]) {
    ctx.fillStyle = sun + '2b';
    ctx.beginPath();
    ctx.moveTo(9 + x * 0.36, 40);
    ctx.lineTo(reach - w, 0);
    ctx.lineTo(reach + w, 0);
    ctx.fill();
  }
  // Ragged cloud shelves, the nearest and darkest on top.
  const shelves: [number, number, string][] = [[25, 5, mixed(mid, mist, 0.3)], [33, 6, mixed(mid, mist, 0.08)], [43, 7, mixed(mid, zenith, 0.4)], [57, 8, mixed(mid, zenith, 0.8)]];
  for (const [y, ragged, tone] of shelves) {
    const lip: [number, number][] = [];
    for (let x = -166; x <= 166; x += 4 + rand() * 7) lip.push([x, y + Math.abs(x) * -0.05 + (rand() - 0.5) * 2 * ragged]);
    for (const [drop, fill] of [[-0.9, sun + '66'], [0, tone]] as const) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-170, 80);
      for (const [x, h] of lip) ctx.lineTo(x, h + drop);
      ctx.lineTo(170, 80);
      ctx.fill();
    }
  }
  const row = (tone: number, rim: number, cast: [number, number, number, number, Bearing][]) => {
    for (const [x, y, h, side, bearing] of cast) colossusOutline(ctx, x, y, h, side, bearing, mixed(mist, far, tone), mixed(mist, sun, rim));
  };
  // Heads clear the fog bank and stay under the phone's status bar; the tallest only show in the victory shot.
  row(0.42, 0.5, [[-74, -4, 25, 1, 'sword'], [-31, -5, 20, 1, 'trident'], [27, -5, 21, -1, 'bowed'], [66, -4, 27, -1, 'trident']]);
  // Broken arches of the first bridge, running out to meet them.
  ctx.fillStyle = mixed(mist, far, 0.58);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = s * (19 + i * 11.5), h = 8.5 - i * 0.4 - (i % 3 === 2 ? 5 : 0);
    ctx.fillRect(x - 1.4, low, 2.8, h - low);
    if (i % 3 === 2) continue;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x, h + 1.6);
    ctx.lineTo(x + s * 11.5, h + 1.2);
    ctx.lineTo(x + s * 11.5, h - 3);
    ctx.ellipse(x + s * 5.8, h - 3.4, 4.6, 4.2, 0, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 0, s > 0 ? false : true);
    ctx.fill();
  }
  row(0.86, 0.72, [[-104, -8, 44, 1, 'trident'], [-46, -9, 31, 1, 'broken'], [44, -9, 34, -1, 'sword'], [96, -8, 46, -1, 'broken']]);
  // Swells on the horizon.
  for (const [y, tone] of [[2.4, 0.5], [0.4, 0.8], [-3, 1]]) {
    ctx.fillStyle = mixed(mixed(mist, far, tone), near, tone * 0.4);
    ctx.beginPath();
    ctx.moveTo(-160, low);
    for (let x = -160; x <= 168; x += 4.6) ctx.lineTo(x, y + rand() * 2.6);
    ctx.lineTo(170, low);
    ctx.fill();
  }
  // Rain curtains hanging off the cloud base.
  for (let i = 0; i < 9; i++) {
    const x = -150 + i * 36 + rand() * 18, w = 5 + rand() * 9;
    ctx.fillStyle = near + '26';
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x + w, 40);
    ctx.lineTo(x + w - 11, 0);
    ctx.lineTo(x - 11, 0);
    ctx.fill();
  }
}
