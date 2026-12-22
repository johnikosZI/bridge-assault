import * as THREE from 'three';
import { FxSprites } from '../game/fxSprites';
import { getEquippedTrooperGeometry } from '../game/soldiers';
import { detailTexturesReady } from '../game/textures';
import { SVG, symbol } from '../ui/icons';
import {
  CANDLE_TOP, GroundMarks, Glows, KING_CROWN, LAMP_FLAME, POLE_TIP, Shadows, bearerKit, buildBell, buildGround, buildKing, buildLantern,
  buildMist, buildSky, buildYard, kingLook, light, pools, shadeGeometry, shadeMaterial, standingTrooper, troopMaterial,
} from './graveyardArt';
import { BELL, CANDLES, GRAVES, GraveyardRun, KING_PARTS, LAMPS, OUTRO, SHADES_MAX, Shade, T, TROOPS_MAX, type RunEvent } from './graveyardRun';
import { Stage, type Game } from './kit';

/**
 * Graveyard Shift: drag the lantern-bearer round a moonlit yard. Fallen soldiers climb out as red
 * shades; held in the light they turn blue and join up. The rules live in graveyardRun.ts, the
 * scenery in graveyardArt.ts; this file draws a run and plays its sounds.
 */

/** Metres of yard per screen-width of drag. Depth is foreshortened, so the finger gets a little extra there. */
const DRAG_X = 12.5, DRAG_Z = 16;
const KEY_SPEED = 7;
const TROOP_SCALE = 1.08, BEARER_SCALE = 1.62, SHADE_SCALE = 1.05, HEAVY_SCALE = 1.9;
const CAMERA_PITCH = THREE.MathUtils.degToRad(50);
/** Popups for soldiers freed together are added up instead of stacked. */
const TALLY_SECONDS = 0.28;
const WARM = new THREE.Color(1.1, 0.62, 0.25), DIM = new THREE.Color(0.95, 0.34, 0.1), FULL = new THREE.Color(1.22, 0.83, 0.42);
const DAWN = new THREE.Color(0.95, 0.62, 0.36);

const flameIcon = symbol('M13 2c1 6-5 6-3 11-3-1-3-4-3-4C0 18 8 22 12 22c9 0 11-10 1-20ZM9 21q-2-4 3-7 5 5 2 7');
const bellIcon = symbol('M12 3a6 6 0 0 0-6 6c0 6-2 7-2 8h16c0-1-2-2-2-8a6 6 0 0 0-6-6Zm-2 17q2 2 4 0');

const ease = (t: number) => t * t * (3 - 2 * t);

