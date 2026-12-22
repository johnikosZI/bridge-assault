import * as THREE from 'three';
import { FxSprites } from '../game/fxSprites';
import { QUALITY, lit } from '../game/perf';
import { SOLDIER_HIP_Y, SOLDIER_LEG_X, createTrooperMaterial, getEquippedTrooperGeometry } from '../game/soldiers';
import { symbol } from '../ui/icons';
import { CAP, CROWN_H, ClimbRun, FORK_FROM, FORK_TO, LOCKS, RUNES, START_H, T, type ClimbEvent, type Swat } from './climbRun';
import { Colossus, Decal, Storm, buildHand, newSpot, parts, placeOn, spot, textures } from './colossusArt';
import { Stage, makeLabel, mulberry, type Game, type Label } from './kit';

const CLIMBER = 1.3;
const FALLERS = 26;
const FALL_SECONDS = 4.6;
/** Recruits drawn on ledges at once. */
const WAITING = 24;
const BODIES = CAP + FALLERS + WAITING;
const RUNGS = 300;
const BARNACLES = QUALITY.mobile ? 170 : 280;

const INTRO_SECONDS = 2.6;
/** The victory sequence: the giant sways, falls away into the sea, then the crown bobs up with the squad on it. */
const REEL_END = 1.5;
const SPLASH_AT = 4.1;
const FLOAT_AT = 5.4;
const TOPPLE_SECONDS = 8.2;
const LOST_SECONDS = 2.6;

const RUNE_ICON = symbol('M12 2a10 10 0 1 0 .1 0M12 6l5 8-5-3-5 3zM9 17l3 2 3-2');
const TEAL = 0x64f5e0;
const GOLD = 0xffc04d;

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, tinted = false): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  if (tinted) {
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, white);
  }
  return mesh;
}

function flush(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  if (!count) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = true;
}

interface Faller { t: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number }

class ClimbGame implements Game {
  readonly run: ClimbRun;
  private giant = new Colossus();
  private storm = new Storm();
  private fx = new FxSprites();
  /** Everything that lives on the giant, so it shrinks and topples with it. */
  private rig = new THREE.Group();

  private bodies: THREE.InstancedMesh;
  private legs: THREE.InstancedMesh;
  private limbs: THREE.InstancedMesh;
  private chutes: THREE.InstancedMesh;
  private drawnBodies = 0;
  private fallers: Faller[] = Array.from({ length: FALLERS }, () => ({ t: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 }));
  private nextFaller = 0;

  private ledges: THREE.InstancedMesh;
  private ledgeLabels: Label[] = [];
  private runes: THREE.InstancedMesh;
  private pits: THREE.InstancedMesh;
  private lids: THREE.InstancedMesh;
  private links: THREE.InstancedMesh;
  private linkChain: number[] = [];
  private rocks: THREE.InstancedMesh;
  private spray: THREE.InstancedMesh;
  private hands = [buildHand(), buildHand()];
  private shadows: Decal[];
  private columns: Decal[];
  private lift: Decal;
  private chainGlow: Decal;
  private plateTime = 0;

  /** 'intro' and 'play' run the rules; the endings are only pictures. */
  private scene: 'intro' | 'play' | 'topple' | 'lost' = 'intro';
  private sceneT = 0;
  private roll = 0;
  private rollWant = 0;
  private headYaw = 0;
  private anger = 0;
  private strike = 9;
  private nextStrike = 4;
  private step = 0;
  private camH = START_H;
  private camX = 0;
  private wide = 0;
  private splashed = false;
  private started = false;
  private troopsSaved = 0;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private hemi: number;

  private p = newSpot();
  private q = newSpot();
  private m = new THREE.Matrix4();
  private n = new THREE.Matrix4();
  private tint = new THREE.Color();
  private cam = new THREE.Vector3();
  private look = new THREE.Vector3();
  private cam2 = new THREE.Vector3();
  private look2 = new THREE.Vector3();
  private random = mulberry(5);

