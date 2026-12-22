import * as THREE from 'three';
import type { LivingSpan } from './art/spans';

/** What the glow needs to know about a gate. */
interface LitGate {
  x: number;
  z: number;
  width: number;
  compact: boolean;
  triggered: boolean;
  visual: { root: THREE.Object3D; frameMat: { color: THREE.Color } };
}

interface Scenery {
  propChunks: readonly LivingSpan[];
}

const MAX = 128;
const STRIDE = 12;
const GATE_HEIGHT = 2.9;
/** Past this the haze has swallowed a lamp's halo. */
const FAR = -58;
const NEAR = 12;

/**
 * Light spilling from rail lamps, their crystals and the gates: soft additive rectangles, all in one
 * draw. It reads like bloom without the full-screen passes, which phones cannot spare. Every halo
 * thins out with distance, so a line of far gates never adds up to a white wall behind the numbers.
 */
export class Glow {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly data = new Float32Array(MAX * STRIDE);
  private readonly buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE);
  private readonly ink = new THREE.Color();
  private count = 0;

  constructor() {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 1, 0, 1, 1, 0, 1, -1, 0, -1, -1, 0], 3));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('place', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    geo.setAttribute('shape', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
    geo.setAttribute('tint', new THREE.InterleavedBufferAttribute(this.buffer, 3, 8));
    geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 place; // centre, and 1 if it lies flat instead of standing up
        attribute vec4 shape; // half width, half height, how far light spills past them, strength
        attribute vec3 tint;
        varying vec2 at;
        varying vec3 size;
        varying vec3 ink;
        void main() {
          size = shape.xyz;
          at = position.xy * (size.xy + size.z);
          vec4 view = modelViewMatrix * vec4(place.xyz + (place.w > 0.5 ? vec3(at.x, 0., at.y) : vec3(at, 0.)), 1.);
          float haze = view.z * 0.021;
          ink = tint * (shape.w * exp(-haze * haze));
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec3 size;
        varying vec3 ink;
        void main() {
          float a = max(0., 1. - length(max(abs(at) - size.xy, 0.)) / size.z);
          gl_FragColor = vec4(ink * (a * a), 1.);
        }`,
    }));
    this.mesh.frustumCulled = false;
  }

  /** Called as the main draw begins, once this frame's transforms are final. */
  sync(gates: readonly LitGate[], world: Scenery, arrival: Scenery | null): void {
    this.count = 0;
    for (const gate of gates) {
      const { root, frameMat } = gate.visual;
      if (gate.triggered || gate.compact || !root.visible || gate.z > 3 || gate.z < -75) continue;
      const s = root.scale.x, half = gate.width * s / 2, tall = GATE_HEIGHT * s / 2;
      const { r, g, b } = frameMat.color, peak = 1 / Math.max(r, g, b, 0.01);
      this.ink.setRGB(r * peak, g * peak, b * peak);
      // A rim of light around the back, and a pool on the deck in front
      this.add(gate.x, root.position.y + tall, gate.z - 0.2, 0, half, tall, 0.5 * s, 0.75);
      this.add(gate.x, 0.05, gate.z + 0.5, 1, half * 0.86, 0.1, 1.5 * s, 0.3);
    }
    this.addLamps(world);
    if (arrival) this.addLamps(arrival);
    this.mesh.geometry.instanceCount = this.count;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * STRIDE);
    this.buffer.needsUpdate = true;
  }

  private addLamps(world: Scenery): void {
    for (const span of world.propChunks) {
      const from = span.matrixWorld.elements[14];
      this.ink.setHex(span.lampColor).convertLinearToSRGB();
      for (const lamp of span.lamps) {
        const z = from + lamp.z;
        // A stone knocked off the parapet takes its light with it
        if (z < FAR || z > NEAR || lamp.time >= 0) continue;
        this.add(lamp.x, 0.66, z, 1, 0.02, lamp.half, 0.8, 0.26);
        if (lamp.crystal) this.add(lamp.x, 1.4, z + 0.45, 0, 0, 0, 1.2, 0.6);
      }
    }
  }

  private add(x: number, y: number, z: number, flat: number, halfX: number, halfY: number, spill: number, strength: number): void {
    if (this.count === MAX) return;
    const d = this.data, i = this.count++ * STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = flat;
    d[i + 4] = halfX; d[i + 5] = halfY; d[i + 6] = spill; d[i + 7] = strength;
    d[i + 8] = this.ink.r; d[i + 9] = this.ink.g; d[i + 10] = this.ink.b;
  }
}
