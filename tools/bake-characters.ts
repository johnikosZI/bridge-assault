/**
 * Offline bake for v2 character models. Run with `npm run dev:v2` and open /tools/bake-characters.html
 * (scripts/bake-characters.mjs drives it headlessly and writes public/models/characters/*.glb).
 *
 * Each KayKit source (CC0, ~3.6 MB with 76 animations) is posed on one animation frame, its skinning is
 * baked into plain geometry, and the limbs are regrouped into the rig the game already animates:
 *   root
 *   ├─ leftLeg / rightLeg   (pivot at the hip joint)
 *   └─ torso                (pivot at the hips)
 *      ├─ leftArm / rightArm (pivot at the shoulder)
 * The model is scaled so it stands BAKE_HEIGHT tall with its feet at y = 0, facing +z.
 * Output keeps only the chosen props and no animation, so each file is a few hundred KB.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Part = 'torso' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

export interface BakeSpec {
  name: string;
  file: string;
  clip: string;
  time: number;
  height: number;
  parts: Record<Part, string[]>;
}

// GLTFLoader strips dots from node names, so "upperarm.l" loads as "upperarml".
const PIVOT_BONES: Record<Part, string> = {
  torso: 'hips',
  leftArm: 'upperarml',
  rightArm: 'upperarmr',
  leftLeg: 'upperlegl',
  rightLeg: 'upperlegr',
};

const PART_PARENT: Record<Part, 'root' | 'torso'> = {
  torso: 'root',
  leftArm: 'torso',
  rightArm: 'torso',
  leftLeg: 'root',
  rightLeg: 'root',
};

/** World-space copy of a (possibly skinned) mesh on the current pose. */
function bakeMesh(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry;
  const pos = src.getAttribute('position');
  const nrm = src.getAttribute('normal');
  const out = new THREE.BufferGeometry();
  const P = new Float32Array(pos.count * 3);
  const N = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? (mesh as THREE.SkinnedMesh) : null;
  const normalMatrix = new THREE.Matrix3();
  const m = new THREE.Matrix4();
  const acc = new THREE.Matrix4();
  const boneM = new THREE.Matrix4();
  if (skinned) skinned.skeleton.update();
  const skinIndex = src.getAttribute('skinIndex');
  const skinWeight = src.getAttribute('skinWeight');
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nrm, i);
    if (skinned) {
      acc.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k);
        if (w === 0) continue;
        const b = skinIndex.getComponent(i, k);
        boneM.multiplyMatrices(skinned.skeleton.bones[b].matrixWorld, skinned.skeleton.boneInverses[b]);
        for (let e = 0; e < 16; e++) acc.elements[e] += boneM.elements[e] * w;
      }
      // world = matrixWorld * bindMatrixInverse * S * bindMatrix * v; with the default "attached"
      // bind mode matrixWorld * bindMatrixInverse is the identity at bind time, so S * bindMatrix works.
      m.multiplyMatrices(acc, skinned.bindMatrix);
    } else {
      m.copy(mesh.matrixWorld);
    }
    v.applyMatrix4(m);
    normalMatrix.getNormalMatrix(m);
    n.applyMatrix3(normalMatrix).normalize();
    P.set([v.x, v.y, v.z], i * 3);
    N.set([n.x, n.y, n.z], i * 3);
  }
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  const uv = src.getAttribute('uv');
  if (uv) out.setAttribute('uv', uv.clone());
  if (src.index) out.setIndex(src.index.clone());
  return out;
}

