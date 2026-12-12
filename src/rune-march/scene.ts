import { castTime, casterWindow, lateInterrupt } from './combat.ts';
import { perfectWindow } from './diamondLesson.ts';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { Road, roomSky, type Room } from './rooms.ts';
import { isRaider, leapTime } from './raids.ts';
import {
  skyCutter,
  relicModel,
  beacon,
  bramble,
  frostSnare,
  mothWing,
  drake,
  companion,
  roleTint,
  trailModel,
  spiritModel,
  landmark,
  type Landmark,
} from './trailModels.ts';
import { echoes, type Role } from './expedition.ts';
import { weather, setWeather, weatherMaterial } from './weather.ts';
import { realmCreature, realmTotem } from './bestiary.ts';
import { worlds } from './worlds.ts';
import { heroes, type Hero } from './heroes.ts';
import * as T from 'three';
import { flameMaterial } from './fire.ts';
import { formation } from './battle.ts';
import type { Battle, Effect, Foe, Reward, Unit } from './battle.ts';
import { battlements, gateArt, gateFrame, painted, palettes } from './bridge.ts';
import { regalia } from './regalia.ts';
import atlasURL from '../../rune-march/art/regalia.webp?url';
import { Ward } from './ward.ts';
import { Captain } from './captain.ts';
import { stature } from './motion.ts';
import { leg, heroModel, monster, wing, spike, blade, lineShield, arrow, hammer } from './models.ts';

const halfPi = Math.PI / 2;
const ground = -halfPi;
const white = 0xffffff,
  blue = 0x54fafa,
  ice = 0x56caff,
  gold = 0xffbf3f;
const size: Record<Foe, number> = {
  redcap: 0.9,
  skimmer: 0.72,
  ironback: 1.09,
  native: 0.81,
  sovereign: 2.02,
  totem: 1.06,
  imp: 0.84,
  thief: 1.09,
  bat: 0.59,
  brute: 1.34,
  chest: 1.05,
  titan: 2.79,
  drake: 1.89,
  seer: 2.32,
};
const realmColors = worlds.map((w) => new T.Color(w.tint).getHex());
const temp = new T.Object3D();
const tint = new T.Color();
const plane = new T.PlaneGeometry();
const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const atlas = new T.TextureLoader().load(atlasURL);
atlas.colorSpace = T.SRGBColorSpace;
const companyPaint = regalia(paint.clone(), atlas);
const creaturePaint = regalia(paint.clone(), atlas, true);
const solid = new T.MeshBasicMaterial({ side: T.DoubleSide });
const light = new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false });
const halo = painted(64, 64, (c) => {
  const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#ffffffff');
  grad.addColorStop(0.18, '#ffffff96');
  grad.addColorStop(0.5, '#ffffff33');
  grad.addColorStop(1, '#ffffff00');
  c.fillStyle = grad;
  c.fillRect(0, 0, 64, 64);
});
const glow = new T.MeshBasicMaterial({
  map: halo,
  fog: false,
  blending: T.AdditiveBlending,
  transparent: true,
  depthWrite: false,
});
const shadow = new T.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, opacity: 0.88 });
// The hollow centre leaves faces, health bars and mirror glass visible.
// Bake the two states once. Even a group of casters shares a single draw per state.
function castFlare(late: boolean) {
  const map = painted(512, 256, (c) => {
    const edge = late ? '#ff8a0c' : '#a428ff';
    const flare = late ? '#ffea61' : '#ff7bff';
    const plume = new Path2D(
      'M189 209 L94 188 L125 177 L27 82 L119 123 L105 86 L156 147 L141 72 L181 138 L167 141 Z',
    );
    const core = new Path2D(
      'M182 201 L129 184 L148 180 L66 111 L134 141 L125 118 L162 164 L152 102 L173 135 L161 135 Z',
    );
    const spark = new Path2D('M102 28 Q107 57 128 61 Q107 65 102 93 Q97 65 76 61 Q97 57 102 28');
    for (let i = 0; i < 2; i++) {
      const fire = c.createLinearGradient(175, 204, 99, 72);
      fire.addColorStop(0, '#ffffff');
      fire.addColorStop(0.5, flare);
      fire.addColorStop(1, edge);
      c.shadowColor = edge;
      c.shadowBlur = 24;
      c.lineJoin = 'round';
      c.lineWidth = 13;
      c.strokeStyle = late ? '#723111' : '#360c5e';
      c.stroke(plume);
      c.fillStyle = fire;
      c.fill(plume);
      c.shadowBlur = 8;
      c.lineWidth = 4;
      c.strokeStyle = '#fff8eb';
      c.stroke(plume);
      c.fillStyle = '#fffef4';
      c.fill(core);
      if (late) c.fill(spark);
      c.translate(512, 0);
      c.scale(-1, 1);
    }
  });
  return new T.MeshBasicMaterial({ map, fog: false, transparent: true, depthWrite: false, depthTest: false });
}
const warning = painted(128, 256, (c) => {
  c.fillStyle = '#fa301953';
  c.fillRect(0, 0, 128, 256);
  c.fillStyle = '#ff6726';
  c.fillRect(0, 0, 4, 256);
  c.fillRect(124, 0, 4, 256);
});
const ring = painted(128, 128, (c) => {
  c.strokeStyle = '#fff';
  c.translate(64, 64);
  c.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(0, 0, 58, 0.128, Math.PI / 2 - 0.128);
    c.arc(0, 0, 55, Math.PI / 2 - 0.128, 0.128, true);
    c.fill();
    c.fill(new Path2D('M 48 0 L 57 -5 L 63 0 L 57 5 Z'));
    c.rotate(Math.PI / 2);
  }
});

function particle(name: string) {
  const material = glow.clone();
  // Kenney's sprites are luminance masks. Opaque black in an additive
  // texture still writes canvas alpha and hides the painted sky beneath.
  material.map = null;
  material.alphaMap = new T.TextureLoader().load('./effects/' + name + '.png');
  return material;
}

// One atlas and material for all six nonblank frames. Each batch holds
// simultaneous hits of the same age, with independent tint and scale.
const discharge = glow.clone();
discharge.map = new T.TextureLoader().load('./effects/discharge.webp');
function cell(index: number) {
  const g = plane.clone();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, ((index % 4) + uv.getX(i)) / 4, (1 - Math.floor(index / 4) + uv.getY(i)) / 2);
  }
  return g;
}

const beam = glow.clone();
beam.map = painted(64, 8, (c) => {
  const gradient = c.createLinearGradient(0, 0, 64, 0);
  for (const [x, a] of [
    [0, 0],
    [0.32, 0.3],
    [0.46, 0.9],
    [0.54, 0.9],
    [0.68, 0.3],
    [1, 0],
  ])
    gradient.addColorStop(x, 'rgba(255,255,255,' + a + ')');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 8);
});

function rigBatch(g: T.BufferGeometry, count: number) {
  if (g.hasAttribute('hinge'))
    g.setAttribute(
      'gait',
      new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage),
    );
  return g;
}

