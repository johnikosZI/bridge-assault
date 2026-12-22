import * as THREE from 'three';
import type { BiomeId, EnemyArchetype } from '../types';
import { lit } from '../perf';
import { Facets } from './facets';
import { kingCrown, kingMace, kingPauldron } from './hollow';

export interface EnemyPalette {
  main: number;
  dark: number;
  trim: number;
  visor: number;
  emissive: number;
  emissiveIntensity: number;
}

/** Each gatekeeper carries its world: furnace hammer, ice blade, venom lance, storm anchor, royal greatsword. */
function wield(b: Facets, realm: BiomeId, { main, dark, trim, visor }: EnemyPalette) {
  const iron = 0x20192c;
  if (realm === 'magma') {
    b.block(0, -1.72, 0.42, 0.26, 1.1, 0.26, iron);
    b.block(0, -2.3, 0.42, 1.5, 0.86, 1.02, main, 0.9);
    b.block(0, -2.3, 0.42, 1.62, 0.2, 1.12, trim);
    b.block(0, -2.3, 0.96, 0.86, 0.44, 0.16, visor);
  } else if (realm === 'frost') {
    b.block(0, -1.5, 0.42, 1.06, 0.2, 0.34, dark);
    b.gem(0, -2.42, 0.42, 0.4, 2.0, trim);
    b.gem(0.34, -1.95, 0.42, 0.18, 1.1, visor, -0.2);
    b.gem(-0.34, -2.1, 0.42, 0.18, 1.1, visor, 0.2);
  } else if (realm === 'toxic') {
    b.loft(0, 0.42, 7, [
      [-2.5, 0.2, 0.2, iron],
      [-2.36, 0.42, 0.42, visor],
      [-1.6, 0.42, 0.42, iron],
      [-1.42, 0.3, 0.3, trim],
      [-1.2, 0.24, 0.24, trim],
    ]);
    for (const x of [-0.26, 0, 0.26]) b.gem(x, -2.76, 0.42, 0.09, 0.96, trim);
  } else if (realm === 'hollow') {
    kingMace(b);
  } else if (realm === 'titan') {
    // A ship's anchor on a length of its own chain.
    b.block(0, -1.5, 0.42, 0.24, 1.0, 0.24, iron);
    b.block(0, -1.3, 0.42, 1.06, 0.2, 0.24, dark);
    b.loft(0, 0.42, 6, [[-2.92, 0.2, 0.24, trim], [-2.7, 0.36, 0.34, trim], [-1.86, 0.2, 0.2, main]]);
    for (const s of [-1, 1]) {
      b.loft(0, 0.42, 5, [[-2.9, 0.24, 0.26, trim, s * 0.2], [-2.64, 0.24, 0.26, trim, s * 0.74], [-2.1, 0.22, 0.24, trim, s * 1.02], [-1.5, 0, 0, visor, s * 1.0]]);
      b.gem(s * 1.02, -1.98, 0.42, 0.28, 0.8, trim, s * 0.1);
    }
    b.gem(0, -2.46, 0.76, 0.16, 0.44, visor);
  } else {
    b.block(0, -1.36, 0.42, 1.24, 0.2, 0.32, trim);
    b.gem(0, -1.36, 0.6, 0.18, 0.42, visor);
    b.loft(0, 0.42, 4, [
      [-3.1, 0, 0, trim],
      [-2.62, 0.46, 0.12, 0xe9dfe6],
      [-1.46, 0.36, 0.14, 0xe9dfe6],
    ]);
    b.block(0, -2.02, 0.42, 0.1, 1.1, 0.24, main);
  }
}

/** Tapered plate armour. Each moving joint owns a single painted mesh.
 * Boots pivot at the hip and the mantle stays on the chest during a slam. */
