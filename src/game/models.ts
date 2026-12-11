import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addContactShadow, lit, mergeStaticMeshes, paint, type LitMaterial } from './perf';
import {
  BIOME_THEMES,
  createBarrelHpSprite,
  createBridgeTexture,
  createChasmTexture,
  createChevronTexture,
  createGateTexture,
  createHazardStripeTexture,
  createHpBarSprite,
  createRewardLabelSprite,
  createRockTexture,
  drawGateCanvas,
  getMysteryFrameTexture,
  isGatePositive,
  type BiomeTheme,
  type HpBarSprite,
} from './textures';
import { AMMO_COLORS, isAmmo } from './mastery';
import type { AmmoKind, BiomeId, CommanderId, EnemyArchetype, GateOp, Lane, CacheReward } from './types';
import { blasterModel, characterTemplate, tankModelTemplate } from './characterModels';

// ---------------------------------------------------------------------------
// Lane layout (2-lane and 3-lane bridges)
// ---------------------------------------------------------------------------

export interface LaneLayout {
  laneCount: 2 | 3;
  bridgeWidth: number;
  leftX: number;
  centerX: number;
  rightX: number;
  clampX: number;
  laneXs: number[];
}

export const BRIDGE_WIDTH = 9.0;
export const BRIDGE_WIDTH_3 = 12.6;
export const LANE_LEFT_X = -2.15;
export const LANE_RIGHT_X = 2.15;

const LAYOUT_2: LaneLayout = {
  laneCount: 2,
  bridgeWidth: BRIDGE_WIDTH,
  leftX: LANE_LEFT_X,
  centerX: 0,
  rightX: LANE_RIGHT_X,
  clampX: 3.25,
  laneXs: [LANE_LEFT_X, LANE_RIGHT_X],
};

const LAYOUT_3: LaneLayout = {
  laneCount: 3,
  bridgeWidth: BRIDGE_WIDTH_3,
  leftX: -3.8,
  centerX: 0,
  rightX: 3.8,
  clampX: 4.85,
  laneXs: [-3.8, 0, 3.8],
};

export function getLaneLayout(laneCount: 2 | 3): LaneLayout {
  return laneCount === 3 ? LAYOUT_3 : LAYOUT_2;
}

export function laneToX(lane: Lane, laneCount: 2 | 3 = 2): number {
  const layout = getLaneLayout(laneCount);
  if (lane === 'left') return layout.leftX;
  if (lane === 'right') return layout.rightX;
  return layout.centerX;
}

// ---------------------------------------------------------------------------
// Visual interfaces
// ---------------------------------------------------------------------------

export interface KnightVisual {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  slamRing: THREE.Mesh;
  slamFill: THREE.Mesh;
  shieldAura: THREE.Mesh;
  flashMaterials: LitMaterial[];
  /** Signature armor colour (death-burst debris). */
  bodyColor: number;
  baseEmissive: number;
  baseEmissiveIntensity: number;
  hpBar: HpBarSprite;
  towerShield: THREE.Group | null;
  rushArrow: { mesh: THREE.Mesh; texture: THREE.CanvasTexture } | null;
  castOrb: THREE.Mesh | null;
}

export interface HazardVisual {
  root: THREE.Group;
  ring: THREE.Mesh;
  fill: THREE.Mesh;
  orb: THREE.Mesh;
}

export interface BarrelVisual {
  root: THREE.Group;
  barrelsGroup: THREE.Group;
  /** Floating container holding the 3D weapon pickup and its caption label. */
  rewardPickup: THREE.Group;
  /** Spinning 3D weapon/vehicle/ammo pickup model. */
  rewardModel: THREE.Object3D;
  hpSprite: { sprite: THREE.Sprite; update: (hp: number) => void };
  barrelMaterials: LitMaterial[];
}

export interface GateVisual {
  root: THREE.Group;
  panelMat: THREE.MeshBasicMaterial;
  frameMat: LitMaterial;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  refresh: (op: GateOp, value: number, isMaxed?: boolean, jackpotGold?: number) => void;
}

export interface ObstacleVisual {
  root: THREE.Group;
  body: THREE.Group;
  chevron: THREE.Mesh;
  chevronTexture: THREE.CanvasTexture;
  beacon: THREE.Mesh;
}

export interface HelicopterVisual {
  root: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
}

export interface TankVisual {
  root: THREE.Group;
  turret: THREE.Group;
}

export interface DroneVisual {
  root: THREE.Group;
  rotors: THREE.Mesh[];
}

export interface JetVisual {
  root: THREE.Group;
  engineGlow: THREE.Mesh[];
}

export interface LaserBeamVisual {
  root: THREE.Group;
  core: THREE.Mesh;
  glow: THREE.Mesh;
  muzzle: THREE.Mesh;
}

export interface BridgeEnvironment {
  root: THREE.Group;
  biome: BiomeId;
  laneCount: 2 | 3;
  theme: BiomeTheme;
  bridgeTexture: THREE.CanvasTexture;
  chasmTexture: THREE.CanvasTexture;
  /** Texture V units per metre of bridge scroll. */
  deckScrollFactor: number;
  propChunks: THREE.Group[];
  chunkLength: number;
}

// ---------------------------------------------------------------------------
// Environment (5 biomes x 2 bridge widths)
// ---------------------------------------------------------------------------

const DECK_LENGTH = 220;
const DECK_CENTER_Z = -75;

/**
 * Bakes every static mesh of a scenery chunk into ONE mesh per material. A chunk used to be 15-31
 * separate draw calls (cliffs, spires, posts, lamps...) repeated across 7 chunks, i.e. 110-220 draw
 * calls of pure backdrop every frame; merged it is 3-6 per chunk. Draw-call count is what mobile Safari's
 * WebGL layer chokes on first, so this is the single biggest CPU-side saving for the renderer.
 */
function mergeStaticChunk(chunk: THREE.Group): void {
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const child of [...chunk.children]) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) continue;
    mesh.updateMatrix();
    const source = mesh.geometry;
    // mergeGeometries needs every part indexed or none: flatten them all
    const baked = source.index ? source.toNonIndexed() : source.clone();
    baked.applyMatrix4(mesh.matrix);
    source.dispose();
    chunk.remove(mesh);
    const list = byMaterial.get(mesh.material);
    if (list) list.push(baked);
    else byMaterial.set(mesh.material, [baked]);
  }
  for (const [material, parts] of byMaterial) {
    const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
    if (!merged) continue;
    if (parts.length > 1) for (const part of parts) part.dispose();
    chunk.add(new THREE.Mesh(merged, material));
  }
}

/** Finite stretches meet at the world border. Ordinary stages recycle one endless deck. */
export function buildBridgeEnvironment(
  biome: BiomeId,
  laneCount: 2 | 3,
  stretch?: { from: number; to: number; fadeIntoNext?: boolean; treasury?: boolean }
): BridgeEnvironment {
  const deckLength = stretch ? stretch.to - stretch.from : DECK_LENGTH;
  const centerZ = stretch ? -(stretch.from + stretch.to) / 2 : DECK_CENTER_Z;
  const chasmLength = stretch ? deckLength : 280;
  const root = new THREE.Group();
  const theme = BIOME_THEMES[biome];
  const layout = getLaneLayout(laneCount);
  const width = layout.bridgeWidth;
  const edge = width / 2;

  const bridgeTexture = createBridgeTexture(biome, laneCount);
  const rockTexture = createRockTexture(biome);
  const chasmTexture = createChasmTexture(biome);

  if (stretch) {
    bridgeTexture.repeat.y *= deckLength / DECK_LENGTH;
    chasmTexture.repeat.y *= chasmLength / 280;
  }
  // Main bridge deck
  const deckMat = lit({
    map: bridgeTexture,
    roughness: biome === 'frost' ? 0.42 : biome === 'crimson' ? 0.5 : 0.88,
    metalness: biome === 'toxic' ? 0.45 : biome === 'crimson' ? 0.25 : 0.05,
  });
  if (stretch?.treasury) {
    deckMat.color.setHex(0xffdc92);
    deckMat.emissive.setHex(0xdca54a);
    deckMat.emissiveMap = bridgeTexture;
    deckMat.emissiveIntensity = 0.36;
  }
  if (biome === 'magma') {
    deckMat.emissive.setHex(0xff4a10);
    deckMat.emissiveMap = bridgeTexture;
    deckMat.emissiveIntensity = 0.22;
  } else if (biome === 'toxic') {
    deckMat.emissive.setHex(0x4dff3a);
    deckMat.emissiveMap = bridgeTexture;
    deckMat.emissiveIntensity = 0.2;
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 1.2, deckLength), deckMat);
  deck.position.set(0, -0.6, centerZ);
  deck.receiveShadow = true;
  root.add(deck);

  if (stretch?.fadeIntoNext) {
    // Carry the outgoing surface across the join, fading it over the incoming deck.
    const blendLength = 15;
    const surface = new THREE.PlaneGeometry(width, blendLength);
    surface.rotateX(-Math.PI / 2);
    const alpha = [];
    const uv = surface.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const t = uv.getY(i);
      alpha.push(1, 1, 1, 1 - t);
      uv.setY(i, 1 + t * blendLength / deckLength);
    }
    surface.setAttribute('color', new THREE.Float32BufferAttribute(alpha, 4));
    const material = deckMat.clone();
    material.transparent = true;
    material.vertexColors = true;
    material.depthWrite = false;
    const blend = new THREE.Mesh(surface, material);
    blend.position.set(0, .012, -stretch.to - blendLength / 2);
    root.add(blend);
  }

  // Raised curbs / parapets along both bridge edges
  const curbGeo = new THREE.BoxGeometry(0.65, 0.72, deckLength);
  const curbMat = lit({
    color: theme.curb,
    roughness: biome === 'frost' ? 0.5 : 0.9,
    metalness: biome === 'toxic' ? 0.5 : 0.1,
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: theme.glowA });
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(side * (edge + 0.22), 0.12, centerZ);
    curb.castShadow = true;
    curb.receiveShadow = true;
    root.add(curb);

    // Thin glowing accent strip on top of each curb so both edges read clearly on small screens
    if (biome !== 'canyon') {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, deckLength), trimMat);
      strip.position.set(side * (edge + 0.22), 0.5, centerZ);
      root.add(strip);
    }
  }

  // Chasm floor far below (lava, icy mist, acid, marble, canyon rock)
  const chasm = new THREE.Mesh(
    new THREE.PlaneGeometry(170, chasmLength),
    new THREE.MeshBasicMaterial({ map: chasmTexture })
  );
  chasm.rotation.x = -Math.PI / 2;
  chasm.position.set(0, -18, centerZ);
  root.add(chasm);

  if (theme.haze !== null) {
    const haze = new THREE.Mesh(
      new THREE.PlaneGeometry(170, chasmLength),
      new THREE.MeshBasicMaterial({
        color: theme.haze,
        transparent: true,
        opacity: theme.hazeOpacity,
        depthWrite: false,
        blending: biome === 'frost' ? THREE.NormalBlending : THREE.AdditiveBlending,
      })
    );
    haze.rotation.x = -Math.PI / 2;
    haze.position.set(0, -8, centerZ);
    root.add(haze);
  }

  // Both curbs (and both glow strips) become one mesh each
  mergeStaticMeshes(root);

  // Repeating scenery chunks that recycle seamlessly as the bridge scrolls
  const chunkLength = 26;
  const numChunks = stretch ? Math.ceil(deckLength / chunkLength) : 7;
  const propChunks: THREE.Group[] = [];

  const rockMat = lit({
    map: rockTexture,
    color: theme.rockTint,
    roughness: biome === 'frost' ? 0.55 : 0.95,
    flatShading: true,
  });
  const pillarMat = lit({
    color: theme.pillar,
    roughness: biome === 'crimson' ? 0.4 : 0.9,
    metalness: biome === 'toxic' ? 0.55 : biome === 'crimson' ? 0.3 : 0.05,
  });
  const glowAMat = new THREE.MeshBasicMaterial({ color: theme.glowA });
  const glowBMat = new THREE.MeshBasicMaterial({ color: theme.glowB });
  const goldMat = lit({
    color: 0xe2b33c,
    emissive: 0x5a3f00,
    emissiveIntensity: 0.5,
    roughness: 0.3,
    metalness: 0.8,
  });
  // OPAQUE on purpose. These spires used to be `transparent` at 0.88 opacity, which pushed all 50 of
  // them (tall, overlapping, hugging both screen edges) into the alpha-blended pass: depth-sorted every
  // frame and blended layer over layer with a full PBR shader and no early-Z rejection. That overdraw was
  // the frost biome's own GPU cost. The emissive glow carries the icy look without any blending.
  const crystalMat = lit({
    color: 0x7fdcff,
    emissive: 0x1f86c9,
    emissiveIntensity: 0.82,
    roughness: 0.15,
    metalness: 0.2,
    flatShading: true,
  });
  const snowMat = lit({ color: 0xf2fbff, roughness: 0.7 });
  const obsidianMat = lit({
    color: 0x17110f,
    emissive: 0xff4a10,
    emissiveIntensity: 0.14,
    roughness: 0.25,
    metalness: 0.5,
    flatShading: true,
  });
  const ruinDoorMat = lit({ color: 0x403322, roughness: 0.85 });
  const bannerMat = new THREE.MeshBasicMaterial({ color: 0xb0122a, side: THREE.DoubleSide });

  for (let i = 0; i < numChunks; i++) {
    const chunk = new THREE.Group();
    chunk.position.z = (stretch ? -stretch.from : 22) - i * chunkLength;

    for (const side of [-1, 1]) {
      // Rugged cliff walls shared by every biome (tinted + veined per biome)
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 1), rockMat);
      cliff.scale.set(1.2, 2.2, 1.9);
      cliff.position.set(side * (edge + 9.0), -5.5, -6);
      chunk.add(cliff);

      const cliff2 = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), rockMat);
      cliff2.scale.set(1.1, 1.9, 1.6);
      cliff2.position.set(side * (edge + 7.7), -3.5, -18);
      chunk.add(cliff2);

      if (biome === 'canyon') {
        // Ancient carved stone obelisk rising next to the bridge
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 15, 1.7), pillarMat);
        pillar.position.set(side * (edge + 2.4), -3.5, -9);
        pillar.rotation.z = side * 0.04;
        chunk.add(pillar);

        // Ruin ledge + glowing archway / torch on alternating chunks
        if (i % 2 === 0) {
          const ledge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 5.2), pillarMat);
          ledge.position.set(side * (edge + 4.8), -1.6, -16);
          chunk.add(ledge);

          const archway = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.8, 1.4), ruinDoorMat);
          archway.position.set(side * (edge + 5.0), 1.4, -16.5);
          chunk.add(archway);

          const glow = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.5), side === -1 ? glowAMat : glowBMat);
          glow.position.set(side * (edge + 3.1), -0.1, -14.2);
          chunk.add(glow);
        }
      } else if (biome === 'magma') {
        // Jagged obsidian spires with molten cores
        const heights = [13.5, 9.5, 7];
        const offsets = [
          [2.5, -9],
          [3.9, -5.5],
          [3.3, -19],
        ];
        for (let s = 0; s < 3; s++) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(1.25 - s * 0.2, heights[s], 5), obsidianMat);
          spire.position.set(side * (edge + offsets[s][0]), heights[s] / 2 - 9, offsets[s][1]);
          spire.rotation.z = side * (0.05 + s * 0.05);
          spire.rotation.y = s * 1.3 + i;
          chunk.add(spire);
        }
        // Lava vent glow at the spire base + drifting ember beacon
        const vent = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.4, 1.9), glowAMat);
        vent.position.set(side * (edge + 2.6), -2.4, -9);
        chunk.add(vent);
        if (i % 2 === 1) {
          const ember = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), glowBMat);
          ember.position.set(side * (edge + 1.5), 1.3, -15);
          chunk.add(ember);
        }
      } else if (biome === 'frost') {
        // Blue crystal spire clusters on snow-capped ice shelves
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.6, 12, 4.4), pillarMat);
        shelf.position.set(side * (edge + 3.1), -7.4, -10);
        chunk.add(shelf);
        const snow = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.5, 4.7), snowMat);
        snow.position.set(side * (edge + 3.1), -1.2, -10);
        chunk.add(snow);

        const crystalSpecs = [
          [2.5, 6.8, -9.2, 0.0],
          [3.5, 4.6, -11.0, 0.22],
          [3.9, 3.4, -8.6, -0.3],
        ];
        for (const [ox, h, z, tilt] of crystalSpecs) {
          const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.72, h, 5), crystalMat);
          crystal.position.set(side * (edge + ox), -1.0 + h / 2, z);
          crystal.rotation.z = side * tilt;
          chunk.add(crystal);
        }
        if (i % 2 === 0) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), crystalMat);
          shard.position.set(side * (edge + 1.6), 1.6, -20);
          shard.scale.set(0.7, 1.7, 0.7);
          chunk.add(shard);
        }
      } else if (biome === 'toxic') {
        // Dark iron pylons, acid pipes and glowing canister lamps
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.5, 16, 1.5), pillarMat);
        pylon.position.set(side * (edge + 2.5), -4.0, -9);
        chunk.add(pylon);
        for (const ly of [-0.4, 1.6, 3.2]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.22, 1.62), glowAMat);
          lamp.position.set(side * (edge + 2.5), ly, -9);
          chunk.add(lamp);
        }
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, chunkLength, 10), pillarMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(side * (edge + 4.4), -1.1, -13);
        chunk.add(pipe);
        const pipeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.6, 10), glowBMat);
        pipeBand.rotation.x = Math.PI / 2;
        pipeBand.position.set(side * (edge + 4.4), -1.1, -18);
        chunk.add(pipeBand);
        if (i % 2 === 0) {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.4, 12), pillarMat);
          tank.position.set(side * (edge + 5.6), 1.2, -20);
          chunk.add(tank);
          const tankGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, 0.5, 12), glowAMat);
          tankGlow.position.set(side * (edge + 5.6), 1.6, -20);
          chunk.add(tankGlow);
        }
      } else {
        // Crimson Keep: obsidian colonnade with gold capitals, sweeping side arches and royal banners
        const ax = side * (edge + 2.5);
        for (const pz of [-4, -17]) {
          const column = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 16, 10), pillarMat);
          column.position.set(ax, -10.5, pz);
          chunk.add(column);
          const capital = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 2.1), goldMat);
          capital.position.set(ax, -2.3, pz);
          chunk.add(capital);
          const brazier = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), pz === -4 ? glowAMat : glowBMat);
          brazier.position.set(ax, -1.6, pz);
          chunk.add(brazier);
        }
        for (const cz of [-10.5, -23.5]) {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.42, 6, 18, Math.PI), pillarMat);
          arch.rotation.y = Math.PI / 2;
          arch.position.set(ax, -2.4, cz);
          chunk.add(arch);
          const archTrim = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.14, 5, 18, Math.PI), goldMat);
          archTrim.rotation.y = Math.PI / 2;
          archTrim.position.set(ax - side * 0.4, -2.4, cz);
          chunk.add(archTrim);
        }
        if (i % 2 === 0) {
          const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.4), bannerMat);
          banner.rotation.y = Math.PI / 2;
          banner.position.set(ax - side * 0.5, 1.6, -10.5);
          chunk.add(banner);
          const bannerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 1.7), goldMat);
          bannerTrim.position.set(ax - side * 0.5, 3.3, -10.5);
          chunk.add(bannerTrim);
        }
      }

      if (stretch?.treasury) {
        // Freestanding gilt arches frame the approach to the imperial vault.
        const pier = new THREE.Mesh(new THREE.BoxGeometry(.85, 5, 1), goldMat);
        pier.position.set(side * (edge + .6), 2, -12);
        chunk.add(pier);
        if (side === 1) {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(edge + .6, .24, 6, 20, Math.PI), goldMat);
          arch.position.set(0, 4.45, -12);
          chunk.add(arch);
        }
      }
      // Bridge curb notch / post
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 1.1), pillarMat);
      post.position.set(side * (edge + 0.25), 0.35, -13);
      chunk.add(post);
      if (biome !== 'canyon') {
        const postCap = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.22, 0.6),
          biome === 'crimson' ? goldMat : glowAMat
        );
        postCap.position.set(side * (edge + 0.25), 1.02, -13);
        chunk.add(postCap);
      }
    }

    // Under-bridge support arch beam
    const support = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 1.4, 2.2), pillarMat);
    support.position.set(0, -2.0, -13);
    chunk.add(support);

    mergeStaticChunk(chunk);
    root.add(chunk);
    propChunks.push(chunk);
  }

  // Materials this biome never used are not attached to any mesh: free them right away
  const used = new Set<THREE.Material>();
  root.traverse((child) => {
    const material = (child as THREE.Mesh).material;
    if (material && !Array.isArray(material)) used.add(material);
  });
  for (const material of [
    rockMat,
    pillarMat,
    glowAMat,
    glowBMat,
    goldMat,
    crystalMat,
    snowMat,
    obsidianMat,
    ruinDoorMat,
    bannerMat,
  ]) {
    if (!used.has(material)) material.dispose();
  }

  return {
    root,
    biome,
    laneCount,
    theme,
    bridgeTexture,
    chasmTexture,
    deckScrollFactor: bridgeTexture.repeat.y / DECK_LENGTH,
    propChunks,
    chunkLength,
  };
}

