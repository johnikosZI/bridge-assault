import * as THREE from 'three';
import { PartBuilder } from '../soldiers';
import { Facets, painted } from './facets';

/** Set pieces for the Gravewarden, the Titanbreaker and the two late ammos. One draw call each, and none while idle. */

const GHOST_TOP = new THREE.Color(0xeafff6), GHOST_HEM = new THREE.Color(0x2fae96);

function glow(opacity: number, blending: THREE.Blending): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity, depthWrite: false, toneMapped: false, blending,
  });
}

/** An instanced pool that uploads and draws only the instances placed this frame. */
class Batch {
  readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private count = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, private readonly max: number, order: number) {
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.tint);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  /** `light` scales the colour, which is how an additive instance fades out. */
  add(x: number, y: number, z: number, pitch: number, yaw: number, width: number, height: number, depth: number, light = 1): void {
    if (this.count >= this.max) return;
    const d = this.dummy;
    d.position.set(x, y, z);
    d.rotation.set(pitch, yaw, 0, 'YXZ');
    d.scale.set(width, height, depth);
    d.updateMatrix();
    this.mesh.setMatrixAt(this.count, d.matrix);
    this.mesh.setColorAt(this.count++, this.tint.setScalar(light));
  }

  commit(): void {
    const n = this.count;
    this.count = 0;
    this.mesh.visible = n > 0;
    this.mesh.count = n;
    if (!n) return;
    const { instanceMatrix, instanceColor } = this.mesh;
    instanceMatrix.clearUpdateRanges();
    instanceMatrix.addUpdateRange(0, n * 16);
    instanceMatrix.needsUpdate = true;
    instanceColor!.clearUpdateRanges();
    instanceColor!.addUpdateRange(0, n * 3);
    instanceColor!.needsUpdate = true;
  }
}

/** A hooded watchman with a raised bayonet whose coat thins to a wisp where the legs would be. Feet at 0. */
function ghostSoldier(): THREE.BufferGeometry {
  const b = new PartBuilder()
    .wedge(.36, .5, .3, .3, 0, .52, .04, 0xffffff)
    .wedge(.3, .1, .4, .2, 0, .2, .16, 0xffffff, .3)
    .box(.34, .32, .24, 0, .74, 0, 0xffffff)
    .wedge(.22, .46, .1, .28, 0, .92, .01, 0xffffff)
    .dome(.19, .22, 7, 0, 1.0, .02, 0xffffff)
    .box(.09, .26, .09, .24, .78, -.1, 0xffffff, -.9)
    .box(.09, .26, .09, -.2, .76, -.14, 0xffffff, -1.1)
    .box(.05, .07, .62, .06, .74, -.34, 0xffffff, .22)
    .cone(.05, .3, .06, .86, -.76, 0xffffff, -Math.PI / 2 + .22)
    // Watch lamp on the back, so each ghost has one bright point from the chase camera
    .box(.13, .16, .1, 0, .7, .19, 0xffffff);
  const geometry = b.build();
  geometry.userData.shared = false;
  const { position, normal, color } = geometry.attributes;
  const ink = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const lamp = position.getZ(i) > .13 && y > .6 && y < .8;
    // Unlit, so the key light is baked in
    const light = lamp ? 1.35 : .62 + .5 * Math.max(0, normal.getY(i) * .7 + normal.getZ(i) * .5 - normal.getX(i) * .3);
    ink.copy(GHOST_HEM).lerp(GHOST_TOP, THREE.MathUtils.smoothstep(y, .1, 1.1)).multiplyScalar(light);
    color.setXYZ(i, ink.r, ink.g, ink.b);
  }
  return geometry;
}

