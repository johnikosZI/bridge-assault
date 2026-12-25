// Offline only, shared by the portrait tool. Project each mesh into camera space
// before framing so antennae, capes and long barrels fit without fixed offsets.
import * as THREE from 'three';
import { buildCommanderModel, buildRewardPickupModel } from '../src/game/models';
import { preloadModels } from '../src/game/characterModels';
import { COMMANDER_CATALOG } from '../src/game/progression';
import { WEAPON_CATALOG } from '../src/game/marketplace';

export async function renderMarket() {
  await preloadModels();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight(0xfff1dc, 2.5);
  light.position.set(-2, 4, -3);
  const rim = new THREE.DirectionalLight(0xb7e3ff, 2.1);
  rim.position.set(3, 2, 1);
  scene.add(light, rim, new THREE.HemisphereLight(0xf0f8ff, 0xd8b296, 2));
  const files = {};
  function capture(name, model, hero) {
    const aspect = hero ? 1 : 1.5;
    renderer.setSize(192 * aspect, 192);
    const camera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, .01, 100);
    camera.position.set(hero ? 4 : 9, hero ? 2 : 4, hero ? -10 : -6);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.add(model);
    model.updateMatrixWorld();
    const bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    model.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      const matrix = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
      for (let i = 0; i < positions.count; i++) bounds.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(matrix));
    });
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    camera.translateX(center.x);
    camera.translateY(center.y);
    camera.zoom = 1.95 / Math.max(size.x / aspect, size.y);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    files[name] = renderer.domElement.toDataURL('image/webp', .92);
    scene.remove(model);
  }
  for (const { id } of COMMANDER_CATALOG) capture(id, buildCommanderModel(id).root, true);
  for (const { kind } of WEAPON_CATALOG) capture(kind, buildRewardPickupModel(kind), false);
  renderer.dispose();
  return files;
}