// ---------------------------------------------------------------------------
// Enemies: Giant Red Knight, Shieldbearer, Charger, Bombardier, biome Bosses
// ---------------------------------------------------------------------------

interface EnemyPalette {
  main: number;
  dark: number;
  trim: number;
  visor: number;
  emissive: number;
  emissiveIntensity: number;
}

const ARCHETYPE_PALETTES: Record<EnemyArchetype, EnemyPalette> = {
  knight: { main: 0xd91b18, dark: 0x8f0d0d, trim: 0xd99b26, visor: 0xffd24d, emissive: 0x000000, emissiveIntensity: 0 },
  shieldbearer: {
    main: 0x9c1418,
    dark: 0x464a54,
    trim: 0xc9ccd4,
    visor: 0xff5a3c,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  charger: {
    main: 0xff7a1a,
    dark: 0xb3390b,
    trim: 0xf3e2c0,
    visor: 0xfff2a0,
    emissive: 0xff4a00,
    emissiveIntensity: 0.3,
  },
  bombardier: {
    main: 0x5e0f1c,
    dark: 0x2e0810,
    trim: 0xc9973a,
    visor: 0xff3a2a,
    emissive: 0x000000,
    emissiveIntensity: 0,
  },
  sawblade: {
    main: 0x4a4f5a,
    dark: 0x20232a,
    trim: 0xd6dbe4,
    visor: 0xff3a1a,
    emissive: 0x7a1408,
    emissiveIntensity: 0.25,
  },
  necromancer: {
    main: 0x1f3a2a,
    dark: 0x0d1a14,
    trim: 0x9be36a,
    visor: 0x8dff5a,
    emissive: 0x0f5a1c,
    emissiveIntensity: 0.3,
  },
};

const BOSS_PALETTES: Record<BiomeId, EnemyPalette> = {
  canyon: { main: 0xc0181a, dark: 0x6e0b0e, trim: 0xe2a52e, visor: 0xffd24d, emissive: 0x000000, emissiveIntensity: 0 },
  magma: { main: 0x2f2421, dark: 0x171110, trim: 0xff7a1e, visor: 0xffb347, emissive: 0xff3c00, emissiveIntensity: 0.22 },
  frost: { main: 0x8fc4e6, dark: 0x2f5f8a, trim: 0xeefaff, visor: 0x9ff6ff, emissive: 0x1a6fa8, emissiveIntensity: 0.16 },
  toxic: { main: 0x3d6b2f, dark: 0x1e3319, trim: 0xb6ff3a, visor: 0xc8ff5a, emissive: 0x2aa01a, emissiveIntensity: 0.18 },
  crimson: { main: 0x2a1820, dark: 0x140b10, trim: 0xf0c040, visor: 0xff4a5a, emissive: 0x7a0c1c, emissiveIntensity: 0.24 },
};

function buildSlamTelegraph(root: THREE.Group, scale: number): { slamRing: THREE.Mesh; slamFill: THREE.Mesh } {
  const slamRadius = 2.15 * Math.min(1.45, scale);
  const slamRing = new THREE.Mesh(
    new THREE.RingGeometry(slamRadius * 0.84, slamRadius, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff3b2f,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  slamRing.rotation.x = -Math.PI / 2;
  slamRing.position.set(0, 0.09, 1.55 * scale);
  slamRing.visible = false;
  root.add(slamRing);

  const slamFill = new THREE.Mesh(
    new THREE.CircleGeometry(slamRadius * 0.84, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff2b1f,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  slamFill.rotation.x = -Math.PI / 2;
  slamFill.position.set(0, 0.08, 1.55 * scale);
  slamFill.visible = false;
  root.add(slamFill);

  return { slamRing, slamFill };
}

function buildShieldAura(root: THREE.Group, scale: number): THREE.Mesh {
  const shieldAura = new THREE.Mesh(
    new THREE.SphereGeometry(2.35 * scale, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xff9d2e,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    })
  );
  shieldAura.position.set(0, 2.2 * scale, 0);
  shieldAura.visible = false;
  root.add(shieldAura);
  return shieldAura;
}

function buildGroundShadow(parent: THREE.Group, radius: number): THREE.Mesh {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  parent.add(shadow);
  return shadow;
}

/** Hooded siege mage: floats, keeps its distance and lobs plasma mortars. */
function buildBombardierModel(necromancer = false): EnemyPrototype {
  const root = new THREE.Group();
  const pal = necromancer ? ARCHETYPE_PALETTES.necromancer : ARCHETYPE_PALETTES.bombardier;

  const robeMat = lit({
    color: pal.main,
    emissive: pal.emissive,
    emissiveIntensity: pal.emissiveIntensity,
    roughness: 0.7,
    metalness: 0.1,
  });
  const darkMat = lit({ color: pal.dark, roughness: 0.75 });
  const trimMat = lit({ color: pal.trim, roughness: 0.3, metalness: 0.75 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: pal.visor });
  const orbMat = new THREE.MeshBasicMaterial({ color: necromancer ? 0x7dff4a : 0xff4a2a });

  buildGroundShadow(root, 1.1).userData.scaleWith = true;

  const body = new THREE.Group();
  body.userData.scaleWith = true;
  root.add(body);

  const torso = new THREE.Group();
  torso.position.set(0, 0.5, 0);
  body.add(torso);

  // Flowing robe
  const robe = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.6, 9), robeMat);
  robe.position.y = 1.3;
  robe.castShadow = true;
  torso.add(robe);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.07, 6, 16), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.14;
  torso.add(hem);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.08, 6, 14), trimMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.5;
  torso.add(sash);

  // Mantle + deep hood with burning eyes
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.66, 10, 8), darkMat);
  mantle.scale.set(1.2, 0.6, 1.0);
  mantle.position.y = 2.25;
  torso.add(mantle);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), robeMat);
  hood.position.set(0, 2.78, 0.02);
  torso.add(hood);
  const hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.8, 7), robeMat);
  hoodTip.position.set(0, 3.2, -0.22);
  hoodTip.rotation.x = -0.6;
  torso.add(hoodTip);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), new THREE.MeshBasicMaterial({ color: 0x0a0406 }));
  face.position.set(0, 2.74, 0.26);
  torso.add(face);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), eyeMat);
    eye.position.set(side * 0.13, 2.78, 0.56);
    torso.add(eye);
  }

  // Arms: left sleeve + right arm raising the siege staff
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.6, 2.1, 0.1);
  const lSleeve = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.0, 7), darkMat);
  lSleeve.position.y = -0.45;
  leftArm.add(lSleeve);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.62, 2.1, 0.1);
  const rSleeve = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.0, 7), darkMat);
  rSleeve.position.y = -0.45;
  rightArm.add(rSleeve);
  torso.add(rightArm);

  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 7), trimMat);
  staff.position.set(0.95, 1.9, 0.35);
  torso.add(staff);
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 5, 12), trimMat);
  cradle.position.set(0.95, 3.8, 0.35);
  torso.add(cradle);
  const castOrb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), orbMat);
  castOrb.position.set(0.95, 3.8, 0.35);
  torso.add(castOrb);

  // Robe, trim and hood collapse to one mesh per material (the orb pulses on its own)
  mergeStaticMeshes(torso, { keep: [castOrb] });

  const hp = { y: 4.9, sx: 2.9, sy: 0.86, grows: false };

  return {
    root,
    body,
    torso,
    rightArm,
    leftArm,
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    flashMaterials: [robeMat, darkMat],
    bodyColor: pal.main,
    baseEmissive: pal.emissive,
    baseEmissiveIntensity: pal.emissiveIntensity,
    hp,
    towerShield: null,
    rushArrow: null,
    castOrb,
  };
}

/**
 * Sawblade Siege Roller: a giant spiked death-wheel on an armored axle. `body` is the wheel assembly
 * (spun around X by the engine); `rushArrow` is the red lane warning strip painted in front of it.
 */
