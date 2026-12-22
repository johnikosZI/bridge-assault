import * as THREE from 'three';
import { disposeObject3D } from '../game/models';
import { getTrooperGeometry, SOLDIER_HIP_Y, SOLDIER_LEG_X } from '../game/soldiers';
import { SquadTrail } from '../game/squadTrail';
import { SquadTrophy } from '../game/trophies';
import { NO_GEAR, loadoutKey, type Loadout } from '../game/gear';
import type { BiomeId, Trophy } from '../game/types';

// Renders a trooper portrait (uniform + leader helmet + gear) to a data URL. Used live by the shop for
// gear combinations, and by scripts/render-portraits.mjs to bake public/uniforms/*.webp.
let renderer: THREE.WebGLRenderer | undefined;
const cache = new Map<string, string>();

export function renderUniformPortrait(uniform: BiomeId | null, trophy: Trophy | null, gear: Loadout = NO_GEAR, width = 768, fromBehind = false): string {
  const key = [uniform, trophy, loadoutKey(gear), width, fromBehind].join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const height = Math.round(width * 640 / 768);
  if (!renderer) renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, preserveDrawingBuffer: true});
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  const geometry = getTrooperGeometry(uniform, true, gear);
  const material = new THREE.MeshStandardMaterial({vertexColors: true, metalness: 0.19, roughness: 0.55});
  for (const part of [geometry.body, geometry.rifle]) {
    const mesh = new THREE.Mesh(part, material);
    mesh.position.y = SOLDIER_HIP_Y;
    scene.add(mesh);
  }
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(geometry.leg, material);
    mesh.position.set(side * SOLDIER_LEG_X, SOLDIER_HIP_Y, side * 0.035);
    mesh.rotation.x = side * 0.12;
    scene.add(mesh);
  }
  scene.add(new THREE.HemisphereLight(0xf0f8ff, 0xc2a491, 1.85));
  const light = new THREE.DirectionalLight(0xfff2dd, 2.3);
  light.position.set(-2, 4, -3);
  scene.add(light);
  const rim = new THREE.DirectionalLight(0x85c6ff, 1.7);
  rim.position.set(2, 2, 2);
  scene.add(rim);
  const accessory = trophy === 'wake' ? new SquadTrail('wake') : trophy && new SquadTrophy(trophy);
  if (accessory) {
    scene.add(accessory.root);
    if (accessory instanceof SquadTrail) accessory.update(0, 0, 0, 1, true);
    else accessory.update(0, 0, 1, true);
  }
  // Tall hats and antennas need a little more headroom
  const tall = trophy === 'horns' || trophy === 'lantern' || trophy === 'titanMask' || gear.hat === 'pumpkin' || gear.hat === 'wizard' || gear.hat === 'sunCrown' || gear.pack === 'radio';
  const half = tall ? 0.82 : 0.68;
  const camera = new THREE.OrthographicCamera(-half * 1.2, half * 1.2, half, -half, 0.01, 20);
  const targetY = tall ? 0.66 : 0.5;
  // Backpacks face the chase camera, so their cards look from behind
  camera.position.set(fromBehind ? -1.7 : 1.7, targetY + 1.0, fromBehind ? 2.5 : -2.5);
  camera.lookAt(0, targetY, 0);
  renderer.render(scene, camera);
  const portrait = renderer.domElement.toDataURL('image/webp', 0.92);
  material.dispose();
  if (accessory) disposeObject3D(accessory.root);
  cache.set(key, portrait);
  return portrait;
}
