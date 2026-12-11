import * as THREE from 'three';
import { GAME_ASSET_BASE } from './assetBase';
import { QUALITY } from './perf';

/**
 * v2 blast sprites: camera-facing smoke puffs, flashes, sparks and muzzle flashes, plus scorch
 * decals lying on the deck, all drawn from one 4x2 atlas (Kenney "Smoke Particles" and
 * "Particle Pack", CC0). They layer on top of the existing debris chunks.
 *
 * Atlas tiles: 0-1 smoke puffs, 2 flash, 3 spark streak, 4 muzzle flash, 5-7 scorch marks.
 * Three instanced draws share the atlas: scorch and smoke use normal blending, glows are additive.
 */

const ATLAS_URL = `${GAME_ASSET_BASE}fx/fx-atlas.webp`;
const SMOKE_MAX = Math.max(48, Math.round(140 * Math.min(1, QUALITY.burstScale)));
const GLOW_MAX = Math.max(96, Math.round(240 * Math.min(1, QUALITY.burstScale)));
const SCORCH_MAX = QUALITY.mobile ? 24 : 48;
/** Scorch marks fade out over this many seconds. */
const SCORCH_LIFE = 7;

interface Sprite {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  rise: number;
  size0: number;
  size1: number;
  alpha: number;
  spin: number;
  rot: number;
  tile: number;
  color: THREE.Color;
  life: number;
  maxLife: number;
}

class SpriteLayer {
  readonly mesh: THREE.InstancedMesh;
  private sprites: Sprite[] = [];
  private cursor = 0;
  private tileAttr: THREE.InstancedBufferAttribute;
  private alphaAttr: THREE.InstancedBufferAttribute;

  /** Flat layers lie on the deck instead of facing the camera, and scroll with the bridge. */
  constructor(texture: THREE.Texture, max: number, additive: boolean, readonly flat = false) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.tileAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.alphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.tileAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTile', this.tileAttr);
    geo.setAttribute('aAlpha', this.alphaAttr);

    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: true,
    });
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aTile;\nattribute float aAlpha;\nvarying float vFxAlpha;'
        )
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * vec2(0.25, 0.5) + vec2(mod(aTile, 4.0) * 0.25, (1.0 - floor(aTile / 4.0)) * 0.5);\n#endif\nvFxAlpha = aAlpha;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFxAlpha;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFxAlpha;');
    };
    mat.customProgramCacheKey = () => (additive ? 'fx-glow' : 'fx-smoke');
    if (flat) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -2;
    }

    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = flat ? 2 : additive ? 6 : 5;
    this.mesh.count = 0;
    // Allocate the colour buffer up front.
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < max; i++) {
      this.mesh.setColorAt(i, white);
      this.sprites.push({
        active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 0, rise: 0,
        size0: 1, size1: 1, alpha: 1, spin: 0, rot: 0, tile: 0,
        color: new THREE.Color(), life: 0, maxLife: 1,
      });
    }
  }

  take(): Sprite | null {
    const n = this.sprites.length;
    for (let k = 0; k < n; k++) {
      const i = (this.cursor + k) % n;
      const s = this.sprites[i];
      if (!s.active) {
        this.cursor = (i + 1) % n;
        s.active = true;
        return s;
      }
    }
    return null;
  }

  reset(): void {
    for (const s of this.sprites) s.active = false;
    this.mesh.count = 0;
  }

  update(dt: number, camQuat: THREE.Quaternion, dummy: THREE.Object3D, spinQ: THREE.Quaternion, axis: THREE.Vector3, scroll = 0): void {
    let drawn = 0;
    const tiles = this.tileAttr.array as Float32Array;
    const alphas = this.alphaAttr.array as Float32Array;
    for (const s of this.sprites) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const damp = Math.max(0, 1 - s.drag * dt);
      s.vx *= damp;
      s.vz *= damp;
      s.vy = s.vy * damp + s.rise * dt;
      s.x += s.vx * dt;
      s.y = this.flat ? s.y : Math.max(0.1, s.y + s.vy * dt);
      s.z += s.vz * dt + (this.flat ? scroll : 0);
      s.rot += s.spin * dt;

      const t = 1 - s.life / s.maxLife; // 0 -> 1
      const ease = 1 - (1 - t) * (1 - t);
      const size = s.size0 + (s.size1 - s.size0) * ease;
      // Quick fade-in, long fade-out
      const fade = this.flat
        ? (t < 0.04 ? t / 0.04 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4)
        : t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;

      dummy.position.set(s.x, s.y, s.z);
      if (this.flat) dummy.quaternion.setFromEuler(FLAT_EULER.set(-Math.PI / 2, 0, s.rot));
      else dummy.quaternion.copy(camQuat).multiply(spinQ.setFromAxisAngle(axis, s.rot));
      dummy.scale.set(size, size, size);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(drawn, dummy.matrix);
      this.mesh.setColorAt(drawn, s.color);
      tiles[drawn] = s.tile;
      alphas[drawn] = s.alpha * Math.max(0, fade);
      drawn++;
    }
    this.mesh.count = drawn;
    if (drawn === 0) return;
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, drawn * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.clearUpdateRanges();
      this.mesh.instanceColor.addUpdateRange(0, drawn * 3);
      this.mesh.instanceColor.needsUpdate = true;
    }
    this.tileAttr.clearUpdateRanges();
    this.tileAttr.addUpdateRange(0, drawn);
    this.tileAttr.needsUpdate = true;
    this.alphaAttr.clearUpdateRanges();
    this.alphaAttr.addUpdateRange(0, drawn);
    this.alphaAttr.needsUpdate = true;
  }
}

