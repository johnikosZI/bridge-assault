import * as THREE from 'three';
import { Facets, noise } from './facets';
import { colors, type LivingSpan } from './spans';
import type { BiomeId } from '../types';

function fissures() {
  const b = new Facets(),
    rand = noise(3667);
  for (let i = 0; i < 9; i++) {
    const angle = (i * Math.PI * 2) / 9;
    let x = 0,
      z = 0;
    for (let j = 0; j < 5; j++) {
      const a = angle + (rand() - 0.5) * 1.4;
      const dx = Math.sin(a),
        dz = Math.cos(a),
        w = 0.085 - j * 0.014;
      const u = x + 0.43 * dx,
        v = z + 0.43 * dz;
      b.triangle([x - w * dz, 0, z + w * dx], [x + w * dz, 0, z - w * dx], [u, 0, v], 0x191326);
      b.triangle(
        [x, 0, z],
        [u + w * dz * 0.65, 0, v - w * dx * 0.65],
        [u - w * dz * 0.65, 0, v + w * dx * 0.65],
        0x191326,
      );
      b.triangle([x + w * dz, 0, z - w * dx], [x + w * 1.52 * dz, 0, z - w * 1.52 * dx], [u, 0, v], 0xe6ab6b);
      if (j === 2) b.triangle([x, 0, z], [x + w, 0, z + w], [x + 0.6 * dz, 0, z - 0.6 * dx], 0x191326);
      x = u;
      z = v;
    }
  }
  return b.geometry();
}

const limit = 96;
export class Battlefield {
  readonly root = new THREE.Group();
  private marks = new THREE.InstancedMesh(
    fissures(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    10,
  );
  private rubble = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial(),
    limit,
  );
  private chips = Array.from({ length: limit }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    r: 0,
    t: 0,
    color: 0,
  }));
  private scars = Array.from({ length: 10 }, () => ({ x: 0, z: 0, angle: 0, r: 0 }));
  private cursor = 0;
  private mark = 0;
  private rand = noise(764);
  private dummy = new THREE.Object3D();
  private tint = new THREE.Color();
  private biome: BiomeId = 'canyon';

  constructor() {
    this.root.add(this.marks, this.rubble);
    this.rubble.setColorAt(0, this.tint);
    for (const mesh of [this.rubble, this.marks]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
    }
  }

  reset() {
    this.marks.count = this.rubble.count = 0;
    for (const p of this.chips) p.t = 0;
    for (const m of this.scars) m.r = 0;
  }

  strike(spans: LivingSpan[], edge: number, x: number, z: number, heavy: boolean) {
    const m = this.scars[this.mark++ % this.scars.length];
    m.r = heavy ? 1.65 : 0.94;
    m.x = THREE.MathUtils.clamp(x, -edge + 2.1 * m.r, edge - 2.1 * m.r);
    m.z = z;
    m.angle = this.rand() * 6.28;
    for (const span of spans) span.strike(x, z, heavy);
  }

  celebrate() {
    for (let i = 0; i < limit; i++) {
      const p = this.chips[i],
        s = i % 2 ? 1 : -1;
      p.x = s * 3.4;
      p.y = 6.8;
      p.z = -8;
      p.vx = -s * (this.rand() * 7 - 1.5);
      p.vy = 3 + this.rand() * 10;
      p.vz = this.rand() * 6;
      p.r = 0.04 + this.rand() * 0.08;
      p.t = 1.6;
      p.color = [0xffc33d, 0xfffce5, 0x50dbff, 0xff821a][i % 4];
    }
  }

  // A distant arc crosses the ravine before the watchtower falls. Reuse the debris batch for its tail.
  private siege = (x: number, z: number, t: number) => {
    for (let i = 0; i < 12; i++) {
      const u = t - i * 0.013;
      if (u < 0) break;
      const p = this.chips[this.cursor++ % limit];
      p.x = x * (2 * u - 1);
      p.y = 3.6 + 19 * u * (1 - u);
      p.z = z - (1 - u) * 15;
      p.vx = p.vy = p.vz = 0;
      p.r = (0.47 - i * 0.032) * 3;
      p.t = 0.13;
      p.color = i < 3 ? 0xfffab1 : i < 7 ? 0xff9b19 : 0xff4228;
    }
  };

  private burst = (x: number, y: number, z: number, rail: boolean) => {
    const [dark, stone, light, trim, fire, cloth] = colors[this.biome];
    const jet = !rail && (this.biome === 'toxic' || this.biome === 'magma');
    const ice = !rail && this.biome === 'frost', sea = !rail && this.biome === 'titan';
    const palette = rail
      ? [dark, stone, light, trim]
      : jet
        ? [fire, cloth, fire, trim]
        : sea
          ? [0xe9fff8, 0x8fdcd4, stone, light]
        : ice
          ? [light, 0xffffff, trim, fire]
          : this.biome === 'hollow'
            ? [stone, trim, fire, light]
            : [stone, trim, 0xff5a1c, 0xffde73];
    for (let i = 0; i < (rail ? 9 : 42); i++) {
      const p = this.chips[this.cursor++ % limit],
        rand = this.rand;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = (rand() - 0.5) * (rail ? 3 : 6) + (rail ? Math.sign(x) * 2 : 0);
      p.vz = (rand() - 0.5) * 7;
      p.vy = jet ? 6 + rand() * 12 : ice ? rand() * 6 - 2 : rand() * 9;
      p.t = jet ? 1.7 : 1.35;
      p.r = (0.09 + rand() * 0.32) * (rail ? 0.65 : ice ? 1.6 : 1);
      p.color = palette[i % 4];
    }
  };

  update(dt: number, dz: number, biome: BiomeId, spans: LivingSpan[]) {
    this.biome = biome;
    const d = this.dummy;
    let n = 0;
    for (const m of this.scars) {
      if (!m.r) continue;
      m.z += dz;
      if (m.z > 12) {
        m.r = 0;
        continue;
      }
      d.position.set(m.x, 0.02 + n * 0.002, m.z);
      d.rotation.set(0, m.angle, 0);
      d.scale.setScalar(m.r);
      d.updateMatrix();
      this.marks.setMatrixAt(n++, d.matrix);
    }
    this.marks.count = n;
    if (n) this.marks.instanceMatrix.needsUpdate = true;
    for (const span of spans)
      if (span.position.z > -46 && span.position.z <= 32) span.advance(dt, biome, this.burst, this.siege);
    n = 0;
    for (const p of this.chips) {
      if (p.t <= 0) continue;
      p.t -= dt;
      p.vy -= 20 * dt;
      p.y += p.vy * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt + dz;
      const r = p.r * THREE.MathUtils.clamp(3 * p.t, 0, 1);
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(p.t * 5, p.t * 7, p.vx);
      d.scale.set(r, r * 1.6, r * 0.83);
      d.updateMatrix();
      this.rubble.setMatrixAt(n, d.matrix);
      this.rubble.setColorAt(n++, this.tint.setHex(p.color));
    }
    this.rubble.count = n;
    if (n) {
      this.rubble.instanceMatrix.needsUpdate = true;
      this.rubble.instanceColor!.needsUpdate = true;
    }
  }
}
