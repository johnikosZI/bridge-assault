import * as THREE from 'three';
import { Facets, painted } from './facets';
import { royalStandard } from './regiment';

function gateLeaf(width: number, s: number) {
  const b = new Facets();
  for (let j = 0; j < 8; j++) {
    const x = (-s * (j + 0.5) * width) / 8;
    b.block(x, 2.5, 0, width / 8 - 0.014, 4.98, 0.3, j % 2 ? 0x4a2134 : 0x642937);
  }
  for (const y of [0.32, 1.7, 3.3, 4.68]) {
    b.block((-s * width) / 2, y, 0.2, width, 0.26, 0.21, 0x172033);
    b.block((-s * width) / 2, y + 0.12, 0.32, width, 0.048, 0.05, 0xffbf52);
    for (let j = 0; j < 5; j++) b.gem((-s * (j + 0.5) * width) / 5, y, 0.33, 0.085, 0.18, 0xffb742);
  }
  b.block(-s * (width - 0.12), 2.5, 0.24, 0.18, 5, 0.22, 0xcf8034);
  b.gem(-s * (width - 0.44), 2.5, 0.33, 0.39, 1.3, 0xffb438);
  b.gem(-s * (width - 0.44), 2.5, 0.59, 0.21, 0.78, 0xff4c28);
  const mesh = painted(b);
  mesh.position.set(s * width, 0, 0);
  return mesh;
}

export class Triumph {
  time = 0;
  private doors: ReturnType<typeof gateLeaf>[];
  private flags: ReturnType<typeof royalStandard>[];
  private startZ: number;
  constructor(
    private castle: THREE.Group,
    edge: number,
    // Includes the outer standards. Leave space for the open doors and their raised hardware.
    halfWidth = 0,
    height = 0,
    crowned = false,
  ) {
    this.flags = [royalStandard(crowned), royalStandard(crowned), royalStandard(crowned)];
    castle.scale.x = Math.max(1, halfWidth / (edge - 1.9));
    castle.scale.y = Math.max(1, height / 4.85);
    this.startZ = Math.max(-41, Math.min(-10, castle.position.z));
    this.doors = [gateLeaf(edge - 1.48, -1), gateLeaf(edge - 1.48, 1)];
    castle.add(...this.doors, ...this.flags);
    for (let i = 0; i < 3; i++) {
      const f = this.flags[i];
      f.position.set(i === 2 ? 0 : (2 * i - 1) * (edge - 1), 7, i === 2 ? 1.1 : 1.26);
      f.visible = false;
    }
  }

  get heightScale() {
    return this.castle.scale.y;
  }
  get framing() {
    return THREE.MathUtils.smoothstep(this.time, 0, 2.37);
  }
  get march() {
    return THREE.MathUtils.smoothstep(this.time, 0.44, 2.95);
  }
  get squadZ() {
    return -14 * this.march;
  }
  get done() {
    return this.time >= 2.95;
  }

  advance(dt: number) {
    this.time += dt;
    const t = this.time;
    const before = this.castle.position.z;
    this.castle.position.z = THREE.MathUtils.lerp(this.startZ, -10, 1 - Math.pow(1 - Math.min(t / 1.58, 1), 2));
    const swing = THREE.MathUtils.clamp((t - 0.94) / 0.51, 0, 1);
    for (let i = 0; i < 2; i++) {
      this.doors[i].rotation.y = (1 - 2 * i) * (1.78 * (1 - (1 - swing) ** 3) + 0.16 * Math.sin(Math.PI * swing));
    }
    for (let i = 0; i < 3; i++) {
      const flag = this.flags[i],
        center = i === 2;
      const rise = THREE.MathUtils.smoothstep(t, center ? 1.35 : 1.12, center ? 2.38 : 1.94);
      flag.visible = rise > 0;
      flag.scale.set(center ? 2.18 : 1.35, rise * (center ? 2.18 : 1.35), 1);
      flag.position.y = center ? 7 + 3.68 * rise : 7.1;
      flag.rotation.y = 0.16 * Math.sin(6 * t + i);
    }
    return this.castle.position.z - Math.max(this.startZ, before);
  }
}