  constructor(private stage: Stage) {
    const { scene } = stage;
    // The climb brings its own haze and light, and nothing here casts a mapped shadow
    scene.background = new THREE.Color(0x5b9796);
    scene.fog = new THREE.FogExp2(0x5b9796, 0.0036);
    stage.sun.castShadow = false;
    stage.sun.color.setHex(0xffe6bd);
    stage.camera.near = 1;
    stage.camera.far = 1500;
    stage.camera.updateProjectionMatrix();
    this.hemi = stage.hemi.intensity;

    this.run = new ClimbRun((event, x, h, n) => this.hear(event, x, h, n));
    const trooper = getEquippedTrooperGeometry(stage.settings, QUALITY.mobile);
    const cloth = createTrooperMaterial();
    this.bodies = instanced(trooper.body, cloth, BODIES);
    this.legs = instanced(trooper.leg, cloth, BODIES * 2);
    this.limbs = instanced(parts.arm(), cloth, BODIES * 2);
    this.chutes = instanced(parts.chute(), lit({ vertexColors: true, emissive: 0x333333, side: THREE.DoubleSide }), FALLERS);

    const metal = lit({ vertexColors: true, roughness: 0.6 });
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.ledges = instanced(parts.ledge(), metal, this.run.ledges.length);
    this.runes = instanced(parts.rune(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), RUNES + LOCKS.length, true);
    this.pits = instanced(parts.pit(), glow, this.run.plates.length);
    this.lids = instanced(parts.lid(), metal, this.run.plates.length);
    this.links = instanced(parts.link(), lit({ color: 0xe0a24a, roughness: 0.6, emissive: 0x4a2c08, emissiveIntensity: 0.6 }), 160, true);
    this.rocks = instanced(parts.rock(), metal, 4);
    this.spray = instanced(parts.spray(), glow, 60);
    const hand = textures.hand();
    this.shadows = this.hands.map(() => new Decal(hand, 12, 8));
    const column = textures.column();
    this.columns = Array.from({ length: 4 }, () => new Decal(column, 2, 16));
    const lift = textures.lift();
    this.lift = new Decal(lift, 6, 26, true);
    this.chainGlow = new Decal(lift.clone(), 4, 18, true);
    this.lift.mesh.material.color.setHex(GOLD);
    this.chainGlow.mesh.material.color.setHex(TEAL);

    this.rig.add(
      this.giant.root, this.dressing(), this.bodies, this.legs, this.limbs, this.ledges, this.runes, this.pits, this.lids,
      this.links, this.rocks, ...this.hands, ...this.shadows.map(d => d.mesh), ...this.columns.map(d => d.mesh), this.lift.mesh, this.chainGlow.mesh,
    );
    scene.add(this.rig, this.storm.root, this.chutes, this.spray, this.fx.group);

    for (let i = 0; i < this.run.ledges.length; i++) {
      const label = makeLabel('+0', '#8fe0ff', 2.6);
      this.ledgeLabels.push(label);
      this.rig.add(label.sprite);
    }
    stage.followCount(0, START_H, 8);
    stage.tune(T);
    this.reset();
  }

  /** Handholds all the way up, and barnacles as far as the sea has ever reached. */
  private dressing(): THREE.Group {
    const group = new THREE.Group();
    const rungs = instanced(parts.rung(), lit({ color: 0xd9a55c, roughness: 0.6 }), RUNGS);
    const random = mulberry(77);
    let count = 0;
    for (let h = 1; h < 384 && count < RUNGS - 1; h += 2.6) {
      for (const side of [-1, 1]) {
        const x = side * (0.8 + random() * 4.6);
        if (h > FORK_FROM - 2 && h < FORK_TO + 2 && Math.abs(x) < 1.6) continue;
        rungs.setMatrixAt(count++, placeOn(this.m, x, h + random() * 1.3, 0));
      }
    }
    flush(rungs, count);
    const barnacles = instanced(parts.barnacle(), lit({ vertexColors: true }), BARNACLES);
    for (let i = 0; i < BARNACLES; i++) {
      // Only along the flanks: the track itself stays clean, so anything on it means something
      const x = (random() < 0.5 ? -1 : 1) * (6 + random() * 2.1);
      barnacles.setMatrixAt(i, placeOn(this.m, x, 2 + random() * random() * 190, -0.05, 0.6 + random() * 1.1));
    }
    flush(barnacles, BARNACLES);
    group.add(rungs, barnacles);
    return group;
  }

  // -- run ------------------------------------------------------------------

  reset(): void {
    const { run, stage } = this;
    run.reset(Math.random);
    this.scene = 'intro';
    // The first run opens on the whole giant. A retry goes straight back to the ankle.
    this.sceneT = this.started ? INTRO_SECONDS * 0.62 : 0;
    this.roll = this.rollWant = this.anger = this.step = this.wide = 0;
    this.headYaw = 2.5;
    this.strike = 9;
    this.nextStrike = stage.time + 4;
    this.splashed = false;
    this.camH = START_H;
    this.camX = this.plateTime = 0;
    this.fx.reset();
    for (const f of this.fallers) f.t = -1;
    for (const decal of [...this.shadows, ...this.columns, this.lift, this.chainGlow]) decal.mesh.visible = false;
    for (const hand of this.hands) hand.visible = false;
    this.spray.count = 0;
    this.storm.wave(0, 0, 0, 0);
    this.rig.rotation.set(0, 0, 0);
    this.rig.add(this.bodies, this.legs, this.limbs);
    this.giant.head.add(this.giant.crown);
    this.giant.crown.position.copy(this.giant.crownHome);
    this.giant.crown.rotation.set(0, 0, 0);
    this.layCourse();
    stage.setCount(run.count);
    stage.setProgress(0);
    stage.setStatus('');
    this.showRunes();
  }

  /** Writes the parts of the course that never move. */
  private layCourse(): void {
    const { run } = this;
    run.ledges.forEach((ledge, i) => {
      this.ledges.setMatrixAt(i, placeOn(this.m, ledge.x, ledge.h - 1, 0));
      this.ledgeLabels[i].set('+' + ledge.n);
    });
    flush(this.ledges, run.ledges.length);
    run.plates.forEach((p, i) => this.pits.setMatrixAt(i, placeOn(this.m, p.x, p.h, 0, p.w, p.length, 1)));
    flush(this.pits, run.plates.length);
    let link = 0;
    this.linkChain = [];
    run.chains.forEach((chain, c) => {
      for (let h = 0; h < chain.length && link < 160; h += 0.86) {
        placeOn(this.m, chain.x, chain.h + h, 0.42);
        // Every other link lies edge-on, as in a real chain
        if (link % 2) this.m.multiply(this.n.makeRotationY(Math.PI / 2));
        this.links.setMatrixAt(link++, this.m);
        this.linkChain.push(c);
      }
    });
    flush(this.links, link);
  }

