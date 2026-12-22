import * as THREE from 'three';
import { GAME_ASSET_BASE } from './assetBase';
import { uploadFirst } from './partialUpload';
import { QUALITY } from './perf';

/**
 * v2 blast sprites: camera-facing smoke puffs, flashes, sparks and muzzle flashes, plus scorch
 * decals lying on the deck, all drawn from one 4x2 atlas (Kenney "Smoke Particles" and
 * "Particle Pack", CC0). They layer on top of the existing debris chunks.
 *
 * Atlas tiles: 0-1 smoke puffs, 2 flash, 3 spark streak, 4 muzzle flash, 5-7 scorch marks.
 * Tiles 8 (soft round light) and 9 (hot streak, head at the top) are drawn by the shader.
 * Three instanced draws share the atlas: scorch and smoke use normal blending. Glows add light, and
 * their sparks also cover a little of what is behind them, or they would vanish on the frost deck.
 */
const TILE_FLASH = 2;
const TILE_MUZZLE = 4;
const TILE_LIGHT = 8;
const TILE_STREAK = 9;

const ATLAS_URL = `${GAME_ASSET_BASE}fx/fx-atlas.webp`;
const SMOKE_MAX = Math.max(48, Math.round(140 * Math.min(1, QUALITY.burstScale)));
const GLOW_MAX = Math.max(96, Math.round(240 * Math.min(1, QUALITY.burstScale)));
const SCORCH_MAX = QUALITY.mobile ? 24 : 48;
/** Scorch marks fade out over this many seconds. */
const SCORCH_LIFE = 7;

/** What a round struck: decides the shape and colour of the hit. */
export type ImpactSurface = 'armor' | 'shield' | 'raider' | 'cache' | 'stone' | 'power' | 'gate';

/** How a sprite is turned: facing the camera, facing it but stretched along its flight, or lying on the deck. */
const FACE = 0;
const AIM = 1;
const LIE = 2;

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
  /** Length relative to width: streaks are long and thin. */
  aspect: number;
  turn: number;
  color: THREE.Color;
  /** Colour at the end of its life (fire cools into smoke). */
  cool: THREE.Color;
  life: number;
  maxLife: number;
}

/**
 * The instance being written: x, y, z, cos, sin, width, length, alpha, r, g, b. Passing eleven fractions
 * as arguments made the JS engine box each one, several kilobytes of garbage per frame in a firefight.
 */
const QUAD = new Float64Array(11);

class SpriteLayer {
  readonly mesh: THREE.InstancedMesh;
  private sprites: Sprite[] = [];
  private cursor = 0;
  private drawn = 0;
  private basis: number[] = [];
  private tileAttr: THREE.InstancedBufferAttribute;
  private alphaAttr: THREE.InstancedBufferAttribute;

