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
  hem: [0, 0.49, 0.38],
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
  private surfaces = new Map<T.BufferGeometry, { tile: number; strength: number; stitches?: number[] }>();
  private hinges = new Map<T.BufferGeometry, [number, number, number, number]>();
  private pivot?: [number, number, number, number];

  // The atlas is arranged in three rows of heraldry, armor, and hides.
  // Map a complete motif across the last piece in its rest pose.
  paint(tile: number, strength = 0.8, stitches?: number[]) {
    this.surfaces.set(this.parts[this.parts.length - 1], { tile, strength, stitches });
  }

  // Signed by side. The instanced rig in regalia.ts uses 1 for arms,
  // 2 for legs, 3 for heads, 4 for wings, and 5 for fronds and tentacles.
  hinge(joint = 0, x = 0, y = 0, z = 0) {
    this.pivot = joint ? [x, y, z, joint] : undefined;
  }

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
    // Paint a cool shadow under each plate and a warm edge along its crest.
    // Bake it before skinning so the highlight stays on the moving surface.
    const pos = g.getAttribute('position');
    const span = Math.max(0.001, Math.abs(w) + Math.abs(h));
    for (let i = 0; i < pos.count; i++) {
      const edge = Math.max(-0.5, Math.min(0.5, (1.48 * (pos.getY(i) - y) - 0.52 * (pos.getX(i) - x)) / span));
      const value = 0.88 + 1.09 * edge;
      const shine = Math.max(0, edge - 0.25) * 0.49;
      colors[i * 3] = color.r * value + shine;
      colors[i * 3 + 1] = color.g * value + shine * 0.84;
      colors[i * 3 + 2] = color.b * (value - edge * 0.32) + shine * 0.54;
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    this.parts.push(g);
    if (this.pivot) this.hinges.set(g, this.pivot);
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
  mantle(hero: Hero, width: number, tint: number, dyed: boolean) {
    this.joint = 'cape';
    const points: number[] = [],
      tex: number[] = [];
    // Flare out from the collar. A scalloped lower edge is skinned to
    // the trailing joint, with a gradual blend above the waist.
    const stitch = (i: number, j: number) => {
      const u = i / 10,
        v = j / 5;
      const side = 2 * u - 1;
      const fold = Math.cos(6 * Math.PI * u);
      points.push(
        side * (0.24 + v * (width - 0.24)),
        0.85 - v * (0.727 - 0.115 * Math.abs(side) + 0.031 * fold),
        0.214 + v * 0.4 - 0.069 * side * side + 0.039 * fold,
      );
      tex.push(u, 1 - v);
    };
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 5; j++) {
        stitch(i, j);
        stitch(i, j + 1);
        stitch(i + 1, j);
        stitch(i + 1, j);
        stitch(i, j + 1);
        stitch(i + 1, j + 1);
      }
    this.facet(tint, ...points);
    this.paint(hero === 'mage' ? 0 : hero === 'ranger' ? 1 : 2, dyed ? 0.58 : 0.95, tex);
  }
  finish() {
    const geo = mergeGeometries(this.parts);
    geo.computeVertexNormals();
    const positions = geo.attributes.position;
    if (this.surfaces.size || this.hinges.size) {
      const pigment = new T.BufferAttribute(new Float32Array(positions.count * 3), 3);
      const hinge = this.hinges.size ? new T.BufferAttribute(new Float32Array(positions.count * 4), 4) : undefined;
      let offset = 0;
      for (const part of this.parts) {
        const surface = this.surfaces.get(part);
        const pivot = this.hinges.get(part);
        const count = part.attributes.position.count;
        if (surface) {
          const { tile, strength } = surface;
          part.computeBoundingBox();
          const { min, max } = part.boundingBox!;
          const stitches = surface.stitches;
          const height = Math.max(0.001, max.y - min.y + max.z - min.z);
          for (let i = 0; i < count; i++) {
            const n = offset + i;
            const u = stitches ? stitches[i * 2] : (positions.getX(n) - min.x) / Math.max(0.001, max.x - min.x);
            const v = stitches
              ? stitches[i * 2 + 1]
              : (positions.getY(n) - min.y + max.z - positions.getZ(n)) / height;
            // Inset the swatch to avoid bleeding from adjacent mip levels.
            pigment.setXYZ(
              n,
              ((tile % 3) + 0.065 + u * 0.87) / 3,
              (2 - Math.floor(tile / 3) + 0.065 + v * 0.87) / 3,
              strength,
            );
          }
        }
        if (pivot && hinge) for (let i = 0; i < count; i++) hinge.setXYZW(offset + i, ...pivot);
        offset += count;
      }
      geo.setAttribute('pigment', pigment);
      if (hinge) geo.setAttribute('hinge', hinge);
    }
    if (this.rigged) {
      const n = geo.attributes.position.count;
      const joint = new Uint8Array(n * 4);
      const weight = new Float32Array(n * 4);
      const cape = jointNames.indexOf('cape'),
        hem = jointNames.indexOf('hem');
      let vertex = 0;
      for (let i = 0; i < this.parts.length; i++) {
        const end = vertex + this.parts[i].attributes.position.count;
        for (; vertex < end; vertex++) {
          joint[vertex * 4] = this.joints[i];
          weight[vertex * 4] = 1;
          if (this.joints[i] === cape) {
            const trail = 1 - T.MathUtils.smoothstep(positions.getY(vertex), 0.18, 0.59);
            joint[vertex * 4 + 1] = hem;
            weight[vertex * 4] = 1 - trail;
            weight[vertex * 4 + 1] = trail;
          }
        }
      }
      geo.setAttribute('skinIndex', new T.BufferAttribute(joint, 4));
      geo.setAttribute('skinWeight', new T.BufferAttribute(weight, 4));
    }
    for (const p of this.parts) p.dispose();
    return geo;
  }
}

