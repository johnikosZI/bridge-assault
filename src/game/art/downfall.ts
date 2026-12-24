import type { Group } from 'three';
import type { BiomeId } from '../types';
import { Facets, painted } from './facets';
import { sculptGiftBox } from './holiday';
import { sculptCoffin } from './hollow';
import { titanDownfall } from './titan';

const palettes: Record<BiomeId, [number, number]> = {
  canyon: [0xf39b42, 0xffef91],
  magma: [0xff4118, 0xffc736],
  frost: [0x2caafa, 0xc2ffff],
  toxic: [0x50db74, 0xd8ff51],
  crimson: [0xff274b, 0xffcd60],
  hollow: [0x6fe8b4, 0xe4fff0],
  titan: [0x38bdb4, 0xffc878],
  holiday: [0xe8364b, 0xffe08a],
};

// Both parts are baked when the boss spawns. The killing blow only changes
// transforms, and the normal enemy teardown owns the buffers and materials.
function sculpt(world: BiomeId) {
  const base = new Facets(), crown = new Facets();
  const [mid, light] = palettes[world];
  if (world === 'titan') titanDownfall(base, crown, mid, light);
  else if (world === 'crimson') {
    // A tall velvet throne pivoting on its rear feet. The diadem tumbles free.
    base.block(0, 2.72, -0.92, 3.3, 5.3, 0.38, 0x641833, 1.13);
    base.block(0, 2.95, -0.69, 2.96, 4.87, 0.2, 0xb8203a);
    base.block(0, 0.48, 0, 3.86, 0.93, 2.26, 0x471b35);
    for (const s of [-1, 1]) {
      base.block(s * 1.75, 2.78, -0.78, 0.29, 5.52, 0.51, 0xe18b31);
      base.gem(s * 1.75, 5.66, -0.78, 0.33, 1.4, light);
      base.block(s * 1.71, 1.29, 0.32, 0.48, 1.04, 2, 0x962034);
      base.block(s * 1.71, 1.88, 0.32, 0.55, 0.16, 2.14, light);
      base.gem(s * 1.71, 1.91, 1.28, 0.24, 0.62, mid);
    }
    crown.block(0, 0, 0, 2.85, 0.29, 0.44, light);
    for (let i = -2; i <= 2; i++) {
      crown.gem(i * 0.66, 0.34, 0, 0.37, i === 0 ? 1.98 : 1.38, light, 0.16 * i);
      crown.gem(i * 0.66, 0.32, 0.24, 0.16, 0.53, mid);
    }
  } else if (world === 'hollow') {
    sculptCoffin(base, crown);
  } else if (world === 'holiday') {
    sculptGiftBox(base, crown);
  } else {
    if (world === 'magma') {
      base.loft(0, 0, 16, [
        [0.03, 2.76, 2.76, 0x351326], [0.24, 2.58, 2.58, mid],
        [0.3, 2.25, 2.25, light], [0.33, 1.8, 1.8, 0xff8614],
        [0.35, 1.02, 1.02, 0xffed7c],
      ]);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, x = Math.cos(a), z = Math.sin(a);
      const h = 0.7 + (i * 7 % 11) / 21;
      if (world === 'frost') {
        base.loft(x * 1.26, z * 1.26, 5, [
          [0.03, 0.51, 0.56, 0x397bd6], [2.8 * h, 0.66, 0.62, 0x71dafa],
          [4.85 * h, 0, 0, light, x * 0.78, z * 0.78],
        ]);
        crown.gem(2 * x, 4.8 * (h - 0.8), 2 * z, 0.32, h * 1.66, i % 2 ? light : mid, x * 0.85);
      } else if (world === 'magma') {
        base.gem(2.52 * x, 0.19, 2.52 * z, 0.38, h, 0x441f30);
        crown.loft(2 * x, 2 * z, 5, [
          [0.17, 0.31, 0.31, mid], [h, 0.2, 0.21, light, 0.31 * x, 0.31 * z],
          [h * 2.58, 0, 0, light, 0.59 * x, 0.59 * z],
        ]);
        crown.gem(x * 2.72, h * 3.2, z * 2.72, 0.14, 0.52, light);
      } else if (world === 'toxic') {
        // Scythe-like leaves close in around the boss and expel spores.
        base.loft(2 * x, 2 * z, 4, [
          [0, 0.34, 0.34, 0x163943], [1.38 * h, 0.58, 0.58, mid, 0.7 * x, 0.7 * z],
          [4.2 * h, 0, 0, light, -1.26 * x, -1.26 * z],
        ]);
        crown.gem(x * 2.39, 3.6 * (h - 0.8), z * 2.39, 0.29, 0.64, i % 2 ? light : mid);
      } else {
        // Sunburst between a circle of broken sandstone pillars.
        base.loft(2 * x, 2 * z, 5, [
          [0, 0.47, 0.47, 0x94412d], [1.2 * h, 0.39, 0.39, mid, 0.3 * x, 0.3 * z],
          [1.34 * h, 0.36, 0.36, light, 0.39 * x, 0.39 * z],
        ]);
        crown.triangle([z * 0.42, -x * 0.42, -0.94], [-z * 0.42, x * 0.42, -0.94], [4 * h * x, 4 * h * z, -1.2], light);
        crown.gem(2.68 * x, 2.68 * z, -1.16, 0.21, 0.52, mid, 0.32 * x);
      }
    }
  }
  return [painted(base), painted(crown)] as const;
}