function buildSawbladeModel(): EnemyPrototype {
  const root = new THREE.Group();
  const pal = ARCHETYPE_PALETTES.sawblade;
  const radius = 1.55;

  const steelMat = lit({
    color: pal.main,
    emissive: pal.emissive,
    emissiveIntensity: pal.emissiveIntensity,
    roughness: 0.3,
    metalness: 0.85,
  });
  const darkMat = lit({ color: pal.dark, roughness: 0.6, metalness: 0.5 });
  const edgeMat = lit({
    color: pal.trim,
    emissive: 0xff5a1a,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.9,
  });
  const hotMat = new THREE.MeshBasicMaterial({ color: pal.visor });

  buildGroundShadow(root, 1.5).userData.scaleWith = true;

  const carriage = new THREE.Group();
  carriage.userData.scaleWith = true;
  root.add(carriage);

  // Spinning assembly: toothed disc, armored hub, glowing core
  const body = new THREE.Group();
  body.position.y = radius + 0.12;
  carriage.add(body);

  const discGeo = new THREE.CylinderGeometry(radius, radius, 0.26, 22);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, steelMat);
  disc.castShadow = true;
  body.add(disc);

  const teeth = 14;
  const toothGeo = new THREE.ConeGeometry(0.2, 0.62, 4);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(toothGeo, edgeMat);
    tooth.position.set(0, Math.cos(a) * (radius + 0.2), Math.sin(a) * (radius + 0.2));
    // Cone tips point outward and rake into the direction of travel
    tooth.rotation.x = a + 0.45;
    body.add(tooth);
  }

  const hubGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.7, 10);
  hubGeo.rotateZ(Math.PI / 2);
  body.add(new THREE.Mesh(hubGeo, darkMat));
  const coreGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.78, 8);
  coreGeo.rotateZ(Math.PI / 2);
  body.add(new THREE.Mesh(coreGeo, hotMat));
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, radius * 1.7, 0.2), darkMat);
    spoke.rotation.x = (i / 4) * Math.PI;
    body.add(spoke);
  }

  // Static axle carriage with two armored outrigger wheels
  const torso = new THREE.Group();
  carriage.add(torso);
  const axle = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.3, 0.34), darkMat);
  axle.position.y = radius + 0.12;
  torso.add(axle);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, radius + 0.1, 0.5), darkMat);
    strut.position.set(side * 1.3, (radius + 0.1) / 2, 0);
    torso.add(strut);
    const skidGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 10);
    skidGeo.rotateZ(Math.PI / 2);
    const skid = new THREE.Mesh(skidGeo, steelMat);
    skid.position.set(side * 1.3, 0.34, 0.1);
    torso.add(skid);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), hotMat);
    lamp.position.set(side * 1.3, radius + 0.42, 0.2);
    torso.add(lamp);
  }

  // 21 wheel parts + 7 carriage parts -> one mesh per material in each rigid group
  mergeStaticMeshes(body);
  mergeStaticMeshes(torso);

  // Red lane warning strip stretched toward the squad by the engine
  const texture = createChevronTexture('#ff3324', '#ff7a5c');
  const stripGeo = new THREE.PlaneGeometry(2.9, 1);
  stripGeo.translate(0, 0.5, 0);
  const strip = new THREE.Mesh(
    stripGeo,
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  strip.rotation.x = Math.PI / 2;
  strip.position.set(0, 0.07, 1.4);
  strip.visible = false;
  strip.renderOrder = 4;
  root.add(strip);

  const hp = { y: 4.3, sx: 3.1, sy: 0.92, grows: false };

  return {
    root,
    body,
    torso,
    rightArm: new THREE.Group(),
    leftArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    flashMaterials: [steelMat, darkMat],
    bodyColor: pal.main,
    baseEmissive: pal.emissive,
    baseEmissiveIntensity: pal.emissiveIntensity,
    hp,
    towerShield: null,
    rushArrow: { mesh: strip, texture },
    castOrb: null,
  };
}

export interface EnemyModelOptions {
  isBoss?: boolean;
  biome?: BiomeId;
}

/**
 * A fully built enemy at scale 1, minus the parts that are per-enemy (HP bar, slam telegraph, shield
 * aura): the template every enemy of that kind is stamped from. Nodes flagged `userData.scaleWith`
 * take the enemy's size.
 */
interface EnemyPrototype extends Omit<KnightVisual, 'hpBar' | 'slamRing' | 'slamFill' | 'shieldAura'> {
  /** HP bar height (per unit of scale) and size; `grows` bars widen with the enemy. */
  hp: { y: number; sx: number; sy: number; grows: boolean };
}

const enemyPrototypes = new Map<string, EnemyPrototype>();

/**
 * Enemy models are built (and their ~28 parts merged) ONCE per archetype / boss biome, then
 * stamped out as cheap clones that share every geometry and all static materials. Spawning a knight
 * mid-fight used to build 28 geometries and meshes on the spot; now it copies a dozen scene nodes
 * and the one or two materials that flash when that knight is hit.
 */
export function buildEnemyModel(
  archetype: EnemyArchetype,
  initialHp: number,
  scale = 1.0,
  options: EnemyModelOptions = {}
): KnightVisual {
  const key = `${archetype}|${options.isBoss ? (options.biome ?? 'canyon') : ''}`;
  let proto = enemyPrototypes.get(key);
  if (!proto) {
    proto = buildEnemyPrototype(archetype, options);
    // Templates own their geometry and static materials for good: disposeObject3D must skip them
    proto.root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.userData.shared = true;
      if (mesh.material) (mesh.material as THREE.Material).userData.shared = true;
    });
    enemyPrototypes.set(key, proto);
  }

  const twins = new Map<THREE.Object3D, THREE.Object3D>();
  const root = proto.root.clone(true);
  const pair = (a: THREE.Object3D, b: THREE.Object3D): void => {
    twins.set(a, b);
    for (let i = 0; i < a.children.length; i++) pair(a.children[i], b.children[i]);
  };
  pair(proto.root, root);
  // Joints a model does not have (a sawblade has no arms) are loose placeholder groups
  const twin = <T extends THREE.Object3D>(source: T): T => (twins.get(source) as T | undefined) ?? (new THREE.Group() as unknown as T);

  // Materials this enemy animates on its own (hit flash, rush-arrow fade) are private copies
  const owned = new Map<THREE.Material, THREE.Material>();
  const own = <M extends THREE.Material>(material: M): M => {
    let copy = owned.get(material) as M | undefined;
    if (!copy) {
      copy = material.clone() as M;
      copy.userData.shared = false;
      owned.set(material, copy);
    }
    return copy;
  };
  const flashMaterials = proto.flashMaterials.map(own);
  let rushArrow: KnightVisual['rushArrow'] = null;
  if (proto.rushArrow) {
    // Own material + own texture transform (repeat / scroll); the pixels stay shared with the template
    const material = own(proto.rushArrow.mesh.material as THREE.MeshBasicMaterial);
    const texture = proto.rushArrow.texture.clone();
    material.map = texture;
    rushArrow = { mesh: twin(proto.rushArrow.mesh), texture };
  }
  root.traverse((child) => {
    if (child.userData.scaleWith) child.scale.multiplyScalar(scale);
    const mesh = child as THREE.Mesh;
    const copy = mesh.isMesh ? owned.get(mesh.material as THREE.Material) : undefined;
    if (copy) mesh.material = copy;
  });

  // Per-enemy parts: the telegraph ring matches this enemy's real slam radius
  const { slamRing, slamFill } = buildSlamTelegraph(root as THREE.Group, scale);
  const shieldAura = buildShieldAura(root as THREE.Group, scale);

  const hpGrow = proto.hp.grows ? Math.max(1, scale * 0.9) : 1;
  const hpBar = createHpBarSprite(initialHp, initialHp);
  hpBar.sprite.position.set(0, proto.hp.y * scale, 0);
  hpBar.sprite.scale.set(proto.hp.sx * hpGrow, proto.hp.sy * hpGrow, 1);
  root.add(hpBar.sprite);

  return {
    root: root as THREE.Group,
    body: twin(proto.body),
    torso: twin(proto.torso),
    rightArm: twin(proto.rightArm),
    leftArm: twin(proto.leftArm),
    leftLeg: twin(proto.leftLeg),
    rightLeg: twin(proto.rightLeg),
    slamRing,
    slamFill,
    shieldAura,
    flashMaterials,
    bodyColor: proto.bodyColor,
    baseEmissive: proto.baseEmissive,
    baseEmissiveIntensity: proto.baseEmissiveIntensity,
    hpBar,
    towerShield: proto.towerShield ? twin(proto.towerShield) : null,
    rushArrow,
    castOrb: proto.castOrb ? twin(proto.castOrb) : null,
  };
}

function buildEnemyPrototype(archetype: EnemyArchetype, options: EnemyModelOptions): EnemyPrototype {
  if (!options.isBoss) {
    const model = buildCharacterPrototype(archetype);
    if (model) return model;
  }
  if ((archetype === 'bombardier' || archetype === 'necromancer') && !options.isBoss) {
    return buildBombardierModel(archetype === 'necromancer');
  }
  if (archetype === 'sawblade' && !options.isBoss) {
    return buildSawbladeModel();
  }

  const isBoss = Boolean(options.isBoss);
  const pal = isBoss ? BOSS_PALETTES[options.biome ?? 'canyon'] : ARCHETYPE_PALETTES[archetype];

  const root = new THREE.Group();
  const flashMaterials: LitMaterial[] = [];

  // Bright and dark plates share ONE vertex-painted material, so each limb is a single draw call
  const armor = lit({
    vertexColors: true,
    emissive: pal.emissive,
    emissiveIntensity: pal.emissiveIntensity,
    roughness: 0.4,
    metalness: 0.43,
  });
  const main = <T extends THREE.BufferGeometry>(geo: T): T => paint(geo, pal.main);
  const dark = <T extends THREE.BufferGeometry>(geo: T): T => paint(geo, pal.dark);
  const trim = lit({
    color: pal.trim,
    emissive: isBoss ? pal.trim : 0x000000,
    emissiveIntensity: isBoss ? 0.35 : 0,
    roughness: 0.3,
    metalness: 0.7,
  });
  const woodMat = lit({ color: 0x7a4d24, roughness: 0.85 });
  const darkIron = lit({ color: 0x262528, roughness: 0.4, metalness: 0.78 });
  flashMaterials.push(armor);

  const body = new THREE.Group();
  body.userData.scaleWith = true;
  root.add(body);

  buildGroundShadow(body, 1.55);

  // Legs
  const makeLeg = (x: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(x, 1.45, 0);
    const thigh = new THREE.Mesh(dark(new THREE.CylinderGeometry(0.36, 0.32, 0.85, 8)), armor);
    thigh.position.y = -0.38;
    leg.add(thigh);

    const greave = new THREE.Mesh(main(new THREE.BoxGeometry(0.56, 0.85, 0.68)), armor);
    greave.position.set(0, -1.02, 0.06);
    greave.castShadow = true;
    leg.add(greave);
    return leg;
  };

  const leftLeg = makeLeg(-0.52);
  const rightLeg = makeLeg(0.52);
  body.add(leftLeg, rightLeg);

  // Torso group (pivots forward on slam / charge)
  const torso = new THREE.Group();
  torso.position.set(0, 1.45, 0);
  body.add(torso);

  // Waist & plated cuirass
  const waist = new THREE.Mesh(dark(new THREE.CylinderGeometry(0.68, 0.76, 0.55, 8)), armor);
  waist.position.y = 0.25;
  torso.add(waist);

  const chest = new THREE.Mesh(main(new THREE.BoxGeometry(1.75, 1.25, 1.15)), armor);
  chest.position.y = 1.05;
  chest.castShadow = true;
  torso.add(chest);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.06), trim);
  belt.position.y = 0.45;
  torso.add(belt);

  // Heavy domed shoulder pauldrons
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(main(new THREE.SphereGeometry(0.56, 10, 8)), armor);
    pauldron.scale.set(1.05, 0.88, 1.05);
    pauldron.position.set(side * 1.05, 1.48, 0);
    torso.add(pauldron);

    if (archetype === 'charger' || isBoss) {
      // Shoulder spikes
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 6), trim);
      spike.position.set(side * 1.25, 1.95, 0);
      spike.rotation.z = -side * 0.5;
      torso.add(spike);
    }
  }

  // Helmeted head with visor
  const helm = new THREE.Mesh(main(new THREE.CylinderGeometry(0.42, 0.48, 0.72, 10)), armor);
  helm.position.set(0, 2.02, 0.08);
  torso.add(helm);

  if (archetype === 'shieldbearer' && !isBoss) {
    // Flat-topped iron great helm
    const flatTop = new THREE.Mesh(dark(new THREE.CylinderGeometry(0.46, 0.44, 0.22, 10)), armor);
    flatTop.position.set(0, 2.46, 0.08);
    torso.add(flatTop);
  } else {
    const helmDome = new THREE.Mesh(main(new THREE.SphereGeometry(0.43, 10, 8)), armor);
    helmDome.position.set(0, 2.34, 0.08);
    torso.add(helmDome);
  }

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.14, 0.18),
    new THREE.MeshBasicMaterial({ color: pal.visor })
  );
  visor.position.set(0, 2.06, 0.48);
  torso.add(visor);

  if (archetype === 'charger' && !isBoss) {
    // Great curved bone horns
    for (const side of [-1, 1]) {
      const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.75, 7), trim);
      hornBase.position.set(side * 0.55, 2.42, 0.1);
      hornBase.rotation.z = -side * 1.15;
      torso.add(hornBase);
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.7, 7), trim);
      hornTip.position.set(side * 0.98, 2.82, 0.28);
      hornTip.rotation.z = -side * 0.25;
      hornTip.rotation.x = 0.5;
      torso.add(hornTip);
    }
  } else if (isBoss) {
    // Boss crown: horns + a ring of spikes
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.95, 7), trim);
      horn.position.set(side * 0.5, 2.62, 0.06);
      horn.rotation.z = -side * 0.55;
      torso.add(horn);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const crownSpike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), trim);
      crownSpike.position.set(Math.cos(a) * 0.3, 2.92, 0.08 + Math.sin(a) * 0.3);
      torso.add(crownSpike);
    }
    // Royal cape
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.3, 0.1),
      lit({ color: pal.dark, roughness: 0.8 })
    );
    cape.position.set(0, 0.55, -0.7);
    cape.rotation.x = 0.16;
    torso.add(cape);
  } else {
    const crest = new THREE.Mesh(dark(new THREE.BoxGeometry(0.14, 0.42, 0.65)), armor);
    crest.position.set(0, 2.58, 0.02);
    torso.add(crest);
  }

  // Left armored arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-1.12, 1.38, 0);
  const lUpper = new THREE.Mesh(dark(new THREE.CylinderGeometry(0.28, 0.25, 0.85, 8)), armor);
  lUpper.position.y = -0.35;
  leftArm.add(lUpper);
  const lGauntlet = new THREE.Mesh(main(new THREE.BoxGeometry(0.45, 0.72, 0.48)), armor);
  lGauntlet.position.set(0, -0.96, 0.14);
  leftArm.add(lGauntlet);
  torso.add(leftArm);

  // Right armored arm
  const rightArm = new THREE.Group();
  rightArm.position.set(1.12, 1.38, 0);
  const rUpper = new THREE.Mesh(dark(new THREE.CylinderGeometry(0.28, 0.25, 0.85, 8)), armor);
  rUpper.position.y = -0.35;
  rightArm.add(rUpper);
  const rGauntlet = new THREE.Mesh(main(new THREE.BoxGeometry(0.45, 0.72, 0.48)), armor);
  rGauntlet.position.set(0, -0.96, 0.14);
  rightArm.add(rGauntlet);

  if (archetype === 'charger' && !isBoss) {
    // Berserker gauntlet blades on both fists
    const bladeMat = lit({
      color: 0xffe2a8,
      emissive: 0xff6a00,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.7,
    });
    for (const arm of [leftArm, rightArm]) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 5), bladeMat);
      blade.position.set(0, -1.3, 0.55);
      blade.rotation.x = Math.PI * 0.62;
      arm.add(blade);
    }
  } else {
    // Massive Spiked War Mace
    const mace = new THREE.Group();
    mace.position.set(0, -1.2, 0.3);
    mace.rotation.x = Math.PI * 0.42;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.35, 8), woodMat);
    shaft.position.y = 0.85;
    mace.add(shaft);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.96, 8), darkIron);
    head.position.y = 2.08;
    head.castShadow = true;
    mace.add(head);

    // Glowing ember spikes around the mace head for strong silhouette readability
    const spikeMat = lit({
      color: 0x3b2620,
      emissive: isBoss ? pal.trim : 0xff5a1f,
      emissiveIntensity: isBoss ? 0.8 : 0.45,
      roughness: 0.35,
      metalness: 0.75,
    });
    const spikeGeo = new THREE.ConeGeometry(0.13, 0.4, 5);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.set(Math.cos(angle) * 0.46, 2.1, Math.sin(angle) * 0.46);
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -angle;
      mace.add(spike);
    }
    rightArm.add(mace);
  }
  torso.add(rightArm);

  // Shieldbearer: towering iron-and-crimson shield carried in front of the body
  let towerShield: THREE.Group | null = null;
  if (archetype === 'shieldbearer' && !isBoss) {
    towerShield = new THREE.Group();
    const plateMat = lit({ color: 0x4d525e, roughness: 0.35, metalness: 0.85 });
    const faceMat = lit({
      color: 0xb3161c,
      emissive: 0x4a0508,
      emissiveIntensity: 0.4,
      roughness: 0.4,
      metalness: 0.5,
    });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.0, 0.2), plateMat);
    plate.castShadow = true;
    towerShield.add(plate);
    const face = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.6, 0.08), faceMat);
    face.position.z = 0.13;
    towerShield.add(face);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), trim);
    boss.scale.set(1, 1, 0.55);
    boss.position.z = 0.2;
    towerShield.add(boss);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.06), trim);
    barV.position.z = 0.19;
    towerShield.add(barV);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.06), trim);
    barH.position.set(0, 0.5, 0.19);
    towerShield.add(barH);
    towerShield.position.set(-0.25, 1.75, 1.0);
    body.add(towerShield);
    flashMaterials.push(faceMat);
  }

  // ~28 separate plates -> one mesh per material in each rigid group (legs, torso, arms + baked mace)
  mergeStaticMeshes(leftLeg);
  mergeStaticMeshes(rightLeg);
  mergeStaticMeshes(leftArm);
  mergeStaticMeshes(rightArm, { deep: true });
  mergeStaticMeshes(torso);
  if (towerShield) mergeStaticMeshes(towerShield);

  // Charger: bright red lane rush arrow painted down the bridge during its telegraph
  let rushArrow: KnightVisual['rushArrow'] = null;
  if (archetype === 'charger' && !isBoss) {
    const texture = createChevronTexture('#ff3324', '#ff7a5c');
    const geo = new THREE.PlaneGeometry(2.7, 1);
    geo.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(0, 0.07, 1.2);
    mesh.visible = false;
    mesh.renderOrder = 4;
    root.add(mesh);
    rushArrow = { mesh, texture };
  }

  // Floating red HP bar + crisp white number (created per enemy by buildEnemyModel)
  const hp = { y: isBoss ? 5.1 : 4.7, sx: 3.4, sy: 1.0, grows: true };

  return {
    root,
    body,
    torso,
    rightArm,
    leftArm,
    leftLeg,
    rightLeg,
    flashMaterials,
    bodyColor: pal.main,
    baseEmissive: pal.emissive,
    baseEmissiveIntensity: pal.emissiveIntensity,
    hp,
    towerShield,
    rushArrow,
    castOrb: null,
  };
}

