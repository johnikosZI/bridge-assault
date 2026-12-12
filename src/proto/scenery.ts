import * as THREE from 'three';
import { Facets, noise, painted } from '../game/art/facets';
import type { Boulder } from './crowd';

const brass = 0xf2ad4b,
  lamp = 0xfff292,
  iron = 0x243041;

function beacon(b: Facets, x: number, z: number, y: number, tint: number) {
  b.loft(x, z, 6, [
    [y, 0.45, 0.45, iron],
    [y + 0.2, 0.37, 0.37, brass],
    [y + 0.27, 0.37, 0.37, iron],
    [y + 1.22, 0.23, 0.23, brass],
    [y + 1.35, 0.38, 0.38, tint],
    [y + 1.85, 0.35, 0.35, brass],
    [y + 1.93, 0.43, 0.43, iron],
    [y + 2.24, 0, 0, brass],
  ]);
  b.gem(x, y + 2.25, z, 0.105, 0.38, tint);
}

// The right track climbs with the drums. Keep the chevrons flat against its surface.
export function foundryRails(edge: number, start: number, far: number, slope: number) {
  const b = new Facets();
  const y = (z: number) => (-z - start) * slope;
  for (let z = -start - 1; z > -far + 3; z -= 3) {
    for (const x of [0.22, edge - 0.22]) {
      const side = x < 1 ? 1 : -1;
      const t = y(z) + 0.045;
      b.block(x, t + 0.1, z, 0.27, 0.19, 0.52, brass);
      b.block(x, t + 0.22, z, 0.18, 0.06, 0.45, lamp);
      const end = x + side * 0.8;
      b.triangle([x, t, z], [x, t + 0.026, z - 0.54], [end, t - 0.012, z + 0.26], brass);
      b.triangle([x, t, z], [end, t - 0.012, z + 0.26], [end, t - 0.036, z + 0.8], brass);
    }
    if ((-z - start - 1) % 12 === 0) {
      beacon(b, edge + 0.44, z, y(z), lamp);
      b.block(-edge + 0.15, 0.09, z, 0.28, 0.18, 1.9, 0x6ceaff);
    }
  }
  // A pair of lifting gantries over the feed lane.
  for (const z of [-26, -49]) {
    const h = y(z);
    for (const x of [0, edge]) {
      b.block(x, h + 2.6, z, 0.45, 5.2, 0.62, iron);
      for (const level of [1, 3.9, 4.6]) b.block(x, h + level, z, 0.53, 0.24, 0.68, brass);
      b.block(x, h + 2.4, z + 0.32, 0.15, 1.85, 0.04, 0xcaff61);
    }
    b.block(edge / 2, h + 5.2, z, edge + 1, 0.64, 0.79, iron);
    b.block(edge / 2, h + 4.93, z + 0.42, edge + 0.7, 0.09, 0.08, brass);
    for (let i = 0; i < 5; i++) b.block(0.4 + i * 0.92, h + 5.26, z + 0.42, 0.54, 0.16, 0.06, lamp);
  }
  return painted(b);
}

export function forestGate() {
  const b = new Facets();
  for (let i = -3; i <= 3; i++) b.block(i * 0.47, 2.5, 0, 0.45, 5, 0.3, i % 2 ? 0x813b27 : 0xa5552a);
  for (const y of [0.4, 2.35, 4.54]) {
    b.block(0, y, 0.18, 3.32, 0.28, 0.18, iron);
    for (const x of [-1.4, -0.85, 0.85, 1.4]) b.gem(x, y, 0.29, 0.07, 0.16, brass);
  }
  b.gem(0, 2.32, 0.34, 0.76, 1.72, brass);
  b.gem(0, 2.32, 0.66, 0.42, 1.16, 0x13cba3);
  return painted(b);
}

