import { Sculpt } from './models.ts';
import type { Role } from './expedition.ts';

const ink = 0x201427,
  gilt = 0xffb34e,
  ivory = 0xffecc1,
  glow = 0xffef77;
const sides = [-1, 1];
export const roleTint: Record<Role, number> = {
  healer: 0x5bf59d,
  summoner: 0xbc62ff,
  commander: 0xff4924,
  shield: 0x609aff,
  assassin: 0xcb5cbd,
  mimic: 0xf78a33,
  goblin: 0xffc238,
  rare: 0xffe269,
  spider: 0xcd367d,
  cage: 0x7ae6ff,
  web: 0xf5dbff,
  egg: 0xb674ff,
  anchor: 0xffaf42,
};

function eye(m: Sculpt, x: number, y: number, z: number) {
  m.rock(ink, x, y, z, 0.24, 0.18, 0.11);
  m.gem(glow, x, y, z + 0.065, 0.15, 0.11, 0.09);
}

function broodmother(m: Sculpt) {
  m.rock(ink, 0, 0.83, -0.33, 1.53, 1.4, 1.92);
  for (const s of sides) {
    m.rock(0x862658, s * 0.39, 1.16, -0.36, 0.82, 0.77, 1.39, -s * 0.38);
    for (let i = 0; i < 4; i++) {
      const z = 0.75 - i * 0.51;
      const x = s * (1.27 - 0.08 * (i % 2));
      const end = z * 1.75;
      m.link(0xab467a, [s * 0.42, 0.69, z * 0.62], [x, 1.45, z], 0.22, 0.135);
      m.link(ink, [x, 1.45, z], [s * 1.62, 0.12, end], 0.2, 0.045);
      m.rock(gilt, x, 1.45, z, 0.235, 0.28, 0.26);
    }
    m.gem(gilt, s * 0.5, 1.48, -0.41, 0.17, 0.33, 0.47);
    m.gem(ivory, 0.27 * s, 0.27, 1.11, 0.23, 0.65, 0.22, s * -0.31);
  }
  m.rock(0x521637, 0, 0.77, 0.75, 1.1, 0.94, 0.94);
  for (const s of sides) {
    eye(m, 0.21 * s, 0.83, 1.19);
    eye(m, 0.38 * s, 1.02, 1.01);
  }
}

