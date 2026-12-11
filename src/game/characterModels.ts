import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GAME_ASSET_BASE } from './assetBase';
import type { CacheReward, EnemyArchetype } from './types';

/**
 * v2: 3D models loaded once at startup.
 *
 * Characters: KayKit Adventurers / Skeletons (CC0) pre-baked by tools/bake-characters.ts into the
 * rig the engine already animates (torso, arms, legs). Each is ~200-240 KB.
 * Pickups: Kenney Blaster Kit (CC0) guns that spin above weapon caches.
 *
 * Everything here is optional: if a file is missing or slow, the original procedural models are used.
 */

const CHARACTER_FILES: Partial<Record<EnemyArchetype, string>> = {
  knight: 'knight',
  shieldbearer: 'shieldbearer',
  charger: 'charger',
  bombardier: 'bombardier',
  necromancer: 'necromancer',
};

const BLASTER_FILES: Partial<Record<CacheReward, string>> = {
  minigun: 'blaster-p',
  sniper: 'blaster-e',
  spread: 'blaster-o',
  tesla: 'blaster-i',
  laser: 'blaster-h',
};

const characters = new Map<EnemyArchetype, THREE.Object3D>();
let tankTemplate: THREE.Object3D | null = null;
const blasters = new Map<CacheReward, THREE.Object3D>();
let loading: Promise<void> | null = null;

function markShared(root: THREE.Object3D): void {
  root.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.userData.shared = true;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.userData.shared = true;
  });
}

/** Starts loading every model; resolves when all have loaded or failed, or after `timeoutMs`. */
export function preloadModels(timeoutMs = 4000): Promise<void> {
  if (!loading) {
    const loader = new GLTFLoader();
    const jobs: Promise<void>[] = [];
    for (const [archetype, file] of Object.entries(CHARACTER_FILES) as [EnemyArchetype, string][]) {
      jobs.push(loader.loadAsync(`${GAME_ASSET_BASE}models/characters/${file}.glb`).then(gltf => {
        markShared(gltf.scene);
        characters.set(archetype, gltf.scene);
      }).catch(() => {}));
    }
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
        holder.traverse(child => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          // A touch of self-light keeps the pickup readable on the dark decks
          mat.emissive = new THREE.Color(0xffffff);
          mat.emissiveMap = mat.map;
          mat.emissiveIntensity = 0.35;
        });
        markShared(holder);
        blasters.set(reward, holder);
      }).catch(() => {}));
    }
    // Quaternius "Tank" (CC0), baked into a hull and a turret group
    jobs.push(loader.loadAsync(`${GAME_ASSET_BASE}models/characters/tank.glb`).then(gltf => {
      markShared(gltf.scene);
      tankTemplate = gltf.scene;
    }).catch(() => {}));
    loading = Promise.all(jobs).then(() => {});
  }
  return Promise.race([loading, new Promise<void>(resolve => setTimeout(resolve, timeoutMs))]);
}

/** The baked character for an archetype (shared template: clone before use), or null. */
export function characterTemplate(archetype: EnemyArchetype): THREE.Object3D | null {
  return characters.get(archetype) ?? null;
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
