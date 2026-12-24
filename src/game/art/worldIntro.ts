import * as THREE from 'three';
import { sound } from '../audio';
import { buildBridgeEnvironment, buildCastleFinish, buildCommanderModel, disposeObject3D,
  getLaneLayout, type BridgeEnvironment } from '../models';
import { BattleScene } from '../perf';
import { commanderAtStage } from '../progression';
import type { BiomeId, WorldDefinition } from '../types';
import { Facets, painted } from './facets';
import { filmMoon } from './hollow';
import { Legend } from './legend';
import { colors } from './spans';
import { TitanOmen } from './titan';

const direction = {
  canyon:  { color: 0xffbf56, line: 'I held this bridge alone. Will you?', side: 1 },
  magma:   { color: 0xff732c, line: 'The last army left only ash.', side: -1 },
  frost:   { color: 0x81f5ff, line: 'They’re still here. Under the ice.', side: 1 },
  toxic:   { color: 0xbaff59, line: 'Go on. Take a deep breath.', side: -1 },
  crimson: { color: 0xff739c, line: 'I’ve watched you fall a thousand times.', side: 1 },
  hollow:  { color: 0xb9ffe0, line: 'Everyone you left behind is still marching.', side: -1 },
  titan:   { color: 0x6ff0dc, line: 'Look down. It’s already climbing.', side: 1 },
  // The event opens straight into play. This entry only completes the table.
  holiday: { color: 0xffe08a, line: 'Somebody has to save the holidays.', side: 1 },
};
const CUT = 2.35, IMPACT = 2.98, CLOSE = 4.32, END = 6.95;
const HANDOFF = 1.24;
const smooth = THREE.MathUtils.smoothstep;

/** An isolated shot of the far end of the bridge. Only the scenery is borrowed
 * during a run. Replays own their scenery and never load a stage or touch a save. */