  /** An emptied ledge breaks off, so it never hangs in front of the squad. */
  private clearLedges(): void {
    this.run.ledges.forEach((ledge, i) => {
      if (ledge.taken) this.ledges.setMatrixAt(i, placeOn(this.m, ledge.x, ledge.h - 1, -3, 0.01));
    });
    this.ledges.instanceMatrix.needsUpdate = true;
  }

  private showRunes(): void {
    const broken = this.run.runesBroken;
    this.stage.setLoadout([{ icon: RUNE_ICON, value: `${broken}/${RUNES}`, label: `${broken} of ${RUNES} runes broken. Each one weakens the crown.` }]);
  }

  private shake(amount: number): void {
    if (!this.calm.matches) this.stage.shake(amount);
  }

  private burst(x: number, h: number, lift: number, color: number, amount: number, speed: number): void {
    const p = spot(x, h, lift, this.q);
    this.fx.burst(p.x, p.y, p.z, color, amount, speed);
  }

  private popup(x: number, h: number, text: string, color: string): void {
    const p = spot(x, h, 1.5, this.q);
    this.stage.popup(p.x, p.y, p.z, text, color);
  }

  private hear(event: ClimbEvent, x: number, h: number, n: number): void {
    const { stage } = this;
    const { sfx } = stage;
    switch (event) {
      case 'recruit':
        if (n) this.popup(x, h, '+' + n, '#8fe0ff');
        this.burst(x, h, 0.8, 0x4fc3ff, 14, 5);
        this.clearLedges();
        sfx.playGateCue('big', 'latch');
        break;
      case 'fall': this.launch(x, h); break;
      case 'swatWarn':
        sfx.playAction('incoming');
        this.rollWant = x < 0 ? 0.05 : x > 0 ? -0.05 : 0;
        break;
      case 'slam':
        sfx.playMechSlam();
        this.shake(0.9);
        stage.hitstop(45);
        this.burst(x - 1.5, h - 1.5, 0.8, 0xbfe0d6, 12, 7);
        this.burst(x + 1.5, h + 1.5, 0.8, 0xffc27a, 16, 8);
        if (n) this.popup(x, h, '−' + n, '#ff7a66');
        else {
          this.popup(this.run.x, h + 2, 'Dodged', '#ffe28a');
          sfx.playCloseCall();
        }
        this.rollWant = 0;
        break;
      case 'rockWarn': sfx.playAction('stoneChip'); break;
      case 'rockFall': sfx.playAction('rubbleFall'); break;
      case 'rockHit':
        this.popup(x, h, '−' + n, '#ff7a66');
        this.shake(0.4);
        sfx.playMaceSlam();
        break;
      case 'rune':
        this.burst(x, h, 1, TEAL, 40, 10);
        this.burst(x, h + 1, 1, 0xffffff, 20, 7);
        this.popup(x, h + 2, 'It reels!', '#8ffcec');
        stage.hitstop(70);
        this.shake(1);
        sfx.playShieldShatter();
        sfx.playPowerup();
        this.strikeNow();
        this.showRunes();
        break;
      case 'plateWarn': sfx.playAction('fuse'); break;
      case 'plateOpen':
        sfx.playPylons();
        this.burst(x, h, 0.8, 0xff9a3c, 10, 5);
        break;
      case 'shakeWarn':
        sfx.playSummon();
        stage.setStatus('<b>Grab the chain</b>');
        break;
      case 'shake':
        sfx.playAirstrikeRoar();
        this.strikeNow();
        this.shake(0.9);
        break;
      case 'jolt':
        this.popup(x, h, '−' + n, '#ff7a66');
        sfx.playAction('bodyImpact');
        break;
      case 'shakeEnd':
        stage.setStatus('');
        if (n) this.popup(x, h + 2, 'Held on', '#ffe28a');
        break;
      case 'fork': if (n) sfx.playComboUp(false); break;
      case 'crown':
        sfx.playSummon();
        sfx.setMusicMode('boss');
        this.shake(0.8);
        this.strikeNow();
        stage.setStatus('<b>Break the lit lock</b>');
        break;
      case 'lock': sfx.playGateCue('small'); break;
      case 'gale':
        sfx.playAction('swing');
        stage.setStatus('<b>The gale is rising</b>');
        break;
      case 'topple':
        this.scene = 'topple';
        this.sceneT = 0;
        this.troopsSaved = n;
        stage.setStatus('');
        this.burst(x, CROWN_H + 3.5, 1.4, TEAL, 46, 12);
        this.burst(0, CROWN_H + 4, 1.4, GOLD, 40, 11);
        stage.hitstop(140);
        this.shake(1.5);
        sfx.playShieldShatter();
        sfx.playNuke();
        this.strikeNow();
        break;
      case 'lost':
        this.scene = 'lost';
        this.sceneT = 0;
        stage.setStatus('');
        sfx.playAirstrikeRoar();
        break;
    }
  }

  private strikeNow(): void {
    this.strike = 0;
    this.nextStrike = this.stage.time + 6 + this.random() * 7;
  }

  /** A climber lets go, tumbles clear of the giant and opens a parachute. */
  private launch(x: number, h: number): void {
    const f = this.fallers[this.nextFaller];
    this.nextFaller = (this.nextFaller + 1) % FALLERS;
    const p = spot(x, h, 0.8, this.q);
    f.t = 0;
    f.x = p.x;
    f.y = p.y;
    f.z = p.z;
    const out = 5 + this.random() * 4;
    f.vx = p.nx * out + (this.random() - 0.5) * 7;
    f.vy = p.ny * out + 3;
    f.vz = p.nz * out;
    f.spin = (this.random() - 0.5) * 10;
  }

