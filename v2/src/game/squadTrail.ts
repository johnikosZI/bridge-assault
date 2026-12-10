import * as THREE from 'three';
import { trailSwatch } from './trails';
import type { TrailId } from './types';

const ROWS = 16;

// A single ground ribbon, with its front edge at the rear rank and its tail following turns.
export class SquadTrail {
  readonly root: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly pathX = new Float32Array(ROWS + 1);
  private initialized = false;

  constructor(readonly kind: TrailId) {
    const texture = new THREE.CanvasTexture(trailSwatch(kind));
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide});
    const geometry = new THREE.PlaneGeometry(1, 1, 1, ROWS);
    (geometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.root = new THREE.Mesh(geometry, material);
    this.root.frustumCulled = false;
    this.root.renderOrder = 1;
  }

  update(dt: number, x: number, rear: number, width: number, visible: boolean): void {
    this.root.visible = visible;
    if (!visible) return;
    if (!this.initialized || dt === 0) this.pathX.fill(x);
    this.initialized = true;
    const blend = 1 - Math.exp(-32 * dt);
    for (let i = ROWS; i > 0; i--) this.pathX[i] += (this.pathX[i - 1] - this.pathX[i]) * blend;
    this.pathX[0] = x;
    const positions = this.root.geometry.attributes.position;
    for (let i = 0; i <= ROWS; i++) {
      const z = rear + 4.8 * i / ROWS;
      positions.setXYZ(i * 2, this.pathX[i] - width / 2, .105, z);
      positions.setXYZ(i * 2 + 1, this.pathX[i] + width / 2, .105, z);
    }
    positions.needsUpdate = true;
  }
}
