import { Sculpt, crest, membrane } from './models.ts';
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
    m.cone(ink, 0, 0.12, 0, 1.68, 1.59, 0.24, 0, 0, 8);
    m.cone(gilt, 0, 0.25, 0, 1.57, 1.55, 0.08, 0, 0, 8);
    m.rock(0x278c94, 0, 0.61, 0, 0.76, 0.78, 0.78);
    m.rock(ivory, 0, 1, 0, 0.66, 0.59, 0.69);
    m.cone(0x248781, 0, 1.29, 0, 0.82, 0.22, 0.34);
    for (const s of sides) {
      eye(m, s * 0.13, 0.99, 0.33);
      for (const z of sides) {
        m.link(0x435073, [s * 0.53, 0.22, z * 0.47], [s * 0.53, 1.27, z * 0.47], 0.109);
        m.link(gilt, [s * 0.53, 1.27, z * 0.47], [0, 1.76, 0], 0.093);
      }
      m.link(ink, [s * 0.34, 0.22, 0.57], [s * 0.34, 1.31, 0.57], 0.077);
    }
    m.cone(0x704224, 0, 1.34, 0, 1.57, 1.52, 0.12, 0, 0, 8);
    m.cone(gilt, 0, 1.415, 0, 1.54, 1.45, 0.064, 0, 0, 8);
    m.gem(gilt, 0, 1.73, 0, 0.4, 0.51, 0.4);
    m.box(gilt, 0, 0.62, 0.63, 0.49, 0.42, 0.14);
    m.gem(ink, 0, 0.62, 0.71, 0.18, 0.28, 0.09);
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
    m.paint(role === 'shield' ? 4 : 5, 0.71);
    m.cone(gilt, 0, 0.56, 0, 0.885, 0.85, 0.12);
    m.hinge(3, 0, 0.98, 0);
    m.rock(hood, 0, 1.29, 0, 1.05, 0.94, 0.87);
    m.paint(role === 'assassin' ? 7 : 4, 0.31);
    m.rock(ink, 0, 1.24, 0.28, 0.81, 0.53, 0.39);
    for (const s of sides) {
      eye(m, s * 0.175, 1.25, 0.45);
      m.hinge(2 * s, s * 0.24, 0.4, 0);
      m.rock(ink, s * 0.24, 0.17, 0.12, 0.33, 0.33, 0.53);
      m.hinge(s, s * 0.32, 1, 0);
      m.link(hood, [s * 0.32, 1, 0], [s * 0.57, 0.67, 0.33], 0.27, 0.18);
      m.hinge(3, 0, 0.98, 0);
      if (role === 'goblin') m.gem(hood, 0.6 * s, 1.44, 0, 0.61, 0.4, 0.2, s * 0.6);
    }
    m.hinge();
    if (role === 'shield') {
      crest(m, 0, 0.78, 0.61, 1.52, 0x23204c, gilt, color);
    } else if (role === 'commander') {
      m.hinge(-1, -0.32, 1, 0);
      m.link(gilt, [-0.62, 0.12, 0], [-0.62, 2.65, 0], 0.09);
      m.box(color, -0.13, 2.16, 0, 0.96, 0.72, 0.12);
      m.gem(glow, -0.11, 2.15, 0.11, 0.31, 0.49, 0.1);
    } else if (role === 'goblin') {
      m.hinge(3, 0, 0.98, 0);
      m.cone(0x742242, 0, 1.675, -0.05, 1.02, 0.317, 0.425, -0.135, -0.32);
      m.cone(gilt, 0, 1.556, 0, 1.103, 1.096, 0.101);
      m.gem(0xa1b746, 0, 1.212, 0.501, 0.189, 0.267, 0.329, 0, -0.27);
      for (const side of sides) m.gem(ivory, 0.178 * side, 1.024, 0.476, 0.08, 0.22, 0.094);
      m.hinge();
      m.rock(0x974624, 0.49, 0.72, -0.31, 0.97, 1.12, 0.89);
      m.rock(gilt, 0.59, 1.23, -0.31, 0.59, 0.29, 0.49);
    } else if (role === 'healer' || role === 'summoner') {
      m.hinge(3, 0, 0.98, 0);
      m.cone(hood, 0, 1.77, 0, 1.2, 0.09, 0.76, -0.27);
      m.hinge(1, 0.32, 1, 0);
      m.link(gilt, [0.55, 0, 0.33], [0.55, 2, 0.33], 0.09);
      if (role === 'healer') {
        m.box(ivory, 0.55, 2, 0.33, 0.52, 0.17, 0.17);
        m.box(ivory, 0.55, 2, 0.33, 0.17, 0.53, 0.17);
      } else m.gem(color, 0.55, 2, 0.33, 0.56, 0.81, 0.53);
    } else
      for (const s of sides) {
        m.hinge(s, s * 0.32, 1, 0);
        m.gem(0xd1edff, s * 0.73, 0.9, 0.35, 0.14, 0.84, 0.27, -s * 0.65);
      }
  }
  return m.finish();
}