class Batch {
  mesh: T.InstancedMesh;
  constructor(scene: T.Scene, geometry: T.BufferGeometry, material: T.Material, capacity: number) {
    this.mesh = new T.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  put(x: number, y: number, z: number, w = 1, h = w, d = w, color = white, rx = 0, ry = 0, rz = 0) {
    const i = this.mesh.count;
    if (i >= this.mesh.instanceMatrix.count) return;
    temp.position.set(x, y, z);
    temp.rotation.set(rx, ry, rz);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    this.mesh.setMatrixAt(i, temp.matrix);
    this.mesh.setColorAt(i, tint.setHex(color));
    this.mesh.count++;
  }
  pose(stride: number, attack: number, hit: number) {
    const gait = this.mesh.geometry.getAttribute('gait');
    if (gait && this.mesh.count < gait.count) gait.setXYZ(this.mesh.count, stride, attack, hit);
  }
  flush() {
    const gait = this.mesh.geometry.getAttribute('gait');
    if (gait && this.mesh.count) gait.needsUpdate = true;
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

interface Spark {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  ttl: number;
  color: number;
  lifetime: number;
}
export class Battlefield {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(60, 1, 0.1, 110);
  private sun = new T.DirectionalLight(white, 2.04);
  private road = new Road();
  private deck = new T.Mesh(new T.PlaneGeometry(9.36, 56.16), this.road.material);
  private batches: Batch[] = [];
  private batch(geometry: T.BufferGeometry, material = paint as T.Material, max = 64) {
    const b = new Batch(this.scene, geometry, material, max);
    this.batches.push(b);
    return b;
  }
  // Color is baked into the props. Reuse the same meshes and material in
  // every world. The chest retains its original shape if a download fails.
  private prop(name: string, count: number, fallback = new T.BufferGeometry()) {
    const batch = this.batch(fallback, paint, count);
    new PLYLoader().load('./models/' + name + '.ply', (geometry) => {
      batch.mesh.geometry.dispose();
      batch.mesh.geometry = geometry;
    });
    return batch;
  }
  private treasure = this.prop('treasure', 24, monster('chest'));
  private hoard = this.prop('hoard', 12);
  private pillar = this.prop('sentinel', 12);
  private cask = this.prop('barrel', 12);
  private banner = this.prop('banner', 14);
  private rail = this.batch(battlements(0), paint, 7);
  private lastGrate?: { x: number; distance: number };
  private leader = new Captain();
  private sanctuary = new Ward(this.scene, false);
  private aegis = new Ward(this.scene, true);
  private shields = this.batch(lineShield(), paint, 6);
  private arrows = this.batch(arrow(), paint, 128);
  private hammers = this.batch(hammer(), paint, 128);
  private blades = this.batch(blade(), paint, 4);
  private casting = this.batch(plane, castFlare(false), 24);
  private lastChance = this.batch(plane, castFlare(true), 24);
  private sigil = this.batch(plane, particle('magic_03'), 24);
  private impacts = Array.from({ length: 6 }, (_, i) => this.batch(cell(i + 1), discharge, 32));
  private beams = this.batch(plane, beam, 320);
  private arc = this.batch(plane, particle('slash_02'), 8);
  private trace = this.batch(plane, particle('trace_02'), 128);
  private hero: Hero = 'mage';
  private costume = '';
  private stakes = this.batch(spike(), paint, 42);
  private coins = this.batch(new T.CylinderGeometry(0.32, 0.32, 0.135, 10), solid, 96);
  private aim = this.batch(
    plane,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false }),
    2,
  );
  private army = this.batch(heroModel(false), companyPaint, 60);
  private brazier = flameMaterial(true);
  private torches = this.batch(plane, this.brazier, 14);
  private fire = flameMaterial();
  private flames = this.batch(plane, this.fire, 4);
  private boots = this.batch(leg(), paint, 128);
  private wings = [this.batch(wing(-1)), this.batch(wing(1))];
  private monsters = new Map<Foe, Batch>();
  private landmarks = new Map<Landmark, Batch>();
  private specials = new Map<Role, Batch>();
  private mount = this.batch(drake('body'), paint, 1);
  private drakeWings = [this.batch(drake('left'), paint, 1), this.batch(drake('right'), paint, 1)];
  private egg = this.batch(drake('egg'), paint, 1);
  private halo = this.batch(new T.TorusGeometry(1, 0.074, 6, 32), solid, 2);
  private mothWings = [this.batch(mothWing(-1), paint, 1), this.batch(mothWing(1), paint, 1)];
  private bird = this.batch(companion('phoenix'), paint, 1);
  private deer = this.batch(companion('hart'), paint, 1);
  private plumage = this.batch(companion('feather'), paint, 2);
  private ghosts = [this.batch(spiritModel(false), paint, 5), this.batch(spiritModel(true), paint, 5)];
  private snares = this.batch(frostSnare(), paint, 6);
  private frame = gateFrame();
  private gates = new Map<string, Batch>();
  private shade = this.batch(plane, shadow, 128);
  private orb = this.batch(plane, glow, 240);
  private gem = this.batch(new T.OctahedronGeometry(0.5), solid, 128);
  private bar = this.batch(new T.BoxGeometry(), solid, 128);
  private spark = this.batch(new T.OctahedronGeometry(0.5), light, 400);
  private seal = this.batch(
    plane,
    new T.MeshBasicMaterial({ map: ring, transparent: true, depthWrite: false }),
    16,
  );
  private danger = this.batch(
    plane,
    new T.MeshBasicMaterial({ map: warning, transparent: true, depthWrite: false }),
    4,
  );
  private motes = weatherMaterial();
  private scenery = weatherMaterial();
  private drift = this.batch(plane, this.motes, 128);
  private flock = this.batch(plane, this.scenery, 16);
  private particles: Spark[] = [];
  private angle = 0;
  private realm = -1;
  private room?: Room;
  private vista?: HTMLElement;
  private enteredAt = 0;
  private shake = 0;
  private reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.casting.mesh.renderOrder = this.lastChance.mesh.renderOrder = 5;
    regalia(this.leader.mesh.material, atlas);
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.sun.position.set(-7, 10, -5);
    const rim = new T.DirectionalLight(0xc4eaff, 1.07);
    rim.position.set(5, 5, 4);
    this.deck.rotation.x = ground;
    this.deck.position.z = -19;
    this.scene.add(new T.HemisphereLight(0xfff3ff, 0xaaa7df, 1.43), rim, this.sun, this.deck, this.leader.mesh);
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    // Aim the optical centre at the party, leaving the lower quarter for the player's hand.
    const aspect = w / h;
    this.angle = T.MathUtils.clamp(1.42 - aspect * 1.16, 0.57, 1.03);
    const depth = 18;
    this.camera.position.set(0, depth * Math.sin(this.angle), depth * Math.cos(this.angle));
    this.camera.lookAt(0, 0, 0);
    this.camera.aspect = aspect;
    this.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(5.36 / (aspect * depth)));
    this.camera.updateProjectionMatrix();
    this.camera.projectionMatrix.elements[9] = 0.503 - T.MathUtils.clamp((800 - h) / 1300, 0, 0.12);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    // Blend the far paving into the painted valley at the same world
    // distance on a short phone and on a tall one.
    this.camera.updateMatrixWorld();
    const horizon = new T.Vector3(0, 0, -44).project(this.camera);
    this.renderer.domElement.style.setProperty('--horizon', 50 * (1 - horizon.y) + '%');
  }

  reset(b: Battle) {
    this.sanctuary.reset();
    this.aegis.reset();
    this.particles.length = 0;
    this.lastGrate = undefined;
    this.shake = 0;
    const realm = b.realm;
    const costume = JSON.stringify([b.hero, b.gear]);
    if (this.costume !== costume) {
      if (this.hero !== b.hero) {
        this.hero = b.hero;
        this.army.mesh.geometry.dispose();
        this.army.mesh.geometry = heroModel(false, b.hero);
      }
      this.costume = costume;
      this.leader.dress(b);
    }
    if (this.realm === realm) return;
    this.realm = realm;
    if (!this.reduceMotion) {
      setWeather(this.motes, realm, false);
      setWeather(this.scenery, realm, true);
    }
    // Reuse the three instanced batches across the atlas.
    for (const kind of ['native', 'sovereign', 'totem'] as const) {
      const batch = this.monsters.get(kind);
      if (!batch) continue;
      batch.mesh.geometry.dispose();
      batch.mesh.geometry = this.enemyGeometry(kind);
    }
    const p = palettes[realm];
    this.sun.color.set(p.light);
    this.scene.fog = new T.Fog(p.mist, 31, 54);
    this.rail.mesh.geometry.dispose();
    this.rail.mesh.geometry = battlements(realm);
    this.road.enter(this.room, p.stone);
  }

  private bridge(b: Battle) {
    const p = palettes[this.realm];
    const place = b.journey?.room;
    if (this.room !== place) {
      this.room = place;
      const valley = document.getElementById('valley')!;
      this.enteredAt = b.distance;
      this.vista = place ? roomSky(place) : undefined;
      valley.replaceChildren(...(this.vista ? [this.vista] : []));
      this.road.enter(place, p.stone);
      this.sun.color.set(
        place === 'village' ? 0xffad6e : place === 'spider' ? 0xff84d8 : place === 'vault' ? 0x81d9ff : p.light,
      );
      this.scene.fog = new T.Fog(
        place === 'village' ? 0xe58556 : place === 'spider' ? 0x400d4f : place === 'vault' ? 0x22145c : p.mist,
        place ? 26 : 31,
        place ? 48 : 54,
      );
    }
    if (this.vista && !this.reduceMotion) {
      const travel = Math.max(0, b.distance - this.enteredAt);
      this.vista.style.transform = 'translateY(' + -5.5 * Math.exp(-travel / 74) + '%)';
    }
    if (place === 'village' || place === 'vault' || place === 'spider') {
      let scenery = this.landmarks.get(place);
      if (!scenery) {
        scenery = this.batch(landmark(place), paint, 12);
        this.landmarks.set(place, scenery);
      }
      for (let j = 0; j < 5; j++)
        for (const side of [-1, 1]) {
          const z = (b.distance % 9.36) - 9.36 * j - 4.68;
          const x = side * (place === 'spider' ? 4.54 : place === 'vault' ? 6.23 : 4.92);
          if (place === 'vault') {
            this.pillar.put(side * 5.53, -0.53, z, 0.95, 1.16, 0.95, white, 0, -side * 0.38);
            this.hoard.put(side * 5.12, 0.08, z + 2.02, 1.31, 1.27, 1.31, 0xffd692, 0, side * 0.64);
            this.shade.put(side * 5.23, 0.079, z + 2, 3, 3.1, 1, 0x100829, ground);
            this.shade.put(side * 5.28, 0.08, z - 2.8, 3.6, 3.2, 1, 0x0d0518, ground);
            this.treasure.put(side * 5.33, 0.08, z - 2.8, 1.03, 1.03, 1.03, 0xffc46a, 0, -side * 0.56);
          } else if (place === 'village') {
            this.cask.put(side * 4.97, 0, z + 2.56, 0.72, 0.72, 0.72, white, 0, side * 0.38);
          }
          scenery.put(
            x,
            -0.14,
            place === 'vault' ? z + 3.43 : z,
            1,
            1 + 0.1 * Math.sin(3 * j + side),
            1,
            white,
            0,
            -side * 0.14,
          );
          const color = place === 'village' ? 0xff9447 : place === 'vault' ? 0x976aff : 0xe768cd;
          this.orb.put(side * 4.91, 2.21, z, 2.71, 2.94, 1, color, -this.angle);
        }
    }
    this.deck.visible = !b.journey?.riding;
    if (b.journey?.riding) {
      // A free flight has one target. Keep the deck and its slalom buoys
      // for the regatta, with the fleet passing far below the rider.
      for (let i = 0; i < 46; i++) {
        const z = ((i * 7.31 + (this.reduceMotion ? 0 : b.distance) * (2 + (i % 4) * 0.42)) % 38) - 33;
        const x = (i % 2 ? 1 : -1) * (4 + Math.cos(i * 99) * 1.62);
        this.spark.put(x, -0.4 - (i % 3), z, 0.022, 0.022, 1.22 + (i % 3) * 0.43, i % 2 ? 0xfff3ad : 0xc9ffff);
      }
      return;
    }
    this.deck.material.map!.offset.y = (b.distance % 9.36) / 9.36;
    if (place) {
      this.interior(place, b);
      return;
    }
    this.brazier.uniforms.clock.value = this.reduceMotion ? 0 : b.time;
    if (!this.reduceMotion) weather(this.realm, b.time, b.distance, this.angle, this.drift, this.flock);
    for (let j = 0; j < 7; j++) {
      const z = (b.distance % 9.36) - j * 9.36;
      if (z < -50) continue;
      this.rail.put(0, 0, z);
      if (z < -36) continue;
      for (const side of [-1, 1]) {
        const x = side * 4.65;
        if (!this.realm) this.banner.put(side * 5.78, 0.79, z - 2, 0.8, 0.84, 0.85, white, 0, -side * 0.21);
        const flicker = this.reduceMotion ? 0 : Math.sin(b.time * 7 + j * 31 + side);
        const h = 1.78 + 0.12 * flicker;
        this.orb.put(x, 2.79, z, 3.2 + 0.35 * flicker, 3.2, 1, p.lamp, -this.angle);
        this.torches.put(
          x,
          2.27 + (Math.cos(this.angle) * h) / 2,
          z - (Math.sin(this.angle) * h) / 2,
          1.05,
          h,
          1,
          p.lamp,
          -this.angle,
        );
        this.orb.put(side * 4.02, 0.045, z, 2.06, 3.33, 1, p.lamp, ground);
      }
    }
  }

  private horizon(b: Battle, room: Room) {
    const j = b.journey!;
    const t = this.reduceMotion ? 0 : b.time;
    const sky = room === 'sky';
    const eclipse = room === 'moon';
    for (const side of [-1, 1]) {
      const x = side * 4.3;
      this.bar.put(x, 0.38, -15, 0.25, 0.75, 46, sky ? 0x682e23 : 0x29152d);
      this.bar.put(x, 0.82, -15, 0.23, 0.11, 46, eclipse ? 0xc1502a : 0x996d49);
      for (let i = 0; i < 9; i++) {
        const z = -i * 4.6;
        if (sky) {
          this.bar.put(x, 1, z, 0.36, 2.16, 0.36, 0x963e2b);
          this.gem.put(x, 2.05, z, 0.57, 0.94, 0.57, 0xffb833);
          this.bar.put(x + side * 0.48, 3.18, z, 0.08, 3.2, 0.08, 0xfec383, 0, 0, -side * 0.35);
          for (let k = 0; k < 3; k++)
            this.bar.put(x + side * 0.42, 0.45, z, 0.125, 2.47, 0.1, 0xf3c178, t * 7 + k * 1.047);
        } else {
          if (i % 2) continue;
          const hue = eclipse ? 0xff561b : 0x91a4ff;
          this.bar.put(x, 0.79, z, 0.68, 1.63, 0.68, eclipse ? 0x250d27 : 0x322951);
          for (const y of [1.2, 1.59]) this.bar.put(x, y, z, 0.79, 0.096, 0.79, 0xb27b39);
          if (eclipse) {
            for (const s of [-1, 1])
              this.gem.put(x + 0.238 * s, 1.93, z, 0.357, 1.52, 0.5, 0x44132a, 0, 0, -s * 0.27);
            this.gem.put(x, 1.89, z, 0.433, 1.31 + 0.17 * Math.sin(t * 6 + i), 0.5, 0xffaf31);
          } else {
            this.gem.put(x, 2.03, z, 0.61, 1.52, 0.61, 0xabbbff, 0, t);
          }
          this.orb.put(x, 2, z, 2.89, 3.21, 1, hue, -this.angle);
        }
      }
    }
    if (sky && j.pirates.active) return;
    if (sky) {
      for (let i = 0; i < 30; i++) {
        const d = (i + t * 8) % 30;
        const x = j.crossing.wind(j, d);
        this.orb.put(x, 0.09, -d, 2.6, 1.7, 1, 0x29e8eb, ground);
        for (const s of [-1, 1]) this.gem.put(x + 1.04 * s, 0.18, -d, 0.11, 0.13, 0.71, 0x85ffff);
        if (i % 6 === 0) this.seal.put(x, 1.14, -d, 2.33, 2.33, 1, 0x61efff, -0.33, 0, t);
      }
      return;
    }
    if (room === 'moon') {
      this.drawEclipse(b, t);
      return;
    }
    const r = j.rift;
    for (const origin of [-2.78, 0, 2.78]) {
      const on = r.ready && (r.gold ? r.origin === origin : r.lane === origin);
      const x = on ? r.lane : origin;
      if (!on && r.ready && Math.abs(r.lane - x) < 2.1) continue;
      const color = on ? (r.gold ? 0xffbe22 : 0xd75bff) : 0x6f508d;
      const y = 2.1;
      this.shade.put(x, 0.08, -10, 3.48, 1.65, 1, 0x11092a, ground);
      this.bar.put(x, 0.21, -10, 1.64, 0.42, 0.86, 0x302041);
      this.bar.put(x, 0.426, -10, 1.76, 0.09, 0.95, color);
      this.gem.put(x, y, -10, 2.5, 4.54, 1.1, color, 0, 0);
      this.gem.put(x, y, -9.82, 2.21, 3.94, 1.27, 0x27102d);
      for (const s of [-1, 1]) {
        this.gem.put(x + s * 0.704, y, -9.61, 0.235, 1.92, 0.45, color, 0, 0, -s * 0.289);
        this.gem.put(x + s * 0.32, y + 0.77, -9.29, 0.156, 1.029, 0.153, on ? 0xfffbb7 : 0x9775c4, 0, 0, 0.48);
      }
      this.gem.put(x, y, -9, 0.7, 1.18, 0.61, on ? 0xffffff : color, 0, t);
      if (on) {
        this.orb.put(x, y, -9, 4.5, 5.8, 1, color, -this.angle);
        this.trace.put(x, 0.07, -5, 2.38, 14, 1, color, ground);
        for (let i = 0; i < 8; i++)
          for (const s of [-1, 1]) this.bar.put(x + s * 1.19, 0.13, -1.18 * i, 0.08, 0.12, 0.89, color);
        if (r.gold) this.drawFlare(x, y + 0.52, -9.55, 3.7, r.fraction(j), r.shining(j), t);
      }
    }
  }

  private interior(room: Room, b: Battle) {
    if (room === 'moon' || room === 'rift' || room === 'sky') {
      this.horizon(b, room);
      return;
    }
    const web = room === 'spider',
      town = room === 'village';
    const t = this.reduceMotion ? 0 : b.time;
    const tint = town ? 0xff9c4a : web ? 0xff69a7 : 0x60fbff;
    for (const side of [-1, 1]) {
      const x = 4.41 * side;
      this.bar.put(x, 0.1, -18, 0.16, 0.23, 50, web ? 0x73467b : town ? 0x6c3421 : 0x836041);
      for (let i = 0; i < 9; i++) {
        const z = (b.distance % 4.68) - 4.68 * i;
        if (web) {
          const h = 2.42 + 1.28 * Math.sin(i * 3.4);
          this.bar.put(x, 5.2 + h * 0.5, z, 0.034, 10 - h, 0.034, 0xe4bbee);
          this.gem.put(x, h, z, 0.7, 1.39, 0.7, 0xb685be, 0, t * 0.35);
          this.gem.put(x, h, z + 0.17, 0.48, 0.82, 0.46, 0x860b51);
        } else if (town) {
          this.bar.put(side * 5.25, -0.186, z, 1.793, 0.38, 4.694, 0x452330);
          this.bar.put(x, 0.8, z, 0.18, 1.7, 0.18, 0x522326);
          this.bar.put(x, 1.12, z, 0.12, 0.19, 4.69, 0x76391c);
          if (i % 2 === 0) continue;
          this.gem.put(x, 1.91, z, 0.69, 0.94, 0.69, 0xffcd69);
          for (const s of [-1, 1]) this.bar.put(x, 1.91 + 0.35 * s, z, 0.48, 0.12, 0.49, 0xb12c28);
        } else {
          // A thick stone ledge supports the heaps beyond the play lane.
          this.bar.put(side * 5.72, -0.61, z, 2.96, 1.28, 4.69, 0x302341);
          this.bar.put(x, 0.21, z, 0.32, 0.25, 4.69, 0xb17b39);
          this.orb.put(side * 4.92, 0.9, z + 1.9, 2.23, 1.8, 1, 0xffaf29, -this.angle);
          continue;
        }
        this.orb.put(x, 1.6, z, 2, 2, 1, tint, -this.angle);
      }
    }
    if (!this.reduceMotion)
      for (let i = 0; i < 26; i++) {
        const x = 4 * Math.cos(1.8 * i + t * 0.27);
        const y = (i * 1.39 + t * 0.59) % 5;
        this.orb.put(x, y, -((i * 16.8) % 32), 0.22, 0.23, 1, tint, -this.angle);
      }
  }

  screenPosition(x: number, d: number) {
    const point = new T.Vector3(x, 1.65, -d).project(this.camera);
    return { left: (1 + point.x) * 50 + '%', top: (1 - point.y) * 50 + '%' };
  }

  private gate(gift: Reward, x: number, d: number, chosen: boolean) {
    const color = gift.kind === 'mages' ? blue : gift.kind === 'power' ? gold : 0xcf7aff;
    const key = (gift.kind === 'mages' ? this.hero : '') + gift.kind + gift.amount;
    let plaque = this.gates.get(key);
    if (!plaque) {
      plaque = this.batch(
        plane,
        new T.MeshBasicMaterial({
          map: gateArt(gift, heroes[this.hero].party, this.frame),
          alphaTest: 0.45,
          fog: false,
        }),
        4,
      );
      this.gates.set(key, plaque);
    }
    // The stripe marks the pickup edge. Ground projection keeps the
    // far edge, the carvings and the surrounding stone moving together.
    plaque.put(x, 0.052, -d - 1.83, 4.07, 4.05, 1, chosen ? white : 0xe5e1e6, ground);
    if (chosen) {
      this.orb.put(x, 0.072, -d, 5.34, 1.52, 1, color, ground);
      this.bar.put(x, 0.077, -d + 0.04, 3.04, 0.045, 0.105, color);
    }
  }

  private grate(gap: number, distance: number) {
    // Make the open part match the collision window exactly, even on
    // the short side of a gap against a rail.
    for (const side of [-1, 1]) {
      const start = gap + side * 1.24;
      const length = 4.25 - side * start;
      const count = Math.ceil(length / 0.65);
      const width = length / count;
      for (let i = 0; i < count; i++) {
        const x = start + side * (i + 0.5) * width;
        this.stakes.put(x, 0.013, -distance, width, Math.max(0.06, Math.min(1, 1 + distance * 2)), 1);
      }
      if (distance > 0)
        this.orb.put(start + (side * length) / 2, 0.14, -distance, length * 1.25, 2, 1, 0xff4518, ground);
    }
    if (distance > 0) {
      this.orb.put(gap, 0.063, -distance, 2.88, 2.18, 1, 0x51ffc5, ground);
      for (const side of [-1, 1])
        this.bar.put(gap + side * 0.38, 0.068, -distance, 0.88, 0.035, 0.135, 0x8effd7, 0, -side * 0.51);
    }
  }

  private drawSkywing(b: Battle) {
    const sky = b.journey?.sky;
    if (!sky) return 0;
    const t = this.reduceMotion ? 0 : b.time;
    if (sky.egg) {
      const x = sky.x,
        z = -sky.d,
        y = 1.49 + 0.16 * Math.sin(t * 4);
      const glow = sky.ready(b) ? 0x65ffba : 0xffcf42;
      this.egg.put(x, y, z, 1, 1, 1, white, 0, t * 2);
      this.orb.put(x, y, z - 0.56, 3.52, 3.52, 1, glow, -this.angle);
      this.sigil.put(x, 0.1, z, 2.44, 2.44, 1, glow, ground, 0, t);
      this.orb.put(x, y, z, 2.46, 2.46, 1, glow, -this.angle);
    }
    if (!sky.flying) return 0;
    const n = sky.bank;
    const x = b.x,
      y = (0.92 + 0.12 * Math.sin(t * 6)) * n;
    this.mount.put(x, y, -0.24, n, n, n);
    for (const side of [-1, 1]) {
      this.drakeWings[side < 0 ? 0 : 1].put(
        x + side * 0.31 * n,
        y + 0.13 * n,
        -0.53,
        n,
        n,
        n,
        white,
        0,
        0,
        side * (0.38 * Math.sin(t * 6) - 0.12),
      );
    }
    if (sky.ring) {
      const { x, d } = sky.ring;
      const bright = Math.abs(b.x - x) < 1.23 ? 0x93ffec : gold;
      if (b.journey?.riding) {
        // A stream of shooting stars points into the ring, with a clear
        // opening so the player can still see their aim lines.
        for (let i = 0; i < 23; i++) {
          const a = (Math.PI * 2 * i) / 23;
          const trail = (i * 3.24 + (this.reduceMotion ? 0 : t * 5)) % 10;
          const r = 1.5 + trail * 0.17;
          const u = x + r * Math.cos(a);
          const h = 1.85 + r * Math.sin(a);
          const z = -d - trail;
          this.spark.put(u, h, z, 0.066, 0.066, 0.32 + trail * 0.083, i % 3 ? bright : 0xfffaf1);
          this.orb.put(u, h, z, 0.46, 0.46, 1, bright, -this.angle);
        }
      }
      this.halo.put(x, 1.73, -d, 1.36, 1.55, 1, bright, -0.3);
      for (let i = 0; i < 10; i++) {
        const a = t + (Math.PI * i) / 5;
        this.orb.put(x + 1.36 * Math.cos(a), 1.73 + 1.52 * Math.sin(a), -d, 0.79, 0.79, 1, bright, -this.angle);
      }
    }
    const color = b.hero === 'mage' ? 0x41eaff : b.hero === 'ranger' ? 0x3bff88 : 0xff8a18;
    for (let i = 0; i < 14; i++) {
      const p = (i / 14 + t * 0.87) % 1;
      const d = 2.38 + 13.6 * p;
      const w = (0.55 + p * 0.98) * n;
      const dx = Math.sin(i * 41 + t * 4) * (0.16 + p * 1.56);
      const h = y + 0.34 + Math.cos(i * 61 + t * 4) * (0.06 + 0.42 * p);
      this.orb.put(x + dx, h, -d, 0.76 * w, w * 1.64, 1, color, ground);
      this.spark.put(x + dx, h, -d, w * 0.074, w * 0.094, w * 1.16, i % 3 ? color : 0xfffbce);
    }
    return y;
  }
  private drawParty(b: Battle) {
    const t = b.time;
    const aim = b.motion.strafe * 0.22;
    const style = heroes[b.hero];
    const tint = b.starTime || b.counterReady ? gold : style.color;
    for (const side of [-1, 1]) this.aim.put(b.x + side * style.width, 0.047, -8.3, 0.054, 16.6, 1, tint, ground);
    // Keep the steering target visible between strikes, even at low frame rates.
    this.leader.mesh.visible = b.party > 0;
    if (!this.leader.mesh.visible) {
      this.sanctuary.reset();
      return;
    }
    const lift = this.drawSkywing(b);
    if (b.art.anchored || b.art.surgeUntil > b.time) {
      this.sigil.put(b.x, 0.15, 0, 3.4, 3.4, 1, b.art.anchored ? 0x57ebff : gold, ground, 0, t * 2);
    }
    const critical = b.journey && b.journey.limit - b.journey.mistakes === 1;
    if (critical) {
      const hue = b.journey!.cracked ? 0xff103d : 0xfd7188;
      this.seal.put(b.x, 0.122, 0.34, 4.5, 4.5, 1, hue, ground, 0, this.reduceMotion ? 0 : t * 0.83);
      for (const side of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const n = 0.2 + 0.12 * Math.cos((this.reduceMotion ? 0 : 4 * t) - i);
          this.gem.put(side * 4.04, 0.22, -i * 0.97, n, 0.7, n, hue);
        }
    }
    const split = b.journey?.gates.split(b);
    const collecting = !!(b.journey?.crossing.drop || b.journey?.breakout.active);
    if (split && !collecting) {
      for (const s of [-1, 1]) this.aim.put(-b.x + s * style.width, 0.06, -8, 0.065, 16, 1, 0x62eaff, ground);
      this.seal.put(-b.x, 0.065, 0.25, 2.1, 2.1, 1, 0x62eaff, ground, 0, t);
    }
    if (b.journey?.gates.rush) {
      for (let i = 0; i < 12; i++) {
        const q = (i / 12 + t * 1.9) % 1;
        this.spark.put(b.x + Math.sin(i * 5) * 1.2, 0.4 + 0.8 * q, q * 4, 0.08, 0.12, 2 - q, 0xf5a7ff);
      }
    }
    for (let i = b.journey?.riding ? 0 : b.party - 1; i >= 0; i--) {
      const wing = split && i >= b.party - 4;
      const pos = formation(wing ? 0 : i, split ? b.party - 4 : b.party, b.x);
      const x = wing ? -b.x + (i % 2 ? 0.47 : -0.47) : b.x + pos.x,
        // Leave room to see the captain's stride, without moving the lane target.
        z = wing ? (i >= b.party - 2 ? 0.9 : -0.19) + (collecting ? 1.36 : 0) : i ? -pos.d + 0.68 : -0.24,
        n = i ? (b.party > 20 ? 0.55 : 0.66) : stature;
      if (!lift) this.shade.put(x, 0.031, z, 1.63 * n, 1.34 * n, 1, 0x080622, ground);
      const color = b.starTime
        ? 0xffe190
        : critical
          ? i
            ? 0xfb6979
            : 0xffc6b8
          : b.ward > 0.35
            ? 0xffb8ad
            : white;
      if (i) {
        const stride = b.motion.phase * Math.PI * 2 + i * 1.92;
        const step = b.motion.run * Math.cos(stride);
        const bob = 0.04 * b.motion.run * Math.abs(Math.sin(stride));
        for (const side of [-1, 1]) {
          this.boots.put(x + side * 0.125 * n, 0.36 * n + bob, z, n, n, n, white, side * 0.76 * step);
        }
        this.army.put(
          x,
          bob,
          z,
          n,
          n,
          n,
          wing ? 0x80eaff : color,
          -0.1 * b.motion.run,
          wing ? aim : -aim,
          -aim * 0.45,
        );
        if (b.hero !== 'ranger' && (b.party < 10 || i % 4 === 1))
          this.orb.put(x + 0.66 * n, 1.36 * n + bob, z - 0.22 * n, 0.68 * n, 0.68 * n, 1, tint, -this.angle);
        continue;
      }
      this.leader.pose(b, lift, color);
      const weapon = b.gear.weapon;
      const attack = b.motion.attack(b.hero, t);
      const glow =
        (weapon ? 1.18 + 0.15 * weapon.tier : 0.68) * (b.hero === 'ranger' ? 1 - b.recoil : n + attack * 0.48);
      const tip = this.leader.tip(b);
      const magic = b.starTime ? gold : (weapon?.light ?? tint);
      this.orb.put(tip.x, tip.y + 0.135, tip.z + 0.12, glow, glow, 1, magic, -this.angle);
      if (!lift && attack > 0.05 && !this.reduceMotion) {
        if (b.hero === 'paladin') {
          this.arc.put(
            tip.x,
            tip.y + 0.17,
            tip.z,
            2.1 * attack,
            1.54 * attack,
            1,
            magic,
            -this.angle,
            0,
            -0.75 + 1.7 * attack,
          );
        } else if (b.hero === 'mage') {
          const palm = this.leader.joints.left.localToWorld(temp.position.set(-0.21, -0.19, -0.2));
          this.orb.put(palm.x, palm.y + 0.1, palm.z, 1.45 * attack, 1.45 * attack, 1, magic, -this.angle);
        }
      }
      if (!lift) {
        for (const ankle of [this.leader.joints.leftAnkle, this.leader.joints.rightAnkle]) {
          const foot = ankle.getWorldPosition(temp.position);
          if (foot.y > 0.255) continue;
          this.shade.put(foot.x, 0.035, foot.z, 0.61, 0.84, 1, 0x080622, ground);
          if (b.gear.boots) this.orb.put(foot.x, 0.06, foot.z, 0.61, 0.93, 1, b.gear.boots.light, ground);
        }
      }
    }
    const sinceBlock = t - b.motion.blockedAt;
    const aura = b.starTime
      ? b.hero === 'paladin'
        ? gold
        : style.color
      : b.art.parry
        ? 0x67ffbe
        : sinceBlock < 0.22
          ? 0x5ceaff
          : 0;
    this.sanctuary.update(t, this.reduceMotion, b.x, lift + 0.76, 0, 1.76, aura, sinceBlock < 0.1);
    if (sinceBlock < 0.24 && !this.reduceMotion) {
      this.impacts[Math.floor(sinceBlock * 25)].put(
        b.x,
        lift + 1.65,
        -1.29,
        2.56,
        2.18,
        1,
        aura || ice,
        -this.angle,
      );
    }
    if (b.counterReady && !collecting) this.sigil.put(b.x, 0.09, -0.2, 4.4, 4.4, 1, gold, ground);
    if (b.starTime) {
      if (b.hero === 'mage')
        for (let i = 0; i < (this.reduceMotion ? 3 : 9); i++) {
          const phase = (t * 1.32 + i / 9) % 1;
          const x = 3.8 * Math.sin(i * 71);
          const z = -3 - ((i * 13) % 23);
          const y = 15 * (0.72 - phase);
          if (y > 0) {
            const px = x + 0.23 * y;
            this.trace.put(px + 0.3, y + 1.25, z, 1.56, 5.8, 1, 0xff882e, 0, 0, -0.226);
            this.gem.put(px, y, z, 0.42, 0.83, 0.39, 0xfff4cf, 0, 0, -0.226);
            this.orb.put(px, y, z, 2.1, 2.1, 1, gold, -this.angle);
          } else {
            const p = (phase - 0.72) / 0.28;
            const w = 3.8 * (1 - p);
            this.orb.put(x, 0.18, z, w, w, 1, gold, ground);
            if (!this.reduceMotion)
              this.impacts[Math.floor(p * 6)].put(x, 0.22, z, 3, 3, 1, 0xff9346, ground, 0, i);
          }
        }
      if (b.hero === 'paladin') {
        if (b.awakened) {
          for (const s of [-1, 1])
            for (let i = 0; i < 6; i++) {
              const span = 1.5 + 0.56 * Math.sin(t * 5);
              this.gem.put(
                b.x + s * (0.38 + i * 0.207) * span,
                2.6 + i * 0.206,
                -0.4,
                0.43,
                1.65 - i * 0.08,
                0.24,
                i % 2 ? 0xffec98 : 0xfffdeb,
                0,
                0,
                -s * 0.95,
              );
            }
        }
      }
      if (b.hero === 'ranger')
        for (let i = 0; i < 6; i++) {
          this.spark.put(
            b.x + Math.sin(i * 6.78),
            0.76,
            -((i * 1.62 + b.time * 37) % 24),
            0.124,
            0.14,
            2,
            style.color,
          );
        }
    }
  }

  private enemyGeometry(kind: Foe) {
    if (kind === 'totem') return realmTotem(this.realm);
    const g =
      kind === 'native' || kind === 'sovereign' ? realmCreature(this.realm, kind === 'sovereign') : monster(kind);
    return rigBatch(g, kind === 'native' ? 56 : 28);
  }

  private drawFlare(
    x: number,
    y: number,
    z: number,
    width: number,
    fraction: number,
    late: boolean,
    time: number,
  ) {
    // Anchor the roots at the shoulders as the points stretch outwards.
    const pulse = this.reduceMotion ? 0 : Math.sin(time * (late ? 17 : 10)) * 0.035;
    const charge = 1 - fraction;
    const w = width * (1 + 0.14 * charge + pulse);
    const h = width * (0.4 + 0.2 * charge + pulse);
    const rise = h * 0.29;
    const batch = late ? this.lastChance : this.casting;
    batch.put(x, y + rise * Math.cos(this.angle), z - rise * Math.sin(this.angle), w, h, 1, white, -this.angle);
  }

  private drawEnemy(u: Unit, b: Battle) {
    if (u.hidden) return;
    const wind = castTime(b, u);
    const role = u.role;
    if (role && !(role === 'mimic' && !u.revealed)) {
      let batch = this.specials.get(role);
      if (!batch) {
        const geometry = rigBatch(trailModel(role), 14);
        batch = this.batch(geometry, geometry.hasAttribute('gait') ? creaturePaint : paint, 14);
        this.specials.set(role, batch);
      }
      const size = role === 'spider' ? 1.92 : role === 'anchor' ? 1.35 : 1.07;
      const z = -u.d;
      const stationary = ['egg', 'cage', 'anchor', 'web'].includes(role);
      const bob = stationary ? 0 : 0.09 * Math.abs(Math.sin(u.age * 7));
      const color = role === 'anchor' ? (u.veil ? 0xb682ff : b.journey!.rite.spec.color) : roleTint[role];
      if (role === 'anchor') this.drawSeal(u, b, color);
      const y = size * (role === 'commander' ? 2.93 : 2.26) + bob;
      batch.pose(this.reduceMotion ? 0 : Math.sin(u.age * 9 + u.id), wind ? 0.68 : 0, u.hit * 10);
      batch.put(
        u.x,
        bob,
        z,
        size,
        size,
        size,
        u.chill || u.stun ? ice : u.hit > 0.05 ? 0xffab87 : white,
        -u.hit,
        stationary ? 0 : Math.sin(u.age * 3) * 0.18,
        bob * 0.48,
      );
      this.shade.put(u.x, 0.045, z, size * 2.6, size * 2, 1, 0x0a0711, ground);
      if (!wind) this.seal.put(u.x, 0.09, z, size * 1.91, size * 1.91, 1, color, ground, 0, u.age * 0.76);
      if (role === 'anchor' || role === 'rare' || u.poison || wind)
        this.orb.put(u.x, y * 0.51, z, size * 3, size * 3, 1, u.poison ? 0x64ef41 : color, -this.angle);
      const ratio = u.hp / u.max;
      this.bar.put(u.x, y, z, 1.83, 0.146, 0.12, 0x190b20);
      this.bar.put(u.x - 0.86 * (1 - ratio), y + 0.045, z + 0.067, 1.72 * ratio, 0.105, 0.09, color);
      if (wind) this.drawFlare(u.x, y * 0.63, z, 3.04, wind / casterWindow, wind <= lateInterrupt, b.time);
      return;
    }
    const kind = role === 'mimic' ? 'chest' : u.kind;
    let model = kind === 'chest' ? this.treasure : this.monsters.get(kind);
    if (!model) {
      const geo = this.enemyGeometry(kind);
      model = this.batch(geo, geo.hasAttribute('gait') ? creaturePaint : paint, kind === 'native' ? 56 : 28);
      this.monsters.set(kind, model);
    }
    const t = u.age,
      native = u.kind === 'native',
      guardian = u.kind === 'sovereign';
    const flying = u.kind === 'bat' || u.kind === 'drake' || u.kind === 'skimmer';
    const floating =
      flying ||
      u.kind === 'seer' ||
      (native && [1, 5, 6, 7].includes(this.realm)) ||
      (guardian && this.realm >= 5);
    const n = size[kind] * (u.small ? 0.55 : 1),
      x = u.x,
      z = -u.d;
    const raider = isRaider(kind);
    const leap =
      raider && u.flank && !this.reduceMotion && t < leapTime ? 4 * (t / leapTime) * (1 - t / leapTime) : 0;
    const stride = t * (raider ? 14 : 9) + u.id;
    const jump = native && this.realm === 2;
    const y = leap
      ? 1.87 * leap
      : floating
        ? 0.72 + 0.21 * Math.sin(t * 4 + u.id)
        : jump
          ? 0.54 * Math.abs(Math.sin(t * 4.4 + u.id))
          : u.speed
            ? 0.073 * Math.abs(Math.sin(stride))
            : 0;
    const hit = u.hit * 10;
    const turn = u.boss ? Math.atan2(b.x - x, u.d) * 0.55 : -(u.flank ?? 0) * leap * 0.85;
    const color = u.chill || (b.stopped && u.kind !== 'chest') ? 0x7ae5ff : hit > 0.67 ? 0xff9775 : white;
    if (u.poison) this.orb.put(x, y + n, z, n * 2.17, n * 2.17, 1, 0x8beb26, -this.angle);
    if (wind) {
      const span = b.tutorial ? 3 : b.journey!.castWindow + (u === b.journey!.ambush.actor ? 0.6 : 0);
      this.drawFlare(
        x,
        y + n * 1.42,
        z,
        Math.min(5.72, 2.13 + n * 1.37),
        wind / span,
        wind <= lateInterrupt,
        b.time,
      );
    }
    if (u.chill) {
      this.orb.put(x, y + n * 0.65, z, n * 2.7, n * 2.7, 1, ice, -this.angle);
      for (const side of [-1, 1]) {
        this.gem.put(
          x + side * n * 0.48,
          y + n * 0.42,
          z + n * 0.19,
          n * 0.33,
          n,
          n * 0.34,
          0x96edff,
          0,
          0,
          -side * 0.38,
        );
      }
    }
    this.shade.put(x, 0.042, z, n * 2.34, n * 1.65, 1, 0x090921, ground);
    let tilt = -0.098 * hit;
    let reach = u.boss ? 0 : T.MathUtils.smoothstep(2 - u.d, 0, 1.78);
    if (kind === 'ironback' && u.d < 9 && !u.stun) {
      tilt += 0.25;
      this.trace.put(x, 0.18, z - 1.4, 1.25, 3.3, 1, 0xffb335, ground);
    }
    // Pull back, release, then recover in time with the advancing front.
    // A delayed second wave should not move the boss before it starts.
    if (u.boss && !this.reduceMotion) {
      const cast = b.strikes.find((s) => !s.delay || s.delay <= 0);
      if (cast) {
        const progress = 1 - cast.time / cast.life;
        const windup = T.MathUtils.smoothstep(progress, 0, 0.23);
        const release = T.MathUtils.smoothstep(progress, 0.23, 0.39);
        const recover = T.MathUtils.smoothstep(progress, 0.4, 0.76);
        reach = release - recover;
        tilt += -0.18 * windup + 0.47 * release - 0.29 * recover;
      }
    }
    const pulse = jump || ((guardian || native) && this.realm === 5) ? 0.085 * Math.sin(t * 5.4 + u.id) : 0;
    const swing = u.boss ? 0.44 * Math.sin(3.6 * t) : Math.sin(stride);
    if (!this.reduceMotion) model.pose(swing, reach, hit);
    model.put(x, y, z, n * (1 - pulse), n * (1 + pulse), n, color, tilt, turn, 0.034 * Math.sin(stride));
    if (u.kind === 'totem') {
      const glow = realmColors[this.realm];
      this.seal.put(x, 0.09, z, 2.18, 2.18, 1, glow, ground, 0, t * 1.42);
      this.orb.put(x, 1.1, z, 3, 3, 1, glow, -this.angle);
      const owner = b.boss;
      if (owner) {
        for (let i = 0; i < 8; i++) {
          const p = (i / 8 + t * 0.42) % 1;
          this.spark.put(
            x + (owner.x - x) * p,
            1 + Math.sin(p * Math.PI) * 1.5,
            z - (owner.d - u.d) * p,
            0.24,
            0.24,
            0.38,
            glow,
          );
        }
      }
    }
    if (kind === 'chest') {
      this.orb.put(x, y + 1.39, z, 2.62, 2.62, 1, blue, -this.angle);
      this.orb.put(x, 0.08, z, 2.5, 2, 1, gold, ground);
    } else if (flying) {
      for (const s of [-1, 1]) {
        this.wings[s < 0 ? 0 : 1].put(
          x + s * 0.27 * n,
          y + 0.81 * n,
          z - 0.12 * n,
          n,
          n,
          n,
          color,
          0,
          turn,
          s * 0.51 * Math.sin(t * 8),
        );
      }
    }
    if (
      u.kind === 'brute' ||
      (u.kind === 'ironback' && u.hp < u.max) ||
      u.kind === 'chest' ||
      u.kind === 'thief' ||
      u.kind === 'totem'
    ) {
      const ratio = u.hp / u.max;
      this.bar.put(x, y + (u.kind === 'thief' ? 2.7 : 2) * n, z, 1.56, 0.117, 0.106, 0x190b20);
      this.bar.put(
        x - 0.735 * (1 - ratio),
        y + (u.kind === 'thief' ? 2.7 : 2) * n + 0.058,
        z + 0.067,
        1.47 * ratio,
        0.088,
        0.09,
        u.kind === 'chest' ? gold : 0xff4928,
      );
    }
    if (u.hit) this.orb.put(x, y + n, z + 0.29, 2 * n * hit, 2 * n * hit, 1, 0xffdb8d, -this.angle);
  }

  private emit(e: Effect) {
    const { sound, x, d } = e;
    const impact = sound === 'smash' || sound === 'hurt' || sound === 'fire';
    if (impact && !this.reduceMotion) this.shake = 0.18;
    if (
      [
        'swarm',
        'march',
        'cast',
        'hammer',
        'bow',
        'step',
        'warning',
        'boss',
        'lose',
        'wall',
        'thief',
        'flap',
        'roll',
      ].includes(sound)
    )
      return;
    const color = impact
      ? 0xff622f
      : sound === 'chill'
        ? ice
        : sound === 'star' || sound === 'chime' || sound === 'win'
          ? gold
          : sound === 'scatter'
            ? 0xff924f
            : blue;
    const count =
      sound === 'block' || sound === 'shield'
        ? 6
        : sound === 'hit'
          ? 2
          : sound === 'chill'
            ? 7
            : sound === 'scatter'
              ? 6
              : sound === 'chime'
                ? 9
                : 35;
    for (let i = 0; i < (this.reduceMotion ? Math.min(count, 4) : count); i++) {
      const a = Math.random() * Math.PI * 2,
        v = Math.random() * (count > 10 ? 7 : 3);
      const life = 0.19 + Math.random() * (count > 10 ? 0.68 : 0.27);
      this.particles.push({
        x,
        y: 0.75,
        z: -d,
        dx: Math.cos(a) * v,
        dy: Math.random() * 6,
        dz: Math.sin(a) * v,
        color,
        ttl: life,
        lifetime: life,
      });
    }
  }

  // World magic travels along the same red paths and uses the same arrival
  // clock as ordinary attacks. The leading edge is always the collision line.
  private realmAttack(x: number, d: number, w: number, color: number, t: number) {
    const z = -d;
    this.bar.put(x, 0.15, z, w, 0.14, 0.2, 0xff4926);
    if (this.realm === 4) {
      const angle = this.reduceMotion ? 0 : t * 4.5;
      this.seal.put(x, 1.2, z, w, w, 1, gold, -this.angle, 0, angle);
      this.bar.put(x, 1.2, z, 0.14, 0.83 * w, 0.18, 0xffd65a, -this.angle, 0, angle);
      this.gem.put(x, 1.2, z, 0.9, 0.9, 0.85, 0xe52964);
    } else if (this.realm === 6) {
      const h = 0.55 + d * 0.44;
      this.shade.put(x, 0.09, z, w, w, 1, 0x21153d, ground);
      this.orb.put(x, h, z, 4.5, 4.5, 1, color, -this.angle);
      this.gem.put(x, h, z, 1.65, 2.35, 1.65, 0x8062cd, -0.57, t * 3.3);
      this.trace.put(x, h + 0.9, z - 1, 3, 6, 1, color, -this.angle, 0, -0.34);
    } else {
      const count = Math.ceil(w / 0.59);
      for (let i = 0; i < count; i++) {
        const lane = x + w * ((i + 0.5) / count - 0.5);
        const wave = Math.sin(t * 6 + i * 0.96);
        const h = 1.2 + 0.56 * wave;
        if (this.realm <= 1) {
          this.gem.put(
            lane,
            h * 0.36,
            z,
            0.69,
            h * 1.25,
            0.68,
            this.realm ? 0x77dcff : 0x708726,
            0.37,
            0,
            0.27 * wave,
          );
          this.gem.put(lane - 0.08, h * 0.83, z, 0.28, 0.79, 0.32, color, 0, 0, -0.43);
        } else if (this.realm === 5) {
          for (let j = 0; j < 4; j++)
            this.gem.put(
              lane + (0.28 * wave * j) / 4,
              0.33 + j * 0.35,
              z - 0.04 * j,
              0.84 - j * 0.12,
              0.81,
              0.74,
              j % 2 ? 0x3ecbba : 0x46377c,
            );
        } else {
          const core = this.realm === 7 ? 0x261348 : this.realm === 3 ? 0xa331ac : 0xff520b;
          this.gem.put(lane, h * 0.48, z, 0.88, 0.91, 0.87, core, t * 3, i);
          this.sigil.put(lane, h * 0.48, z + 0.37, 0.98, 0.98, 1, color, -this.angle, 0, t);
        }
        this.orb.put(lane, 0.6, z, 1.68, 1.68, 1, color, -this.angle);
      }
    }
  }

  private drawSeal(u: Pick<Unit, 'x' | 'd' | 'age' | 'veil'>, b: Battle, color: number) {
    const { x, d } = u;
    const z = -d;
    const t = this.reduceMotion ? 0 : u.age;
    if (b.realm === 4) {
      this.bar.put(x / 2, 3.9, z, 0.09, Math.hypot(4.8, x), 0.09, color, 0, 0, Math.atan2(x, 4.8));
      this.gem.put(0, 6.3, z, 0.5, 0.55, 0.5, color);
    }
    if (b.realm === 6) this.gem.put(x, 1.2, z - 2, 0.48, 0.35, 4.4, color);
    if (b.realm === 5 || b.realm === 7) {
      const w = u.veil ? 0.25 + 2 * (1 - u.veil / 0.42) : 2.2;
      this.seal.put(x, 1.7, z + 0.32, 2.5, w, 1, color, -this.angle, 0, t * 2);
      return;
    }
    const petals = b.realm === 3 ? 7 : 4;
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals + (b.realm === 3 ? t : 0);
      const xx = x + Math.sin(a) * 0.87;
      const zz = z + Math.cos(a) * 0.87;
      const high = b.realm === 2 ? 1.15 + 0.51 * Math.sin(t * 12 + i) : b.realm === 1 ? 1.8 : 0.98;
      this.gem.put(xx, high * 0.53, zz, 0.44, high, 0.45, color, 0.38 * Math.cos(a), t, -0.38 * Math.sin(a));
    }
  }

  private relicArt = new Map<number, Batch>();
  private drawRelic(b: Battle, x: number, y: number, d: number, t: number, scale = 1.11) {
    let art = this.relicArt.get(b.realm);
    if (!art) {
      art = this.batch(relicModel(b.realm), paint, 1);
      this.relicArt.set(b.realm, art);
    }
    art.put(
      x,
      y,
      -d,
      scale,
      scale,
      scale,
      white,
      -this.angle,
      0.18 * Math.sin(t * 3.62),
      0.16 * Math.sin(t * 2.1),
    );
  }
  private lantern = this.batch(beacon(), paint, 1);
  private vines = [this.batch(bramble(-1), paint, 1), this.batch(bramble(1), paint, 1)];
  private marker = this.batch(
    plane,
    new T.MeshBasicMaterial({
      map: painted(128, 64, (c) => {
        const g = c.createLinearGradient(0, 0, 128, 0);
        g.addColorStop(0, '#ffffff00');
        g.addColorStop(0.2, '#ffffff55');
        g.addColorStop(0.8, '#ffffff55');
        g.addColorStop(1, '#ffffff00');
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 64);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        c.strokeStyle = '#fff';
        c.lineWidth = 5;
        c.stroke(new Path2D('M23 13H6V51H23 M105 13H122V51H105'));
      }),
      transparent: true,
      depthWrite: false,
    }),
    2,
  );
  private lockBox = this.batch(trailModel('cage'), paint, 1);
  private strongbox = this.batch(monster('chest'), paint, 1);
  private drawBreakout(b: Battle, t: number) {
    const j = b.journey!,
      r = j.breakout;
    const col = j.rite.spec.color;
    const { x, d, lock } = r;
    const side = lock < 0 ? -1 : 1;
    const lit = r.held && r.aimed(b);
    const ink = lit ? (r.late ? gold : 0x69ffcb) : 0xffc24f;
    if (r.settling && !r.flight) {
      if (r.flash) this.seal.put(lock, 1.22, -11, 5.1, 5.1, 1, ink, -this.angle, 0, t);
      return;
    }
    // The lock is scenery until the player has something to throw.
    const crate = j.route === 'village' ? this.lockBox : this.strongbox;
    const scale = r.held ? 1.07 : 0.88;
    this.shade.put(lock, 0.053, -11.5, 2.44, 2.06, 1, 0x130d1c, ground);
    crate.put(lock, 0.04, -11.5, scale, scale, scale, r.held ? white : 0xc6b9a6, 0, -side * 0.14);
    if (r.held) {
      this.orb.put(lock, 0.74, -11.69, 2.9, 2.9, 1, ink, -this.angle);
      if (!r.flight) {
        this.marker.put(lock, 0.09, -0.1, 2.62, 1.56, 1, ink, ground);
        for (let i = 0; i < 6; i++) this.orb.put(lock, 0.18, -2.25 - i * 1.43, 0.3, 0.54, 1, ink, ground);
      }
      const p = r.flight ? 1 - r.flight / 0.4 : 0;
      this.drawRelic(b, x, 1.38 + 2.7 * Math.sin(Math.PI * p) - p * 0.57, d + 0.9 * (1 - p), t, 0.64);
      return;
    }
    if (b.realm === 0) {
      for (const s of [-1, 1]) {
        const active = s * x > 0;
        this.vines[s < 0 ? 0 : 1].put(s * 2.95, 0, -1.43, 1, 1, 1, active ? white : 0x577063);
      }
      this.marker.put(x, 0.079, -0.11, 1.88, 1.65, 1, gold, ground);
      const w = 1.9 + 0.25 * Math.sin(t * 5);
      this.orb.put(x, 0.43, -1.43, w, w, 1, 0xffca45, -this.angle);
      return;
    }
    const u = r.lane();
    const y = 1.7;
    const zone = Math.abs(b.x - u) < 1.18 ? 0x63ffae : gold;
    this.bar.put(u, 0.075, -2.25, 0.092, 0.083, 4.6, zone);
    this.arc.put(u, 0.19, -2.5, 2.45, 2.45, 1, zone, ground, 0, t);
    if (!r.locked) {
      this.drawSeal({ x, d, age: t }, b, col);
      this.orb.put(x, y, -d, 3.18, 3.18, 1, col, -this.angle);
      this.drawRelic(b, x, y, d, t);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const n = i < r.charge * 12 ? 0.32 : 0.115;
        this.gem.put(
          x + 1.13 * Math.sin(a),
          y + 1.1 * Math.cos(a),
          -d + 0.3,
          n,
          n,
          n,
          i < r.charge * 12 ? white : gold,
        );
      }
    }
    if (b.realm === 1) {
      for (let i = 0; i < 14; i++) {
        const dx = 2.76 * Math.sign(-lock) * Math.cos((r.age + i * 0.084) * 1.48);
        this.orb.put(dx, 0.16, -6 - i * 0.63, 1.38, 1.46, 1, 0x72caff, ground);
      }
    } else if (b.realm === 3 && r.split) {
      this.gem.put(-x, y, -d, 1.22, 1.41, 1.22, 0xc04ea2, -this.angle, t);
      for (const s of [-1, 1]) {
        this.gem.put(x + s * 0.68, y + 0.44, -d, 1.05, 0.43, 0.48, 0xffecd4, -this.angle, 0, s * Math.cos(t * 12));
      }
      this.seal.put(x, y, -d + 0.5, 2.56, 2.56, 1, gold, -this.angle, 0, t);
    } else if (b.realm === 5) {
      this.bar.put(-b.x, 0.78, -4.03, 1.88, 0.58, 1, 0x5b2223);
      this.bar.put(-b.x, 1.76, -4.03, 0.13, 2.37, 0.16, 0x421d21);
      for (let i = 0; i < 8; i++) {
        const w = 1.12 - 0.1 * i;
        this.bar.put(-b.x + w * 0.5, 1.29 + i * 0.196, -4.03, w, 0.205, 0.13, i % 3 === 0 ? 0xed4634 : white);
        this.orb.put(b.x * (1 - i * 0.25), 0.54, -i * 0.45, 0.44, 0.44, 1, col, -this.angle);
      }
    } else if (b.realm === 7) {
      this.bar.put(b.x, 0.14, -4.24, 1.92, 0.1, 8.62, 0x834e39);
      this.orb.put(b.x, 1.55, -6, 3.73, 3.73, 1, gold, -this.angle);
    }
  }

  private drawCompany(b: Battle, t: number) {
    const team = b.journey!.company;
    if (!team.deployed) return;
    const aim = team.lane(b);
    const x = team.target;
    const z = -9;
    const ready = team.ready(b);
    const color = ready ? 0x5effc5 : 0xffbd43;
    const archer = b.hero === 'ranger';
    const knight = b.hero === 'paladin';
    for (let i = 0; i < 4; i++) {
      const offset = i % 2 ? 1 : -1;
      const sx = archer ? offset * (2.9 + Math.floor(i / 2) * 0.67) : aim + offset * 0.45;
      const sz = archer ? z - 0.5 + 0.45 * i : -3.4 - 1.1 * Math.floor(i / 2);
      this.army.put(
        sx,
        0.24 + 0.086 * Math.sin(t * 7 + i),
        sz,
        0.73,
        0.73,
        0.73,
        0xfff0bb,
        0,
        archer ? offset * -0.93 : 0,
      );
      this.orb.put(sx, 0.27, sz, 1.54, 1.54, 1, 0xffcb50, ground);
    }
    if (team.waiting || !team.fighting) return;
    const h = 2.19;
    this.seal.put(x, 0.12, z, 2.51, 2.51, 1, color, ground, 0, t);
    this.arc.put(x, h, z, 2.95, 2.95, 1, color, -this.angle, 0, t);
    for (const side of [-1, 1]) {
      this.bar.put(aim + side * 1.04, 0.14, -6, 0.08, 0.1, 10, ready ? 0x67ffe5 : 0x69bafa);
      this.gem.put(x + side * 1.18, h, z, 0.53, 0.72, 0.41, color, 0, t);
    }
    if (archer) {
      this.bird.put(x, h, z, 1.14, 1.14, 1, white, 0, 0);
      for (const side of [-1, 1])
        this.plumage.put(
          x + side * 0.1,
          h,
          z,
          1.1,
          1.1,
          1.1,
          white,
          0,
          side < 0 ? Math.PI : 0,
          0.5 * Math.sin(t * 10),
        );
    } else if (knight) {
      const height = h + 1.98 * team.fraction;
      this.bar.put(x, height, z, 1.74, 0.91, 0.81, color);
      this.bar.put(x, height - 0.93, z, 0.29, 1.78, 0.34, 0x853927);
      this.bar.put(x, height, z + 0.47, 0.74, 0.73, 0.13, 0x153759, 0, 0, 0.785);
      this.seal.put(x, 0.4, -2.5, 2.7, 2.7, 1, color, ground, 0, t);
    } else {
      this.gem.put(x, h, z, 1.14, 1.75, 1.02, color, 0, t);
      this.orb.put(x, h, z, 2.46, 2.46, 1, color, -this.angle);
      this.bar.put(0, 0.5, -1.9, 0.064, 0.12, Math.hypot(2 * aim, 3.8), 0x72eaff, 0, -Math.atan2(aim, 1.9));
    }
  }

  private drawBond(b: Battle, t: number) {
    const j = b.journey!;
    const bond = j.bond;
    const choice = bond.approach(j);
    if (!choice && !bond.ally) return;
    for (const side of [-1, 1]) {
      const bird = side === -1;
      if (!choice && (bond.ally === 'phoenix') !== bird) continue;
      const surge = bird && bond.flare ? Math.sin((Math.PI * bond.flare) / 0.88) : 0;
      const x = choice ? side * 2.21 : Math.min(3.74, Math.max(-3.74, b.x + (b.x > 1 ? -1 : 1) * 1.26));
      const z = choice ? -choice * 16 - 2.05 : -1.04 - surge * 10;
      const y = (bird ? 1.41 : 0.14) + Math.sin(t * 4.5) * 0.096;
      const n = choice ? 1.23 : 0.72;
      const light = bird ? 0xff7724 : 0x70fff0;
      if (bird) {
        this.bird.put(x, y, z, n, n, n, white, 0, choice ? 0.12 : Math.PI);
        for (const s of [-1, 1])
          this.plumage.put(x + 0.12 * s, y, z, n, n, n, white, 0, s < 0 ? Math.PI : 0, 0.55 * Math.sin(t * 9));
        if (surge > 0) this.gem.put(x, y, z + 2, 0.68, 0.53, 7, 0xff9f16);
      } else this.deer.put(x, y, z, n, n, n, white, 0, choice ? -0.24 : Math.PI);
      this.orb.put(x, y + 0.36, z, 2.47, 2.47, 1, light, -this.angle);
      if (choice) {
        const on = bird === b.x < 0;
        this.seal.put(x, 0.07, z, 3.56, 3.56, 1, on ? 0xffffff : light, ground, 0, t);
        this.bar.put(x, 0.055, z, 3.98, 0.1, 0.21, light);
        if (on) this.orb.put(x, 0.06, z, 4.11, 4.11, 1, light, ground);
      }
      if (bond.freeze && b.boss) {
        const x = b.boss.x,
          z = -b.boss.d;
        this.sigil.put(x, 0.19, z, 8, 8, 1, 0x58fff9, ground, 0, -t);
        this.arc.put(x, 2.34, z, 6.2, 6.2, 1, 0x81ffff, -this.angle, 0, -t * 0.75);
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6,
            r = 2.95,
            k = Math.min(1, bond.freeze * 4, (2 - bond.freeze) * 5);
          this.gem.put(
            x + Math.cos(a) * r,
            2.35 + Math.sin(a) * r * 0.9,
            z + 1.1,
            0.42,
            k * (i % 2 ? 0.75 : 1.6),
            0.57,
            i % 2 ? 0xccfcff : 0x59d5ff,
            -this.angle,
            0,
            a - Math.PI / 2,
          );
        }
      }
    }
  }

  private drawSignature(b: Battle, t: number) {
    const m = b.journey!.signature;
    const x = m.x,
      ice = 0x65eaff,
      red = 0xff4025;
    const col = m.escape ? red : m.canAct(b) ? gold : m.aligned(b) ? 0x76ffcd : 0xffdb75;
    if (m.raid && (!m.finish || !m.landed)) {
      const village = b.journey!.route === 'village';
      const crate = village ? this.lockBox : this.strongbox;
      crate.put(m.targetX, 0, -9.53, 1.48, 1.48, 1.48, white, 0, -0.18 * Math.sign(m.targetX));
      this.seal.put(m.targetX, 0.1, -9.53, 3.5, 3.5, 1, gold, ground, 0, t);
    }
    if (m.opportunity(b) || m.trapped || m.bonus) {
      const tint = b.hero === 'mage' ? 0xc5a6ff : b.hero === 'paladin' ? gold : ice;
      this.seal.put(m.trapped ? m.x : b.x, 0.1, -1.3, 3.64, 3.64, 1, tint, ground, 0, t * 2);
    }
    if (m.finish) {
      const k = 1 - m.finish / 0.72;
      if (m.raid && m.landed)
        for (const side of [-1, 0, 1]) {
          if (b.journey!.route === 'village')
            this.army.put(m.targetX + side * 0.79, 0, -9.4 + k * 7, 0.8, 0.8, 0.8, ice);
          else
            this.coins.put(
              m.targetX + side * 0.79,
              1 + Math.sin(k * Math.PI) * 1.8,
              -9.4 + k * 7,
              1.25,
              1.25,
              1.25,
              gold,
              1,
              k * 5,
            );
        }
      const px = m.realm === 6 ? m.locked! : x;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        this.gem.put(
          px + 3 * k * Math.sin(a),
          1.8 + Math.sin(k * 3.14) * 2,
          -5 + 3 * k * Math.cos(a),
          0.28,
          0.62,
          0.27,
          m.landed ? gold : red,
          a,
          t + k * 6,
        );
      }
      this.arc.put(px, 1, -5, 2 + 5 * k, 2 + 5 * k, 1, m.landed ? ice : red, ground, 0, -t);
      return;
    }
    const d = m.realm === 1 ? 2 + (1 - m.phase) * 10 : 5.4;
    const px = m.realm === 6 && m.locked !== undefined ? m.locked : x;
    if (m.escape) this.danger.put(px, 0.07, -3, 3.62, 6.6, 1, white, ground);
    for (const side of [-1, 1]) {
      this.bar.put(px + side * (m.escape ? 1.8 : 1.18), 0.12, -d / 2, 0.07, 0.13, d, col);
    }
    this.sigil.put(px, 0.12, -d, 3.2, 3.2, 1, col, ground, 0, t);
    if (m.realm === 6) {
      const a = m.locked ?? b.x;
      const h = m.locked === undefined ? 5.1 : Math.max(0.4, (5.1 * m.remaining) / m.span);
      this.seal.put(x, 1.45, -d, 3.24, 3.24, 1, m.refuge || m.aligned(b) ? ice : gold, -this.angle, 0, t);
      this.gem.put(x, 1.45, -d, 1.4, 2, 1.4, 0x9977ff, 0, t);
      this.fire.uniforms.clock.value = t;
      this.flames.put(a, h + 1.24, -d - 0.63, 2.68, 4.1, 1, white, -this.angle);
      this.orb.put(a, h, -d + 0.64, 4, 4, 1, red, -this.angle);
      this.gem.put(a, h, -d + 0.92, 1.7, 1.7, 1.7, 0xffad42, t * 2, t * 3);
      this.arc.put(a, h, -d + 0.51, 2.6, 2.6, 1, 0xffd974, -this.angle, 0, t);
      this.arc.put(a, 0.25, -2.4, 2.3, 2.3, 1, red, ground, 0, t);
      return;
    }
    if (m.realm === 0) {
      for (let i = -5; i <= 5; i++) {
        const dx = i * 0.8;
        const h = 1.4 + 0.45 * Math.cos(i * 5 + t);
        if (Math.abs(x - dx) > 1.2)
          this.gem.put(dx, h * 0.5, -d, 0.68, h, 0.68, 0x46a842, 0, t, 0.24 * Math.sin(i));
      }
    } else if (m.realm === 1) {
      for (const side of [-1, 1]) {
        this.gem.put(x + side * 1.1, 1.1, -d + 0.7, 0.49, 2.4, 0.53, white, 1.1, 0, side * 0.28);
        for (let i = 0; i < 5; i++)
          this.bar.put(x + side * (0.5 + 0.19 * i), 0.12, -d - 1 - i * 0.4, 0.16, 0.16, 1.85, ice);
      }
    } else if (m.realm === 2) {
      this.fire.uniforms.clock.value = t;
      this.flames.put(m.anchor, 1.57, -d, 3.6, 4.6, 1, white, -this.angle);
      if (m.loaded) this.orb.put(b.x, 2.34, -1, 2.7, 2.7, 1, ice, -this.angle);
      else {
        this.gem.put(x, 1.3, -d, 1.33, 1.86, 1.31, ice, 0, t);
        this.arc.put(x, 1.27, -d, 2.8, 2.8, 1, ice, -this.angle, 0, t);
        return;
      }
    } else if (m.realm === 3) {
      // Inflating poison pod and hinged jaws. Teeth converge toward
      // the bite line, while a green ring tracks the hold visually.
      const open = m.loaded ? Math.min(1, m.remaining * 1.22) : 0.6 + 0.3 * m.power;
      const size = 0.6 + 0.62 * m.power;
      this.gem.put(x, 1.32, -d, 1.3 * size, 1.69 * size, 1.29 * size, 0x96ff5f, 0, t);
      this.orb.put(x, 1.32, -d, 3.1 * size, 3.1 * size, 1, 0xb5ff4a, -this.angle);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const dx = Math.sin(a),
          dy = Math.cos(a);
        this.gem.put(
          x + dx * 1.24,
          1.35 + dy * 1.14,
          -d - 0.19,
          0.71,
          1.1,
          0.45,
          i % 2 ? 0xfd4599 : 0xc62f89,
          0,
          0,
          -a,
        );
        if (i < m.power * 16) this.orb.put(x + dx, 1.35 + dy, -d + 0.62, 0.34, 0.34, 1, white, -this.angle);
      }
      for (const side of [-1, 1])
        for (let i = -3; i <= 3; i++) {
          const y = 1.44 + side * (open * 1.3 - 0.05 * i * i);
          this.gem.put(
            x + i * 0.45,
            y,
            -d + 0.6,
            0.7,
            0.62,
            0.68,
            m.loaded ? red : 0x791047,
            0,
            0,
            -side * i * 0.16,
          );
          this.gem.put(x + i * 0.45, y - side * 0.38, -d + 0.65, 0.28, 0.66, 0.3, 0xffefbe, 0, 0, -side * i * 0.1);
        }
      return;
    } else if (m.realm === 5) {
      for (let i = 0; i < 20; i++)
        this.orb.put(
          (i - 10) * 0.45,
          0.52 + 0.42 * Math.cos(i * 0.8 + 5 * t),
          -d - 1,
          1.4,
          1.54,
          1,
          0x19abcc,
          -this.angle,
        );
    } else if (m.realm === 7 && !m.refuge) {
      for (const side of [-1, 1]) {
        const w = 4 - side * x - 1.2;
        this.danger.put(side * (4 - w / 2), 0.12, -3, w, 6.7, 1, white, ground);
        for (let i = 0; i < Math.ceil(w); i++) {
          const n = side * (4 - (w * (i + 0.5)) / Math.ceil(w));
          this.orb.put(n, 0.2, -3, 1.45, 6, 1, 0xff8c32, ground);
          this.gem.put(n, 0.7 + 0.42 * Math.sin(t * 4 + i), -6.5, 0.53, 1.58, 0.5, gold, 0, t);
        }
      }
      this.orb.put(x, 0.21, -3, 3.1, 6.1, 1, 0x4f16f5, ground);
    }
    this.drawRelic(b, x, 1.36, d, t);
    const size = 2.96 - 1.13 * m.power;
    this.arc.put(x, 1.36, -d + 0.3, size, size, 1, col, -this.angle, 0, t * 2);
    this.orb.put(x, 1.36, -d, 3.67, 3.67, 1, col, -this.angle);
  }

  private drawEclipse(b: Battle, t: number) {
    const m = b.journey!.moon;
    if (m.round < 0) return;
    const x = m.target;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const y = 0.14 + Math.sin(i * 0.83 + t) * 0.075;
        const z = -5 - i * 4.4;
        this.gem.put(side * 4.1, y + 1.55, z, 0.7, 1.92, 0.61, 0xff6a26, 0, t);
        this.orb.put(side * 4.1, y + 1.55, z, 2.96, 2.96, 1, 0xff1c0f, -this.angle);
      }
    }
    if (m.resolved) {
      if (m.flare) this.arc.put(x, 0.19, -4.4, 4.9, 4.9, 1, 0xffc86b, ground, 0, t);
      return;
    }
    const pct = Math.max(0, m.left / m.duration);
    for (const s of [-1, 1]) {
      this.bar.put(x + 1.05 * s, 0.16, -2.8, 0.063, 0.15, 5.45, 0xffdf57);
      for (let i = 0; i < 8; i++) {
        const dx = x + ((4 * s - x) * i) / 8;
        this.seal.put(
          dx,
          0.53 + 0.09 * i,
          -5.7 - i * 0.42,
          0.84,
          0.65,
          1,
          0xffac20,
          -this.angle + (i % 2),
          0,
          t * 0.12,
        );
      }
    }
    this.seal.put(x, 0.09, -4.5, 2.05, 2.05, 1, 0xffd348, ground, 0, t);
    this.gem.put(x, 0.82, -5.8, 1.04, 1.56, 1.03, m.lined ? 0xfffbe8 : 0xffb300, 0, t);
    const color = m.locked ? 0xff3423 : m.lined ? 0x62fff2 : 0xff8b44;
    const d = m.locked ? 4.5 + pct * 10 : 14.5;
    const y = m.locked ? 0.5 + pct * 3 : 3.5;
    this.orb.put(m.aim, y, -d, 5.35, 5.35, 1, 0xff3105, -this.angle);
    this.fire.uniforms.clock.value = t;
    this.flames.put(m.aim, y + 0.87, -d - 1.25, 2.84, 4.77, 1, white, -this.angle);
    this.gem.put(m.aim, y, -d, 1.6, 1.77, 1.52, 0xffc628, t * 3, t * 4);
    for (let i = 0; i < 16; i++) {
      const a = t * 4 + i * 2.4;
      const k = (i * 0.055 + t * 1.43) % 1;
      this.orb.put(
        m.aim + Math.sin(a) * (0.64 + k),
        y + k * 2.68,
        -d + 0.48 - 2 * k,
        0.7 - k * 0.4,
        1.13 - k * 0.5,
        1,
        i % 2 ? 0xff3917 : 0xffd953,
        -this.angle,
      );
    }
    this.arc.put(m.aim, y, -d, 2.3, 2.3, 1, 0xffe08f, -this.angle, 0, t);
    this.sigil.put(m.aim, 0.23, -2.45, 3.08, 3.08, 1, color, ground, 0, -t);
    this.arc.put(m.aim, 0.25, -2.45, 3.1 + pct * 1.8, 3.1 + pct * 1.8, 1, color, ground, 0, t);
    if (m.locked) this.danger.put(m.aim, 0.09, -d / 2, 3.08, d + 0.57, 1, white, ground);
  }

  private drawObjectives(b: Battle) {
    if (b.winged) {
      for (const side of [-1, 1])
        for (let k = 0; k < 5; k++) {
          const x = b.x + side * (0.54 + 0.21 * k);
          this.gem.put(
            x,
            1.03 + k * 0.21 + Math.cos(this.reduceMotion ? 0 : b.time * 3) * 0.12,
            0.31,
            0.25,
            1.04,
            0.38,
            k % 2 ? 0xffe979 : gold,
            0,
            0,
            -side * 0.58,
          );
        }
    }
    const j = b.journey;
    if (!j) return;
    const t = this.reduceMotion ? 0 : b.time;
    if (
      j.echo &&
      !j.sealed &&
      !j.channel &&
      j.segment !== 'rift' &&
      !j.sailing &&
      !j.eclipse &&
      !j.crossing.drop &&
      !b.mastery?.star
    ) {
      const ready = !b.art.readyIn(b.time);
      const color = echoes[j.echo].color;
      if (ready && (j.echo === 'bounce' || j.echo === 'storm')) {
        for (const side of [-1, 1]) {
          if (j.echo === 'storm' && side === b.art.rail) continue;
          for (let i = 0; i < 5; i++) {
            const x = side * (3.11 + 0.16 * Math.sin(t * 4 - i));
            const z = -0.25 - i * 0.62;
            this.gem.put(x, 0.12, z, 0.74, 0.09, 0.28, color);
            this.orb.put(x, 0.11, z, 1.6, 1.5, 1, color, ground);
          }
        }
      }
      if (ready && j.echo === 'blast')
        for (let i = 0; i < 3; i++)
          this.gem.put((i - 1) * 0.46, 0.17, -1.8, 0.42, 0.31, 0.55, i < b.art.central ? 0xfffdc2 : color);
      if (ready && j.echo === 'venom')
        this.sigil.put(b.x, 0.09, 0, 1 + b.art.planted * 2, 1 + b.art.planted * 2, 1, color, ground, 0, t);
    }
    if (j.breakout.active && !j.special) this.drawBreakout(b, t);
    if (j.moth.time) {
      const f = j.moth,
        x = f.x,
        h = 2.34 + 0.25 * Math.sin(t * 4),
        z = -6.8;
      if (f.away) {
        const u = f.target(b);
        const ink = f.aimed(b) || f.waiting ? 0x66ffde : 0xffbd44;
        this.arc.put(u, 0.18, -3.42, 2.5, 2.5, 1, ink, ground, 0, t);
        this.sigil.put(u, 0.16, -3.42, 2.14, 2.14, 1, ink, ground, 0, -t);
        for (let k = 0; k < 9; k++) {
          const a = k / 9;
          this.orb.put(u + (x - u) * a, 0.55 + 1.6 * a, -3.42 - 3.38 * a, 0.32, 0.32, 1, ink, -this.angle);
        }
        for (const side of [-1, 1]) {
          this.army.put(u + side * 0.81, 0.34, -3.44, 0.67, 0.67, 0.67, ink, 0, -0.45 * side);
          for (const foot of [-1, 1])
            this.boots.put(
              u + side * 0.81 + foot * 0.08,
              0.53,
              -3.44,
              0.67,
              0.67,
              0.67,
              ink,
              foot * 0.53 * Math.cos(t * 10),
            );
        }
      }
      const color = f.late ? white : f.aimed(b) ? 0x53ffcf : gold;
      this.seal.put(x, h, z - 0.3, 3.34, 3.34, 1, color, -this.angle, 0, t);
      this.orb.put(x, h, z, 2.44, 2.44, 1, gold, -this.angle);
      this.gem.put(x, h, z + 0.16, 0.36, 1.06, 0.29, 0xffe083, -this.angle);
      this.sigil.put(x, 0.08, z, 2.4, 2.4, 1, color, ground);
      for (const side of [-1, 1]) {
        this.mothWings[side < 0 ? 0 : 1].put(
          x,
          h,
          z,
          1,
          1,
          1,
          white,
          -this.angle,
          side * (0.4 + 0.46 * Math.sin(t * 12)),
        );
      }
      for (let i = 0; i < 10; i++) {
        const p = (i * 0.1 + t * 0.6) % 1;
        this.orb.put(
          x + 0.99 * Math.sin(i * 43 + t),
          h - 0.7 - p * 2,
          z + 0.44,
          0.31,
          0.31,
          1,
          color,
          -this.angle,
        );
      }
    }
    this.drawBond(b, t);
    this.drawCompany(b, t);
    if (b.art.escort(b)) {
      for (const side of [-1, 1])
        for (let n = 0; n < 2; n++) {
          const x = side * 3.76,
            z = -1.25 - n * 1.18;
          this.army.put(x, 0.32 + 0.12 * Math.sin(t * 4 + n), z, 0.84, 0.84, 0.84, 0xffce5a, 0, side * 0.29);
          this.sigil.put(x, 0.14, z, 1.58, 1.58, 1, 0xffaa13, ground, 0, t);
          this.orb.put(x, 1, z, 1.33, 2.34, 1, 0xffaa37, -this.angle);
        }
    }
    const counter = j.counter;
    if (counter.life) {
      const p = counter.progress;
      if (b.hero === 'mage') {
        this.army.put(counter.x, 0.14, -1.24, 1.27, 1.27, 1.27, 0xcbabff);
        this.sigil.put(counter.x, 0.06, -1.24, 3, 3, 1, 0xbb65ff, ground, 0, 4 * t);
        this.orb.put(counter.x, 1.27, -1.1, 2.9, 3.54, 1, 0x8121ff, -this.angle);
      } else if (b.hero === 'ranger') {
        for (let n = 0; n < 24; n++) {
          const a = (n * Math.PI) / 12;
          const w = (0.48 + 0.2 * Math.cos(n * 4)) * (1 - p);
          const x = counter.x + Math.cos(a) * p * 17,
            z = -counter.d + Math.sin(a) * p * 31;
          if (Math.abs(x) < 4.7) {
            this.gem.put(x, 0.94, z, w, w * 6, w, 0x49fbff, 0, 0, -Math.cos(a) * 0.58);
            this.orb.put(x, 1, z, 2, 2.5, 1, 0x366aff, -this.angle);
          }
        }
        this.arc.put(counter.x, 0.24, -counter.d, 1 + p * 18, 1 + p * 18, 1, 0x53fdff, ground, 0, t * 4);
      } else {
        const z = -p * 38;
        for (let n = -7; n <= 7; n++) {
          const h = 1 + 0.5 * Math.cos(t * 15 + n);
          this.gem.put(n * 0.57, h * 0.68, z + n * n * 0.04, 0.57, h * 2.5, 0.79, 0xffbc13);
          this.orb.put(n * 0.57, 0.84, z + n * n * 0.04, 1.66, 3.13, 1, 0xff811b, -this.angle);
        }
      }
    }
    if (b.art.flare) {
      const k = 1 - b.art.flare / 0.72;
      const w = 1 + k * 12;
      const color = b.art.flareType === 'power' ? 0xffaf26 : 0xc77aff;
      this.arc.put(0, 0.22, -b.art.flareAt, w, w, 1, color, ground, 0, t);
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7;
        const x = w * 0.5 * Math.cos(a);
        if (Math.abs(x) > 4) continue;
        const z = -b.art.flareAt + w * 0.5 * Math.sin(a);
        this.gem.put(
          x,
          0.13 + Math.sin(k * Math.PI) * 0.9,
          z,
          0.31 * (1 - k),
          1.5 * (1 - k),
          0.44,
          color,
          Math.sin(a) * 0.66,
          0,
          -Math.cos(a) * 0.66,
        );
        this.orb.put(x, 0.37, z, 1.7 * (1 - k), 2 * (1 - k), 1, color, -this.angle);
      }
    }
    const drop = j.crossing.drop;
    if (drop) {
      const { x, d, vault } = drop;
      const color = vault ? 0xffca40 : 0x5fffea;
      const aligned = j.crossing.aligned(b.x);
      this.marker.put(x, 0.09, 0, 2 * j.crossing.catchWidth, 1.56, 1, aligned ? 0x7bff94 : color, ground);
      this.shade.put(x, 0.069, -d, 1.25, 0.72, 1, 0x130d1c, ground);
      const y = 0.94 + 0.075 * Math.sin(5 * t);
      this.orb.put(x, y, -d, 1.76, 1.76, 1, color, -this.angle);
      if (vault) {
        this.coins.put(x, y, -d, 1.65, 1.6, 1.65, 0xffad32, 1.13, t * 2.61);
        this.gem.put(x, y, -d + 0.23, 0.29, 0.56, 0.35, 0xffffad, 0, t);
      } else {
        this.lantern.put(x, y, -d, 0.88, 0.88, 0.88, white, -0.37, 0.31, 0.14 * Math.sin(t * 4));
      }
    }
    const squad = j.reserve;
    if (squad.ready || squad.flash) {
      const impact = squad.state === 'flanked' && b.boss;
      const p = impact ? Math.min(1, (1 - squad.flash) * 1.48) : 0;
      const target = impact || { x: 0, d: 1 };
      for (let i = 0; i < squad.size; i++) {
        const x = (i % 2 ? -3.73 : 3.73) * (1 - p) + p * target.x;
        const d = 1.8 + Math.floor(i / 2) * 0.65 + p * (target.d - 3);
        this.army.put(x, 0.08, -d, 0.55, 0.55, 0.55, gold);
        this.orb.put(x, 0.38, -d, 1.24, 1.3, 1, p ? gold : 0x58e3ff, -this.angle);
      }
      if (squad.state === 'rescued') this.seal.put(b.x, 1.4, -0.7, 4.5, 4.5, 1, 0x89fffd, -this.angle, 0, t);
    }
    const v = j.vanguard;
    if (v.line) {
      const x = Math.max(-2.9, Math.min(2.9, v.x));
      const raise = this.reduceMotion ? 1 : Math.min(1, (v.line.life - v.line.time) * 5);
      for (let i = 0; i < 6; i++) {
        const side = i - 2.5;
        const dx = x + side * 0.521;
        const z = -2.48 + side * side * 0.047;
        this.army.put(dx, 0.2, z, 0.58, 0.58, 0.58, 0x6dfbff);
        this.shields.put(dx, 0.56 + raise * 0.46, z + 0.26, 0.76, 1.21, 1, white, -0.32, side * 0.13);
      }
    }
    const pin = j.heroStar.pinned;
    if (pin) {
      this.sigil.put(pin.x, 0.13, -pin.d, 5.9, 5.9, 1, 0x66fcca, ground, 0, t);
      for (const side of [-1, 1]) {
        this.bar.put(pin.x + side * 1.42, 1.4, -pin.d, 0.16, 3.75, 0.14, 0x7effcf, -0.45, 0, side * 0.55);
        this.gem.put(pin.x + side * 2.24, 0.36, -pin.d + 0.86, 0.37, 0.87, 0.32, 0xffed8f, -0.45, 0, side * 0.55);
      }
    }
    if (j.heroStar.armed) this.orb.put(b.x, 3.27, -0.3, 2.72, 2.72, 1, 0x90ccff, -this.angle);
    if (j.signature.active) this.drawSignature(b, t);
    if (j.fury.active && j.fury.escort && b.boss) {
      const p = 1 - j.fury.returnTime / 1.68;
      const boss = b.boss;
      const color = j.route === 'village' ? 0x70fffc : gold;
      for (const side of [-1, 1])
        for (let n = 0; n < 3; n++) {
          const q = Math.min(1, p * (1.34 - n * 0.14)),
            s = q * q * (3 - 2 * q);
          const x = side * (3.6 - 0.54 * n) * (1 - s) + s * boss.x;
          const d = 1.2 + (boss.d - 2) * q;
          this.army.put(x, Math.sin(Math.PI * q) * 1.8, -d, 0.89, 0.89, 0.89, color);
          this.orb.put(x, 1 + Math.sin(Math.PI * q) * 1.8, -d, 2.18, 2.34, 1, color, -this.angle);
          this.bar.put(x, 0.28, -d + 1.24, 0.095, 0.05, 2.48, color);
        }
      this.seal.put(boss.x, 1.8, -boss.d + 1, 3 + p * 3, 3 + p * 3, 1, color, -this.angle, 0, 4 * t);
    } else if (j.fury.active && b.boss) {
      const f = j.fury;
      const p = f.returnTime ? 1 - f.returnTime / 0.58 : 0;
      const x = f.x + (b.boss.x - f.x) * p,
        d = 7 + (b.boss.d - 7) * p;
      const tint = f.gold || f.returnTime ? gold : f.aimed(b) ? 0x66ffef : 0xff6041;
      const y = 1.75 + 2.5 * Math.sin(p * Math.PI);
      this.drawRelic(b, x, y, d, t);
      this.seal.put(x, y, -d + 0.24, 2.66, 2.66, 1, tint, -this.angle, 0, 2 * t);
      this.orb.put(x, y, -d, 3.56, 3.56, 1, tint, -this.angle);
      if (!f.returnTime) {
        for (const side of [-1, 1]) this.bar.put(x + side * 1.36, 0.055, -3.5, 0.07, 0.06, 7, tint);
        this.sigil.put(x, 0.1, -d, 3.3, 3.3, 1, tint, ground, 0, t);
      }
    }
    const r = j.reversal;
    if (r.active) {
      const target = r.target(b);
      const col = r.held ? (r.late ? gold : 0x63ffe6) : j.rite.spec.color;
      const x = r.x;
      const d = r.flight ? 1.4 + (target.d - 1.4) * (1 - r.flight / 0.42) : r.held ? 1.4 : 8;
      if (!r.held) {
        this.drawSeal({ x, d, age: t }, b, col);
        this.sigil.put(x, 0.06, -d, 3.2, 3.2, 1, col, ground, 0, -t);
        this.bar.put(x, 0.08, -(d / 2), 0.11, 0.08, d, col);
      }
      const y = 1.94 + (r.held ? 1 : 0) + 2 * Math.sin((r.flight / 0.42) * Math.PI);
      this.drawRelic(b, x, y, d, t);
      this.orb.put(x, y, -d, 3.2, 3.2, 1, col, -this.angle);
      this.seal.put(x, y, -d + 0.1, 2.35, 2.35, 1, col, -this.angle, 0, t);
      if (r.held && !r.flight)
        this.sigil.put(
          target.x,
          2.45,
          -target.d + 1.7,
          3.4,
          3.4,
          1,
          b.inLane(target) ? col : white,
          -this.angle,
          0,
          -t,
        );
    }
    const star = b.mastery?.star;
    const x = star?.x ?? j.rite.cache;
    if (x !== undefined) {
      const color = star ? 0x63dfff : gold;
      const h = star ? 0.46 + (4.9 * star.time) / 2.85 : 1.33;
      const w = star ? 1.8 + (3 * star.time) / 2.85 : 1.8 + 1.28 * j.rite.charge;
      this.orb.put(x, 0.04, -0.72, 3.1, 3.1, 1, color, ground);
      if (star) {
        this.seal.put(x, 0.09, -0.72, 2.85, 2.85, 1, color, ground, 0, t);
        this.sigil.put(x, 0.1, -0.72, w, w, 1, color, ground, 0, -t);
      } else {
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          this.bar.put(
            x + 1.09 * Math.sin(a),
            0.22,
            -0.72 + 1.09 * Math.cos(a),
            0.81,
            0.2,
            0.18,
            i < j.rite.charge * 8 ? 0x72ffc3 : 0xffb329,
            0,
            a,
          );
        }
      }
      this.orb.put(x, h, -0.72, 2.05, 2.05, 1, color, -this.angle);
      if (star) {
        for (let i = 0; i < 3; i++)
          this.gem.put(x, h, -0.72, 0.28, 1.4, 0.28, 0xecffff, -this.angle, 0, (i * Math.PI) / 3 + t);
        this.gem.put(x, h + 0.7, -0.72, 0.16, 1.38, 0.16, color);
      } else {
        const angle = Math.PI / 2 - this.angle;
        const y = 2.38 + 0.08 * Math.cos(t * 3);
        const z = -1.68;
        this.coins.put(x, y, z, 2.17, 1.36, 2.17, 0xffcb48, angle);
        this.coins.put(
          x,
          y + Math.sin(this.angle) * 0.093,
          z + Math.cos(this.angle) * 0.093,
          1.68,
          1.2,
          1.68,
          0x73310e,
          angle,
        );
        this.gem.put(
          x,
          y + Math.sin(this.angle) * 0.211,
          z + Math.cos(this.angle) * 0.211,
          0.53,
          0.86,
          0.26,
          0xffea83,
          -this.angle,
        );
      }
    }
    if (j.lantern) {
      const y = 1.88 + 0.15 * Math.cos(t * 4);
      this.gem.put(b.x - 0.76, y, 0.14, 0.34, 0.62, 0.34, 0xffffa0, 0, t * 3);
      this.orb.put(b.x - 0.76, y, 0.14, 1.82, 1.82, 1, gold, -this.angle);
    }
    const age = b.time - b.art.lastEcho;
    if (j.echo && age < 0.58 && !j.breakout.active && !j.crossing.drop) {
      const color = echoes[j.echo].color;
      const p = age / 0.58;
      const size = 2.7 + (this.reduceMotion ? 0 : 3.7 * p);
      this.seal.put(b.x, 0.14, 0, size, size, 1, color, ground, 0, -t * 3);
      if (this.reduceMotion) return;
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const xx = b.x + side * (0.5 + i * 0.31) * (1 + p);
          const y = 0.8 + Math.sin(i * 0.39) * 1.25;
          const z = -p * (6 + i);
          this.gem.put(xx, y, z, 0.18 * (1 - p), 0.45 * (1 - p), 1.67 * (1 - p), color, 0, side * 0.4);
          this.orb.put(xx, y, z, 1.5 * (1 - p), 1.5 * (1 - p), 1, color, -this.angle);
        }
    }
  }

  private drawArts(b: Battle) {
    const alert = !!b.danger || !!b.journey?.reversal.active;
    for (const f of b.art.fields) {
      if (alert && f.d < 5) continue;
      const color = f.type === 'trap' ? (f.armed ? 0x5bffba : ice) : f.type === 'cloud' ? 0xaaff38 : 0xff6d22;
      if (f.type === 'trap') {
        // The snare remains active when a reward passes under it. Keep
        // the two lane markers and give the lettering the middle.
        for (const s of [-1, 1]) this.trace.put(f.x + s * 1.56, 0.071, -f.d, 0.46, 12.8, 1, color, ground);
        if (b.rows.some((row) => Math.abs(row.d + 1.83 - f.d) < 2.4)) continue;
        this.snares.put(f.x, 0.023, -f.d, 1, f.armed ? 1.56 : 1, 1);
        this.shade.put(f.x, 0.031, -f.d, 3.45, 2.21, 1, 0x070621, ground);
        this.orb.put(f.x, 0.324, -f.d, 2.86, 1.84, 1, color, ground);
        continue;
      }
      const w = f.type === 'trail' ? 1.62 : 3.51;
      this.orb.put(f.x, 0.17, -f.d, w * 1.34, w * 1.15, 1, color, ground);
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4;
        const p = (i * 0.34 + (this.reduceMotion ? 0 : b.time * 0.78)) % 1;
        const r = w * 0.39 * (1 - p);
        this.orb.put(
          f.x + Math.cos(a) * r,
          0.24 + p * 0.65,
          -f.d + Math.sin(a) * r,
          0.86 * (1 - p),
          1.59 * (1 - p),
          1,
          color,
          -this.angle,
        );
      }
    }
    b.art.spirits.forEach((spirit, i) => {
      if (alert && i >= 2) return;
      const x = Math.max(-3.96, Math.min(3.96, b.x + (i % 2 ? 1 : -1) * (1.22 + Math.floor(i / 2) * 0.83)));
      const y = 0.36 + Math.sin(3 * b.time + i) * 0.18;
      this.ghosts[Number(spirit.kind === 'skeleton')].put(
        x,
        y,
        -0.73,
        0.7,
        0.7,
        0.7,
        spirit.kind === 'shade' ? 0xb6afff : white,
      );
      this.orb.put(x, y + 0.7, -0.73, 1.64, 1.74, 1, spirit.kind === 'skeleton' ? 0x96ff97 : ice, -this.angle);
    });
    if (alert) return;
    for (const f of b.art.flashes) {
      const power = f.life / 0.26;
      const age = 1 - power;
      const radius = (this.reduceMotion ? 1.7 : 3.3) * power;
      this.orb.put(f.x, 1, -f.d, radius, radius, 1, f.color, -this.angle);
      if (!this.reduceMotion) {
        const width = f.lightning ? 2.75 : 1.98;
        this.impacts[Math.min(5, Math.floor(age * 6))].put(
          f.x,
          1,
          -f.d,
          width,
          width,
          1,
          f.color,
          -this.angle,
          0,
          f.x,
        );
      }
      if (!f.from) continue;
      const dx = f.x - f.from.x,
        dd = f.d - f.from.d;
      const distance = Math.hypot(dx, dd);
      if (distance < 0.1) continue;
      // Displace perpendicular to the path so side-to-side chains fork
      // just like long casts. Reshape the bolt only on the atlas beats.
      const electric = f.lightning && !this.reduceMotion;
      const steps = electric ? Math.min(15, Math.ceil(distance * 1.7) + 1) : 1;
      const beat = Math.floor(age * 6) + f.d;
      let x = f.from.x,
        d = f.from.d;
      for (let i = 1; i <= steps; i++) {
        const p = i / steps;
        const jitter = i === steps ? 0 : Math.sin(i * 17 + beat * 5) * Math.min(0.34, distance * 0.12);
        const nx = f.from.x + dx * p + (dd * jitter) / distance;
        const nd = f.from.d + dd * p - (dx * jitter) / distance;
        this.beamSegment(x, d, nx, nd, power, f.color);
        if (electric && i % 4 === 2)
          this.beamSegment(x, d, nx + (dd * 0.6) / distance, nd - (dx * 0.6) / distance, power * 0.46, f.color);
        x = nx;
        d = nd;
      }
    }
  }

  private beamSegment(x: number, d: number, nx: number, nd: number, power: number, color: number) {
    const length = Math.hypot(nx - x, nd - d);
    const angle = -Math.atan2(nx - x, nd - d);
    this.beams.put((x + nx) / 2, 1, -(d + nd) / 2, 0.49 * power, length + 0.045, 1, color, ground, 0, angle);
  }

  render(b: Battle, dt: number) {
    for (const batch of this.batches) batch.mesh.count = 0;
    for (const e of b.effects) this.emit(e);
    this.camera.position.x = this.shake * Math.sin(b.time * 98);
    this.shake = Math.max(0, this.shake - dt * 0.96);
    this.bridge(b);
    if (!b.journey?.riding) this.drawRoad(b);
    this.drawParty(b);
    const boss = b.boss;
    if (boss && boss.hp > 0 && !boss.hidden) {
      const protection = b.journey?.sealed ? gold : b.shielded ? ice : 0;
      this.aegis.update(b.time, this.reduceMotion, boss.x, 1.28, -boss.d, 2.78, protection, boss.hit > 0);
    } else this.aegis.reset();
    if (!b.journey?.riding) this.drawCombat(b);
    else for (const bat of b.units) if (bat.hp > 0) this.drawEnemy(bat, b);
    this.finishFrame(dt);
  }
  private pirateShip?: Batch;
  private drawCutter(b: Battle) {
    const j = b.journey!;
    const r = j.pirates;
    const sailing = j.sailing && r.won;
    if (!r.active && !sailing) return;
    const t = this.reduceMotion ? 0 : b.time;
    const x = sailing ? -Math.sign(r.lane) * 4.95 : r.x;
    const d = sailing ? 11 : r.d;
    const size = sailing ? 0.55 : 1;
    const y = (sailing ? 1 : 1.32) + Math.cos(3 * t) * 0.14;
    this.pirateShip ??= this.batch(skyCutter(), paint, 1);
    this.pirateShip.put(x, y, -d, size, size, size, r.won ? 0x74ffff : white, 0, 0, 0.049 * Math.cos(t * 1.65));
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++)
        this.bar.put(
          x + s * size * 1.95,
          y + size * 0.95,
          -d + 0.41 * size,
          0.093 * size,
          1.46 * size,
          0.089 * size,
          0xffcc61,
          0,
          0,
          t * 10 + k * 1.047,
        );
    if (sailing) {
      if (r.crew === 'away') {
        for (let k = 0; k < 6; k++)
          this.army.put(
            x + size * ((k % 3) - 1) * 0.78,
            y + 0.32,
            -d + 0.7 + Math.floor(k / 3) * 0.36,
            0.41,
            0.41,
            0.41,
            0xc2ffff,
          );
        this.orb.put(x, y, -d + 1, 1.68, 2.49, 1, 0x73ffff, -this.angle);
      }
      return;
    }
    if (r.settling) return;
    const target = r.aim(b);
    const hot = r.ready(b);
    const color = hot ? 0x65ffac : b.hero === 'mage' ? 0xb98bff : 0xffc423;
    this.sigil.put(target, 0.12, -4, 3.5, 3.5, 1, color, ground, 0, t);
    for (const s of [-1, 1]) this.bar.put(target + s * 1.36, 0.1, -2.92, 0.058, 0.045, 7.51, color);
    for (let k = 0; k < 4; k++) {
      const p = (t * 1.61 + k * 0.25) % 1;
      this.gem.put(target, 0.25 + p * 1.27, -4.5, 0.44 * (1 - p), 0.71 * (1 - p), 0.44 * (1 - p), color, 0, t * 3);
    }
    const f = Math.max(0, 1 - r.left / 2.8);
    const endX = x + (r.lane - x) * f;
    const z = -d + 1.45 + (d - 1.45) * f;
    const h = y + 0.7 - (y + 0.2) * f;
    for (let n = 0; n < 15; n++)
      this.gem.put(
        x + ((endX - x) * n) / 15,
        y + 0.7 + ((h - y - 0.7) * n) / 15,
        -d + 1.45 + (f * (d - 1.45) * n) / 15,
        0.12,
        0.14,
        0.34,
        n % 2 ? 0xff7431 : 0xffd576,
      );
    this.gem.put(endX, h, z, 0.76, 0.76, 1.4, 0xff3735, 0, 0, t * 5);
    this.orb.put(endX, h, z, 1.62, 1.62, 1, 0xff6428, -this.angle);
  }
  private drawRoad(b: Battle) {
    if (b.journey) this.drawCutter(b);
    for (const row of b.rows) {
      if (b.journey?.sky.gate === row) {
        for (const side of [-1, 1]) this.orb.put(side * 2.09, 0.036, -row.d - 1.83, 6.1, 6.1, 1, 0x7dffbb, ground);
      }
      this.gate(row.left, -2.099, row.d, b.x <= 0);
      this.gate(row.right, 2.099, row.d, b.x > 0);
    }
    if (this.lastGrate) {
      const d = this.lastGrate.distance - b.distance;
      if (d < -8) this.lastGrate = undefined;
      else if (d <= 0) this.grate(this.lastGrate.x, d);
    }
    for (const wall of b.walls) {
      this.grate(wall.x, wall.d);
      if (wall.d < 1) this.lastGrate = { x: wall.x, distance: b.distance + wall.d };
    }
    const accent = realmColors[b.realm];
    for (const crystal of b.relics) {
      const { x, d } = crystal,
        y = 1.22 + 0.12 * Math.sin(b.time * 3.7);
      this.seal.put(x, 0.074, -d, 1.93, 1.93, 1, accent, ground, 0, b.time);
      this.orb.put(x, y, -d, 3.15, 3.15, 1, accent, -this.angle);
      this.gem.put(x, y, -d, 0.83, 1.58, 0.81, accent, 0, b.time * 2.8);
      this.sigil.put(x, y, -d + 0.37, 1.6, 1.6, 1, 0xffffc5, -this.angle, 0, b.time * 0.64);
      for (const sign of [-1, 1]) {
        this.gem.put(
          x + Math.cos(b.time * 3) * 0.67 * sign,
          y + 0.13,
          -d + Math.sin(b.time * 3) * 0.61 * sign,
          0.28,
          0.53,
          0.28,
          gold,
        );
      }
    }
    if (b.blessing > 0 && !b.journey?.breakout.active && !b.journey?.crossing.drop)
      this.seal.put(b.x, 0.08, 0, 3.5, 3.5, 1, accent, ground, 0, -b.time);
    for (const coin of b.coins) {
      const z = -coin.d,
        y = 0.67 + 0.121 * Math.sin(b.time * 6 + z);
      this.coins.put(coin.x, y, z, 1, 1, 1, 0xffb21d, 1.15, b.time * 4);
      this.orb.put(coin.x, y, z, 1.37, 1.37, 1, gold, -this.angle);
    }
    for (const s of b.strikes) {
      if (s.delay && s.delay > 0) continue;
      // This front reaches the leader at the exact instant that damage resolves.
      const d = (15 * s.time) / s.life;
      const w = s.width * 2;
      const fire = s.type === 'fire',
        hex = s.type === 'hex';
      this.danger.put(s.x, 0.084, -d / 2, w, d + 0.57, 1, white, ground);
      this.bar.put(s.x, 0.085, 0, w, 0.095, 0.21, 0xff331d);
      // A pair of white-gold chevrons opens on the same frame as a perfect dodge.
      if (b.journey && b.danger === s && s.time <= perfectWindow) {
        const edge = s.x > b.x ? -1 : 1;
        for (const side of [-1, 1]) {
          const x = s.x + edge * (s.width + 0.23);
          this.bar.put(x, 1.16 + side * 0.16, 0, 0.56, 0.116, 0.16, 0xfffece, -this.angle, 0, -side * edge * 0.7);
        }
        this.seal.put(b.x, 0.14, 0, 2.59, 2.59, 1, 0xffe37a, ground, 0, b.time);
      }
      if (s.type === 'realm') {
        this.realmAttack(s.x, d, w, accent, b.time);
        continue;
      }
      if (s.type === 'wheel') {
        const spin = this.reduceMotion ? 0 : b.time * (s.x < 0 ? 6 : -6);
        const radius = s.width * 0.81;
        this.shade.put(s.x, 0.094, -d, w, w, 1, 0x220711, ground);
        this.blades.put(s.x, 0.56, -d, radius, radius, radius, white, 0, spin);
        this.arc.put(s.x, 0.58, -d, w * 1.33, w * 1.33, 1, 0xff5620, ground, 0, spin);
        this.sigil.put(s.x, 0.96, -d, 1.24, 1.24, 1, 0xff9624, -this.angle, 0, -spin);
        for (const side of [-1, 1]) {
          this.trace.put(s.x + side * radius * 0.78, 0.37, -d - 1.12, 0.95, 3.28, 1, 0xff440d, ground);
        }
        continue;
      }
      if (fire) {
        const t = this.reduceMotion ? 0 : b.time;
        this.fire.uniforms.clock.value = t;
        const angle = this.angle * 0.87,
          height = 2.9;
        this.flames.put(
          s.x,
          0.08 + (Math.cos(angle) * height) / 2,
          -d - (Math.sin(angle) * height) / 2,
          w,
          height,
          1,
          white,
          -angle,
        );
        for (let i = 0; i < 22; i++) {
          const age = (t * (0.82 + (i % 5) * 0.085) + i * 0.635) % 1;
          const x = s.x + w * ((i + 0.5) / 22 - 0.5) + 0.11 * Math.sin(t * 6 + i);
          if (i % 4 === 0) this.orb.put(x, 0.33, -d, 1.95, 1.48, 1, 0xff5808, -this.angle);
          const size = (1 - age) * 0.09;
          this.spark.put(
            x,
            0.47 + age * 1.74,
            -d - age * (1.5 + (i % 3) * 0.4),
            size,
            size * 3,
            size,
            i % 2 ? 0xffdf4c : 0xff7514,
            -0.79,
            0,
            0.31 * Math.cos(t + i),
          );
        }
        continue;
      }
      this.bar.put(s.x, 0.21, -d, w, 0.267, 0.243, hex ? 0xcf37ff : 0xff6932);
      const chunks = Math.ceil(w / 0.67);
      for (let i = 0; i < chunks; i++) {
        const x = s.x + ((i + 0.5) / chunks - 0.5) * w;
        const y = 0.559 + 0.18 * Math.sin(b.time * 14 + i);
        const color = hex ? 0xde44ff : 0xff4128;
        this.orb.put(x, y, -d, 1.79, 1.79, 1, color, -this.angle);
        if (hex) {
          this.gem.put(x, y, -d, 0.56, 1.12, 0.57, 0xff95ff, -0.78, b.time * 3);
          this.spark.put(x, y + 0.42, -d - 0.72, 0.36, 0.5, 2, color, 0.45);
        } else this.bar.put(x, y, -d, 0.597, 0.744, 0.59, 0x8c3c34, b.time * 6, i);
      }
    }
  }
  private drawCombat(b: Battle) {
    this.drawObjectives(b);
    this.drawArts(b);
    for (const unit of b.units) this.drawEnemy(unit, b);
    const underFire = !!b.danger;
    // Repeated additive trails are much brighter than a single shaft.
    // Draw the arrows themselves and budget glows per depth band.
    let glowBands = 0;
    for (const bolt of b.bolts) {
      const y =
        1 +
        (bolt.d / bolt.target.d) *
          (size[bolt.target.kind] - 1 + (bolt.target.kind === 'bat' || bolt.target.kind === 'skimmer' ? 0.8 : 0));
      const color = bolt.burst
        ? 0xff8224
        : bolt.echo
          ? 0x93ffd8
          : bolt.frost
            ? ice
            : b.starTime || bolt.counter
              ? gold
              : (b.gear.weapon?.light ?? heroes[b.hero].color);
      // All the action is in the relic lane while the boss is invulnerable.
      // Keep real shots at adds, but spare the target the bright additive trails.
      if (b.journey?.reversal.active || (b.journey?.sealed && bolt.target.boss)) {
        if (!bolt.target.boss) this.gem.put(bolt.x, y, -bolt.d, 0.075, 0.08, 0.52, color);
        continue;
      }
      if (bolt.counter) this.sigil.put(bolt.x, y, -bolt.d, 1.86, 1.86, 1, gold, -this.angle);
      if (b.hero === 'paladin') {
        const scale = bolt.counter ? 1.26 : 0.76;
        this.hammers.put(
          bolt.x,
          y,
          -bolt.d,
          scale,
          scale,
          scale,
          white,
          -this.angle,
          0,
          this.reduceMotion ? 0 : bolt.d * 0.83 + bolt.x,
        );
      } else if (b.hero === 'ranger') {
        const aim = Math.atan2(bolt.target.x - bolt.x, Math.max(0.18, bolt.target.d - bolt.d));
        this.arrows.put(bolt.x, y, -bolt.d, 1, 1, 1, white, 0, -aim);
      } else {
        this.gem.put(bolt.x, y, -bolt.d, 0.22, 0.21, 0.76, 0xf1ffff);
        if (!this.reduceMotion && !underFire && !bolt.frost) {
          const a = bolt.d * 1.72;
          for (const side of [-1, 1])
            this.spark.put(
              bolt.x + side * Math.sin(a) * 0.11,
              y + side * Math.cos(a) * 0.11,
              -bolt.d + 0.29,
              0.09,
              0.08,
              0.46,
              color,
            );
        }
      }
      if (bolt.frost) {
        for (const side of [-1, 1])
          this.gem.put(bolt.x + side * 0.105, y, -bolt.d + 0.21, 0.115, 0.16, 0.59, 0xb1f5ff, 0, side * 0.48);
      }
      const band = 1 << Math.max(0, Math.min(30, Math.floor(bolt.d)));
      if (underFire || glowBands & band) continue;
      glowBands |= band;
      const glow = bolt.frost ? 1.36 : 0.96;
      this.orb.put(bolt.x, y, -bolt.d, glow, glow, 1, color, -this.angle);
      this.trace.put(
        bolt.x,
        y,
        -bolt.d + 0.68,
        bolt.frost ? 1.24 : 0.78,
        bolt.frost ? 3.45 : 2.45,
        1,
        color,
        ground,
      );
    }
  }
  private finishFrame(dt: number) {
    for (const p of this.particles) {
      p.x += p.dx * dt;
      p.y += p.dy * dt;
      p.z += p.dz * dt;
      p.dy -= 13 * dt;
      p.ttl -= dt;
      const n = Math.max(0, p.ttl / p.lifetime);
      this.spark.put(p.x, p.y, p.z, 0.16 * n, 0.4 * n, 0.16 * n, p.color, p.dx, p.dz, p.dy);
    }
    this.particles = this.particles.filter((p) => p.ttl > 0);
    for (const batch of this.batches) batch.flush();
    this.renderer.render(this.scene, this.camera);
  }
}