  /** Flat layers lie on the deck instead of facing the camera, and scroll with the bridge. */
  constructor(texture: THREE.Texture, max: number, private readonly additive: boolean, readonly flat = false) {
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
      // Fog would tint added light with the sky colour, so glows skip it
      fog: !additive,
    });
    if (additive) {
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.OneFactor;
      mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    }
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aTile;\nattribute float aAlpha;\nvarying float vFxAlpha;\nvarying vec4 vFx;'
        )
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
          vFx = vec4(position.xy * 2.0, aTile, (instanceMatrix * vec4(position, 0.0)).y / length(instanceMatrix[0].xyz));
          #ifdef USE_MAP
          vMapUv = vMapUv * vec2(0.25, 0.5) + vec2(mod(aTile, 4.0) * 0.25, (1.0 - floor(aTile / 4.0)) * 0.5);
          #endif
          vFxAlpha = aAlpha;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFxAlpha;\nvarying vec4 vFx;')
        .replace('#include <map_fragment>', additive
          ? `#include <map_fragment>
          float fxCover = 0.25;
          if (vFx.z > 8.5) {
            float k = vFx.y * 0.5 + 0.5;
            float edge = 1.0 - abs(vFx.x) / mix(0.25, 1.0, k * k);
            diffuseColor = vec4(mix(diffuse, vec3(1.0), smoothstep(0.35, 0.9, edge) * k), opacity * smoothstep(0.0, 0.6, edge) * k * smoothstep(1.0, 0.86, k));
            fxCover = 0.85;
          } else if (vFx.z > 7.5) {
            float r = max(0.0, 1.0 - dot(vFx.xy, vFx.xy));
            diffuseColor = vec4(diffuse, opacity * r * r);
            fxCover = 0.0;
          }
          diffuseColor.a *= vFxAlpha;
          if (diffuseColor.a < 0.01) discard;`
          : `#include <map_fragment>
          diffuseColor.a *= vFxAlpha;
          if (diffuseColor.a < 0.01) discard;
          // Puffs are lit from above, which gives the flat texture some volume
          diffuseColor.rgb *= 0.86 + 0.6 * vFx.w;`);
      if (additive) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <premultiplied_alpha_fragment>',
          'gl_FragColor = vec4(gl_FragColor.rgb * gl_FragColor.a, gl_FragColor.a * fxCover);'
        );
      }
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
        size0: 1, size1: 1, alpha: 1, spin: 0, rot: 0, tile: 0, aspect: 1, turn: FACE,
        color: new THREE.Color(), cool: new THREE.Color(), life: 0, maxLife: 1,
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

  /** `scroll` carries every sprite with the bridge: a blast stays where it happened. */
  update(dt: number, camBasis: number[], scroll: number): void {
    this.drawn = 0;
    this.basis = camBasis;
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
      if (s.turn !== LIE) s.y = Math.max(0.1, s.y + s.vy * dt);
      s.z += s.vz * dt + scroll;
      s.rot += s.spin * dt;

      const t = 1 - s.life / s.maxLife; // 0 -> 1
      const ease = 1 - (1 - t) * (1 - t);
      const size = s.size0 + (s.size1 - s.size0) * ease;
      // Smoke swells in, light is brightest at once; both fade out over the rest of their life
      const fade = this.flat
        ? (t < 0.04 ? t / 0.04 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4)
        : this.additive ? 1 - t * t : t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;

      let c = Math.cos(s.rot);
      let sn = Math.sin(s.rot);
      let length = size * s.aspect;
      if (s.turn === AIM) {
        // Point the streak along its velocity as the camera sees it
        const across = s.vx * camBasis[0] + s.vy * camBasis[1] + s.vz * camBasis[2];
        const up = s.vx * camBasis[4] + s.vy * camBasis[5] + s.vz * camBasis[6];
        const seen = Math.sqrt(across * across + up * up) || 1;
        sn = -across / seen;
        c = up / seen;
        length = Math.max(size, length * Math.min(1, (seen / (Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz) || 1)) * 1.2));
      }
      // Fire holds its heat for a moment, then cools quickly
      const cool = Math.min(1, t * t * 2.4);
      const q = QUAD;
      q[0] = s.x; q[1] = s.y; q[2] = s.z;
      q[3] = c; q[4] = sn; q[5] = size; q[6] = length;
      q[7] = s.alpha * Math.max(0, fade);
      q[8] = s.color.r + (s.cool.r - s.color.r) * cool;
      q[9] = s.color.g + (s.cool.g - s.color.g) * cool;
      q[10] = s.color.b + (s.cool.b - s.color.b) * cool;
      this.write(s.turn === LIE, s.tile);
    }
  }

  /** Writes the instance described by QUAD. Also used directly for lights that are not pooled sprites. */
  write(lie: boolean, tile: number): void {
    if (this.drawn >= this.sprites.length) return;
    const q = QUAD;
    const c = q[3], sn = q[4], width = q[5], length = q[6];
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const col = this.mesh.instanceColor!.array as Float32Array;
    const e = this.basis;
    const o = this.drawn * 16;
    const cw = c * width, sw = sn * width, cl = c * length, sl = sn * length;
    if (lie) {
      // Plane rotated -PI/2 around X, then turned around its own normal
      m[o] = cw;      m[o + 1] = 0;     m[o + 2] = -sw;  m[o + 3] = 0;
      m[o + 4] = -sl; m[o + 5] = 0;     m[o + 6] = -cl;  m[o + 7] = 0;
      m[o + 8] = 0;   m[o + 9] = width; m[o + 10] = 0;   m[o + 11] = 0;
    } else {
      // Billboard aligned to the camera basis, turned around the view axis
      m[o] = e[0] * cw + e[4] * sw;      m[o + 1] = e[1] * cw + e[5] * sw;  m[o + 2] = e[2] * cw + e[6] * sw;   m[o + 3] = 0;
      m[o + 4] = -e[0] * sl + e[4] * cl; m[o + 5] = -e[1] * sl + e[5] * cl; m[o + 6] = -e[2] * sl + e[6] * cl;  m[o + 7] = 0;
      m[o + 8] = e[8] * width;           m[o + 9] = e[9] * width;           m[o + 10] = e[10] * width;          m[o + 11] = 0;
    }
    m[o + 12] = q[0]; m[o + 13] = q[1]; m[o + 14] = q[2]; m[o + 15] = 1;
    const co = this.drawn * 3;
    col[co] = q[8]; col[co + 1] = q[9]; col[co + 2] = q[10];
    (this.tileAttr.array as Float32Array)[this.drawn] = tile;
    (this.alphaAttr.array as Float32Array)[this.drawn] = q[7];
    this.drawn++;
  }

  commit(): void {
    const drawn = this.drawn;
    this.mesh.count = drawn;
    if (drawn === 0) return;
    uploadFirst(this.mesh.instanceMatrix, drawn * 16);
    uploadFirst(this.mesh.instanceColor!, drawn * 3);
    uploadFirst(this.tileAttr, drawn);
    uploadFirst(this.alphaAttr, drawn);
  }
}