const ramp = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));

export class Downfall {
  readonly colors;
  private readonly base;
  private readonly crown;
  private readonly size;

  constructor(readonly world: BiomeId, root: Group, private readonly body: Group, private readonly scale: number) {
    this.colors = palettes[world];
    [this.base, this.crown] = sculpt(world);
    this.size = body.scale.x;
    this.base.visible = this.crown.visible = false;
    root.add(this.base, this.crown);
  }

  update(p: number, reduced: boolean) {
    // Hold one recognisable pose, without spinning, shaking or abrupt jumps.
    if (reduced) p = 0.44;
    const s = this.scale;
    const grow = ramp(p, 0, 0.39), release = ramp(p, 0.54, 1);
    const { body, base, crown } = this;
    base.visible = crown.visible = true;
    base.scale.set(s, s * grow, s);
    crown.scale.setScalar(s * grow);
    switch (this.world) {
      case 'frost':
        base.scale.y *= 1 - ramp(p, 0.53, 0.67);
        base.visible = p < 0.67;
        body.visible = p < 0.56;
        crown.visible = p >= 0.51;
        crown.position.y = s * (2.2 + 6 * release * (1 - release));
        crown.scale.set(s * (0.69 + 1.67 * release), s, s * (0.69 + 1.67 * release));
        crown.rotation.y = 0.77 * release;
        break;
      case 'magma':
        base.scale.setScalar(s * grow);
        body.position.y = -6.5 * s * ramp(p, 0.14, 0.94) ** 1.45;
        body.rotation.x = -0.4 * p;
        crown.scale.set(s * grow, s * grow * (0.51 + 0.94 * Math.sin(p * Math.PI) ** 4), s * grow);
        crown.rotation.y = p * 0.48;
        break;
      case 'crimson': {
        const fall = ramp(p, 0.36, 0.93) ** 2;
        base.rotation.x = -1.42 * fall;
        body.rotation.x = -1.42 * fall;
        body.position.y = s * grow * (0.72 - fall * 0.35);
        crown.position.set(2.4 * s * fall, s * (5.5 * grow + 1.32 * Math.sin(fall * Math.PI) - 5 * fall), s * (fall - 0.78));
        crown.rotation.z = -3.78 * fall;
        break;
      }
      case 'toxic':
        base.rotation.y = 1.9 * p;
        base.scale.multiplyScalar(1 - release);
        body.rotation.y = 5 * p * p;
        body.scale.setScalar(this.size * (1 - p * p));
        crown.rotation.y = -2.68 * p;
        crown.position.y = 4.61 * p * s;
        break;
      case 'hollow': {
        // The coffin rises behind him, draws him in, and the lid slides home before it sinks.
        const shut = ramp(p, 0.46, 0.7), sink = ramp(p, 0.78, 1) ** 1.6 * 7.6 * s;
        const inside = ramp(p, 0.16, 0.42);
        base.scale.setScalar(s);
        crown.scale.setScalar(s);
        base.position.set(0, -7.4 * s * (1 - ramp(p, 0, 0.3)) - sink, -0.9 * s);
        crown.visible = p >= 0.4;
        crown.position.set(5.2 * s * (1 - shut) ** 2, 0.06 * s - sink, 0.1 * s);
        crown.rotation.z = -0.36 * (1 - shut);
        body.scale.setScalar(this.size * (1 - 0.34 * inside));
        body.position.set(0, 0.5 * s * inside, -0.85 * s * inside);
        body.visible = shut < 1;
        break;
      }
      case 'holiday': {
        // Gift-wrapped: the box climbs around it, the lid drops on, and the parcel shrinks away.
        const lid = ramp(p, 0.36, 0.58), away = ramp(p, 0.74, 1) ** 2, left = 1 - 0.94 * away;
        base.scale.set(s * left, s * ramp(p, 0, 0.32) * left, s * left);
        crown.scale.setScalar(s * left);
        crown.visible = p >= 0.3;
        crown.position.y = s * (5.2 + 6.5 * (1 - lid) ** 2) * left;
        crown.rotation.y = 0.8 * (1 - lid);
        body.scale.setScalar(this.size * (1 - 0.3 * ramp(p, 0.1, 0.5)));
        body.visible = lid < 1;
        break;
      }
      case 'titan': {
        // The chain drops over its shoulders, goes taut, and the breakers close where it stood.
        const haul = ramp(p, 0.46, 0.96) ** 1.6;
        base.scale.set(s * (1 - 0.34 * haul), s * grow * (1 - ramp(p, 0.8, 1) * 0.7), s * (1 - 0.34 * haul));
        base.rotation.y = 0.9 * p;
        body.position.y = -5.6 * s * haul;
        body.rotation.z = 0.16 * Math.sin(haul * Math.PI);
        crown.scale.setScalar(s);
        crown.position.y = s * (1.7 + 5.2 * (1 - ramp(p, 0.08, 0.42)) ** 2 - 5.6 * haul);
        crown.rotation.y = -1.3 * (1 - grow);
        break;
      }
      case 'canyon':
        body.position.y = 3.2 * p * p * s;
        body.rotation.z = p * 0.54;
        base.scale.y *= 1 - release;
        crown.position.y = (2.13 + p * 1.73) * s;
        crown.rotation.z = p * 0.89;
        break;
    }
  }
}