export async function bake(spec: BakeSpec): Promise<ArrayBuffer> {
  const gltf = await new GLTFLoader().loadAsync(`/tools/src-models/${spec.file}`);
  const scene = gltf.scene;
  const clip = gltf.animations.find(a => a.name === spec.clip);
  if (!clip) throw new Error(`${spec.name}: no clip ${spec.clip}`);
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  mixer.setTime(spec.time);
  scene.updateMatrixWorld(true);

  const byName = new Map<string, THREE.Object3D>();
  scene.traverse(o => { if (!byName.has(o.name)) byName.set(o.name, o); });

  // Bake every chosen mesh into world space; group geometries by material so multi-material
  // models (skeleton bones + glowing eyes) keep both looks.
  const partGeos = {} as Record<Part, Map<THREE.Material, THREE.BufferGeometry[]>>;
  const box = new THREE.Box3();
  for (const part of Object.keys(spec.parts) as Part[]) {
    partGeos[part] = new Map();
    for (const meshName of spec.parts[part]) {
      const obj = byName.get(meshName);
      if (!obj) throw new Error(`${spec.name}: no mesh ${meshName}`);
      const meshes: THREE.Mesh[] = [];
      obj.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      for (const mesh of meshes) {
        const geo = bakeMesh(mesh);
        geo.computeBoundingBox();
        box.union(geo.boundingBox!);
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const list = partGeos[part].get(mat) ?? [];
        list.push(geo);
        partGeos[part].set(mat, list);
      }
    }
  }

  // Normalize: feet on the ground, centred, BAKE_HEIGHT tall
  const size = box.getSize(new THREE.Vector3());
  const scale = spec.height / size.y;
  const center = box.getCenter(new THREE.Vector3());
  const offset = new THREE.Vector3(-center.x, -box.min.y, -center.z);
  const toGame = (p: THREE.Vector3) => p.add(offset).multiplyScalar(scale);

  const pivots = {} as Record<Part, THREE.Vector3>;
  for (const part of Object.keys(PIVOT_BONES) as Part[]) {
    const bone = byName.get(PIVOT_BONES[part]);
    if (!bone) throw new Error(`${spec.name}: no bone ${PIVOT_BONES[part]}`);
    pivots[part] = toGame(bone.getWorldPosition(new THREE.Vector3()));
  }

  const root = new THREE.Group();
  root.name = spec.name;
  const groups = {} as Record<Part, THREE.Group>;
  for (const part of ['torso', 'leftLeg', 'rightLeg', 'leftArm', 'rightArm'] as Part[]) {
    const g = new THREE.Group();
    g.name = part;
    const parent = PART_PARENT[part] === 'root' ? root : groups.torso;
    const parentPivot = PART_PARENT[part] === 'root' ? new THREE.Vector3() : pivots.torso;
    g.position.copy(pivots[part]).sub(parentPivot);
    parent.add(g);
    groups[part] = g;

    const materials: THREE.Material[] = [];
    const geos: THREE.BufferGeometry[] = [];
    for (const [mat, list] of partGeos[part]) {
      const merged = mergeGeometries(list, false)!;
      // Into game units, relative to this part's pivot
      merged.translate(offset.x, offset.y, offset.z);
      merged.scale(scale, scale, scale);
      merged.translate(-pivots[part].x, -pivots[part].y, -pivots[part].z);
      geos.push(merged);
      materials.push(mat);
    }
    if (!geos.length) continue;
    const geometry = mergeGeometries(geos, true)!;
    const mesh = new THREE.Mesh(geometry, materials.length === 1 ? materials[0] : materials);
    mesh.name = `${part}Mesh`;
    g.add(mesh);
  }

  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(root, { binary: true, onlyVisible: false });
  return result as ArrayBuffer;
}

export const SPECS: BakeSpec[] = [
  {
    name: 'knight', file: 'Knight.glb', clip: 'Idle', time: 0, height: 3.5,
    parts: {
      torso: ['Knight_Body', 'Knight_Head', 'Knight_Helmet', 'Knight_Cape'],
      leftArm: ['Knight_ArmLeft', 'Round_Shield'],
      rightArm: ['Knight_ArmRight', '1H_Sword'],
      leftLeg: ['Knight_LegLeft'],
      rightLeg: ['Knight_LegRight'],
    },
  },
  {
    // Shieldbearer keeps the game's own tower shield, so its left hand is empty
    name: 'shieldbearer', file: 'Knight.glb', clip: 'Idle', time: 0, height: 3.5,
    parts: {
      torso: ['Knight_Body', 'Knight_Head', 'Knight_Helmet', 'Knight_Cape'],
      leftArm: ['Knight_ArmLeft'],
      rightArm: ['Knight_ArmRight', '1H_Sword'],
      leftLeg: ['Knight_LegLeft'],
      rightLeg: ['Knight_LegRight'],
    },
  },
  {
    name: 'charger', file: 'Barbarian.glb', clip: 'Idle', time: 0, height: 3.55,
    parts: {
      torso: ['Barbarian_Body', 'Barbarian_Head', 'Barbarian_Hat', 'Barbarian_Cape'],
      leftArm: ['Barbarian_ArmLeft', '1H_Axe_Offhand'],
      rightArm: ['Barbarian_ArmRight', '1H_Axe'],
      leftLeg: ['Barbarian_LegLeft'],
      rightLeg: ['Barbarian_LegRight'],
    },
  },
  {
    name: 'bombardier', file: 'Mage.glb', clip: 'Idle', time: 0, height: 3.4,
    parts: {
      torso: ['Mage_Body', 'Mage_Head', 'Mage_Hat', 'Mage_Cape'],
      leftArm: ['Mage_ArmLeft'],
      rightArm: ['Mage_ArmRight'],
      leftLeg: ['Mage_LegLeft'],
      rightLeg: ['Mage_LegRight'],
    },
  },
  {
    name: 'necromancer', file: 'Skeleton_Mage.glb', clip: 'Idle', time: 0, height: 3.4,
    parts: {
      torso: ['Skeleton_Mage_Body', 'Skeleton_Mage_Skull', 'Skeleton_Mage_Jaw', 'Skeleton_Mage_Eyes', 'Skeleton_Mage_Hat'],
      leftArm: ['Skeleton_Mage_ArmLeft'],
      rightArm: ['Skeleton_Mage_ArmRight'],
      leftLeg: ['Skeleton_Mage_LegLeft'],
      rightLeg: ['Skeleton_Mage_LegRight'],
    },
  },
];