// Layer each half around a raised spine so light moves across the enamel
// as the shield arm turns. All pieces belong to the current joint.
export function crest(
  m: Sculpt,
  x: number,
  y: number,
  z: number,
  size: number,
  enamel: number,
  trim: number,
  jewel: number,
) {
  const point = (a: number, b: number, c: number): Point => [x + a * size, y + b * size, z + c * size];
  for (const s of [-1, 1]) {
    const rim = [
      [0, 0.56],
      [0.18, 0.39],
      [0.43, 0.45],
      [0.36, -0.1],
      [0, -0.54],
    ];
    for (let i = 1; i < rim.length; i++) {
      const [a, b] = rim[i - 1],
        [c, d] = rim[i];
      const p = point(s * a, b, 0),
        q = point(s * c, d, 0);
      const u = point(s * a * 0.8, b * 0.8, 0.05),
        v = point(s * c * 0.8, d * 0.8, 0.05);
      m.facet(i === 4 ? brass : trim, ...p, ...q, ...v, ...p, ...v, ...u);
      m.facet(enamel, ...u, ...v, ...point(0, 0.05, 0.146));
      const back = point(s * a, b, -0.082);
      m.facet(iron, ...p, ...back, ...q, ...q, ...back, ...point(s * c, d, -0.082));
    }
    m.facet(trim, ...point(0, 0.08, 0.167), ...point(0.31 * s, 0.29, 0.094), ...point(0.23 * s, 0.085, 0.112));
    m.gem(gold, ...point(s * 0.336, 0.33, 0.052), size * 0.086, size * 0.11, size * 0.089);
  }
  m.gem(trim, ...point(0, -0.015, 0.14), size * 0.315, size * 0.78, size * 0.16);
  m.gem(jewel, ...point(0, 0.065, 0.22), size * 0.192, size * 0.347, size * 0.12);
}

export function lineShield() {
  const m = new Sculpt();
  crest(m, 0, 0, 0, 1, 0x144779, 0xffdb79, ice);
  return m.finish();
}

export function hammer() {
  const m = new Sculpt();
  m.cone(leather, 0, -0.12, 0, 0.067, 0.076, 0.53);
  m.gem(gold, 0, -0.37, 0, 0.16, 0.18, 0.16);
  m.box(iron, 0, 0.14, 0, 0.51, 0.26, 0.28);
  for (const s of [-1, 1]) m.box(gold, s * 0.208, 0.14, 0, 0.117, 0.31, 0.33);
  m.gem(bone, 0, 0.14, 0.14, 0.21, 0.25, 0.11);
  return m.finish();
}