// ---------------------------------------------------------------------------
// v2: KayKit characters (CC0) on the procedural rig
// ---------------------------------------------------------------------------

/**
 * Builds an enemy template from a baked KayKit model (see tools/bake-characters.ts). The model's
 * torso / arm / leg groups line up with the procedural rig, so every existing walk, slam, charge
 * and cast animation drives it unchanged. Gameplay props (tower shield, rush arrow, casting staff)
 * are the same as the procedural enemies'. Returns null when the model hasn't loaded.
 */
function buildCharacterPrototype(archetype: EnemyArchetype): EnemyPrototype | null {
  const template = characterTemplate(archetype);
  if (!template) return null;
  const pal = ARCHETYPE_PALETTES[archetype];
  const caster = archetype === 'bombardier' || archetype === 'necromancer';

  const root = new THREE.Group();
  const body = new THREE.Group();
  body.userData.scaleWith = true;
  root.add(body);
  buildGroundShadow(body, caster ? 1.1 : 1.3);

  // Tint the KayKit texture toward the archetype colour so each enemy type still reads at a glance
  const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(pal.main), archetype === 'necromancer' ? 0.12 : 0.5);
  // The texture also glows faintly in the archetype colour (emissiveMap = map), so the small KayKit
  // figures stay bright on the dark decks. Hit flashes swap this glow colour like the originals.
  const glow = new THREE.Color(pal.main).lerp(new THREE.Color(0xffffff), 0.35);
  const glowIntensity = archetype === 'necromancer' ? 0.22 : 0.38;
  const flashMaterials: LitMaterial[] = [];
  const converted = new Map<THREE.Material, THREE.Material>();
  const convert = (source: THREE.Material): THREE.Material => {
    let out = converted.get(source);
    if (out) return out;
    const std = source as THREE.MeshStandardMaterial;
    if (source.name === 'Glow') {
      out = new THREE.MeshBasicMaterial({ color: archetype === 'necromancer' ? 0x7dff4a : pal.visor });
    } else {
      const material = lit({
        map: std.map ?? null,
        emissiveMap: std.map ?? null,
        color: tint,
        emissive: glow,
        emissiveIntensity: glowIntensity,
        roughness: 0.62,
        metalness: 0.12,
      });
      flashMaterials.push(material);
      out = material;
    }
    converted.set(source, out);
    return out;
  };

  const model = template.clone(true);
  model.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(convert) : convert(mesh.material);
    mesh.castShadow = true;
  });
  const part = (name: string): THREE.Group => (model.getObjectByName(name) as THREE.Group | undefined) ?? new THREE.Group();
  const torso = part('torso');
  const leftArm = part('leftArm');
  const rightArm = part('rightArm');
  const leftLeg = part('leftLeg');
  const rightLeg = part('rightLeg');
  body.add(leftLeg, rightLeg, torso);

  const trim = lit({ color: pal.trim, roughness: 0.3, metalness: 0.7 });

  let towerShield: THREE.Group | null = null;
  if (archetype === 'shieldbearer') {
    towerShield = new THREE.Group();
    const plateMat = lit({ color: 0x4d525e, roughness: 0.35, metalness: 0.85 });
    const faceMat = lit({ color: 0xb3161c, emissive: 0x4a0508, emissiveIntensity: 0.4, roughness: 0.4, metalness: 0.5 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.7, 0.2), plateMat);
    plate.castShadow = true;
    const face = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.3, 0.08), faceMat);
    face.position.z = 0.13;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), trim);
    boss.scale.set(1, 1, 0.55);
    boss.position.z = 0.2;
    towerShield.add(plate, face, boss);
    towerShield.position.set(-0.2, 1.5, 0.95);
    body.add(towerShield);
    mergeStaticMeshes(towerShield);
    flashMaterials.push(faceMat);
  }

  let rushArrow: KnightVisual['rushArrow'] = null;
  if (archetype === 'charger') {
    const texture = createChevronTexture('#ff3324', '#ff7a5c');
    const geo = new THREE.PlaneGeometry(2.7, 1);
    geo.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: texture, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false,
    }));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(0, 0.07, 1.2);
    mesh.visible = false;
    mesh.renderOrder = 4;
    root.add(mesh);
    rushArrow = { mesh, texture };
  }

  let castOrb: THREE.Mesh | null = null;
  if (caster) {
    // Siege staff planted beside the caster, topped by the orb the engine pulses while casting
    const ty = torso.position.y;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 7), trim);
    staff.position.set(0.85, 1.7 - ty, 0.3);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 5, 12), trim);
    cradle.position.set(0.85, 3.55 - ty, 0.3);
    castOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      new THREE.MeshBasicMaterial({ color: archetype === 'necromancer' ? 0x7dff4a : 0xff4a2a })
    );
    castOrb.position.copy(cradle.position);
    torso.add(staff, cradle, castOrb);
  }

  const hp = caster ? { y: 4.6, sx: 2.9, sy: 0.86, grows: false } : { y: 4.8, sx: 3.4, sy: 1.0, grows: true };

  return {
    root,
    body,
    torso,
    rightArm,
    leftArm,
    leftLeg,
    rightLeg,
    flashMaterials,
    bodyColor: pal.main,
    baseEmissive: glow.getHex(),
    baseEmissiveIntensity: glowIntensity,
    hp,
    towerShield,
    rushArrow,
    castOrb,
  };
}

export function buildRedKnightModel(initialHp: number, scale = 1.0): KnightVisual {
  return buildEnemyModel('knight', initialHp, scale);
}

// ---------------------------------------------------------------------------
// Barrel caches, gates, obstacles
// ---------------------------------------------------------------------------

const barrelGeoCache = new Map<boolean, { drums: THREE.BufferGeometry; bands: THREE.BufferGeometry }>();
const DRUM_RADIUS = 0.32;
const DRUM_HEIGHT = 1.12;

/**
 * A fixed wall or one rolling drum, each using two cached geometries for the drums and hoops.
 */
function getBarrelGeometry(rolling: boolean): { drums: THREE.BufferGeometry; bands: THREE.BufferGeometry } {
  const cached = barrelGeoCache.get(rolling);
  if (cached) return cached;
  const drums: THREE.BufferGeometry[] = [];
  const bands: THREE.BufferGeometry[] = [];
  // Tight row of 6 dark steel drums matching the iconic "981" barrel wall
  const count = rolling ? 1 : 6;
  const span = 3.3;
  const y = rolling ? 0 : DRUM_HEIGHT / 2;
  for (let i = 0; i < count; i++) {
    const bx = rolling ? 0 : -span / 2 + (i / (count - 1)) * span;
    const bz = rolling ? 0 : i % 2 === 0 ? 0.08 : -0.08;
    drums.push(new THREE.CylinderGeometry(DRUM_RADIUS, DRUM_RADIUS, DRUM_HEIGHT, 12).translate(bx, y, bz));
    // Flat hoops (48 triangles) read exactly like the old tori (168 each, 18 per wall) at this size
    for (const offset of [-0.32, 0, 0.32]) {
      bands.push(new THREE.CylinderGeometry(0.352, 0.352, 0.07, 12).translate(bx, y + offset, bz));
    }
  }
  const bake = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    merged.deleteAttribute('uv');
    merged.userData.shared = true;
    return merged;
  };
  const geometry = { drums: bake(drums), bands: bake(bands) };
  barrelGeoCache.set(rolling, geometry);
  return geometry;
}

/** Centers `obj`, scales its longest side to `targetSize`, and wraps it with a slight tilt for the angled camera. */
function normalizePickupModel(obj: THREE.Object3D, targetSize: number, tiltX = 0.24): THREE.Group {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);

  const inner = new THREE.Group();
  obj.position.sub(center);
  inner.add(obj);
  inner.scale.setScalar(targetSize / maxDim);
  inner.rotation.x = tiltX;
  inner.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.castShadow = false;
  });

  const spinGroup = new THREE.Group();
  spinGroup.add(inner);
  return spinGroup;
}

/** Three chunky 3D brass-and-glow cartridges for mastery ammo pickups. */
function buildAmmoPickupModel(kind: AmmoKind): THREE.Group {
  const root = new THREE.Group();
  const color = AMMO_COLORS[kind];
  const casingMat = lit({
    color: 0xd9a840,
    emissive: 0x4a3208,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.78,
  });
  const collarMat = lit({
    color: 0x262a33,
    roughness: 0.4,
    metalness: 0.7,
  });
  const tipMat = lit({
    color,
    emissive: color,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.35,
  });

  const offsets: [number, number, number][] = [
    [-0.44, -0.06, 0.06],
    [0, 0.14, 0],
    [0.44, -0.06, -0.06],
  ];
  for (const [x, y, z] of offsets) {
    const round = new THREE.Group();
    round.position.set(x, y, z);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 10), collarMat);
    rim.position.y = -0.5;
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.72, 10), casingMat);
    casing.position.y = -0.1;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10), collarMat);
    band.position.y = 0.28;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 10), tipMat);
    tip.position.y = 0.56;

    round.add(rim, casing, band, tip);
    root.add(round);
  }
  return root;
}

/** Procedural 3D heavy blaster fallback if a GLB blaster has not loaded yet. */
function buildFallbackGunPickupModel(): THREE.Group {
  const root = new THREE.Group();
  const bodyMat = lit({ color: 0x2f3640, roughness: 0.38, metalness: 0.7 });
  const goldMat = lit({
    color: 0xffd046,
    emissive: 0x664800,
    emissiveIntensity: 0.5,
    roughness: 0.3,
    metalness: 0.78,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x72f2ff });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 1.1), bodyMat);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.95), goldMat);
  shroud.position.set(0, 0.04, -0.78);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 8), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.04, -0.95);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.26), bodyMat);
  grip.position.set(0, -0.34, 0.22);
  grip.rotation.x = 0.25;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.52), glowMat);
  core.position.set(0, 0.08, -0.1);
  root.add(body, shroud, barrel, grip, core);
  return root;
}

