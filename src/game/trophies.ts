import * as THREE from 'three';
import { mergeStaticMeshes } from './perf';
import type { Trophy } from './types';

// Four silhouettes that read from above: lamp brim, furnace slit, respirator canisters, crown points.
function contractHelm(kind: Exclude<Trophy, 'horns' | 'wake'>, root: THREE.Group): void {
  const colors = {
    mesa: [0xb18246, 0xffdc83], forge: [0x3a3542, 0xff822e],
    spore: [0x45625b, 0xa7fd64], crown: [0x893349, 0xffcf6f],
  }[kind];
  const plate = new THREE.MeshStandardMaterial({color: colors[0], metalness: 0.42, roughness: 0.43});
  const trim = new THREE.MeshStandardMaterial({color: colors[1], emissive: colors[1], emissiveIntensity: 0.28});
  function part(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x,y,z);
    root.add(mesh);
    return mesh;
  }
  part(new THREE.SphereGeometry(0.19, 20, 12), plate, 0,0,0).scale.y = 0.72;
  if (kind === 'mesa') {
    part(new THREE.CylinderGeometry(0.255,0.25,0.035,20), plate, 0,-0.025,0);
    part(new THREE.CylinderGeometry(0.072,0.08,0.075,12), trim, 0,0.065,-0.16).rotation.x = Math.PI / 2;
    part(new THREE.BoxGeometry(0.045,0.036,0.30),trim,0,0.12,0);
  } else if (kind === 'forge') {
    part(new THREE.BoxGeometry(0.30,0.18,0.075),plate,0,0,-0.14);
    for (const y of [-0.037, 0.028]) part(new THREE.BoxGeometry(0.24,0.018,0.018),trim,0,y,-0.182);
    for (const x of [-0.15,0.15]) part(new THREE.BoxGeometry(0.055,0.16,0.12),trim,x,0.09,0.05);
  } else if (kind === 'spore') {
    for (const x of [-0.15,0.15]) {
      part(new THREE.CylinderGeometry(0.067,0.067,0.15,10),plate,x,-0.04,-0.1);
      part(new THREE.CylinderGeometry(0.07,0.07,0.04,10),trim,x,-0.062,-0.1);
    }
    part(new THREE.BoxGeometry(0.23,0.064,0.045),trim,0,0.042,-0.16);
  } else {
    part(new THREE.CylinderGeometry(0.20,0.185,0.078,12),trim,0,0.04,0);
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      part(new THREE.ConeGeometry(0.055, i%2 ? 0.14 : 0.22,4),trim,Math.cos(a)*0.166,0.13,Math.sin(a)*0.166);
    }
  }
  mergeStaticMeshes(root);
}

export class SquadTrophy {
  readonly root = new THREE.Group();
  private readonly tracks: THREE.Mesh[] = [];
  private nextTrack = 0;
  private interval = 0;
  private lastX: number | undefined;

  constructor(readonly kind: Trophy) {
    if (kind === 'horns') {
      const steel = new THREE.MeshStandardMaterial({color: 0x385779, roughness: 0.34, metalness: 0.54});
      const silver = new THREE.MeshStandardMaterial({color: 0xc5ddec, roughness: 0.3, metalness: 0.4});
      const crystal = new THREE.MeshStandardMaterial({color: 0xb2f2ff, emissive: 0x267b9c, emissiveIntensity: 0.7, flatShading: true});
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 14), steel);
      helm.scale.y = 0.68;
      this.root.add(helm);
      const brow = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.18, 0.03, 24), silver);
      brow.position.y = -0.025;
      this.root.add(brow);
      for (const side of [-1, 1]) {
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.095, 0.085, 12), silver);
        socket.position.set(side * 0.155, 0.045, 0);
        socket.rotation.z = -side * 0.82;
        this.root.add(socket);
        const points = [
          new THREE.Vector3(side * 0.166, 0.057, 0),
          new THREE.Vector3(side * 0.26, 0.154, 0.01),
          new THREE.Vector3(side * 0.305, 0.275, 0.03),
          new THREE.Vector3(side * 0.292, 0.40, 0.052),
        ];
        const radii = [0.077, 0.061, 0.035, 0];
        const facets = 10;
        const vertices: number[] = [];
        const indices: number[] = [];
        const path = new THREE.CatmullRomCurve3(points);
        for (let ring = 0; ring <= 9; ring++) {
          const t = ring / 9;
          const center = path.getPoint(t);
          const tangent = path.getTangent(t);
          const radial = new THREE.Vector3(0, 0, 1).cross(tangent).normalize();
          const normal = tangent.clone().cross(radial);
          const segment = Math.min(2, Math.floor(t * 3));
          const radius = THREE.MathUtils.lerp(radii[segment], radii[segment + 1], t * 3 - segment);
          for (let facet = 0; facet < facets; facet++) {
            const angle = 2 * Math.PI * facet / facets;
            const vertex = center.clone().addScaledVector(radial, radius * Math.cos(angle))
              .addScaledVector(normal, radius * Math.sin(angle));
            vertices.push(vertex.x, vertex.y, vertex.z);
            if (ring < 9) {
              const a = ring * facets + facet, b = ring * facets + (facet + 1) % facets;
              indices.push(a, b, a + facets, b, b + facets, a + facets);
            }
          }
        }
        const horn = new THREE.BufferGeometry();
        horn.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        horn.setIndex(indices);
        horn.computeVertexNormals();
        this.root.add(new THREE.Mesh(horn, crystal));
      }
      mergeStaticMeshes(this.root);
    } else {
      if (kind !== 'wake') {
        contractHelm(kind, this.root);
        return;
      }
      // A split, tapered ice shard with a pale raised spine, repeated in the two tracks.
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute([
        0,0,-0.30, -0.082,0,0.06, 0,0.025,0.14, 0.065,0,0.12, 0.018,0,0.28,
      ], 3));
      shape.setAttribute('color', new THREE.Float32BufferAttribute([
        0.22,0.65,0.96, 0.16,0.48,0.78, 0.85,1,1, 0.38,0.88,1, 0.16,0.50,0.85,
      ], 3));
      shape.setIndex([0,1,2, 0,2,3, 1,4,2, 2,4,3]);
      const ice = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide});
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
    if (this.kind !== 'wake') {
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
