import * as THREE from 'three';
import type { BiomeId } from '../types';
import { Facets, noise, painted } from './facets';

// Shadow, middle, light, metal, lamp, fabric
export const colors = {
  canyon: [0x472538, 0xb65a3b, 0xed9356, 0xffbf59, 0x60fff4, 0x06868e],
  magma: [0x17172c, 0x392742, 0x8d454b, 0xf9662b, 0xffdd57, 0xf63412],
  frost: [0x183261, 0x2865a8, 0x76ccf4, 0xd4ffff, 0x80fffd, 0x306ee7],
  toxic: [0x102435, 0x245359, 0x4a8990, 0xd8ae4a, 0xbfff42, 0x62e225],
  crimson: [0x211730, 0x59234b, 0xb53559, 0xffbc4d, 0xffed99, 0xe21d46],
};

function standard(b: Facets, x: number, y: number, z: number, w: number, h: number, cloth: number, trim: number) {
  b.block(x, y, z, w * 2.6, 0.13, 0.16, trim);
  for (const s of [-1, 1]) {
    b.triangle([x, y - h, z + 0.24], [x + s * w, y - h * 0.72, z], [x + s * w, y, z], cloth, 1 + s * 0.22, true);
    b.triangle([x, y - h, z + 0.24], [x + s * w, y, z], [x, y, z + 0.24], cloth, 1 + s * 0.22, true);
    b.triangle(
      [x, y - h * 0.72, z + 0.26],
      [x + s * w * 0.6, y - h * 0.26, z + 0.14],
      [x, y - h * 0.41, z + 0.26],
      trim,
      1,
      true,
    );
  }
}

function watchtower(b: Facets, x: number, z: number, top: number, biome: BiomeId) {
  const [dark, stone, light, trim, fire, cloth] = colors[biome];
  b.loft(x, z, 8, [
    [-17, 2, 2, dark],
    [top - 4, 1.1, 1.1, stone],
    [top - 1, 1.1, 1.1, trim],
    [top - 0.7, 1.5, 1.5, dark],
    [top, 1.5, 1.5, trim],
    [top + 0.16, 1.58, 1.58, light],
  ]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.block(x + 1.05 * Math.sin(a), top - 2.5, z + 1.05 * Math.cos(a), 0.22, 1.65, 0.22, fire);
  }
  b.loft(x, z, 8, [
    [top + 0.15, 1.55, 1.55, cloth],
    [top + 1, 0.88, 0.88, trim],
    [top + 1.14, 0.94, 0.94, stone],
    [top + 3.5, 0.13, 0.13, trim],
    [top + 4.6, 0, 0, trim],
  ]);
  standard(b, x, top - 0.4, z + 1.55, 0.68, 3.8, cloth, trim);
}

/** Towering horned smelter. The spill, vent slits and crown bake into the span. */
function smelter(b: Facets, x: number, z: number, s: number) {
  const iron = 0x212038, steel = 0x434365, gold = 0xe48a41, hot = 0xff4b12, core = 0xffed86;
  b.loft(x,z,8,[
    [-18,2.35,2.58,iron],[-2,1.58,1.85,steel],[-.37,1.74,1.95,gold],
    [-.1,1.86,2.14,iron],[.42,1.85,2.16,steel],[2.88,1.63,1.84,iron],
    [3.35,1.81,2.02,gold],[3.58,1.94,2.17,iron],[4,1.85,2.11,hot],[4.15,1.52,1.82,core],
  ]);
  for (const side of [-1,1]) {
    b.loft(x + side*1.1,z+.94,5,[
      [3.52,.63,.7,steel],[4.43,.45,.5,gold,side*.23],[4.63,.41,.46,iron,side*.31],
      [5.33,.32,.32,steel,side*.45],[6.47,0,0,gold,side*.33],
    ]);
    for (const [w, y, dz, tint] of [[1.15,2.85,1.9,iron],[.92,2.66,1.93,hot],[.68,2.55,1.95,core]]) {
      b.triangle([side*.13+x,2.03,z+dz],[side*w+x,y,z+dz],[side*.85*w+x,1.94,z+dz],tint,1,true);
    }
    b.block(x+side*.94,1.29,z+1.67,.33,1.14,.34,gold,.67);
    b.gem(x+side*.93,.64,z+1.78,.16,.82,core);
  }
  b.gem(x,3.08,z+2,.37,1.21,gold);
  b.gem(x,3.08,z+2.24,.19,.72,core);
  b.block(x,1.04,z+1.97,1.61,1.13,.48,iron);
  b.block(x,.77,z+2.24,1.24,.79,.2,hot);
  for (let i=-2;i<=2;i++) {
    b.block(x+i*.21,1.15,z+2.37,.12,.86,.12,steel);
    b.block(x+i*.21,-7,z+2.36,.23,15.58,.32,i%2 ? 0xff9c11 : core, .76);
  }
  for (let i=0; i<3; i++) b.block(x-s*1.62,1.74,z+i*.49-.48,.16,1.98,.23,hot);
  b.gem(x,5.32,z,.61,2.97,hot,-s*.38);
  b.gem(x,4.84,z+.48,.38,1.86,core,s*.23);
}