  update(dt: number): void {
    const { stage, run } = this;
    this.started = true;
    this.sceneT += dt;
    this.strike += dt;
    this.plateTime += dt;
    if (stage.time > this.nextStrike) this.strikeNow();
    const drag = stage.consumeDrag();
    switch (this.scene) {
      case 'intro':
        if (this.sceneT >= INTRO_SECONDS) this.scene = 'play';
        // Steering already works while the camera settles
        if (this.sceneT > INTRO_SECONDS * 0.8) run.step(dt, drag * T.dragMetres + stage.keyAxis * T.keySpeed * dt);
        break;
      case 'play':
        run.step(dt, drag * T.dragMetres + stage.keyAxis * T.keySpeed * dt);
        if (run.speed > 1) stage.sfx.playAction('stride');
        this.stride(dt);
        break;
      case 'topple': this.stepTopple(); break;
      case 'lost':
        if (this.sceneT >= LOST_SECONDS) {
          stage.end(false, 'Shaken off', `${Math.round(run.progress * 100)}% of the way up · <b>${run.runesBroken}</b> of ${RUNES} runes broken. Follow the light, not the shadow.`);
        }
        break;
    }
    for (const f of this.fallers) {
      if (f.t < 0) continue;
      f.t += dt;
      if (f.t > FALL_SECONDS || f.y < 0.4) {
        f.t = -1;
        continue;
      }
      // Free fall, then the canopy snaps open and the wind takes it
      const open = smooth(f.t, 0.35, 0.8);
      f.vy += (mix(-24, 0, open) - f.vy * open * 3 - open * 14) * dt;
      f.vx += (2.4 - f.vx) * open * 2 * dt;
      f.vz += (3.4 - f.vz) * open * 2 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
    }
    stage.setCount(this.scene === 'topple' ? this.troopsSaved : run.count);
    stage.setProgress(run.progress);
  }

  /** The giant wades on while you climb: each footfall jolts everything on it. */
  private stride(dt: number): void {
    this.step += dt;
    if (this.step < 3.1 || this.run.stagger > 0 || this.run.phase === 'crown') return;
    this.step = 0;
    this.stage.sfx.playAction('mechStep');
    this.shake(0.22);
  }

  private stepTopple(): void {
    const { stage } = this;
    const t = this.sceneT;
    if (t >= SPLASH_AT && !this.splashed) {
      this.splashed = true;
      stage.sfx.playNuke();
      stage.sfx.playMechSlam();
      this.shake(1.6);
      this.strikeNow();
    }
    if (t < TOPPLE_SECONDS) return;
    const time = Math.round(this.run.time);
    stage.end(true, 'The colossus falls',
      `<b>${this.troopsSaved}</b> climbers rode the crown down · ${this.run.runesBroken} of ${RUNES} runes · ${this.run.dodges} dodges · ${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`);
  }

  // -- drawing --------------------------------------------------------------

  /** Writes one soldier. The axes come from `this.p`, tilted `lean` radians off the skin. */
  private drawSoldier(x: number, y: number, z: number, lean: number, roll: number, swing: number, reach: number, size: number): void {
    if (this.drawnBodies >= BODIES) return;
    const i = this.drawnBodies++;
    const p = this.p;
    const cl = Math.cos(lean), sl = Math.sin(lean), cr = Math.cos(roll), sr = Math.sin(roll);
    // up' and out' after leaning back, then a roll about out'
    const ux = p.tx * cl + p.nx * sl, uy = p.ty * cl + p.ny * sl, uz = p.tz * cl + p.nz * sl;
    const ox = p.nx * cl - p.tx * sl, oy = p.ny * cl - p.ty * sl, oz = p.nz * cl - p.tz * sl;
    const ax = p.rx * cr + ux * sr, ay = p.ry * cr + uy * sr, az = p.rz * cr + uz * sr;
    const bx = ux * cr - p.rx * sr, by = uy * cr - p.ry * sr, bz = uz * cr - p.rz * sr;
    const s = size;
    const write = (mesh: THREE.InstancedMesh, slot: number, sx: number, sy: number, sz: number, turn: number) => {
      const e = mesh.instanceMatrix.array;
      const o = slot * 16;
      const c = Math.cos(turn), n = Math.sin(turn);
      const vx = bx * c + ox * n, vy = by * c + oy * n, vz = bz * c + oz * n;
      const wx = ox * c - bx * n, wy = oy * c - by * n, wz = oz * c - bz * n;
      e[o] = ax * s; e[o + 1] = ay * s; e[o + 2] = az * s; e[o + 3] = 0;
      e[o + 4] = vx * s; e[o + 5] = vy * s; e[o + 6] = vz * s; e[o + 7] = 0;
      e[o + 8] = wx * s; e[o + 9] = wy * s; e[o + 10] = wz * s; e[o + 11] = 0;
      e[o + 12] = x + (ax * sx + bx * sy + ox * sz) * s;
      e[o + 13] = y + (ay * sx + by * sy + oy * sz) * s;
      e[o + 14] = z + (az * sx + bz * sy + oz * sz) * s;
      e[o + 15] = 1;
    };
    write(this.bodies, i, 0, SOLDIER_HIP_Y, 0, 0);
    write(this.legs, i * 2, -SOLDIER_LEG_X, SOLDIER_HIP_Y, 0, swing);
    write(this.legs, i * 2 + 1, SOLDIER_LEG_X, SOLDIER_HIP_Y, 0, -swing);
    write(this.limbs, i * 2, -0.23, SOLDIER_HIP_Y + 0.26 + reach * 0.13, -0.04, -0.2 + reach * 0.12);
    write(this.limbs, i * 2 + 1, 0.23, SOLDIER_HIP_Y + 0.26 - reach * 0.13, -0.04, -0.2 - reach * 0.12);
  }