/** Builds a spinning 3D pickup model for every cache reward (no 2D weapon icons). */
export function buildRewardPickupModel(reward: CacheReward): THREE.Object3D {
  if (isAmmo(reward)) {
    return normalizePickupModel(buildAmmoPickupModel(reward), 2.1, 0.22);
  }
  if (reward === 'helicopter') {
    return normalizePickupModel(buildHelicopterModel().root, 2.75, 0.26);
  }
  if (reward === 'tank') {
    return normalizePickupModel(buildTankModel(false).root, 2.45, 0.28);
  }
  if (reward === 'airstrike') {
    return normalizePickupModel(buildJetModel().root, 2.65, 0.38);
  }
  if (reward === 'drone') {
    const pair = new THREE.Group();
    const left = buildDroneModel().root;
    left.position.set(-0.85, 0.14, 0.12);
    const right = buildDroneModel().root;
    right.position.set(0.85, -0.1, -0.12);
    pair.add(left, right);
    return normalizePickupModel(pair, 2.55, 0.28);
  }

  const blaster = blasterModel(reward);
  if (blaster) {
    const spinGroup = new THREE.Group();
    blaster.scale.multiplyScalar(2.55);
    blaster.rotation.x = 0.2;
    spinGroup.add(blaster);
    return spinGroup;
  }
  return normalizePickupModel(buildFallbackGunPickupModel(), 2.4, 0.2);
}

function buildBarrelDrums(rolling = false, gold = false) {
  const group = new THREE.Group();
  const barrelMat = lit({
    color: gold ? 0xb2832b : 0x2a2b2f,
    roughness: 0.46,
    metalness: 0.62,
  });
  const bandMat = lit({
    color: gold ? 0xffd47a : 0x4b4e54,
    roughness: 0.35,
    metalness: 0.8,
  });

  const geo = getBarrelGeometry(rolling);
  const drums = new THREE.Mesh(geo.drums, barrelMat);
  drums.castShadow = true;
  drums.receiveShadow = true;
  group.add(drums, new THREE.Mesh(geo.bands, bandMat));
  return { group, materials: [barrelMat, bandMat] };
}

export function buildRollingBarrel(radius: number, width: number, gold: boolean): THREE.Group {
  const { group } = buildBarrelDrums(true, gold);
  group.scale.set(radius / DRUM_RADIUS, width / DRUM_HEIGHT, radius / DRUM_RADIUS);
  group.rotation.z = Math.PI / 2;
  return new THREE.Group().add(group);
}

export function buildBarrelBarricade(initialHp: number, reward: CacheReward): BarrelVisual {
  const root = new THREE.Group();
  // Per-wall materials let each cache flash independently when shot.
  const { group: barrelsGroup, materials: barrelMaterials } = buildBarrelDrums();
  root.add(barrelsGroup);
  addContactShadow(barrelsGroup, 2.2, 0.72);

  // Bold white HP number overlay directly on the barrel wall
  const hpSprite = createBarrelHpSprite(initialHp);
  hpSprite.sprite.position.set(0, 1.08, 0.72);
  root.add(hpSprite.sprite);

  // Floating 3D weapon pickup + clean caption pill underneath (no old 2D icon behind it)
  const rewardPickup = new THREE.Group();
  rewardPickup.position.set(0, 2.45, -1.25);
  root.add(rewardPickup);

  const rewardModel = buildRewardPickupModel(reward);
  rewardModel.position.set(0, 0.38, 0);
  rewardPickup.add(rewardModel);

  const labelSprite = createRewardLabelSprite(reward);
  labelSprite.position.set(0, -0.78, 0.45);
  rewardPickup.add(labelSprite);

  return {
    root,
    barrelsGroup,
    rewardPickup,
    rewardModel,
    hpSprite,
    barrelMaterials,
  };
}

const gateFrameGeos = new Map<string, THREE.BufferGeometry>();

/** Rim bar (gives the crisp stair-stepped cascade look) plus the side posts of full gates, pre-merged. */
function getGateFrameGeometry(width: number, height: number, depth: number, compact: boolean): THREE.BufferGeometry {
  const key = `${width}|${height}|${depth}|${compact}`;
  const cached = gateFrameGeos.get(key);
  if (cached) return cached;
  const parts: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(width + 0.12, 0.16, depth + 0.14).translate(0, height + 0.08, 0),
  ];
  if (!compact) {
    for (const side of [-1, 1]) {
      parts.push(new THREE.BoxGeometry(0.18, height + 0.22, 0.34).translate(side * (width / 2), height / 2 + 0.1, 0));
    }
  }
  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  if (parts.length > 1) for (const part of parts) part.dispose();
  merged.deleteAttribute('uv');
  merged.userData.shared = true;
  gateFrameGeos.set(key, merged);
  return merged;
}

export function buildGateModel(
  op: GateOp,
  value: number,
  width: number,
  compact = false,
  shootable = false,
  moving = false
): GateVisual {
  const root = new THREE.Group();
  const height = compact ? 1.55 : 2.55;
  const depth = compact ? 0.42 : 0.24;
  const { canvas, texture } = createGateTexture(op, value, {
    compact,
    shootable,
    moving,
    aspect: width / height,
  });

  const positive = isGatePositive(op, value);
  const mystery = op === 'mystery';
  const frameMat = lit({
    color: mystery ? 0xffc93a : positive ? 0x20a8ff : 0xff3b3b,
    emissive: mystery ? 0x8a3cff : positive ? 0x064c9e : 0x7a0808,
    emissiveIntensity: mystery ? 0.9 : 0.55,
    roughness: 0.25,
    metalness: 0.4,
  });

  const panelMat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: compact ? 0.94 : 0.9,
  });

  // Main energy slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), panelMat);
  slab.position.y = height / 2 + 0.05;
  root.add(slab);

  // Top luminous rim bar (+ side posts on full math gates): one shared geometry, one draw call
  root.add(new THREE.Mesh(getGateFrameGeometry(width, height, depth, compact), frameMat));

  if (moving) {
    // Hover rail under sliding gates
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.5, 0.07, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0.85 })
    );
    rail.position.y = 0.06;
    root.add(rail);
  }

  const refresh = (nextOp: GateOp, nextVal: number, isMaxed = false, jackpotGold?: number) => {
    if (nextOp === 'mystery') {
      panelMat.map = getMysteryFrameTexture(canvas.width, canvas.height, moving, nextVal, jackpotGold);
      return;
    }
    drawGateCanvas(canvas, nextOp, nextVal, { compact, shootable, isMaxed, moving });
    texture.needsUpdate = true;
    const isPos = isGatePositive(nextOp, nextVal);
    frameMat.color.setHex(isMaxed ? 0xffd447 : isPos ? 0x20a8ff : 0xff3b3b);
    frameMat.emissive.setHex(isMaxed ? 0x6b5200 : isPos ? 0x064c9e : 0x7a0808);
  };

  return { root, panelMat, frameMat, canvas, texture, refresh };
}

/** Biome-styled single-lane blocker with glowing danger chevrons painted in front of it. */
const obstacleBodies = new Map<string, THREE.Group>();

/**
 * The 3D barrier itself: built and merged once per biome + width, then cloned for every blocker
 * (geometry and materials shared; nothing on it is animated per obstacle).
 */
function getObstacleBody(biome: BiomeId, width: number, sliding: boolean): THREE.Group {
  const key = `${biome}|${width}|${sliding}`;
  const cached = obstacleBodies.get(key);
  if (cached) return cached;

  const body = new THREE.Group();
  const half = width / 2;

  const warnMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

  if (sliding) {
    const ice = lit({ color: 0x71ceef, emissive: 0x195875, roughness: 0.16, flatShading: true });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 1.5, 1.8), ice);
    slab.position.y = 0.78;
    slab.castShadow = true;
    body.add(slab);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.22, 1.72),
      lit({ color: 0xe9faff, roughness: 0.2 }));
    cap.position.y = 1.63;
    body.add(cap);
  } else if (biome === 'canyon') {
    // Fallen boulders + a spiked timber barricade
    const rockMat = lit({ color: 0x7a6f60, roughness: 0.95, flatShading: true });
    const specs = [
      [-half * 0.5, 1.35, 0.1, 1.25],
      [half * 0.45, 1.05, -0.1, 1.05],
      [0, 0.75, 0.55, 0.8],
    ];
    for (const [x, y, z, r] of specs) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
      rock.position.set(x, y * 0.8, z);
      rock.rotation.set(x * 1.3, z * 2.1 + r, y);
      rock.castShadow = true;
      body.add(rock);
    }
    const timberMat = lit({ color: 0x6b4423, roughness: 0.85 });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.26, 0.26), timberMat);
    beam.position.set(0, 0.95, 0.95);
    body.add(beam);
    for (let i = 0; i < 5; i++) {
      const stake = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.25, 5), timberMat);
      stake.position.set(-half + 0.3 + (i / 4) * (width - 0.6), 0.9, 1.2);
      stake.rotation.x = 0.95;
      body.add(stake);
    }
  } else if (biome === 'magma') {
    // Molten basalt pillars with glowing lava bands
    const basalt = lit({
      color: 0x231a18,
      emissive: 0xff3c00,
      emissiveIntensity: 0.2,
      roughness: 0.6,
      flatShading: true,
    });
    const lava = new THREE.MeshBasicMaterial({ color: 0xff7a1e });
    const xs = [-half * 0.55, 0, half * 0.55];
    const hs = [2.5, 3.2, 2.2];
    for (let i = 0; i < 3; i++) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.66, hs[i], 6), basalt);
      pillar.position.set(xs[i], hs[i] / 2, i === 1 ? 0 : 0.2);
      pillar.castShadow = true;
      body.add(pillar);
      for (const f of [0.3, 0.68]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.12, 6), lava);
        band.position.set(xs[i], hs[i] * f, i === 1 ? 0 : 0.2);
        body.add(band);
      }
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 7, 5), lava);
      cap.position.set(xs[i], hs[i] + 0.05, i === 1 ? 0 : 0.2);
      body.add(cap);
    }
  } else if (biome === 'frost') {
    // Jagged ice pillar cluster (opaque: five overlapping alpha-blended, shadow-casting shards per
    // blocker were pure overdraw on phones, and Frostbite Viaduct has more blockers than any earlier stage)
    const ice = lit({
      color: 0x9be6ff,
      emissive: 0x1f86c9,
      emissiveIntensity: 0.62,
      roughness: 0.12,
      metalness: 0.2,
      flatShading: true,
    });
    const specs = [
      [0, 3.6, 0.0, 0.85],
      [-half * 0.55, 2.6, 0.18, 0.7],
      [half * 0.55, 2.9, -0.15, 0.72],
      [-half * 0.2, 1.7, 0.45, 0.5],
      [half * 0.25, 1.5, 0.45, 0.5],
    ];
    for (const [x, h, tilt, r] of specs) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), ice);
      shard.position.set(x, h / 2, tilt * 0.5);
      shard.rotation.z = tilt;
      // Only the three tall shards throw a shadow; the two small front ones sit inside it anyway
      shard.castShadow = h > 2;
      body.add(shard);
    }
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.35, 1.5),
      lit({ color: 0xf2fbff, roughness: 0.7 })
    );
    base.position.y = 0.17;
    body.add(base);
  } else if (biome === 'toxic') {
    // Iron blast barricade with leaking acid canisters
    const iron = lit({ color: 0x3a403c, roughness: 0.45, metalness: 0.7 });
    const acid = new THREE.MeshBasicMaterial({ color: 0x7dff4a });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 1.9, 0.5), iron);
    wall.position.y = 0.95;
    wall.castShadow = true;
    body.add(wall);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.5, 0.9), iron);
      strut.position.set(side * (half - 0.14), 1.25, 0);
      body.add(strut);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.3, 10), acid);
      can.position.set(side * half * 0.45, 2.3, 0);
      body.add(can);
      const canCap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 10), iron);
      canCap.position.set(side * half * 0.45, 2.98, 0);
      body.add(canCap);
    }
    const slit = new THREE.Mesh(new THREE.BoxGeometry(width - 0.7, 0.16, 0.54), acid);
    slit.position.y = 1.25;
    body.add(slit);
  } else {
    // Royal obsidian & gold spiked barricade
    const obsidian = lit({ color: 0x1a1116, roughness: 0.3, metalness: 0.5 });
    const gold = lit({
      color: 0xf0c040,
      emissive: 0x6b4a00,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.85,
    });
    const block = new THREE.Mesh(new THREE.BoxGeometry(width, 2.0, 0.9), obsidian);
    block.position.y = 1.0;
    block.castShadow = true;
    body.add(block);
    for (const y of [0.3, 1.85]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.16, 0.98), gold);
      band.position.y = y;
      body.add(band);
    }
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 4), gold);
      spike.position.set(-half + 0.45 + (i / 3) * (width - 0.9), 2.45, 0);
      body.add(spike);
    }
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0xff3a4a }));
    crest.position.set(0, 1.1, 0.5);
    body.add(crest);
  }

  // Warning light bar across the face of every blocker
  const warnBar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.1), warnMat);
  warnBar.position.set(0, 0.42, 0.78);
  body.add(warnBar);

  mergeStaticMeshes(body);
  body.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.userData.shared = true;
    (mesh.material as THREE.Material).userData.shared = true;
  });
  obstacleBodies.set(key, body);
  return body;
}

export function buildObstacleModel(biome: BiomeId, width: number, sliding = false): ObstacleVisual {
  const root = new THREE.Group();
  const body = getObstacleBody(biome, width, sliding).clone(true);
  root.add(body);
  addContactShadow(root, width / 2 + 0.45, 1.35, 0, 0.1);

  // Hidden dummy beacon (no floating dot or text above blockers — just the 3D barrier + hazard tape)
  const beacon = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  beacon.visible = false;

  // Red-and-black diagonal hazard warning zone on the deck in front of the blocker
  const chevronTexture = createHazardStripeTexture();
  chevronTexture.repeat.set(1, 2.2);
  const geo = new THREE.PlaneGeometry(width * 0.92, 6.2);
  geo.translate(0, 3.1, 0);
  const chevron = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      map: chevronTexture,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  chevron.rotation.x = Math.PI / 2;
  chevron.position.set(0, 0.06, 1.0);
  chevron.renderOrder = 3;
  root.add(chevron);

  return { root, body, chevron, chevronTexture, beacon };
}

// ---------------------------------------------------------------------------
// Super-weapon companions
// ---------------------------------------------------------------------------

export function buildHelicopterModel(): HelicopterVisual {
  const root = new THREE.Group();

  const hullMat = lit({
    color: 0x353c30,
    roughness: 0.4,
    metalness: 0.55,
  });
  const goldMat = lit({
    color: 0xffd740,
    emissive: 0x664d00,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.75,
  });
  const glassMat = lit({
    color: 0x6ce5ff,
    emissive: 0x165a7a,
    roughness: 0.12,
    metalness: 0.85,
  });

  // Fuselage pointing forward (-Z)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 2.5), hullMat);
  hull.castShadow = true;
  root.add(hull);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 1.05), glassMat);
  canopy.position.set(0, 0.1, -1.05);
  canopy.rotation.x = 0.22;
  root.add(canopy);

  // Stub wings & missile pods
  const wings = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.65), goldMat);
  wings.position.set(0, -0.05, -0.15);
  root.add(wings);

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.85, 8), hullMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 1.15, -0.22, -0.25);
    root.add(pod);
  }

  // Tail boom
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 2.1), hullMat);
  tail.position.set(0, 0.15, 2.0);
  root.add(tail);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.55), goldMat);
  fin.position.set(0, 0.45, 2.88);
  root.add(fin);

  mergeStaticMeshes(root);

  // Main spinning rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.62, -0.1);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 6), goldMat);
  mast.position.y = -0.12;
  mainRotor.add(mast);

  const bladeMat = new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0.85 });
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 0.22), bladeMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 4.4), bladeMat);
  mainRotor.add(blade1, blade2);
  root.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.22, 0.55, 2.9);
  const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.12), bladeMat);
  tailRotor.add(tBlade);
  root.add(tailRotor);

  return { root, mainRotor, tailRotor };
}