export function arrow() {
  const m = new Sculpt();
  m.box(bone, 0, 0, 0, 0.055, 0.055, 1.08);
  m.gem(gold, 0, 0, -0.46, 0.25, 0.14, 0.45);
  for (const s of [-1, 1]) m.facet(0x56ffe0, 0, 0, 0.134, 0, 0, 0.48, s * 0.156, 0, 0.594);
  return m.finish();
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
  const cloth = archer ? 0x20834e : knight ? 0xb22436 : 0x1753a9;
  const cloak = armor?.enamel ?? (leader ? cloth : archer ? 0x175849 : knight ? 0x9b2318 : 0x2563bd);
  const edge = armor?.trim ?? (leader ? leather : brass);
  m.cone(legs?.enamel ?? iron, 0, 0.42, 0, 0.53, 0.37, 0.53);
  m.cone(edge, 0, 0.32, 0, 0.49, 0.48, 0.06);
  m.rock(cloak, 0, 0.68, 0, 0.52, 0.51, 0.38);

  const width = leader ? (armor && armor.tier >= 2 ? 0.51 : 0.45) : 0.36;
  if (leader) m.mantle(hero, width, cloak, !!armor);
  for (const s of [-1, 1]) {
    m.joint = 'cape';
    const thread = armor?.trim ?? gold;
    if (leader) {
      const corner: Point = [s * width, 0.269, 0.584];
      m.link(thread, [s * 0.24, 0.85, 0.184], corner, 0.034, 0.047);
      m.link(thread, corner, [0, 0.154, 0.575], 0.046, 0.028);
      if (armor) m.gem(armor.light, s * width, 0.26, 0.598, 0.086, 0.155, 0.092);
      runningLeg(m, gear, s);
    } else {
      // Recruits can be less than 15 pixels across. Keep a quiet folded
      // mantle here so only the captain has full heraldry.
      m.facet(
        cloak,
        0,
        0.81,
        0.23,
        s * 0.23,
        0.8,
        0.14,
        s * width,
        0.14,
        0.39,
        0,
        0.81,
        0.23,
        s * width,
        0.14,
        0.39,
        0,
        0.05,
        0.49,
      );
      m.facet(brass, 0, 0.05, 0.5, s * width, 0.14, 0.4, 0, 0.11, 0.47);
    }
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
      m.paint(4, 0.52);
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
      const plate = knight ? iron : cloth;
      m.rock(leader ? plate : brass, s * 0.306, 0.788, 0, knight ? 0.4 : 0.32, 0.254, 0.403);
      if (leader) {
        const x = s * (knight ? 0.421 : 0.368);
        const radius = knight ? 0.512 : 0.411;
        m.rock(brass, x, 0.825, 0, radius, 0.253, 0.507, s * 0.28);
        m.rock(plate, x, 0.894, 0, radius * 0.97, 0.226, 0.49, s * 0.28);
        m.paint(knight ? 3 : archer ? 5 : 4, 0.78);
        // Swept, overlapping vanes frame the face above the pauldrons.
        for (let j = 0; j < 3; j++) {
          const root: Point = [x + s * (0.06 + j * 0.039), 0.94 - j * 0.036, 0.12];
          const tip: Point = [x + s * (0.19 + j * 0.035), 1.16 - j * 0.087, -0.09 + j * 0.15];
          m.link(j === 1 ? gold : brass, root, tip, 0.142, 0.009);
          m.link(
            archer ? 0x59cb8c : knight ? 0xff7733 : 0x68daff,
            [root[0] + s * 0.026, root[1] + 0.038, root[2] + 0.046],
            tip,
            0.073,
            0.008,
          );
        }
        m.link(gold, [x, 0.87, 0.212], [x + s * 0.097, 1.036, 0.027], 0.07, 0.025);
        m.gem(knight ? 0xffb42c : archer ? 0xaaf735 : ice, x, 0.911, 0.172, 0.161, 0.17, 0.132);
        if (knight) m.gem(gold, x + s * 0.11, 1.008, -0.04, 0.185, 0.408, 0.25, -s * 0.72);
      }
    }
    m.joint = 'hood';
    if (leader && !head) {
      if (knight) {
        for (let i = 0; i < 3; i++)
          m.gem(
            i === 1 ? 0xff8c34 : 0xad341a,
            s * (0.07 + i * 0.094),
            1.085,
            0.269 - i * 0.032,
            0.238,
            0.62 - i * 0.068,
            0.21,
            -s * 0.18,
            -0.32,
          );
        m.link(brass, [0, 1.165, 0.36], [s * 0.342, 1.242, 0.034], 0.092, 0.078);
      } else if (archer) {
        m.cone(0xdba06c, s * 0.328, 1.155, 0.046, 0.163, 0.001, 0.38, -s * 0.99, -0.25);
        for (let i = 0; i < 3; i++)
          m.gem(
            i === 0 ? 0xf8f2d2 : 0xbfced7,
            s * (0.095 + 0.069 * i),
            1.143,
            0.245 - 0.047 * i,
            0.147,
            0.538 - i * 0.023,
            0.175,
            -s * 0.13,
            -0.61,
          );
        m.gem(gold, s * 0.136, 1.263, 0.268, 0.08, 0.303, 0.1, -s * 0.91, -0.46);
      } else {
        m.link(gold, [s * 0.31, 1.04, 0.081], [s * 0.162, 1.344, 0.19], 0.047, 0.059);
        m.gem(0xff8d27, s * 0.228, 0.907, 0.324, 0.085, 0.456, 0.108, -s * 0.28, -0.35);
      }
    }
    if (hero === 'mage') {
      m.cone(0xffb26a, s * 0.287, 1.02, 0, 0.14, 0, 0.3, -s * 1.2);
      if (leader) m.rock(0xe4611d, s * 0.235, 0.91, 0.284, 0.139, 0.46, 0.175, -s * 0.34);
    }
  }
  m.joint = 'cape';
  if (neck) {
    m.gem(neck.trim, 0, 0.772, 0.312, 0.302, 0.285, 0.11, 0, -0.4);
    m.gem(neck.enamel, 0, 0.772, 0.356, 0.22, 0.231, 0.105, 0, -0.4);
    m.gem(neck.light, 0, 0.774, 0.392, 0.119, 0.155, 0.095, 0, -0.4);
  }

  m.joint = 'hood';
  if (head) {
    m.rock(head.enamel, 0, 1.139, 0.022, knight ? 0.82 : 0.703, 0.682, 0.715);
    m.paint(knight ? 3 : archer ? 5 : 4, 0.46);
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
      m.paint(3, leader ? 0.78 : 0.21);
      m.rock(leader ? 0xff8731 : brass, 0, 1.294, 0.014, 0.431, 0.228, 0.466);
    }
    if (leader && !head) {
      m.rock(leather, 0, 1.428, 0.121, 0.284, 0.154, 0.316);
      m.gem(0xff9932, 0, 1.579, 0.204, 0.363, 0.474, 0.447, 0, 0.37);
    }
    m.joint = 'left';
    crest(
      m,
      -0.61,
      0.66,
      0.24,
      leader ? 0.96 : 0.78,
      armor?.enamel ?? 0x22377c,
      armor?.trim ?? gold,
      armor?.light ?? ice,
    );
    m.joint = 'elbow';
    m.cone(weapon?.enamel ?? leather, 0.625, 0.877, -0.092, 0.094, 0.094, 1.34 * reach, -0.207);
    const y = 1.41 * reach;
    m.box(weapon?.enamel ?? iron, 0.74, y, -0.08, 0.597 * reach, 0.358 * reach, 0.404 * reach, 0.13);
    m.paint(4, leader ? 0.69 : 0.22);
    if (leader && !weapon) {
      for (const s of [-1, 1]) m.box(brass, 0.74 + s * 0.213, y + s * 0.032, -0.08, 0.077, 0.383, 0.441, 0.13);
      m.gem(0xffdc69, 0.74, y + 0.132, 0.092, 0.24, 0.234, 0.208);
    }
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
      m.paint(8, leader ? 0.91 : 0.15);
      for (let i = 0; i < 4; i++)
        m.rock(0xc9cccb, 0.08 * Math.sin(i * 1.34), 1.167 - i * 0.117, 0.328, 0.13, 0.189, 0.133);
    }
    if (leader && !head) {
      m.cone(brass, 0, 0.976, 0.367, 0.154, 0.178, 0.072);
      m.gem(0xdce1dc, 0, 0.866, 0.403, 0.166, 0.251, 0.216, 0, -0.4);
    }
    m.joint = 'body';
    m.cone(leather, 0.266, 0.765, 0.303, 0.191, 0.231, 0.742, -0.315);
    m.paint(5, 0.92);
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
    if (!head) {
      m.rock(leader ? cloth : cloak, 0, 1.07, 0, 0.65, 0.66, 0.65);
      m.paint(4, leader ? 0.56 : 0.13);
      if (leader)
        for (const side of [-1, 1]) {
          m.link(gold, [side * 0.32, 1.1, 0.05], [side * 0.203, 1.295, 0.217], 0.064, 0.033);
          m.link(brass, [side * 0.203, 1.295, 0.217], [0, 1.126, 0.349], 0.047);
          m.gem(ice, side * 0.244, 1.195, 0.211, 0.106, 0.178, 0.093, side * 0.47);
        }
    }
    m.cone(head?.enamel ?? (leader ? cloth : cloak), 0, 1.334, 0.263, 0.439, 0.018, 0.513, 0, 1.2);
    m.paint(4, leader ? 0.36 : 0.1);
    if (leader && !head) {
      m.cone(brass, 0, 1.368, 0.343, 0.203, 0.167, 0.087, 0, 1.2);
      m.gem(ice, 0, 1.411, 0.494, 0.117, 0.13, 0.196);
    }
    if (head) m.gem(head.light, 0, 1.428, 0.49, 0.153, 0.188, 0.171);
    m.rock(ink, 0, 1.04, -0.19, 0.47, 0.37, 0.28);
    if (leader && !head) {
      for (const side of [-1, 1]) {
        m.link(gold, [side * 0.27, 1.16, 0.06], [side * 0.42, 1.42, -0.12], 0.131, 0.012);
        m.gem(ice, side * 0.326, 1.275, 0.032, 0.082, 0.215, 0.083, -side * 0.54, -0.46);
      }
    }
    m.joint = 'elbow';
    m.cone(weapon?.enamel ?? leather, 0.585, 0.824, -0.114, 0.085, 0.081, 1.382 * reach, 0, -0.21);
    const y = 1.527 * reach;
    m.cone(weapon?.trim ?? leather, 0.585, y - 0.225, -0.243, 0.092, 0.194, 0.254, 0, -0.21);
    if (leader && !weapon) {
      for (const side of [-1, 1])
        m.link(brass, [0.585, y - 0.18, -0.24], [0.585 + side * 0.168, y + 0.125, -0.312], 0.094, 0.022);
      m.cone(gold, 0.585, y - 0.174, -0.25, 0.176, 0.191, 0.055, 0, -0.21);
    }
    if (weapon) {
      for (const s of [-1, 1])
        m.cone(weapon.trim, 0.585 + s * 0.134, y - 0.074, -0.27, 0.108, 0.01, 0.372, -s * 0.593, -0.21);
      if (enchanted) m.gem(weapon.enamel, 0.371, y + 0.115, -0.3, 0.182, 0.469, 0.219, -0.45);
    }
    m.gem(weapon?.light ?? ice, 0.585, y, -0.295, weapon ? 0.282 : 0.217, weapon ? 0.432 : 0.347, 0.238);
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
  m.hinge(3, 0, 0.91, 0.1);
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
    m.cone(0xaf192c, 0, 1.69, 0.1, 1.09, 0.46, 0.46, -0.19, -0.19);
    m.paint(2, 0.46);
    m.link(0xea382e, [0.038, 1.839, 0.039], [0.49, 1.967, -0.232], 0.52, 0.037);
    m.gem(gold, 0.474, 1.945, -0.239, 0.175, 0.251, 0.16);
    m.link(0x79351e, [-0.393, 1.561, 0.448], [0.376, 1.732, 0.441], 0.132, 0.128);
    m.gem(brass, 0.174, 1.704, 0.522, 0.21, 0.21, 0.11);
    m.cone(brass, 0, 1.48, 0.132, 1.074, 1.039, 0.109);
    m.cone(0xe23128, 0, 0.926, 0.034, 0.945, 0.84, 0.22);
  }
  const armor = kind === 'ironback' ? 0x24425a : kind === 'redcap' ? 0x94202c : big ? 0x4a4159 : 0x512350;
  m.hinge();
  m.rock(armor, 0, 0.62, 0, 0.86, 0.79, 0.64);
  m.paint(big ? 4 : drake || seer ? 7 : 5, 0.75);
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
  m.hinge(3, 0, 0.91, 0.1);
  m.rock(seer ? ink : skin, 0, 1.19, 0.22, 0.86, 0.77, 0.78);
  m.rock(drake ? skin : armor, 0, 1.415, 0.166, 0.92, 0.486, 0.75);
  m.paint(big ? 4 : drake || seer ? 7 : 5, 0.72);
  m.rock(seer ? ink : skin, 0, 1.035, 0.51, 0.58, 0.36, drake ? 0.57 : 0.33);
  m.box(ink, 0, 0.969, 0.65, 0.42, 0.055, 0.076);
  for (const s of [-1, 1]) {
    if (kind === 'imp' || kind === 'redcap') {
      m.gem(skin, s * 0.527, 1.405, 0.211, 0.326, 0.769, 0.218, -s * 1.056, -0.17);
      m.gem(0xdb764a, s * 0.537, 1.415, 0.298, 0.14, 0.403, 0.113, -s * 1.056);
      m.cone(brass, s * 0.536, 1.294, 0.277, 0.131, 0.124, 0.112);
    }
    if (big || seer) {
      m.rock(gold, s * 0.49, 0.975, 0.016, 0.619, 0.162, 0.608, s * 0.22);
      m.rock(armor, s * 0.49, 1.046, 0.016, 0.598, 0.203, 0.561, s * 0.22);
      m.link(gold, [0, 1.56, 0.519], [s * 0.447, 1.449, 0.284], 0.109, 0.049);
      m.cone(seer ? 0xb954ff : brass, s * 0.246, 1.623, 0.125, 0.162, 0.005, 0.533, -s * 0.42, -0.42);
    }
    if (kind === 'drake') {
      m.link(0x4a1828, [s * 0.238, 1.54, -0.011], [s * 0.514, 1.94, -0.472], 0.217, 0.033);
      m.link(gold, [s * 0.425, 1.816, -0.341], [s * 0.517, 1.951, -0.485], 0.11, 0.003);
      m.hinge(s, s * 0.27, 0.829, 0.082);
      m.link(0x471b33, [s * 0.27, 0.829, 0.082], [s * 0.46, 0.559, 0.49], 0.285, 0.233);
      for (let n = -1; n <= 1; n++)
        m.cone(bone, s * 0.458 + 0.072 * n, 0.486, 0.546, 0.018, 0.079, 0.171, 0, -0.61);
      m.hinge(3, 0, 0.91, 0.1);
      m.link(brass, [s * 0.32, 1.536, 0.173], [0, 1.529, 0.523], 0.078, 0.128);
    }
    if (drake) {
      m.gem(0x501238, s * 0.235, 1.389, 0.537, 0.459, 0.123, 0.222, s * 0.43);
      m.cone(bone, s * 0.241, 0.957, 0.715, 0, 0.105, 0.354, s * 0.181);
      m.link(skin, [s * 0.29, 1.44, 0.21], [s * 0.69, 1.657, -0.358], 0.391, 0.031);
      m.gem(ink, s * 0.137, 1.113, 0.78, 0.089, 0.121, 0.086);
    }
    if (!drake) {
      m.hinge(s, s * 0.39, 0.88, 0);
      m.rock(skin, s * 0.509, 0.625, 0.05, 0.335, 0.662, 0.4, s * 0.39);
      m.rock(armor, s * 0.6, 0.42, 0.18, 0.369, 0.348, 0.45);
      m.rock(big ? brass : rust, s * 0.458, 0.9, 0.0, 0.56, 0.406, 0.59);
      m.rock(armor, s * 0.47, 0.964, 0, 0.53, 0.384, 0.566);
      m.paint(big ? 4 : 5, 0.8);
      if (big) {
        m.cone(bone, s * 0.604, 1.15, 0, 0.208, 0, 0.425, -s * 0.74);
        m.gem(0xff7232, s * 0.596, 0.994, 0.213, 0.23, 0.29, 0.23);
      }
      if (seer) m.gem(0xff64ff, s * 0.658, 0.74, 0.388, 0.35, 0.526, 0.35);
    }
    m.hinge(3, 0, 0.91, 0.1);
    m.cone(seer ? gold : bone, s * 0.16, 1.033, 0.676, 0.087, 0, 0.194, -s * 0.17, 0.15);
    if (kind !== 'imp' && kind !== 'redcap')
      m.cone(brass, s * 0.461, 1.408, 0.11, 0.272, 0.14, 0.473, -s * 1.15, -0.15);
    if (kind !== 'imp' && kind !== 'redcap')
      m.cone(bone, s * 0.681, 1.631, 0.07, 0.174, 0, 0.446, -s * 0.319, -0.24);
    m.rock(ink, s * 0.166, 1.271, 0.545, 0.346, 0.205, 0.153, s * 0.285);
    m.gem(seer ? 0xff8fff : 0xffc434, s * 0.161, 1.273, 0.616, 0.248, 0.112, 0.1, s * 0.24);
    m.hinge(2 * s, s * 0.2, 0.36, 0);
    m.rock(armor, s * 0.21, 0.306, 0, 0.253, 0.305, 0.37);
    if (!drake && !seer) {
      m.rock(leather, s * 0.21, 0.139, 0.081, 0.321, 0.278, 0.447);
      m.cone(brass, s * 0.21, 0.215, 0.026, 0.32, 0.301, 0.073);
    }
    m.hinge(3, 0, 0.91, 0.1);
  }
  m.gem(seer ? 0xff8fff : 0xff5825, 0, 1.542, 0.483, 0.217, 0.36, 0.162);
  if (kind === 'imp' || kind === 'redcap') m.gem(skin, 0, 1.202, 0.655, 0.207, 0.232, 0.304, 0, -0.31);
  m.hinge();
  if (big) m.gem(0xff932f, 0, 0.743, 0.373, 0.363, 0.407, 0.18);
  return m.finish();
}

