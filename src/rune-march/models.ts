import type { Slot } from './gear.ts';
import type { Hero } from './heroes.ts';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Foe } from './battle.ts';

const brass = 0xf4a542,
  gold = 0xffdc7b,
  leather = 0x5e3026,
  iron = 0x34415f,
  ink = 0x101323;
const ice = 0x7ffffa,
  bone = 0xffedb3,
  rust = 0xb5432e;

// Bake the painted facets once. Bodies, legs and wings can then be animated in batches.
export class Sculpt {
  private parts: T.BufferGeometry[] = [];
  private add(
    shape: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    tilt = 0,
    turn = 0,
  ) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.scale(w, h, d).rotateX(tilt).rotateZ(roll).rotateY(turn).translate(x, y, z);
    const color = new T.Color(c);
    const colors = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    this.parts.push(g);
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0, t = 0, a = 0) {
    this.add(new T.BoxGeometry(), c, x, y, z, w, h, d, r, t, a);
  }
  gem(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0, t = 0) {
    this.add(new T.OctahedronGeometry(0.5), c, x, y, z, w, h, d, r, t);
  }
  rock(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0, t = 0) {
    this.add(new T.DodecahedronGeometry(0.54), c, x, y, z, w, h, d, r, t);
  }
  cone(c: number, x: number, y: number, z: number, bottom: number, top: number, h: number, r = 0, t = 0, sides = 7) {
    this.add(new T.CylinderGeometry(top / 2, bottom / 2, 1, sides), c, x, y, z, 1, h, 1, r, t);
  }
  facet(c: number, ...points: number[]) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    this.add(g, c, 0, 0, 0, 1, 1, 1);
  }
  finish() {
    const geo = mergeGeometries(this.parts);
    geo.computeVertexNormals();
    for (const p of this.parts) p.dispose();
    return geo;
  }
}