export function trailModel(role: Role) {
  const m = new Sculpt(),
    color = roleTint[role];
  if (role === 'spider') broodmother(m);
  else if (role === 'web' || role === 'egg') {
    m.rock(role === 'web' ? 0x55b5ac : 0x772569, 0, 0.74, 0, 0.86, 1.44, 0.86);
    for (let i = -2; i <= 2; i++) {
      m.link(ivory, [-0.36, 0.68 + i * 0.21, 0.22], [0.36, 0.84 + i * 0.18, 0.29], 0.064);
      m.link(color, [0.36, 0.68 + i * 0.21, 0.22], [-0.36, 0.84 + i * 0.18, 0.29], 0.064);
    }
    if (role === 'web') for (const s of sides) eye(m, s * 0.14, 0.95, 0.42);
    else m.gem(color, 0, 0.85, 0.42, 0.32, 0.66, 0.17);
  } else if (role === 'anchor') {
    m.cone(ink, 0, 0.22, 0, 1.4, 1.23, 0.37);
    m.cone(gilt, 0, 0.41, 0, 1.31, 1.38, 0.09);
    m.gem(color, 0, 1.04, 0, 0.85, 1.52, 0.88);
    for (const s of sides) {
      m.link(gilt, [0, 0.34, 0], [s * 0.63, 1, 0], 0.14, 0.07);
      m.link(gilt, [s * 0.63, 1, 0], [0, 1.87, 0], 0.07, 0.18);
    }
    m.gem(ivory, 0, 1.15, 0.32, 0.27, 0.85, 0.22);
  } else if (role === 'cage') {
    for (const y of [0.13, 1.44]) m.box(0xb57b47, 0, y, 0, 1.44, 0.22, 1.11);
    m.rock(0x278c94, 0, 0.51, 0, 0.76, 0.78, 0.78);
    m.rock(ivory, 0, 0.99, 0, 0.66, 0.59, 0.69);
    m.cone(0x248781, 0, 1.29, 0, 0.82, 0.22, 0.34);
    for (const s of sides) {
      eye(m, s * 0.13, 0.99, 0.33);
      for (const z of sides) m.box(ink, s * 0.59, 0.78, z * 0.43, 0.12, 1.28, 0.13);
      m.box(gilt, s * 0.34, 0.78, 0.46, 0.063, 1.3, 0.074);
    }
    m.gem(color, 0, 0.72, 0.57, 0.37, 0.51, 0.23);
  } else if (role === 'mimic') {
    for (const s of sides) {
      m.box(0x933c17, 0, 0.69 + 0.43 * s, 0, 1.4, 0.44, 0.93, 0, s * -0.22);
      for (const x of sides) m.box(gilt, 0.48 * x, 0.69 + 0.43 * s, 0, 0.1, 0.48, 1.03, 0, s * -0.22);
      for (let i = -2; i <= 2; i++)
        m.cone(ivory, i * 0.23, 0.69 + s * 0.16, 0.41, s > 0 ? 0.02 : 0.18, s < 0 ? 0.02 : 0.18, 0.4);
      eye(m, 0.22 * s, 1.18, 0.49);
    }
    m.rock(0xe73a55, 0, 0.44, 0.59, 0.38, 0.17, 0.75);
  } else if (role === 'rare') {
    m.rock(0xb96920, 0, 0.71, 0, 1.08, 0.93, 1.66);
    m.rock(gilt, 0, 1.07, 0.59, 0.9, 0.9, 0.92);
    for (const s of sides) {
      m.gem(ivory, s * 0.44, 1.47, 0.48, 0.27, 0.85, 0.31, -s * 0.61);
      for (const z of sides) m.link(ink, [s * 0.33, 0.61, z * 0.5], [s * 0.35, 0, z * 0.55], 0.26, 0.15);
      eye(m, s * 0.2, 1.19, 1);
    }
    m.gem(0x71ffe2, 0, 1.53, 0.8, 0.23, 0.5, 0.24);
  } else {
    const hood = role === 'goblin' ? 0x80b337 : role === 'assassin' ? 0x382055 : color;
    m.cone(hood, 0, 0.68, 0, 0.93, 0.56, 1);
    m.cone(gilt, 0, 0.56, 0, 0.885, 0.85, 0.12);
    m.rock(hood, 0, 1.29, 0, 1.05, 0.94, 0.87);
    m.rock(ink, 0, 1.24, 0.28, 0.81, 0.53, 0.39);
    for (const s of sides) {
      eye(m, s * 0.175, 1.25, 0.45);
      m.rock(ink, s * 0.24, 0.17, 0.12, 0.33, 0.33, 0.53);
      m.link(hood, [s * 0.32, 1, 0], [s * 0.57, 0.67, 0.33], 0.27, 0.18);
      if (role === 'goblin') m.gem(hood, 0.6 * s, 1.44, 0, 0.61, 0.4, 0.2, s * 0.6);
    }
    if (role === 'shield') {
      m.box(ink, 0, 0.8, 0.51, 1.42, 1.21, 0.25);
      for (const s of sides) m.box(gilt, 0.61 * s, 0.8, 0.65, 0.1, 1.22, 0.1);
      m.gem(color, 0, 0.88, 0.67, 0.87, 1.2, 0.17);
    } else if (role === 'commander') {
      m.link(gilt, [-0.62, 0.12, 0], [-0.62, 2.65, 0], 0.09);
      m.box(color, -0.13, 2.16, 0, 0.96, 0.72, 0.12);
      m.gem(glow, -0.11, 2.15, 0.11, 0.31, 0.49, 0.1);
    } else if (role === 'goblin') {
      m.rock(0x974624, 0.49, 0.72, -0.31, 0.97, 1.12, 0.89);
      m.rock(gilt, 0.59, 1.23, -0.31, 0.59, 0.29, 0.49);
    } else if (role === 'healer' || role === 'summoner') {
      m.cone(hood, 0, 1.77, 0, 1.2, 0.09, 0.76, -0.27);
      m.link(gilt, [0.55, 0, 0.33], [0.55, 2, 0.33], 0.09);
      if (role === 'healer') {
        m.box(ivory, 0.55, 2, 0.33, 0.52, 0.17, 0.17);
        m.box(ivory, 0.55, 2, 0.33, 0.17, 0.53, 0.17);
      } else m.gem(color, 0.55, 2, 0.33, 0.56, 0.81, 0.53);
    } else for (const s of sides) m.gem(0xd1edff, s * 0.73, 0.9, 0.35, 0.14, 0.84, 0.27, -s * 0.65);
  }
  return m.finish();
}