// A hinged loop, tiered brass cap and four ribs around a blue glass core.
export function beacon() {
  const m = new Sculpt();
  m.cone(0x71fffc, 0, 0, 0, 0.59, 0.69, 0.79, 0, 0, 8);
  m.gem(0xf1ffff, 0, 0, 0.26, 0.32, 0.74, 0.28);
  for (const s of sides) {
    for (const z of sides) m.link(ink, [s * 0.21, -0.37, z * 0.21], [s * 0.26, 0.37, z * 0.26], 0.069);
    m.link(gilt, [0, 0.957, 0], [s * 0.19, 0.81, 0], 0.058);
    m.link(gilt, [0, 0.63, 0], [s * 0.19, 0.81, 0], 0.058);
    m.cone(ink, 0, s * 0.39, 0, 0.83, 0.84, 0.118);
    m.cone(gilt, 0, s * 0.33, 0, 0.82, 0.81, 0.06);
  }
  m.cone(0x914124, 0, 0.53, 0, 0.96, 0.21, 0.26, 0, 0, 8);
  m.cone(gilt, 0, -0.51, 0, 0.21, 0.83, 0.15);
  m.gem(ivory, 0, -0.67, 0, 0.17, 0.32, 0.17);
  return m.finish();
}

// Grows from the rail toward the marked spot. The roots are mirrored in
// geometry so both instances can keep positive scales.
export function bramble(side: number) {
  const m = new Sculpt();
  for (let i = 0; i < 7; i++) {
    const p = i / 7;
    const x = side * (1.49 - 1.49 * p);
    const z = -1.93 * (1 - p) + 0.18 * Math.sin(8 * p);
    const q = p + 1 / 7;
    m.link(
      0x538339,
      [x, 0.14, z],
      [side * 1.49 * (1 - q), 0.14, -1.93 * (1 - q) + 0.18 * Math.sin(8 * q)],
      0.119,
      0.114,
    );
    const dir = i % 2 ? side : -side;
    m.gem(i % 2 ? 0xbffc4e : 0x52c961, x + dir * 0.14, 0.24, z, 0.32, 0.64, 0.18, dir * 0.82, 0.92);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    m.gem(i % 2 ? 0xffba24 : ivory, Math.sin(a) * 0.29, 0.18, Math.cos(a) * 0.29, 0.33, 0.19, 0.58, 0, 0);
  }
  m.rock(0xff8521, 0, 0.29, 0, 0.48, 0.39, 0.48);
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
    // A timber pier with a pitched lantern roof and hanging eaves.
    m.box(0x311c28, 0, 0, 0, 1.11, 3.76, 1.12);
    for (const y of [0.64, 1.63, 1.85]) m.box(0x985426, 0, y, 0, 1.34, 0.148, 1.34);
    m.box(0xff9b33, 0, 2.304, 0, 0.931, 0.887, 0.93);
    for (const a of sides) for (const b of sides) m.box(ink, 0.462 * a, 2.34, 0.462 * b, 0.134, 1.02, 0.134);
    m.cone(0x2e243e, 0, 2.86, 0, 2.38, 1.49, 0.31, 0, 0, 4);
    m.cone(0x344987, 0, 3.228, 0, 2.126, 0.456, 0.755, 0, 0, 4);
    m.gem(gilt, 0, 3.65, 0, 0.285, 0.62, 0.285);
  } else if (kind === 'vault') {
    // Narrow clusters clear the sightline down to the forge.
    for (let i = -1; i <= 1; i++) {
      const h = i === 0 ? 1.785 : 1.121;
      m.rock(0x36234e, i * 0.316, 0.434, 0, 0.929, 1.125, 0.947);
      m.gem(i === 0 ? 0x51d5fc : 0x7f5de6, i * 0.422, 1.137, 0.21, h * 0.415, h, h * 0.436, -i * 0.42);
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

// Sculpt the two road spirits once. The phoenix has independently hinged wings.
export function companion(kind: 'phoenix' | 'hart' | 'feather') {
  const m = new Sculpt();
  if (kind === 'feather') {
    for (let k = 0; k < 5; k++) {
      const x = 0.53 + k * 0.145;
      m.link(k % 2 ? 0xffcc40 : 0xff6426, [0, 0, 0], [x, 0.14 + 0.05 * k, 0.59 - k * 0.28], 0.23, 0.045);
      m.gem(0xffec61, x, 0.14 + 0.05 * k, 0.59 - 0.28 * k, 0.37, 0.09, 0.17);
    }
  } else if (kind === 'phoenix') {
    m.rock(0xbd331a, 0, 0, 0, 0.66, 0.64, 1.12);
    m.rock(0xff8c2a, 0, 0.26, 0.42, 0.66, 0.61, 0.74);
    m.gem(0xffdc45, 0, 0.18, 0.86, 0.25, 0.29, 0.49);
    for (let i = -1; i <= 1; i++) {
      m.link(i ? 0xff6f28 : 0xffdc40, [0, 0, -0.32], [i * 0.34, 0.14, -1.42 + Math.abs(i) * 0.3], 0.26, 0.02);
      m.gem(gilt, i * 0.12, 0.61, 0.21, 0.11, 0.49, 0.17, -i * 0.47);
    }
    for (const s of sides) eye(m, s * 0.21, 0.29, 0.64);
  } else {
    m.rock(0x30879b, 0, 0.69, 0, 0.77, 0.79, 1.28);
    m.link(0x82efe3, [0, 0.64, 0.26], [0, 1.22, 0.56], 0.48, 0.37);
    m.rock(0xaafff3, 0, 1.32, 0.56, 0.68, 0.64, 0.83);
    m.gem(0x39739a, 0, 1.17, 0.94, 0.42, 0.32, 0.37);
    m.gem(gilt, 0, 1.49, 0.93, 0.19, 0.37, 0.21);
    for (const s of sides) {
      eye(m, s * 0.19, 1.35, 0.87);
      m.link(ivory, [s * 0.16, 1.57, 0.51], [s * 0.63, 2.09, 0.39], 0.12, 0.041);
      m.link(gilt, [s * 0.4, 1.83, 0.45], [s * 0.29, 2.23, 0.49], 0.1, 0.02);
      m.link(ivory, [s * 0.52, 1.98, 0.44], [s * 0.91, 1.99, 0.32], 0.09, 0.03);
      for (const z of [-0.4, 0.4]) m.link(0x70e6ec, [s * 0.23, 0.65, z], [s * 0.27, 0.05, z], 0.15, 0.09);
    }
  }
  return m.finish();
}

// Saddle at the origin. Each wing pivots around a separate shoulder joint.
export function drake(part: 'body' | 'left' | 'right' | 'egg') {
  const m = new Sculpt();
  const jade = 0x038481,
    mint = 0x3ce6c9,
    deep = 0x10344e;
  if (part === 'egg') {
    m.rock(gilt, 0, 0, 0, 1.18, 1.72, 1.18);
    m.rock(0xfff3aa, 0, 0.25, 0, 1.08, 1.28, 1.08);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * i) / 3;
      m.gem(jade, 0.5 * Math.cos(a), -0.23, 0.5 * Math.sin(a), 0.42, 0.93, 0.42);
    }
    m.cone(deep, 0, -0.53, 0, 1.05, 1.32, 0.28);
    m.cone(gilt, 0, -0.37, 0, 1.37, 1.36, 0.1);
  } else if (part === 'body') {
    m.rock(deep, 0, 0, 0, 1.13, 0.9, 2.68);
    m.rock(jade, 0, 0.14, -0.25, 1.14, 0.89, 2.42);
    m.rock(0x9d4125, 0, 0.41, 0.04, 0.96, 0.44, 0.88);
    m.link(jade, [0, 0.14, -0.89], [0, 0.48, -1.66], 0.8, 0.5);
    m.rock(mint, 0, 0.5, -1.81, 0.97, 0.74, 1.12);
    m.rock(jade, 0, 0.34, -2.23, 0.69, 0.42, 0.78);
    m.link(deep, [0, 0, 0.49], [0, -0.14, 1.5], 0.86, 0.32);
    m.link(jade, [0, -0.14, 1.46], [0.31, 0.07, 2.26], 0.37, 0.04);
    m.gem(gilt, 0.31, 0.07, 2.26, 0.48, 0.29, 0.58);
    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        m.gem(
          i % 2 ? mint : jade,
          s * (0.439 - 0.042 * i),
          0.341 - i * 0.047,
          0.33 + 0.298 * i,
          0.387,
          0.274,
          0.635,
          s * 0.324,
          -0.37,
        );
      }
      m.link(gilt, [s * 0.42, 0.471, 0.32], [s * 0.41, 0.476, -0.239], 0.109);
      m.link(gilt, [s * 0.26, 0.68, -1.94], [s * 0.63, 1.18, -1.27], 0.28, 0.02);
      m.gem(glow, s * 0.37, 0.59, -2.02, 0.24, 0.23, 0.29);
      m.link(deep, [s * 0.39, 0, 0.48], [s * 0.49, -0.38, 0.84], 0.28, 0.17);
      m.gem(gilt, s * 0.49, -0.33, 0.91, 0.28, 0.24, 0.39);
    }
    for (let i = 0; i < 5; i++) m.gem(gilt, 0, 0.48 - 0.12 * i, 0.55 + i * 0.23, 0.24, 0.45, 0.22);
  } else {
    const s = part === 'left' ? -1 : 1;
    const wrist: [number, number, number] = [s * 1.34, 0.54, -1.02];
    m.link(deep, [0, 0, 0], wrist, 0.27, 0.16);
    m.link(gilt, wrist, [s * 1.596, 0.838, -1.496], 0.2, 0.015);
    const edge: [number, number, number][] = [
      [s * 2.83, 0.77, -0.548],
      [s * 2.27, 0.47, -0.137],
      [s * 2.523, 0.28, 0.733],
      [s * 1.726, 0.202, 0.388],
      [s * 1.586, 0.12, 1.353],
      [s * 0.966, 0.087, 0.837],
      [s * 0.63, 0, 1.504],
      [0, 0, 0.47],
      [0, 0, 0],
    ];
    membrane(m, wrist, edge, [0x07517b, 0x049f9b, 0x58ead2], deep);
    m.link(gilt, wrist, [s * 2.83, 0.77, -0.548], 0.136, 0.028);
    m.rock(deep, ...wrist, 0.39, 0.35, 0.37);
    m.gem(gilt, s * 1.35, 0.729, -1.029, 0.302, 0.204, 0.5);
    for (let i = 0; i < 7; i += 2) {
      const [x, y, z] = edge[i];
      m.link(ivory, [x, y, z], [x + s * 0.125, y - 0.04, z + 0.16], 0.082, 0.002);
    }
  }
  return m.finish();
}

