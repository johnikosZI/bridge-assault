import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SOLDIER_HIP_Y, SOLDIER_LEG_X, type TrooperGeometry } from '../soldiers';

/** Body, rifle and both legs in one geometry. `limb` tells the shader which vertices stride, and which way. */
function assemble(kit: TrooperGeometry): THREE.BufferGeometry {
  const part = (source: THREE.BufferGeometry, limb: number) => {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, source.getAttribute(name).clone());
    geometry.setIndex(source.index!.clone());
    geometry.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(source.getAttribute('position').count).fill(limb), 1));
    return geometry.translate(limb * SOLDIER_LEG_X, 0, 0);
  };
  return mergeGeometries([part(kit.body, 0), part(kit.rifle, 0), part(kit.leg, -1), part(kit.leg, 1)]);
}

/** Every risen soldier on the bridge in one draw call, wearing whatever the squad has equipped. */
export class TurncoatRanks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly place: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private kit: THREE.BufferGeometry | null = null;
  private count = 0;

  constructor(private readonly capacity: number) {
    const dynamic = () => new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.place = dynamic();
    this.look = dynamic();
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('place', this.place);
    geometry.setAttribute('look', this.look);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 } }]),
      vertexColors: true,
      transparent: true,
      fog: true,
      vertexShader: `
        #define SIZE 1.35 // A head taller than the squad, so they read from across the arena
        uniform float time;
        attribute float limb;
        attribute vec4 place; // x, y, z, alpha
        attribute vec4 look;  // phase, stride, freed
        varying vec3 tint, facing, toEye;
        varying float height, alpha, freed;
        #include <fog_pars_vertex>
        void main() {
          vec3 p = position, n = normal;
          float w = time * 9.5 + look.x;
          float a = limb == 0. ? .13 * look.y : sin(w) * .72 * look.y * limb;
          float c = cos(a), s = sin(a);
          p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
          n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z);
          p.y += ${SOLDIER_HIP_Y} + abs(cos(w)) * .05 * look.y;
          height = p.y;
          // A slow sway keeps the dead from ever standing quite still.
          p.x += sin(time * 2.1 + look.x * 4.) * .035 * p.y;
          vec4 mvPosition = modelViewMatrix * vec4(p * SIZE + place.xyz, 1.);
          gl_Position = projectionMatrix * mvPosition;
          tint = color;
          facing = normalize(normalMatrix * n);
          toEye = -mvPosition.xyz;
          alpha = place.w;
          freed = look.z;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        varying vec3 tint, facing, toEye;
        varying float height, alpha, freed;
        #include <fog_pars_fragment>
        void main() {
          vec3 n = normalize(facing);
          float light = dot(tint, vec3(.3, .59, .11));
          float key = smoothstep(.02, .8, light);
          // The kit keeps its own light and dark, so a hat or a uniform still reads through the red.
          vec3 red = mix(vec3(.07, 0., .015), vec3(1., .07, .05), key);
          vec3 blue = mix(vec3(.01, .12, .3), vec3(.42, .92, 1.), key);
          vec3 ink = mix(mix(red, tint * vec3(1.05, .12, .1), .2), blue, freed);
          ink *= .62 + .5 * max(0., n.y * .7 + n.z * .55);
          float rim = pow(1. - abs(dot(n, normalize(toEye))), 2.);
          ink += mix(vec3(1., .1, .2), vec3(.4, .9, 1.), freed) * rim * .4;
          ink = mix(ink, vec3(1., .86, .5) * 1.4, step(.98, light) * (1. - freed)); // eyes
          // Solid from the chest up, thinning to mist at the boots.
          gl_FragColor = vec4(ink, alpha * mix(.28, .95, smoothstep(.02, .5, height)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // They bring their own light: only half the fog reaches them.
          vec3 clear = gl_FragColor.rgb;
          #include <fog_fragment>
          gl_FragColor.rgb = mix(clear, gl_FragColor.rgb, .5);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Cheap to call on every load: the geometry is only rebuilt when the equipped look changed. */
  wear(kit: TrooperGeometry): void {
    if (this.kit === kit.body) return;
    this.kit = kit.body;
    const { geometry } = this.mesh;
    geometry.dispose();
    const merged = assemble(kit);
    for (const [name, attribute] of Object.entries(merged.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(merged.index);
  }

  clear(): void {
    this.mesh.visible = false;
    this.mesh.geometry.instanceCount = 0;
  }

  begin(time: number): void {
    this.count = 0;
    this.mesh.material.uniforms.time.value = time;
  }

  add(x: number, y: number, z: number, phase: number, stride: number, freed: number, alpha: number): void {
    if (this.count >= this.capacity) return;
    this.place.setXYZW(this.count, x, y, z, alpha);
    this.look.setXYZW(this.count++, phase, stride, freed, 0);
  }

  commit(): void {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.instanceCount = this.count;
    if (!this.count) return;
    for (const attribute of [this.place, this.look]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * 4);
      attribute.needsUpdate = true;
    }
  }
}
