import * as THREE from 'three';
import { Facets, painted } from '../game/art/facets';

const steel = 0x3a4052,
  coal = 0x1c1c2c,
  edge = 0x818498;
const brass = 0xffa62c,
  molten = 0xff4238,
  hot = 0xffee95,
  cyan = 0x40faff;
const dock = -15;
const reach = 13.8;
const width = 2.25;

// A toothed casting on a horizontal axle. The friendly version runs uphill
// and has blue enamel bands that stay visible even in the middle of a pack.
export function drum(friendly: boolean) {
  const b = new Facets();
  const trim = friendly ? cyan : brass,
    belt = friendly ? 0x0856d8 : 0xaf212d;
  b.loft(0, 0, 12, [
    [-2, 0.54, 0.54, steel],
    [-1.92, 0.84, 0.84, trim],
    [-1.72, 0.84, 0.84, coal],
    [-1.54, 0.73, 0.73, belt],
    [-0.98, 0.73, 0.73, trim],
    [-0.83, 0.77, 0.77, steel],
    [-0.27, 0.77, 0.77, coal],
    [-0.17, 0.8, 0.8, trim],
    [0.17, 0.8, 0.8, coal],
    [0.27, 0.77, 0.77, steel],
    [0.83, 0.77, 0.77, trim],
    [0.98, 0.73, 0.73, belt],
    [1.54, 0.73, 0.73, coal],
    [1.72, 0.84, 0.84, trim],
    [1.92, 0.84, 0.84, steel],
    [2, 0.54, 0.54, steel],
  ]);
  for (let row = -2; row <= 2; row++) {
    for (let i = 0; i < 8; i++) {
      const a = ((i + row * 0.5) * Math.PI) / 4;
      const p = (da: number, dy: number, r: number): [number, number, number] => [
        Math.sin(a + da) * r,
        row * 0.69 + dy,
        Math.cos(a + da) * r,
      ];
      const tip = p(0.06, 0, 1.05);
      b.triangle(p(-0.21, 0, 0.72), p(0, 0.23, 0.72), tip, hot);
      b.triangle(p(0.21, 0, 0.72), p(0, 0.23, 0.72), tip, trim);
      b.triangle(p(-0.21, 0, 0.72), p(0, -0.23, 0.72), tip, trim);
      b.triangle(p(0.21, 0, 0.72), p(0, -0.23, 0.72), tip, friendly ? 0x81bdff : 0xd76527);
    }
  }
  const mesh = painted(b);
  mesh.geometry.rotateZ(Math.PI / 2);
  return mesh;
}