// Cull sections behind the army. A whole stretch of trees, masonry, flowers and lamps
// uses one buffer and one material regardless of how many details it contains.
export function forestVerge(road: number, plaza: number, start: number, castle: number, rocks: Boulder[]) {
  const rand = noise(334);
  const root = new THREE.Group();
  const palettes = [
    [0x183d43, 0x206758, 0x439a69],
    [0x174340, 0x408657, 0x92bc54],
    [0x863134, 0xd35324, 0xffae2c],
    [0x234755, 0x247269, 0x54b58a],
  ];
  for (let from = -20; from < castle + 12; from += 30) {
    const b = new Facets();
    for (const side of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const d = from + j * 3;
        const edge = d > start - 3 ? plaza : road;
        const x = (edge + 0.38) * side,
          z = -d;
        b.block(x, 0.11, z, 0.43, 0.32, 2.96, 0x3c5154);
        b.block(x, 0.3, z, 0.43, 0.1, 2.96, 0xa5ac82);
        if (j === 2 || j === 7) beacon(b, x, z, 0.32, lamp);
        for (let i = 0; i < 9; i++) {
          const a = x + side * (0.34 + rand() * 1.9);
          const size = 0.24 + rand() * 0.98;
          b.loft(a, z + rand() * 2 - 1, 5, [
            [0, size, size, 0x16544b],
            [size * 0.63, size * 0.74, size * 0.67, 0x539749],
            [size, 0, 0, 0x94ca54],
          ]);
          if (i % 3 === 0) b.gem(a, size, z, 0.14, 0.36, i === 0 ? 0xff9147 : 0xffdd69);
        }
        for (let k = 0; k < 2; k++) {
          const px = x + side * (1.85 + k * 3.6 + rand() * 2),
            pz = z + rand() * 2;
          const h = 3 + rand() * 3.4 + k * 2;
          const colors = palettes[Math.floor(rand() * palettes.length)];
          b.block(px, 0.8, pz, 0.56, 1.8, 0.55, 0x593527, 0.6);
          for (let tier = 0; tier < 3; tier++) {
            const w = (0.32 - 0.065 * tier) * h,
              y = (0.16 + 0.22 * tier) * h;
            b.loft(
              px,
              pz,
              6,
              [
                [y, w, w, colors[tier]],
                [y + h * 0.38, 0, 0, colors[tier], 0.15 * side],
              ],
              rand(),
            );
          }
        }
        for (let i = 0; i < 5; i++) {
          const lx = x - side * (0.55 + rand() ** 3 * 2.3),
            lz = z + rand() * 2 - 0.8;
          b.triangle(
            [lx, 0.028, lz],
            [lx + rand() * 0.22, 0.029, lz - 0.16],
            [lx - 0.08, 0.03, lz - 0.15],
            i % 2 ? 0xeb9231 : 0xffde72,
          );
        }
      }
      if (from <= castle && from + 30 > castle) {
        b.block(side * 11, 2, -castle, 14, 4, 1.48, 0x4b5557);
        b.block(side * 11, 4, -castle, 14, 0.35, 1.74, 0xb4a47d);
        for (let i = 5; i < 16; i++) b.block(side * i, 4.51, -castle, 0.66, 0.82, 1.32, 0x67716a);
      }
    }
    for (const rock of rocks) {
      if (-rock.z < from || -rock.z >= from + 30) continue;
      const r = rock.r;
      b.loft(rock.x, rock.z, 10, [
        [0.013, r * 1.14, r * 1.04, 0x655040],
        [0.025, r * 1.14, r * 1.04, 0x776044],
      ]);
    }
    root.add(painted(b));
  }
  return root;
}

// Processional courtyard beyond the gatehouse, including the far wall and
// stepped sanctuary. The road used to end in full view of the chase camera.
export function sunCourt() {
  const b = new Facets();
  const jade = 0x087689,
    silk = 0x1ab2be,
    gold = 0xffbf45,
    stone = 0x544456,
    cream = 0xffd182;
  b.block(0, -0.22, -23, 24, 0.46, 46, 0x916256);
  b.block(0, 0.042, -15, 7, 0.04, 30, 0x9d2042);
  for (const s of [-1, 1]) {
    b.block(3.38 * s, 0.07, -15, 0.16, 0.04, 30, gold);
    b.block(10 * s, 2, -19, 1.1, 4, 38, stone);
    b.block(10 * s, 4, -19, 1.34, 0.25, 38, cream);
    for (let i = 0; i < 7; i++) {
      const z = -3 - i * 4.5;
      const x = 8 * s;
      b.block(x, 1.85, z, 0.12, 3.7, 0.12, brass);
      b.gem(x, 3.94, z, 0.19, 0.64, lamp);
      b.block(x, 3.55, z, 1.96, 0.12, 0.12, gold);
      for (const side of [-1, 1]) {
        b.triangle([x, 3.52, z + 0.2], [x + side * 0.85, 3.52, z], [x + side * 0.85, 1.26, z], jade);
        b.triangle([x, 3.52, z + 0.2], [x, 1.92, z + 0.23], [x + side * 0.85, 1.26, z], silk);
      }
      b.gem(x, 2.65, z + 0.28, 0.38, 1.05, gold);
      beacon(b, x - s * 2, z, 0, lamp);
      for (let k = 0; k < 3; k++) b.block(10 * s, 4.46, z - k * 1.5, 0.9, 0.86, 0.82, stone);
      b.gem(s * 3, 0.09, z, 0.28, 0.1, lamp);
    }
  }
  b.block(0, 3, -31, 28, 6, 2, stone);
  for (let i = 0; i < 6; i++) b.block(0, i * 0.33, -25 - i * 0.75, 15 - i * 1.15, 0.4, 8, cream);
  for (let i = -2; i <= 2; i++) {
    const x = i * 4.7,
      y = 11 - 2 * Math.abs(i);
    b.loft(x, -29, 8, [
      [0, 2.34, 2.34, stone],
      [y, 2.34, 2.34, gold],
      [y + 0.35, 2.82, 2.82, jade],
      [y + 0.64, 2.86, 2.86, silk],
      [y + 4.8, 0.28, 0.28, gold],
      [y + 5.48, 0, 0, gold],
    ]);
    b.block(x, y - 1.8, -26.82, 0.73, 2.93, 0.2, jade);
    b.gem(x, y - 1.5, -26.65, 0.3, 1.45, lamp);
  }
  // Sun disc floating above a two-tier altar.
  b.loft(0, -21, 10, [
    [0, 3, 3, stone],
    [0.6, 3, 3, gold],
    [0.77, 2.52, 2.52, jade],
    [1.43, 2.35, 2.35, cream],
    [1.6, 2.42, 2.42, brass],
  ]);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const point = (angle: number, r: number): [number, number, number] => [
      r * Math.sin(angle),
      4.72 + r * Math.cos(angle),
      -21,
    ];
    b.triangle([0, 4.72, -20.45], point(a, 1.8), point(a + 0.262, 1.8), i % 2 ? lamp : cream);
    b.triangle(point(a, 1.94), point(a + 0.26, 1.94), point(a + 0.13, i % 2 ? 2.48 : 3.04), gold);
  }
  return painted(b);
}
