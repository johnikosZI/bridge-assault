import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Render quality profile.
 *
 * Phones and tablets (coarse pointer) get a profile built around what mobile Safari is slow at:
 * a second (shadow-map) scene pass, MSAA resolves on a 3x screen, full PBR fragment shaders and a
 * high draw-call count. Desktop keeps real-time shadows, MSAA and PBR. `?gfx=mobile` / `?gfx=desktop`
 * forces a profile for testing.
 */
function detectMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const forced = new URLSearchParams(window.location.search).get('gfx');
  if (forced === 'mobile') return true;
  if (forced === 'desktop') return false;
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

export const IS_MOBILE = detectMobile();

export const QUALITY = {
  mobile: IS_MOBILE,
  /** 4x MSAA is resolved every frame; on a 460ppi phone the edges it smooths are already sub-pixel. */
  antialias: !IS_MOBILE,
  /** Real-time shadow map (a whole second scene pass). Mobile grounds everything with baked contact blobs. */
  shadows: !IS_MOBILE,
  shadowMapSize: 1024,
  /** Canvas resolution in device pixels: the starting value, then each step the governor may drop to. */
  pixelRatioSteps: IS_MOBILE ? [1.35, 1.15, 1.0, 0.88] : [2, 1.75, 1.5],
  /** Cheap Lambert shading instead of full PBR for every lit material. */
  lambert: IS_MOBILE,
  /** Troopers drawn at once. Mobile draws fewer, slightly larger and wider apart: same footprint. */
  maxSoldiers: IS_MOBILE ? 110 : 150,
  trooperScale: IS_MOBILE ? 1.06 : 1,
  /** Raiders drawn per horde. */
  hordeVisCap: IS_MOBILE ? 40 : 50,
  /** Debris pool and how much of each burst is spawned. */
  maxParticles: IS_MOBILE ? 150 : 440,
  burstScale: IS_MOBILE ? 0.6 : 1,
} as const;

// Three normally recomputes every descendant, even under hidden roots.
// All actors here are rigid meshes. Traverse parents first so an actor
// returning from a pool gets its current world transform on its first draw.
function updateTransform(object: THREE.Object3D): void {
  object.updateWorldMatrix(false, false);
}

export class BattleScene extends THREE.Scene {
  override updateMatrixWorld(): void {
    this.traverseVisible(updateTransform);
  }
}

export function createGameRenderer(): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: QUALITY.antialias,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY.pixelRatioSteps[0]));
  renderer.shadowMap.enabled = QUALITY.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  return renderer;
}

/**
 * Adaptive resolution: if a device cannot hold ~58 fps the canvas steps down through
 * QUALITY.pixelRatioSteps (desktop 2x -> 1.75x -> 1.5x, phones 1.35x -> 1.15x -> 1.0x -> 0.88x device pixels).
 * It never steps back up mid-session, so there is no oscillation.
 */
const SLOW_FRAME_SECONDS = 1 / 58;
const PERF_WINDOW_FRAMES = 90;

export class ResolutionGovernor {
  step = 0;
  private frames = 0;
  private time = 0;
  private misses = 0;
  private slowWindows = 0;

  reset() {
    this.frames = this.time = this.misses = this.slowWindows = 0;
  }

  /**
   * On phones react within two 45-frame windows. A few isolated long frames
   * shouldn't blur a whole run. Repeated missed refreshes warrant less work
   * even if quicker frames on a high-refresh display bring the average up.
   */
  sample(rawDt: number, renderer: THREE.WebGLRenderer, label: HTMLElement | null): void {
    if (rawDt > 0.25 || rawDt <= 0) return;
    this.frames += 1;
    this.time += rawDt;
    if (rawDt > 0.024) this.misses++;
    if (this.frames < (QUALITY.mobile ? 45 : PERF_WINDOW_FRAMES)) return;

    const average = this.time / this.frames;
    const misses = this.misses;
    this.misses = 0;
    if (label) label.textContent = (1 / average).toFixed(1) + ' FPS';
    this.frames = 0;
    this.time = 0;
    const steps = QUALITY.pixelRatioSteps;
    const nextStep = steps[this.step + 1];
    if (nextStep === undefined) return;
    // Reserve sub-1x rendering for sustained misses even at 1x. Keep the HUD at native resolution.
    const fallback = nextStep < 1;
    const threshold = fallback ? 1 / 55 : SLOW_FRAME_SECONDS;
    const slow = QUALITY.mobile
      ? average > threshold || misses >= (fallback ? 5 : 3)
      : average > threshold;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    if (this.slowWindows < (fallback ? 3 : 2)) return;

    this.slowWindows = 0;
    this.step += 1;
    // Never above what the screen can show (a 1x laptop panel gains nothing from the upper steps)
    const next = Math.min(window.devicePixelRatio || 1, nextStep);
    if (next < renderer.getPixelRatio()) renderer.setPixelRatio(next);
  }
}