export function buildTankModel(withShadow = true): TankVisual {
  const template = tankModelTemplate();
  if (template) {
    // v2: Quaternius tank. Hull keeps its olive paint; the turret is gilded like the original
    // super-weapon so it still reads as the player's pickup.
    const root = new THREE.Group();
    const model = template.clone(true);
    const gold = new THREE.Color(0xffd046);
    const steel = new THREE.Color(0x5a6b80);
    const converted = new Map<THREE.Material, THREE.Material>();
    model.traverse(child => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Multi-material parts load as a group of meshes, so look further up for the turret
      let onTurret = false;
      for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (o.name === 'turret') onTurret = true;
      const convert = (m: THREE.Material): THREE.Material => {
        const key = m;
        const cached = converted.get(key);
        if (cached && !onTurret) return cached;
        const std = m as THREE.MeshStandardMaterial;
        const color = std.color.clone();
        // Hull shifts toward the original steel blue, turret is gilded
        color.lerp(onTurret ? gold : steel, onTurret ? 0.6 : 0.45);
        const out = lit({ color, emissive: onTurret ? 0x3a2a00 : 0x0c1408, emissiveIntensity: 1, roughness: 0.5, metalness: onTurret ? 0.7 : 0.4 });
        if (!onTurret) converted.set(key, out);
        return out;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(convert) : convert(mesh.material);
      mesh.castShadow = true;
    });
    const turret = (model.getObjectByName('turret') as THREE.Group | undefined) ?? new THREE.Group();
    root.add(model);
    if (withShadow) addContactShadow(root, 1.45, 1.75);
    return { root, turret };
  }
  const root = new THREE.Group();

  const hullMat = lit({
    color: 0x3b4859,
    roughness: 0.45,
    metalness: 0.6,
  });
  const goldMat = lit({
    color: 0xffd046,
    emissive: 0x553b00,
    roughness: 0.3,
    metalness: 0.75,
  });
  const treadMat = lit({
    color: 0x1a1c20,
    roughness: 0.85,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 2.25), hullMat);
  hull.position.y = 0.48;
  hull.castShadow = true;
  root.add(hull);

  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 2.4), treadMat);
    tread.position.set(side * 0.82, 0.28, 0);
    root.add(tread);
  }

  mergeStaticMeshes(root);
  if (withShadow) addContactShadow(root, 1.45, 1.75);

  const turret = new THREE.Group();
  turret.position.set(0, 0.92, 0.05);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.46, 1.15), goldMat);
  turret.add(cap);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.65, 8), hullMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.05, -1.15);
  turret.add(barrel);

  root.add(turret);
  return { root, turret };
}

/** Hovering golden quad-rotor combat drone (nose toward -Z). */
export function buildDroneModel(): DroneVisual {
  const root = new THREE.Group();
  const goldMat = lit({
    color: 0xffd040,
    emissive: 0x7a5600,
    emissiveIntensity: 0.6,
    roughness: 0.28,
    metalness: 0.8,
  });
  const darkMat = lit({ color: 0x23262d, roughness: 0.4, metalness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x6cf2ff });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0xffeb8a, transparent: true, opacity: 0.55 });

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.72), goldMat);
  core.castShadow = true;
  root.add(core);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), darkMat);
  dome.position.y = 0.14;
  dome.scale.set(1, 0.6, 1);
  root.add(dome);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), eyeMat);
  eye.position.set(0, 0.02, -0.38);
  root.add(eye);

  // Twin underslung autocannons
  for (const side of [-1, 1]) {
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.7, 6), darkMat);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(side * 0.16, -0.2, -0.42);
    root.add(gun);
  }

  const rotors: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.1), darkMat);
      arm.position.set(sx * 0.42, 0.04, sz * 0.36);
      arm.rotation.y = sx * sz * 0.72;
      root.add(arm);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 6), goldMat);
      hub.position.set(sx * 0.66, 0.12, sz * 0.56);
      root.add(hub);
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.025, 0.09), rotorMat);
      rotor.position.set(sx * 0.66, 0.21, sz * 0.56);
      root.add(rotor);
      rotors.push(rotor);
    }
  }
  // 13 static parts -> 3 (gold shell, dark frame, eye); the four rotor discs keep spinning on their own
  mergeStaticMeshes(root);
  return { root, rotors };
}

/** Sleek stealth delta-wing bomber (nose toward -Z). */
export function buildJetModel(): JetVisual {
  const root = new THREE.Group();

  const hullMat = lit({ color: 0x262b33, roughness: 0.35, metalness: 0.75 });
  const goldMat = lit({
    color: 0xffd040,
    emissive: 0x7a5600,
    emissiveIntensity: 0.7,
    roughness: 0.3,
    metalness: 0.8,
  });
  const engineMat = new THREE.MeshBasicMaterial({ color: 0x6cf2ff });

  const shape = new THREE.Shape();
  shape.moveTo(0, 3.2);
  shape.lineTo(0.62, 1.2);
  shape.lineTo(2.9, -1.5);
  shape.lineTo(1.4, -1.45);
  shape.lineTo(0.95, -2.2);
  shape.lineTo(0, -1.7);
  shape.lineTo(-0.95, -2.2);
  shape.lineTo(-1.4, -1.45);
  shape.lineTo(-2.9, -1.5);
  shape.lineTo(-0.62, 1.2);
  shape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSize: 0.07,
    bevelThickness: 0.07,
    bevelSegments: 1,
  });
  // Shape XY -> world XZ with the nose pointing down -Z
  wingGeo.rotateX(-Math.PI / 2);
  const wing = new THREE.Mesh(wingGeo, hullMat);
  wing.castShadow = true;
  root.add(wing);

  // Raised spine + gold canopy
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 3.4), hullMat);
  spine.position.set(0, 0.26, 0.1);
  root.add(spine);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), goldMat);
  canopy.scale.set(0.9, 0.6, 2.0);
  canopy.position.set(0, 0.42, -1.3);
  root.add(canopy);

  // Gold wing edge stripes + canted tail fins
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 3.3), goldMat);
    stripe.position.set(side * 1.42, 0.2, 0.3);
    stripe.rotation.y = side * -0.7;
    root.add(stripe);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.9), hullMat);
    fin.position.set(side * 0.62, 0.52, 1.5);
    fin.rotation.z = side * -0.42;
    root.add(fin);
  }

  const engineGlow: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 8), hullMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.45, 0.16, 1.95);
    root.add(nozzle);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.4, 8), engineMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(side * 0.45, 0.16, 2.85);
    root.add(flame);
    engineGlow.push(flame);
  }

  mergeStaticMeshes(root, { keep: engineGlow });
  return { root, engineGlow };
}

/** Falling carpet bomb dropped by the stealth jet. */
export function buildBombModel(): THREE.Group {
  const root = new THREE.Group();
  const bodyMat = lit({ color: 0x2b2f36, roughness: 0.4, metalness: 0.7 });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd040 });
  const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.7, 4, 8), bodyMat);
  root.add(shell);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.16, 8), goldMat);
  root.add(band);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.34), goldMat);
    const a = (i / 4) * Math.PI * 2;
    fin.position.set(Math.cos(a) * 0.24, 0.62, Math.sin(a) * 0.24);
    fin.rotation.y = -a;
    root.add(fin);
  }
  mergeStaticMeshes(root);
  return root;
}

/** Continuous plasma beam: unit length along -Z, scale.z sets the reach. */
export function buildLaserBeamModel(): LaserBeamVisual {
  const root = new THREE.Group();

  const coreGeo = new THREE.BoxGeometry(0.26, 0.26, 1);
  coreGeo.translate(0, 0, -0.5);
  const core = new THREE.Mesh(
    coreGeo,
    new THREE.MeshBasicMaterial({ color: 0xd8fdff, transparent: true, opacity: 0.98, depthWrite: false })
  );
  root.add(core);

  const glowGeo = new THREE.BoxGeometry(1.15, 0.5, 1);
  glowGeo.translate(0, 0, -0.5);
  const glow = new THREE.Mesh(
    glowGeo,
    new THREE.MeshBasicMaterial({
      color: 0x38e1ff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  root.add(glow);

  const edgeGeo = new THREE.BoxGeometry(1.7, 0.12, 1);
  edgeGeo.translate(0, 0, -0.5);
  const edge = new THREE.Mesh(
    edgeGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffd447,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  edge.position.y = -0.2;
  root.add(edge);

  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xfff2a8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  // Counter-scale so the muzzle flare is not stretched by the beam length
  root.add(muzzle);

  return { root, core, glow, muzzle };
}

// ---------------------------------------------------------------------------
// Finish gate, mortar hazard, disposal
// ---------------------------------------------------------------------------

export function buildCastleFinish(bridgeWidth = BRIDGE_WIDTH, biome: BiomeId = 'canyon'): THREE.Group {
  const root = new THREE.Group();
  const theme = BIOME_THEMES[biome];
  const stoneMat = lit({
    color: biome === 'canyon' ? 0x69645c : theme.pillar,
    roughness: 0.9,
  });
  const roofMat = lit({ color: 0x2255aa, roughness: 0.5 });
  const bannerMat = new THREE.MeshBasicMaterial({ color: 0x38b6ff });
  const accentMat = new THREE.MeshBasicMaterial({ color: theme.glowA });
  const towerX = bridgeWidth / 2;

  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 7.5, 10), stoneMat);
    tower.position.set(side * towerX, 3.75, 0);
    root.add(tower);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.6, 10), roofMat);
    spire.position.set(side * towerX, 8.8, 0);
    root.add(spire);

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), bannerMat);
    banner.position.set(side * towerX, 4.2, 1.45);
    root.add(banner);

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.22, 10), accentMat);
    ring.position.set(side * towerX, 6.6, 0);
    root.add(ring);
  }

  const arch = new THREE.Mesh(new THREE.BoxGeometry(bridgeWidth + 0.2, 2.2, 1.8), stoneMat);
  arch.position.set(0, 5.4, 0);
  root.add(arch);

  // Gold victory line across the bridge deck
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeWidth - 0.4, 0.08, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xffd84d })
  );
  line.position.set(0, 0.05, 1.2);
  root.add(line);

  mergeStaticMeshes(root);
  return root;
}

interface MortarParts {
  ringGeo: THREE.BufferGeometry;
  fillGeo: THREE.BufferGeometry;
  orbGeo: THREE.BufferGeometry;
  ringMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  orbMat: THREE.MeshBasicMaterial;
}

export type MortarStyle = 'shell' | 'plasma' | 'artillery';
const mortarPartsCache: Partial<Record<MortarStyle, MortarParts>> = {};

/**
 * Geometry + materials shared by every mortar / plasma marker. Bombardiers, bosses and the idle
 * artillery fire one of these every second or two; building (and later freeing) three geometries and
 * three materials per shot meant constant GPU buffer churn and garbage in the middle of combat.
 */
function getMortarParts(style: MortarStyle): MortarParts {
  const cached = mortarPartsCache[style];
  if (cached) return cached;
  const plasma = style === 'plasma';
  const artillery = style === 'artillery';

  const flat = (opacity: number, color: number) => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    mat.userData.shared = true;
    return mat;
  };
  const parts: MortarParts = {
    ringGeo: new THREE.RingGeometry(1.65, 2.0, 26),
    fillGeo: new THREE.CircleGeometry(1.65, 22),
    orbGeo: new THREE.SphereGeometry(plasma ? 0.46 : 0.52, 10, 8),
    ringMat: flat(0.92, artillery ? 0xff93ff : plasma ? 0xff2a4a : 0xff4c24),
    fillMat: flat(artillery ? 0.52 : 0.28, artillery ? 0xbc44ff : plasma ? 0xff1a3a : 0xff3311),
    orbMat: new THREE.MeshBasicMaterial({ color: artillery ? 0xffbaff : plasma ? 0xff5a6e : 0xff9b26 }),
  };
  parts.orbMat.userData.shared = true;
  for (const geo of [parts.ringGeo, parts.fillGeo, parts.orbGeo]) geo.userData.shared = true;

  mortarPartsCache[style] = parts;
  return parts;
}

export function buildMortarHazardModel(style: MortarStyle = 'shell'): HazardVisual {
  const root = new THREE.Group();
  const parts = getMortarParts(style);

  const ring = new THREE.Mesh(parts.ringGeo, parts.ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  root.add(ring);

  const fill = new THREE.Mesh(parts.fillGeo, parts.fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.07;
  root.add(fill);

  const orb = new THREE.Mesh(parts.orbGeo, parts.orbMat);
  orb.position.set(0, 14, 0);
  root.add(orb);

  return { root, ring, fill, orb };
}

// ---------------------------------------------------------------------------
// Defense line (enemies that cross it breach the squad's rear)
// ---------------------------------------------------------------------------

export const DEFENSE_LINE_Z = 2.8;
export const BREACH_Z = 3.2;

export interface DefenseLineVisual {
  root: THREE.Group;
  core: THREE.Mesh;
  glow: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  capMat: THREE.MeshBasicMaterial;
  /** Stretches the beam between the curbs of a 2-lane or 3-lane bridge. */
  setWidth: (bridgeWidth: number) => void;
}

export function buildDefenseLine(): DefenseLineVisual {
  const root = new THREE.Group();

  // Soft falloff band: transparent -> solid -> transparent across the beam
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.5, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 64);
  const glowTex = new THREE.CanvasTexture(canvas);

  const flat = (depth: number) => {
    const geo = new THREE.PlaneGeometry(1, depth);
    geo.rotateX(-Math.PI / 2);
    return geo;
  };

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x4fe3ff,
    map: glowTex,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const glow = new THREE.Mesh(flat(1.3), glowMat);
  glow.position.y = 0.05;
  glow.renderOrder = 2;
  root.add(glow);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0x4fe3ff,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    toneMapped: false,
  });
  const core = new THREE.Mesh(flat(0.13), coreMat);
  core.position.y = 0.06;
  core.renderOrder = 3;
  root.add(core);

  // Emitter pylons on both curbs
  const postMat = lit({ color: 0x1c2430, roughness: 0.5, metalness: 0.5 });
  const capMat = new THREE.MeshBasicMaterial({ color: 0x4fe3ff, toneMapped: false });
  const postGeo = new THREE.BoxGeometry(0.3, 0.42, 0.3);
  const capGeo = new THREE.BoxGeometry(0.2, 0.1, 0.2);
  const posts: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.21;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.26;
    post.add(cap);
    post.userData.side = side;
    posts.push(post);
    root.add(post);
  }

  const setWidth = (bridgeWidth: number) => {
    const span = bridgeWidth - 0.5;
    glow.scale.x = span;
    core.scale.x = span;
    for (const post of posts) post.position.x = (post.userData.side as number) * (bridgeWidth / 2 - 0.1);
  };
  setWidth(BRIDGE_WIDTH);

  return { root, core, glow, coreMat, glowMat, capMat, setWidth };
}