// Raised ribs and a scalloped membrane. Give the two faces of each fold
// different values so the moving wing reads even when it faces away from the sun.
export function membrane(m: Sculpt, wrist: Point, edge: Point[], colors: number[], rib: number) {
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i],
      b = edge[i + 1];
    const fold: Point = [
      0.4 * wrist[0] + 0.3 * (a[0] + b[0]),
      0.4 * wrist[1] + 0.3 * (a[1] + b[1]) + 0.066,
      0.4 * wrist[2] + 0.3 * (a[2] + b[2]) + 0.061,
    ];
    m.facet(colors[0], ...wrist, ...a, ...fold);
    m.facet(colors[1], ...wrist, ...fold, ...b);
    m.facet(colors[2], ...fold, ...a, ...b);
    if (i % 2 === 0) m.link(rib, wrist, a, 0.097, 0.026);
  }
}

export function wing(s: number) {
  const m = new Sculpt();
  const wrist: Point = [s * 0.83, 0.95, -0.3];
  m.link(0x531838, [0, 0, 0], wrist, 0.218, 0.148);
  m.link(bone, wrist, [s * 1.004, 1.271, -0.285], 0.135, 0.006);
  membrane(
    m,
    wrist,
    [
      [s * 1.78, 0.65, -0.22],
      [s * 1.307, 0.427, -0.22],
      [s * 1.544, -0.083, -0.354],
      [s * 1.039, 0.066, -0.437],
      [s * 0.989, -0.441, -0.556],
      [s * 0.603, -0.145, -0.506],
      [s * 0.33, -0.53, -0.665],
      [0, 0, 0],
    ],
    [0x831544, 0xc6334a, 0xfc7644],
    0x4d1431,
  );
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