/** A comet-shaped wisp flying along -Z: pale round head, tail behind it. */
function wisp(): THREE.BufferGeometry {
  const b = new Facets(false);
  // Facets lofts along +Y, so the wisp is built upright and laid down
  for (const [r, length, color] of [[.3, 2.1, 0x2fae86], [.15, 1.1, 0xf2fff8]] as const) {
    b.loft(0, 0, 6, [
      [-length, 0, 0, color],
      [-.1, r, r, color],
      [.12, r * .8, r * .8, color],
      [r, 0, 0, color],
    ]);
  }
  const geometry = b.geometry();
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Unit-radius shockwave lying on the deck: a broken rim and jagged cracks running out to it. */
function crackedRing(): THREE.BufferGeometry {
  const b = new Facets();
  const at = (a: number, r: number): [number, number, number] => [Math.sin(a) * r, 0, Math.cos(a) * r];
  for (let i = 0; i < 22; i++) {
    const a = i * Math.PI / 11, next = a + Math.PI / 11 * .8;
    const inner = i % 3 ? .84 : .74;
    b.triangle(at(a, inner), at(a, 1), at(next, 1), 0xffd08a, 1, true);
    b.triangle(at(a, inner), at(next, 1), at(next, inner + .06), 0x5fe0d6, 1, true);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + (i % 2) * .16;
    const bend = a + (i % 2 ? .24 : -.2);
    b.triangle(at(a - .2, .16), at(a + .2, .16), at(bend, .5), 0xffe6b8, 1, true);
    b.triangle(at(bend - .09, .42), at(bend + .09, .42), at(a, .86), 0x5fe0d6, 1, true);
  }
  return b.geometry();
}

/** The Titan's gauntlet, knuckles down with its sole at y 0. The back of the hand faces the chase camera. */
function gauntlet(): THREE.Mesh {
  const BRONZE = 0xc4813f, BRIGHT = 0xffc877, DARK = 0x6f4326, SEA = 0x6ffff0, STEEL = 0x1d4a53;
  const b = new Facets();
  b.block(0, 3.0, -.1, 4.5, 2.4, 2.5, BRONZE, .9);
  for (let i = 0; i < 4; i++) {
    const x = -1.71 + i * 1.14;
    b.block(x, .85, .1, 1.04, 1.7, 2.7, BRONZE, 1.04);
    b.block(x, 1.86, .42, 1.0, .62, 2.35, BRIGHT, .72);
    b.block(x, .18, .16, 1.1, .36, 2.86, DARK);
  }
  b.block(-2.6, 2.05, -.5, .95, 1.9, 1.5, BRONZE, .8);
  b.block(-2.55, 1.05, -.6, 1.0, .5, 1.6, BRIGHT);
  // Rune plate on the back of the hand
  b.gem(0, 3.15, 1.26, .95, 1.9, BRIGHT);
  b.gem(0, 3.15, 1.62, .62, 1.3, SEA);
  b.loft(0, -.1, 8, [[4.1, 1.7, 1.25, STEEL], [4.75, 1.6, 1.25, STEEL]]);
  b.loft(0, -.1, 8, [[4.65, 2.3, 1.85, BRIGHT], [5.1, 2.45, 2.0, BRONZE], [6.2, 2.6, 2.15, DARK], [6.6, 2.35, 1.95, DARK]]);
  // Forearm: plated, banded with lit runes, and long enough to leave the top of the screen
  b.loft(0, -.1, 8, [[6.4, 1.75, 1.5, BRONZE], [10.4, 2.1, 1.8, STEEL], [11.1, 2.1, 1.8, BRONZE], [17, 2.5, 2.1, STEEL], [17.7, 2.5, 2.1, BRONZE], [34, 3, 2.6, DARK]]);
  for (const y of [7.6, 9.1, 12.6, 14.4]) b.block(0, y, 1.55 + y * .035, 1.5, .34, .5, SEA);
  for (const s of [-1, 1]) for (const y of [5.3, 5.95]) b.gem(s * 1.35, y, 1.72, .22, .44, 0xfff0c8);
  return painted(b);
}

export class WorldPowerArt {
  readonly root = new THREE.Group();
  readonly ghosts = new Batch(ghostSoldier(), glow(.78, THREE.NormalBlending), 27, 6);
  readonly wisps = new Batch(wisp(), glow(1, THREE.AdditiveBlending), 24, 7);
  readonly cracks = new Batch(crackedRing(), glow(1, THREE.AdditiveBlending), 8, 5);
  readonly fist = gauntlet();

  constructor() {
    this.fist.visible = false;
    this.fist.frustumCulled = false;
    this.root.add(this.cracks.mesh, this.ghosts.mesh, this.wisps.mesh, this.fist);
  }

  commit(): void {
    this.ghosts.commit();
    this.wisps.commit();
    this.cracks.commit();
  }
}
