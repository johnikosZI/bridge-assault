import * as THREE from 'three';
import { Facets, painted } from './facets';

const ember = 0xdd2035,
  orange = 0xff6815,
  gold = 0xffc336,
  light = 0xfff8b5;
type Point = [number, number, number];

// Raised quill down the spine, split vanes and a hot tip.
function feather(b: Facets, base: Point, tip: Point, width: number, color: number) {
  const [x, y, z] = base;
  const dx = tip[0] - x,
    dz = tip[2] - z,
    scale = width / Math.hypot(dx, dz);
  const u = x + dx * 0.43,
    v = z + dz * 0.43;
  const middle: Point = [u, y + 0.13, v];
  for (const side of [-1, 1]) {
    const edge: Point = [u + side * dz * scale, y, v - side * dx * scale];
    b.triangle(base, edge, middle, side === 1 ? gold : orange);
    b.triangle(middle, edge, tip, color, side === 1 ? 1.2 : 0.71);
    b.triangle(middle, [u + side * dz * scale * 0.24, y + 0.11, v - side * dx * scale * 0.24], tip, light);
  }
}

function wing(s: number) {
  const b = new Facets();
  b.triangle([0, 0, -0.34], [s * 2.16, -0.03, -0.38], [s * 1.48, -0.13, 0.67], ember);
  b.triangle([0, 0, -0.34], [s * 1.48, -0.13, 0.67], [s * 0.6, -0.24, 1.16], orange);
  b.triangle([0, 0, -0.34], [s * 0.6, -0.24, 1.16], [0, 0, 0.56], ember);
  // Fan of swept primaries, overlapping a shorter row of golden coverts.
  for (let i = 0; i < 8; i++) {
    const a = i / 7;
    feather(
      b,
      [s * (0.86 - a * 0.74), 0, -0.37 + a * 0.62],
      [s * (2.58 - a * 1.99), 0.12 - a * 0.4, -0.52 + 2.05 * Math.sin(a * 1.7)],
      0.31 - a * 0.117,
      i % 2 ? ember : orange,
    );
  }
  for (let i = 0; i < 6; i++) {
    feather(
      b,
      [s * 0.08, 0.07, -0.33 + i * 0.058],
      [s * (1.68 - i * 0.208), 0.22, -0.56 + i * 0.33],
      0.206,
      i % 2 ? gold : orange,
    );
  }
  b.triangle([0, 0.18, -0.48], [1.72 * s, 0.24, -0.62], [0.89 * s, 0.34, -0.21], light);
  b.triangle([0, 0.18, -0.48], [0.89 * s, 0.34, -0.21], [0, 0.23, 0.38], gold);
  return painted(b);
}

function body() {
  const b = new Facets();
  b.loft(0, 0, 7, [
    [-0.3, 0.08, 0.19, ember],
    [0, 0.37, 0.73, orange],
    [0.22, 0.29, 0.6, gold],
    [0.37, 0.1, 0.31, light],
  ]);
  b.loft(0, -0.54, 6, [
    [0.04, 0.22, 0.26, orange],
    [0.36, 0.26, 0.3, gold, 0, -0.13],
    [0.57, 0.14, 0.18, light, 0, -0.17],
  ]);
  b.triangle([-0.17, 0.32, -0.85], [0.17, 0.32, -0.85], [0, 0.16, -1.22], orange);
  for (const s of [-1, 1]) {
    b.gem(0.186 * s, 0.39, -0.84, 0.07, 0.13, 0x242055);
    feather(b, [s * 0.09, 0.52, -0.74], [s * 0.32, 0.77, 0.05], 0.095, ember);
  }
  for (let i = -2; i <= 2; i++)
    feather(b, [0.06 * i, 0.02, 0.29], [i * 0.48, -0.58, 3.46 - Math.abs(i) * 0.69], 0.185, i % 2 ? ember : gold);
  return painted(b);
}

/** A single flyby when the combo ignites. Launch on the opposite flank from the player. */
export class Phoenix {
  readonly root = new THREE.Group();
  private left = wing(-1);
  private right = wing(1);
  private age = 0;
  private side = 1;

  constructor() {
    this.root.add(body(), this.left, this.right);
    this.root.visible = false;
  }

  launch(playerX: number) {
    this.age = 0;
    this.side = playerX > 0 ? -1 : 1;
    this.root.visible = true;
  }

  update(dt: number, edge: number) {
    if (!this.root.visible) return;
    this.age += dt;
    const t = this.age;
    if (t >= 2.8) {
      this.root.visible = false;
      return;
    }
    const beat = t * 8.8;
    const lift = 0.14 + 0.49 * Math.sin(beat) + 0.09 * Math.sin(beat * 2);
    this.left.rotation.z = -lift;
    this.right.rotation.z = lift;
    const bank = THREE.MathUtils.smoothstep(t, 1.1, 2.7);
    const entry = 1 - THREE.MathUtils.smoothstep(t, 0, 0.94);
    const size = THREE.MathUtils.smoothstep(t, 0, 0.34) * (1 - THREE.MathUtils.smoothstep(t, 2.12, 2.8));
    this.root.scale.setScalar(size * (0.76 + 0.24 * bank));
    this.root.position.set(
      this.side * (edge - 1.09 + bank * 6 - entry * 0.68),
      3.05 + 0.18 * Math.cos(beat) + bank * 6 - entry * 1.3,
      4.4 - t * 8.8 - bank * 7,
    );
    this.root.rotation.set(
      0.18 + 0.32 * bank + 0.06 * Math.sin(beat),
      -this.side * (0.15 + 0.5 * bank),
      this.side * (0.28 * entry - 0.7 * bank),
    );
  }
}

/** Prismatic flecks peel off both gate posts and sweep inward. One draw for the whole arc. */
export class GateShards {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    32,
  );
  private age = 1;
  private width = 0;
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.color);
    this.mesh.visible = false;
  }

  open(x: number, width: number, bonus: boolean) {
    this.age = 0;
    this.width = width;
    this.mesh.position.x = x;
    this.mesh.visible = true;
    const colors = bonus ? [gold, light, orange, 0xfffcde] : [0x1fa7ff, 0xe0ffff, 0x55ffff, 0x5869ff];
    for (let i = 0; i < this.mesh.count; i++) this.mesh.setColorAt(i, this.color.setHex(colors[(i >> 1) % 4]));
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    this.age += dt;
    if (this.age >= 0.65) {
      this.mesh.visible = false;
      return;
    }
    const d = this.dummy;
    for (let i = 0; i < this.mesh.count; i++) {
      const s = i % 2 ? 1 : -1,
        u = (i >> 1) / 15;
      const t = THREE.MathUtils.clamp((this.age - 0.13 * u) / 0.52, 0, 1);
      const arc = Math.sin(t * Math.PI);
      const r = 0.078 * arc;
      d.position.set(
        s * (this.width * 0.5 * (1 - t * t) + arc * (0.3 + u * 0.52)),
        0.23 + (1 - t) * 2.58 * u + arc * (0.61 + u),
        1.8 * t + arc * Math.sin(i * 8) * 0.48,
      );
      d.rotation.set(0.35 + t * 4, i + t * 6, s * (t * 2.9 - 0.52));
      d.scale.set(r, r * (2.5 + u * 2), r);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
