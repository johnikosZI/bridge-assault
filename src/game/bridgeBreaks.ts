import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BrokenDeck } from './art/brokenDeck';
import { sound } from './audio';
import { BreakRun, PRIZE_AT, doomed, prepareBreaks, slope, strayed, sway, type BreakPlan } from './breakRules';
import type { BridgeEnvironment } from './models';
import { SOLDIER_HIP_Y, SOLDIER_LEG_X, createTrooperMaterial, type TrooperGeometry } from './soldiers';
import type { StageDefinition } from './types';

export { bossStop, breakWindow, checkBreaks, prepareBreaks } from './breakRules';

interface Actor { x: number; z: number; visual: { root: THREE.Object3D } }
interface Sweeper extends Actor { baseX: number; triggered: boolean }
interface Crate extends Actor { broken: boolean; collected: boolean; hp: number; maxHp: number }
interface Giant extends Actor { hp: number; dead: boolean; isBoss: boolean; coinReward: number }
interface Pack { x: number; z: number; count: number; maxCount: number; dead: boolean; drawn: boolean; coinReward: number; lift?: number; hpBar: { sprite: THREE.Object3D } }
export interface BreakActors {
  gates: Sweeper[]; barrels: Crate[]; obstacles: Actor[]; kegs: Actor[]; turrets: Actor[]; knights: Giant[]; hordes: Pack[];
}
type Kind = Exclude<keyof BreakActors, 'hordes'>;

/** What the bridge needs from the battle. */
export interface BreakHost {
  readonly env: BridgeEnvironment;
  readonly actors: BreakActors;
  readonly squad: number;
  readonly x: number;
  readonly radius: number;
  lose(troops: number): number;
  /** An enemy went over the edge. */
  felled(count: number, coins: number, x: number, z: number): void;
  /** Hands a fallen model back to wherever it came from. */
  release(kind: Kind, actor: unknown): void;
  banner(text: string, seconds: number): void;
  popup(text: string, color: string, x: number, y: number, z: number): void;
  dust(x: number, y: number, z: number, amount: number, speed: number): void;
  shake(strength: number): void;
}

const KINDS: Kind[] = ['gates', 'barrels', 'obstacles', 'kegs', 'turrets', 'knights'];

interface Falling { kind: Kind; actor: Actor; root: THREE.Object3D; vy: number; spin: number; rx: number; rz: number; labels: THREE.Object3D[]; casters: THREE.Object3D[] }

function callOut(plan: BreakPlan): string {
  const safe = plan.side < 0 ? 'GO RIGHT →' : '← GO LEFT';
  if (plan.kind === 'collapse') return `BRIDGE BREAKING · ${safe}`;
  if (plan.kind === 'tilt') return `BRIDGE TILTING · ${plan.side < 0 ? 'HOLD RIGHT →' : '← HOLD LEFT'}`;
  if (plan.kind === 'swing') return 'BRIDGE SWINGING · STAY ON IT';
  return plan.side < 0 ? '← TROOPS · PICK A SIDE · WEAPON →' : '← WEAPON · PICK A SIDE · TROOPS →';
}

