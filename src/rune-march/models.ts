import type { Outfit } from './appearance.ts';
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

type Point = [number, number, number];
// Rest positions in hero space. A facet is rigidly attached to one joint,
// so even the top-tier gear uses the same skeleton and the same draw call.
export const pivots = {
  body: [0, 0.36, 0],
  hood: [0, 0.91, 0],
  cape: [0, 0.82, 0.15],
  left: [-0.32, 0.78, 0],
  right: [0.32, 0.78, 0],
  elbow: [0.46, 0.51, 0.08],
  bow: [0, 0.8, 0],
  leftHip: [-0.145, 0.36, 0],
  leftKnee: [-0.145, 0.02, 0],
  leftAnkle: [-0.145, -0.32, 0],
  rightHip: [0.145, 0.36, 0],
  rightKnee: [0.145, 0.02, 0],
  rightAnkle: [0.145, -0.32, 0],
} satisfies Record<string, Point>;
export type Joint = keyof typeof pivots;
export const jointNames = Object.keys(pivots) as Joint[];
export const arrowTip: Point = [-0.241, 1.124, -1.32];

// Bake the painted facets once. Bodies, legs and wings can then be animated in batches.
export class Sculpt {
  private parts: T.BufferGeometry[] = [];
  private joints: number[] = [];
  joint: Joint = 'body';
  private rigged: boolean;
  constructor(rigged = false) {
    this.rigged = rigged;
  }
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
    if (this.rigged) this.joints.push(jointNames.indexOf(this.joint));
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
  cone(
    c: number,
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    h: number,
    r = 0,
    t = 0,
    sides = 7,
  ) {
    this.add(new T.CylinderGeometry(top / 2, bottom / 2, 1, sides), c, x, y, z, 1, h, 1, r, t);
  }
  link(c: number, a: Point, b: Point, width: number, end = width) {
    const axis = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
    const shape = new T.CylinderGeometry(end / 2, width / 2, axis.length(), 6);
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()));
    this.add(shape, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1, 1, 1);
  }
  facet(c: number, ...points: number[]) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    this.add(g, c, 0, 0, 0, 1, 1, 1);
  }
  finish() {
    const geo = mergeGeometries(this.parts);
    geo.computeVertexNormals();
    if (this.rigged) {
      const n = geo.attributes.position.count;
      const joint = new Uint8Array(n * 4);
      const weight = new Float32Array(n * 4);
      let vertex = 0;
      for (let i = 0; i < this.parts.length; i++) {
        const end = vertex + this.parts[i].attributes.position.count;
        for (; vertex < end; vertex++) {
          joint[vertex * 4] = this.joints[i];
          weight[vertex * 4] = 1;
        }
      }
      geo.setAttribute('skinIndex', new T.BufferAttribute(joint, 4));
      geo.setAttribute('skinWeight', new T.BufferAttribute(weight, 4));
    }
    for (const p of this.parts) p.dispose();
    return geo;
  }
}

// The hero is rigged. Recruits keep a lightweight instanced mesh.
export function heroModel(leader: boolean, hero: Hero = 'mage', gear: Outfit = {}) {
  const model = pose(leader, hero, gear, false);
  if (leader && hero === 'ranger') {
    // Both poses share vertices. Animate the whole silhouette in one draw
    // call with no per-shot geometry allocation or separate floating props.
    const released = pose(leader, hero, gear, true);
    model.morphAttributes.position = [released.attributes.position];
    model.morphAttributes.normal = [released.attributes.normal];
    released.dispose();
  }
  return model;
}