function landmark(b: Facets, biome: BiomeId, x: number, z: number, s: number, variant: number) {
  const [dark, stone, light, trim, fire, cloth] = colors[biome];
  if (biome === 'canyon') {
    // Sun temple. A freestanding ring on a stepped sandstone plinth.
    b.block(x, -5.8, z, 3.8, 13, 4.2, stone, 0.65);
    b.block(x, 0.75, z, 3.2, 0.45, 3.3, light);
    b.block(x, 1.15, z, 2.6, 0.38, 2.7, dark, 0.83);
    b.block(x, 1.38, z, 2.4, 0.12, 2.4, trim);
    standard(b, x, 0.75, z + 1.7, 0.82, 4.2, cloth, trim);
    if (variant) {
      b.loft(x, z, 4, [
        [1.4, 1.35, 1.35, stone],
        [5.6, 0.84, 0.84, trim],
        [5.9, 0.92, 0.92, dark],
        [6.1, 0.8, 0.8, trim],
        [7.3, 0, 0, trim],
      ]);
      b.block(x, 3.58, z + 0.8, 0.17, 3.35, 0.13, fire);
    } else {
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8;
        const u = Math.sin(angle),
          v = Math.cos(angle);
        b.block(x + u * 1.52, 3.03 + v * 1.52, z, 0.54, 0.54, 0.48, i % 4 ? trim : fire);
        if (!(i % 4)) b.gem(x + u * 2.06, 3.03 + v * 2.06, z, 0.18, 0.66, trim);
      }
      b.gem(x, 3.03, z, 0.66, 2.1, fire);
    }
  } else if (biome === 'magma') {
    if (variant) return smelter(b, x, z, s);
    // A fractured basalt chimney, with a bright seam and lava spilling over the lip.
    for (let i = -1; i <= 1; i++) {
      const h = i ? 0.6 + i : 3.7 + variant;
      const px = x + s * Math.abs(i) * 1.2;
      b.loft(px, z + i * 2, 6, [
        [-16, 2.2, 2.3, dark],
        [h - 2, 1.4, 1.35, cloth],
        [h - 1.7, 1.4, 1.35, stone],
        [h, 1.55, 1.54, trim],
        [h + 0.14, 1.53, 1.5, fire],
      ]);
      b.block(px - s * 1.23, h - 7, z + i * 2 + 0.68, 0.72, 14, 0.58, cloth);
      b.block(px - s * 1.48, h - 7, z + i * 2 + 0.95, 0.26, 14, 0.18, fire);
      b.gem(px, h + 1.38, z + i * 2, 0.47, 2.45, trim, s * 0.48);
    }
  } else if (biome === 'frost') {
    for (let i = -2; i <= 2; i++) {
      const h = 8.4 - Math.abs(i) * 2.3 + variant;
      const dx = s * (i + 1) * 0.64;
      b.loft(x, z + i, 5, [
        [-8, 1.3, 1.4, dark],
        [-0.7, 1.05, 1.05, stone],
        [h * 0.64, 0.81, 0.86, light, dx],
        [h * 0.82, 0.62, 0.69, trim, dx * 1.2],
        [h, 0, 0, fire, dx * 1.5],
      ]);
    }
  } else if (biome === 'toxic') {
    // Ribbed pressure vessel with exposed luminous coolant.
    b.loft(x, z, 10, [
      [-15, 1.9, 1.9, stone],
      [-1, 1.9, 1.9, trim],
      [-0.6, 2, 2, dark],
      [0, 2, 2, cloth],
      [3, 2, 2, fire],
      [3.4, 2, 2, dark],
      [4, 2, 2, stone],
      [4.8, 1, 1, trim],
      [5, 1, 1, dark],
    ]);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      b.block(x + 2 * Math.sin(a), 1.6, z + 2 * Math.cos(a), 0.34, 5, 0.35, stone);
    }
    for (const j of [-1, 1]) {
      b.block(x + j * 0.55, 5.4, z, 0.6, 2, 0.6, dark);
      b.block(x + j * 0.55, 6.4, z, 0.7, 0.26, 0.7, fire);
    }
    b.block(x - s * 1.8, -1, z, 0.82, 0.82, 13, light);
    for (const j of [-5, -3, 3, 5]) b.block(x - s * 1.8, -1, z + j, 1, 1, 0.42, trim);
  } else {
    watchtower(b, x, z, 2 + variant * 2, biome);
    watchtower(b, x + s * 3, z - 2, 6 + variant * 2, biome);
  }
}

