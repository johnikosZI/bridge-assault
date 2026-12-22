import * as THREE from 'three';
import { GREED } from '../greed';
import { lit } from '../perf';
import { createGreedTexture, gateCanvasSize, type GreedCard } from '../textures';
import type { GateVisual } from '../models';
import { Facets } from './facets';

const gold = 0xffb52e, paleGold = 0xffe9a0, soot = 0x19141f, iron = 0x332a3d, bone = 0xfff4d6, ember = 0xff2d3c;
const jade = 0x0f7a55, paleJade = 0x54e6a4;
export const GREED_GATE_HEIGHT = 2.85;
const H = GREED_GATE_HEIGHT;

const frames = new Map<string, THREE.BufferGeometry>();

/** The mouth of a crowned beast: horns on the posts, eyes in the lintel, teeth closing over the panel. */
function maw(width: number): Facets {
  const b = new Facets(false);
  const half = width / 2;
  for (const s of [-1, 1]) {
    const x = s * (half + 0.06);
    b.loft(x, 0, 4, [[0, 0.36, 0.4, soot], [0.34, 0.34, 0.38, gold], [0.46, 0.24, 0.27, soot], [H - 0.3, 0.2, 0.24, gold], [H - 0.1, 0.3, 0.32, soot], [H + 0.36, 0.28, 0.3, soot]]);
    b.block(x, 1.45, 0, 0.5, 0.14, 0.5, gold);
    // Horns sweep out and up, well past the posts
    b.loft(x, 0, 5, [[H + 0.2, 0.25, 0.25, iron], [H + 0.62, 0.2, 0.2, gold, s * 0.3], [H + 0.74, 0.19, 0.19, bone, s * 0.36], [H + 1.35, 0, 0, bone, s * 0.34]]);
  }
  // Brow, drawn down towards the middle so the eyes scowl
  b.block(0, H + 0.24, 0.02, width + 0.3, 0.56, 0.44, soot);
  b.block(0, H + 0.55, 0.02, width + 0.24, 0.1, 0.52, gold);
  for (const s of [-1, 1]) {
    b.triangle([s * 0.22, H + 0.2, 0.3], [s * 0.86, H + 0.46, 0.3], [s * 0.72, H + 0.12, 0.3], ember, 1, true);
    b.triangle([s * 0.4, H + 0.22, 0.32], [s * 0.72, H + 0.36, 0.32], [s * 0.62, H + 0.19, 0.32], paleGold, 1, true);
    b.triangle([s * 0.1, H + 0.3, 0.33], [s * 1, H + 0.66, 0.33], [s * 0.98, H + 0.5, 0.33], gold, 1, true);
  }
  // Teeth hang over the top of the panel and stand along its foot, clear of the text
  const teeth = Math.round(width / 0.42);
  for (let i = 0; i < teeth; i++) {
    const x = (i + 0.5) / teeth * width - half, long = i % 2 ? 0.3 : 0.46;
    b.triangle([x - 0.17, H, 0.2], [x + 0.17, H, 0.2], [x, H - long, 0.26], bone, 1, true);
  }
  for (const s of [-1, 1]) b.triangle([s * half, 0.05, 0.2], [s * (half - 0.42), 0.05, 0.2], [s * (half - 0.16), 0.66, 0.26], bone, 1, true);
  // Crown
  const top = H + 0.6;
  b.block(0, top + 0.1, 0, 1.6, 0.22, 0.4, gold);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.36, tall = i === 0 ? 0.95 : i % 2 ? 0.5 : 0.72;
    b.loft(x, 0, 4, [[top + 0.18, 0.19, 0.14, gold], [top + 0.2 + tall, 0, 0, gold, i * 0.07]]);
    b.gem(x + i * 0.07, top + 0.2 + tall, 0, 0.1, 0.22, i % 2 ? ember : paleGold);
  }
  b.gem(0, top + 0.12, 0.22, 0.15, 0.32, ember);
  return b;
}

