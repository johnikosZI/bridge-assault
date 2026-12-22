import type { Vector3 } from 'three';
import type { CommanderPalette, Sculpt } from '../models';
import type { Facets } from './facets';

/**
 * The two late recruits. Both are read from behind and above: the Gravewarden by his wide watchman's
 * hat, long coat and the lamp on his staff, the Titanbreaker by one enormous bronze fist.
 * `b` holds the lit body, `g` the unlit glow.
 */

const GHOST = 0x9dffd2;

export function sculptWarden(b: Sculpt, g: Sculpt, c: CommanderPalette, spark: Vector3): void {
  const silver = 0xaeb6d2, bone = 0xe9e4d0;
  // Pale skull mask under a wide hat with a silver band; the crown leans back like an old stovepipe
  b.cyl(0.11, 0.125, 0.17, 8, 0, 0.955, 0, bone)
    .box(0.13, 0.05, 0.04, 0, 0.885, -0.1, bone)
    .cyl(0.27, 0.29, 0.03, 12, 0, 1.045, 0, c.dark)
    .cyl(0.135, 0.16, 0.06, 10, 0, 1.085, 0.005, silver)
    .cyl(0.12, 0.145, 0.25, 10, 0, 1.21, 0.025, c.plate, 0.12);
  for (const side of [-1, 1]) g.box(0.05, 0.05, 0.03, side * 0.046, 0.965, -0.122, GHOST);
  // High collar, shoulder cape and a long tattered coat
  b.box(0.32, 0.13, 0.05, 0, 0.92, 0.12, c.plate, -0.2)
    .box(0.5, 0.2, 0.29, 0, 0.8, 0.02, c.plate)
    .box(0.52, 0.035, 0.31, 0, 0.7, 0.02, silver);
  for (const [x, drop] of [[-0.15, 0.5], [-0.05, 0.56], [0.05, 0.53], [0.15, 0.47]]) {
    b.box(0.095, drop, 0.03, x, 0.71 - drop / 2, 0.19 + drop * 0.1, x * x < 0.01 ? c.plate : c.suit, 0.2);
  }
  // A row of lit buttons down the back seam, and the keys to every gate on the span
  for (const y of [0.62, 0.52, 0.42]) g.box(0.03, 0.03, 0.02, 0, y, 0.2 + (0.7 - y) * 0.21, GHOST);
  b.ring(0.055, 0.011, -0.24, 0.47, 0.06, silver, Math.PI / 2)
    .box(0.02, 0.12, 0.02, -0.26, 0.38, 0.07, silver, 0, 0, 0.15)
    .box(0.02, 0.1, 0.02, -0.22, 0.39, 0.07, silver, 0, 0, -0.15);
  // Lamp staff: a crook with a caged ghost light hanging from it
  b.box(0.09, 0.09, 0.2, 0.27, 0.66, -0.1, c.light)
    .cyl(0.02, 0.024, 1.34, 6, 0.33, 0.77, -0.12, 0x3a2c22)
    .box(0.2, 0.03, 0.03, 0.4, 1.44, -0.12, silver, 0, 0, -0.12)
    .box(0.03, 0.09, 0.03, 0.49, 1.39, -0.12, silver)
    .cone(0.095, 0.08, 6, 0.49, 1.33, -0.12, silver)
    .cyl(0.075, 0.085, 0.025, 6, 0.49, 1.12, -0.12, silver);
  for (const [dx, dz] of [[-0.062, 0], [0.062, 0], [0, -0.062], [0, 0.062]]) b.box(0.013, 0.16, 0.013, 0.49 + dx, 1.21, -0.12 + dz, silver);
  g.ball(0.055, 0.49, 1.2, -0.12, 0xe6fff4).cone(0.048, 0.12, 6, 0.49, 1.24, -0.12, GHOST);
  // The free hand is raised to call the dead
  b.box(0.09, 0.09, 0.24, -0.2, 0.68, -0.16, c.light, 0, -0.3);
  g.ball(0.042, -0.15, 0.71, -0.32, GHOST);
  spark.set(0.49, 1.22, -0.12);
}