  private drawClimbers(time: number): void {
    const { run } = this;
    this.drawnBodies = 0;
    const shaking = run.shakeT >= T.shakeWarn;
    const pace = run.phase === 'crown' ? (run.hauling ? 15 : 3) : shaking ? 2 : 4 + run.speed * 2;
    const steep = spot(0, this.camH, 0, this.p).ty;
    const lean = -0.06 - (1 - steep) * 0.9;
    for (let i = 0; i < run.count; i++) {
      // The crown's rim stands proud of the brow, and they climb over it, not through it
      const p = spot(run.px[i], run.ph[i], 0.42 + 0.85 * smooth(run.ph[i], 383.6, 385.8), this.p);
      const w = time * pace + i * 2.39;
      const bob = Math.sin(w);
      const sway = shaking ? Math.sin(time * 11 + i) * (run.gripped ? 0.14 : 0.5) : bob * 0.1;
      this.drawSoldier(p.x + p.tx * bob * 0.08, p.y + p.ty * bob * 0.08, p.z + p.tz * bob * 0.08, lean, sway, bob * 0.55, bob, CLIMBER);
    }
    // Recruits on the ledges ahead jump and wave
    let waiting = 0;
    for (const ledge of run.ledges) {
      if (ledge.taken || ledge.h < run.h - 12 || ledge.h > run.h + 52) continue;
      for (let k = 0; k < ledge.n && waiting < WAITING; k++, waiting++) {
        const p = spot(ledge.x + (k % 5 - 2) * 0.72, ledge.h - 1, 0.55 + Math.floor(k / 5) * 0.55, this.p);
        const hop = Math.abs(Math.sin(time * 5 + k * 1.7)) * 0.28;
        this.drawSoldier(p.x + p.tx * hop, p.y + p.ty * hop, p.z + p.tz * hop, 0, 0, 0, Math.sin(time * 9 + k), CLIMBER);
      }
    }
  }

  private drawFallers(): void {
    let chutes = 0;
    const p = this.p;
    p.rx = 1; p.ry = 0; p.rz = 0;
    p.tx = 0; p.ty = 1; p.tz = 0;
    p.nx = 0; p.ny = 0; p.nz = 1;
    for (const f of this.fallers) {
      if (f.t < 0) continue;
      const open = smooth(f.t, 0.35, 0.7);
      const roll = f.spin * f.t * (1 - open) + Math.sin(f.t * 3 + f.spin) * 0.24 * open;
      this.drawSoldier(f.x, f.y, f.z, 0, roll, 0.4 * Math.sin(f.t * 9), Math.sin(f.t * 11), CLIMBER);
      if (open <= 0) continue;
      this.m.makeRotationZ(roll).scale(this.look2.set(open * 1.5, 1.3, open * 1.5)).setPosition(f.x, f.y, f.z);
      this.chutes.setMatrixAt(chutes++, this.m);
    }
    flush(this.chutes, chutes);
  }