type Outfit = Partial<Record<Slot, number>>;
const inlay = (level: number) => (level >= 12 ? 0xff782d : level >= 8 ? 0xa66aff : level >= 4 ? 0x6fd6ff : gold);
export function heroModel(leader: boolean, hero: Hero = 'mage', gear: Outfit = {}) {
  const { weapon = 0, armor = 0 } = gear;
  const m = new Sculpt();
  const archer = hero === 'ranger',
    knight = hero === 'paladin';
  const cloak = archer
    ? leader
      ? 0x318146
      : 0x175849
    : knight
      ? leader
        ? 0xcb342e
        : 0x9b2318
      : leader
        ? 0x009d91
        : 0x2563bd;
  const metal = armor ? inlay(armor) : iron;
  const crystal = weapon >= 8 ? 0xff74ff : weapon >= 4 ? 0x80e4ff : weapon ? 0xffd969 : ice;
  const trim = leader ? 0x53fbdb : 0x70cdff;
  m.cone(iron, 0, 0.42, 0, 0.53, 0.37, 0.53);
  m.cone(brass, 0, 0.32, 0, 0.49, 0.48, 0.06);
  m.rock(cloak, 0, 0.68, 0, 0.52, 0.51, 0.38);
  // Split, flared cloak with lining and the company's diamond crest.
  for (const s of [-1, 1]) {
    m.facet(
      cloak,
      0,
      0.82,
      0.18,
      s * 0.37,
      0.27,
      0.36,
      s * 0.27,
      0.82,
      0.12,
      0,
      0.82,
      0.18,
      0,
      0.21,
      0.4,
      s * 0.37,
      0.27,
      0.36,
    );
    m.facet(brass, s * 0.27, 0.82, 0.13, s * 0.37, 0.27, 0.37, s * 0.32, 0.31, 0.37);
    m.rock(leather, s * 0.28, 0.59, -0.04, 0.19, 0.34, 0.18, s * 0.35);
    m.rock(gold, s * 0.31, 0.78, 0, 0.38, 0.27, 0.47);
    m.rock(knight ? gold : metal, s * 0.315, 0.83, 0, knight ? 0.51 : 0.335, 0.24, 0.43);
    if (armor) m.gem(metal, s * 0.363, 1.01, 0, 0.195, 0.35, 0.28, -s * 0.37);
    if (gear.shoulders) m.gem(inlay(gear.shoulders), s * 0.49, 0.96, 0.06, 0.26, 0.49, 0.37, -s * 0.64);
    if (gear.hands) m.rock(inlay(gear.hands), s * 0.356, 0.47, -0.06, 0.236, 0.2, 0.246);
    if (gear.head) m.gem(inlay(gear.head), s * 0.17, 1.37, 0.21, 0.135, 0.378, 0.21, -s * 0.46);
    m.gem(brass, s * 0.32, 0.93, 0, 0.18, 0.17, 0.28);
    if (hero === 'mage') m.cone(0xffb26a, s * 0.287, 1.02, 0, 0.14, 0, 0.3, -s * 1.2);
    if (leader && hero === 'mage') m.rock(0xe4611d, s * 0.213, 0.91, 0.158, 0.17, 0.46, 0.235, -s * 0.34);
  }
  if (gear.neck) {
    m.gem(brass, 0, 0.705, 0.32, 0.29, 0.35, 0.09);
    m.gem(inlay(gear.neck), 0, 0.71, 0.36, 0.18, 0.25, 0.09);
  }
  m.gem(trim, 0, 0.55, 0.314, 0.19, 0.32, 0.065, 0, -0.33);
  if (knight) {
    m.rock(iron, 0, 1.065, 0, 0.75, 0.62, 0.64);
    m.cone(gold, 0, 1.1, 0, 0.745, 0.685, 0.117);
    m.rock(0xff461e, 0, 1.356, 0.054, 0.19, 0.39, 0.666);
    for (const sign of [-1, 1]) {
      m.cone(gold, sign * 0.386, 1.304, 0.08, 0.167, 0, 0.544, -sign * 0.69);
      m.cone(bone, sign * 0.43, 1.23, 0.12, 0.085, 0, 0.45, -sign * 1.1);
    }
    m.rock(brass, -0.457, 0.69, 0.19, 0.51, 0.766, 0.22);
    m.gem(cloak, -0.457, 0.69, 0.321, 0.42, 0.655, 0.1);
    m.cone(leather, 0.51, 0.85, -0.05, 0.081, 0.081, 1.3, -0.13);
    m.box(metal, 0.575, 1.39, -0.05, 0.65, 0.354, 0.394, 0.13);
    m.gem(weapon ? crystal : 0xff5111, 0.575, 1.406, 0.17, 0.256, 0.279, 0.092);
    m.box(brass, 0.575, 1.578, -0.05, 0.74, 0.085, 0.415, 0.13);
    return m.finish();
  }
  if (archer) {
    m.rock(0x713b28, 0, 1.04, -0.047, 0.59, 0.613, 0.59);
    m.rock(leader ? 0xe2eeef : 0x654333, 0, 1.196, 0.06, 0.639, 0.47, 0.58);
    for (let i = 0; i < 4; i++)
      m.rock(0xc9cccb, 0.08 * Math.sin(i * 1.34), 1.167 - i * 0.117, 0.328, 0.13, 0.189, 0.133);
    m.cone(leather, -0.25, 0.744, 0.22, 0.21, 0.22, 0.76, 0.298);
    for (const s of [-1, 1]) {
      m.gem(0x9ddc28, -0.35 + s * 0.09, 1.17, 0.26, 0.096, 0.283, 0.1, 0.3 * s);
      m.cone(weapon ? crystal : brass, 0.56, 0.963 + 0.308 * s, -0.101, 0.088, 0.077, 0.737, s * 0.413);
      m.cone(cloak, 0.394, 0.963 + 0.608 * s, -0.101, 0.069, 0.068, 0.32, -s * 0.62);
    }
    m.box(bone, 0.39, 0.977, -0.082, 0.018, 1.53, 0.017);
    return m.finish();
  }
  m.rock(cloak, 0, 1.07, 0, 0.63, 0.65, 0.61);
  m.cone(cloak, 0, 1.29, 0.116, 0.42, 0.023, 0.39, 0, 0.97);
  m.rock(trim, 0, 1.36, 0.25, 0.13, 0.14, 0.15);
  m.rock(ink, 0, 1.04, -0.19, 0.47, 0.37, 0.28);
  m.cone(leather, 0.404, 0.78, -0.12, 0.065, 0.066, 1.19, 0, -0.21);
  m.cone(brass, 0.404, 1.28, -0.23, 0.09, 0.18, 0.25, 0, -0.21);
  for (const s of [-1, 1]) m.cone(gold, 0.404 + s * 0.103, 1.44, -0.27, 0.068, 0.01, 0.27, -s * 0.47, -0.21);
  m.gem(crystal, 0.404, 1.56, -0.3, 0.22, 0.36, 0.22);
  return m.finish();
}

