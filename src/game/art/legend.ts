import * as THREE from 'three';
import type { BiomeId } from '../types';
import { Facets, painted } from './facets';
import { HOLIDAY_BOSS } from './holiday';
import { HOLLOW_KING, kingBough, kingCrown, kingTabard } from './hollow';
import { colors as worlds } from './spans';

// The Hollow King keeps the red army's colours, so his armour never sinks into the night.
// The holiday bosses wear holly.
const colors = { ...worlds, hollow: HOLLOW_KING, holiday: HOLIDAY_BOSS };

// Outlines run from the highest pinion down to the trailing edge.
// Sun falcon, lava drake, ice crown, bioluminescent moth, blood wyvern and bronze-spined sail fin.
// The Hollow King has boughs instead (see hollow.ts).
const tips: Record<BiomeId, [number, number][]> = {
  canyon: [
    [2.6, 2.38],
    [2.97, 1.74],
    [3.04, 1.02],
    [2.86, 0.36],
    [2.55, -0.3],
    [2.03, -0.8],
  ],
  magma: [
    [1.28, 2.94],
    [2.62, 2.29],
    [3.22, 1.39],
    [2.55, -0.18],
    [1.75, -1.1],
  ],
  frost: [
    [0.86, 3.17],
    [1.96, 2.44],
    [1.91, 1.3],
    [3.18, 1.26],
    [2.36, 0.25],
    [2.59, -0.6],
    [1.44, -0.87],
  ],
  toxic: [
    [1.31, 2.57],
    [2.37, 2.38],
    [2.77, 1.67],
    [2.31, 0.66],
    [1.45, 0.1],
    [2.47, -0.28],
    [1.98, -1.27],
  ],
  crimson: [
    [1.1, 2.3],
    [2.35, 2.82],
    [3.13, 1.46],
    [2.56, 0.15],
    [2.22, -0.94],
    [1.28, -1.54],
  ],
  hollow: [],
  holiday: [
    [1.02, 2.82],
    [1.96, 2.62],
    [2.3, 1.78],
    [3.02, 1.26],
    [2.5, 0.44],
    [2.72, -0.42],
    [1.72, -0.72],
  ],
  titan: [
    [0.72, 3.06],
    [1.62, 3.12],
    [2.62, 2.5],
    [3.3, 1.34],
    [2.94, -0.12],
    [1.86, -1.3],
  ],
};

function pinion(biome: BiomeId, s: number) {
  const b = new Facets();
  const [dark, stone, light, trim, fire, cloth] = colors[biome];
  const membrane = biome === 'magma' || biome === 'crimson' || biome === 'toxic' || biome === 'titan';
  const outline = tips[biome];
  for (let i = 0; i < outline.length; i++) {
    const [x, y] = outline[i],
      width = membrane ? 0.43 : 0.32;
    const u = 0.78 - 0.05 * i,
      v = 1.31 - i * 0.32;
    const end: [number, number, number] = [s * x, y, -x * 0.25];
    if (membrane && i > 0) {
      const [px, py] = outline[i - 1];
      const notch: [number, number, number] = [s * (px + x) * 0.38, (py + y) * 0.42, -0.74];
      b.triangle([0, 0, -0.3], [s * px, py, -px * 0.25], notch, cloth, 0.62);
      b.triangle([0, 0, -0.3], end, notch, stone);
    }
    b.triangle([0, -0.22, 0], [s * u, v + width, 0.02], end, membrane ? dark : trim);
    b.triangle([0, 0.25, 0], [s * u, v - width, 0.08], end, membrane ? light : stone);
    b.triangle([s * u, v, 0.23], [s * u, v + width, 0.02], end, membrane ? trim : light);
    b.triangle([s * u, v, 0.23], [s * u, v - width, 0.08], end, membrane ? dark : cloth);
    b.triangle([s * u, v, 0.25], [s * u, v + 0.09, 0.23], end, fire);
    if (biome === 'toxic' && (i === 1 || i === 5)) {
      b.gem(s * x * 0.7, y * 0.7, -0.12, 0.29, 0.81, dark);
      b.gem(s * x * 0.7, y * 0.7, 0.01, 0.19, 0.56, fire);
    }
  }
  const wing = painted(biome === 'hollow' ? kingBough(s) : b);
  wing.position.set(0.65 * s, 1.35, -0.64);
  return wing;
}