export function spiritModel(skeleton: boolean) {
  const m = new Sculpt(),
    color = skeleton ? ivory : 0x8afaff;
  m.rock(color, 0, 1.19, 0, 0.78, 0.71, 0.65);
  for (const s of sides) {
    m.rock(ink, s * 0.15, 1.18, -0.28, 0.18, 0.2, 0.1);
    m.link(color, [s * 0.16, 0.46, 0], [s * 0.23, 0.08, 0.09], 0.106);
    m.link(color, [s * 0.27, 0.86, 0], [s * 0.45, 0.97, -0.36], 0.1);
  }
  m.box(ink, 0, 0.69, 0, 0.42, 0.6, 0.4);
  for (let j = 0; j < 3; j++) m.box(color, 0, 0.57 + j * 0.14, 0, 0.62, 0.065, 0.46);
  if (!skeleton) {
    m.cone(0x668fef, 0, 1.53, 0, 1, 0.05, 0.72);
    for (const s of sides) m.link(color, [0.54, 0.86, -0.46], [0.45, 0.86 + s * 0.67, -0.27], 0.095, 0.05);
  }
  return m.finish();
}

// Repeating roadside landmarks use the same 9.36 m span as the bridge rails.
export type Landmark = 'village' | 'vault' | 'spider';
export function landmark(kind: Landmark) {
  const m = new Sculpt();
  if (kind === 'village') {
    m.box(0x784030, 0, 1, 0, 2.97, 3.75, 3.1);
    m.box(0xffb563, 0, 1.55, 0, 3.07, 1.54, 3.17);
    for (const s of sides) {
      m.box(0x48252b, 1.48 * s, 1.27, 1.55, 0.23, 3.05, 0.23);
      m.box(ink, 1.35 * s, 1.74, 1.62, 0.74, 1.18, 0.12);
      for (const floor of [1.51, 1.97]) m.box(glow, 1.35 * s, floor, 1.72, 0.54, 0.34, 0.05);
      for (const z of [-0.7, 0.7]) {
        m.box(ink, s * 1.56, 1.6, z, 0.16, 1.2, 0.95);
        m.box(0xffb338, s * 1.67, 1.59, z, 0.08, 0.93, 0.71);
        m.box(0x4b201d, s * 1.75, 1.59, z, 0.06, 0.08, 0.81);
      }
      for (let i = 0; i < 4; i++) {
        m.box(i % 2 ? 0xae3b2a : 0xd15e28, s * (1.59 - i * 0.45), 2.72 + i * 0.48, 0, 0.79, 0.31, 3.85, -s * 0.85);
      }
    }
    m.box(gilt, 0, 4.45, 0, 0.27, 0.27, 3.97);
    m.box(0x582d2b, 0.73, 3.99, -1, 0.54, 1.86, 0.61);
    m.box(gilt, 0.73, 4.93, -1, 0.74, 0.19, 0.82);
  } else if (kind === 'vault') {
    for (let i = 0; i < 5; i++)
      m.rock(i % 2 ? 0x392443 : 0x523761, 0.49 * Math.cos(i * 2), 0.95 * i - 0.15, 0, 2.32, 2.42, 3.49, i);
    for (const side of sides)
      for (let i = 0; i < 4; i++) {
        m.gem(
          i % 2 ? 0xc579ff : 0x61ddfc,
          side * 1.25,
          1.82 + i * 0.62,
          0.79 + i * 0.16,
          0.79,
          1.94,
          0.89,
          side * 0.5,
        );
      }
  } else {
    // A sagging woven fan along each side of the lair.
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const y = Math.sin(a) * 2.1,
        z = Math.cos(a) * 3.15;
      m.link(0xb690d2, [0, 2.6, 0], [0, 2.6 + y, z], 0.037);
      for (const r of [0.34, 0.65, 1])
        m.link(
          0xedccff,
          [0, 2.6 + y * r, z * r],
          [0, 2.6 + Math.sin(a + Math.PI / 4) * 2.1 * r, Math.cos(a + Math.PI / 4) * 3.15 * r],
          0.022,
        );
    }
    m.rock(0x7b378e, 0, 2.6, 0, 0.65, 0.85, 0.71);
  }
  return m.finish();
}
