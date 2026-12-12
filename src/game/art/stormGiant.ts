import * as THREE from 'three';
import { Facets, painted } from './facets';

const iron = 0x332341,
  violet = 0x8751eb,
  gold = 0xffb340,
  bolt = 0x5affff,
  ember = 0xff3853;

// A single reusable giant with swinging pauldrons, a crackling chest and a charge lane.
function sentinel() {
  const b = new Facets();
  b.loft(0, 0, 8, [
    [0.23, 0.48, 0.32, iron],
    [0.64, 0.6, 0.48, violet],
    [0.82, 0.63, 0.51, gold],
    [1.14, 0.56, 0.45, iron],
    [1.85, 0.93, 0.63, violet],
    [2.1, 0.75, 0.54, iron],
  ]);
  b.block(0, 2.35, 0.16, 0.95, 0.86, 0.82, iron, 0.82);
  b.block(0, 2.8, 0.14, 0.84, 0.16, 0.8, gold, 0.8);
  b.block(0, 2.42, 0.6, 0.77, 0.17, 0.05, 0x1e0929);
  b.gem(0, 1.48, 0.63, 0.47, 1.08, gold);
  b.gem(0, 1.51, 0.82, 0.3, 0.86, bolt);
  b.gem(0, 1.55, 1, 0.12, 0.5, 0xffffff);
  for (const s of [-1, 1]) {
    b.block(0.24 * s, 2.42, 0.64, 0.29, 0.09, 0.08, ember);
    b.loft(0.44 * s, 0.14, 6, [
      [2.49, 0.22, 0.24, gold],
      [2.69, 0.21, 0.19, 0xffeed6, 0.26 * s],
      [3.24, 0, 0, gold, 0.43 * s],
    ]);
    b.gem(0.57 * s, 1.4, 0.5, 0.1, 0.87, 0xcda5ff, 0.22 * s);
    b.block(0.32 * s, 0.33, 0, 0.48, 0.67, 0.66, iron, 0.75);
    b.block(0.32 * s, 0.15, 0.15, 0.51, 0.23, 0.76, gold, 0.8);
  }
  return painted(b);
}

function fist() {
  const b = new Facets();
  b.loft(0, 0.1, 6, [
    [-1.48, 0.32, 0.32, iron],
    [-1.2, 0.48, 0.5, gold],
    [-1.08, 0.46, 0.48, violet],
    [-0.79, 0.44, 0.44, bolt],
    [-0.67, 0.42, 0.44, iron],
    [-0.2, 0.32, 0.36, violet],
    [-0.1, 0.61, 0.64, gold],
    [0.07, 0.63, 0.65, iron],
    [0.39, 0.38, 0.43, violet],
  ]);
  b.gem(0, 0.47, 0.1, 0.2, 0.7, bolt);
  return painted(b);
}

function flash() {
  const b = new Facets(false);
  for (let i = 0; i < 12; i++) {
    const theta = (i * Math.PI) / 6;
    const x = Math.cos(theta),
      z = Math.sin(theta);
    let a = 0,
      c = 0;
    for (let n = 1; n <= 5; n++) {
      const side = n % 2 ? 0.39 : -0.17;
      const u = x * n + z * side,
        v = z * n - x * side;
      const y = 1.5 - n * 0.21;
      b.triangle([a, y + 0.42, c], [u, y, v], [a + 0.1 * z, y, c - 0.1 * x], n % 2 ? bolt : 0xffffff);
      b.triangle([u, y, v], [u - 0.12 * z, y + 0.17, v + 0.12 * x], [a, y + 0.42, c], bolt);
      a = u;
      c = v;
    }
  }
  return painted(b);
}

export function stormGiant() {
  const root = new THREE.Group(),
    body = sentinel(),
    left = fist(),
    right = fist(),
    burst = flash();
  body.add(left, right);
  const path = new Facets(false);
  for (let i = 0; i < 9; i++) {
    const z = i * 1.1;
    for (const s of [-1, 1]) {
      path.triangle([0, 0.07, z + 0.6], [s * 0.72, 0.07, z], [0, 0.07, z + 0.22], ember);
      path.block(s * 0.96, 0.046, z, 0.075, 0.04, 0.81, 0xff7348);
    }
  }
  const warning = painted(path);
  const rim = new Facets(false);
  rim.block(0, 0, 0, 2.04, 0.32, 0.04, 0x170d25);
  const bar = painted(rim);
  const fill = new Facets(false);
  fill.block(0.94, 0, 0.045, 1.88, 0.18, 0.05, bolt);
  const hp = painted(fill);
  hp.position.x = -0.94;
  bar.add(hp);
  bar.rotation.x = -0.6;
  body.add(bar);
  bar.position.set(0, 3.55, 0);
  root.add(warning, body, burst);
  root.visible = false;
  return {
    root,
    march(x: number, z: number, age: number, ratio: number, charging: boolean) {
      root.visible = body.visible = warning.visible = true;
      burst.visible = false;
      root.position.set(x, 0, z);
      const gait = Math.sin(age * (charging ? 15 : 7));
      body.position.y = 0.14 * Math.abs(gait);
      body.rotation.x = charging ? 0.2 : 0;
      left.position.set(-0.93, 1.85, 0.25 + gait * 0.38);
      right.position.set(0.93, 1.85, 0.25 - gait * 0.38);
      left.rotation.x = -0.16 - gait * 0.38;
      right.rotation.x = -0.16 + gait * 0.38;
      hp.scale.x = ratio;
      warning.scale.z = Math.max(0.01, -z / 9.9);
      warning.material.color.setScalar(0.8 + 0.38 * Math.sin(age * 13));
    },
    explode(t: number) {
      root.visible = t > 0;
      body.visible = warning.visible = false;
      burst.visible = true;
      burst.scale.set(1.42 - t, 1, 1.42 - t);
      burst.rotation.y = t * 0.32;
      burst.material.color.setScalar(t * 1.5);
    },
  };
}
