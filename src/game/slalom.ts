import * as THREE from 'three';
import { lit, mergeStaticMeshes } from './perf';
import type { StageDefinition } from './types';

const centers = [-2, 2.1, -3, 1.5, -2.6, 3.2, -1, 2.8, -3.3, 1.1, -2.8, 3.3, -1.6, 2.8, -3.1, 1.8];
export const SLALOM_GATE_COUNT = centers.length;
export const SLALOM_SLOPE = -0.095;
const firstGate = 32;
const spacing = 17;
const halfGate = 1.35;
export const SLALOM_STAGE: StageDefinition = {
  id: -1, name: 'Downhill Slalom', subtitle: 'Ski between the flags', biome: 'frost', laneCount: 3,
  length: firstGate + centers.length * spacing, scrollSpeed: 10.5, clearBonusCoins: 0,
  gates: [], knights: [], hordes: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [],
};

function piece(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export class SlalomRun {
  readonly root = new THREE.Group();
  readonly course = new THREE.Group();
  readonly skier = new THREE.Group();
  cleared = 0;
  private next = 0;
  finishing = false;

  constructor() {
    const blue = lit({ color: 0x1557dd }), red = lit({ color: 0xf0443d });
    const dark = lit({ color: 0x18283f }), snow = lit({ color: 0xf4fbff });
    const orange = lit({ color: 0xff7524 });
    for (const [i, x] of centers.entries()) {
      const z = -(firstGate + spacing * i);
      for (const side of [-1, 1]) {
        const pole = x + side * halfGate;
        piece(this.course, new THREE.CylinderGeometry(0.065, 0.08, 1.85, 5), dark, pole, 0.925, z);
        piece(this.course, new THREE.BoxGeometry(0.78, 0.52, 0.08), i % 2 ? blue : red, pole + side * 0.36, 1.5, z);
      }
      piece(this.course, new THREE.BoxGeometry(halfGate * 2, 0.025, 0.18), i % 2 ? blue : red, x, 0.04, z);
    }
    for (let i = 0; i < 18; i++) {
      for (let row = 0; row < 2; row++) {
        piece(this.course, new THREE.BoxGeometry(0.68, 0.04, 0.68), (i + row) % 2 ? dark : snow,
          (i - 8.5) * 0.68, 0.055, -SLALOM_STAGE.length - row * 0.68);
      }
    }
    mergeStaticMeshes(this.course);
    // Skis point down the fall line. The skier leans into each turn.
    for (const side of [-1, 1]) {
      piece(this.skier, new THREE.BoxGeometry(0.21, 0.12, 1.8), red, side * 0.26, 0.12, 0);
      const leg = piece(this.skier, new THREE.BoxGeometry(0.27, 0.56, 0.36), dark, side * 0.24, 0.43, -0.03);
      leg.rotation.x = -0.22;
      const arm = piece(this.skier, new THREE.BoxGeometry(0.24, 0.58, 0.26), orange, side * 0.48, 0.92, -0.09);
      arm.rotation.z = side * 0.52;
      const pole = piece(this.skier, new THREE.CylinderGeometry(0.035, 0.045, 1.2, 5), dark, side * 0.64, 0.52, 0.2);
      pole.rotation.x = -0.48;
    }
    piece(this.skier, new THREE.BoxGeometry(0.78, 0.71, 0.53), orange, 0, 0.95, -0.08).rotation.x = -0.22;
    piece(this.skier, new THREE.SphereGeometry(0.35, 10, 8), snow, 0, 1.53, -0.2);
    piece(this.skier, new THREE.BoxGeometry(0.68, 0.11, 0.46), dark, 0, 1.53, -0.24);
    mergeStaticMeshes(this.skier);
    this.root.rotation.x = SLALOM_SLOPE;
    this.root.add(this.course, this.skier);
  }

  advance(distance: number, playerX: number, velocity: number): 'clear' | 'miss' | undefined {
    this.course.position.z = distance;
    this.skier.position.x = playerX;
    this.skier.rotation.z = THREE.MathUtils.clamp(-velocity * 0.055, -0.45, 0.45);
    this.skier.rotation.y = THREE.MathUtils.clamp(-velocity * 0.035, -0.3, 0.3);
    if (this.next >= centers.length || distance < firstGate + this.next * spacing) return;
    const inside = Math.abs(playerX - centers[this.next++]) <= halfGate;
    if (inside) this.cleared++;
    return inside ? 'clear' : 'miss';
  }
}