  private drawCourse(time: number): void {
    const { run } = this;
    const { h } = run;
    run.ledges.forEach((ledge, i) => {
      const { sprite } = this.ledgeLabels[i];
      sprite.visible = this.scene === 'play' && !ledge.taken && ledge.h > h - 6 && ledge.h < h + 38;
      if (!sprite.visible) return;
      const p = spot(ledge.x, ledge.h + 2.5, 1.4, this.p);
      sprite.position.set(p.x, p.y, p.z);
    });

    let slot = 0;
    for (const rune of run.runes) {
      const pulse = 1 + Math.sin(time * 5) * 0.06 + rune.charge * 0.25;
      this.runes.setMatrixAt(slot, placeOn(this.m, rune.x, rune.h, 0.1, rune.broken ? 0.94 : pulse, undefined, 1));
      if (rune.broken) this.tint.setRGB(0.2, 0.24, 0.26);
      else this.tint.setHex(TEAL).multiplyScalar(1 + rune.charge * 1.6 + Math.sin(time * 5) * 0.2);
      this.runes.setColorAt(slot++, this.tint);
    }
    LOCKS.forEach((x, i) => {
      const lit = run.phase === 'crown' && run.lock === i;
      const size = lit ? 1.1 + Math.sin(time * 9) * 0.08 : 0.74;
      this.runes.setMatrixAt(slot, placeOn(this.m, x, CROWN_H + 4.7, 0.75, size, size, 1));
      this.tint.setHex(lit ? TEAL : 0x8a6a34);
      if (lit) this.tint.multiplyScalar(run.hauling ? 2.2 + Math.sin(time * 30) * 0.7 : 1.3);
      this.runes.setColorAt(slot++, this.tint);
    });
    flush(this.runes, slot);
    this.runes.instanceColor!.needsUpdate = true;

    run.plates.forEach((plate, i) => {
      let open = 0, rattle = 0;
      if (plate.t >= 0) {
        rattle = plate.open ? 0 : Math.max(0, Math.sin(plate.t * 34)) * (0.05 + plate.t * 0.09);
        open = smooth(plate.t, T.plateWarn - 0.06, T.plateWarn + 0.16);
      }
      placeOn(this.m, plate.x, plate.h + plate.length / 2, 0.06, plate.w, plate.length, 1);
      this.m.multiply(this.n.makeRotationX(-(open * 2.2 + rattle)));
      this.lids.setMatrixAt(i, this.m);
    });
    flush(this.lids, run.plates.length);

    // The chain to grab lights up and its links swell
    const urgent = run.shakeT >= 0;
    for (let i = 0; i < this.linkChain.length; i++) {
      const on = urgent && run.chains[this.linkChain[i]] === run.chain;
      this.links.setColorAt(i, on ? this.tint.setRGB(2, 2.6, 2.4).multiplyScalar(0.8 + 0.4 * Math.sin(time * 12 - i * 0.4)) : this.tint.setRGB(1, 1, 1));
    }
    this.links.instanceColor!.needsUpdate = true;
    if (urgent && run.chain) {
      const c = run.chain;
      this.chainGlow.place(c.x, c.h + c.length / 2, 3.2, c.length);
      const { map } = this.chainGlow.mesh.material;
      map!.repeat.set(1, 7);
      map!.offset.y = -(time * 0.9) % 1;
      this.chainGlow.mesh.material.opacity = 0.55 + 0.35 * Math.sin(time * 10);
    } else this.chainGlow.mesh.visible = false;

    const nearFork = h > FORK_FROM - 34 && h < FORK_TO && this.scene === 'play';
    if (nearFork) {
      this.lift.place(run.bold * 3.3, (FORK_FROM + FORK_TO) / 2, 3.8, FORK_TO - FORK_FROM);
      const { map } = this.lift.mesh.material;
      map!.repeat.set(1, 12);
      map!.offset.y = -(time * 1.1) % 1;
      this.lift.mesh.material.opacity = 0.5;
    } else this.lift.mesh.visible = false;

    let rocks = 0;
    run.rocks.forEach((rock, i) => {
      const { mesh } = this.columns[i];
      mesh.visible = false;
      if (!rock.active) return;
      const top = rock.falling ? rock.h : h + 27;
      const bottom = h - 6;
      if (top > bottom + 1) {
        this.columns[i].place(rock.x, (top + bottom) / 2, 2.7, top - bottom);
        mesh.material.map!.repeat.set(1, 8);
        mesh.material.map!.offset.y = (time * 1.6) % 1;
        mesh.material.opacity = smooth(rock.t, 0, 0.25) * (0.62 + 0.3 * Math.sin(time * 14));
      }
      const p = spot(rock.x, rock.h, 1.1, this.p);
      const wobble = rock.falling ? 0 : Math.sin(time * 40) * 0.12;
      this.m.makeRotationX(rock.h * 0.7).setPosition(p.x + wobble, p.y, p.z);
      this.rocks.setMatrixAt(rocks++, this.m);
    });
    flush(this.rocks, rocks);

    run.swats.forEach((swat, i) => this.drawHand(swat, i, time));
  }

  private drawHand(swat: Swat, i: number, time: number): void {
    const hand = this.hands[i];
    const shadow = this.shadows[i];
    hand.visible = shadow.mesh.visible = swat.active && this.scene === 'play';
    if (!hand.visible) return;
    const { h } = this.run;
    const centre = swat.zone === 'centre';
    const side = swat.zone === 'left' ? -1 : 1;
    const turn = centre ? -Math.PI / 2 : side < 0 ? 0 : Math.PI;
    const size = centre ? 0.74 : 1.24;
    const x = centre ? 0 : side * 3.9;
    const k = Math.min(1, swat.t / swat.warn);
    const after = Math.max(0, swat.t - swat.warn);

    if (after < 0.12) {
      const grow = 1.7 - 0.7 * smooth(k, 0, 0.6);
      const wide = centre ? 4.4 : 9.6, tall = centre ? 9.6 : 8.4;
      // The picture's fingers point along its own width, so a hand from above swaps the two
      shadow.place(centre ? 0 : side * 4.6, h, (centre ? tall : wide) * grow, (centre ? wide : tall) * grow, turn, 0.2);
      shadow.mesh.material.opacity = smooth(k, 0, 0.3) * (k > 0.55 ? 0.78 + 0.22 * Math.sin(time * 26) : 0.8);
    } else shadow.mesh.visible = false;

    // Reaches in high, draws back, then drops
    let lift: number;
    if (after > 0) lift = 0.5 + smooth(after, 0.3, 0.55) * 30;
    else lift = k < 0.84 ? mix(34, 9.5, smooth(k, 0, 0.6)) + smooth(k, 0.6, 0.84) * 3.5 : mix(13, 0.5, Math.pow((k - 0.84) / 0.16, 2));
    const back = Math.max(0, lift - 10) * 0.7;
    placeOn(this.m, x, h, lift, 1);
    this.m.multiply(this.n.makeRotationZ(turn)).multiply(this.n.makeTranslation(-back, 0, 0));
    const flex = 0.3 * smooth(lift, 1, 12);
    this.m.multiply(this.n.makeRotationY(-flex)).multiply(this.n.makeScale(size, size, size));
    hand.matrixAutoUpdate = false;
    hand.matrix.copy(this.m);
  }

