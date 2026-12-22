import * as THREE from 'three';
import { lit } from '../perf';
import { Facets, noise } from './facets';

/**
 * The Drowned Colossus: one merged mesh of rigid parts, each vertex carrying the index of the matrix that
 * moves it. A walking, grabbing giant therefore costs a single draw call and twenty uniforms, with no
 * skeleton and no skinning texture.
 */
const TORSO = 0, CORE = 1, PLATE_L = 2, PLATE_R = 3, HEAD = 4, JAW = 5, COLLAR = 18, CAPTIVES = 19;
const PARTS = 20;
/** First part of each arm: upper arm, forearm, palm, knuckles, fingertips, thumb. */
const ARM = [6, 12] as const;

/** Light channels a vertex can belong to. */
const GLOW = { none: 0, eyes: 1, core: 2, left: 3, right: 4 } as const;

const UPPER = 6.8;
const LOWER = 7.2;
const SHOULDER = new THREE.Vector3(5, 2.3, 0.2);
const NECK = new THREE.Vector3(0, 3.6, 1.1);

const BRONZE = 0xa8692f, UMBER = 0x693d22, TRIM = 0xe0a350, PATINA = 0x3f8f7d, DEEP = 0x274a48;
const STONE = 0x6f7a72, SHELL = 0xe6dfc0, KELP = 0x4d8a3c;

type Build = (b: Facets) => void;