/** A paymaster's booth: stacked coins for posts and one great coin above the lintel. */
function paymaster(width: number): Facets {
  const b = new Facets(false);
  const half = width / 2;
  for (const s of [-1, 1]) {
    const x = s * (half + 0.08);
    for (let i = 0; i < 9; i++) {
      const y = i * (H / 9), r = 0.3 + (i % 2 ? 0 : 0.035);
      b.loft(x + (i % 3 - 1) * 0.025, 0, 10, [[y, r, r, i % 2 ? 0xd98a12 : gold], [y + H / 9 - 0.03, r, r, paleGold]]);
    }
    b.gem(x, H + 0.2, 0, 0.17, 0.46, paleJade);
  }
  b.block(0, H + 0.12, 0, width + 0.1, 0.24, 0.4, jade);
  b.block(0, H + 0.26, 0, width + 0.2, 0.07, 0.46, gold);
  // The coin: a rim, a face and an open shackle, so it reads as a debt struck off and not as another crown
  const disc = (r: number, z: number, y: number, color: number) => {
    const sides = 20;
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, c = (i + 1) / sides * Math.PI * 2;
      b.triangle([0, y, z], [Math.cos(a) * r, y + Math.sin(a) * r, z], [Math.cos(c) * r, y + Math.sin(c) * r, z], color, 2, true);
    }
  };
  // Faces the squad, away from the sun, so it is painted twice as bright
  const y = H + 1.12;
  disc(0.92, 0.1, y, 0xe08c10);
  disc(0.84, 0.13, y, 0xffe27a);
  disc(0.66, 0.15, y, 0xffc93f);
  // Tick mark
  b.triangle([-0.42, y + 0.02, 0.18], [-0.24, y + 0.16, 0.18], [-0.08, y - 0.34, 0.18], 0x0f5a3e, 1, true);
  b.triangle([-0.24, y + 0.16, 0.18], [-0.08, y - 0.06, 0.18], [-0.08, y - 0.34, 0.18], 0x0f5a3e, 1, true);
  b.triangle([-0.08, y - 0.34, 0.18], [-0.08, y - 0.06, 0.18], [0.46, y + 0.36, 0.18], 0x0f5a3e, 1, true);
  b.triangle([-0.08, y - 0.06, 0.18], [0.3, y + 0.46, 0.18], [0.46, y + 0.36, 0.18], 0x0f5a3e, 1, true);
  return b;
}

/** One lit mesh for the frame and one for the panel: the same two draws as any other gate. */
export function buildGreedGate(card: GreedCard, width: number): GateVisual {
  const root = new THREE.Group();
  const key = `${card.kind}|${width}`;
  let geometry = frames.get(key);
  if (!geometry) {
    geometry = (card.kind === 'greed' ? maw : paymaster)(width).geometry();
    geometry.userData.shared = true;
    frames.set(key, geometry);
  }
  const { w, h } = gateCanvasSize(false, width / H);
  const { canvas, texture, draw } = createGreedTexture(card, w, h);
  const panelMat = new THREE.MeshBasicMaterial({ map: texture, transparent: false, opacity: 1, toneMapped: false, fog: false });
  let plane = frames.get(`panel|${width}`);
  if (!plane) {
    plane = new THREE.PlaneGeometry(width, H);
    plane.userData.shared = true;
    frames.set(`panel|${width}`, plane);
  }
  const slab = new THREE.Mesh(plane, panelMat);
  slab.position.y = H / 2 + 0.05;
  const frameMat = lit({ vertexColors: true, color: 0xffffff, emissive: card.kind === 'greed' ? 0x3a1508 : 0x5c4210, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.2 });
  root.add(slab, new THREE.Mesh(geometry, frameMat));
  return { root, panelMat, frameMat, canvas, texture, refresh: (_, value) => {
    if (card.kind !== 'cashOut' || card.gold === value) return;
    card.gold = value;
    draw(card);
    texture.needsUpdate = true;
  } };
}

