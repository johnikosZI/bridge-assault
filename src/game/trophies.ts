import * as THREE from 'three';
import { mergeStaticMeshes } from './perf';
import type { Trophy } from './types';

/** A flat plate standing along Z, `half` thick each side. Outline as [z, y]; faces index into it. */
function sail(outline: number[][], faces: number[][], half: number): THREE.BufferGeometry {
  const n = outline.length;
  const index: number[] = [];
  for (const [a, b, c] of faces) index.push(a, c, b, a + n, b + n, c + n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    index.push(i, j, j + n, i, j + n, i + n);
  }
  const shared = new THREE.BufferGeometry();
  shared.setAttribute('position', new THREE.Float32BufferAttribute([-half, half].flatMap(x => outline.flatMap(([z, y]) => [x, y, z])), 3));
  shared.setIndex(index);
  // Hard edges
  const geometry = shared.toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
}

// Silhouettes that read from above: lamp brim, furnace slit, respirator canisters, crown points,
// an iron lamp on a hood, a finned bronze dome.
function contractHelm(kind: Exclude<Trophy, 'horns' | 'wake'>, root: THREE.Group): void {
  const colors = {
    mesa: [0xb18246, 0xffdc83], forge: [0x3a3542, 0xff822e],
    spore: [0x45625b, 0xa7fd64], crown: [0x893349, 0xffcf6f],
    lantern: [0x59629e, 0x9dffd2], titanMask: [0xb87a3c, 0x5fe0d6],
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
  } else if (kind === 'lantern') {
    // The hood carries its own lamp: a caged light with a pitched iron roof and a carrying ring
    const iron = new THREE.MeshStandardMaterial({color: 0x9aa3c4, metalness: 0.5, roughness: 0.4});
    part(new THREE.ConeGeometry(0.21,0.2,8),plate,0,0.05,0.07).rotation.x = 0.55;
    part(new THREE.CylinderGeometry(0.2,0.215,0.04,16),iron,0,-0.035,0);
    part(new THREE.CylinderGeometry(0.105,0.12,0.03,6),iron,0,0.135,0);
    part(new THREE.CylinderGeometry(0.07,0.07,0.15,6),trim,0,0.215,0);
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      part(new THREE.BoxGeometry(0.016,0.16,0.016),iron,Math.sin(a)*0.09,0.215,Math.cos(a)*0.09);
    }
    part(new THREE.ConeGeometry(0.135,0.09,6),iron,0,0.335,0);
    part(new THREE.TorusGeometry(0.034,0.01,6,12),iron,0,0.4,0);
    for (const x of [-0.055,0.055]) part(new THREE.BoxGeometry(0.05,0.032,0.03),trim,x,0,-0.18);
  } else if (kind === 'titanMask') {
    // A drowned god's face: tall swept fin, gill fins at the temples, long glowing eye slits
    part(sail([[-0.17,0.05],[-0.05,0.19],[0.11,0.33],[0.25,0.36],[0.2,0.22],[0.2,0.04]],
      [[0,1,5],[1,4,5],[1,2,4],[2,3,4]],0.028),trim,0,0,0);
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        const gill = part(new THREE.ConeGeometry(0.042,0.24-i*0.045,4),i%2?plate:trim,side*(0.215-i*0.006),0.055-i*0.062,0.06+i*0.012);
        gill.rotation.set(0.5,0,-side*(0.95+i*0.35));
      }
      part(new THREE.BoxGeometry(0.092,0.03,0.03),trim,side*0.068,0.024,-0.172).rotation.z = side*0.3;
    }
    part(new THREE.CylinderGeometry(0.2,0.205,0.045,16),plate,0,-0.04,0);
    part(new THREE.BoxGeometry(0.05,0.17,0.06),plate,0,0.01,-0.175);
  } else {
    kind satisfies 'crown';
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
  constructor(readonly kind: Exclude<Trophy, 'wake'>) {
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
      contractHelm(kind, this.root);
    }
  }

  update(x: number, z: number, scale: number, visible: boolean): void {
    this.root.visible = visible;
    this.root.position.set(x, 1.04 * scale, z);
    this.root.scale.setScalar(scale);
  }
}