export function mothWing(side: number) {
  const m = new Sculpt();
  const s = side;
  for (const k of [1, -1]) {
    const x = k === 1 ? 0.87 : 0.62;
    const y = k === 1 ? 0.55 : -0.44;
    const tip: [number, number, number] = [s * x * 1.48, y * 1.52, 0.13];
    m.facet(ink, 0, 0, 0, s * x * 0.61, y * 1.42, 0, ...tip, 0, 0, 0, ...tip, s * x * 1.26, y * 0.11, 0);
    m.facet(
      gilt,
      0,
      0,
      0.04,
      s * x * 0.66,
      y * 1.33,
      0.04,
      ...tip,
      0,
      0,
      0.04,
      ...tip,
      s * x * 1.15,
      y * 0.19,
      0.04,
    );
    m.link(gilt, [0, 0, 0], tip, 0.1, 0.024);
    m.rock(0x482537, s * x, y * 0.69, 0.11, 0.42, 0.39, 0.05);
    m.gem(0x5fffee, s * x, y * 0.69, 0.16, 0.26, 0.31, 0.1);
    m.rock(ivory, s * x * 0.47, y * 0.69, 0.13, 0.19, 0.16, 0.1);
  }
  return m.finish();
}

// The same object travels from the breakout to the guardian's last spell.
// Model it facing the player so its silhouette survives a small phone screen.
export function relicModel(realm: number) {
  const m = new Sculpt();
  const wheel = (n: number, place: (x: number, y: number, i: number) => void) => {
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      place(Math.sin(a), Math.cos(a), i);
    }
  };
  if (realm === 0) {
    m.rock(0x963a14, 0, -0.13, 0, 1.02, 1.18, 1.02);
    m.cone(0x52230d, 0, 0.23, 0, 1.36, 0.66, 0.41);
    m.cone(gilt, 0, 0.085, 0, 1.33, 1.36, 0.1);
    m.link(ink, [0, 0.37, 0], [0.17, 0.78, 0], 0.14, 0.09);
    for (const s of sides) m.gem(s === 1 ? 0x75f958 : 0x359232, 0.42 * s, 0.54, 0.16, 0.96, 0.48, 0.49, 0.48 * s);
    m.gem(glow, 0, -0.21, 0.55, 0.29, 0.48, 0.21);
  } else if (realm === 1) {
    wheel(6, (x, y) => {
      m.link(0x49c9ff, [0, 0, 0], [x * 0.9, y * 0.9, 0], 0.21, 0.11);
      for (const s of sides)
        m.link(ivory, [x * 0.45, y * 0.45, 0], [x * 0.68 + y * s * 0.22, y * 0.68 - x * s * 0.22, 0], 0.13, 0.066);
    });
    m.gem(0x4477fa, 0, 0, 0.07, 0.83, 0.93, 0.79);
    m.gem(0xabfeff, 0, 0, 0.39, 0.53, 0.66, 0.49);
  } else if (realm === 2) {
    m.rock(0x67152b, 0, -0.19, 0, 1.33, 1.24, 1.34);
    for (let k = -1; k <= 1; k++) {
      m.gem(0xf7480d, k * 0.32, 0.26, 0.32, 0.54, 1.51 - Math.abs(k) * 0.43, 0.66, -k * 0.24);
      m.gem(0xffab0c, k * 0.26, -0.014, 0.58, 0.41, 1.11 - Math.abs(k) * 0.44, 0.35);
    }
    m.rock(0xfff5ba, 0, -0.26, 0.73, 0.39, 0.51, 0.36);
  } else if (realm === 3) {
    m.rock(ink, 0, 0, 0, 1.07, 1.31, 1.1);
    m.cone(gilt, 0, -0.22, 0, 0.92, 1.09, 0.24);
    m.rock(0xffad14, 0, 0.2, 0.19, 1.05, 0.73, 0.92);
    for (const s of sides) {
      m.gem(0xb3f5ff, s * 0.66, 0.27, -0.21, 0.66, 1.32, 0.48, -s * 0.81);
      eye(m, s * 0.22, 0.21, 0.59);
    }
    m.cone(gilt, 0, -0.61, 0, 0.03, 0.45, 0.45);
  } else if (realm === 4) {
    for (const [z, size, tint] of [
      [0, 1.65, 0x6d3212],
      [0.18, 1.54, gilt],
      [0.31, 1.29, ink],
    ]) {
      m.cone(tint, 0, 0, z, size, size, 0.24, 0, Math.PI / 2, 16);
    }
    wheel(12, (x, y) => m.box(ivory, 0.54 * x, 0.54 * y, 0.46, 0.095, 0.095, 0.07));
    m.link(gilt, [0, 0, 0.47], [-0.28, 0.19, 0.47], 0.14);
    m.link(gilt, [0, 0, 0.47], [0.21, 0.42, 0.47], 0.12);
    m.rock(0xff5243, 0, 0, 0.51, 0.21, 0.21, 0.22);
  } else if (realm === 5) {
    wheel(10, (x, y) => m.gem(0x2683b9, x * 0.59, y * 0.59, -0.12, 0.49, 0.57, 0.54));
    m.rock(0x81fcf4, 0, 0, 0, 1.28, 1.28, 1.28);
    m.rock(ivory, -0.19, 0.23, 0.46, 0.51, 0.49, 0.26);
  } else if (realm === 6) {
    wheel(5, (x, y) => m.link(0xffcd47, [0, 0, 0], [x * 0.97, y * 0.97, 0], 0.83, 0.03));
    m.gem(ivory, 0, 0, 0.34, 0.68, 0.87, 0.59);
  } else {
    wheel(12, (x, y, i) =>
      m.link(i % 2 ? gilt : 0xff600d, [x * 0.56, y * 0.56, 0], [x * 0.96, y * 0.96, 0], 0.34, 0.04),
    );
    m.rock(ink, 0, 0, 0, 1.44, 1.44, 1.44);
    m.rock(0xffedaa, 0, 0, 0.56, 1.11, 0.64, 0.23);
    m.rock(0xe8382b, 0, 0, 0.68, 0.48, 0.58, 0.24);
    m.gem(ink, 0, 0, 0.79, 0.16, 0.47, 0.15);
  }
  return m.finish();
}