class GraveyardGame implements Game {
  readonly run: GraveyardRun;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  private fx = new FxSprites();
  private troops: THREE.InstancedMesh;
  private shades: THREE.InstancedMesh;
  private ghost = new THREE.InstancedBufferAttribute(new Float32Array(SHADES_MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private bearer = new THREE.Group();
  private lantern = buildLantern();
  private bell = buildBell();
  private king = buildKing();
  private mist = buildMist();
  private dawn = { value: 0 };
  private sky = buildSky(this.dawn);
  private shadows = new Shadows(TROOPS_MAX + GRAVES.length + LAMPS.length + 12);
  private marks = new GroundMarks(SHADES_MAX * 2 + 40);
  private glows = new Glows(SHADES_MAX + 80);

  private dummy = new THREE.Object3D();
  private heading = 0;
  private stride = new Float32Array(TROOPS_MAX);
  /** Eased copies of on/off lights, so nothing pops. */
  private lampGlow = new Float32Array(LAMPS.length).fill(1);
  private candleGlow = new Float32Array(CANDLES.length).fill(1);
  private graveGlow = new Float32Array(GRAVES.length);
  private poolKey = -1;
  private crown = new Float32Array(KING_PARTS).fill(1);
  private lantern01 = 1;
  private bellSwing = 0;
  private windX = 0;
  private clock = 0;
  private aspect = 0;
  private cam = { y: 20, z: 20, look: 0 };
  private tally = { n: 0, left: 0, x: 0, z: 0 };
  private badge = '';
  private dragZ = 0;
  private keyZ = 0;
  private ended = false;

  constructor(private stage: Stage) {
    this.run = new GraveyardRun((event, x, z, n) => this.hear(event, x, z, n));
    const geometry = getEquippedTrooperGeometry(stage.settings, true);
    this.troops = new THREE.InstancedMesh(standingTrooper(geometry), troopMaterial, TROOPS_MAX);
    this.shades = new THREE.InstancedMesh(shadeGeometry().setAttribute('aGhost', this.ghost), shadeMaterial(), SHADES_MAX);
    for (const mesh of [this.troops, this.shades]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    this.shades.renderOrder = 4;
    this.king.root.traverse(o => { o.renderOrder = 4; });
    this.bearer.add(new THREE.Mesh(standingTrooper(geometry, false), troopMaterial), new THREE.Mesh(bearerKit(), troopMaterial), this.lantern);
    this.bearer.scale.setScalar(BEARER_SCALE);
    this.bearer.rotation.order = 'YXZ';

    // The moon hangs behind the gate. Shadows are drawn by hand (Shadows), the same on every device.
    stage.sun.castShadow = false;
    stage.sun.color.setHex(0xa9b8ff);
    stage.scene.fog = null;
    stage.scene.add(
      this.sky, buildGround(), buildYard(), this.bell, this.shadows.mesh, this.marks.mesh, this.mist, this.troops, this.shades,
      this.king.root, this.bearer, this.glows.mesh, this.fx.group,
    );
    stage.followCount(0, 2, 0);
    this.bindDepth();
    stage.tune(T);
    this.reset();
    // Nothing may compile mid-run: draw the King's material once now
    this.king.root.visible = true;
    stage.renderer.compile(stage.scene, stage.camera);
    this.king.root.visible = false;
  }

  /** The kit only reads sideways drags; this adds the other half of the thumb and the W/S keys. */
  private bindDepth(): void {
    const shell = document.getElementById('game-shell')!;
    let id: number | null = null, last = 0;
    shell.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('a,button') || shell.dataset.state !== 'playing') return;
      id = e.pointerId;
      last = e.clientY;
    });
    shell.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (shell.dataset.state === 'playing') this.dragZ += (e.clientY - last) / Math.max(1, shell.clientWidth);
      last = e.clientY;
    });
    for (const type of ['pointerup', 'pointercancel'] as const) shell.addEventListener(type, (e) => { if (e.pointerId === id) id = null; });
    const keys = new Set<string>();
    const read = () => {
      const down = keys.has('s') || keys.has('arrowdown'), up = keys.has('w') || keys.has('arrowup');
      this.keyZ = (down ? 1 : 0) - (up ? 1 : 0);
    };
    window.addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); read(); });
    window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); read(); });
    window.addEventListener('blur', () => { keys.clear(); read(); });
    const hint = shell.querySelector('.pk-hint');
    if (hint) hint.innerHTML = SVG.chevronLeft + 'Drag the lantern' + SVG.chevronRight;
  }

  reset(): void {
    this.run.reset(Math.random);
    this.fx.reset();
    this.lampGlow.fill(1);
    this.candleGlow.fill(1);
    this.graveGlow.fill(0);
    this.crown.fill(1);
    this.poolKey = -1;
    this.lantern01 = 1;
    this.bellSwing = this.windX = this.heading = this.dragZ = 0;
    this.dawn.value = 0;
    this.tally.n = 0;
    this.ended = false;
    this.badge = '';
    this.stage.setCount(this.run.troops);
    this.stage.setProgress(0);
    this.status('Free the <b>red shades</b>');
  }

  private status(html: string): void {
    this.stage.setStatus(html);
  }

  private shake(amount: number): void {
    if (!this.calm.matches) this.stage.shake(amount);
  }

  // -- what a run sounds and feels like --------------------------------------

  private hear(event: RunEvent, x: number, z: number, n: number): void {
    const { stage, fx, tally } = this;
    const { sfx } = stage;
    switch (event) {
      case 'stir':
        if (n) sfx.playSummon();
        else sfx.playAction('stoneChip');
        break;
      case 'free':
      case 'freeHeavy':
        if (tally.n <= 0) tally.left = TALLY_SECONDS;
        tally.n += n;
        tally.x = x;
        tally.z = z;
        fx.burst(x, 0.9, z, 0x7fd0ff, n > 1 ? 11 : 6, n > 1 ? 5 : 3);
        if (n > 1) { sfx.playJackpot(); this.shake(0.2); }
        else sfx.playGateCue('small');
        break;
      case 'steal':
        stage.popup(x, 1.8, z, '−1', '#ff6a55');
        fx.burst(x, 0.8, z, 0xff3a2a, 7, 3.5);
        sfx.playGateCue('loss', 'latch');
        this.shake(0.22);
        break;
      case 'snuff':
        fx.burst(x, 1.2, z, 0x8a90b0, 9, 2);
        sfx.playBreach();
        this.shake(0.5);
        this.status(this.run.candlesLit > 1 ? `<b>${this.run.candlesLit}</b> candles left` : this.run.candlesLit ? '<b>Last candle!</b>' : 'The chapel is dark');
        break;
      case 'relight':
        fx.burst(x, 1.2, z, 0xffc860, 11, 4);
        stage.popup(x, 1.9, z - 0.4, 'Candle relit', '#ffd84d');
        break;
      case 'lamp':
        fx.burst(x, 1.6, z, 0xffb84a, 11, 5);
        sfx.playPowerup();
        break;
      case 'low':
        sfx.playCloseCall();
        this.status('Lantern low: <b>touch a lamp</b>');
        break;
      case 'bell':
        sfx.playAegisDome();
        sfx.playUltReady();
        this.bellSwing = 1;
        this.shake(0.4);
        this.status('<b>The bell lights the yard</b>');
        break;
      case 'gustWarn':
        sfx.playAction('incoming');
        this.status('<b>Gust!</b> Lean into it');
        break;
      case 'gust':
        sfx.playAction('swing');
        break;
      case 'king':
        sfx.playSummon();
        sfx.playSlowBoom(true);
        this.shake(0.6);
        this.crown.fill(1);
        this.status('<b>The Hollow King</b> fears a full lantern');
        break;
      case 'kingBurn':
        this.status('Hold the light on <b>the Hollow King</b>');
        sfx.playLava(false);
        break;
      case 'kingWeak':
        sfx.playAegisBlock();
        stage.popup(x, 4.4, z, 'Refill!', '#ffb060');
        this.status('Too dim! <b>Refill at a lamp</b>');
        break;
      case 'kingHit':
        fx.burst(x, 2.6, z, 0xffc860, 24, 8);
        sfx.playShieldShatter();
        this.shake(0.7);
        if (!this.calm.matches) stage.hitstop(60);
        this.status(n > 1 ? `<b>${n}</b> crown flames left` : '<b>One</b> crown flame left');
        break;
      case 'kingDown':
        fx.blast(x, 2.4, z, 0xffd070, 1.6);
        sfx.playNuke();
        this.shake(1);
        if (!this.calm.matches) stage.hitstop(90);
        break;
      case 'won':
        this.status('<b>Dawn!</b>');
        break;
      case 'lost':
        sfx.playSlowBoom(false);
        this.status('The lantern goes out');
        break;
    }
  }

  update(dt: number): void {
    const { stage, run } = this;
    run.steer(stage.consumeDrag() * DRAG_X + stage.keyAxis * KEY_SPEED * dt, this.dragZ * DRAG_Z + this.keyZ * KEY_SPEED * dt);
    this.dragZ = 0;
    run.update(dt);

    // Pausing puts the march back on, so the boss cue is asserted rather than triggered
    const boss = run.king.mode !== 'away' && run.state === 'night';
    if (boss && stage.sfx.getMusicMode() !== 'boss') stage.sfx.setMusicMode('boss');
    if (Math.hypot(run.vx, run.vz) > 1.5) stage.sfx.playAction('stride');

    const { tally } = this;
    if (tally.n > 0 && (tally.left -= dt) <= 0) {
      stage.popup(tally.x, 1.7, tally.z, '+' + tally.n, '#8fdcff');
      tally.n = 0;
    }
    stage.setCount(run.troops);
    stage.setProgress(run.progress);
    this.refreshBadges();

    const seconds = Math.floor(run.time - run.outro);
    if (run.state !== 'night' && !this.ended && run.outro > OUTRO[run.state]) {
      this.ended = true;
      const minutes = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      if (run.state === 'won') {
        stage.end(true, 'Dawn breaks', `<b>${run.rescued}</b> soldiers freed · ${run.candlesLit} / ${CANDLES.length} candles lit · ${minutes}`);
      } else {
        const why = run.cause === 'squad' ? 'The shades took your last soldier.' : 'The shades blew out every chapel candle.';
        const tip = run.king.mode !== 'away' ? 'Fill up at a lamp before you face the King.'
          : run.cause === 'squad' ? 'Touch a lamp before the light shrinks.' : 'Catch the shades nearest the candles first.';
        stage.end(false, 'The yard goes dark', `${why} <b>${run.rescued}</b> freed in ${minutes}.<br>${tip}`);
      }
    }
  }

  private refreshBadges(): void {
    const { run } = this;
    const key = run.candlesLit + (run.bell.used ? 'u' : 'r');
    if (key === this.badge) return;
    this.badge = key;
    const items = [{ icon: flameIcon, value: `${run.candlesLit}/${CANDLES.length}`, label: `${run.candlesLit} chapel candles burning` }];
    if (!run.bell.used) items.push({ icon: bellIcon, value: '1', label: 'The bell lights the whole yard once' });
    this.stage.setLoadout(items);
  }

  // -- drawing ---------------------------------------------------------------

  frame(dt: number): void {
    const { stage, run } = this;
    const still = this.calm.matches;
    // Flames and mist keep moving through a hitstop, but not through a pause (the kit stops drawing)
    this.clock += dt;
    light.time.value = still ? this.clock * 0.35 : this.clock;
    if (stage.camera.aspect !== this.aspect) this.fitCamera();

    const outro = run.state === 'night' ? 0 : Math.min(1, run.outro / OUTRO[run.state]);
    this.dawn.value = run.state === 'won' ? ease(Math.min(1, outro * 1.15)) : 0;
    const gloom = run.state === 'lost' ? 1 - 0.55 * ease(outro) : 1;

    this.drawLight(dt, outro, gloom, still);
    this.drawTroops(dt);
    this.drawShades(outro);
    this.drawKing(dt);
    this.drawGlows(dt, still);

    stage.followCount(run.x, 0.2, run.z + 1.35 + Math.sqrt(run.troops) * 0.2);
    this.fx.update(dt * stage.timeScale, stage.camera, 0, 6);

    const { cam } = this, lean = run.x * 0.07;
    stage.setCamera(lean, cam.y, cam.z, lean * 0.6, 0, cam.look);
    stage.sun.position.set(-9, 22, -13);
    stage.sun.target.position.set(0, 0, -2);
    const d = this.dawn.value;
    stage.sun.intensity = (1.5 + d * 0.5) * gloom;
    stage.hemi.intensity = (1.25 + d * 0.5) * gloom;
  }

  /** Backs the camera off until the whole yard fits: the candles above the thumb, the gate below the HUD. */
  private fitCamera(): void {
    const { camera } = this.stage;
    this.aspect = camera.aspect;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * camera.aspect;
    const sin = Math.sin(CAMERA_PITCH), cos = Math.cos(CAMERA_PITCH);
    // Screen height of a ground point at `z`, seen from `far` metres behind and above the look point
    const height = (z: number, look: number, far: number) => (look - z) * sin / (far - (z - look) * cos) / tanV;
    let look = 0, far = 16;
    for (; far < 60; far += 0.2) {
      let lo = -16, hi = 8;
      for (let i = 0; i < 24; i++) {
        look = (lo + hi) / 2;
        if (height(7.0, look, far) < -0.83) lo = look;
        else hi = look;
      }
      const nearWidth = 5.25 / (far - (6.2 - look) * cos) / tanH;
      if (nearWidth < 0.97 && height(-15.1, look, far) < 0.56) break;
    }
    this.cam = { y: far * sin, z: look + far * cos, look };
    // The painted valley stands behind the wall, square to the camera and wide enough for its corners
    const depth = far + (15.1 + look) * cos + 7;
    const sky = this.sky;
    sky.rotation.x = -CAMERA_PITCH;
    const width = Math.max(2 * depth * tanH * 1.16, 17);
    const tall = width * 0.625;
    // Its lower edge tucks in just under the top of the back wall
    const edge = height(-16.2, look, far) * tanV * depth;
    const up = edge + tall / 2 - 1.2;
    sky.position.set(0, this.cam.y - depth * sin + up * cos, this.cam.z - depth * cos - up * sin);
    sky.scale.setScalar(width);
  }

  private drawLight(dt: number, outro: number, gloom: number, still: boolean): void {
    const { run } = this;
    const fade = Math.min(1, dt * 5);
    // Lantern: honey when it is strong, ember when it runs low
    const strong = THREE.MathUtils.smoothstep(run.oil, 0.12, T.kingOil + 0.08);
    this.lantern01 += (strong - this.lantern01) * fade;
    const flicker = still ? 1 : 1 + 0.035 * Math.sin(this.clock * 17) + 0.03 * Math.sin(this.clock * 29.3) - (run.gust.blow > 0 ? 0.1 + 0.08 * Math.sin(this.clock * 41) : 0);
    const warm = light.warm.value.copy(DIM).lerp(WARM, Math.min(1, this.lantern01 * 2)).lerp(FULL, Math.max(0, this.lantern01 * 2 - 1));
    let strength = flicker * (0.9 + 0.3 * this.lantern01);
    if (run.state === 'lost') strength *= Math.max(0, 1 - outro * 1.6);
    light.lantern.value.set(run.lightX, run.lightZ, run.radius, strength);
    (this.lantern.userData.pane as THREE.MeshBasicMaterial).color.copy(warm).multiplyScalar(0.9 * strength);

    const bell = run.bell.left > 0 ? Math.sin(Math.PI * Math.min(1, (T.bellSeconds - run.bell.left) / T.bellSeconds) ** 0.6) : 0;
    const d = this.dawn.value;
    light.flood.value.setRGB(bell * 1.05 + DAWN.r * d, bell * 0.95 + DAWN.g * d, bell * 0.72 + DAWN.b * d);

    // Standing lights go into the light map, repainted only while one of them is changing
    let key = 0;
    for (let i = 0; i < LAMPS.length; i++) {
      const want = run.lamps[i].lit ? 1 : 0.05;
      this.lampGlow[i] += (want - this.lampGlow[i]) * fade;
      key += Math.round(this.lampGlow[i] * 40) * (i + 1) * 97;
    }
    for (let i = 0; i < CANDLES.length; i++) {
      this.candleGlow[i] += ((run.candles[i] ? 1 : 0) - this.candleGlow[i]) * fade;
      key += Math.round(this.candleGlow[i] * 40) * (i + 7) * 131;
    }
    this.graveGlow.fill(0);
    for (let i = 0; i < run.shades; i++) {
      if (run.mode[i] > Shade.Rise) continue;
      for (let g = 0; g < GRAVES.length; g++) {
        if (Math.abs(GRAVES[g].x - run.hx[i]) > 0.1 || Math.abs(GRAVES[g].z - run.hz[i]) > 0.1) continue;
        this.graveGlow[g] = run.mode[i] === Shade.Stir ? run.clock[i] / 1.1 : 1 - run.clock[i] / 0.9;
        key += Math.round(this.graveGlow[g] * 24) * (g + 3) * 17;
      }
    }
    if (key === this.poolKey) return;
    this.poolKey = key;
    pools.clear();
    for (let i = 0; i < LAMPS.length; i++) {
      const k = this.lampGlow[i];
      pools.add(LAMP_FLAME[i].x, LAMP_FLAME[i].z, 2.5, 0.5 * k, 0.27 * k, 0.08 * k);
    }
    for (let i = 0; i < CANDLES.length; i++) {
      const k = this.candleGlow[i];
      pools.add(CANDLES[i].x, CANDLES[i].z + 0.1, 1.7, 0.24 * k, 0.13 * k, 0.045 * k);
    }
    for (let s = -1; s <= 1; s += 2) pools.add(s * 5.1, 5.7, 1.1, 0.2 * gloom, 0.09 * gloom, 0.02);
    for (let g = 0; g < GRAVES.length; g++) {
      const k = Math.max(0, this.graveGlow[g]);
      if (k > 0) pools.add(GRAVES[g].x, GRAVES[g].z + 0.1, 1.5, 0.62 * k, 0.05 * k, 0.07 * k);
    }
    pools.commit();
  }

  private cast(x: number, z: number, height: number, width: number): void {
    const { run } = this;
    const dx = x - run.lightX, dz = z - run.lightZ, d = Math.hypot(dx, dz) || 1;
    const alpha = 0.62 * light.lantern.value.w * (1 - THREE.MathUtils.smoothstep(d, run.radius * 0.55, run.radius * 1.02)) * Math.min(1, d * 1.4);
    if (alpha > 0.02) this.shadows.put(x, z, Math.atan2(dx, dz), height * (0.55 + d * 0.62), width, alpha);
  }

  private drawTroops(dt: number): void {
    const { run, dummy: o, shadows } = this;
    shadows.begin();
    for (const g of GRAVES) this.cast(g.x, g.z - 0.5, 0.8, 0.7);
    for (const l of LAMPS) this.cast(l.x, l.z, 1.3, 0.14);
    for (let s = -1; s <= 1; s += 2) this.cast(BELL.x + s * 0.6, BELL.z - 0.35, 1.5, 0.2);

    const won = run.state === 'won';
    o.rotation.order = 'YXZ';
    o.scale.setScalar(TROOP_SCALE);
    for (let i = 0; i < run.troops; i++) {
      const speed = Math.min(1, Math.hypot(run.svx[i], run.svz[i]) / 4);
      this.stride[i] += dt * (5 + 9 * speed);
      const w = this.stride[i] + i * 1.7;
      const hop = won ? Math.abs(Math.sin(w * 0.8)) * 0.3 : Math.abs(Math.sin(w)) * 0.08 * speed;
      o.position.set(run.sx[i], hop, run.sz[i]);
      // They keep their faces to the dark and lean into a run instead of turning round
      const yaw = run.svz[i] < 0 ? -run.svx[i] * 0.12 : run.svx[i] * 0.06;
      o.rotation.set(-0.03 * run.svz[i], THREE.MathUtils.clamp(yaw, -0.75, 0.75), Math.sin(w) * 0.09 * speed);
      o.updateMatrix();
      this.troops.setMatrixAt(i, o.matrix);
      this.cast(run.sx[i], run.sz[i], 0.55, 0.34);
    }
    this.flush(this.troops, run.troops);

    const { bearer, lantern } = this;
    const speed = Math.hypot(run.vx, run.vz);
    const want = THREE.MathUtils.clamp(-run.vx * 0.07, -0.55, 0.55);
    this.heading += (want - this.heading) * Math.min(1, dt * 10);
    const step = this.clock * 13;
    bearer.position.set(run.x, (won ? Math.abs(Math.sin(step * 0.4)) * 0.25 : Math.abs(Math.sin(step)) * 0.06 * Math.min(1, speed / 3)), run.z);
    bearer.rotation.set(-0.02 * run.vz, this.heading, 0);
    lantern.position.set(POLE_TIP.x, POLE_TIP.y, POLE_TIP.z);
    // The cage hangs toward wherever its light has swung
    lantern.rotation.set(
      THREE.MathUtils.clamp((run.lightZ - run.z + 0.45) * -0.55, -0.9, 0.9), 0,
      THREE.MathUtils.clamp((run.lightX - run.x) * 0.42, -1.05, 1.05));
    shadows.put(run.x, run.z, 0, 0.9, 0.75, 0.3, 0.1);
    shadows.end();
  }

  private flush(mesh: THREE.InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private drawShades(outro: number): void {
    const { run, dummy: o, marks } = this;
    const ghost = this.ghost.array as Float32Array;
    marks.begin();
    let drawn = 0;
    for (let i = 0; i < run.shades; i++) {
      const x = run.hx[i], z = run.hz[i], heavy = run.heavy[i] === 1;
      const size = heavy ? HEAVY_SCALE : SHADE_SCALE;
      const pulse = 0.75 + 0.25 * Math.sin(this.clock * 9 + i);
      if (run.mode[i] === Shade.Stir) {
        marks.glow(x, z + 0.1, (heavy ? 3 : 1.9) * (0.5 + run.clock[i] * 0.45), 1, 0.12, 0.1, 0.5 * pulse);
        continue;
      }
      const rise = run.mode[i] === Shade.Rise ? ease(Math.min(1, run.clock[i] / 0.8)) : 1;
      const free = run.freed[i];
      const bob = Math.sin(this.clock * 2.4 + run.phase[i]) * 0.07;
      o.position.set(x, (rise - 1) * 1.25 * size + 0.12 + bob + free * 0.18, z);
      const snuff = run.mode[i] === Shade.Snuff ? Math.min(1, run.clock[i] / T.snuffSeconds) : 0;
      // Struggling in the light: it stretches upward as it comes loose
      const twist = free > 0.02 ? Math.sin(this.clock * 26 + i) * 0.1 * Math.min(1, run.lit[i]) : 0;
      // Leaning back a little shows the face to a camera this high
      o.rotation.set(-0.34 + snuff * 0.7, Math.atan2(run.hvx[i], Math.max(0.4, run.hvz[i])) * 0.7 + twist, twist * 0.5);
      o.scale.set(size * (1 - free * 0.12), size * (1 + free * 0.16), size * (1 - free * 0.12));
      o.updateMatrix();
      this.shades.setMatrixAt(drawn, o.matrix);
      ghost[drawn * 3] = free;
      ghost[drawn * 3 + 1] = (0.82 + 0.1 * pulse) * Math.min(1, rise * 1.6) * (run.state === 'lost' ? 1 - outro * 0.2 : 1);
      ghost[drawn * 3 + 2] = heavy ? 1 : 0;
      drawn++;
      const k = 0.36 * rise;
      marks.glow(x, z + 0.1, size * 1.7, (1 - free) * 1 + free * 0.2, 0.1 + free * 0.5, 0.1 + free * 0.9, k);
      if (heavy && free > 0.01) marks.dial(x, z + 0.15, 2.2, free, 0.82, 0.5, 0.85, 1, 0.95);
    }
    this.flush(this.shades, drawn);
    this.ghost.clearUpdateRanges();
    this.ghost.addUpdateRange(0, drawn * 3);
    this.ghost.needsUpdate = true;

    // Oil: the ring at the bearer's feet empties as it burns, and the rim shows where the light ends
    if (run.state === 'night') {
      const low = run.oil < 0.3, blink = low ? 0.65 + 0.35 * Math.sin(this.clock * 10) : 1;
      marks.dial(run.x, run.z, 1.75, run.oil, 0.8, low ? 1 : 1, low ? 0.3 : 0.78, low ? 0.12 : 0.3, 0.95 * blink, 0.08);
      marks.dial(run.lightX, run.lightZ, run.radius * 2, 1, 0.972, 1, 0.66, 0.3, 0.3);
      for (let i = 0; i < LAMPS.length; i++) {
        const lamp = run.lamps[i], { x, z } = LAMPS[i];
        const ready = lamp.lit ? 1 : 1 - lamp.rest / T.lampRest;
        const call = lamp.lit && run.oil < 0.45 ? 0.55 + 0.45 * Math.sin(this.clock * 6) : 0;
        marks.dial(x, z, T.lampReach * 2, ready, 0.93, 1, 0.68, 0.25, (lamp.lit ? 0.38 : 0.26) + call * 0.6);
        // An idle lamp calls out while the lantern is hungry: rings that close in on it
        if (call) {
          const t = (this.clock * 0.9) % 1;
          marks.dial(x, z, T.lampReach * (3.6 - 1.6 * t), 1, 0.95, 1, 0.75, 0.3, t * 0.8);
        }
      }
      if (!run.bell.used) {
        const near = run.bell.hold / T.bellHold;
        marks.dial(BELL.x, BELL.z, 2.7, near || 1, 0.92, 1, 0.85, 0.4, near ? 1 : 0.34 + 0.12 * Math.sin(this.clock * 3));
      }
    }
    if (run.king.mode === 'walk') {
      const { king } = run;
      const c = king.burning ? 1 : 0;
      marks.dial(king.x, king.z, 3.6, king.hp, 0.86, 0.35 + 0.65 * c, 1 - 0.25 * c, 0.65 - 0.35 * c, 0.9);
      marks.glow(king.x, king.z, 5.2, 0.12 + 0.7 * c, 0.42, 0.3 - 0.1 * c, 0.4);
    } else if (run.king.mode === 'rise') {
      marks.glow(run.king.x, run.king.z, 2 + run.king.clock * 2.4, 0.2, 0.9, 0.6, 0.5);
    }
    marks.end();
  }

  private drawKing(dt: number): void {
    const { run, king: { root, arms } } = this;
    const { king } = run;
    let show = 0;
    if (king.mode === 'rise') show = Math.min(1, king.clock / 2);
    else if (king.mode === 'walk') show = Math.min(1, king.clock * 2);
    else if (king.mode === 'recoil') show = Math.max(0, 1 - king.clock * 1.5);
    else if (king.mode === 'down') show = Math.max(0, 1 - run.outro / 1.6);
    root.visible = show > 0.01;
    for (let i = 0; i < KING_PARTS; i++) this.crown[i] += ((i < king.parts ? 1 : 0) - this.crown[i]) * Math.min(1, dt * 6);
    if (!root.visible) return;
    kingLook.fade.value = 0.93 * show;
    const hurt = king.burning ? 1 : king.mode === 'recoil' || king.mode === 'down' ? 1 : 0;
    kingLook.burn.value += (hurt - kingLook.burn.value) * Math.min(1, dt * 8);
    const burn = kingLook.burn.value;
    const jitter = this.calm.matches ? 0 : burn * 0.06 * Math.sin(this.clock * 47);
    const sink = king.mode === 'rise' ? (1 - ease(show)) * -3.6 : king.mode === 'down' ? (1 - show) * 1.6 : 0;
    root.position.set(king.x + jitter, sink + 0.1 + 0.1 * Math.sin(this.clock * 1.8), king.z);
    root.rotation.set(-0.3 - 0.1 * burn, THREE.MathUtils.clamp((run.x - king.x) * 0.09, -0.4, 0.4), 0.03 * Math.sin(this.clock * 1.4));
    const widen = king.mode === 'recoil' ? 1 + (1 - show) * 0.35 : 1;
    root.scale.set(widen, 2 - widen, widen);
    // Arms reach out as he walks and come up to shield his face when it burns
    for (let i = 0; i < arms.length; i++) {
      arms[i].rotation.set(-1.15 * burn + 0.18 * Math.sin(this.clock * 1.7 + i), (i ? -0.75 : 0.75) * burn, 0);
    }
  }

  private drawGlows(dt: number, still: boolean): void {
    const { run, glows } = this;
    const t = this.clock, sway = still ? 0 : 1;
    glows.begin();
    const gone = this.dawn.value;

    // The lantern's own halo, at the end of the pole
    const { w: strength } = light.lantern.value;
    const { warm } = light;
    const lx = run.x + (POLE_TIP.x + (run.lightX - run.x) * 0.16) * BEARER_SCALE, lz = run.z + POLE_TIP.z * BEARER_SCALE;
    glows.halo(lx, 1.85, lz, 2.2 + run.radius * 0.4, warm.value.r, warm.value.g, warm.value.b, 0.2 * strength * (1 - gone * 0.6));
    glows.flame(lx, 1.62, lz, 0.55, 1, 0.75, 0.3, 0.9 * Math.min(1, strength), 3, sway);

    for (let i = 0; i < LAMPS.length; i++) {
      const k = this.lampGlow[i], f = LAMP_FLAME[i];
      glows.halo(f.x, f.y, f.z, 1.9, 1, 0.55, 0.18, 0.24 * k);
      glows.flame(f.x, f.y - 0.12, f.z, 0.42, 1, 0.6, 0.2, k * k, i * 2.1, sway);
    }
    for (let i = 0; i < CANDLES.length; i++) {
      let k = this.candleGlow[i];
      const c = CANDLES[i];
      // A shade blowing on it: the flame gutters before it dies
      for (let j = 0; j < run.shades; j++) {
        if (run.mode[j] === Shade.Snuff && Math.abs(run.hx[j] - c.x) < 0.9) k *= 1 - 0.75 * Math.min(1, run.clock[j] / T.snuffSeconds);
      }
      if (run.king.snuff > 0 && Math.abs(run.king.x - c.x) < 0.9) k *= 1 - run.king.snuff / 1.8;
      glows.halo(c.x, CANDLE_TOP + 0.1, c.z, 1.35, 1, 0.55, 0.18, 0.2 * k);
      glows.flame(c.x, CANDLE_TOP - 0.12, c.z, 0.6, 1, 0.62, 0.2, k, i * 1.7, sway);
    }
    for (let s = -1; s <= 1; s += 2) glows.halo(s * 4.95, 0.3, 5.95, 0.8, 1, 0.45, 0.08, 0.3);

    // A heavy shade carries a candle: free it and the light goes home
    for (let i = 0; i < run.shades; i++) {
      if (!run.heavy[i] || run.mode[i] === Shade.Stir) continue;
      glows.halo(run.hx[i], 1.5, run.hz[i] + 0.8, 1.3, 1, 0.55, 0.2, 0.35);
      glows.flame(run.hx[i], 1.3, run.hz[i] + 0.8, 0.5, 1, 0.65, 0.25, 0.95, i, sway);
    }

    const { king } = run;
    if (this.king.root.visible) {
      const root = this.king.root, show = kingLook.fade.value;
      for (let i = 0; i < KING_PARTS; i++) {
        const [cx, cy] = KING_CROWN[i];
        const k = this.crown[i] * show;
        glows.halo(root.position.x + cx, root.position.y + cy, root.position.z, 1.1, 0.2, 1, 0.6, 0.4 * k);
        glows.flame(root.position.x + cx, root.position.y + cy - 0.18, root.position.z, 0.72, 0.25, 1, 0.62, k, i * 2.4, sway);
      }
      if (king.burning) {
        glows.halo(king.x, 2.3, king.z + 0.5, 4.2, 1, 0.55, 0.18, 0.16);
        if (Math.random() < dt * 14) this.fx.burst(king.x + (Math.random() - 0.5) * 1.4, 1 + Math.random() * 2, king.z + 0.5, 0xffb45a, 4, 3);
      }
    }

    // Marsh lights along the fence
    for (let i = 0; i < 9; i++) {
      const a = t * (0.16 + i * 0.013) + i * 2.4;
      const s = i % 2 ? 1 : -1;
      const k = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.9);
      glows.halo(s * (5.3 + 0.7 * Math.sin(a * 1.7)), 0.7 + 0.3 * Math.sin(a * 2.3), -14 + ((i * 2.35 + a) % 18), 0.34, 0.45, 1, 0.7, 0.5 * k * (1 - gone));
    }

    // Wind: streaks race across for the whole warning, so the lean is never a surprise
    const { gust } = run;
    const blowing = gust.warn > 0 ? 0.55 : gust.blow > 0 ? Math.min(1, gust.blow) : 0;
    if (blowing) {
      this.windX += dt * gust.dir * (still ? 5 : 17);
      for (let i = 0; i < 18; i++) {
        const lane = (i * 7.31) % 19 - 13;
        const x = (((this.windX * (0.8 + (i % 5) * 0.12) + i * 5.17) % 15) + 15) % 15 - 7.5;
        glows.streak(x, 0.7 + (i % 4) * 0.5, lane, 1.5 + (i % 3) * 0.8, gust.dir, 0.55 * blowing);
      }
    }
    glows.end();

    this.bellSwing *= Math.exp(-dt * 0.55);
    this.bell.rotation.z = Math.sin(t * 6.4) * 0.75 * this.bellSwing + 0.12 * (run.bell.hold / T.bellHold) * Math.sin(t * 20);

    const { uniforms } = this.mist.material;
    const drift = uniforms.uDrift.value as THREE.Vector2;
    drift.x -= dt * (0.007 + (blowing && !still ? gust.dir * 0.09 * blowing : 0));
    drift.y += dt * 0.004;
    uniforms.uThick.value = (still ? 0.8 : 1) * (1 - gone * 0.75);
  }
}

async function boot(): Promise<void> {
  const stage = new Stage({
    title: 'Graveyard Shift',
    mission: 'Graveyard shift',
    objective: 'Drag the lantern. Hold red shades in the light to free your soldiers. Touch a lamp to refill. Keep the chapel candles burning till dawn.',
    biome: 'hollow',
    background: 0x1a1740,
    horizontalFov: 27,
    sky: 0x7f8df0,
    ground: 0x4b4590,
    sunIntensity: 1.25,
  });
  await detailTexturesReady(1200);
  const game = new GraveyardGame(stage);
  // `?debug=1`: poke at the run from the console
  if (stage.debug) (window as unknown as { __proto?: unknown }).__proto = game;
  stage.start(game);
}

void boot();