/** Hangs over a cursed boss. One shared mesh: only one boss is ever cursed at a time. */
export function buildCurseCrown(): THREE.Mesh {
  const b = new Facets(false);
  b.loft(0, 0, 8, [[0, 0.62, 0.62, soot], [0.12, 0.66, 0.66, gold], [0.3, 0.68, 0.68, soot]]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, x = Math.sin(a) * 0.62, z = Math.cos(a) * 0.62, tall = i % 2 ? 0.5 : 0.86;
    b.loft(x, z, 4, [[0.24, 0.19, 0.19, gold], [0.28 + tall, 0, 0, gold, x * 0.28, z * 0.28]]);
    b.gem(x * 1.3, 0.3 + tall, z * 1.3, 0.09, 0.22, i % 2 ? ember : bone);
    b.gem(x * 1.08, 0.14, z * 1.08, 0.1, 0.24, ember);
  }
  const geometry = b.geometry();
  geometry.userData.shared = true;
  const material = lit({ vertexColors: true, color: 0xffffff, emissive: 0x7a2608, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.3 });
  material.userData.shared = true;
  return new THREE.Mesh(geometry, material);
}

/** Height of the head on a boss's torso group: shoulder spikes and horns often reach higher, so only its middle counts. */
export function helmetTop(torso: THREE.Object3D): number {
  let top = 0;
  for (const part of torso.children) {
    if (!(part instanceof THREE.Mesh) || !part.visible) continue;
    const at = part.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      if (Math.abs(at.getX(i) * part.scale.x + part.position.x) < 0.3) top = Math.max(top, at.getY(i) * part.scale.y + part.position.y);
    }
  }
  return top || 2.4;
}

const COINS = 72;
const FLIGHT = 1.5;

/** The jackpot: coins burst out of the fallen boss, hang for a beat, then pour into the squad. One draw call. */
export class CoinShower {
  readonly mesh: THREE.InstancedMesh;
  private readonly start = new Float32Array(COINS * 4);
  private readonly dummy = new THREE.Object3D();
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private time = -1;
  private x = 0;
  private z = 0;

  constructor() {
    const geometry = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 10).rotateX(Math.PI / 2);
    const material = lit({ color: gold, emissive: 0xb35a00, emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.5 });
    this.mesh = new THREE.InstancedMesh(geometry, material, COINS);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    // Even fan with a little scatter: angle, reach, height, delay
    for (let i = 0; i < COINS; i++) {
      this.start.set([i * 2.39996, 1.2 + (i * 7 % 11) * 0.3, 2.6 + (i * 5 % 13) * 0.24, (i * 3 % 17) * 0.025], i * 4);
    }
  }

  burst(x: number, z: number): void {
    // The banner and the gold popup still tell the story
    if (this.calm.matches) return;
    this.time = 0;
    this.x = x;
    this.z = z;
    this.mesh.visible = true;
  }

  reset(): void {
    this.time = -1;
    this.mesh.visible = false;
  }

  update(dt: number, squadX: number, scroll: number): void {
    if (this.time < 0) return;
    this.time += dt;
    this.z += scroll;
    if (this.time > FLIGHT + 0.45) { this.reset(); return; }
    const { dummy, start } = this;
    for (let i = 0; i < COINS; i++) {
      const o = i * 4;
      const t = Math.min(1, Math.max(0, (this.time - start[o + 3]) / FLIGHT));
      const out = 1 - (1 - Math.min(1, t * 2.2)) ** 3;
      const home = THREE.MathUtils.smoothstep(t, 0.5, 1);
      const x = this.x + Math.sin(start[o]) * start[o + 1] * out;
      const z = this.z + Math.cos(start[o]) * start[o + 1] * 0.7 * out;
      const y = 1.4 + start[o + 2] * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.72);
      dummy.position.set(THREE.MathUtils.lerp(x, squadX, home), THREE.MathUtils.lerp(y, 0.9, home), THREE.MathUtils.lerp(z, 0.4, home));
      dummy.rotation.set(t * 9 + i, t * 13 + i, 0);
      dummy.scale.setScalar(t <= 0 || t >= 1 ? 0 : 1.25 - 0.55 * home);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export const cursedScale = (stacks: number): number => 1 + GREED.growth * Math.min(stacks, 3);