function pose(leader: boolean, hero: Hero, gear: Outfit, released: boolean) {
  const { armor, head, shoulders, hands, neck, weapon, legs } = gear;
  const m = new Sculpt(leader);
  const archer = hero === 'ranger',
    knight = hero === 'paladin';
  const cloth = archer ? 0x358342 : knight ? 0xbe242b : 0x00988d;
  const cloak = armor?.enamel ?? (leader ? cloth : archer ? 0x175849 : knight ? 0x9b2318 : 0x2563bd);
  const edge = armor?.trim ?? (leader ? leather : brass);
  m.cone(legs?.enamel ?? iron, 0, 0.42, 0, 0.53, 0.37, 0.53);
  m.cone(edge, 0, 0.32, 0, 0.49, 0.48, 0.06);
  m.rock(cloak, 0, 0.68, 0, 0.52, 0.51, 0.38);

  for (const s of [-1, 1]) {
    m.joint = 'cape';
    const hem = s * (armor && armor.tier >= 2 ? 0.42 : 0.33);
    m.facet(
      cloak,
      0,
      0.82,
      0.18,
      hem,
      0.32,
      0.4,
      s * 0.27,
      0.82,
      0.12,
      0,
      0.82,
      0.18,
      0,
      0.26,
      0.45,
      hem,
      0.32,
      0.4,
    );
    m.facet(edge, s * 0.27, 0.82, 0.13, hem, 0.32, 0.41, hem * 0.78, 0.31, 0.43);
    if (leader && !armor) {
      // A stitched chevron gives the moving hem a readable silhouette.
      m.facet(brass, 0, 0.345, 0.429, hem, 0.375, 0.383, 0, 0.3, 0.447);
    }
    if (armor) {
      m.facet(armor.trim, 0, 0.26, 0.46, hem, 0.32, 0.42, 0, 0.34, 0.44);
      if (armor.tier >= 2) m.gem(armor.light, s * 0.215, 0.51, 0.354, 0.085, 0.34, 0.065, -s * 0.34, -0.35);
    }
    if (leader) runningLeg(m, gear, s);
    if (!archer) {
      m.joint = s > 0 ? 'right' : 'left';
      if (leader) {
        const elbow: Point = [s * 0.46, 0.51, 0.08];
        const palm: Point = s < 0 ? [-0.53, 0.59, -0.2] : [0.58, 0.68, -0.086];
        m.link(leather, [s * 0.32, 0.78, 0], elbow, 0.232, 0.192);
        if (s > 0) m.joint = 'elbow';
        m.link(hands?.enamel ?? leather, elbow, palm, 0.201, 0.157);
        m.rock(hands?.trim ?? leather, ...palm, 0.214, 0.2, 0.213);
        if (hands) {
          m.rock(hands.enamel, ...elbow, 0.255, 0.292, 0.273);
          m.cone(hands.trim, s * 0.46, 0.56, 0.08, 0.278, 0.3, 0.083, s * 0.35);
          m.gem(hands.light, s * 0.46, 0.49, 0.206, 0.155, 0.19, 0.08);
        }
      } else m.rock(leather, s * 0.315, 0.59, 0, 0.19, 0.34, 0.18, s * 0.35);
    }
    m.joint = 'body';
    if (shoulders) {
      m.rock(shoulders.trim, s * 0.406, 0.762, 0, 0.48, 0.295, 0.57);
      m.rock(shoulders.enamel, s * 0.417, 0.853, 0, 0.457, 0.34, 0.55);
      m.gem(shoulders.light, s * 0.48, 0.925, 0.115, 0.211, 0.25, 0.25, -s * 0.54);
      if (shoulders.tier >= 2) {
        for (const back of [-1, 1])
          m.gem(
            back > 0 ? shoulders.trim : shoulders.enamel,
            s * 0.556,
            1.019,
            back * 0.108,
            0.192,
            0.568,
            0.245,
            -s * 0.7,
          );
      }
    } else {
      m.rock(leader ? (knight ? iron : cloth) : gold, s * 0.306, 0.788, 0, knight ? 0.4 : 0.32, 0.254, 0.403);
    }
    m.joint = 'hood';
    if (hero === 'mage') {
      m.cone(0xffb26a, s * 0.287, 1.02, 0, 0.14, 0, 0.3, -s * 1.2);
      if (leader) m.rock(0xe4611d, s * 0.235, 0.91, 0.284, 0.139, 0.46, 0.175, -s * 0.34);
    }
  }
  m.joint = 'cape';
  if (neck) {
    m.gem(neck.trim, 0, 0.59, 0.403, 0.366, 0.431, 0.115, 0, -0.4);
    m.gem(neck.enamel, 0, 0.59, 0.452, 0.28, 0.345, 0.123, 0, -0.4);
    m.gem(neck.light, 0, 0.616, 0.493, 0.15, 0.21, 0.115, 0, -0.4);
  } else if (leader) {
    m.gem(armor?.trim ?? gold, 0, 0.554, 0.348, 0.173, 0.264, 0.091, 0, -0.37);
    m.gem(cloak, 0, 0.554, 0.378, 0.096, 0.182, 0.07, 0, -0.37);
  }

  m.joint = 'hood';
  if (head) {
    m.rock(head.enamel, 0, 1.139, 0.022, knight ? 0.82 : 0.703, 0.682, 0.715);
    m.cone(head.trim, 0, 1.184, 0.027, 0.731, 0.681, 0.107);
    m.gem(head.light, 0, 1.266, 0.306, 0.183, 0.265, 0.136);
    for (const s of [-1, 1]) {
      m.gem(head.trim, s * 0.213, 1.379, 0.104, 0.119, 0.316, 0.231, -s * 0.56);
      if (knight) {
        m.gem(head.trim, s * 0.405, 1.483, -0.034, 0.231, 0.752, 0.281, -s * 0.553);
        m.gem(head.light, s * 0.463, 1.392, 0.06, 0.125, 0.528, 0.177, -s * 0.95);
      } else if (head.tier >= 2) {
        m.gem(head.light, s * 0.218, 1.487, 0.049, 0.128, 0.45, 0.188, -s * 0.47);
      }
    }
  }
  const enchanted = weapon && weapon.tier >= 2;
  const reach = weapon ? 1.05 + weapon.level * 0.006 : 0.92;
  if (knight) {
    if (!head) {
      m.rock(leader ? 0xce521c : iron, 0, 1.065, 0, 0.72, 0.592, 0.637);
      m.rock(leader ? 0xff8731 : brass, 0, 1.294, 0.014, 0.431, 0.228, 0.466);
    }
    m.joint = 'left';
    m.rock(armor?.trim ?? leather, -0.558, 0.65, 0.157, 0.464, 0.776, 0.25);
    m.gem(cloak, -0.558, 0.65, 0.305, 0.398, 0.618, 0.115);
    m.joint = 'elbow';
    m.cone(weapon?.enamel ?? leather, 0.625, 0.877, -0.092, 0.094, 0.094, 1.34 * reach, -0.207);
    const y = 1.41 * reach;
    m.box(weapon?.enamel ?? iron, 0.74, y, -0.08, 0.597 * reach, 0.358 * reach, 0.404 * reach, 0.13);
    if (weapon) {
      for (const s of [-1, 1]) {
        m.box(
          weapon.trim,
          0.74 + s * 0.253 * reach,
          y + s * 0.036,
          -0.08,
          0.107,
          0.452 * reach,
          0.476 * reach,
          0.13,
        );
        if (enchanted) m.gem(weapon.light, 0.74 + s * 0.372, y + s * 0.036, -0.08, 0.258, 0.42, 0.391);
      }
      m.gem(weapon.light, 0.74, y + 0.14, 0.104, 0.292, 0.317, 0.263);
    }
  } else if (archer) {
    m.rock(0x713b28, 0, 1.04, -0.047, 0.59, 0.613, 0.59);
    if (!head) {
      m.rock(leader ? 0xe2eeef : 0x654333, 0, 1.196, 0.06, 0.639, 0.47, 0.58);
      for (let i = 0; i < 4; i++)
        m.rock(0xc9cccb, 0.08 * Math.sin(i * 1.34), 1.167 - i * 0.117, 0.328, 0.13, 0.189, 0.133);
    }
    m.joint = 'body';
    m.cone(leather, 0.266, 0.765, 0.303, 0.191, 0.231, 0.742, -0.315);
    if (leader) {
      m.cone(weapon?.trim ?? brass, 0.376, 1.096, 0.303, 0.254, 0.251, 0.068, -0.315);
      m.cone(weapon?.trim ?? brass, 0.17, 0.47, 0.303, 0.209, 0.211, 0.046, -0.315);
    }
    for (const side of [-1, 1]) {
      if (leader) m.link(bone, [0.36, 1.075, 0.318], [0.45 + side * 0.092, 1.341, 0.328], 0.034);
      m.gem(
        weapon?.light ?? 0x9ddc28,
        0.453 + side * 0.087,
        1.331,
        0.326,
        0.101,
        0.305,
        0.112,
        -0.34 - side * 0.32,
      );
    }
    m.joint = 'bow';
    rangerPose(m, gear, leader, released);
  } else {
    if (!head) m.rock(leader ? cloth : cloak, 0, 1.07, 0, 0.63, 0.65, 0.61);
    m.cone(head?.enamel ?? (leader ? cloth : cloak), 0, 1.334, 0.263, 0.439, 0.018, 0.513, 0, 1.2);
    if (head) m.gem(head.light, 0, 1.428, 0.49, 0.153, 0.188, 0.171);
    m.rock(ink, 0, 1.04, -0.19, 0.47, 0.37, 0.28);
    m.joint = 'elbow';
    m.cone(weapon?.enamel ?? leather, 0.585, 0.824, -0.114, 0.085, 0.081, 1.382 * reach, 0, -0.21);
    const y = 1.527 * reach;
    m.cone(weapon?.trim ?? leather, 0.585, y - 0.225, -0.243, 0.092, 0.194, 0.254, 0, -0.21);
    if (weapon) {
      for (const s of [-1, 1])
        m.cone(weapon.trim, 0.585 + s * 0.134, y - 0.074, -0.27, 0.108, 0.01, 0.372, -s * 0.593, -0.21);
      if (enchanted) m.gem(weapon.enamel, 0.371, y + 0.115, -0.3, 0.182, 0.469, 0.219, -0.45);
    }
    m.gem(weapon?.light ?? ice, 0.585, y, -0.295, weapon ? 0.282 : 0.15, weapon ? 0.432 : 0.232, 0.238);
  }
  return m.finish();
}