/**
 * Rigid vehicles: meshes grouped into a hull and a turret that pivots at `pivotNode`. Scaled so the
 * hull is `length` long, wheels on y = 0, then turned by `yaw` so the gun points down -z.
 */
export interface VehicleSpec {
  name: string;
  file: string;
  length: number;
  yaw: number;
  hull: string[];
  turret: string[];
  pivotNode: string;
}

export async function bakeVehicle(spec: VehicleSpec): Promise<ArrayBuffer> {
  const gltf = await new GLTFLoader().loadAsync(`/tools/src-models/${spec.file}`);
  const scene = gltf.scene;
  scene.rotation.y = spec.yaw;
  scene.updateMatrixWorld(true);
  const byName = new Map<string, THREE.Object3D>();
  scene.traverse(o => { if (!byName.has(o.name)) byName.set(o.name, o); });

  const collect = (names: string[]) => {
    const out = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const name of names) {
      const obj = byName.get(name);
      if (!obj) throw new Error(`${spec.name}: no mesh ${name}`);
      obj.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const geo = bakeMesh(mesh);
        // Multi-primitive meshes load as one Mesh per primitive, each with its own material
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const list = out.get(mat) ?? [];
        list.push(geo);
        out.set(mat, list);
      });
    }
    return out;
  };
  const hull = collect(spec.hull);
  const turret = collect(spec.turret);

  const box = new THREE.Box3();
  for (const parts of [hull, turret]) for (const list of parts.values()) for (const g of list) {
    g.computeBoundingBox();
    box.union(g.boundingBox!);
  }
  const size = box.getSize(new THREE.Vector3());
  const scale = spec.length / Math.max(size.x, size.z);
  const center = box.getCenter(new THREE.Vector3());
  const offset = new THREE.Vector3(-center.x, -box.min.y, -center.z);
  const pivotNode = byName.get(spec.pivotNode);
  if (!pivotNode) throw new Error(`${spec.name}: no node ${spec.pivotNode}`);
  const pivot = pivotNode.getWorldPosition(new THREE.Vector3()).add(offset).multiplyScalar(scale);

  const build = (parts: Map<THREE.Material, THREE.BufferGeometry[]>, origin: THREE.Vector3, name: string) => {
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    for (const [mat, list] of parts) {
      // Keep only what every primitive shares, so mergeGeometries accepts them
      for (const g of list) for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
      const hasUv = list.every(g => g.getAttribute('uv'));
      if (!hasUv) for (const g of list) g.deleteAttribute('uv');
      const merged = mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)), false)!;
      merged.translate(offset.x, offset.y, offset.z);
      merged.scale(scale, scale, scale);
      merged.translate(-origin.x, -origin.y, -origin.z);
      geos.push(merged);
      mats.push(mat);
    }
    if (!geos.every(g => g.getAttribute('uv'))) for (const g of geos) g.deleteAttribute('uv');
    const mesh = new THREE.Mesh(mergeGeometries(geos, true)!, mats);
    mesh.name = `${name}Mesh`;
    return mesh;
  };

  const root = new THREE.Group();
  root.name = spec.name;
  const hullGroup = new THREE.Group();
  hullGroup.name = 'hull';
  hullGroup.add(build(hull, new THREE.Vector3(), 'hull'));
  const turretGroup = new THREE.Group();
  turretGroup.name = 'turret';
  turretGroup.position.copy(pivot);
  turretGroup.add(build(turret, pivot, 'turret'));
  root.add(hullGroup, turretGroup);
  return (await new GLTFExporter().parseAsync(root, { binary: true })) as ArrayBuffer;
}

export const VEHICLES: VehicleSpec[] = [
  {
    name: 'tank', file: 'Tank.glb', length: 2.5, yaw: -Math.PI / 2,
    hull: ['Tank_body', 'TrackMeshR', 'TrackMeshL'],
    turret: ['Tank_Turret', 'Tank_Gun'],
    pivotNode: 'Tank_Turret',
  },
];

declare global {
  interface Window { bakeAll: () => Promise<Record<string, string>>; }
}

window.bakeAll = async () => {
  const out: Record<string, string> = {};
  for (const spec of SPECS) {
    const buf = new Uint8Array(await bake(spec));
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    out[spec.name] = btoa(bin);
  }
  for (const spec of VEHICLES) {
    const buf = new Uint8Array(await bakeVehicle(spec));
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    out[spec.name] = btoa(bin);
  }
  return out;
};
document.body.dataset.ready = '1';
