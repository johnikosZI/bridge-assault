import * as THREE from 'three';
import type { BiomeId } from '../types';
import { noise } from './facets';

const motes = {
  canyon: [0xffd07d, 0.8],
  magma: [0xff752b, 2.9],
  frost: [0xecffff, -1.5],
  toxic: [0xceff4e, 1.2],
  crimson: [0xffb54d, 1.7],
};

/** One additive pass for drifting embers, snow and dust along the outside
 * of the parapets. Only uniforms change while the bridge is moving. */
export function atmosphere(biome: BiomeId, edge: number) {
  const [color, velocity] = motes[biome];
  const random = noise(702);
  const positions: number[] = [];
  for (let i = 0; i < 260; i++) {
    positions.push((i % 2 ? 1 : -1) * (edge + 0.9 + random() * 5), random() * 12, random() * 64);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      elapsed: { value: 0 },
      travel: { value: 0 },
      velocity: { value: velocity },
      tint: { value: new THREE.Color(color) },
      size: { value: 1 },
      strength: { value: 1 },
    },
    vertexShader: `
      uniform float elapsed, travel, velocity, size;
      varying float opacity;
      void main() {
        float phase = position.z * 0.83;
        vec3 p = position;
        p.x += 0.46 * sin(elapsed + phase);
        p.y = mod(position.y + elapsed * velocity, 12.) - 5.;
        p.z = mod(position.z + travel, 64.) - 56.;
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(size * (0.72 + 0.28 * sin(phase)) / -view.z, 1., 16.);
        opacity = (1. - smoothstep(3.,6.,abs(p.y - 1.))) *
          smoothstep(-56.,-30.,p.z) * (0.68 + 0.32*sin(2.*elapsed + phase));
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying float opacity;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        float a = max(0.,1.-dot(p,p));
        gl_FragColor = vec4(tint, strength*opacity*a*a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