const WHITE = new THREE.Color(1, 1, 1);
const BLACK = new THREE.Color(0, 0, 0);
const SMOKE_GREY = new THREE.Color(0x3a3734);
const SMOKE_DARK = new THREE.Color(0x1d1a19);
const MUZZLE_WARM = new THREE.Color(0xffd27a);
const FIRE = new THREE.Color(0xff8a1e);
const FIRE_HOT = new THREE.Color(0xffd968);

interface ImpactStyle {
  color: THREE.Color;
  sparks: number;
  speed: number;
  /** Sideways scatter relative to the bounce back toward the squad. */
  spread: number;
  flash: number;
  dust: number;
}
const impact = (color: number, sparks: number, speed: number, spread: number, flash: number, dust: number): ImpactStyle =>
  ({ color: new THREE.Color(color), sparks, speed, spread, flash, dust });

/** Plate rings: long bright sparks thrown straight back. Raiders do not: a dull red puff, barely a spark. */
const IMPACTS: Record<ImpactSurface, ImpactStyle> = {
  armor: impact(0xffb640, 3, 9, 0.75, 0.85, 0),
  shield: impact(0xd6e6ff, 4, 10, 1.5, 0.85, 0),
  raider: impact(0xff5a38, 1, 5, 1, 0.45, 0.6),
  cache: impact(0xffa02e, 3, 7, 1, 0.7, 0.15),
  stone: impact(0xffc98a, 1, 5, 1.2, 0.4, 0.8),
  power: impact(0x7fe9ff, 3, 8, 1.3, 0.7, 0),
  // Kept tiny: it lands on the gate's number
  gate: impact(0x7fe9ff, 1, 6, 1, 0.3, 0),
};

/** Seconds for the light of the squad's rifles to die down once the shooting stops. */
const MUZZLE_LIGHT_FADE = 0.09;

export class FxSprites {
  readonly group = new THREE.Group();
  private smoke: SpriteLayer;
  private glow: SpriteLayer;
  private scorch: SpriteLayer;
  /** Half the deck width: scorch marks only land on the bridge. */
  private deckHalf = 4.5;
  private tint = new THREE.Color();
  private camMat = new THREE.Matrix4();
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** Firelight the rifles throw on the deck and the front rank. */
  private light = 0;
  private lightX = 0;
  private lightZ = 0;
  private lightColor = new THREE.Color();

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
    this.flash(x, y + 0.15, z, this.tint, 0.55 + power * 0.9, 0.75, 0.1 + power * 0.1);
    if (amount >= 4) this.sparks(x, y + 0.1, z, this.tint, Math.min(5, Math.round(1 + amount / 7)), speed, 0.8 + power * 0.5);

    // Big blasts near the deck leave a burn mark that scrolls away with the bridge
    if (amount >= 12 && y < 2.2) this.burn(x, z, 1.4 + power * 2.2);