export function leg(gear: Outfit = {}) {
  const m = new Sculpt();
  m.box(gear.legs ? inlay(gear.legs) : iron, 0, -0.112, 0, 0.145, 0.24, 0.16);
  m.rock(gear.boots ? inlay(gear.boots) : 0x352638, 0, -0.26, -0.025, 0.2, 0.21, 0.265);
  m.cone(brass, 0, -0.19, 0, 0.18, 0.19, 0.05);
  return m.finish();
}

function chest(m: Sculpt) {
  m.box(leather, 0, 0.36, 0, 1.28, 0.7, 0.84);
  m.cone(rust, 0, 0.65, 0, 0.85, 0.85, 1.26, Math.PI / 2, 0, 10);
  for (const s of [-1, 1]) {
    m.box(brass, 0, 0.68, s * 0.449, 1.34, 0.12, 0.06);
    m.box(gold, s * 0.489, 0.47, 0, 0.135, 0.82, 0.928);
    m.box(brass, s * 0.489, 0.92, 0, 0.14, 0.18, 0.62);
  }
  m.box(gold, 0, 0.66, 0.46, 0.37, 0.37, 0.08);
  m.gem(ice, 0, 0.73, 0.53, 0.238, 0.36, 0.17);
  m.gem(ice, 0, 1.42, 0, 0.42, 0.67, 0.42);
}