// The bridge camera looks down the lane from behind. A canted silhouette
// keeps the bow visible ahead of the hood, even with large shoulder plates.
function rangerPose(m: Sculpt, { hands, weapon }: Outfit, leader: boolean, released: boolean) {
  const glove = hands?.enamel ?? leather;
  const trim = weapon?.trim ?? brass;
  const glow = weapon?.light ?? bone;
  const grip: Point = [-0.14, released ? 0.94 : 1.02, released ? -1.02 : -0.94];
  const draw: Point = [released ? -0.11 : 0.105, 1.036, released ? -0.66 : -0.31];
  const left: Point = [-0.39, 0.836, -0.503];
  const right: Point = [released ? 0.472 : 0.611, 0.956, released ? -0.415 : 0.05];
  for (const [elbow, hand, side] of [
    [left, grip, -1],
    [right, draw, 1],
  ] as const) {
    m.link(leather, [side * 0.31, 0.798, 0], elbow, 0.214, 0.166);
    m.link(glove, elbow, hand, hands ? 0.24 : 0.175, 0.141);
    m.rock(glove, ...hand, 0.185, 0.197, 0.192);
    if (hands) {
      m.rock(hands.trim, ...elbow, 0.246, 0.23, 0.249);
      m.gem(hands.light, elbow[0], elbow[1] + 0.099, elbow[2], 0.13, 0.166, 0.18);
    }
  }

  const span = leader ? (weapon ? 1.04 + weapon.level * 0.006 : 0.95) : 0.67;
  for (const side of [-1, 1]) {
    const bend = (u: number, back: number): Point => [
      grip[0] + side * span * u,
      grip[1] + side * span * u * 0.39,
      grip[2] + back * (released ? 0.78 : 1),
    ];
    const base = bend(0.19, -0.021);
    const curve = bend(0.52, 0.038);
    const hook = bend(0.88, 0.327);
    const tip = bend(1, 0.378);
    m.link(leather, grip, base, 0.103);
    m.link(weapon?.enamel ?? 0xb47332, base, curve, weapon ? 0.146 : 0.101, 0.093);
    m.link(trim, curve, hook, 0.097, 0.046);
    m.link(trim, hook, tip, 0.059, 0.027);
    m.link(glow, tip, draw, 0.018);
    if (weapon) {
      m.rock(trim, ...base, 0.129, 0.123, 0.129);
      m.gem(glow, ...curve, 0.174, 0.176, 0.18);
      if (weapon.tier >= 2) {
        m.link(weapon.enamel, hook, bend(1.074, 0.228), 0.115, 0.012);
        m.link(glow, base, bend(0.489, -0.123), 0.09, 0.008);
      }
    }
  }
  if (leader) {
    // A zero-radius cylinder omits its end caps, breaking vertex correspondence.
    m.link(bone, draw, arrowTip, released ? 0.0001 : 0.036);
    const n = released ? 0 : 1;
    m.gem(glow, ...arrowTip, 0.14 * n, 0.107 * n, 0.319 * n, 0, -0.1);
  }
}