    // Lingering puffs for anything bigger than a bullet hit
    if (amount < 5) return;
    const puffs = Math.max(1, Math.round(Math.min(5, amount / 6) * Math.min(1, QUALITY.burstScale + 0.25)));
    for (let i = 0; i < puffs; i++) {
      const reach = 0.4 * (0.5 + power);
      this.tint.setHex(color);
      const s = this.puff(x + jitter(reach), y + 0.2, z + jitter(reach), 0.7 + power * 0.9, 1.9 + power * 2.4, 0.75 + power * 0.4);
      if (!s) break;
      this.drift(s, 0.6 + power, 0.6 + Math.random() * 0.8);
      s.cool.copy(SMOKE_GREY).lerp(this.tint, 0.14);
      s.color.copy(s.cool).lerp(this.tint, 0.35);
      s.alpha = 0.4 + power * 0.2;
    }
  }

  /**
   * A round striking something. `dx`, `dz` is the direction it was flying (sparks bounce back along
   * it), `power` 0..1 the weight of the hit and `tint` the colour of the round, if it has its own.
   */
  impact(x: number, y: number, z: number, surface: ImpactSurface, dx: number, dz: number, power: number, tint?: number): void {
    const style = IMPACTS[surface];
    this.tint.copy(style.color);
    if (tint !== undefined) this.tint.lerp(MIX.setHex(tint), 0.55);

    this.flash(x, y, z, this.tint, style.flash * (0.6 + power * 0.7), 0.95, 0.07);
    const sparks = Math.round((style.sparks + power * 2) * Math.min(1, QUALITY.burstScale + 0.15));
    for (let i = 0; i < sparks; i++) {
      const s = this.spark(x, y, z, 0.075 + power * 0.03, 0.12 + Math.random() * 0.1);
      if (!s) break;
      const speed = style.speed * (0.6 + Math.random() * 0.7);
      const side = jitter(style.spread);
      s.vx = (-dx * 0.55 - dz * side) * speed;
      s.vz = (-dz * 0.55 + dx * side) * speed;
      s.vy = (0.25 + Math.random() * 0.6) * speed;
      s.rise = -22;
      s.color.copy(this.tint).lerp(WHITE, 0.25);
      s.cool.copy(this.tint);
    }
    if (Math.random() < style.dust) {
      const s = this.puff(x, y, z, 0.3, 0.95 + power * 0.5, 0.3);
      if (!s) return;
      this.drift(s, 0.8, 0.9);
      s.cool.copy(SMOKE_GREY).lerp(this.tint, 0.3);
      s.color.copy(this.tint).lerp(SMOKE_GREY, 0.35);
      s.alpha = 0.45;
    }
  }

  /**
   * An enemy, cache or keg blowing up: a white-hot flash, fire that cools into rising smoke, thrown
   * sparks and a burn mark. `size` is roughly the radius of the fireball in metres.
   */
  blast(x: number, y: number, z: number, color: number, size: number): void {
    const detail = Math.min(1, QUALITY.burstScale + 0.1);
    this.tint.setHex(color).lerp(FIRE, 0.5);
    this.flash(x, y, z, this.tint, 1.5 * size, 1, 0.13);
    // Firelight on the deck
    const pool = this.glow.take();
    if (pool) {
      this.place(pool, x, 0.08, z);
      pool.turn = LIE;
      pool.tile = TILE_LIGHT;
      pool.color.copy(FIRE);
      pool.cool.copy(FIRE);
      pool.size0 = 4.4 * size;
      pool.size1 = 3 * size;
      pool.alpha = 0.55;
      pool.maxLife = pool.life = 0.26;
    }
    this.sparks(x, y, z, this.tint, Math.round((5 + size * 2) * detail), 8 + size * 2.5, 1.5);
    this.burn(x, z, 1.5 + size * 1.3);

    const flames = Math.round((2 + size * 2) * detail);
    for (let i = 0; i < flames; i++) {
      const a = ((i + Math.random() * 0.6) / flames) * Math.PI * 2;
      const s = this.puff(x + Math.cos(a) * size * 0.35, y + jitter(0.3) * size, z + Math.sin(a) * size * 0.35, size * 0.65, size * (1.35 + Math.random() * 0.4), 0.5 + Math.random() * 0.2);
      if (!s) break;
      s.vx = Math.cos(a) * size * 3.4;
      s.vz = Math.sin(a) * size * 3.4;
      s.vy = 1 + Math.random() * 1.6;
      s.drag = 4;
      s.color.copy(FIRE_HOT).lerp(this.tint, Math.random() * 0.6);
      s.cool.copy(SMOKE_DARK).lerp(this.tint, 0.1);
      s.alpha = 0.92;
    }
    // Darker smoke climbing out of the fire
    const plume = Math.round((2 + size) * detail);
    for (let i = 0; i < plume; i++) {
      const s = this.puff(x + jitter(0.4) * size, y + 0.3 + i * 0.35 * size, z + jitter(0.4) * size, size * 0.55, size * 1.7, 0.8 + Math.random() * 0.35);
      if (!s) break;
      this.drift(s, 0.7, 1.9 + Math.random() * 1.2);
      s.color.copy(FIRE).lerp(SMOKE_DARK, 0.55);
      s.cool.copy(SMOKE_DARK).lerp(SMOKE_GREY, 0.5);
      s.alpha = 0.62;
    }
  }

  /** A rifle firing: a tongue of flame up the lane, a hot point at the barrel, and light on the deck. */
  muzzle(x: number, y: number, z: number, color?: number, big = false): void {
    if (color === undefined) this.tint.copy(MUZZLE_WARM);
    else this.tint.setHex(color);
    const size = big ? 0.95 : 0.5 + Math.random() * 0.18;
    const life = big ? 0.09 : 0.055;
    const m = this.glow.take();
    if (m) {
      // The flame's root sits near the bottom of its tile
      this.place(m, x, y + size * 0.42, z - size * 0.42);
      m.tile = TILE_MUZZLE;
      m.color.copy(this.tint).lerp(WHITE, 0.25);
      m.cool.copy(this.tint);
      m.size0 = size;
      m.size1 = size * 0.85;
      m.aspect = 1.5;
      m.alpha = 0.95;
      m.maxLife = m.life = life;
      m.rot = jitter(0.16);
    }
    const hot = this.glow.take();
    if (hot) {
      this.place(hot, x, y, z);
      hot.tile = TILE_LIGHT;
      hot.color.copy(this.tint).lerp(WHITE, 0.5);
      hot.cool.copy(this.tint);
      hot.size0 = size * 1.2;
      hot.size1 = size * 0.8;
      hot.alpha = 0.7;
      hot.maxLife = hot.life = life;
    }
    // The volley shares one light, eased toward whoever fired last
    this.lightX = this.light < 0.05 ? x : this.lightX + (x - this.lightX) * 0.3;
    this.lightZ = z;
    this.lightColor.copy(this.tint).lerp(FIRE, 0.35);
    this.light = Math.min(1, this.light + (big ? 0.9 : 0.55));
  }

  /** `scroll` is how far the bridge moved toward the camera this frame (every sprite rides along). */
  update(dt: number, camera: THREE.Camera, scroll = 0, deckHalf = this.deckHalf): void {
    this.deckHalf = deckHalf;
    const e = this.camMat.makeRotationFromQuaternion(camera.quaternion).elements;
    this.scorch.update(dt, e, scroll);
    this.smoke.update(dt, e, scroll);
    this.glow.update(dt, e, scroll);
    if (this.light > 0.02) {
      const c = this.lightColor;
      const q = QUAD;
      q[3] = 1; q[4] = 0;
      q[8] = c.r; q[9] = c.g; q[10] = c.b;
      q[0] = this.lightX; q[1] = 0.07; q[2] = this.lightZ - 1.5;
      q[5] = 3.8; q[6] = 4.6; q[7] = 0.26 * this.light;
      this.glow.write(true, TILE_LIGHT);
      // A second pool over the front rank's helmets stands in for light falling on the troopers
      q[1] = 1.35; q[2] = this.lightZ + 0.9;
      q[5] = 3; q[6] = 1.7; q[7] = 0.3 * this.light;
      this.glow.write(false, TILE_LIGHT);
      // Reduced motion: the light swells and fades instead of flickering with each volley
      this.light *= Math.exp(-dt / (this.calm.matches ? 0.5 : MUZZLE_LIGHT_FADE));
    }
    this.scorch.commit();
    this.smoke.commit();
    this.glow.commit();
  }

  reset(): void {
    this.light = 0;
    this.scorch.reset();
    this.smoke.reset();
    this.glow.reset();
  }

  /** One star-shaped flare over a softer bloom: gone within a few frames. */
  private flash(x: number, y: number, z: number, color: THREE.Color, size: number, alpha: number, life: number): void {
    const star = this.glow.take();
    if (star) {
      this.place(star, x, y, z);
      star.tile = TILE_FLASH;
      star.color.copy(color).lerp(WHITE, 0.55);
      star.cool.copy(color);
      star.size0 = size * 1.5;
      star.size1 = size * 1.9;
      star.alpha = alpha;
      star.maxLife = star.life = life;
      star.rot = Math.random() * Math.PI;
    }
    const bloom = this.glow.take();
    if (!bloom) return;
    this.place(bloom, x, y, z);
    bloom.tile = TILE_LIGHT;
    bloom.color.copy(color);
    bloom.cool.copy(color);
    bloom.size0 = size * 1.7;
    bloom.size1 = size * 2.3;
    bloom.alpha = alpha * 0.6;
    bloom.maxLife = bloom.life = life * 1.5;
  }

  /** Streaks thrown out in every direction. */
  private sparks(x: number, y: number, z: number, color: THREE.Color, count: number, speed: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const s = this.spark(x, y, z, 0.085 * size, 0.2 + Math.random() * 0.18);
      if (!s) return;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.6 + Math.random() * 0.7);
      s.vx = Math.cos(a) * spd;
      s.vz = Math.sin(a) * spd;
      s.vy = speed * (0.35 + Math.random() * 0.6);
      s.drag = 2;
      s.rise = -20;
      s.color.copy(color).lerp(WHITE, 0.4);
      s.cool.copy(color);
    }
  }

  private spark(x: number, y: number, z: number, width: number, life: number): Sprite | null {
    const s = this.glow.take();
    if (!s) return null;
    this.place(s, x, y, z);
    s.turn = AIM;
    s.tile = TILE_STREAK;
    s.size0 = width * 1.6;
    s.size1 = width * 0.7;
    s.aspect = 8;
    s.alpha = 1;
    s.maxLife = s.life = life;
    return s;
  }

  private puff(x: number, y: number, z: number, from: number, to: number, life: number): Sprite | null {
    const s = this.smoke.take();
    if (!s) return null;
    this.place(s, x, y, z);
    s.tile = Math.random() < 0.5 ? 0 : 1;
    s.size0 = from;
    s.size1 = to;
    s.maxLife = s.life = life;
    s.spin = jitter(0.6);
    s.rot = Math.random() * Math.PI * 2;
    return s;
  }

  private drift(s: Sprite, spread: number, lift: number): void {
    const a = Math.random() * Math.PI * 2;
    const spd = (0.4 + Math.random() * 0.8) * spread;
    s.vx = Math.cos(a) * spd;
    s.vz = Math.sin(a) * spd;
    s.vy = lift;
    s.drag = 1.6;
    s.rise = 0.9;
  }

  private burn(x: number, z: number, size: number): void {
    if (Math.abs(x) >= this.deckHalf - 0.4) return;
    const mark = this.scorch.take();
    if (!mark) return;
    this.place(mark, x, 0.035, z);
    mark.turn = LIE;
    mark.tile = 5 + Math.floor(Math.random() * 3);
    mark.color.copy(BLACK);
    mark.cool.copy(BLACK);
    mark.size0 = mark.size1 = size;
    mark.alpha = 0.55;
    mark.maxLife = mark.life = SCORCH_LIFE;
    mark.rot = Math.random() * Math.PI * 2;
  }

  /** Pooled sprites keep whatever their last owner set, so everything optional is cleared here. */
  private place(s: Sprite, x: number, y: number, z: number): void {
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.drag = 0;
    s.rise = 0;
    s.spin = 0;
    s.rot = 0;
    s.aspect = 1;
    s.turn = FACE;
  }
}

const MIX = new THREE.Color();
/** A random offset within ±`range`. */
const jitter = (range: number): number => (Math.random() * 2 - 1) * range;