// ---------------------------------------------------------------------------
// Boot Camp spotlight: glowing ground ring + bobbing arrow over the object a lesson is about
// ---------------------------------------------------------------------------

export interface CoachMarkerVisual {
  root: THREE.Group;
  /** Unit-radius ring + soft disc lying on the deck: scale X/Z to the target's footprint. */
  ring: THREE.Mesh;
  disc: THREE.Mesh;
  /** Downward-pointing arrow hovering above the target. */
  arrow: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
}

export function buildCoachMarker(): CoachMarkerVisual {
  const root = new THREE.Group();
  const glow = (opacity: number) =>
    new THREE.MeshBasicMaterial({
      color: 0xffe66b,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

  const ringMat = glow(0.95);
  const ringGeo = new THREE.RingGeometry(0.92, 1.0, 44);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.11;
  ring.renderOrder = 5;
  root.add(ring);

  const discMat = glow(0.16);
  const discGeo = new THREE.CircleGeometry(0.92, 36);
  discGeo.rotateX(-Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = 0.1;
  disc.renderOrder = 5;
  root.add(disc);

  const arrowGeo = new THREE.ConeGeometry(0.42, 0.9, 4);
  arrowGeo.rotateX(Math.PI);
  const arrow = new THREE.Mesh(
    arrowGeo,
    new THREE.MeshBasicMaterial({ color: 0xffe66b, toneMapped: false, depthTest: false, transparent: true })
  );
  arrow.renderOrder = 24;
  root.add(arrow);

  root.visible = false;
  return { root, ring, disc, arrow, ringMat, discMat };
}

// ---------------------------------------------------------------------------
// Commanders: one hero model leading the squad (vertex-painted, 4 draw calls + a shadow blob)
// ---------------------------------------------------------------------------

/**
 * Collects painted primitives and bakes them into ONE geometry, so a whole commander body is a
 * single draw call no matter how many plates, capes and weapon parts it is sculpted from.
 */
class Sculpt {
  private parts: THREE.BufferGeometry[] = [];

  private add(
    geo: THREE.BufferGeometry,
    hex: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number
  ): this {
    if (rx !== 0) geo.rotateX(rx);
    if (ry !== 0) geo.rotateY(ry);
    if (rz !== 0) geo.rotateZ(rz);
    geo.translate(x, y, z);
    geo.deleteAttribute('uv');
    this.parts.push(paint(geo, hex));
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rx = 0, ry = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
  }

  cyl(rTop: number, rBottom: number, h: number, sides: number, x: number, y: number, z: number, hex: number, rx = 0, rz = 0): this {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, sides), hex, x, y, z, rx, Math.PI / sides, rz);
  }

  cone(r: number, h: number, sides: number, x: number, y: number, z: number, hex: number, rx = 0, rz = 0): this {
    return this.add(new THREE.ConeGeometry(r, h, sides), hex, x, y, z, rx, 0, rz);
  }

  ball(r: number, x: number, y: number, z: number, hex: number): this {
    return this.add(new THREE.SphereGeometry(r, 8, 6), hex, x, y, z, 0, 0, 0);
  }

  /** Ring lying flat (in the XZ plane) before `rx` tilts it. */
  ring(r: number, tube: number, x: number, y: number, z: number, hex: number, rx = 0): this {
    return this.add(new THREE.TorusGeometry(r, tube, 5, 16), hex, x, y, z, Math.PI / 2 + rx, 0, 0);
  }

  build(): THREE.BufferGeometry {
    const merged = this.parts.length === 1 ? this.parts[0] : mergeGeometries(this.parts, false);
    if (!merged) throw new Error('Commander sculpt merge failed');
    if (this.parts.length > 1) for (const part of this.parts) part.dispose();
    this.parts = [];
    return merged;
  }
}

interface CommanderPalette {
  suit: number;
  plate: number;
  light: number;
  trim: number;
  dark: number;
  /** Faint self-lift so the hero stays readable on the dark magma / crimson decks. */
  lift: number;
}

/** Same hip height and stance as a trooper, so the commander strides in step with the squad. */
const COMMANDER_HIP_Y = 0.42;
const COMMANDER_LEG_X = 0.095;

export interface CommanderVisual {
  id: CommanderId;
  root: THREE.Group;
  /** Upper body, head, arms, cape and weapon: bobs and leans with the stride. */
  torso: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  armorMat: LitMaterial;
  /** Unlit accents (visor, weapon glow, emblems). Scale its colour for a heartbeat pulse. */
  glowMat: THREE.MeshBasicMaterial;
  /** Signature colour for popups and sparks. */
  accent: number;
  /** Model-space point that sparks fly from (staff head, blade tip, rail muzzle). */
  spark: THREE.Vector3;
}

/** Torso, arms and belt every commander shares; the silhouette comes from what is bolted on after. */
function sculptCommanderFrame(b: Sculpt, c: CommanderPalette): void {
  b.box(0.33, 0.09, 0.21, 0, 0.455, 0, c.dark)
    .box(0.27, 0.13, 0.19, 0, 0.555, 0, c.suit)
    .box(0.39, 0.23, 0.255, 0, 0.72, 0, c.plate)
    .box(0.25, 0.14, 0.035, 0, 0.735, -0.14, c.light)
    .box(0.22, 0.05, 0.2, 0, 0.855, 0, c.suit)
    .box(0.15, 0.1, 0.25, 0.235, 0.84, 0, c.trim, 0, 0, -0.3)
    .box(0.15, 0.1, 0.25, -0.235, 0.84, 0, c.trim, 0, 0, 0.3)
    .box(0.1, 0.22, 0.115, 0.24, 0.7, 0, c.suit, 0.15)
    .box(0.1, 0.22, 0.115, -0.24, 0.7, 0, c.suit, 0.15);
}

function sculptCommanderLeg(c: CommanderPalette): THREE.BufferGeometry {
  return new Sculpt()
    .box(0.135, 0.2, 0.15, 0, -0.11, 0, c.suit)
    .box(0.15, 0.075, 0.18, 0, -0.225, -0.008, c.trim)
    .box(0.145, 0.16, 0.16, 0, -0.32, 0, c.plate)
    .box(0.155, 0.07, 0.235, 0, -0.39, -0.03, c.dark)
    .build();
}

const COMMANDER_PALETTES: Record<CommanderId, CommanderPalette> = {
  // (Golds are pushed warmer than they should read: ACES tone mapping washes bright yellows toward tan)
  blight: { suit: 0x31352a, plate: 0x47614f, light: 0x86be5a, trim: 0xc9dc6f, dark: 0x182e24, lift: 0x264d29 },
  vanguard: { suit: 0x16223a, plate: 0x2f6fd0, light: 0x7ab4ff, trim: 0xffb21a, dark: 0x0e1626, lift: 0x163a6e },
  paladin: { suit: 0xd9a52a, plate: 0xffffff, light: 0xffffff, trim: 0xffbb1a, dark: 0x8a6a1c, lift: 0x5e5848 },
  pyromancer: { suit: 0x2a100d, plate: 0xc8201a, light: 0xee4a2c, trim: 0xff7a1a, dark: 0x180806, lift: 0x581408 },
  chrono: { suit: 0x0b0a12, plate: 0x1f1b30, light: 0x40386a, trim: 0x9a5cff, dark: 0x050409, lift: 0x30206a },
};

const COMMANDER_ACCENTS: Record<CommanderId, number> = {
  blight: 0xa3ee65,
  vanguard: 0x38b6ff,
  paladin: 0xffd447,
  pyromancer: 0xff6a2b,
  chrono: 0xb47aff,
};

let commanderBlobGeo: THREE.BufferGeometry | null = null;
let commanderBlobMat: THREE.MeshBasicMaterial | null = null;

/**
 * The squad's leader. Everything faces -Z (down the bridge) and the chase camera looks from behind
 * and above, so each commander is told apart by what shows from there: crest, cape, halo, staff,
 * rail-carbine. Built in trooper proportions; the engine scales the root to ~1.42x a trooper.
 */
export function buildCommanderModel(id: CommanderId): CommanderVisual {
  const c = COMMANDER_PALETTES[id] ?? COMMANDER_PALETTES.vanguard;
  const b = new Sculpt();
  const g = new Sculpt();
  const spark = new THREE.Vector3();
  sculptCommanderFrame(b, c);

  if (id === 'blight') {
    b.ball(0.16, 0, 1.00, 0, c.plate).box(0.2, 0.13, 0.13, 0, 0.94, -0.14, c.dark);
    for (const side of [-1, 1]) {
      g.ball(0.05, side * 0.074, 1.02, -0.129, 0xbaff61);
      b.cyl(0.073, 0.073, 0.37, 8, side * 0.135, 0.73, 0.205, c.trim);
      g.ball(0.055, side * 0.135, 0.95, 0.205, 0xa3ee65);
    }
    b.cyl(0.044, 0.044, 0.63, 8, 0.24, 0.60, -0.23, c.dark, Math.PI / 2);
    g.ball(0.059, 0.24, 0.60, -0.54, 0xd0ff81);
    spark.set(0.24, 0.60, -0.54);
  } else if (id === 'paladin') {
    const holy = 0xfff3b0;
    // Great helm with a gold cross ridge, and a halo the camera reads from above
    b.cyl(0.125, 0.14, 0.22, 8, 0, 0.98, 0, c.plate)
      .cyl(0.15, 0.15, 0.035, 8, 0, 0.9, 0, c.trim)
      .box(0.04, 0.2, 0.03, 0, 0.98, -0.137, c.trim)
      .box(0.045, 0.05, 0.27, 0, 1.105, 0, c.trim);
    g.box(0.17, 0.03, 0.035, 0, 0.99, -0.14, holy).ring(0.16, 0.02, 0, 1.22, 0, 0xffe680);
    // White cape with a gold hem and shoulder clasp
    b.box(0.36, 0.5, 0.03, 0, 0.6, 0.2, 0xf6f2e6, 0.22)
      .box(0.37, 0.05, 0.035, 0, 0.36, 0.255, c.trim, 0.22)
      .box(0.4, 0.04, 0.06, 0, 0.865, 0.13, c.trim);
    // Kite shield strapped to the left arm: stepped point, gold rim, glowing cross
    b.box(0.09, 0.09, 0.2, -0.27, 0.62, -0.06, c.light)
      .box(0.05, 0.42, 0.34, -0.36, 0.66, -0.06, c.plate)
      .box(0.05, 0.14, 0.22, -0.36, 0.39, -0.06, c.plate)
      .box(0.05, 0.08, 0.1, -0.36, 0.29, -0.06, c.plate)
      .box(0.06, 0.04, 0.36, -0.36, 0.885, -0.06, c.trim);
    g.box(0.02, 0.28, 0.05, -0.393, 0.65, -0.06, holy).box(0.02, 0.05, 0.22, -0.393, 0.72, -0.06, holy);
    // Blade of light raised in the right hand
    b.box(0.09, 0.2, 0.09, 0.26, 0.78, -0.08, c.light, -0.5).box(0.16, 0.035, 0.05, 0.265, 0.9, -0.125, c.trim, -0.35);
    g.box(0.035, 0.5, 0.06, 0.27, 1.13, -0.21, 0xfff0a8, -0.35);
    spark.set(0.27, 1.34, -0.29);
  } else if (id === 'pyromancer') {
    const ember = 0xffb030;
    // Deep hood over a dark helm: two burning eyes, spiked ember mantle
    b.cyl(0.11, 0.135, 0.18, 8, 0, 0.965, 0, 0x3a1512)
      .cone(0.19, 0.36, 6, 0, 1.07, 0.04, c.plate, 0.3)
      .cyl(0.165, 0.17, 0.05, 8, 0, 0.9, 0, c.trim)
      .cone(0.07, 0.2, 4, 0.28, 0.95, 0, c.trim, 0, -0.5)
      .cone(0.07, 0.2, 4, -0.28, 0.95, 0, c.trim, 0, 0.5);
    g.box(0.15, 0.035, 0.035, 0, 0.965, -0.127, ember).ball(0.045, 0, 0.76, -0.16, ember);
    // Long battle coat with a smouldering hem, crimson tabard in front
    b.box(0.34, 0.52, 0.03, 0, 0.58, 0.2, c.plate, 0.2).box(0.16, 0.3, 0.03, 0, 0.5, -0.135, c.light, -0.1);
    g.box(0.34, 0.04, 0.035, 0, 0.335, 0.252, 0xff8a20, 0.2);
    // Fire staff: tall shaft, claw prongs, burning orb and a flame licking above it
    b.box(0.09, 0.09, 0.2, 0.27, 0.66, -0.1, c.light)
      .cyl(0.02, 0.02, 1.15, 6, 0.31, 0.72, -0.12, 0x2a1a12)
      .cone(0.03, 0.15, 4, 0.26, 1.35, -0.12, c.trim, 0, 0.4)
      .cone(0.03, 0.15, 4, 0.36, 1.35, -0.12, c.trim, 0, -0.4);
    g.ball(0.09, 0.31, 1.39, -0.12, ember).cone(0.06, 0.2, 6, 0.31, 1.55, -0.12, 0xff6a1a);
    // Left hand cups a second flame
    b.box(0.09, 0.09, 0.24, -0.2, 0.68, -0.16, c.light, 0, -0.3);
    g.ball(0.05, -0.15, 0.7, -0.32, 0xff8a20);
    spark.set(0.31, 1.5, -0.12);
  } else if (id === 'chrono') {
    const cyan = 0x7dffea;
    const violet = 0xb47aff;
    // Sleek helm, swept fin, wide wrap-around visor
    b.cyl(0.1, 0.135, 0.21, 8, 0, 0.975, 0, c.plate).box(0.03, 0.12, 0.22, 0, 1.07, 0.09, c.trim, 0.5);
    g.box(0.22, 0.065, 0.05, 0, 0.975, -0.115, cyan)
      .box(0.02, 0.04, 0.12, 0.125, 0.975, -0.04, violet)
      .box(0.02, 0.04, 0.12, -0.125, 0.975, -0.04, violet);
    // Phase pack: lit spine, twin vents and a tilted chrono ring behind the shoulders
    b.box(0.22, 0.2, 0.09, 0, 0.74, 0.165, c.light);
    g.box(0.04, 0.3, 0.02, 0, 0.7, 0.215, violet)
      .box(0.06, 0.1, 0.02, 0.085, 0.76, 0.215, cyan)
      .box(0.06, 0.1, 0.02, -0.085, 0.76, 0.215, cyan)
      .ring(0.21, 0.016, 0, 0.92, 0.17, violet, 0.5);
    // Long energy rail-carbine: twin rails with a glowing core between them
    b.box(0.09, 0.09, 0.2, 0.17, 0.62, -0.08, c.light, 0, 0.5)
      .box(0.09, 0.09, 0.3, -0.11, 0.64, -0.24, c.light, 0, -0.6)
      .box(0.05, 0.085, 0.16, 0.07, 0.645, 0.1, c.dark)
      .box(0.07, 0.1, 0.32, 0.06, 0.65, -0.12, c.plate)
      .box(0.035, 0.04, 0.14, 0.06, 0.725, -0.14, c.trim)
      .box(0.03, 0.03, 0.72, 0.06, 0.687, -0.6, 0x2a2640)
      .box(0.03, 0.03, 0.72, 0.06, 0.623, -0.6, 0x2a2640);
    g.box(0.02, 0.024, 0.7, 0.06, 0.655, -0.6, violet).box(0.05, 0.09, 0.03, 0.06, 0.655, -0.97, cyan);
    spark.set(0.06, 0.655, -1.0);
  } else {
    const cyan = 0x7fe9ff;
    // Faceted captain's helm with a tall gold crest
    b.cyl(0.115, 0.145, 0.2, 8, 0, 0.975, 0, c.plate)
      .cyl(0.152, 0.152, 0.04, 8, 0, 0.895, 0, c.trim)
      .box(0.055, 0.16, 0.32, 0, 1.12, 0.02, c.trim)
      .box(0.035, 0.07, 0.28, 0, 1.225, 0.03, 0xfff0a0);
    g.box(0.2, 0.05, 0.04, 0, 0.965, -0.125, cyan).box(0.08, 0.08, 0.02, 0, 0.745, -0.16, cyan);
    // Tactical pack, squad beacon, command antenna and a gold-hemmed half cape
    b.box(0.25, 0.24, 0.12, 0, 0.72, 0.185, c.dark)
      .box(0.27, 0.05, 0.13, 0, 0.83, 0.185, c.trim)
      .box(0.015, 0.3, 0.015, 0.1, 0.99, 0.2, 0x8fa4c0)
      .box(0.2, 0.34, 0.025, -0.13, 0.6, 0.27, 0x2456b0, 0.2)
      .box(0.2, 0.04, 0.03, -0.13, 0.44, 0.305, c.trim, 0.2);
    g.box(0.09, 0.09, 0.02, 0, 0.72, 0.25, cyan).box(0.035, 0.035, 0.035, 0.1, 1.15, 0.2, cyan);
    // Heavy command rifle with a gold shroud
    b.box(0.09, 0.09, 0.21, 0.17, 0.615, -0.1, c.light, 0, 0.6)
      .box(0.09, 0.09, 0.25, -0.12, 0.64, -0.2, c.light, 0, -0.75)
      .box(0.06, 0.1, 0.17, 0.05, 0.64, 0.02, 0x232a35)
      .box(0.075, 0.11, 0.24, 0.03, 0.645, -0.17, 0x39424f)
      .box(0.065, 0.075, 0.14, 0.03, 0.645, -0.33, c.trim)
      .box(0.04, 0.04, 0.3, 0.03, 0.655, -0.43, 0xaab7c8);
    g.box(0.05, 0.05, 0.04, 0.03, 0.655, -0.59, cyan);
    spark.set(0.03, 0.655, -0.62);
  }

  const armorMat = lit({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.2,
    emissive: c.lift,
    emissiveIntensity: 0.55,
  });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  const root = new THREE.Group();
  if (!commanderBlobGeo || !commanderBlobMat) {
    commanderBlobGeo = new THREE.CircleGeometry(0.34, 14);
    commanderBlobGeo.rotateX(-Math.PI / 2);
    commanderBlobGeo.userData.shared = true;
    commanderBlobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });
    commanderBlobMat.userData.shared = true;
  }
  const blob = new THREE.Mesh(commanderBlobGeo, commanderBlobMat);
  blob.position.y = 0.03;
  blob.renderOrder = 1;
  root.add(blob);

  const torso = new THREE.Group();
  torso.add(new THREE.Mesh(b.build(), armorMat), new THREE.Mesh(g.build(), glowMat));
  root.add(torso);

  const legGeo = sculptCommanderLeg(c);
  const leftLeg = new THREE.Mesh(legGeo, armorMat);
  leftLeg.position.set(-COMMANDER_LEG_X, COMMANDER_HIP_Y, 0);
  const rightLeg = new THREE.Mesh(legGeo, armorMat);
  rightLeg.position.set(COMMANDER_LEG_X, COMMANDER_HIP_Y, 0);
  root.add(leftLeg, rightLeg);

  return { id, root, torso, leftLeg, rightLeg, armorMat, glowMat, accent: COMMANDER_ACCENTS[id] ?? 0x38b6ff, spark };
}

