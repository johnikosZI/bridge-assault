import { Facets } from './facets';
import type { EnemyPalette } from './guard';

const iron = 0x20192c,
  bone = 0xf0e4c4;

/** Tall, thin and antlered: a skull in a split collar over a ragged red robe.
 * Only the witch-light is green, so it still marches with the red army. */
export function sculptNecromancer({ main, dark, trim, visor }: EnemyPalette) {
  const b = new Facets(false),
    glow = new Facets(false);
  b.loft(0, 0, 7, [
    [0.34, 0.98, 0.82, trim],
    [0.44, 0.94, 0.78, main],
    [1.5, 0.5, 0.44, trim],
    [1.62, 0.5, 0.44, dark],
    [2.16, 0.62, 0.42, main],
    [2.42, 0.28, 0.26, dark],
  ]);
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7;
    b.gem(0.84 * Math.sin(a), 0.3, 0.7 * Math.cos(a), 0.2, 0.92, i % 2 ? main : dark);
  }
  // Hood, jaw and brow. The skull sits proud of the cowl to catch the light.
  b.loft(0, -0.08, 7, [
    [2.3, 0.4, 0.4, dark],
    [2.8, 0.5, 0.44, main],
    [3.2, 0.3, 0.3, dark],
    [3.5, 0, 0, dark, 0, -0.3],
  ]);
  b.loft(0, 0.3, 6, [
    [2.32, 0.15, 0.13, bone],
    [2.56, 0.29, 0.22, bone],
    [2.92, 0.31, 0.24, bone],
    [3.08, 0.16, 0.14, bone],
  ]);
  for (const s of [-1, 1]) {
    b.triangle([s * 0.2, 2.1, 0.12], [s * 1.28, 3.2, -0.42], [s * 0.42, 2.1, -0.34], main, 1, true);
    b.triangle([s * 0.2, 2.1, 0.12], [s * 0.66, 3.02, -0.3], [s * 1.28, 3.2, -0.42], dark, 1, true);
    b.loft(s * 0.26, 0.1, 4, [
      [2.96, 0.13, 0.13, bone],
      [3.42, 0.11, 0.11, bone, s * 0.46],
      [3.86, 0.08, 0.08, trim, s * 0.52],
      [4.3, 0, 0, trim, s * 0.3],
    ]);
    b.gem(s * 0.98, 3.68, 0.1, 0.1, 0.74, trim, s * 0.42);
    b.gem(s * 0.62, 3.5, 0.24, 0.09, 0.6, bone, -s * 0.05);
    glow.gem(s * 0.13, 2.74, 0.55, 0.09, 0.19, visor);
    glow.gem(s * 0.24, 1.02, 0.62, 0.07, 0.98, visor, -s * 0.12);
  }
  glow.gem(0, 1.94, 0.46, 0.15, 0.52, visor);
  // Staff with a crescent cradling the soul-light.
  b.block(0.95, 1.8, 0.35, 0.12, 3.4, 0.12, dark);
  for (const s of [-1, 1]) {
    b.loft(0.95, 0.35, 4, [
      [3.3, 0.1, 0.1, bone],
      [3.66, 0.11, 0.1, bone, s * 0.46],
      [4.32, 0, 0, bone, s * 0.28],
    ]);
  }
  const sleeve = new Facets(false);
  sleeve.loft(0, 0, 5, [
    [-1.05, 0.29, 0.29, trim],
    [-0.95, 0.27, 0.27, main],
    [0.05, 0.13, 0.13, dark],
  ]);
  return { body: b, glow, sleeve };
}

/** Squat, round and top-heavy: a powder keg in a kettle hat with a mortar over one
 * shoulder, riding on its own exhaust. */
