import * as THREE from 'three';
import { Facets, painted } from './facets';

const gold = 0xffb533,
  ivory = 0xfff3bc;

export function regimentRank(count: number) {
  return count >= 200 ? 4 : count >= 100 ? 3 : count >= 50 ? 2 : count >= 25 ? 1 : 0;
}

// Pleated silk, a swallowtail hem and the same sun insignia carried into the keep.
export function royalStandard() {
  const b = new Facets();
  b.block(0, -1.16, 0, 0.06, 2.48, 0.06, 0x6c4227);
  b.block(0, 0, 0, 1.18, 0.084, 0.09, gold);
  b.gem(0, 0.14, 0, 0.12, 0.36, gold);
  for (const s of [-1, 1]) {
    b.gem(s * 0.58, 0, 0, 0.07, 0.19, ivory);
    const x = 0.49 * s;
    b.triangle([0, 0, 0.12], [x, 0, 0], [x, -1.38, 0.14], 0x075fe4, 1 + s * 0.26);
    b.triangle([0, 0, 0.12], [0, -1, 0.2], [x, -1.38, 0.14], 0x1245ba, 1 + s * 0.26);
    b.triangle([x, 0, 0.01], [x * 0.87, 0, 0.04], [x, -1.38, 0.16], gold);
    b.triangle([0, -0.93, 0.24], [x, -1.38, 0.17], [0, -1.07, 0.24], gold);
    b.triangle([0, -0.16, 0.24], [s * 0.23, -0.54, 0.24], [0, -0.86, 0.24], s > 0 ? gold : ivory);
    b.triangle([s * 0.35, -0.3, 0.21], [s * 0.09, -0.46, 0.25], [s * 0.29, -0.55, 0.22], ivory);
  }
  return painted(b);
}

function armor(elite: boolean) {
  const b = new Facets();
  for (const s of [-1, 1]) {
    b.block(0.197 * s, 0.277, 0.014, 0.157, 0.145, 0.36, elite ? gold : 0x98eaff, 0.78);
    b.triangle([0.27 * s, 0.3, 0.212], [0, 0.16, 0.238], [0, -0.03, 0.27], elite ? 0xf43536 : 0x195ab6, 1 + s * 0.3);
  }
  if (elite) {
    b.loft(0, 0.015, 4, [
      [0.56, 0.065, 0.18, gold],
      [0.68, 0.085, 0.24, 0xf02b45],
      [0.81, 0.052, 0.21, 0xff845e, 0, 0.09],
    ]);
    b.gem(0, 0.22, 0.265, 0.062, 0.16, ivory);
  }
  return b;
}

export class Regiment {
  readonly root = new THREE.Group();
  private flags = [royalStandard(), royalStandard(), royalStandard()];
  private mail: THREE.InstancedMesh[];
  private carriers = [0, 0, 0];
  private previous = -1;

  constructor(private bodies: THREE.InstancedMesh) {
    this.mail = [false, true].map((elite) => {
      const mesh = new THREE.InstancedMesh(
        armor(elite).geometry(),
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
        1,
      );
      mesh.instanceMatrix = bodies.instanceMatrix;
      mesh.frustumCulled = false;
      mesh.visible = false;
      return mesh;
    });
    this.root.add(...this.flags, ...this.mail);
    this.flags.forEach((flag) => (flag.visible = false));
  }

  standardBounds() {
    let halfWidth = 0, height = 0;
    for (const flag of this.flags) {
      if (!flag.visible) continue;
      halfWidth = Math.max(halfWidth, Math.abs(flag.position.x) + .72 * flag.scale.x);
      height = Math.max(height, flag.position.y + .35 * flag.scale.y);
    }
    return { halfWidth, height };
  }

  update(count: number, time: number) {
    const rank = regimentRank(count),
      visible = this.bodies.count;
    for (let i = 0; i < 2; i++) {
      this.mail[i].visible = visible > 0 && rank > 0 && i === Number(rank >= 3);
      this.mail[i].count = visible;
    }
    const m = this.bodies.instanceMatrix.array;
    // Slots are stable while troop count stays fixed. Put the third banner at the front, clear of the counter.
    if (visible !== this.previous && visible) {
      this.carriers.fill(0);
      for (let i = 1; i < visible; i++) {
        if (m[i * 16 + 12] < m[this.carriers[0] + 12]) this.carriers[0] = i * 16;
        if (m[i * 16 + 12] > m[this.carriers[1] + 12]) this.carriers[1] = i * 16;
        if (m[i * 16 + 14] < m[this.carriers[2] + 14]) this.carriers[2] = i * 16;
      }
      this.previous = visible;
    }
    for (let i = 0; i < this.flags.length; i++) {
      const flag = this.flags[i];
      flag.visible = visible > 0 && rank >= 2 + i;
      if (!flag.visible) continue;
      const k = this.carriers[i],
        scale = m[k] * (i === 2 ? 1.24 : 0.92);
      flag.position.set(m[k + 12], m[k + 13] + 2.12 * scale, m[k + 14] + 0.13);
      flag.scale.setScalar(scale);
      flag.rotation.set(
        -0.12 + 0.045 * Math.sin(time * 7 + i),
        0.22 * Math.sin(time * 5 + i),
        0.045 * Math.sin(time * 6 + i),
      );
    }
  }
}