function carapace(biome: BiomeId, s: number) {
  const b = new Facets();
  const [dark, stone, light, trim, fire] = colors[biome];
  b.loft(0, 0, 6, [
    [-0.67, 0.31, 0.38, dark],
    [-0.23, 0.94, 0.92, trim],
    [-0.08, 0.96, 0.98, stone],
    [0.31, 0.91, 0.93, light],
    [0.59, 0.56, 0.68, trim],
    [0.71, 0.44, 0.46, trim],
  ]);
  b.gem(0, 0.04, 0.91, 0.24, 0.84, dark);
  b.gem(0, 0.04, 1, 0.16, 0.59, fire);
  b.loft(s * 0.42, 0, 5, [
    [0.24, 0.31, 0.39, dark],
    [0.64, 0.24, 0.25, trim, 0.27 * s],
    [1.23, 0, 0, fire, 0.67 * s, 0.16],
  ]);
  return painted(b);
}

export class Legend {
  private wings: ReturnType<typeof painted>[];
  private plates: ReturnType<typeof painted>[];
  private core: ReturnType<typeof painted>;
  private broken = [-1, -1];
  private spread = 0;

  constructor(torso: THREE.Group, biome: BiomeId, commander: boolean) {
    const root = new THREE.Group();
    if (commander) {
      root.scale.setScalar(1 / 3.5);
      root.rotation.y = Math.PI;
      root.position.y = 1.45 / 3.5;
      // Frame the recruit's own visor with a crested diadem and swept cheek guards.
      const crown = new Facets();
      const [dark, stone, light, trim, fire] = colors[biome];
      if (biome === 'hollow') {
        kingCrown(crown, 2.14, 0.08, 0.54);
        kingTabard(crown);
      }
      for (const s of biome === 'hollow' ? [] : [-1, 1]) {
        crown.loft(s * 0.52, 0.12, 6, [
          [1.46, 0, 0, dark, 0, 0.38],
          [1.98, 0.23, 0.46, stone],
          [2.34, 0.28, 0.52, trim],
          [2.46, 0.27, 0.46, light, 0.15 * s],
          [3.22, 0, 0, trim, 0.57 * s, -0.21],
        ]);
        crown.triangle([0, 2.21, 0.8], [s * 0.73, 2.48, 0.58], [s * 0.49, 2.12, 0.64], trim);
        crown.gem(s * 0.49, 2.29, 0.67, 0.088, 0.29, fire);
      }
      if (biome !== 'hollow') {
        crown.gem(0, 2.49, 0.67, 0.23, 1.09, trim);
        crown.gem(0, 2.49, 0.8, 0.136, 0.66, fire);
      }
      root.add(painted(crown));
    }
    torso.add(root);
    this.wings = [pinion(biome, -1), pinion(biome, 1)];
    this.plates = [carapace(biome, -1), carapace(biome, 1)];
    const b = new Facets(),
      fire = colors[biome][4];
    b.gem(0, 0, 0, 0.31, 1.04, fire);
    b.gem(0, 0, 0.18, 0.17, 0.67, 0xfffbe4);
    for (const s of [-1, 1]) {
      b.triangle([0, 0, 0], [s * 0.61, 0.29, -0.21], [s * 0.34, -0.05, -0.09], fire);
      b.triangle([s * 0.42, 0.13, -0.11], [s * 0.34, -0.05, -0.09], [s * 0.95, 0.04, -0.35], fire);
      b.triangle([s * 0.65, 0.085, -0.21], [s * 0.55, 0.04, -0.19], [s * 0.85, -0.39, -0.36], fire);
      b.triangle([0, 0.17, 0], [s * 0.21, 0, 0], [s * 0.44, -0.61, -0.28], fire);
    }
    this.core = painted(b);
    this.core.position.set(0, 1.05, 1.04);
    root.add(...this.wings, ...this.plates, this.core);
    this.update(0, 1, 0);
  }

  update(dt: number, health: number, time: number) {
    const phase = health <= 1 / 3 ? 2 : health <= 2 / 3 ? 1 : 0;
    this.spread += (phase * 0.5 - this.spread) * Math.min(1, dt * 5);
    this.core.visible = phase > 0;
    this.core.scale.setScalar(0.65 + 0.53 * this.spread + 0.09 * Math.sin(time * 12));
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1,
        wing = this.wings[i],
        plate = this.plates[i];
      wing.rotation.y = s * (0.65 - 0.53 * this.spread + 0.11 * Math.sin(time * 3.4));
      wing.rotation.z = s * (-0.17 + 0.38 * this.spread + 0.045 * Math.sin(time * 4));
      wing.scale.setScalar(0.9 + 0.16 * this.spread);
      if (phase > i && this.broken[i] < 0) this.broken[i] = 0;
      const t = this.broken[i] < 0 ? 0 : (this.broken[i] += dt);
      plate.visible = t < 0.94;
      plate.position.set(s * (1.16 + t * 4.4), 1.55 + t * (4 - 11 * t), t * 1.6);
      plate.rotation.set(4 * t, 3 * s * t, -s * t * 6);
    }
  }
}