function sculpt(): THREE.BufferGeometry {
  const position: number[] = [], color: number[] = [], normal: number[] = [], part: number[] = [], glow: number[] = [];
  const at = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const add = (index: number, build: Build, channel: number = GLOW.none, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const b = new Facets(false);
    build(b);
    const geo = b.geometry();
    geo.applyMatrix4(at.makeRotationFromEuler(euler.set(rx, ry, rz)).setPosition(x, y, z));
    position.push(...geo.getAttribute('position').array);
    color.push(...geo.getAttribute('color').array);
    normal.push(...geo.getAttribute('normal').array);
    for (let i = 0; i < geo.getAttribute('position').count; i++) { part.push(index); glow.push(channel); }
    geo.dispose();
  };
  const rand = noise(4907);
  /** A crust of shells: short open cones standing off the metal. */
  const barnacles = (index: number, x: number, y: number, z: number, spread: number, count: number, rx = 0, rz = 0) => {
    for (let i = 0; i < count; i++) {
      const r = 0.16 + rand() * 0.24;
      add(index, b => b.loft(0, 0, 5, [[0, r, r, SHELL], [r * 1.1, r * 0.5, r * 0.5, STONE]]), GLOW.none,
        x + (rand() - 0.5) * spread, y + (rand() - 0.5) * spread * 0.6, z + (rand() - 0.5) * spread * 0.5, rx, rand() * 3, rz);
    }
  };
  const kelp = (index: number, x: number, y: number, z: number, long: number, lean = 0) =>
    add(index, b => b.loft(0, 0, 3, [[-long, 0.03, 0.03, KELP], [-long * 0.5, 0.26, 0.1, KELP, lean], [0, 0.17, 0.12, PATINA]]), GLOW.none, x, y, z);

  // Torso. Everything under the ribs runs down into the dark, so the giant always has more body below.
  add(TORSO, b => {
    b.loft(0, 0, 8, [
      [-17, 3.5, 2.7, DEEP], [-8, 2.9, 2.2, DEEP], [-4.4, 3.1, 2.3, PATINA], [-3.7, 3.2, 2.4, UMBER],
      [-0.8, 4.4, 2.9, BRONZE], [2, 4.7, 2.8, UMBER], [3.4, 2.7, 2, PATINA], [3.9, 1.7, 1.5, DEEP],
    ]);
    b.loft(0, 0, 8, [[-4.4, 3.4, 2.6, TRIM], [-3.8, 3.5, 2.7, TRIM]]);
    b.loft(0, 0, 8, [[-0.95, 4.6, 3.05, TRIM], [-0.55, 4.65, 3.08, TRIM]]);
    // The furnace behind the breastplate
    b.loft(0, 1.35, 8, [[-0.9, 1.9, 1.7, DEEP], [1.9, 1.9, 1.7, DEEP]]);
    for (const s of [-1, 1]) {
      b.loft(s * 5, 0.1, 7, [[0.9, 2.3, 2.2, UMBER], [2, 2.6, 2.4, BRONZE], [3.3, 2, 1.9, PATINA], [4.2, 0.8, 0.8, STONE]]);
      b.loft(s * 5, 0.1, 7, [[1.7, 2.75, 2.55, TRIM], [2.1, 2.75, 2.55, TRIM]]);
      for (let i = 0; i < 3; i++) b.gem(s * (4 + i * 1.05), 4.3 - i * 0.35, -0.4, 0.42, 2.4 - i * 0.4, STONE, s * 0.4);
    }
    // A sunken galleon's keel for a spine
    for (let i = 0; i < 6; i++) b.block(0, 2.6 - i * 1.9, -2.7, 0.7, 1.5, 1.3, STONE, 0.5);
  });
  for (const s of [-1, 1]) {
    barnacles(TORSO, s * 5.4, 4.0, 0.9, 2.2, 7);
    barnacles(TORSO, s * 2.9, -2.4, 2.2, 1.8, 5, Math.PI / 2);
    kelp(TORSO, s * 3.2, 0.9, 2.75, 3.4, s * 0.3);
    kelp(TORSO, s * 4.1, 0.6, 2.4, 2.5, s * -0.2);
    kelp(TORSO, s * 6.4, 1.2, 1.6, 2.8, s * 0.3);
  }
  add(CORE, b => {
    b.gem(0, 0, 0, 1.15, 2.5, 0xffb13c);
    b.gem(0, 0, 0.35, 0.8, 1.7, 0xfff0a6);
  }, GLOW.core, 0, 0, 0, 0, 0.3);
  // Breastplate halves, hinged at the ribs
  for (const [index, s] of [[PLATE_L, -1], [PLATE_R, 1]]) {
    add(index, b => {
      b.block(-s * 1.05, 0, 0, 2.1, 3.1, 0.5, BRONZE, 0.86);
      b.block(-s * 1.05, 1.32, 0.12, 1.95, 0.3, 0.5, TRIM);
      b.block(-s * 1.05, -1.32, 0.12, 2.2, 0.3, 0.5, TRIM);
      b.gem(-s * 1.05, 0, 0.3, 0.5, 1.5, PATINA);
    });
    barnacles(index, -s * 1.1, -0.7, 0.35, 1.2, 4, Math.PI / 2);
  }

  // Head: a drowned king's helm, crown snapped on one side
  add(HEAD, b => {
    b.loft(0, 0.1, 8, [
      [-0.3, 1.5, 1.4, UMBER], [1.1, 2.15, 2, BRONZE], [2.5, 2.3, 2.15, BRONZE], [3.7, 2, 1.9, PATINA], [4.7, 1, 1, STONE],
    ]);
    b.block(0, 2.95, 1.85, 4, 0.75, 1, UMBER, 0.86); // brow
    b.block(0, 1.75, 2.15, 0.62, 2.1, 0.8, TRIM, 0.6); // nose guard
    for (const s of [-1, 1]) {
      b.block(s * 1.75, 1.2, 1.2, 0.85, 2.5, 1.7, BRONZE, 0.8); // cheek
      b.block(s * 1, 2.2, 1.85, 1.35, 0.95, 0.5, 0x10201f); // socket
      b.loft(s * 2.3, 0, 5, [[1.5, 0.75, 0.75, STONE], [2.6, 0.55, 0.55, STONE, s * 0.7], [4.2, 0.05, 0.05, SHELL, s * 1.5, 0.5]]);
    }
    b.loft(0, 0.1, 8, [[3.4, 2.4, 2.25, TRIM], [3.95, 2.45, 2.3, TRIM]]);
    const spikes = [2.1, 1.5, 2.4, 0.5, 0.9, 1.9, 1.3, 2.2];
    spikes.forEach((h, i) => {
      const a = (i / spikes.length) * Math.PI * 2;
      b.gem(Math.sin(a) * 2.1, 4 + h * 0.3, 0.1 + Math.cos(a) * 2, 0.36, h * 1.5, i % 3 ? TRIM : PATINA, Math.sin(a) * 0.3);
    });
  });
  for (const s of [-1, 1]) {
    add(HEAD, b => { b.gem(0, 0, 0, 0.46, 0.86, 0xffd257); b.gem(0, 0, 0.22, 0.26, 0.5, 0xffffd8); }, GLOW.eyes, s * 0.98, 2.22, 2.2);
    barnacles(HEAD, s * 1.5, 4.1, 0.8, 1.4, 4);
    kelp(HEAD, s * 1.9, 0.9, 1.6, 2.5, s * 0.4);
  }
  add(JAW, b => {
    b.block(0, -0.35, 1.2, 2.9, 1.1, 1.9, UMBER, 1.12);
    b.block(0, 0.2, 2.05, 2.6, 0.3, 0.4, TRIM);
    for (let i = -2; i <= 2; i++) b.gem(i * 0.52, 0.5, 2.05, 0.2, 0.8, SHELL);
  });
  for (let i = -2; i <= 2; i++) kelp(JAW, i * 0.55, -0.7, 1.9, 2.2 + (i % 2 ? 0.9 : 0), i * 0.14);

  for (const side of [0, 1] as const) {
    const s = side ? 1 : -1, arm = ARM[side], ember = side ? GLOW.right : GLOW.left;
    // Bones hang down -y from their joint
    add(arm, b => {
      b.loft(0, 0, 7, [[-UPPER, 0.95, 0.95, DEEP], [-UPPER * 0.72, 1.25, 1.2, BRONZE], [-UPPER * 0.3, 1.5, 1.4, PATINA], [0.3, 1.25, 1.2, DEEP]]);
      b.loft(0, 0, 7, [[-UPPER * 0.76, 1.45, 1.4, TRIM], [-UPPER * 0.7, 1.45, 1.4, TRIM]]);
    });
    add(arm + 1, b => {
      b.gem(0, 0, 0, 1.35, 2.7, STONE); // elbow
      b.loft(0, 0, 7, [[-LOWER, 1.1, 1, UMBER], [-LOWER * 0.86, 1.35, 1.2, BRONZE], [-LOWER * 0.4, 1.85, 1.65, BRONZE], [-LOWER * 0.16, 1.4, 1.3, UMBER], [0, 1, 1, DEEP]]);
      b.loft(0, 0, 7, [[-LOWER * 0.95, 1.5, 1.36, TRIM], [-LOWER * 0.88, 1.56, 1.42, TRIM]]);
      b.loft(0, 0, 7, [[-LOWER * 0.46, 1.98, 1.78, TRIM], [-LOWER * 0.41, 1.98, 1.78, TRIM]]);
    });
    for (let i = 0; i < 3; i++) add(arm + 1, b => b.gem(0, 0, 0, 0.34, 1.9, STONE), GLOW.none, s * 1.6, -2.4 - i * 1.1, 0, 0, 0, s * -1.1);
    barnacles(arm + 1, 0, -LOWER * 0.55, 1.4, 1.8, 6, Math.PI / 2);
    barnacles(arm, 0, -UPPER * 0.4, 1.2, 1.4, 4, Math.PI / 2);
    kelp(arm + 1, s * -0.6, -LOWER * 0.45, 1.5, 2.6, 0.3);

    // The hand reaches along +z, palm down
    add(arm + 2, b => {
      b.block(0, 0, 1.3, 3.1, 1.15, 2.7, BRONZE, 0.84);
      b.block(0, 0.55, 1.2, 2.3, 0.45, 1.9, UMBER, 0.7);
      b.block(0, 0.05, 0, 1.9, 1.3, 1, TRIM);
      for (let i = 0; i < 4; i++) b.gem((i - 1.5) * 0.8, 0.35, 2.45, 0.45, 1.05, STONE);
    });
    barnacles(arm + 2, s * 0.5, 0.75, 1, 1.4, 6);
    // Molten seams on the back of the hand: they brighten with every hit it has taken
    add(arm + 2, b => {
      b.block(-0.5, 0.8, 1.35, 0.17, 0.12, 1.7, 0xffb13c);
      b.block(0.45, 0.8, 0.95, 0.15, 0.12, 1.3, 0xffb13c);
      b.block(0, 0.8, 1.5, 1.3, 0.12, 0.15, 0xffb13c);
    }, ember);
    add(arm + 3, b => {
      for (let i = 0; i < 4; i++) b.block((i - 1.5) * 0.8, 0, 0.75, 0.68, 0.8, 1.65, i % 2 ? BRONZE : UMBER, 0.86);
    });
    add(arm + 4, b => {
      for (let i = 0; i < 4; i++) {
        b.gem((i - 1.5) * 0.8, 0, 0.02, 0.42, 0.95, STONE);
        b.block((i - 1.5) * 0.8, 0, 0.7, 0.6, 0.68, 1.35, i % 2 ? PATINA : BRONZE, 0.84);
      }
    });
    for (let i = 0; i < 4; i++) add(arm + 4, b => b.loft(0, 0, 4, [[0, 0.32, 0.27, STONE], [0.95, 0, 0, SHELL]]), GLOW.none, (i - 1.5) * 0.8, 0, 1.3, Math.PI / 2 + 0.25);
    add(arm + 5, b => {
      b.block(0, 0, 0.75, 0.82, 0.86, 1.7, BRONZE, 0.86);
      b.gem(0, 0, 1.55, 0.5, 0.95, STONE);
      b.block(0, 0, 2.1, 0.66, 0.7, 1.1, PATINA, 0.84);
    });
    add(arm + 5, b => b.loft(0, 0, 4, [[0, 0.32, 0.28, STONE], [0.9, 0, 0, SHELL]]), GLOW.none, 0, 0, 2.6, Math.PI / 2 + 0.2);
  }

  // Deck torn up around the waist when it comes through the bridge
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2, r = 3.9 + rand() * 0.9;
    add(COLLAR, b => b.block(0, 0.5, 0, 1.4 + rand(), 1.7 + rand() * 1.4, 0.8 + rand() * 0.6, i % 3 ? 0x3e5458 : 0x6b7f7c, 0.7), GLOW.none,
      Math.sin(a) * r, 0, Math.cos(a) * r * 0.72, Math.cos(a) * 0.55, a, -Math.sin(a) * 0.4);
  }
  // Troopers in the fist
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.72;
    add(CAPTIVES, b => {
      b.block(0, 0.35, 0, 0.46, 0.75, 0.34, 0x1e7bd6, 0.9);
      b.gem(0, 1, 0, 0.27, 0.56, 0x8fdcff);
      b.block(-0.36, 0.75, 0, 0.16, 0.62, 0.16, 0x46b0ff);
      b.block(0.36, 0.75, 0, 0.16, 0.62, 0.16, 0x46b0ff);
    }, GLOW.none, x, i % 2 ? 0.1 : -0.12, i % 2 ? 0.35 : 0, 0.25, 0, (i - 1.5) * -0.2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  geometry.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
  return geometry;
}

