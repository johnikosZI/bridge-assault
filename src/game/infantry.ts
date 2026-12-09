import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// One low-poly figure per instance lets the final army cover the deck on phones.
export function infantryGeometry(friendly = false) {
  const parts: THREE.BufferGeometry[] = [];
  function part(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    geometry.translate(x, y, z);
    const tint = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  part(new THREE.BoxGeometry(0.26, 0.26, 0.18), friendly ? 0x389fee : 0xe63e4a, 0, 0.31, 0);
  part(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 6), friendly ? 0x9cddff : 0xff7771, 0, 0.53, 0);
  part(new THREE.BoxGeometry(0.19, 0.045, 0.035), 0x351b2b, 0, 0.52, 0.12);
  for (const side of [-1, 1]) part(new THREE.BoxGeometry(0.095, 0.18, 0.13), 0x542631, side * 0.072, 0.095, 0);
  part(new THREE.BoxGeometry(0.07, 0.35, 0.07), 0xa8acae, 0.18, 0.34, 0.04);
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}