  private drawSplash(): void {
    const t = this.sceneT - SPLASH_AT;
    if (this.scene !== 'topple' || t < 0) {
      this.spray.count = 0;
      return;
    }
    // The giant lies along -Z from its ankles, so the wall of water rises along that line
    for (let i = 0; i < 60; i++) {
      const along = i / 60;
      const start = along * 0.35;
      const k = (t - start) / 2.1;
      const up = k <= 0 || k >= 1 ? 0 : Math.sin(Math.pow(k, 0.6) * Math.PI);
      const side = i % 2 ? 1 : -1;
      const fan = 18 + (i * 37 % 20) + k * 34;
      const tall = (30 + (i * 53 % 42)) * up * (0.7 + along);
      const wide = (15 + i * 29 % 15) * (0.4 + up * 0.8);
      this.m.makeRotationZ(-side * (0.25 + k * 0.5)).scale(this.look2.set(wide, Math.max(0.01, tall), wide));
      this.m.setPosition(-14 + side * fan, -2, -20 - along * 250);
      this.spray.setMatrixAt(i, this.m);
    }
    flush(this.spray, 60);
    this.storm.wave(-14, -120, t * 95, Math.max(0, 1 - t / 3.4));
  }

  /** After the splash the crown bobs up with everyone aboard. */
  private drawFloat(time: number): void {
    const { crown } = this.giant;
    const t = this.sceneT - FLOAT_AT;
    if (this.scene !== 'topple' || t < 0) return;
    if (crown.parent !== this.stage.scene) {
      this.stage.scene.add(crown);
      this.stage.scene.add(this.bodies, this.legs, this.limbs);
    }
    const still = this.calm.matches ? 0.25 : 1;
    const y = mix(-16, 2.5, 1 - Math.pow(1 - Math.min(1, t / 1.1), 3)) + Math.sin(time * 1.5) * 1.1 * still;
    crown.position.set(0, y, 60);
    crown.rotation.set(Math.sin(time * 1.1) * 0.07 * still, 0.5 + t * 0.12 * still, Math.sin(time * 1.4) * 0.08 * still);
    crown.updateMatrix();
    this.drawnBodies = 0;
    const p = this.p;
    const count = Math.min(this.troopsSaved, 46);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, r = 13.6 * Math.sqrt((i + 0.5) / count);
      const v = this.look2.set(Math.cos(a) * r, 0.9, Math.sin(a) * r).applyMatrix4(crown.matrix);
      const hop = Math.abs(Math.sin(time * 5.5 + i * 1.3)) * 0.8;
      const face = 0.3 * Math.sin(i);
      // Turned to the camera, cheering
      p.rx = -Math.cos(face); p.ry = 0; p.rz = Math.sin(face);
      p.tx = 0; p.ty = 1; p.tz = 0;
      p.nx = -Math.sin(face); p.ny = 0; p.nz = -Math.cos(face);
      this.drawSoldier(v.x, v.y + hop, v.z, 0, Math.sin(time * 6 + i) * 0.1, 0, Math.sin(time * 10 + i), 2.8);
    }
  }

  frame(dt: number): void {
    const { stage, run, rig } = this;
    const { time } = stage;
    const calm = this.calm.matches;
    const motion = calm ? 0.15 : 1;
    const play = this.scene === 'play' || this.scene === 'lost';

    // -- the giant's mood ----
    const threat = run.shakeT >= 0 || run.swats.some(s => s.active) ? 1 : 0;
    this.anger += ((run.phase === 'crown' ? 1 : threat * 0.8) - this.anger) * Math.min(1, dt * 4);
    const watching = this.scene !== 'play' || run.h < 318;
    const eyeing = this.scene === 'topple' ? 0 : watching ? 2.62 + Math.sin(time * 0.5) * 0.2 + (run.stagger > 0 ? Math.sin(time * 13) * 0.3 * motion : 0) : 0;
    this.headYaw += (eyeing - this.headYaw) * Math.min(1, dt * 1.7);
    this.giant.look(this.headYaw, watching ? -0.12 : 0, this.anger);
    const raise = (i: number) => (run.swats.some(s => s.active && (i ? s.zone !== 'left' : s.zone === 'left')) ? 1 : 0);
    for (let i = 0; i < 2; i++) {
      const { rotation } = this.giant.arms[i];
      rotation.x += (raise(i) * -1 + Math.sin(time * 0.8 + i * 3) * 0.12 * motion - rotation.x) * Math.min(1, dt * 3);
    }

    // -- the sea and sky roll under a body that is always moving ----
    const shaking = run.shakeT >= T.shakeWarn ? 1 : 0;
    const wild = shaking * Math.sin(time * 6.5) * 0.17 + (run.stagger > 0 ? Math.sin(time * 5) * 0.1 : 0);
    const want = (Math.sin(time * 0.62) * 0.035 + this.rollWant + wild) * motion;
    this.roll += (want - this.roll) * Math.min(1, dt * 7);
    const world = this.storm.root;
    world.rotation.set(Math.sin(time * 0.8) * 0.012 * motion, 0, play ? this.roll : 0);
    world.position.y = play ? Math.sin(time * 2.03) * 0.5 * motion : 0;

    // -- soldiers and hazards ----
    if (this.scene !== 'topple') this.drawClimbers(time);
    else if (this.sceneT < FLOAT_AT) this.drawnBodies = 0;
    this.drawFloat(time);
    this.drawFallers();
    flush(this.bodies, this.drawnBodies);
    flush(this.legs, this.drawnBodies * 2);
    flush(this.limbs, this.drawnBodies * 2);
    this.drawCourse(time);
    this.drawSplash();
    this.fx.update(dt * stage.timeScale, stage.camera, 0, 5);
    if (run.hauling && this.scene === 'play' && Math.random() < dt * 16) {
      this.burst(LOCKS[run.lock] + (Math.random() - 0.5) * 2, CROWN_H + 4.5, 1.2, TEAL, 4, 6);
      stage.sfx.playMetalHit();
    }

    this.moveCamera(dt);

    // From a distance the giant is squat and massive; up close its legs are towers
    const squat = mix(1, 0.6, this.wide);
    rig.scale.set(1, squat, 1);
    const fall = this.scene === 'topple' ? Math.pow(THREE.MathUtils.clamp((this.sceneT - REEL_END) / (SPLASH_AT - REEL_END), 0, 1), 2.4) : 0;
    rig.rotation.x = -fall * 1.16;
    rig.rotation.z = this.scene === 'topple' ? Math.sin(this.sceneT * 7) * 0.02 * motion * (1 - fall) : 0;
    rig.position.y = -fall * 8 - smooth(this.sceneT, SPLASH_AT, FLOAT_AT) * (this.scene === 'topple' ? 70 : 0);
    rig.visible = this.scene !== 'topple' || this.sceneT < FLOAT_AT;

    const fog = stage.scene.fog as THREE.FogExp2;
    fog.density = mix(0.0036, 0.0011, this.wide);
    this.storm.update(time, this.strike, fog.density, stage.camera.position, calm);
    stage.hemi.intensity = this.hemi * (1 + this.storm.flash * 0.9);

    if (play) {
      const p = spot(run.x, run.h - run.ry - 1.2, 1.2, this.p);
      stage.followCount(p.x, p.y, p.z);
    } else stage.followCount(0, -900, 0);
  }

  private moveCamera(dt: number): void {
    const { run, stage } = this;
    const ease = Math.min(1, dt * 5);
    this.camH += (run.h - this.camH) * ease;
    this.camX += (run.x * 0.32 - this.camX) * ease;
    const h = this.camH;
    // Side-on up the leg with the sea in view, then behind the squad along the back, then out again at the crown
    const back = smooth(h, 178, 214) * (1 - smooth(h, 326, 352));
    const crown = smooth(h, 350, 382);
    const far = mix(mix(24, 19, back), 27, crown) + (run.shakeT >= 0 ? 4 : 0);
    const behind = mix(mix(-1, 13, back), 1, crown);
    const ahead = mix(mix(5.5, 12, back), 6, crown);
    const base = spot(0, h, 0, this.p);
    const from = spot(0, h - behind, 0, this.q);
    this.cam.set(from.x + this.camX + base.nx * far, from.y + base.ny * far, from.z + base.nz * far);
    const to = spot(0, h + ahead, 0, this.q);
    this.look.set(to.x + this.camX * 0.8, to.y, to.z);

    let wide = 0;
    if (this.scene === 'intro') {
      const k = smooth(this.sceneT, INTRO_SECONDS * 0.12, INTRO_SECONDS);
      wide = 1 - k;
      const drift = this.sceneT * 6;
      this.cam2.set(92 - drift, 58, 226);
      this.look2.set(-10, 76, -20);
      this.cam.lerp(this.cam2, wide * wide);
      this.look.lerp(this.look2, wide);
    } else if (this.scene === 'topple') {
      const t = this.sceneT;
      if (t < 1.1) this.cam.addScaledVector(this.look2.set(base.nx, base.ny, base.nz), t * 6);
      else if (t < FLOAT_AT) {
        wide = 1;
        this.cam.set(150, 40, 170);
        this.look.set(-14, mix(96, 26, smooth(t, REEL_END + 0.8, SPLASH_AT)), mix(-20, -100, smooth(t, REEL_END, SPLASH_AT)));
      } else {
        const s = t - FLOAT_AT;
        this.cam.set(-22 + s * 5, 23, 106);
        this.look.set(0, -1, 60);
      }
    } else if (this.scene === 'lost') {
      // Pull away and look down after the parachutes
      const k = smooth(this.sceneT, 0, 1.6);
      this.cam.x += base.nx * k * 20;
      this.cam.y += base.ny * k * 20 + k * 6;
      this.cam.z += base.nz * k * 20;
      this.look.y -= k * 24;
    }
    this.wide = wide;
    stage.setCamera(this.cam.x, this.cam.y, this.cam.z, this.look.x, this.look.y, this.look.z);
    stage.sun.position.set(this.look.x + 16, this.look.y + 26, this.look.z + 22);
    stage.sun.target.position.copy(this.look);
    stage.camera.up.set(Math.sin(this.roll * -0.35), 1, 0);
  }
}

function boot(): void {
  const stage = new Stage({
    title: 'Colossus Climb',
    mission: 'Colossus climb',
    objective: 'Drag to steer your climbers up the giant. Gather recruits and break its glowing runes. Leave the shadow of its hand. Hold a chain when it shakes.',
    biome: 'titan',
    horizontalFov: 41,
    sky: 0xd8f5ee,
    ground: 0x24484c,
    sunIntensity: 2.1,
  });
  const game = new ClimbGame(stage);
  // `?debug=1`: poke at the run from the console
  if (stage.debug) (window as unknown as { __proto?: unknown }).__proto = game;
  stage.start(game);
}

boot();