/** The bridge fights back: runs a stage's breaks one at a time, and everything standing on them. */
export class BridgeBreaks {
  private readonly deck: BrokenDeck;
  private plans: BreakPlan[] = [];
  private next = 0;
  private run: BreakRun | null = null;
  private falling: Falling[] = [];
  private shifted = new Map<object, number>();
  private now = 0;
  private moving = false;
  private beat = 0;
  private fit = 0;
  private spread = 1;
  private posed = false;
  private lean = 0;
  private dressed: TrooperGeometry | null = null;
  private readonly figures = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly host: BreakHost, trooper: TrooperGeometry) {
    const cloth = createTrooperMaterial();
    // The cool lift marching troopers get would turn a falling raider purple
    cloth.emissiveIntensity = 0.12;
    this.deck = new BrokenDeck(this.figure(trooper), cloth);
  }

  get root(): THREE.Group {
    return this.deck.root;
  }

  /** The squad's room to move is limited, or is about to be. */
  get busy(): boolean {
    return this.run !== null && this.run.u < this.run.plan.length + 4;
  }

  /** Radians to roll the camera with a leaning deck. */
  get roll(): number {
    return this.still.matches ? 0 : this.lean * 0.42;
  }

  /** Takes the stage about to be played and returns it with prizes set out and blockers cleared. */
  load(stage: StageDefinition, distance = 0): StageDefinition {
    this.clear();
    const ready = prepareBreaks(stage);
    this.plans = ready.plans;
    this.next = this.plans.findIndex(p => p.spec.z + p.warnAt >= distance);
    if (this.next < 0) this.next = this.plans.length;
    return ready.stage;
  }

  dress(trooper: TrooperGeometry): void {
    if (this.dressed !== trooper) this.deck.dress(this.figure(trooper));
  }

  clear(): void {
    for (const f of this.falling) this.land(f);
    this.falling.length = 0;
    this.close();
    this.deck.reset();
    this.plans = [];
    this.next = 0;
    this.fit = 0;
    this.spread = 1;
  }

  steer(dt: number, targetX: number): number {
    return this.run ? this.run.steer(dt, targetX, this.moving) : targetX;
  }

  /** Runs after everything else has moved, so the ground is the last word on where things stand. */
  update(dt: number, scroll: number, distance: number, targetX: number): void {
    this.now += dt;
    this.moving = scroll > 0;
    if (this.falling.length) this.fall(dt, scroll);
    if (this.deck.root.children[1].visible || this.run) this.deck.drop(dt, scroll);
    const plan = this.plans[this.next];
    if (!this.run && plan && distance >= plan.spec.z + plan.warnAt) {
      this.next++;
      this.start(new BreakRun(plan, distance));
    }
    this.chain(this.run?.plan ?? plan, distance);
    const run = this.run;
    if (!run) return;
    const { host } = this;
    const env = host.env;
    // The broken deck carries its own markings along, so its texture has to stay put
    env.bridgeTexture.offset.y -= scroll * env.deckScrollFactor;
    if (run.advance(dt, scroll, host.x, targetX, host.squad)) this.give(run);
    const { u } = run;
    const calm = this.still.matches;
    const strain = Math.min(1, Math.max(0.12, (u - run.plan.warnAt) / (run.plan.openAt - run.plan.warnAt)));
    if (!run.opened) this.rumble(run, dt, strain);
    this.lean = slope(run.plan, u, u);
    this.toll(run, dt);
    this.carry(run);
    this.deck.pose(run, this.now, strain, !calm && this.moving);
    this.deck.annotate(run, this.now, strain);
    if (run.done) this.close();
  }

  /** Fits the ranks onto the ground that is left. The crossings close ranks the same way. */
  pose(root: THREE.Object3D, dt: number): void {
    const run = this.run;
    if (!run && !this.posed) return;
    const f = run?.footing;
    const narrow = !!f?.active && run!.plan.kind !== 'tilt';
    this.fit += ((narrow ? 1 : 0) - this.fit) * Math.min(1, dt * 9);
    if (!narrow && this.fit < 0.01) this.fit = 0;
    let x = this.host.x;
    if (narrow && f) {
      const room = (f.right - f.left) / 2 - 0.2;
      this.spread = Math.min(1, Math.max(0.55, room / Math.max(0.6, this.host.radius)));
      const reach = Math.min(room, this.host.radius * this.spread);
      const out = strayed(f, x);
      x = Math.min(f.right - reach, Math.max(f.left + reach, x - out)) + out;
    }
    root.position.x = this.host.x + (x - this.host.x) * this.fit;
    root.scale.x = 1 + (this.spread - 1) * this.fit;
    root.position.y = run ? this.lean * (root.position.x + run.plan.side * run.plan.half) : 0;
    root.rotation.z = Math.atan(this.lean);
    this.posed = run !== null || this.fit > 0;
  }

  private start(run: BreakRun): void {
    this.run = run;
    this.beat = 0;
    this.deck.cut(this.host.env.deck, run);
    this.host.banner(callOut(run.plan), 2.2);
    sound.playAction('rubbleFall');
    this.shedRails(run);
  }

  /** Stone parapets go first: they are the first sign, and nothing may be left hanging over a hole. */
  private shedRails(run: BreakRun): void {
    const { plan, u } = run;
    if (plan.kind === 'split') return;
    for (const side of [-1, 1]) {
      if (plan.kind !== 'swing' && side !== plan.side) continue;
      this.shed(side * plan.half, u - plan.length + 1, u - 1);
    }
  }

  private shed(x: number, far: number, near: number): void {
    const { env } = this.host;
    for (const span of env.propChunks) span.shedRails(x, far, near, !env.motes.visible);
  }

  private rumble(run: BreakRun, dt: number, strain: number): void {
    const { plan, u } = run;
    this.beat -= dt;
    if (this.beat > 0 || !this.moving) return;
    this.beat = 0.34 - 0.16 * strain;
    const s = Math.random() * plan.length;
    const x = plan.kind === 'collapse' ? plan.edge + plan.side * Math.random() * (plan.half - Math.abs(plan.edge))
      : plan.kind === 'split' ? 0 : (Math.random() < 0.5 ? -1 : 1) * plan.half * 0.85;
    this.host.dust(x, 0.1, u - s, 7, 3.2);
    sound.playAction(Math.random() < 0.35 ? 'rubbleFall' : 'stoneChip');
    this.host.shake(0.05 + 0.09 * strain);
    // The first few stones drop early, well ahead of the squad, so nobody doubts what comes next
    if (strain > 0.45 && plan.kind !== 'split' && plan.kind !== 'tilt') {
      this.deck.crumble(run, this.now, 0.02, (cx, cs) => doomed(plan, cx, cs, 0, 0.3) && cs > 6 - u * 0.2, plan.kind === 'swing' ? 1 : 0.16);
    }
  }

  private give(run: BreakRun): void {
    const { plan, u } = run;
    if (plan.kind === 'tilt' || plan.kind === 'swing') {
      sound.playAction('ironCrash');
      sound.playAction('swing');
      this.host.shake(0.22);
      if (plan.kind === 'swing') this.deck.crumble(run, this.now, 0.012, (x, s) => doomed(plan, x, s, 0, 0.3));
      return;
    }
    this.deck.crumble(run, this.now, 0.016, (x, s) => doomed(plan, x, s, run.loser));
    sound.playExplosion(true);
    sound.playAction('rubbleFall');
    this.host.shake(0.42);
    const gone = plan.kind === 'collapse' ? plan.side : run.loser;
    for (let i = 0; i < 5; i++) this.host.dust(plan.edge + gone * 1.4, 0.1, u - (i + 0.5) * plan.length / 5, 11, 5);
    if (plan.kind !== 'split') return;
    this.shed(gone * plan.half, u - plan.length + 1, u - 1);
    this.host.banner(gone < 0 ? 'HOLD THE RIGHT →' : '← HOLD THE LEFT', 1.1);
    // The prize on the half that held is there for the taking
    for (const b of this.host.actors.barrels) if (this.isPrize(plan, u, b) && !b.broken) b.hp = Math.min(b.hp, 1);
  }

  private isPrize(plan: BreakPlan, u: number, b: Crate): boolean {
    return plan.kind === 'split' && Math.abs(u - b.z - PRIZE_AT) < 2;
  }

  /** The prize cache stays shut until its bridge splits, or the squad could empty it and still take the troops. */
  private chain(plan: BreakPlan | undefined, distance: number): void {
    if (plan?.kind !== 'split' || this.run?.opened) return;
    for (const b of this.host.actors.barrels) if (this.isPrize(plan, distance - plan.spec.z, b)) b.hp = b.maxHp;
  }

  private toll(run: BreakRun, dt: number): void {
    const { host } = this;
    const troops = run.toll(dt, this.moving, host.x, host.squad);
    if (!troops) return;
    const lost = host.lose(troops);
    run.paid(lost);
    if (!lost) return;
    const { plan } = run;
    const way = plan.kind === 'split' ? run.loser : Math.sign(strayed(run.footing, host.x)) || plan.side;
    host.popup(`−${lost}`, '#ff8f7d', host.x + way, 1.8, 0);
    sound.playAction('bodyImpact');
    for (let i = 0; i < Math.min(5, lost); i++) this.deck.tumble(host.x + way * (0.6 + Math.random() * host.radius * 0.7), (Math.random() - 0.5) * 3, way, false);
  }

  /** Sways, tips or drops everything that stands on the section. */
  private carry(run: BreakRun): void {
    const { plan, u } = run;
    const { actors } = this.host;
    const open = plan.kind === 'swing' ? u > plan.warnAt + 10 : run.opened;
    for (const kind of KINDS) {
      const list = actors[kind] as Actor[];
      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i], s = u - a.z;
        if (s < -4 || s > plan.length + 4) continue;
        if (kind === 'knights' && ((a as Giant).isBoss || (a as Giant).dead)) continue;
        if (kind === 'gates' && (a as Sweeper).triggered) continue;
        if (kind === 'barrels') {
          const b = a as Crate;
          if (b.broken || b.collected) continue;
        }
        const { root } = a.visual;
        if (plan.kind === 'swing') {
          this.shift(a, sway(plan, u, s));
          root.position.x = a.x;
        } else if (plan.kind === 'tilt') {
          const m = slope(plan, u, s);
          // Gates are already lifted clear of the squad this frame: lean on top of that
          root.position.y = (kind === 'gates' ? root.position.y : 0) + m * (a.x + plan.side * plan.half);
          if (kind !== 'knights') root.rotation.z = Math.atan(m);
        }
        if (!open || !this.unsupported(run, a.x, s)) continue;
        list.splice(i, 1);
        this.drop(kind, a, root);
      }
    }
    for (let i = actors.hordes.length - 1; i >= 0; i--) {
      const h = actors.hordes[i], s = u - h.z;
      if (h.dead || s < -4 || s > plan.length + 4) continue;
      if (plan.kind === 'swing') this.shift(h, sway(plan, u, s));
      h.lift = plan.kind === 'tilt' ? slope(plan, u, s) * (h.x + plan.side * plan.half) : 0;
      if (!open || !this.unsupported(run, h.x, s)) continue;
      h.dead = true;
      h.drawn = false;
      h.hpBar.sprite.visible = false;
      this.host.felled(h.maxCount, h.coinReward, h.x, h.z);
      for (let n = 0; n < Math.min(9, h.count); n++) this.deck.tumble(h.x + (Math.random() - 0.5) * 2.6, h.z + (Math.random() - 0.5) * 2.4, 0, true);
    }
  }

  private unsupported(run: BreakRun, x: number, s: number): boolean {
    if (run.plan.kind !== 'swing' && run.since < s * 0.016 + 0.08) return false;
    return doomed(run.plan, x - sway(run.plan, run.u, s), s, run.loser, 0.3);
  }

  /** Moves something with the span by what the span moved, so its own steering still counts. */
  private shift(a: { x: number; baseX?: number }, want: number): void {
    const by = want - (this.shifted.get(a) ?? 0);
    a.x += by;
    if (a.baseX !== undefined) a.baseX += by;
    this.shifted.set(a, want);
  }

  private drop(kind: Kind, a: Actor, root: THREE.Object3D): void {
    if (kind === 'knights') {
      const k = a as Giant;
      k.dead = true;
      k.hp = 0;
      this.host.felled(1, k.coinReward, k.x, k.z);
    }
    // Health figures and shadows belong to things standing on the deck
    const labels: THREE.Object3D[] = [], casters: THREE.Object3D[] = [];
    root.traverse(o => {
      if ((o as THREE.Sprite).isSprite && o.visible) labels.push(o);
      if (o.castShadow) casters.push(o);
    });
    for (const o of labels) o.visible = false;
    for (const o of casters) o.castShadow = false;
    this.falling.push({ labels, casters, kind, actor: a, root, vy: 1.2, spin: (a.x < 0 ? 1 : -1) * (0.7 + Math.random() * 0.8), rx: root.rotation.x, rz: kind === 'knights' ? root.rotation.z : 0 });
  }

  private fall(dt: number, scroll: number): void {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vy -= 17 * dt;
      f.root.position.y += f.vy * dt;
      f.root.position.z += scroll;
      f.root.rotation.z += f.spin * dt;
      f.root.rotation.x -= 0.8 * dt;
      if (f.root.position.y > -26) continue;
      this.falling.splice(i, 1);
      this.land(f);
    }
  }

  /** Pooled models go back upright, because the next stage will stand them on solid ground. */
  private land(f: Falling): void {
    f.root.position.y = 0;
    f.root.rotation.x = f.rx;
    f.root.rotation.z = f.rz;
    for (const o of f.labels) o.visible = true;
    for (const o of f.casters) o.castShadow = true;
    this.host.release(f.kind, f.actor);
  }

  private close(): void {
    const run = this.run;
    this.shifted.clear();
    this.lean = 0;
    if (!run) return;
    this.run = null;
    const { env } = this.host;
    if (env) env.bridgeTexture.offset.y += this.deck.travelled * env.deckScrollFactor;
    this.deck.heal();
    // Whatever outlived a lean stands straight again
    for (const kind of KINDS) for (const a of this.host.actors[kind] as Actor[]) {
      if (kind === 'knights' && (a as Giant).isBoss) continue;
      if (run.plan.kind !== 'tilt') continue;
      a.visual.root.position.y = 0;
      if (kind !== 'knights') a.visual.root.rotation.z = 0;
    }
    for (const h of this.host.actors.hordes) h.lift = 0;
  }

  private figure(trooper: TrooperGeometry): THREE.BufferGeometry {
    this.dressed = trooper;
    const made = this.figures.get(trooper.body);
    if (made) return made;
    const parts = [trooper.body.clone(), trooper.rifle.clone(), trooper.leg.clone().translate(-SOLDIER_LEG_X, 0, 0), trooper.leg.clone().translate(SOLDIER_LEG_X, 0, 0)];
    const whole = (mergeGeometries(parts) ?? parts[0]).translate(0, SOLDIER_HIP_Y - 0.6, 0);
    this.figures.set(trooper.body, whole);
    return whole;
  }
}
