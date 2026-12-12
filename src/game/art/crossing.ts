import * as THREE from 'three';
import { FORK, type Side } from '../fork';
import { Facets, painted } from './facets';

/** Two disjoint road surfaces. Keep the original texture coordinates at both joins. */
export function splitDeck(width: number, from: number, to: number) {
  const { start, end, gapRadius, taper } = FORK;
  const positions: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const sections = [
    [from, 0],
    [start, 0],
    [start + taper, gapRadius],
    [end - taper, gapRadius],
    [end, 0],
    [to, 0],
  ];
  for (const side of [-1, 1]) {
    for (const [z, gap] of sections) {
      const i = positions.length / 3;
      for (const x of side < 0 ? [-width / 2, -gap] : [gap, width / 2]) {
        positions.push(x, 0.6, (from + to) / 2 - z);
        uv.push(x / width + 0.5, (z - from) / (to - from));
      }
      if (z > from) index.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  deck.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  deck.setIndex(index);
  deck.computeVertexNormals();
  return deck;
}

/** Riveted cutaway walls, guide lights and red/gold or turquoise approach marks in one draw. */
export function drawFork(guarded: Side) {
  const b = new Facets();
  const { start, end, taper, gapRadius: r, track } = FORK;
  const dark = 0x19162b,
    bronze = 0xb66a33;
  for (const s of [-1, 1]) {
    const hot = s === guarded;
    const lamp = hot ? 0xffc335 : 0x49f5e3,
      trim = hot ? 0xeb4719 : 0x197ca9;
    const cuts = [
      [start, 0],
      [start + taper, r],
      [end - taper, r],
      [end, 0],
    ];
    for (let i = 1; i < cuts.length; i++) {
      const [z, a] = cuts[i - 1],
        [next, c] = cuts[i];
      for (const [u, v, color] of [
        [-3, -0.65, dark],
        [-0.65, -0.42, bronze],
        [-0.42, 0.09, dark],
        [0.09, 0.16, lamp],
      ]) {
        b.triangle([s * a, u, -z], [s * c, u, -next], [s * c, v, -next], color);
        b.triangle([s * a, u, -z], [s * a, v, -z], [s * c, v, -next], color);
      }
      for (const [offset, width, y, color] of [
        [0, 0.24, 0.16, dark],
        [0.05, 0.09, 0.17, lamp],
      ]) {
        const x = s * (a + offset),
          nx = s * (c + offset),
          w = s * width;
        b.triangle([x, y, -z], [x + w, y, -z], [nx, y, -next], color);
        b.triangle([nx, y, -next], [nx + w, y, -next], [x + w, y, -z], color);
      }
    }
    for (let z = start + taper; z <= end - taper; z += 4.5) {
      b.loft(s * r, -z, 6, [
        [-4, 0.44, 0.54, dark],
        [-0.4, 0.32, 0.34, bronze],
        [0.02, 0.28, 0.3, dark],
        [0.32, 0.24, 0.27, trim],
        [0.43, 0.27, 0.29, lamp],
        [0.62, 0.17, 0.21, bronze],
        [0.76, 0, 0, lamp],
      ]);
    }
    for (let i = 0; i < 6; i++) {
      const z = -start + 13 - i * 2.25;
      const x = s * (track - Math.max(0, 3 - i) * 0.57);
      for (const wing of [-1, 1]) {
        const dx = 0.82 * wing;
        b.triangle([x, 0.04, z - 0.7], [x, 0.04, z + 0.03], [x + dx, 0.04, z + 0.1], lamp);
        b.triangle([x, 0.04, z + 0.03], [x + dx, 0.04, z + 0.1], [x + dx, 0.04, z + 0.48], trim);
      }
    }
  }
  return painted(b);
}

/** Black iron foundry press with a glowing furnace, fluted vents and an inset warning rune. */
export function furnace(width: number) {
  const b = new Facets();
  const iron = 0x271d36,
    steel = 0x55445a,
    copper = 0xce6037,
    fire = 0xff480c,
    core = 0xffe375;
  b.block(0, 0.23, 0, width, 0.46, 1.86, iron, 0.93);
  b.block(0, 0.49, 0, width * 0.94, 0.11, 1.8, copper);
  b.block(0, 0.97, 0, width * 0.84, 0.9, 1.4, steel, 0.92);
  b.block(0, 1.02, 0.71, width * 0.64, 0.63, 0.08, fire);
  for (let i = -3; i <= 3; i++) {
    b.block(i * width * 0.088, 0.96, 0.77, width * 0.049, 0.53, 0.07, core);
    b.block(i * width * 0.088, 1.23, 0.78, width * 0.049, 0.27, 0.08, fire, 0.1);
  }
  for (const side of [-1, 1]) {
    const x = side * width * 0.35;
    b.loft(x, 0.14, 6, [
      [0.5, 0.48, 0.67, iron],
      [0.82, 0.42, 0.58, copper],
      [0.91, 0.43, 0.61, steel],
      [1.65, 0.38, 0.5, iron],
      [1.77, 0.46, 0.6, copper],
      [1.9, 0.48, 0.61, iron],
      [2.01, 0.35, 0.44, fire],
      [2.17, 0.27, 0.34, core],
      [2.46, 0, 0, core, 0.06 * side],
    ]);
    b.block(x, 1.25, 0.73, 0.13, 0.64, 0.08, fire);
  }
  b.block(0, 1.48, 0, width * 0.68, 0.24, 1.7, iron);
  b.block(0, 1.64, 0, width * 0.64, 0.09, 1.6, copper);
  b.loft(0, 0, 6, [
    [1.68, 0.85, 0.8, steel],
    [1.89, 0.68, 0.63, iron],
    [2.05, 0.69, 0.65, fire],
    [2.09, 0.54, 0.54, core],
  ]);
  b.gem(0, 2.5, 0, 0.29, 0.98, fire, 0.15);
  b.gem(-0.07, 2.38, 0.21, 0.17, 0.69, core, -0.1);
  b.triangle([-0.55, 1.34, 0.91], [0.55, 1.34, 0.91], [0, 2.27, 0.91], iron);
  b.triangle([-0.4, 1.41, 0.92], [0.4, 1.41, 0.92], [0, 2.1, 0.92], core);
  b.block(0, 1.78, 0.93, 0.09, 0.3, 0.04, iron);
  b.block(0, 1.53, 0.93, 0.1, 0.1, 0.04, iron);
  return painted(b);
}

export function treasureChest(color: number) {
  const root = new THREE.Group();
  const base = new Facets(),
    top = new Facets(),
    contents = new Facets();
  const iron = 0x171629,
    gold = 0xffc24c,
    bright = 0xffed97;
  base.block(0, 0.55, 0, 2.72, 1.02, 1.62, iron);
  for (let i = 0; i < 3; i++) base.block(0, 0.34 + 0.24 * i, 0, 2.75, 0.19, 1.64, 0x98372a);
  for (const y of [0.16, 1]) base.block(0, y, 0, 2.82, 0.15, 1.74, gold);
  base.block(0, 1.09, 0, 2.6, 0.08, 1.51, color);
  for (const x of [-1.14, 1.14]) {
    base.block(x, 0.59, 0, 0.25, 1.09, 1.81, gold);
    for (const y of [0.32, 0.85]) base.gem(x, y, 0.91, 0.07, 0.17, bright);
  }
  for (let i = 0; i < 4; i++) {
    const d = 1.73 - 0.085 * i * i;
    top.block(0, 0.1 + i * 0.16, 0.83, 2.78, 0.18, d, i % 2 ? 0x8d302a : 0xb5472f);
    for (const x of [-1.14, 1.14]) top.block(x, 0.1 + i * 0.16, 0.83, 0.25, 0.21, d + 0.05, gold);
  }
  top.block(0, 0.03, 1.76, 0.61, 0.63, 0.15, iron);
  top.block(0, 0.03, 1.86, 0.5, 0.54, 0.11, gold);
  top.gem(0, 0.04, 1.96, 0.21, 0.46, color);
  for (const x of [-0.57, 0, 0.57]) {
    contents.loft(x, 0, 8, [
      [-0.48, 0.24, 0.24, iron],
      [-0.36, 0.25, 0.25, gold],
      [0.21, 0.23, 0.23, bright],
      [0.29, 0.22, 0.22, color],
      [0.74, 0, 0, bright],
    ]);
  }
  const lid = painted(top),
    ammo = painted(contents);
  lid.position.set(0, 1.08, -0.83);
  ammo.position.y = 0.5;
  ammo.visible = false;
  root.add(painted(base), lid, ammo);
  return { root, lid, ammo };
}
