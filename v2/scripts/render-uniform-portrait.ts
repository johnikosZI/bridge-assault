import * as THREE from 'three';
import { disposeObject3D } from '../src/game/models';
import { getTrooperGeometry, SOLDIER_HIP_Y, SOLDIER_LEG_X } from '../src/game/soldiers';
import { SquadTrail } from '../src/game/squadTrail';
import { SquadTrophy } from '../src/game/trophies';
import type { BiomeId, Trophy } from '../src/game/types';

// Asset authoring under Vite. Save each returned image in public/uniforms/<uniform>-<trophy>.webp.
let renderer: THREE.WebGLRenderer | undefined;

export function renderUniformPortrait(uniform: BiomeId | null, trophy: Trophy | null): string {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({alpha: true, antialias: true});
    renderer.setSize(768, 640, false);
  }
  const scene = new THREE.Scene();
  const geometry = getTrooperGeometry(uniform, true);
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
  const height = trophy === 'horns' ? 0.82 : 0.68;
  const camera = new THREE.OrthographicCamera(-height * 1.2, height * 1.2, height, -height, 0.01, 20);
  const targetY = trophy === 'horns' ? 0.68 : 0.5;
  camera.position.set(1.7, targetY + 1.0, -2.5);
  camera.lookAt(0, targetY, 0);
  renderer.render(scene, camera);
  const portrait = renderer.domElement.toDataURL('image/webp', 0.94);
  material.dispose();
  if (accessory) disposeObject3D(accessory.root);
  return portrait;
}