export function sculptGuard(kind: EnemyArchetype, palette: EnemyPalette, realm?: BiomeId) {
  const { main, dark, trim, visor } = palette;
  const charging = !realm && kind === 'charger';
  const shielded = !realm && kind === 'shieldbearer';
  // The charger leads with its horns: head down and thrust ahead of the shoulders.
  const bow = charging ? 0.3 : 0,
    reach = charging ? 0.42 : 0;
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
  // Bosses stand a head above the ranks. The slam ring and hit width stay with the engine.
  if (realm) body.scale.setScalar(1.14);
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
  if (shielded) {
    // A flat-topped bucket helm: no plume, no dome, one ivory brow.
    chest.loft(0, 0.1, 8, [
      [1.61, 0.5, 0.48, dark],
      [1.9, 0.62, 0.57, iron],
      [2.28, 0.63, 0.58, trim],
      [2.42, 0.63, 0.58, main],
      [2.82, 0.6, 0.55, trim],
      [2.96, 0.6, 0.55, trim],
    ]);
  } else {
    chest.loft(0, 0.1 + reach, 8, [
      [1.61 - bow, 0.45, 0.44, dark],
      [1.99 - bow, 0.63, 0.57, iron],
      [2.26 - bow, 0.65, 0.59, trim],
      [2.34 - bow, 0.68, 0.61, main],
      [2.66 - bow, 0.55, 0.52, main],
      [2.85 - bow, 0.31, 0.28, charging ? main : trim],
    ]);
  }
  chest.gem(0, 2.23 - bow, 0.7 + reach, 0.115, 0.86, trim);
  for (const s of [-1, 1]) {
    chest.loft(s * 0.4, 0.49 + reach, 5, [
      [1.55 - bow, 0, 0, main],
      [2.03 - bow, 0.22, 0.17, dark],
      [2.28 - bow, 0.17, 0.16, trim],
    ]);
    if (shielded) {
      // Square slabs, level with the jaw.
      chest.loft(s * 1.16, 0, 4, [
        [0.98, 0.78, 0.86, dark],
        [1.16, 0.86, 0.94, trim],
        [1.32, 0.86, 0.94, main],
        [1.78, 0.8, 0.88, trim],
        [1.9, 0.72, 0.8, trim],
      ]);
    } else if (charging) {
      // A hunched yoke, rising behind the lowered head.
      chest.loft(s * 0.98, -0.16, 6, [
        [0.98, 0.5, 0.6, dark],
        [1.3, 0.74, 0.84, main],
        [1.96, 0.62, 0.7, main],
        [2.3, 0.26, 0.3, trim, -s * 0.1],
      ]);
      chest.gem(s * 1.24, 2.26, -0.3, 0.17, 1.0, trim, s * 0.2);
    } else {
      const slim = realm ? 1 : 0.86;
      chest.loft(s * (realm ? 1.14 : 1.08), 0, 7, [
        [0.95, 0.54 * slim, 0.64 * slim, dark],
        [1.22, 0.69 * slim, 0.77 * slim, trim],
        [1.36, 0.7 * slim, 0.78 * slim, main],
        [1.74, 0.59 * slim, 0.64 * slim, main],
        [1.99, 0.31 * slim, 0.33 * slim, trim],
      ]);
      chest.gem(s * 1.14, 1.53, 0.67 * slim, 0.14, 0.44, trim);
    }
    if (charging) {
      // Horns first sweep wide, then hook up and forward.
      chest.loft(s * 0.5, 0.4, 6, [
        [1.98, 0.24, 0.24, dark],
        [2.12, 0.27, 0.27, trim, s * 0.36, 0.06],
        [2.38, 0.25, 0.25, trim, s * 0.98, 0.18],
        [2.86, 0.17, 0.17, 0xffd08a, s * 1.24, 0.4],
        [3.5, 0, 0, 0xffd08a, s * 1.02, 0.72],
      ]);
    } else if (realm === 'hollow') {
      kingPauldron(chest, s);
    } else if (realm) {
      // Frost grows a fan of crystals, the foundry has twin vents, and
      // the keep's monarch wears a high, sweeping crown.
      const spikes = realm === 'frost' ? 4 : realm === 'toxic' ? 2 : realm === 'titan' ? 3 : 1;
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
      const sweep = realm === 'crimson' ? 0.18 : 0.45;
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
    if (realm === 'hollow') kingCrown(chest, 2.62, 0.1, 0.5);
    else chest.gem(0, 2.84, 0.43, 0.19, 1.1, trim);
  } else if (!charging && !shielded) {
    // A centurion's crest, worn across the helm so it opens like a fan toward the squad.
    for (let i = -4; i < 4; i++) {
      const p = (k: number, r: number): [number, number, number] => {
        const a = k * 0.33;
        return [Math.sin(a) * r, 2.42 + Math.cos(a) * r, -0.02 - (r - 0.4) * 0.2];
      };
      const red = i % 2 ? 0xff4a30 : main;
      chest.triangle(p(i, 0.42), p(i + 1, 0.42), p(i + 1, 0.56), trim, 1, true);
      chest.triangle(p(i, 0.42), p(i + 1, 0.56), p(i, 0.56), trim, 1, true);
      chest.triangle(p(i, 0.56), p(i + 1, 0.56), p(i + 1, 1.12), red, 1, true);
      chest.triangle(p(i, 0.56), p(i + 1, 1.12), p(i, 1.12), red, 1, true);
    }
  }
  const torso = joint(body, chest, 0, 1.45, 0);
  const eyes = new Facets(false);
  for (const s of [-1, 1]) {
    eyes.loft(s * 0.23, 0.667 + reach, 4, [
      [2.04 - bow, 0.19, 0.055, visor, -s * 0.035],
      [2.18 - bow, 0.26, 0.055, visor, s * 0.025],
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
    } else if (side === 1 && realm && realm !== 'canyon') {
      wield(b, realm, palette);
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
    b.block(0, 0, 0.17, 1.9, 2.08, 0.1, main);
    // Twin ivory chevrons: the only pale slab in the army, legible as a wall from afar.
    for (const s of [-1, 1]) {
      for (const y of [0.62, -0.24]) {
        b.triangle([0, y - 0.62, 0.34], [s * 0.92, y, 0.26], [s * 0.92, y + 0.4, 0.26], trim, 1, true);
        b.triangle([0, y - 0.62, 0.34], [s * 0.92, y + 0.4, 0.26], [0, y - 0.22, 0.34], trim, 1, true);
      }
    }
    b.gem(0, 0.72, 0.3, 0.24, 0.62, 0xff5a3c);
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