// ---------------------------------------------------------------------------
// Lit material factory
// ---------------------------------------------------------------------------

export type LitMaterial = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;

export interface LitParams {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  emissiveMap?: THREE.Texture | null;
  roughness?: number;
  metalness?: number;
  flatShading?: boolean;
  vertexColors?: boolean;
  side?: THREE.Side;
}

/** How much of a metal's own colour its (lost) specular glints add back, on average. */
const METAL_SHEEN = 0.08;

/**
 * Albedo multiplier that makes a Lambert surface read like the PBR one it replaces. With no
 * environment map a PBR metal only keeps `1 - metalness` of its colour as diffuse and gets the rest
 * back as specular glints, so a plain Lambert copy would come out far too bright and flat.
 */
function lambertAlbedoScale(metalness: number): number {
  return 1 - metalness * (1 - METAL_SHEEN);
}

/**
 * Every lit surface in the game is created here: MeshStandardMaterial on desktop, MeshLambertMaterial
 * (a fraction of the fragment-shader cost) on mobile, colour-compensated so both read the same.
 * `userData.albedoScale` is the compensation, for code that re-tints `material.color` at runtime.
 */
export function lit(params: LitParams): LitMaterial {
  if (!QUALITY.lambert) {
    const material = new THREE.MeshStandardMaterial(params);
    material.userData.albedoScale = 1;
    return material;
  }
  const { roughness: _roughness, metalness = 0, ...rest } = params;
  const material = new THREE.MeshLambertMaterial(rest);
  const scale = lambertAlbedoScale(metalness);
  material.color.multiplyScalar(scale);
  material.userData.albedoScale = scale;
  return material;
}