export function monster(kind: Foe) {
  const m = new Sculpt();
  if (kind === 'chest') {
    chest(m);
    return m.finish();
  }
  const drake = kind === 'drake' || kind === 'bat';
  const big = kind === 'titan' || kind === 'brute';
  const seer = kind === 'seer' || kind === 'thief';
  if (kind === 'thief') {
    m.cone(0x35104f, 0, 1.823, -0.04, 0.815, 0.25, 0.645, 0, -0.2);
    m.gem(0xfb63ff, 0, 2.272, -0.095, 0.473, 0.64, 0.477);
    m.cone(gold, 0, 1.811, -0.04, 0.553, 0.514, 0.074);
  }
  const skin = drake ? 0xb33e66 : big ? 0xb96142 : seer ? 0xa45bcd : 0x89ad36;
  const armor = big ? 0x4a4159 : 0x512350;
  m.rock(armor, 0, 0.62, 0, 0.86, 0.79, 0.64);
  m.rock(skin, 0, 0.89, 0.055, 0.68, 0.44, 0.53);
  if (seer) {
    m.cone(0x592396, 0, 0.33, 0, 1, 0.48, 0.9);
    m.cone(gold, 0, 0.02, 0, 0.96, 0.87, 0.09);
    m.cone(0x792c9b, 0, 1.49, -0.18, 0.81, 0, 0.86, 0, -0.74);
  } else if (drake) {
    m.cone(skin, 0, 0.61, -0.66, 0.38, 0.01, 1.49, 0, -1.94);
    m.gem(0xffb04c, 0, 0.36, -1.37, 0.22, 0.38, 0.5);
  } else {
    m.cone(leather, 0, 0.42, 0, 0.66, 0.68, 0.175);
    m.box(brass, 0, 0.43, 0.33, 0.24, 0.15, 0.05);
  }
  m.rock(seer ? ink : skin, 0, 1.19, 0.22, 0.86, 0.77, 0.78);
  m.rock(drake ? skin : armor, 0, 1.415, 0.166, 0.92, 0.486, 0.75);
  m.rock(seer ? ink : skin, 0, 1.035, 0.51, 0.58, 0.36, drake ? 0.57 : 0.33);
  m.box(ink, 0, 0.969, 0.65, 0.42, 0.055, 0.076);
  for (const s of [-1, 1]) {
    if (!drake) {
      m.rock(skin, s * 0.509, 0.625, 0.05, 0.335, 0.662, 0.4, s * 0.39);
      m.rock(armor, s * 0.6, 0.42, 0.18, 0.369, 0.348, 0.45);
      m.rock(big ? brass : rust, s * 0.458, 0.9, 0.0, 0.56, 0.406, 0.59);
      m.rock(armor, s * 0.47, 0.964, 0, 0.53, 0.384, 0.566);
      if (big) {
        m.cone(bone, s * 0.604, 1.15, 0, 0.208, 0, 0.425, -s * 0.74);
        m.gem(0xff7232, s * 0.596, 0.994, 0.213, 0.23, 0.29, 0.23);
      }
      if (seer) m.gem(0xff64ff, s * 0.658, 0.74, 0.388, 0.35, 0.526, 0.35);
    }
    m.cone(seer ? gold : bone, s * 0.16, 1.033, 0.676, 0.087, 0, 0.194, -s * 0.17, 0.15);
    m.cone(kind === 'imp' ? skin : brass, s * 0.461, 1.408, 0.11, 0.272, 0.14, 0.473, -s * 1.15, -0.15);
    m.cone(kind === 'imp' ? skin : bone, s * 0.681, 1.631, 0.07, 0.174, 0, 0.446, -s * 0.319, -0.24);
    m.rock(ink, s * 0.166, 1.271, 0.545, 0.346, 0.205, 0.153, s * 0.285);
    m.gem(seer ? 0xff8fff : 0xffc434, s * 0.161, 1.273, 0.616, 0.248, 0.112, 0.1, s * 0.24);
    m.rock(armor, s * 0.21, 0.306, 0, 0.253, 0.305, 0.37);
  }
  m.gem(seer ? 0xff8fff : 0xff5825, 0, 1.542, 0.483, 0.217, 0.36, 0.162);
  if (big) m.gem(0xff932f, 0, 0.743, 0.373, 0.363, 0.407, 0.18);
  return m.finish();
}

export function wing(side: number) {
  const m = new Sculpt();
  const s = side;
  for (const [x, y, z] of [
    [1.62, 0.68, -0.23],
    [1.39, 0.15, -0.47],
    [1.08, -0.21, -0.69],
    [0.64, -0.36, -0.8],
  ]) {
    m.facet(0x9b2843, 0, 0, 0, s * 0.827, 0.953, -0.3, s * x, y, z);
    m.facet(0xd4535c, s * 0.827, 0.953, -0.3, s * x, y, z, s * (x - 0.216), y + 0.09, z);
    m.facet(0x59224e, s * 0.827, 0.953, -0.3, s * x, y, z, s * (x - 0.047), y, z + 0.059);
  }
  m.cone(0x5e2648, s * 0.411, 0.486, -0.146, 0.159, 0.075, 1.337, -s * 0.705, -0.21);
  m.cone(bone, s * 0.892, 0.99, -0.3, 0.122, 0, 0.33, -s * 0.75);
  return m.finish();
}

export function spike() {
  const m = new Sculpt();
  m.box(0x3d2731, 0, 0.331, 0, 0.56, 0.65, 0.72);
  m.box(0xdf4119, 0, 0.32, 0.368, 0.56, 0.13, 0.078);
  m.cone(0x752721, 0, 0.682, 0, 0.567, 0.521, 0.178);
  m.cone(0xf9ce9d, 0, 1.159, 0, 0.419, 0, 0.935, 0, 0.19, 5);
  m.gem(0xff5a1c, 0, 0.798, 0.269, 0.24, 0.36, 0.14);
  return m.finish();
}