export function sculptBombardier({ main, dark, trim, visor }: EnemyPalette) {
  const b = new Facets(false),
    glow = new Facets(false);
  b.loft(0, 0, 9, [
    [-0.02, 0.62, 0.62, iron],
    [0.26, 1.02, 0.96, dark],
    [0.5, 1.16, 1.06, main],
    [0.98, 1.22, 1.12, trim],
    [1.14, 1.22, 1.12, main],
    [1.62, 1.04, 0.94, dark],
    [1.96, 0.56, 0.52, dark],
  ]);
  for (const s of [-1, 0, 1]) b.gem(s * 0.62, 1.06, 1.0 + (s ? 0 : 0.14), 0.13, 0.3, iron);
  b.loft(0, 0.06, 8, [
    [1.88, 0.42, 0.42, iron],
    [2.36, 0.46, 0.45, trim],
    [2.4, 1.02, 0.98, main],
    [2.52, 0.92, 0.88, main],
    [2.86, 0.4, 0.4, trim],
    [3.02, 0.14, 0.14, trim],
  ]);
  for (const s of [-1, 1]) glow.gem(s * 0.19, 2.16, 0.46, 0.1, 0.2, visor);
  glow.gem(0, 1.06, 1.16, 0.2, 0.46, visor);
  // Mortar: a breech strapped to the back and a bell mouth that holds the live shell.
  b.loft(0.95, -0.12, 8, [
    [0.72, 0.24, 0.24, iron],
    [0.94, 0.4, 0.4, dark],
    [2.0, 0.36, 0.36, trim, 0, 0.18],
    [2.14, 0.36, 0.36, iron, 0, 0.2],
    [3.0, 0.4, 0.4, trim, 0, 0.4],
    [3.12, 0.54, 0.54, trim, 0, 0.44],
    [3.32, 0.56, 0.56, iron, 0, 0.47],
  ]);
  // Spare shells racked on the far shoulder.
  for (const [x, z, h] of [[-0.78, -0.5, 0.2], [-1.06, 0.02, 0]]) {
    b.loft(x, z, 6, [
      [1.5 + h, 0.24, 0.24, iron],
      [2.24 + h, 0.25, 0.25, trim],
      [2.36 + h, 0.24, 0.24, main],
      [2.82 + h, 0, 0, main],
    ]);
  }
  for (const [x, z] of [[-0.42, 0.1], [0.42, 0.1]]) glow.gem(x, -0.14, z, 0.2, 0.74, visor);
  const sleeve = new Facets(false);
  sleeve.loft(0, 0, 6, [
    [-0.92, 0.24, 0.24, iron],
    [-0.7, 0.3, 0.3, trim],
    [-0.56, 0.24, 0.24, main],
    [0.05, 0.2, 0.2, dark],
  ]);
  return { body: b, glow, sleeve };
}

/** A spiked siege roller. The old upright disc was a sliver from the squad's side of
 * the bridge, so the same wheel is now a drum with a blade at each end. */
export function sculptSawblade({ main, dark, trim, visor }: EnemyPalette, axleY: number) {
  const drum = new Facets(false),
    frame = new Facets(false),
    glow = new Facets(false);
  // Turned upright, then laid along the axle.
  drum.loft(0, 0, 10, [
    [-0.88, 1.02, 1.02, main],
    [-0.42, 1.1, 1.1, dark],
    [-0.28, 1.1, 1.1, main],
    [0.28, 1.1, 1.1, dark],
    [0.42, 1.1, 1.1, main],
    [0.88, 1.02, 1.02, main],
  ]);
  const at = (r: number, a: number, y: number): [number, number, number] => [r * Math.sin(a), y, r * Math.cos(a)];
  for (let row = -1; row <= 1; row++) {
    for (let i = 0; i < 7; i++) {
      const a = ((i + (row ? 0.5 : 0)) * 2 * Math.PI) / 7,
        y = row * 0.56,
        tip = at(1.66, a, y);
      const c = [at(1.02, a - 0.17, y - 0.17), at(1.02, a + 0.17, y - 0.17), at(1.02, a + 0.17, y + 0.17), at(1.02, a - 0.17, y + 0.17)];
      for (let j = 0; j < 4; j++) drum.triangle(c[j], c[(j + 1) % 4], tip, j % 2 ? trim : 0xffffff);
    }
  }
  for (const s of [-1, 1]) {
    drum.loft(0, 0, 14, [
      [s * 0.96 - 0.07, 1.26, 1.26, trim],
      [s * 0.96 + 0.07, 1.26, 1.26, trim],
    ]);
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      drum.triangle(at(1.2, a, s * 0.96), at(1.2, a + 0.4, s * 0.96), at(1.58, a + 0.42, s * 0.96), trim, 1, true);
    }
    drum.loft(0, 0, 8, [
      [s * 1.08 - 0.06, 0.5, 0.5, dark],
      [s * 1.08 + 0.06, 0.4, 0.4, dark],
    ]);
    // Skid frame: raked red plates that read as shoulders either side of the drum.
    frame.loft(s * 1.32, 0, 4, [
      [0, 0.24, 0.8, iron],
      [0.3, 0.2, 0.62, main],
      [axleY + 0.16, 0.2, 0.4, trim],
      [axleY + 0.32, 0.26, 0.44, main],
      [axleY + 0.92, 0, 0, main, s * 0.24],
    ]);
    glow.gem(s * 1.34, axleY + 0.04, 0.32, 0.2, 0.44, visor);
  }
  return { drum, frame, glow };
}