export class WorldIntro {
  private readonly scene = new BattleScene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, .15, 320);
  private readonly env: BridgeEnvironment;
  private readonly parent: THREE.Object3D | null;
  private readonly hero;
  private readonly legend;
  private readonly light = new THREE.DirectionalLight();
  private readonly ring;
  private readonly pieces;
  private readonly glow;
  private readonly dial = new THREE.Group();
  private readonly moon: THREE.Mesh | null = null;
  private omen: TitanOmen | null = null;
  private readonly dummy = new THREE.Object3D();
  private readonly overlay = document.getElementById('world-intro')!;
  private readonly title = document.getElementById('intro-location')!;
  private readonly quote = document.getElementById('intro-quote')!;
  private readonly skip = document.getElementById('intro-skip')!;
  private readonly focus = document.activeElement;
  private time = 0;

  constructor(world: WorldDefinition, skip: () => void, scenery?: BridgeEnvironment) {
    const { biome } = world;
    const { color, line } = direction[biome];
    const commander = commanderAtStage(world.stageIds[world.stageIds.length - 1])!;
    this.env = scenery ?? buildBridgeEnvironment(biome, 3);
    this.parent = this.env.root.parent;
    const theme = this.env.theme;
    this.scene.background = new THREE.Color(theme.sky);
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity * .85);
    const key = new THREE.DirectionalLight(theme.sun, 2.15);
    key.position.set(6, 12, 7);
    this.light.color.setHex(color);
    this.light.position.set(-5, 5, -8);
    const keep = buildCastleFinish(getLaneLayout(this.env.laneCount).bridgeWidth, biome);
    keep.position.z = -34;
    this.scene.add(keep, key, this.light, new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, 1.45));

    this.hero = buildCommanderModel(commander.id, true);
    this.hero.root.scale.setScalar(5.25);
    this.legend = new Legend(this.hero.torso, biome, true);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 72),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(0, .1, -16);
    this.pieces = new THREE.InstancedMesh(
      biome === 'toxic' ? new THREE.IcosahedronGeometry(1) : new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({ toneMapped: false }), 112);
    this.pieces.frustumCulled = false;
    const tint = new THREE.Color(color), highlight = new THREE.Color(0xfff9cc);
    for (let i = 0; i < this.pieces.count; i++) {
      this.pieces.setColorAt(i, tint.setHex(color).lerp(highlight, (i % 7) * .1));
    }
    const halo = document.createElement('canvas');
    halo.width = halo.height = 128;
    const ctx = halo.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(.45, '#ffffff66');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    // It hangs low enough to pass through the deck, so run out before the stone can cut it off straight
    const foot = ctx.createLinearGradient(0, 60, 0, 98);
    foot.addColorStop(0, '#fff');
    foot.addColorStop(1, '#fff0');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = foot;
    ctx.fillRect(0, 0, 128, 128);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(halo),
      color, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.glow.position.set(0, 5, -19);
    this.glow.scale.setScalar(18);
    if (biome === 'crimson') {
      // Twelve gilt hour marks, a double bezel and a pair of counter-rotating hands.
      const face = new Facets();
      for (let i = 0; i < 60; i++) {
        const a = i * Math.PI / 30;
        const r = i % 5 ? 5.7 : 5.3;
        face.triangle([5.88 * Math.cos(a - .022), 5.88 * Math.sin(a - .022), 0],
          [5.88 * Math.cos(a + .022), 5.88 * Math.sin(a + .022), 0],
          [r * Math.cos(a), r * Math.sin(a), 0], 0xffefb5);
      }
      this.dial.add(painted(face));
      for (const r of [5.97, 6.14]) this.dial.add(new THREE.Mesh(new THREE.RingGeometry(r, r + .055, 90),
        new THREE.MeshBasicMaterial({ color: 0xffcf62, toneMapped: false })));
      for (const length of [5.6, 4.6]) {
        const hand = new Facets();
        hand.gem(0, length / 2, .1, .14, length, 0xffe486);
        this.dial.add(painted(hand));
      }
      this.dial.position.set(0, 5.1, -18.4);
      this.scene.add(this.dial);
    }
    if (biome === 'hollow') {
      this.moon = filmMoon(16);
      this.scene.add(this.moon);
    }
    if (biome === 'titan') {
      this.omen = new TitanOmen(colors.titan);
      this.omen.update(-1);
      this.scene.add(this.omen.root);
    }
    this.scene.add(this.hero.root, this.glow, this.ring, this.pieces, this.env.root);

    this.overlay.style.setProperty('--flare', '#' + color.toString(16));
    this.title.querySelector('small')!.textContent = 'Chapter ' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][world.id - 1];
    this.title.querySelector('strong')!.textContent = world.name;
    this.quote.querySelector('small')!.textContent = commander.name;
    this.quote.querySelector('strong')!.textContent = '“' + line + '”';
    this.title.style.opacity = this.quote.style.opacity = '0';
    this.overlay.style.setProperty('--black', '1');
    this.overlay.style.setProperty('--progress', '0');
    this.overlay.style.setProperty('--pulse', '0');
    this.overlay.hidden = false;
    this.overlay.parentElement!.classList.add('watching-intro');
    this.skip.onclick = skip;
    if (this.focus?.matches(':focus-visible')) this.skip.focus({preventScroll: true});
  }

  /** Real time, independent of Turbo, the combat clock and the game's RNG. */
  frame(dt: number, renderer: THREE.WebGLRenderer, aspect: number, handoff: (progress: number) => void): boolean {
    const prev = this.time;
    const t = this.time += THREE.MathUtils.clamp(dt, 0, .1);
    const duration = this.parent ? END + HANDOFF : END;
    if (t >= duration) return false;
    this.overlay.style.setProperty('--progress', String(t / duration));
    if (t >= END) {
      this.restoreBridge();
      this.overlay.style.setProperty('--black', String(1 - smooth(t, END, END + .2)));
      this.quote.style.opacity = '0';
      handoff(smooth(t, END, duration));
      return true;
    }
    const biome = this.env.biome;
    const { side } = direction[biome];
    if (prev < CUT - .22 && t >= CUT - .22) sound.playAction('swing');
    if (prev < IMPACT && t >= IMPACT) {
      sound.playMaceSlam(true);
      if (biome === 'magma') sound.playLava(true);
      if (biome === 'frost') sound.playShieldShatter();
      if (biome === 'toxic') sound.playSummon();
      if (biome === 'canyon') sound.playAction('rubbleFall');
      if (biome === 'crimson') sound.playTimeWarp(true);
      if (biome === 'hollow') sound.playToll();
      if (biome === 'titan') sound.playDeepCall();
    }
    if (prev < CLOSE && t >= CLOSE) sound.playAction('ironCrash');

    const age = t - IMPACT;
    const pulse = age < 0 ? 0 : Math.exp(-6 * age);
    const fall = smooth(t, CUT, IMPACT);
    const rise = smooth(t, IMPACT, CLOSE);
    const hero = this.hero.root;
    hero.visible = t >= CUT;
    const floating = biome === 'toxic' || biome === 'crimson' || biome === 'hollow';
    const lift = floating ? (.68 + .22 * Math.sin(t * 4)) * rise : 0;
    const height = biome === 'magma' ? -9 * (1 - fall)
      : floating ? 9 * (1 - fall) : 12 * (1 - fall * fall);
    hero.position.set(0, height + lift, -16 - (1 - fall) * 4);
    hero.rotation.y = Math.PI + side * (.85 * (1 - fall) - .25 * (1 - rise) + .11 * Math.sin(t * 2));
    this.hero.torso.position.y = -.13 * pulse;
    this.hero.torso.rotation.x = -.24 * pulse + .024 * Math.sin(t * 3);
    this.hero.leftLeg.rotation.x = .6 * (1 - fall);
    this.hero.rightLeg.rotation.x = -.5 * (1 - fall);
    this.legend.update(dt, age > .18 ? .25 : 1, t);
    this.light.intensity = 2 + pulse * 10;
    this.hero.armorMat.emissiveIntensity = .55 + pulse * 2;
    this.glow.material.opacity = .32 + .55 * pulse;
    if (biome === 'crimson') {
      this.dial.scale.setScalar(smooth(age, 0, .58));
      this.dial.rotation.z = 1.5 * Math.min(age, 1.1) - .7 * age;
      this.dial.children[3].rotation.z = 2.6 * age;
      this.dial.children[4].rotation.z = -1.2 * age;
    }
    this.omen?.update(age);
    this.effects(biome, age);

    const cam = this.camera;
    cam.aspect = aspect;
    if (t < CUT) {
      // Sweep across the parapet and level out on the empty gate.
      const u = t / CUT;
      cam.position.set(side * (12 - 13 * u), 16 - 13 * u, 19 - 15 * u);
      cam.lookAt(0, 3 + u, -27);
      cam.rotateZ(side * -.065 * (1 - u));
      cam.fov = 48 - 6 * u;
    } else if (t < CLOSE) {
      // Let the landing kick the lens, then arc round the opening wings.
      const u = (t - CUT) / (CLOSE - CUT);
      cam.position.set(side * (-7 + 10 * u) + .15 * pulse * Math.sin(age * 65),
        1.25 + 2.2 * u + .32 * pulse * Math.sin(age * 53), 5 - u * 5);
      cam.lookAt(0, 3.7 + lift + 6 * (1 - fall), -16);
      cam.fov = 54 + 5 * pulse;
    } else {
      const u = (t - CLOSE) / (END - CLOSE);
      cam.position.set(side * (3.4 - 4.8 * u), 3.1 + 1.15 * u, -5.2 - 2.1 * u);
      cam.lookAt(0, 4.56 + lift + u * .36, -16);
      cam.fov = 41;
    }
    if (this.moon) {
      // From his entrance a greater moon climbs behind him. It keeps pace with the lens, always
      // in front of the one painted on the sky, so a wide screen never shows two.
      this.moon.visible = t >= CUT;
      this.moon.position.set(cam.position.x + 8.5, 3 + 6 * smooth(t, CUT, CLOSE), cam.position.z - 57);
    }
    cam.updateProjectionMatrix();
    this.env.sky.scale.setScalar(1.88);
    this.env.motes.advance(t, 0, renderer.domElement.height);
    renderer.render(this.scene, cam);

    this.title.style.opacity = String(smooth(t, .18, .56) * (1 - smooth(t, 1.94, CUT)));
    this.quote.style.opacity = String(smooth(t, CLOSE, CLOSE + .22) * (1 - smooth(t, END - .5, END)));
    this.overlay.style.setProperty('--black', String(1 - smooth(t, 0, .35) + smooth(t, END - .36, END)));
    this.overlay.style.setProperty('--pulse', String(pulse * .36));
    return true;
  }

  private effects(biome: BiomeId, age: number) {
    this.ring.visible = age >= 0 && age < .85;
    this.ring.scale.setScalar(.45 + 14 * Math.max(0, age));
    this.ring.material.opacity = 1 - smooth(age, 0, .85);
    this.pieces.visible = age >= 0;
    if (age < 0) return;
    const p = this.dummy;
    for (let i = 0; i < this.pieces.count; i++) {
      const seed = (i * 37 % 101) / 101;
      const a = i * 2.4, speed = 4 + seed * 9;
      const size = .04 + (i % 9) * .014;
      let radius = 1 + speed * age, y = age * (7 + (i % 13) - 13 * age);
      p.rotation.set(age * 4, a, age * 6);
      p.scale.set(size, size * 1.8, size);
      if (biome === 'frost' && i < 20) {
        // The first ring freezes into a crown of leaning ice spires.
        radius = 3.8 + seed;
        y = .1;
        p.scale.set(.48, (3 + seed * 5) * smooth(age, seed * .35, .6 + seed * .35), .48);
        p.rotation.set(0, -a, -.32);
      } else if (biome === 'magma') {
        const phase = (age * .78 + seed) % 1;
        radius = 2 + 2 * phase;
        y = phase * (29 + i % 12) * (1 - phase);
        p.scale.y *= 3.2;
      } else if (biome === 'toxic') {
        radius = 2.2 + Math.sin(a + age) * 1.3;
        y = (age * speed * .38 + seed * 3) % 10;
      } else if (biome === 'hollow') {
        // Lamp-lit wisps wind up out of the ground and stay with him.
        radius = 2.4 + seed * 2.6 + Math.sin(age * 1.3 + i) * .4;
        y = (age * (1.1 + seed * 1.6) + seed * 9) % 9;
        const glow = smooth(age, 0, .4) * (1 - smooth(y, 6.5, 9)) * smooth(y, 0, .8);
        p.scale.set(size * glow, size * 2.4 * glow, size * glow);
        p.rotation.set(0, a, 0);
      } else if (biome === 'titan') {
        // Spray: a ring of it bursts off the deck, and the rest streams back over the hero from the wave.
        if (i % 2) {
          radius = 2.4 + speed * 0.7 * age;
          y = age * (13 + (i % 11) - 15 * age);
          p.scale.set(size, size * 3, size);
        } else {
          const phase = (age * 0.42 + seed) % 1;
          p.position.set(((i * 53 % 113) / 113 - 0.5) * 30, 15 - 19 * phase * phase, -40 + 26 * phase);
          p.scale.setScalar(size * 1.3 * smooth(age, 0.4, 1.4));
          p.updateMatrix();
          this.pieces.setMatrixAt(i, p.matrix);
          continue;
        }
      } else if (biome === 'crimson') {
        const orbit = Math.min(age, 1.1) * 2 - age;
        radius = 3 + seed * 3;
        y = 5 + radius * Math.sin(a + orbit);
        p.position.set(radius * Math.cos(a + orbit), y, -17 - seed * 2);
        p.rotation.set(0, 0, a + orbit);
        p.scale.set(.06, .15, .06);
      }
      if (biome !== 'crimson') {
        const angle = a + (biome === 'toxic' ? age * 1.8 : biome === 'hollow' ? age * .7 : 0);
        const z = Math.sin(angle) * radius;
        // Keep the lens clear of near-side ice and the rising lava curtain.
        const behind = (biome === 'frost' && i < 20) || biome === 'magma';
        p.position.set(Math.cos(angle) * radius, y, -16 + (behind ? -Math.abs(z) : z));
      }
      p.updateMatrix();
      this.pieces.setMatrixAt(i, p.matrix);
    }
    this.pieces.instanceMatrix.needsUpdate = true;
  }

  private restoreBridge() {
    if (this.parent && this.env.root.parent === this.scene) {
      this.env.sky.scale.setScalar(1);
      this.parent.add(this.env.root);
    }
  }

  dispose() {
    this.restoreBridge();
    disposeObject3D(this.scene);
    this.skip.onclick = null;
    this.overlay.hidden = true;
    this.overlay.parentElement!.classList.remove('watching-intro');
    if (this.focus instanceof HTMLElement) this.focus.focus({ preventScroll: true });
  }
}