const SMOKE_GREY = new THREE.Color(0x3a3734);
const FLAT_EULER = new THREE.Euler();
const MUZZLE_WARM = new THREE.Color(0xffd27a);
const BLACK = new THREE.Color(0, 0, 0);

export class FxSprites {
  readonly group = new THREE.Group();
  private smoke: SpriteLayer;
  private glow: SpriteLayer;
  private scorch: SpriteLayer;
  /** Half the deck width: scorch marks only land on the bridge. */
  private deckHalf = 4.5;
  private dummy = new THREE.Object3D();
  private spinQ = new THREE.Quaternion();
  private axis = new THREE.Vector3(0, 0, 1);
  private tint = new THREE.Color();

  constructor() {
    const texture = new THREE.TextureLoader().load(ATLAS_URL);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.smoke = new SpriteLayer(texture, SMOKE_MAX, false);
    this.glow = new SpriteLayer(texture, GLOW_MAX, true);
    this.scorch = new SpriteLayer(texture, SCORCH_MAX, false, true);
    this.group.add(this.scorch.mesh, this.smoke.mesh, this.glow.mesh);
  }

  /** Mirrors Engine.spawnBurst: `amount` is the debris count, `speed` the blast speed. */
  burst(x: number, y: number, z: number, color: number, amount: number, speed: number): void {
    const power = Math.min(1, amount / 26);
    this.tint.setHex(color);

    // Flash: one bright flare at the blast centre
    const flash = this.glow.take();
    if (flash) {
      this.place(flash, x, y + 0.15, z);
      flash.tile = 2;
      flash.color.copy(this.tint).lerp(WHITE, 0.35);
      flash.size0 = 0.5 + power * 0.9;
      flash.size1 = 1.1 + power * 1.8;
      flash.alpha = 0.75;
      flash.maxLife = flash.life = 0.14 + power * 0.14;
      flash.spin = 0;
      flash.rot = Math.random() * Math.PI;
    }

    // Sparks: a few streaks thrown outward
    const sparks = amount >= 4 ? Math.min(5, Math.round(1 + amount / 7)) : 0;
    for (let i = 0; i < sparks; i++) {
      const s = this.glow.take();
      if (!s) break;
      this.place(s, x, y + 0.1, z);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.5 + Math.random() * 0.6);
      s.vx = Math.cos(a) * spd;
      s.vz = Math.sin(a) * spd;
      s.vy = speed * (0.3 + Math.random() * 0.5);
      s.drag = 3.5;
      s.rise = -9;
      s.tile = 3;
      s.color.copy(this.tint).lerp(WHITE, 0.5);
      s.size0 = 0.35 + power * 0.4;
      s.size1 = 0.15;
      s.alpha = 1;
      s.maxLife = s.life = 0.22 + Math.random() * 0.18;
      s.spin = (Math.random() - 0.5) * 10;
      s.rot = Math.random() * Math.PI * 2;
    }