/** Where one hand is and how it is held. The arm behind it is solved from this. */
export interface HandPose {
  /** Wrist. */
  readonly at: THREE.Vector3;
  /** Direction the fingers point (yaw 0 = toward the squad) and how far they dip. */
  yaw: number;
  pitch: number;
  /** 0 open, 1 fist. */
  curl: number;
}

const ONE = new THREE.Vector3(1, 1, 1);
const DOWN = new THREE.Vector3(0, -1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class ColossusRig {
  readonly mesh: THREE.Mesh;
  /** Chest centre, and the way the chest faces. */
  readonly body = new THREE.Vector3(0, -20, -20);
  yaw = 0;
  lean = 0;
  roll = 0;
  readonly look = new THREE.Vector3(0, 1, 0);
  jaw = 0;
  /** 0 breastplate shut, 1 wide open. */
  open = 0;
  readonly hands: readonly [HandPose, HandPose] = [
    { at: new THREE.Vector3(), yaw: 0, pitch: 0, curl: 0 },
    { at: new THREE.Vector3(), yaw: 0, pitch: 0, curl: 0 },
  ];
  /** Hand holding troopers, or -1. */
  captor = -1;
  rubble = 0;
  readonly glow = { eyes: 1, core: 0, hands: [0, 0] as [number, number] };

  private readonly parts = Array.from({ length: PARTS }, () => new THREE.Matrix4());
  private readonly lights = [0, 0, 0, 0, 0];
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly m = new THREE.Matrix4();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private headYaw = 0;
  private headPitch = 0;

  constructor() {
    const material = lit({ vertexColors: true, roughness: 0.5, metalness: 0.45 });
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.uPart = { value: this.parts };
      shader.uniforms.uLight = { value: this.lights };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aPart; attribute float aGlow;
          uniform mat4 uPart[${PARTS}]; uniform float uLight[5];
          varying float vLit; varying float vDeep;`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          mat4 part = uPart[int(aPart + 0.5)];
          objectNormal = mat3(part) * objectNormal;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed = (part * vec4(transformed, 1.0)).xyz;
          vLit = uLight[int(aGlow + 0.5)];
          vDeep = smoothstep(1.5, 13.0, -transformed.y);`);
      // Glow is unlit colour on top, and whatever hangs below the deck sinks into the sea mist
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLit; varying float vDeep;')
        .replace('#include <opaque_fragment>', `
          outgoingLight = mix(outgoingLight, vColor.rgb * (0.35 + vLit), min(1.0, vLit * 1.4));
          outgoingLight = mix(outgoingLight, vec3(0.012, 0.075, 0.095), vDeep * 0.94);
          #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `${key}|colossus`;
    this.mesh = new THREE.Mesh(sculpt(), material);
    // Its parts move in the shader, far from where the geometry says they are
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** World position of the exposed chest. */
  heart(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0.5, 3.4).applyMatrix4(this.parts[TORSO]);
  }

  /** Solves the pose into part matrices. `dt` only eases the head. */
  update(dt: number): void {
    const p = this.parts;
    this.q.setFromEuler(this.e.set(this.lean, this.yaw, this.roll));
    p[TORSO].compose(this.body, this.q, ONE);
    p[CORE].makeRotationY(Math.PI * 0.5 * this.open).setPosition(0, 0.5, 2.55 + this.open * 0.7).premultiply(p[TORSO]);
    p[PLATE_L].makeRotationY(-2 * this.open).setPosition(-2.05, 0.5, 2.95).premultiply(p[TORSO]);
    p[PLATE_R].makeRotationY(2 * this.open).setPosition(2.05, 0.5, 2.95).premultiply(p[TORSO]);

    // The head turns to whatever it is looking at, within what a neck allows
    const neck = this.a.copy(NECK).applyMatrix4(p[TORSO]);
    const gaze = this.b.copy(this.look).sub(neck);
    const yaw = THREE.MathUtils.clamp(turn(Math.atan2(gaze.x, gaze.z) - this.yaw), -1.25, 1.25);
    const pitch = THREE.MathUtils.clamp(-Math.atan2(gaze.y + 2, Math.hypot(gaze.x, gaze.z)) - this.lean * 0.6, -0.5, 0.75);
    const ease = 1 - Math.exp(-dt * 5);
    this.headYaw += (yaw - this.headYaw) * ease;
    this.headPitch += (pitch - this.headPitch) * ease;
    p[HEAD].makeRotationFromEuler(this.e.set(this.headPitch, this.headYaw, 0)).setPosition(NECK).premultiply(p[TORSO]);
    p[JAW].makeRotationX(this.jaw * 0.55).setPosition(0, 0, 0.3).premultiply(p[HEAD]);

    for (const side of [0, 1] as const) this.solveArm(side);

    if (this.rubble > 0) p[COLLAR].makeScale(1, this.rubble, 1).setPosition(this.body.x, -0.35, this.body.z);
    else p[COLLAR].copy(ZERO);
    if (this.captor >= 0) p[CAPTIVES].makeTranslation(0, -1, 3).premultiply(p[ARM[this.captor] + 2]);
    else p[CAPTIVES].copy(ZERO);

    this.lights[GLOW.eyes] = this.glow.eyes;
    this.lights[GLOW.core] = this.glow.core;
    this.lights[GLOW.left] = this.glow.hands[0];
    this.lights[GLOW.right] = this.glow.hands[1];
  }

  private solveArm(side: 0 | 1): void {
    const p = this.parts, arm = ARM[side], s = side ? 1 : -1, hand = this.hands[side];
    const shoulder = this.a.copy(SHOULDER);
    shoulder.x *= s;
    shoulder.applyMatrix4(p[TORSO]);
    const reach = this.b.copy(hand.at).sub(shoulder);
    const length = Math.max(0.5, reach.length());
    // Past its reach the arm stretches a little rather than letting go of what the hand is doing
    const stretch = Math.max(1, length / ((UPPER + LOWER) * 0.985));
    const upper = UPPER * stretch, lower = LOWER * stretch;
    reach.divideScalar(length);
    const along = THREE.MathUtils.clamp((upper * upper - lower * lower + length * length) / (2 * length), -upper, upper);
    const out = Math.sqrt(Math.max(0, upper * upper - along * along));
    // Elbows ride up and away from the chest
    const pole = this.c.set(s * 0.75, 0.9, -0.35).applyQuaternion(this.q);
    pole.addScaledVector(reach, -pole.dot(reach)).normalize();
    const elbow = this.d.copy(shoulder).addScaledVector(reach, along).addScaledVector(pole, out);

    this.scale.set(1, stretch, 1);
    p[arm].compose(shoulder, this.q2.setFromUnitVectors(DOWN, this.c.copy(elbow).sub(shoulder).normalize()), this.scale);
    p[arm + 1].compose(elbow, this.q2.setFromUnitVectors(DOWN, this.c.copy(hand.at).sub(elbow).normalize()), this.scale);

    this.q2.setFromEuler(this.e.set(hand.pitch, hand.yaw, 0));
    p[arm + 2].compose(hand.at, this.q2, ONE);
    p[arm + 3].makeRotationX(hand.curl * 1.45 - 0.08).setPosition(0, 0, 2.6).premultiply(p[arm + 2]);
    p[arm + 4].makeRotationX(hand.curl * 1.6 + 0.1).setPosition(0, 0, 1.55).premultiply(p[arm + 3]);
    // Thumbs sit on the inside, toward the other hand
    this.m.makeRotationFromEuler(this.e.set(0.15 + hand.curl * 0.8, -s * (0.95 - hand.curl * 0.75), 0));
    p[arm + 5].copy(this.m).setPosition(-s * 1.35, -0.1, 0.7).premultiply(p[arm + 2]);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

export function turn(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export type Mark = 'lane' | 'shadow' | 'ring' | 'safe';
const MARKS: Record<Mark, number> = { lane: 0, shadow: 1, ring: 2, safe: 3 };
const MAX_MARKS = 8;

/** Everything the giant paints on the deck (danger lanes, fist shadows, the rescue clock, the way out) in one draw. */
export class DeckMarks {
  readonly mesh: THREE.InstancedMesh;
  private readonly info: THREE.InstancedBufferAttribute;
  private readonly m = new THREE.Matrix4();
  private readonly time = { value: 0 };
  private count = 0;

  constructor() {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(MAX_MARKS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aInfo', this.info);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: this.time },
      // Drawn over deck decals of the same height
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: /* glsl */ `
        attribute vec4 aInfo; // kind, progress, half width, half length
        varying vec4 vInfo; varying vec2 vAt;
        void main() {
          vInfo = aInfo;
          vAt = position.xz * aInfo.zw;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec4 vInfo; varying vec2 vAt;
        float band(float v, float w) { return smoothstep(w, w - 0.08, v); }
        void main() {
          float kind = vInfo.x, p = vInfo.y;
          vec2 half2 = vInfo.zw;
          vec2 edge = half2 - abs(vAt);
          float rim = min(edge.x, edge.y);
          vec3 color = vec3(1.0, 0.3, 0.12); float alpha = 0.0;
          if (kind < 0.5) {
            // Fills from the far end as the blow comes; chevrons run at the squad
            float filled = step((vAt.y + half2.y) / (2.0 * half2.y), p);
            float chevron = step(0.62, fract((vAt.y - abs(vAt.x) * 0.7) / 3.4 - uTime * 1.5));
            float hot = smoothstep(0.75, 1.0, p);
            color = mix(color, vec3(1.0, 0.86, 0.4), max(band(rim, 0.3), hot * 0.45));
            alpha = max(0.15 + filled * 0.27 + chevron * 0.24, band(rim, 0.3) * 0.95);
          } else if (kind < 1.5) {
            float d = length(vAt / half2);
            color = vec3(0.01, 0.03, 0.05);
            alpha = smoothstep(1.0, 0.45, d) * p * 0.72;
          } else if (kind < 2.5) {
            float r = length(vAt) / half2.x;
            float clock = fract(atan(vAt.x, -vAt.y) / 6.2831853 + 1.0);
            float ring = smoothstep(0.78, 0.81, r) * smoothstep(1.0, 0.97, r);
            float ticks = step(0.55, r) * step(r, 0.74) * step(min(abs(vAt.x), abs(vAt.y)), 0.13);
            color = mix(vec3(0.35, 0.08, 0.05), vec3(1.0, 0.82, 0.3), step(clock, p));
            alpha = max(ring * 0.95, max(ticks * 0.9, smoothstep(0.8, 0.2, r) * 0.2));
          } else {
            float arrow = step(0.5, fract((vAt.y + abs(vAt.x) * 0.8) / 3.0 + uTime * 0.9));
            float dash = step(0.4, fract(vAt.y / 2.2));
            color = vec3(0.55, 1.0, 0.92);
            alpha = max(arrow * 0.3 * step(abs(vAt.x), half2.x * 0.55), band(edge.x, 0.22) * dash * 0.85);
          }
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(color, alpha);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, MAX_MARKS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  begin(time: number): void {
    this.count = 0;
    this.time.value = time;
  }

  put(kind: Mark, x: number, z: number, halfW: number, halfL: number, progress: number): void {
    if (this.count >= MAX_MARKS) return;
    const y = kind === 'shadow' ? 0.05 : 0.07;
    this.mesh.setMatrixAt(this.count, this.m.makeScale(halfW, 1, halfL).setPosition(x, y, z));
    this.info.setXYZW(this.count++, MARKS[kind], progress, halfW, halfL);
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.info.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