// A gilded cloud cutter with twin rotors. Cloth is built from separate
// gores so the envelope keeps its stripes while the ship banks.
export function skyCutter() {
  const m = new Sculpt();
  const red = 0xbb2444,
    deep = 0x451029,
    keel = 0x552744;
  for (let i = -5; i <= 5; i++) {
    const r = Math.sqrt(1 - (i / 5.65) ** 2);
    m.cone(i % 2 ? red : ivory, i * 0.365, 2.76, 0, 2.17 * r, 2.17 * r, 0.38, Math.PI / 2, 0, 12);
    if (Math.abs(i) === 3) m.cone(gilt, i * 0.365, 2.76, 0, 2.24 * r, 2.24 * r, 0.12, Math.PI / 2, 0, 12);
  }
  m.rock(deep, 0, 2.72, 0.94, 1.48, 1.52, 0.56);
  m.rock(ivory, 0, 2.84, 1.22, 0.91, 0.81, 0.4);
  m.box(ivory, 0, 2.55, 1.23, 0.48, 0.35, 0.31);
  for (const s of sides) {
    m.rock(ink, 0.174 * s, 2.83, 1.416, 0.22, 0.24, 0.103, 0.3 * s);
    m.link(ivory, [-0.56, 2.22 + s * 0.23, 1.25], [0.56, 2.22 - s * 0.23, 1.25], 0.09);
    m.cone(gilt, 2.12 * s, 2.76, 0, 0.9, 0.19, 0.42, (-s * Math.PI) / 2);
    m.link(gilt, [0.76 * s, 0.68, 0.42], [1.32 * s, 2.65, 0.43], 0.09);
    m.link(ink, [1.22 * s, 0.68, -0.3], [1.36 * s, 2.61, -0.38], 0.09);
    m.link(gilt, [1.04 * s, 0.49, 0], [1.95 * s, 0.93, 0], 0.14);
    m.rock(keel, 1.95 * s, 0.95, 0, 0.84, 0.76, 0.86);
    m.cone(gilt, 1.95 * s, 0.95, 0.49, 0.52, 0.23, 0.74, 0, Math.PI / 2);
  }
  for (let i = 0; i < 4; i++) m.box(i === 3 ? gilt : keel, 0, i * 0.23, 0, 1.49 + i * 0.5, 0.25, 1.26 + i * 0.11);
  for (let i = -2; i <= 2; i++) m.rock(glow, i * 0.43, 0.42, 0.77, 0.19, 0.19, 0.12);
  m.cone(ink, 0, 0.73, 0.74, 0.64, 0.71, 1.42, 0, Math.PI / 2);
  m.cone(gilt, 0, 0.73, 1.38, 0.77, 0.73, 0.13, 0, Math.PI / 2);
  m.rock(red, 0, 0.73, 1.45, 0.53, 0.53, 0.27);
  return m.finish();
}

export function frostSnare() {
  const m = new Sculpt();
  for (const s of sides) {
    m.link(0x324a71, [s * 1.32, 0.064, -0.692], [-s * 1.32, 0.064, 0.692], 0.149);
    for (const z of sides) {
      m.rock(gilt, s * 1.318, 0.12, z * 0.692, 0.337, 0.19, 0.352);
      m.gem(0x86f2ff, s * 1.318, 0.286, z * 0.692, 0.221, 0.543, 0.242, s * 0.355);
    }
    m.link(0x51cbff, [s * 1.334, 0.127, -0.7], [s * 1.334, 0.127, 0.7], 0.072);
  }
  m.cone(0x253e6b, 0, 0.096, 0, 1.178, 0.78, 0.193, 0, 0, 6);
  m.cone(gilt, 0, 0.18, 0, 0.816, 0.865, 0.078, 0, 0, 6);
  m.gem(0xa1ffff, 0, 0.265, 0, 0.594, 0.342, 0.784);
  return m.finish();
}