// ---------------------------------------------------------------------------
export function buildCommanderBoss(id: CommanderId, hp: number, scale: number): KnightVisual {
  const hero = buildCommanderModel(id);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(hero.root);
  hero.root.scale.setScalar(3.5 * scale);
  hero.root.rotation.y = Math.PI;
  const hpBar = createHpBarSprite(hp, hp);
  hpBar.sprite.position.y = 5.4 * scale;
  hpBar.sprite.scale.set(3.6 * scale, 0.7 * scale, 1);
  root.add(hpBar.sprite);
  const legJoint = (leg: THREE.Mesh) => {
    const joint = new THREE.Group();
    joint.position.copy(leg.position);
    leg.position.set(0, 0, 0);
    hero.root.add(joint);
    joint.add(leg);
    return joint;
  };
  return {root, body, torso: hero.torso, leftArm: new THREE.Group(), rightArm: new THREE.Group(),
    leftLeg: legJoint(hero.leftLeg), rightLeg: legJoint(hero.rightLeg),
    ...buildSlamTelegraph(root, scale), shieldAura: buildShieldAura(root, scale), hpBar,
    flashMaterials: [hero.armorMat], bodyColor: hero.accent, baseEmissive: hero.armorMat.emissive.getHex(),
    baseEmissiveIntensity: hero.armorMat.emissiveIntensity, towerShield: null, rushArrow: null, castOrb: null};
}

// Biome terrain zones: lava fissures and airborne spore blooms, pooled by the engine
// ---------------------------------------------------------------------------

export type TerrainZoneKind = 'lava' | 'bloom';

export interface TerrainZoneVisual {
  /** Unit quad lying on the deck: scale X = width, Z = length. */
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  setKind: (kind: TerrainZoneKind) => void;
}

const zoneTextures = new Map<TerrainZoneKind, THREE.CanvasTexture>();
let zoneGeo: THREE.BufferGeometry | null = null;

function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Painted once per kind and shared by every zone of that kind for the whole session. */
function getZoneTexture(kind: TerrainZoneKind): THREE.CanvasTexture {
  const cached = zoneTextures.get(kind);
  if (cached) return cached;

  const W = 64;
  const H = 192;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  // Cheap repeatable noise so the decals look the same every session
  let seed = kind === 'lava' ? 29 : 47;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  if (kind === 'lava') {
    // Scorched band with a jagged molten crack running the full length of the lane
    const scorch = ctx.createLinearGradient(0, 0, W, 0);
    scorch.addColorStop(0, 'rgba(40, 6, 0, 0)');
    scorch.addColorStop(0.3, 'rgba(70, 14, 0, 0.6)');
    scorch.addColorStop(0.5, 'rgba(120, 30, 0, 0.78)');
    scorch.addColorStop(0.7, 'rgba(70, 14, 0, 0.6)');
    scorch.addColorStop(1, 'rgba(40, 6, 0, 0)');
    ctx.fillStyle = scorch;
    ctx.fillRect(0, 0, W, H);
    const pts: Array<[number, number]> = [];
    for (let y = -4; y <= H + 4; y += 12) pts.push([W / 2 + (rnd() - 0.5) * 30, y]);
    const strokeCrack = (width: number, style: string): void => {
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    strokeCrack(15, 'rgba(255, 70, 0, 0.45)');
    strokeCrack(8, 'rgba(255, 130, 20, 0.95)');
    strokeCrack(3.5, 'rgba(255, 226, 120, 1)');
    strokeCrack(1.2, 'rgba(255, 255, 240, 1)');
    // Side fractures
    for (let i = 1; i < pts.length - 1; i += 2) {
      const dir = i % 4 === 1 ? 1 : -1;
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(255, 150, 30, 0.9)';
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i][0] + dir * (9 + rnd() * 9), pts[i][1] + 5 + rnd() * 6);
      ctx.stroke();
    }
  } else {
    roundedPath(ctx, 3, 4, W - 6, H - 8, 16);
    const acid = ctx.createLinearGradient(0, 0, W, 0);
    acid.addColorStop(0, 'rgba(255, 170, 44, .78)');
    acid.addColorStop(.4, 'rgba(135, 80, 12, .64)');
    acid.addColorStop(1, 'rgba(255, 181, 51, .78)');
    ctx.fillStyle = acid;
    ctx.fill();
    ctx.strokeStyle = '#ffcb68';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 221, 121, .65)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.ellipse(10 + rnd() * (W - 20), 12 + rnd() * (H - 24), 2 + rnd() * 3, 1 + rnd() * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.shared = true;
  zoneTextures.set(kind, texture);
  return texture;
}

/** One reusable ground decal. The engine keeps a small pool and re-skins them per biome. */
export function buildTerrainZoneModel(): TerrainZoneVisual {
  if (!zoneGeo) {
    zoneGeo = new THREE.PlaneGeometry(1, 1);
    zoneGeo.rotateX(-Math.PI / 2);
    zoneGeo.userData.shared = true;
  }
  const mat = new THREE.MeshBasicMaterial({
    map: getZoneTexture('bloom'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(zoneGeo, mat);
  mesh.position.y = 0.03;
  mesh.visible = false;
  // Two translucent curtains give the cloud height without hiding enemies or their health bars.
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 96;
  cloudCanvas.height = 96;
  const ctx = cloudCanvas.getContext('2d')!;
  const veil = ctx.createRadialGradient(48, 55, 3, 48, 55, 44);
  veil.addColorStop(0, 'rgba(255, 182, 65, .26)');
  veil.addColorStop(.7, 'rgba(255, 162, 56, .15)');
  veil.addColorStop(1, 'rgba(255, 150, 54, 0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 11; i++) {
    const x = 17 + (i * 31) % 62, y = 27 + (i * 13) % 51;
    const haze = ctx.createRadialGradient(x, y, 0, x, y, 18);
    haze.addColorStop(0, 'rgba(255, 190, 83, .48)');
    haze.addColorStop(1, 'rgba(255, 154, 54, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(x - 18, y - 18, 36, 36);
    ctx.fillStyle = '#ffdf97';
    ctx.fillRect(x - 1, y - 7, 2, 3);
  }
  const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  const cloudMat = new THREE.MeshBasicMaterial({map: cloudTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false});
  const cloud = new THREE.Group();
  const curtain = new THREE.PlaneGeometry(1, 4.2);
  for (const z of [-.23, .18]) {
    const sheet = new THREE.Mesh(curtain, cloudMat);
    sheet.position.set(0, 2.0, z);
    cloud.add(sheet);
  }
  mesh.add(cloud);
  const setKind = (kind: TerrainZoneKind): void => {
    const texture = getZoneTexture(kind);
    cloud.visible = kind === 'bloom';
    if (mat.map !== texture) mat.map = texture;
    mat.color.setHex(0xffffff);
  };
  return { mesh, mat, setKind };
}

// ---------------------------------------------------------------------------
// Boss shield pylons (two are built once and reused for every shield phase)
// ---------------------------------------------------------------------------

export interface ShieldPylonVisual {
  root: THREE.Group;
  /** Floating power crystal: spins, and is where the link bolt to the boss starts. */
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  hpBar: HpBarSprite;
  crystalY: number;
}

export function buildShieldPylonModel(): ShieldPylonVisual {
  const root = new THREE.Group();

  // Plinth, column and four gold claws: one vertex-painted draw call
  const stand = new Sculpt()
    .cyl(0.52, 0.66, 0.36, 6, 0, 0.18, 0, 0x1c2430)
    .cyl(0.56, 0.56, 0.07, 6, 0, 0.385, 0, 0xffc83a)
    .cyl(0.17, 0.27, 1.45, 6, 0, 1.12, 0, 0x2a3446)
    .cyl(0.3, 0.2, 0.14, 6, 0, 1.9, 0, 0xffc83a)
    .box(0.07, 0.5, 0.1, 0.33, 2.14, 0, 0xd8a520, 0, 0, 0.35)
    .box(0.07, 0.5, 0.1, -0.33, 2.14, 0, 0xd8a520, 0, 0, -0.35)
    .box(0.1, 0.5, 0.07, 0, 2.14, 0.33, 0xd8a520, -0.35)
    .box(0.1, 0.5, 0.07, 0, 2.14, -0.33, 0xd8a520, 0.35)
    .build();
  const standMesh = new THREE.Mesh(
    stand,
    lit({ vertexColors: true, roughness: 0.4, metalness: 0.6, emissive: 0x0e2a3c, emissiveIntensity: 0.5 })
  );
  standMesh.castShadow = true;
  root.add(standMesh);
  addContactShadow(root, 1.0, 1.0);

  const crystalY = 2.55;
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x5ee6ff, toneMapped: false });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), glowMat);
  crystal.scale.set(1, 1.55, 1);
  crystal.position.y = crystalY;
  root.add(crystal);

  const ringGeo = new THREE.RingGeometry(1.05, 1.3, 26);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x5ee6ff,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.07;
  ring.renderOrder = 2;
  root.add(ring);

  const hpBar = createHpBarSprite(1, 1);
  hpBar.sprite.scale.set(2.3, 0.68, 1);
  hpBar.sprite.position.set(0, 3.75, 0);
  root.add(hpBar.sprite);

  root.visible = false;
  return { root, crystal, ring, glowMat, ringMat, hpBar, crystalY };
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    // Soldier geometry & horde materials are shared between armies: never free those here.
    // (Every THREE.Sprite shares one built-in quad: freeing it just forces a re-upload next frame.)
    if (mesh.geometry && !mesh.geometry.userData.shared && !(child as THREE.Sprite).isSprite) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        if (m.userData.shared) continue;
        const map = (m as { map?: THREE.Texture | null }).map;
        // Mystery-gate reel frames are shared between gates (freed by disposeMysteryFrameTextures)
        if (map && !map.userData.shared) map.dispose();
        m.dispose();
      }
    }
    // Releases the per-instance matrix buffer of retired hordes
    const inst = child as THREE.InstancedMesh;
    if (inst.isInstancedMesh) inst.dispose();
  });
}
