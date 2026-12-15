import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GAME_ASSET_BASE } from './assetBase';
import { lit, QUALITY } from './perf';
import type { CacheReward } from './types';

/** Optional CC0 pickup and tank models. The enemy rigs are sculpted locally. */
const BLASTER_FILES: Partial<Record<CacheReward, string>> = {
  minigun: 'blaster-p',
  sniper: 'blaster-e',
  spread: 'blaster-o',
  tesla: 'blaster-i',
  laser: 'blaster-h',
};

let tankTemplate: THREE.Object3D | null = null;
const blasters = new Map<CacheReward, THREE.Object3D>();
let loading: Promise<void> | null = null;

function convertGlbMaterial(mat: THREE.Material, selfLit: boolean): THREE.Material {
  const std = mat as THREE.MeshStandardMaterial;
  if (!QUALITY.lambert) {
    if (selfLit) {
      std.emissive = new THREE.Color(0xffffff);
      std.emissiveMap = std.map;
      std.emissiveIntensity = 0.35;
    }
    return std;
  }
  const lambert = lit({
    color: std.color,
    map: std.map,
    metalness: std.metalness ?? 0,
    emissive: selfLit ? 0xffffff : std.emissive,
    emissiveMap: selfLit ? std.map : std.emissiveMap,
    emissiveIntensity: selfLit ? 0.35 : std.emissiveIntensity,
    vertexColors: std.vertexColors,
    side: std.side,
  });
  std.dispose();
  return lambert;
}

function markShared(root: THREE.Object3D, selfLit = false): void {
  root.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.userData.shared = true;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(m => {
        const next = convertGlbMaterial(m, selfLit);
        next.userData.shared = true;
        return next;
      });
    } else if (mesh.material) {
      mesh.material = convertGlbMaterial(mesh.material, selfLit);
      mesh.material.userData.shared = true;
    }
  });
}

/** Starts loading every model; resolves when all have loaded or failed, or after `timeoutMs`. */
export function preloadModels(timeoutMs = 4000): Promise<void> {
  if (!loading) {
    const loader = new GLTFLoader();
    const jobs: Promise<void>[] = [];
    for (const [reward, file] of Object.entries(BLASTER_FILES) as [CacheReward, string][]) {
      jobs.push(loader.loadAsync(`${GAME_ASSET_BASE}models/blaster/${file}.glb`).then(gltf => {
        const model = gltf.scene;
        // Centre the gun and scale its longest side to 1 unit
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const holder = new THREE.Group();
        model.position.sub(center);
        holder.add(model);
        holder.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
        markShared(holder, true);
        blasters.set(reward, holder);
      }).catch(() => {}));
    }
    // Quaternius "Tank" (CC0), baked into a hull and a turret group
    jobs.push(loader.loadAsync(`${GAME_ASSET_BASE}models/characters/tank.glb`).then(gltf => {
      markShared(gltf.scene, false);
      tankTemplate = gltf.scene;
    }).catch(() => {}));
    loading = Promise.all(jobs).then(() => {});
  }
  return Promise.race([loading, new Promise<void>(resolve => setTimeout(resolve, timeoutMs))]);
}

/** Pre-uploads every loaded GLB texture onto the GPU so spawning a cache never triggers texSubImage2D. */
export function initPreloadedModelTextures(initTexture: (tex: THREE.Texture) => void): void {
  const visit = (root: THREE.Object3D) => {
    root.traverse(child => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const map = (m as THREE.MeshLambertMaterial).map;
        if (map) initTexture(map);
      }
    });
  };
  for (const b of blasters.values()) visit(b);
  if (tankTemplate) visit(tankTemplate);
}

/** The baked tank (shared template: clone before use), or null. */
export function tankModelTemplate(): THREE.Object3D | null {
  return tankTemplate;
}

/** A fresh copy of the pickup gun for a cache reward, or null if that reward has no model. */
export function blasterModel(reward: CacheReward): THREE.Object3D | null {
  const template = blasters.get(reward);
  return template ? template.clone(true) : null;
}