// Two furnace stacks, a horned iron mask and a black-and-yellow crusher deck.
function foundry() {
  const b = new Facets();
  b.block(0, 1.9, 0, 8.86, 2.8, 3.6, coal, 0.96);
  b.block(0, 3.3, 0, 8.96, 0.32, 3.85, brass);
  b.block(0, 1.1, 0, 8.96, 0.21, 3.85, steel);
  for (const s of [-1, 1]) {
    const x = s * 3.38;
    b.loft(x, -0.5, 8, [
      [2.44, 0.8, 0.8, steel],
      [3.65, 0.74, 0.74, edge],
      [3.84, 0.84, 0.84, coal],
      [4.25, 0.64, 0.64, brass],
      [4.47, 0.65, 0.65, steel],
      [5.38, 0.64, 0.64, edge],
      [5.52, 0.75, 0.75, molten],
      [5.84, 0.7, 0.7, hot],
      [5.93, 0.55, 0.55, coal],
      [5.98, 0.36, 0.36, coal],
    ]);
    for (const k of [-1, 0, 1]) b.block(x + k * 0.27, 4.92, 0.13, 0.11, 0.57, 0.15, molten);
    b.block(s * 2.44, 2.33, 1.85, 3.48, 1.54, 0.54, steel, 0.95);
    for (let i = 0; i < 5; i++) {
      const u = s * (1.02 + i * 0.61);
      b.triangle([u, 2.99, 2.16], [u + s * 0.55, 2.99, 2.16], [u, 2.31, 2.16], brass);
      b.triangle([u, 2.31, 2.16], [u + s * 0.55, 2.99, 2.16], [u + s * 0.55, 2.31, 2.16], coal);
    }
    b.loft(s * 1.28, 0.65, 6, [
      [3.85, 0.47, 0.53, brass],
      [4.5, 0.37, 0.37, hot, s * 0.5],
      [5.54, 0, 0, hot, s * 0.91],
    ]);
  }
  b.loft(0, 0.78, 8, [
    [2.23, 0.82, 0.75, steel],
    [2.98, 1.32, 1.21, coal],
    [3.48, 1.71, 1.53, steel],
    [4.7, 1.54, 1.46, edge],
    [5.2, 0.9, 0.99, coal],
  ]);
  b.block(0, 2.84, 2, 1.75, 0.84, 0.8, coal, 0.82);
  for (let i = -2; i <= 2; i++) b.block(i * 0.29, 2.84, 2.43, 0.15, 0.58, 0.12, molten);
  for (const s of [-1, 1]) {
    b.triangle([s * 0.09, 3.61, 2.53], [s * 1.4, 4.26, 2.29], [s * 1, 3.58, 2.38], molten);
    b.triangle([s * 0.35, 3.72, 2.56], [s * 1.19, 4.07, 2.48], [s * 0.9, 3.67, 2.53], hot);
    b.triangle([s * 0.09, 3.74, 2.58], [s * 1.63, 4.5, 2.31], [s * 0.36, 4.23, 2.48], brass);
    b.gem(s * 1.08, 2.94, 2.35, 0.25, 1.41, hot, s * 0.12);
  }
  b.gem(0, 4.58, 2.23, 0.28, 0.92, molten);
  return painted(b);
}

function piston() {
  const root = new THREE.Group();
  const roller = drum(false);
  const b = new Facets(false),
    line = new Facets(false);
  for (const s of [-1, 1]) {
    b.block(1.23 * s, 0.74, 0.5, 0.42, 0.53, 1, steel);
    b.block(1.23 * s, 1.05, 0.5, 0.19, 0.13, 1, brass);
    for (let j = 0; j < 8; j++) {
      const z = j * 1.28;
      line.triangle([0, 0.08, z + 1.16], [1.46 * s, 0.08, z], [0, 0.08, z + 0.54], 0xff5343);
      line.block(1.85 * s, 0.074, z, 0.12, 0.06, 1, 0xff2828);
    }
  }
  const struts = painted(b),
    danger = painted(line);
  const frame = new Facets(false),
    charge = new Facets(false);
  frame.block(0, 0, 0, 3.64, 0.54, 0.1, coal);
  charge.block(1.72, 0, 0.06, 3.44, 0.29, 0.08, 0xff5746);
  const meter = painted(frame),
    hp = painted(charge);
  hp.position.x = -1.72;
  meter.add(hp);
  meter.rotation.x = -0.55;
  meter.position.set(0, 2.37, 2.79);
  root.add(roller, struts, danger, meter);
  return { root, hp, danger, roller, struts };
}

export type Lane = 0 | 1;
const ARM_HP = 5700;
const parked = 3.1;
const advanceTime = 0.47;
const retreatTime = 0.83;
const warningTime = 1.82;
const impactTime = warningTime + advanceTime;
const cycle = impactTime + retreatTime;

// All parts are built once. Both arms collide at their rendered positions.
// A warning locks to a lane and cannot follow the player across the divider.
export class Compactor {
  readonly root = new THREE.Group();
  private hull = foundry();
  private arms = [piston(), piston()];
  readonly health = [0, 0];
  private clock = 0;
  private entry = 0;
  private windup = 0;
  private threatened = false;
  private speed = 1;
  private fall = 0;
  target: Lane | null = null;

  constructor() {
    this.root.add(this.hull);
    for (const arm of this.arms) this.root.add(arm.root);
    this.reset();
  }