export function blade() {
  const m = new Sculpt();
  m.cone(ink, 0, 0, 0, 1.43, 1.43, 0.204, 0, 0, 12);
  m.cone(rust, 0, 0.099, 0, 1.21, 1.21, 0.124, 0, 0, 12);
  m.cone(brass, 0, 0.185, 0, 0.71, 0.48, 0.114);
  m.rock(0xff4b18, 0, 0.25, 0, 0.39, 0.32, 0.39);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const point = (offset: number, r: number, y: number): Point => [
      Math.cos(a + offset) * r,
      y,
      Math.sin(a + offset) * r,
    ];
    const tip = point(0.38, 1.08, 0);
    const ridge = point(0.07, 0.72, 0.151);
    const tail = point(0.37, 0.63, 0.009);
    const root = point(-0.33, 0.62, 0.015);
    m.facet(0xffe6b2, ...tip, ...ridge, ...root);
    m.facet(0xc35727, ...tip, ...ridge, ...tail);
    m.facet(iron, ...tip, ...tail, ...root);
    m.rock(gold, ...point(0.07, 0.49, 0.168), 0.094, 0.094, 0.094);
  }
  return m.finish();
}

function runningLeg(m: Sculpt, { legs, boots }: Outfit, side: number) {
  const x = side * 0.145;
  m.joint = side < 0 ? 'leftHip' : 'rightHip';
  m.cone(legs?.enamel ?? iron, x, 0.19, 0, 0.189, 0.238, 0.37);
  if (legs) {
    m.rock(legs.enamel, x, 0.096, 0, 0.266, 0.305, 0.263);
    m.gem(legs.trim, x, 0.092, 0.114, 0.175, 0.228, 0.091);
    if (legs.tier >= 2) m.gem(legs.light, x + side * 0.092, 0.134, 0.098, 0.088, 0.26, 0.105);
  }
  m.joint = side < 0 ? 'leftKnee' : 'rightKnee';
  m.rock(legs?.trim ?? iron, x, 0.02, 0, 0.212, 0.217, 0.228);
  m.cone(boots?.enamel ?? leather, x, -0.15, 0, 0.157, 0.209, 0.34);
  m.cone(boots?.trim ?? brass, x, -0.086, 0, 0.219, 0.229, 0.058);
  if (boots) m.gem(boots.light, x, -0.169, 0.106, 0.142, 0.198, 0.092);
  m.joint = side < 0 ? 'leftAnkle' : 'rightAnkle';
  m.rock(boots?.enamel ?? 0x553540, x, -0.311, -0.049, 0.241, 0.204, 0.383);
  m.box(boots?.trim ?? ink, x, -0.395, -0.057, 0.213, 0.06, 0.337);
}