export const SPAN_LENGTH = 26;

/** One opaque draw per span, even for several hundred individually coloured pieces. */
export function buildSpan(biome: BiomeId, edge: number, index: number, length: number, treasury: boolean) {
  const b = new Facets();
  const [dark, stone, light, trim, fire] = colors[biome];
  const pieces: Piece[] = [];
  const rand = noise(1471 + index * 631);
  for (const s of [-1, 1]) {
    // Basalt shelves, distant pinnacles, and small outcrops at different depths.
    for (let i = 0; i < 10; i++) {
      const x = s * (edge + 7 + rand() * 10),
        z = -rand() * length;
      const h = -4 + rand() * 10 + (Math.abs(x) - edge - 7) * 0.8;
      const r = Math.min(3 + rand() * 3, Math.abs(x) - edge - 3);
      b.loft(
        x,
        z,
        6,
        [
          [-19, r * 1.3, r * 1.4, dark],
          [h - 4, r, r, stone],
          [h - 1, r * 0.83, r * 0.93, dark],
          [h - 0.65, r * 0.86, r, light],
          [h, r * 0.78, r * 0.86, biome === 'frost' ? 0xeaffff : light],
        ],
        rand(),
      );
      if (biome === 'frost' || biome === 'canyon') {
        for (let j = 0; j < 3; j++) {
          const px = x + (rand() - 0.5) * r,
            pz = z + (rand() - 0.5) * r;
          const tall = 1.6 + rand() * 3.2;
          if (biome === 'frost') {
            b.loft(px, pz, 5, [
              [h, 1, 1, dark],
              [h + tall * 0.51, 0.42, 0.42, light],
              [h + tall * 0.52, 0.79, 0.79, 0xc2f4ff],
              [h + tall, 0, 0, light],
            ]);
          } else {
            b.block(px, h + tall * 0.45, pz, 0.85, tall, 0.85, stone, 0.72);
            b.block(px, h + tall * 0.95, pz, 0.92, 0.24, 0.92, light);
          }
        }
      }
    }
    for (let j = 0; j < 2; j++) {
      const z = -(5 + 13 * j + rand() * 3);
      if (-z > length) break;
      if (j !== (index + (s > 0 ? 1 : 0)) % 2) {
        // Open stretches reveal the river between the towers.
        for (let i = 0; i < 3; i++) {
          const h = -3 + rand() * 4;
          b.loft(s * (edge + 3.8 + rand() * 2), z + i * 2, 6, [
            [-18, 2, 2, dark],
            [h - 1.3, 1.6, 1.6, stone],
            [h, 1.25, 1.25, light],
          ]);
        }
        continue;
      }
      const x = s * (edge + 3.5 + rand() * 1.8);
      const start = b.vertexCount;
      const variant = (index + (s < 0 ? 1 : 0)) % 2;
      landmark(b, biome, x, z, s, variant);
      if (variant) pieces.push({ start, end: b.vertexCount, x, z, rail: false, time: -1 });
    }
    // Brass-capped parapet stones. Inset lighting is below the players' sightline.
    for (let j = 0; j < length; j += 3.25) {
      const start = b.vertexCount;
      const size = Math.min(3.25, length - j),
        z = -j - size / 2,
        x = (edge + 0.24) * s;
      b.block(x, 0.16, z, 0.7, 0.66, size - 0.03, dark);
      b.block(x, 0.48, z, 0.74, 0.12, size - 0.06, stone);
      b.block(x, 0.56, z, 0.45, 0.07, size - 0.14, light);
      b.block(x, 0.61, z, 0.13, 0.04, size * 0.66, fire);
      if (j % 13 === 0) {
        b.block(x, 0.2, z, 1, 1.38, 1, dark, 0.77);
        b.block(x, 0.87, z, 0.94, 0.16, 0.94, trim);
        b.block(x, 1.02, z, 0.86, 0.21, 0.86, stone, 0.76);
        b.gem(x, 1.37, z, 0.28, 0.72, fire);
      }
      pieces.push({ start, end: b.vertexCount, x, z, rail: true, time: -1 });
    }
    if (treasury && length >= 13) {
      b.block(s * (edge + 0.6), 2, -12, 1, 5, 1, trim);
      for (let i = 0; i <= 12; i++) {
        const a = (i * Math.PI) / 24;
        b.block(s * (edge + 0.6) * Math.cos(a), 4.45 + (edge + 0.6) * Math.sin(a), -12, 0.94, 0.96, 0.95, trim);
      }
    }
  }
  return new LivingSpan(b, pieces);
}