  reset() {
    this.root.visible = false;
    this.target = null;
    this.clock = this.entry = this.windup = this.fall = 0;
    this.threatened = false;
    this.speed = 1;
    this.health.fill(ARM_HP);
    this.root.position.set(0, 0, dock - 9);
    this.hull.rotation.set(0, 0, 0);
    this.hull.position.y = 0;
    for (const [lane, arm] of this.arms.entries()) {
      arm.root.visible = true;
      arm.root.position.x = lane === 0 ? -width : width;
      arm.struts.position.y = 0;
      arm.roller.position.set(0, 0.95, parked);
      arm.danger.visible = false;
      arm.hp.scale.x = 1;
      arm.struts.scale.z = parked;
    }
  }
  start() {
    this.root.visible = true;
    this.entry = 1.35;
  }
  // Bait an arm into a lane and leave before it lands to make it smash itself.
  get counterDamage() {
    return this.threatened ? ARM_HP / 5 : 0;
  }
  get active() {
    return this.root.visible;
  }
  get finished() {
    return this.fall >= 1.2;
  }
  get broken() {
    return this.health[0] <= 0 && this.health[1] <= 0;
  }
  get progress() {
    return 1 - (this.health[0] + this.health[1]) / (2 * ARM_HP);
  }
  front(lane: Lane) {
    return this.root.position.z + this.arms[lane].roller.position.z + 0.9;
  }
  hit(lane: Lane, amount: number) {
    if (this.health[lane] <= 0) return false;
    this.health[lane] = Math.max(0, this.health[lane] - amount);
    const arm = this.arms[lane];
    arm.hp.scale.x = this.health[lane] / ARM_HP;
    if (this.health[lane] > 0) return false;
    arm.root.visible = false;
    if (this.target === lane) this.target = null;
    return true;
  }

  update(dt: number, squadX: number, slope: number, rampStart: number) {
    this.clock += dt;
    if (this.broken) {
      this.fall += dt;
      this.hull.position.y = -this.fall * this.fall * 5;
      this.hull.rotation.z = this.fall * 0.44;
      return;
    }
    this.hull.position.y = Math.sin(this.clock * 8) * 0.05;
    let strike: Lane | undefined;
    if (this.entry > 0) {
      this.entry = Math.max(0, this.entry - dt);
      this.root.position.z = dock - 9 * (this.entry / 1.35) ** 2;
    } else if (this.target === null) {
      const side = squadX < 0 ? 0 : 1;
      this.target = this.health[side] > 0 ? side : side === 0 ? 1 : 0;
      this.threatened = this.target === side;
      this.speed = this.health[0] && this.health[1] ? 1 : 1.22;
      this.windup = 0;
    } else {
      const before = this.windup;
      this.windup += dt * this.speed;
      if (this.target === (squadX < 0 ? 0 : 1)) this.threatened = true;
      if (before < impactTime && this.windup >= impactTime) strike = this.target;
      if (this.windup >= cycle) this.target = null;
    }
    for (const lane of [0, 1] as const) {
      const arm = this.arms[lane];
      if (!arm.root.visible) continue;
      const extending = this.target === lane && this.windup > warningTime;
      const distance = extending
        ? this.windup < impactTime
          ? ((this.windup - warningTime) / advanceTime) ** 2
          : 1 - THREE.MathUtils.smoothstep(this.windup, impactTime, cycle)
        : 0;
      const depth = parked + distance * (reach - parked);
      const z = this.root.position.z + depth;
      const rise = lane === 1 ? Math.max(0, -z - rampStart) * slope : 0;
      arm.roller.position.set(0, rise + 0.96, depth);
      arm.roller.rotation.x = this.clock * 4 + depth;
      arm.struts.scale.z = depth;
      arm.struts.position.y = rise;
      arm.danger.visible = this.target === lane && this.windup < impactTime;
      if (arm.danger.visible) {
        arm.danger.position.set(0, rise, depth);
        arm.danger.scale.z = Math.max(0.01, -z / 10.24);
        arm.danger.rotation.x = lane === 1 ? Math.atan(rise / -z) : 0;
        arm.danger.material.color.setScalar(0.91 + 0.46 * Math.sin(this.windup * 17));
      }
    }
    return strike;
  }
}