    // Scorch: big blasts near the deck leave a burn mark that scrolls away with the bridge
    if (amount >= 12 && y < 2.2 && Math.abs(x) < this.deckHalf - 0.4) {
      const mark = this.scorch.take();
      if (mark) {
        this.place(mark, x, 0.035, z);
        mark.tile = 5 + Math.floor(Math.random() * 3);
        mark.color.copy(BLACK);
        mark.size0 = mark.size1 = 1.4 + power * 2.2;
        mark.alpha = 0.55;
        mark.maxLife = mark.life = SCORCH_LIFE;
        mark.spin = 0;
        mark.rot = Math.random() * Math.PI * 2;
      }
    }

    // Smoke: lingering puffs for anything bigger than a bullet hit
    if (amount < 5) return;
    const puffs = Math.max(1, Math.round(Math.min(5, amount / 6) * Math.min(1, QUALITY.burstScale + 0.25)));
    for (let i = 0; i < puffs; i++) {
      const s = this.smoke.take();
      if (!s) break;
      this.place(s, x + (Math.random() - 0.5) * 0.8 * (0.5 + power), y + 0.2, z + (Math.random() - 0.5) * 0.8 * (0.5 + power));
      const a = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.2 * (0.4 + power);
      s.vx = Math.cos(a) * spd;
      s.vz = Math.sin(a) * spd;
      s.vy = 0.6 + Math.random() * 0.8;
      s.drag = 1.6;
      s.rise = 0.9;
      s.tile = Math.random() < 0.5 ? 0 : 1;
      s.color.copy(SMOKE_GREY).lerp(this.tint, 0.12 + Math.random() * 0.08);
      s.size0 = 0.7 + power * 0.9;
      s.size1 = 1.9 + power * 2.8 + Math.random() * 0.6;
      s.alpha = 0.42 + power * 0.2;
      s.maxLife = s.life = 0.75 + Math.random() * 0.5 + power * 0.5;
      s.spin = (Math.random() - 0.5) * 1.2;
      s.rot = Math.random() * Math.PI * 2;
    }
  }

  /** A rifle muzzle flash: tiny, bright and gone in a few frames. */
  muzzle(x: number, y: number, z: number, color?: number, big = false): void {
    const m = this.glow.take();
    if (!m) return;
    this.place(m, x, y, z - 0.25);
    m.tile = 4;
    if (color === undefined) m.color.copy(MUZZLE_WARM);
    else m.color.setHex(color).lerp(WHITE, 0.4);
    m.size0 = big ? 0.9 : 0.55 + Math.random() * 0.15;
    m.size1 = m.size0 * 1.15;
    m.alpha = 0.95;
    m.maxLife = m.life = big ? 0.09 : 0.055;
    m.spin = 0;
    m.rot = (Math.random() - 0.5) * 0.3;
  }

  /** `scroll` is how far the bridge moved toward the camera this frame (scorch marks ride along). */
  update(dt: number, camera: THREE.Camera, scroll = 0, deckHalf = this.deckHalf): void {
    this.deckHalf = deckHalf;
    this.scorch.update(dt, camera.quaternion, this.dummy, this.spinQ, this.axis, scroll);
    this.smoke.update(dt, camera.quaternion, this.dummy, this.spinQ, this.axis);
    this.glow.update(dt, camera.quaternion, this.dummy, this.spinQ, this.axis);
  }

  reset(): void {
    this.scorch.reset();
    this.smoke.reset();
    this.glow.reset();
  }

  private place(s: Sprite, x: number, y: number, z: number): void {
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.drag = 0;
    s.rise = 0;
  }
}

const WHITE = new THREE.Color(1, 1, 1);
