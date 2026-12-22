import * as THREE from 'three';

/**
 * Shape and material for the tumbling debris: one tapered block, stretched per piece into plates,
 * splinters or rubble. Each face is shaded once per vertex against a fixed overhead light, so pieces
 * read as solid while they spin without the cost of a lit material.
 */
export function createDebrisParts(): { geo: THREE.BufferGeometry; mat: THREE.MeshBasicMaterial } {
  const geo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  const position = geo.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0) position.setXYZ(i, position.getX(i) * 0.62, position.getY(i), position.getZ(i) * 0.8);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
      vColor.xyz *= 0.36 + 0.7 * max(0.0, dot(normalize(mat3(instanceMatrix) * normal), vec3(0.35, 0.83, 0.43)));
      #endif`
    );
  };
  mat.customProgramCacheKey = () => 'debris';
  return { geo, mat };
}