interface Piece {
  start: number;
  end: number;
  x: number;
  z: number;
  rail: boolean;
  time: number;
  flight?: number;
  rest?: Float32Array;
}

/** Animate only the affected vertex ranges. Recycled spans restore their original silhouettes. */
export class LivingSpan extends THREE.Group {
  private vertices: THREE.BufferAttribute;
  constructor(
    b: Facets,
    private pieces: Piece[],
  ) {
    super();
    const mesh = painted(b, false);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.vertices = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.vertices.setUsage(THREE.DynamicDrawUsage);
    this.add(mesh);
  }

  reset() {
    for (const p of this.pieces) {
      p.flight = undefined;
      if (p.time < 0) continue;
      p.time = -1;
      if (p.rest) {
        this.vertices.array.set(p.rest, p.start * 3);
        this.vertices.addUpdateRange(p.start * 3, p.rest.length);
        this.vertices.needsUpdate = true;
      }
    }
  }

  strike(x: number, z: number, heavy: boolean) {
    for (const p of this.pieces) {
      if (
        p.rail &&
        p.time < 0 &&
        Math.abs(p.z + this.position.z - z) < (heavy ? 3.3 : 1.65) &&
        (heavy || Math.abs(x - p.x) < 3.6)
      )
        p.time = 0;
    }
  }

  advance(
    dt: number,
    biome: BiomeId,
    burst: (x: number, y: number, z: number, rail: boolean) => void,
    siege: (x: number, z: number, t: number) => void,
  ) {
    const jet = biome === 'magma' || biome === 'toxic';
    const pos = this.vertices;
    let dirtyMin = Infinity;
    let dirtyMax = 0;
    for (const p of this.pieces) {
      const z = p.z + this.position.z;
      if (!p.rail && p.time < 0 && z >= -42 && z < -20) {
        if (biome === 'crimson' || biome === 'canyon') {
          p.flight = (p.flight ?? 0) + dt;
          if (p.flight < 1) {
            siege(p.x, z, p.flight);
            continue;
          }
        } else if (z < -33) continue;
        p.time = 0;
      }
      if (p.time < 0 || p.time >= 1.8) continue;
      if (p.time === 0) burst(p.x, p.rail ? 0.55 : jet ? 5 : 3.6, z, p.rail);
      p.time += dt;
      if (!p.rail && jet) continue;
      const rest = (p.rest ??= pos.array.slice(p.start * 3, p.end * 3) as Float32Array);
      const t = p.time,
        s = Math.sign(p.x);
      const angle = -s * (p.rail ? t * 4 : Math.min(t * t * 0.69, 1.42));
      const a = Math.cos(angle),
        b = Math.sin(angle);
      const fall = p.rail ? t * (2 - 10 * t) : -11 * t * t;
      const startOff = p.start * 3;
      for (let i = 0, j = startOff; i < rest.length; i += 3, j += 3) {
        const x = rest[i] - p.x,
          y = rest[i + 1];
        pos.array[j] = p.x + x * a - y * b + (p.rail ? s * 3 * t : 0);
        pos.array[j + 1] = x * b + y * a + fall;
      }
      if (startOff < dirtyMin) dirtyMin = startOff;
      if (startOff + rest.length > dirtyMax) dirtyMax = startOff + rest.length;
    }
    if (dirtyMax > dirtyMin) {
      pos.clearUpdateRanges();
      pos.addUpdateRange(dirtyMin, dirtyMax - dirtyMin);
      pos.needsUpdate = true;
    }
  }
}

export function buildCitadel(edge: number, biome: BiomeId) {
  const b = new Facets();
  const [dark, stone, , trim, fire] = colors[biome];
  for (const s of [-1, 1]) {
    watchtower(b, s * (edge + 0.5), 0, 7.5, biome);
    watchtower(b, s * (edge + 3), -4, 11, biome);
    b.block(s * (edge - 1), 2.8, 0, 1, 5.6, 1.8, stone, 1.35);
  }
  b.block(0, 6, 0, edge * 2, 2, 1.8, dark);
  for (const y of [5, 6.9]) b.block(0, y, 0, edge * 2, 0.21, 2, trim);
  for (let x = 0; x < edge - 0.5; x++) {
    for (const s of [-1, 1]) b.block((x + 0.5) * s, 7.36, 0, 0.64, 0.86, 1.6, stone);
  }
  b.gem(0, 6, 1.2, 1, 3.2, trim);
  b.gem(0, 6, 1.65, 0.69, 2, fire);
  b.block(0, 0.06, 1.2, edge * 2 - 0.4, 0.08, 0.8, 0xffdf64);
  const root = new THREE.Group();
  root.add(
    new THREE.Mesh(
      b.geometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.FrontSide, toneMapped: false }),
    ),
  );
  return root;
}
