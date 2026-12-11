import * as THREE from 'three';
import type { BiomeId, EnemyArchetype } from '../types';
import { lit } from '../perf';
import { Facets } from './facets';

export interface EnemyPalette {
  main: number;
  dark: number;
  trim: number;
  visor: number;
  emissive: number;
  emissiveIntensity: number;
}

/** Tapered plate armour. Each moving joint owns a single painted mesh.
 * Boots pivot at the hip and the mantle stays on the chest during a slam. */
export function sculptGuard(kind: EnemyArchetype, palette: EnemyPalette, realm?: BiomeId) {
  const { main, dark, trim, visor } = palette;
  const charging = !realm && kind === 'charger';
  const shielded = !realm && kind === 'shieldbearer';
  const iron = 0x20192c;
  const armor = lit({
    vertexColors: true,
    metalness: 0.16,
    roughness: 0.46,
    emissive: palette.emissive,
    emissiveIntensity: palette.emissiveIntensity,
  });
  const joint = (parent: THREE.Group, b: Facets, x: number, y: number, z: number) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const mesh = new THREE.Mesh(b.geometry(), armor);
    mesh.castShadow = true;
    group.add(mesh);
    parent.add(group);
    return group;
  };
  const body = new THREE.Group();
  body.userData.scaleWith = true;
  const chest = new Facets(false);
  chest.loft(0, 0, 8, [
    [-0.12, 0.86, 0.56, dark],
    [0.38, 0.73, 0.5, trim],
    [0.54, 0.78, 0.54, iron],
    [0.78, 0.85, 0.56, main],
    [1.36, 1.12, 0.72, trim],
    [1.47, 1.08, 0.7, dark],
    [1.75, 0.6, 0.47, iron],
  ]);
  chest.gem(0, 1.05, 0.66, 0.35, 1.03, trim);
  chest.gem(0, 1.06, 0.82, 0.23, 0.68, iron);
  chest.gem(0, 1.07, 0.94, 0.15, 0.46, visor);
  // Layered great helm and forward-swept cheek plates.
  chest.loft(0, 0.1, 8, [
    [1.61, 0.45, 0.44, dark],
    [1.99, 0.63, 0.57, iron],
    [2.26, 0.65, 0.59, trim],
    [2.34, 0.68, 0.61, main],
    [2.66, 0.55, 0.52, main],
    [2.85, 0.31, 0.28, trim],
  ]);
  chest.gem(0, 2.23, 0.7, 0.115, 0.86, trim);
  for (const s of [-1, 1]) {
    chest.loft(s * 0.4, 0.49, 5, [
      [1.55, 0, 0, main],
      [2.03, 0.22, 0.17, dark],
      [2.28, 0.17, 0.16, trim],
    ]);
    chest.loft(s * 1.14, 0, 7, [
      [0.95, 0.54, 0.64, dark],
      [1.22, 0.69, 0.77, trim],
      [1.36, 0.7, 0.78, main],
      [1.74, 0.59, 0.64, main],
      [1.99, 0.31, 0.33, trim],
    ]);
    chest.gem(s * 1.2, 1.53, 0.67, 0.14, 0.44, trim);
    if (realm || charging) {
      // Frost grows a fan of crystals, the foundry has twin vents, and
      // the keep's monarch wears a high, sweeping crown.
      const spikes = realm === 'frost' ? 4 : realm === 'toxic' ? 2 : 1;
      for (let i = 0; i < spikes; i++) {
        const x = s * (1.01 + i * 0.19);
        if (realm === 'toxic') {
          chest.loft(x, -0.19, 6, [
            [1.78, 0.14, 0.14, iron],
            [2.35 + i * 0.24, 0.14, 0.14, visor],
            [2.48 + i * 0.24, 0.14, 0.14, iron],
          ]);
        } else {
          chest.gem(x, 2.02, -0.15 + i * 0.13, 0.23, 1.55 - i * 0.24, trim, s * (0.38 + i * 0.12));
        }
      }
      const sweep = realm === 'crimson' ? 0.18 : charging ? 0.81 : 0.45;
      chest.loft(s * 0.46, 0.1, 6, [
        [2.28, 0.19, 0.19, trim],
        [2.69, 0.16, 0.16, realm === 'magma' ? visor : trim, s * sweep],
        [realm === 'crimson' ? 3.61 : 3.24, 0, 0, trim, s * (sweep + 0.08), 0.22],
      ]);
    }
  }
  if (realm) {
    // Pleated mantle behind the shoulders.
    for (let i = -2; i <= 2; i++) {
      chest.loft(i * 0.49, -0.82, 4, [
        [-1.18 + Math.abs(i) * 0.21, 0.46, 0.14, trim],
        [-1.04 + Math.abs(i) * 0.21, 0.46, 0.14, i % 2 ? dark : main],
        [1.58, 0.37, 0.16, dark, -i * 0.12, 0.28],
      ]);
    }
    chest.gem(0, 2.84, 0.43, 0.19, 1.1, trim);
  } else if (!charging) {
    chest.loft(0, -0.05, 6, [
      [2.58, 0.13, 0.35, trim],
      [2.91, 0.16, 0.49, shielded ? 0xcbd9f4 : 0xff482b],
      [3.17, 0.13, 0.53, main, 0, -0.21],
      [3.22, 0, 0, main, 0, -0.92],
    ]);
  }
  const torso = joint(body, chest, 0, 1.45, 0);
  const eyes = new Facets(false);
  for (const s of [-1, 1]) {
    eyes.loft(s * 0.23, 0.667, 4, [
      [2.04, 0.19, 0.055, visor, -s * 0.035],
      [2.18, 0.26, 0.055, visor, s * 0.025],
    ]);
  }
  torso.add(new THREE.Mesh(eyes.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));

  const leg = (side: number) => {
    const b = new Facets(false);
    b.loft(0, 0, 7, [
      [-1.44, 0.45, 0.61, iron, 0, 0.16],
      [-1.27, 0.45, 0.61, main, 0, 0.16],
      [-1.02, 0.34, 0.37, dark],
      [-0.71, 0.41, 0.42, trim],
      [-0.57, 0.43, 0.43, iron],
      [0.12, 0.34, 0.36, dark],
    ]);
    b.gem(0, -0.68, 0.38, 0.3, 0.78, main);
    return joint(body, b, side * 0.49, 1.45, 0);
  };
  const arm = (side: number) => {
    const b = new Facets(false);
    b.loft(0, 0, 7, [
      [-1.44, 0.27, 0.31, iron, 0, 0.17],
      [-1.14, 0.37, 0.38, trim, 0, 0.16],
      [-1.02, 0.39, 0.4, main, 0, 0.13],
      [-0.61, 0.44, 0.44, dark],
      [-0.5, 0.28, 0.29, iron],
      [0, 0.31, 0.31, iron],
    ]);
    if (charging) {
      b.gem(0, -0.91, 0.55, 0.17, 1.54, trim, side * 0.25);
    } else if (side === 1) {
      // Oversized faceted sunstone on the striking hand.
      b.loft(0, 0.4, 7, [
        [-2.48, 0.17, 0.17, trim],
        [-2.32, 0.16, 0.16, dark],
        [-1.95, 0.36, 0.36, trim],
        [-1.86, 0.63, 0.63, iron],
        [-1.36, 0.61, 0.61, trim],
        [-1.21, 0.48, 0.48, dark],
      ]);
      b.gem(0, -1.64, 0.96, 0.24, 0.67, visor);
    }
    return joint(torso, b, side * 1.18, 1.35, 0);
  };

  let towerShield = null;
  if (shielded) {
    const b = new Facets(false);
    b.loft(0, 0, 4, [
      [-1.58, 0.46, 0.19, trim],
      [-1.09, 1.58, 0.2, dark],
      [1.05, 1.58, 0.2, trim],
      [1.42, 0.91, 0.2, trim],
    ]);
    b.block(0, 0, 0.17, 1.93, 2.12, 0.1, main);
    for (const s of [-1, 1]) b.block(s * 0.87, 0, 0.24, 0.07, 2.25, 0.08, trim);
    b.gem(0, 0, 0.24, 0.74, 2.56, trim);
    b.gem(0, 0, 0.54, 0.41, 1.54, iron);
    b.gem(0, 0, 0.77, 0.26, 0.86, visor);
    towerShield = joint(body, b, -0.24, 1.65, 1.12);
  }
  return {
    body,
    torso,
    leftArm: arm(-1),
    rightArm: arm(1),
    leftLeg: leg(-1),
    rightLeg: leg(1),
    towerShield,
    flashMaterials: [armor],
  };
}
