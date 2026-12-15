import * as THREE from 'three';
import { QUALITY } from '../perf';

const segments = QUALITY.mobile ? 48 : 96;

/** One reusable mesh. The lead pulse, orbiting crests and outer echo share a buffer. */
function ribbons() {
  const positions: number[] = [], indices: number[] = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i <= segments; i++) {
      const n = positions.length / 3;
      const angle = i * Math.PI * 2 / segments;
      positions.push(angle, -1, layer, angle, 1, layer);
      if (i < segments) indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Consecutive positive choices charge the wave. Its light fades independently
 * of the streak, so a long fight between gates never breaks the chain. */
export class GateWave {
  private readonly uniforms = {
    age: { value: 0 }, power: { value: 0 }, radius: { value: 1 }, fade: { value: 0 },
  };
  readonly mesh = new THREE.Mesh(ribbons(), new THREE.ShaderMaterial({
    uniforms: this.uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      uniform float age, power, radius, fade;
      varying vec4 ink;
      varying float offset;
      void main() {
        float a = position.x;
        offset = position.y;
        float layer = position.z;
        float spark = 1. - smoothstep(0., 0.8, age);
        float pulse = 0.5 + 0.5 * sin(4. * a - 5. * age);
        float crest = pulse * pulse * pulse;
        float width = 0.13 + power * 0.11;
        float r = radius;
        float y = 0.095;
        float alpha = 0.58 + 0.42 * pulse;
        float gold = 0.68 * power * crest;
        if (layer < 0.5) {
          r += (0.11 + power * 0.16) * pulse - 0.36 * spark;
          y += (0.12 + 0.50 * power) * crest;
          width += 0.1 * spark;
        } else if (layer < 1.5) {
          r += 0.2 + (1. - spark) * (0.52 + power * 0.7);
          alpha = spark;
          gold = power;
        } else {
          float trail = 0.5 + 0.5 * cos(3. * a + age * 4.);
          r += 0.23 + 0.32 * trail;
          width *= 0.7;
          y += 0.72 * trail;
          alpha = trail * trail * power;
          gold = 1.;
        }
        r += offset * width;
        vec3 pos = vec3(sin(a) * r, y, cos(a) * r * 0.91);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
        ink = vec4(mix(vec3(0.015, 0.74, 1.), vec3(1., 0.69, 0.065), gold), fade * alpha);
      }`,
    fragmentShader: `
      varying vec4 ink;
      varying float offset;
      void main() {
        float glow = 1. - abs(offset);
        float outA = ink.a * glow;
        if (outA < 0.01) discard;
        float core = smoothstep(0.67, 0.98, glow);
        gl_FragColor = vec4(mix(ink.rgb, vec3(1.), core * 0.82), outA);
      }`,
  }));
  private streak = 0;
  private start = 0;

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  reset() {
    this.streak = 0;
    this.mesh.visible = false;
  }

  collect(positive: boolean, time: number) {
    if (!positive) return this.reset();
    this.start = time;
    this.streak = Math.min(6, this.streak + 1);
    this.uniforms.power.value = (this.streak - 1) / 5;
    this.mesh.visible = true;
  }

  update(time: number, radius: number) {
    if (!this.mesh.visible) return;
    const age = time - this.start;
    const remaining = 0.55 + 0.49 * this.streak - age;
    if (remaining <= 0) {
      this.mesh.visible = false;
      return;
    }
    this.uniforms.age.value = age;
    this.uniforms.radius.value = radius + 0.52;
    this.uniforms.fade.value = Math.min(1, remaining * 1.6);
    // Skip the outgoing pulse once it has dissipated. Gold arcs start at gate three.
    const layers = this.streak >= 3 ? 3 : age < 0.8 ? 2 : 1;
    this.mesh.geometry.setDrawRange(0, layers * segments * 6);
  }
}