export function sculptBreaker(b: Sculpt, g: Sculpt, c: CommanderPalette, spark: Vector3): void {
  const bronze = 0xc98744, bright = 0xf0b768, sea = 0x7ff2e6, rope = 0xd8c08a;
  // Riveted dome helm with a swept fin and a lit porthole
  b.cyl(0.075, 0.14, 0.07, 10, 0, 1.085, 0, bronze)
    .cyl(0.14, 0.15, 0.15, 10, 0, 0.98, 0, bronze)
    .cyl(0.175, 0.185, 0.045, 10, 0, 0.885, 0, bright)
    .box(0.032, 0.15, 0.24, 0, 1.15, 0.055, c.trim, -0.3)
    .cyl(0.09, 0.09, 0.03, 10, 0, 0.985, -0.142, bright, Math.PI / 2);
  g.cyl(0.066, 0.066, 0.035, 10, 0, 0.985, -0.148, sea, Math.PI / 2);
  for (const side of [-1, 1]) g.cyl(0.03, 0.03, 0.03, 8, side * 0.148, 0.985, 0.01, sea, 0, Math.PI / 2);
  // Oilskin slicker, a coil of harpoon line and two bolts strapped across the back
  b.box(0.36, 0.42, 0.03, 0, 0.6, 0.19, c.suit, 0.2)
    .box(0.37, 0.045, 0.035, 0, 0.4, 0.24, c.trim, 0.2)
    .ring(0.105, 0.032, -0.02, 0.68, 0.235, rope, Math.PI / 2)
    .ring(0.06, 0.026, -0.02, 0.68, 0.24, 0xb39a62, Math.PI / 2);
  for (const lean of [-0.5, -0.32]) {
    b.box(0.024, 0.78, 0.024, -0.12 + lean * -0.1, 0.82, 0.2, 0x7d8fa0, 0, 0, -lean)
      .cone(0.045, 0.12, 4, -0.12 + lean * -0.1 + Math.sin(lean) * 0.43, 0.82 + Math.cos(lean) * 0.43, 0.2, bright, 0, -lean);
  }
  // The fist: a piston forearm as thick as his chest, held out in front of the shoulder
  b.ball(0.16, 0.31, 0.83, 0, bronze)
    .cyl(0.085, 0.1, 0.16, 8, 0.38, 0.72, -0.06, c.dark, 0.7)
    .cyl(0.17, 0.125, 0.3, 10, 0.41, 0.66, -0.24, bronze, -1.25)
    .cyl(0.18, 0.18, 0.05, 10, 0.41, 0.69, -0.36, bright, -1.25)
    .box(0.31, 0.27, 0.22, 0.41, 0.72, -0.5, bronze, 0.2)
    .box(0.09, 0.15, 0.17, 0.23, 0.7, -0.51, bright, 0.2);
  for (const x of [-0.11, -0.037, 0.037, 0.11]) b.box(0.066, 0.13, 0.1, 0.41 + x, 0.77, -0.64, bright, 0.2);
  for (const x of [-0.09, 0.09]) b.cyl(0.028, 0.028, 0.26, 6, 0.41 + x, 0.84, -0.26, c.dark, -1.25);
  g.box(0.2, 0.03, 0.12, 0.41, 0.862, -0.5, sea, 0.2).cyl(0.186, 0.186, 0.022, 10, 0.41, 0.665, -0.3, sea, -1.25);
  // The other hand rests on a short anchor-headed hammer
  b.box(0.09, 0.09, 0.22, -0.24, 0.62, -0.12, c.light, 0.2)
    .cyl(0.018, 0.018, 0.62, 6, -0.26, 0.5, -0.24, 0x5b4632)
    .box(0.26, 0.05, 0.05, -0.26, 0.24, -0.24, bronze)
    .cone(0.045, 0.12, 4, -0.38, 0.29, -0.24, bright)
    .cone(0.045, 0.12, 4, -0.14, 0.29, -0.24, bright);
  spark.set(0.41, 0.78, -0.7);
}

/** Midnight Muster: a tattered veil that rises into two hooded watchmen at his shoulders. */
export function wardenRegalia(b: Facets, s: number): void {
  for (let i = 0; i < 4; i++) {
    const x = s * (0.24 + i * 0.25), top = 0.62 - i * 0.12;
    b.triangle([s * 0.12, 0.1, 0.16], [x + s * 0.24, top - 0.2, 0.1], [x, top, 0.18], i % 2 ? 0x5b67b8 : 0x3c4488);
    b.triangle([s * 0.12, 0.1, 0.16], [x + s * 0.06, -0.55 + i * 0.13, 0.26], [x + s * 0.24, top - 0.2, 0.1], i % 2 ? 0x353c78 : 0x2a2f60);
    b.triangle([x, top, 0.18], [x + s * 0.24, top - 0.2, 0.1], [x + s * 0.17, top + 0.02, 0.12], 0x9dffd2);
  }
  // Hooded head and shoulders, open-faced, with a pair of lit eyes
  b.loft(s * 0.8, 0.02, 6, [
    [0.36, 0.19, 0.13, 0x6fe0bb],
    [0.58, 0.21, 0.14, 0xb9ffe2],
    [0.72, 0.12, 0.12, 0x7eeac6],
    [0.95, 0, 0, 0xe8fff6, s * 0.04, 0.05],
  ]);
  for (const e of [-0.045, 0.045]) b.block(s * 0.8 + e, 0.72, 0.135, 0.045, 0.045, 0.03, 0x1b2350);
}

/** Titan Fist: two bronze pistons over the shoulders, driving a crown of knuckle plates. */
export function breakerRegalia(b: Facets, s: number): void {
  b.loft(s * 0.46, 0.1, 8, [
    [-0.34, 0.1, 0.1, 0x1f6f74],
    [-0.12, 0.17, 0.17, 0xffc070],
    [0.02, 0.19, 0.19, 0xb87a3c],
    [0.4, 0.17, 0.17, 0xffd79a],
    [0.47, 0.11, 0.11, 0x5fe0d6],
    [0.72, 0.1, 0.1, 0xe59a4c],
  ]);
  for (let i = 0; i < 2; i++) b.block(s * (0.37 + i * 0.19), 0.84, 0.08, 0.17, 0.25, 0.26, i ? 0xc98744 : 0xffc981, 0.85);
  // Swept fins, like a breaching titan
  b.triangle([s * 0.6, 0.34, 0.12], [s * 1.18, 0.62, 0.2], [s * 0.64, -0.1, 0.16], 0x2fb8b4);
  b.triangle([s * 0.64, -0.1, 0.16], [s * 1.18, 0.62, 0.2], [s * 0.9, 0.02, 0.2], 0x8ffff2);
}