export function leg() {
  const m = new Sculpt();
  m.box(iron, 0, -0.112, 0, 0.145, 0.24, 0.16);
  m.rock(0x352638, 0, -0.26, -0.025, 0.2, 0.21, 0.265);
  m.cone(leather, 0, -0.19, 0, 0.197, 0.211, 0.05);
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
  const drake = kind === 'drake' || kind === 'bat' || kind === 'skimmer';
  const big = kind === 'titan' || kind === 'brute' || kind === 'ironback';
  const seer = kind === 'seer' || kind === 'thief';
  if (kind === 'thief') {
    m.cone(0x35104f, 0, 1.823, -0.04, 0.815, 0.25, 0.645, 0, -0.2);
    m.gem(0xfb63ff, 0, 2.272, -0.095, 0.473, 0.64, 0.477);
    m.cone(gold, 0, 1.811, -0.04, 0.553, 0.514, 0.074);
  }
  const skin = kind === 'skimmer' ? 0x319ac4 : drake ? 0xb33e66 : big ? 0xb96142 : seer ? 0xa45bcd : 0x89ad36;
  if (kind === 'ironback') {
    m.cone(0xa96627, 0, 1.45, 0.13, 1.09, 0.84, 0.46);
    m.cone(0xffd863, 0, 1.48, 0.13, 1.115, 1.1, 0.095);
    for (let i = 0; i < 4; i++) m.cone(ink, 0, 1.78, 0.385 - i * 0.23, 0.24, 0, 0.51, 0, -0.3);
  }
  if (kind === 'redcap') {
    m.cone(0xcb1926, 0, 1.726, 0.1, 1.06, 0.38, 0.59, -0.09, -0.19);
    m.cone(0xff492d, 0.13, 2.02, -0.063, 0.48, 0.055, 0.55, -0.76, -0.63);
    m.cone(brass, 0, 1.48, 0.132, 1.074, 1.039, 0.109);
    m.gem(gold, 0.31, 2.173, -0.17, 0.25, 0.28, 0.25);
    m.cone(0xe23128, 0, 0.926, 0.034, 0.945, 0.84, 0.22);
  }
  const armor = kind === 'ironback' ? 0x24425a : kind === 'redcap' ? 0x94202c : big ? 0x4a4159 : 0x512350;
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

// Individual stone sockets, flush with the bridge. The points retract
// after contact and leave a dark inset behind the party.
export function spike() {
  const m = new Sculpt();
  m.box(ink, 0, 0.021, 0, 0.96, 0.042, 1.05);
  m.box(0x943128, 0, 0.047, 0, 0.81, 0.026, 0.91);
  for (const s of [-1, 1]) {
    m.box(0xff6322, 0, 0.071, s * 0.433, 0.89, 0.034, 0.079);
    m.cone(0x431e24, s * 0.13, 0.08, s * 0.173, 0.47, 0.42, 0.099);
    m.cone(s > 0 ? 0xffc073 : 0xff7042, s * 0.13, 0.501, s * 0.173, 0.417, 0, s > 0 ? 0.84 : 1.01, 0, 0, 5);
  }
  return m.finish();
}
