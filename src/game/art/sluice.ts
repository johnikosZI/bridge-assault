import { Facets, painted } from './facets';

const steel = 0x293344,
  brass = 0xe4a44e,
  red = 0xfe4937,
  ice = 0x66ebff,
  amber = 0xffda59;

// All five strips follow the crowd simulation's exact funnel. The rails flare out
// from the two mouth posts to the watchtowers on the far side of the reservoir.
export function fortressBasin(z: number, widthAt: (depth: number) => number) {
  const b = new Facets();
  function strip(d: number, side: number, a: number, c: number, y: number, color: number) {
    const x = widthAt(d),
      next = widthAt(d + 1);
    const u = side * (x + a),
      v = side * (x + c),
      l = side * (next + a),
      r = side * (next + c);
    b.triangle([u, y, z - d], [l, y, z - d - 1], [v, y, z - d], color);
    b.triangle([v, y, z - d], [l, y, z - d - 1], [r, y, z - d - 1], color);
  }
  for (let d = 0; d < 26; d++) {
    const half = widthAt(d),
      next = widthAt(d + 1),
      y = z - d;
    const stone = d % 2 ? 0x544559 : 0x605268;
    b.triangle([-half, 0.3, y], [half, 0.3, y], [-next, 0.3, y - 1], stone);
    b.triangle([half, 0.3, y], [next, 0.3, y - 1], [-next, 0.3, y - 1], stone);
    for (const s of [-1, 1]) {
      strip(d, s, 0, 2.2, 0.31, s < 0 ? 0x145688 : 0x714330);
      for (const i of [0, 2]) strip(d, s, i, i + 0.2, 0.39, d % 4 ? brass : steel);
      strip(d, s, 0.23, 0.32, 0.4, s < 0 ? ice : amber);
      strip(d, s, 1.87, 1.96, 0.4, s < 0 ? ice : amber);
      if (d % 2 === 0) {
        const x = s * (half + 1.1);
        b.triangle([x - 0.38, 0.34, y - 0.5], [x + 0.38, 0.34, y - 0.5], [x, 0.34, y + 0.05], s < 0 ? ice : amber);
      }
    }
  }
  const mouth = widthAt(0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (mouth + 1.05);
      const y = z + 1.7 + i * 2.5;
      b.block(x, 0.04, y, 1.75, 0.04, 0.76, s < 0 ? 0x317db4 : 0xbf6b28);
      b.block(x, 0.068, y, 1.52, 0.022, 0.64, steel);
      b.triangle([x - 0.42, 0.09, y + 0.18], [x + 0.42, 0.09, y + 0.18], [x, 0.09, y - 0.24], s < 0 ? ice : amber);
    }
    for (let d = 0; d <= 24; d += 4) {
      const x = (widthAt(d) + 2.1) * s;
      b.block(x, 0.49, z - d, 0.44, 0.72, 0.58, steel, 0.75);
      b.gem(x, 1, z - d, 0.19, 0.68, s < 0 ? ice : amber);
    }
    for (const offset of [3.3, 8.6]) {
      const x = s * offset;
      b.loft(x, z - 24, 8, [
        [0.25, 1.56, 1.56, steel],
        [4.8, 1.12, 1.12, brass],
        [5, 1.45, 1.45, steel],
        [5.54, 1.45, 1.45, red],
        [7.9, 0, 0, red],
      ]);
      b.block(x, 3.5, z - 22.66, 0.57, 1.7, 0.14, red);
      b.gem(x, 3.7, z - 22.46, 0.21, 0.96, amber);
    }
    const x = s * mouth;
    b.block(x, 1.14, z, 0.33, 2.36, 0.55, steel);
    for (const h of [0.4, 1.87, 2.28]) b.block(x, h, z, 0.44, 0.16, 0.64, brass);
    b.gem(x, 2.64, z, 0.23, 0.8, s < 0 ? ice : amber);
  }
  b.block(0, 1.46, z - 25, 23, 2.92, 1.2, steel);
  for (let i = -11; i <= 11; i++) b.block(i, 3.24, z - 25, 0.63, 0.8, 1.22, 0x635267);
  return painted(b);
}

export function shutter(width: number) {
  const b = new Facets();
  b.block(0, 0.92, 0, width, 1.52, 0.4, steel);
  for (let i = -2; i <= 2; i++) b.block((i * width) / 5, 0.92, 0.22, 0.11, 1.45, 0.1, 0x586685);
  for (const y of [0.25, 1.62]) b.block(0, y, 0.05, width, 0.19, 0.54, brass);
  b.gem(0, 0.95, 0.32, 0.53, 1.4, brass);
  b.gem(0, 0.95, 0.56, 0.28, 0.88, amber);
  return painted(b);
}