/** Compensation factor `lit()` applied to this material's colour (1 on desktop). */
export function albedoScale(material: THREE.Material): number {
  return (material.userData.albedoScale as number | undefined) ?? 1;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

const paintColor = new THREE.Color();

/** Bakes a flat vertex colour into a geometry so differently coloured parts can share one material. */
export function paint<T extends THREE.BufferGeometry>(geo: T, hex: number): T {
  paintColor.setHex(hex);
  const count = geo.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = paintColor.r;
    colors[i * 3 + 1] = paintColor.g;
    colors[i * 3 + 2] = paintColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export interface MergeOptions {
  /** Objects (and their subtrees) to leave untouched: animated joints, meshes the engine scales or hides. */
  keep?: Iterable<THREE.Object3D>;
  /** Also flatten nested static sub-groups into this group. */
  deep?: boolean;
  /** Also merge blended meshes that share a material (only safe when they never overlap each other). */
  transparent?: boolean;
}

function isMergeable(mesh: THREE.Mesh, transparent: boolean): boolean {
  if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || !mesh.visible) return false;
  if (mesh.children.length > 0 || Array.isArray(mesh.material)) return false;
  // Blended surfaces are depth-sorted per object, and invisible ones are toggled by the engine
  return (transparent || !mesh.material.transparent) && mesh.material.visible;
}

/**
 * Collapses the static meshes of a rigid part into ONE mesh per material.
 *
 * A knight was ~29 draw calls and a barrel wall 26, almost all of them tiny boxes and cylinders that
 * never move relative to each other. Draw calls (not triangles) are what mobile Safari's WebGL layer
 * runs out of first, so every rigid group is baked down to one mesh per material when it is built.
 *
 * Only direct children are merged unless `deep` is set. Sprites, hidden meshes and (by default)
 * transparent meshes are left exactly where they are.
 */
export function mergeStaticMeshes(group: THREE.Object3D, options: MergeOptions = {}): void {
  const keep = new Set(options.keep ?? []);
  const deep = options.deep ?? false;
  const transparent = options.transparent ?? false;
  const byMaterial = new Map<THREE.Material, { parts: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>();
  const emptied: THREE.Object3D[] = [];

  const collect = (node: THREE.Object3D, parentMatrix: THREE.Matrix4 | null): void => {
    for (const child of [...node.children]) {
      if (keep.has(child)) continue;
      const mesh = child as THREE.Mesh;
      const isGroup = !mesh.isMesh && !(child as THREE.Sprite).isSprite && child.children.length > 0;
      if (!isGroup && !isMergeable(mesh, transparent)) continue;
      if (isGroup && (!deep || !child.visible)) continue;

      child.updateMatrix();
      const matrix = parentMatrix ? parentMatrix.clone().multiply(child.matrix) : child.matrix.clone();
      if (isGroup) {
        collect(child, matrix);
        if (child.children.length === 0) emptied.push(child);
        continue;
      }

      const material = mesh.material as THREE.Material;
      const baked = mesh.geometry.clone();
      baked.applyMatrix4(matrix);
      if (!mesh.geometry.userData.shared) mesh.geometry.dispose();
      node.remove(mesh);
      let entry = byMaterial.get(material);
      if (!entry) byMaterial.set(material, (entry = { parts: [], cast: false, receive: false }));
      entry.parts.push(baked);
      entry.cast ||= mesh.castShadow;
      entry.receive ||= mesh.receiveShadow;
    }
  };
  collect(group, null);
  for (const node of emptied) node.parent?.remove(node);

  for (const [material, entry] of byMaterial) {
    // mergeGeometries needs every part indexed or none, and the same attribute set on all of them
    const indexed = entry.parts.every((part) => part.index !== null);
    const textured = Boolean((material as THREE.MeshStandardMaterial).map);
    const parts = entry.parts.map((part) => {
      const flat = indexed || part.index === null ? part : part.toNonIndexed();
      if (flat !== part) part.dispose();
      if (!textured) flat.deleteAttribute('uv');
      return flat;
    });
    const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
    if (!merged) throw new Error('Static mesh merge failed: mismatched attributes');
    if (parts.length > 1) for (const part of parts) part.dispose();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = entry.cast;
    mesh.receiveShadow = entry.receive;
    group.add(mesh);
  }
}

// ---------------------------------------------------------------------------
// Baked contact shadows (mobile stand-in for the shadow map)
// ---------------------------------------------------------------------------

let blobGeo: THREE.BufferGeometry | null = null;
let blobMat: THREE.MeshBasicMaterial | null = null;

function getBlobMaterial(): THREE.MeshBasicMaterial {
  if (blobMat) return blobMat;
  // Soft-edged dark blob: solid core fading to nothing at the rim
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.5)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  blobMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.02, depthWrite: false });
  blobMat.userData.shared = true;
  return blobMat;
}

/**
 * Grounds an object with a soft baked shadow blob (`rx` x `rz` metres) where the shadow map would
 * have drawn its shadow. Does nothing on profiles that render real shadows.
 */
export function addContactShadow(parent: THREE.Object3D, rx: number, rz: number, x = 0, z = 0): THREE.Mesh | null {
  if (QUALITY.shadows) return null;
  if (!blobGeo) {
    blobGeo = new THREE.PlaneGeometry(2, 2);
    blobGeo.rotateX(-Math.PI / 2);
    blobGeo.userData.shared = true;
  }
  const blob = new THREE.Mesh(blobGeo, getBlobMaterial());
  blob.scale.set(rx, 1, rz);
  blob.position.set(x, 0.045, z);
  blob.renderOrder = 1;
  parent.add(blob);
  return blob;
}
