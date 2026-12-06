import * as THREE from 'three';
import type { Trophy } from './types';

export class SquadTrophy {
  readonly root = new THREE.Group();
  private readonly tracks: THREE.Mesh[] = [];
  private nextTrack = 0;
  private interval = 0;
  private lastX: number | undefined;

  constructor(readonly kind: Trophy) {
    const ice = new THREE.MeshBasicMaterial({ color: 0xa4eeff });
    if (kind === 'horns') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 8, 5),
        new THREE.MeshStandardMaterial({ color: 0x305574 })
      );
      helm.scale.y = 0.65;
      this.root.add(helm);
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.44, 6), ice);
        horn.position.set(side * 0.2, 0.15, 0);
        horn.rotation.z = -side * 0.55;
        this.root.add(horn);
      }
    } else {
      const shape = new THREE.PlaneGeometry(0.13, 0.55);
      shape.rotateX(-Math.PI / 2);
      for (let i = 0; i < 24; i++) {
        const track = new THREE.Mesh(shape, ice);
        track.visible = false;
        this.tracks.push(track);
        this.root.add(track);
      }
    }
  }

  update(dt: number, x: number, z: number, scale: number, visible: boolean, running: boolean): void {
    this.root.visible = visible;
    if (this.kind === 'horns') {
      this.root.position.set(x, 1.04 * scale, z);
      this.root.scale.setScalar(scale);
      return;
    }
    for (const track of this.tracks) {
      if (!track.visible) continue;
      track.position.z += dt * 4;
      track.scale.x = Math.max(0, track.scale.x - dt);
      track.visible = track.scale.x > 0;
    }
    this.interval -= dt;
    const moving = running || Math.abs(x - (this.lastX ?? x)) > 0.002;
    this.lastX = x;
    if (!moving || this.interval > 0) return;
    this.interval = 0.105;
    for (const side of [-1, 1]) {
      const track = this.tracks[this.nextTrack++ % this.tracks.length];
      track.position.set(x + side * 0.24 * scale, 0.08, z + 0.3);
      track.scale.x = 1;
      track.visible = true;
    }
  }
}
