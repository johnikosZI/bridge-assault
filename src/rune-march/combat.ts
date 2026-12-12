import { techniques, echoes } from './expedition.ts';
import type { Battle, Unit, Bolt } from './battle.ts';
import { legend, slots, type Slot, type Kit } from './gear.ts';

type State = { time: number; party: number; guard: number; x: number };
export type Sight = { x: number; d: number };
type Field = Sight & { armed?: boolean; life: number; type: 'trap' | 'trail' | 'cloud'; tick: number };
type Spirit = { life: number; kind: 'shade' | 'skeleton' | 'archer' };
type Flash = Sight & { life: number; color: number; lightning: boolean; from?: Sight };
export const alive = (u: Unit) => u.hp > 0 && !u.hidden && u.d > 0 && u.d <= 30;
export const lateInterrupt = 0.85;
export const casterWindow = 2.5;
export function castTime(b: Battle, u: Unit) {
  if (!alive(u) || b.journey?.segment === 'rift') return 0;
  // An ambush guardian uses a boss model but keeps its own cast timer.
  if (u.channel) return u.channel;
  return u.boss ? (b.journey?.channel ?? 0) : 0;
}

// The button and the spell must pick the same caster when lanes overlap.
export function techniqueTarget(b: Battle) {
  let caster: Unit | undefined;
  let nearest: Unit | undefined;
  for (const u of b.units) {
    if (!alive(u) || !b.inLane(u)) continue;
    if (castTime(b, u)) {
      if (!caster || u.d < caster.d) caster = u;
    } else if (u !== b.journey?.ambush.actor && (!nearest || u.d < nearest.d)) nearest = u;
  }
  return caster ?? nearest;
}

export function interruptCue(b: Battle) {
  const j = b.journey;
  if (b.art.cool[0] || b.trial || j?.prompt) return;
  if (j?.segment === 'rift') {
    if (!j.rift.gold || !j.rift.aim(b)) return;
    return j.rift.shining(j) ? 'late' : 'casting';
  }
  const target = techniqueTarget(b);
  const left = target && castTime(b, target);
  if (left) return left <= lateInterrupt ? 'late' : 'casting';
}

const object = (u: Unit) =>
  u.kind === 'chest' ||
  u.kind === 'totem' ||
  u.role === 'cage' ||
  u.role === 'anchor' ||
  u.role === 'web' ||
  u.role === 'egg';
export const hostile = (u: Unit) => alive(u) && !object(u);
const inReach = (a: Sight, v: Unit, w: number, d: number) => Math.abs(a.x - v.x) < w && Math.abs(a.d - v.d) < d;

const starPulsesLeft = (seconds: number) => Math.ceil(seconds * 2 - 1e-9);

export class Arts {
  cool = [0, 0];
  parry = 0;
  canParry(b: Battle) {
    return (
      b.hero === 'paladin' &&
      !this.cool[1] &&
      !b.starTime &&
      !b.ward &&
      b.strikes.some((s) => !(s.delay && s.delay > 0) && s.time <= 0.72 && Math.abs(s.x - b.x) < s.width)
    );
  }
  fields: Field[] = [];
  spirits: Spirit[] = [];
  flashes: Flash[] = [];
  private history: State[] = [];
  private echoAt = 0;
  private comboUntil = 0;
  private comboStart = 0;
  lastEcho = -Infinity;
  echoCount = 0;

  prime(b: Battle) {
    if (b.journey?.echo && !this.echoAt) this.echoAt = b.time + 0.55;
  }

  private echoStrike(b: Battle) {
    const j = b.journey;
    if (!j?.echo || !b.units.some(hostile)) return;
    this.echoAt = 0;
    this.lastEcho = b.time;
    this.echoCount++;
    if (this.echoCount > 1 && !j.sweep && !b.starTime) {
      this.comboUntil = b.time + 0.85;
      this.comboStart = b.kills;
    }
    const spell = echoes[j.echo];
    const color = spell.color;
    const targets = b.units.filter(hostile).sort((a, c) => a.d - c.d);
    const first = targets[0];
    const origin = { x: b.x, d: 0 };
    const damage = this.power(b);
    const strike = (u: Unit, factor: number) =>
      b.hit(u, u.boss ? u.max * 0.014 : Math.max(damage * factor, u.max * (u.role ? 0.08 : 0.5)), false, true);
    switch (j.echo) {
      case 'souls':
        for (let i = 0; i < 3; i++) this.spirit('archer');
        this.spark(origin, color);
        break;
      case 'storm':
      case 'bounce': {
        let from = origin;
        const ice = j.echo === 'storm';
        if (!ice) targets.sort((a, c) => a.x - c.x);
        for (const u of targets.slice(0, ice ? 5 : 9)) {
          this.spark(u, color, from, ice);
          if (ice && !u.boss && u.role !== 'spider') u.stun = 1.35;
          strike(u, ice ? 1.8 : 1.2);
          from = u;
        }
        break;
      }
      case 'venom':
        this.spark(first, color, origin);
        this.field('cloud', first.x, first.d, 4);
        for (const u of targets)
          if (inReach(first, u, 3.6, 6)) {
            u.poison = 3;
            strike(u, 2);
          }
        break;
      case 'blast':
        for (const x of [-2.65, 0, 2.65]) {
          const aim = targets.find((u) => Math.abs(u.x - x) < 1.4) ?? { x, d: first.d };
          this.spark(aim, color, { x: x - 1, d: aim.d + 9 });
          for (const u of targets)
            if (Math.round(u.x / 2.65) === Math.round(x / 2.65) && Math.abs(u.d - aim.d) < 4.5) strike(u, 1.7);
        }
        break;
    }
    if (this.comboUntil <= b.time || !j.sweep) j.announce(b, spell.name, 1.2);
    b.cue(j.echo === 'blast' ? 'burst' : j.echo === 'storm' ? 'chain' : 'relic', first.x, first.d);
  }
  // Spatial triggers share a recovery time. Interrupts and precise dodges
  // always bypass it, so a well-timed play can chain two spells.
  get rail() {
    return this.fromRail;
  }
  readyIn(time: number) {
    return Math.max(0, this.nextMove - time);
  }
  get central() {
    return this.volleys;
  }
  get planted() {
    return Math.min(1, this.still / 1.5);
  }
  private fromRail = 0;
  private stillX = 0;
  private still = 0;
  private volleys = 0;
  private nextMove = 0;
  private shadeReady = 0;
  shieldReady(b: Battle) {
    return (
      b.journey?.wild === 'souls' &&
      b.time >= this.shadeReady &&
      this.spirits.filter((s) => s.kind === 'shade').length >= 3
    );
  }
  shield(b: Battle) {
    if (!this.shieldReady(b)) return false;
    for (let i = 0; i < 3; i++)
      this.spirits.splice(
        this.spirits.findIndex((s) => s.kind === 'shade'),
        1,
      );
    this.shadeReady = b.time + 12;
    b.ward = 0.6;
    b.cue('shield', b.x, 1, 'Shade guard');
    return true;
  }
  resetMove(b: Battle) {
    this.fromRail = 0;
    this.nextMove = b.time;
    this.stillX = b.x;
    this.still = 0;
    this.volleys = 0;
  }
  private moveEcho(b: Battle) {
    const j = b.journey;
    if (j?.wild === 'storm' && j.rite.left && !j.rite.extended) {
      j.rite.extended = true;
      j.rite.left += 1.5;
      b.cue('chime', b.x, 1, '+1.5s');
    }
    if (j?.wild === 'bounce' && b.guard < b.baseGuard + 3) {
      b.guard++;
      b.cue('shield', b.x, 1, '+1 guard', 'guard');
    }
    j?.strikeRune(b);
    j?.moth.wake(b);
    this.nextMove = b.time + 6;
    this.still = 0;
    this.volleys = 0;
    this.prime(b);
  }
  private footwork(b: Battle, dt: number) {
    const echo = b.journey?.echo;
    if (echo === 'storm' && Math.abs(b.x) > 2.45) {
      const rail = Math.sign(b.x);
      if (rail === -this.fromRail && b.time >= this.nextMove) this.moveEcho(b);
      this.fromRail = rail;
    } else if (echo === 'venom') {
      if (Math.abs(this.stillX - b.x) > 0.38) {
        this.stillX = b.x;
        this.still = 0;
      }
      if (b.time >= this.nextMove && (this.still += dt) >= 1.5) this.moveEcho(b);
    }
  }

  private trailX = 0;
  private echo = 0;
  private lastRune = -1;
  private shot = 0;
  private lastFire = 0;
  private lastSpirit = 0;
  private rain = 0;
  private pulse = 0;
  starfall(b: Battle, remaining: number) {
    // Count half-second boundaries crossed, including the last star at expiry.
    const hits = starPulsesLeft(b.starTime) - starPulsesLeft(remaining);
    for (let i = 0; i < hits; i++) {
      // Reacquire on each pulse. Spore children wait for the next pulse.
      for (const u of b.units.slice()) {
        if (!hostile(u)) continue;
        const hp = u.hp;
        const fraction = u.boss || u.role === 'spider' ? 0.01 : u.role ? 0.08 : 0.25;
        b.hit(u, u.max * fraction, false, true);
        if (u.hp < hp) this.spark(u, 0xffcf67);
      }
    }
  }
  awaken(b: Battle) {
    if (b.hero === 'paladin') {
      b.restore(2);
      this.spark({ x: b.x, d: 0 }, 0xffdb85);
    } else {
      this.rain = b.hero === 'mage' ? 3 : 5;
      this.pulse = 0.55;
    }
  }
  readonly alt = new Set<Slot>();
  private lastRail = 0;
  private anchorX = 0;
  private rest = 0;
  surgeUntil = 0;
  get anchored() {
    return this.rest >= 1;
  }
  volley(b: Battle) {
    return 1 + (this.surgeUntil > b.time ? 0.6 : 0) + (this.anchored ? 0.4 : 0);
  }
  readonly legendary = new Set<Slot>();
  readonly starforged: boolean;
  private nextSalvo = 0;
  escort(b: Battle) {
    return b.starTime > 0 && (this.starforged || b.journey?.company.won);
  }
  // A successful squad joins the duel immediately. Wearing even one of
  // their pieces brings the same four flankers on every future star.
  private flank(b: Battle) {
    if (!this.escort(b) || b.time < this.nextSalvo) return;
    const foes = b.units.filter((u) => hostile(u) && !u.veil && (!u.boss || !b.journey?.sealed));
    if (!foes.length) return;
    this.nextSalvo = b.time + 0.72;
    const power = this.power(b) * 0.43;
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 1 : -1) * 3.76;
      const target = foes.reduce((near, u) =>
        u.d + Math.abs(x - u.x) < near.d + Math.abs(x - near.x) ? u : near,
      );
      b.bolts.push({
        x,
        d: 1 + (i >= 2 ? 1 : 0),
        target,
        power: power * (target.boss ? 0.42 : 1),
        counter: false,
        frost: false,
        echo: true,
      });
      this.spark(target, 0xffce64, { x, d: 1.2 });
    }
  }
  rewound = false;
  trained = [false, false];
  constructor(save?: Kit) {
    this.starforged = !!save && slots.some((k) => save.bag[save[k]]?.enchanted);
    if (save)
      for (const k of slots) {
        const it = save.bag[save[k]];
        if (legend(it)) (it.alternate ? this.alt : this.legendary).add(k);
      }
  }
  spark(u: Sight, color: number, from?: Sight, lightning = false) {
    if (this.flashes.length < 26)
      this.flashes.push({
        x: u.x,
        d: u.d,
        color,
        lightning,
        life: 0.26,
        from: from ? { x: from.x, d: from.d } : undefined,
      });
  }
  private spirit(kind: Spirit['kind']) {
    if (this.spirits.length >= 5) this.spirits.shift();
    this.spirits.push({ kind, life: kind === 'archer' ? 10 : kind === 'shade' ? 6 : 9 });
  }
  private field(type: Field['type'], x: number, d: number, life: number) {
    if (this.fields.length >= 10) this.fields.shift();
    this.fields.push({ x, d, type, life, tick: 0 });
  }
  // Each stat gate readies one empowered technique. Two landed surges
  // can earn the company star for a hero travelling with a small party.
  readonly charges: ('power' | 'haste')[] = [];
  surges = 0;
  flare = 0;
  flareType?: 'power' | 'haste';
  flareAt = 0;
  armGate(kind: 'power' | 'haste') {
    this.charges.push(kind);
    this.cool[0] = 0;
  }
  private releaseGate(b: Battle, foe: Unit, power: number) {
    const kind = this.charges.shift();
    if (!kind) return;
    this.surges++;
    this.flareType = kind;
    this.flare = 0.72;
    this.flareAt = foe.d;
    if (this.charges.length || kind === 'haste') this.cool[0] = 0;
    if (b.party < 10) b.guard += 2;
    if (kind === 'power') {
      for (const u of b.units.slice()) {
        if (!hostile(u) || u.boss || u.role === 'spider' || Math.abs(u.d - foe.d) > 6) continue;
        this.spark(u, 0xffc84e, foe);
        b.hit(u, Math.max(power * 3, u.max * 0.75), false, true);
      }
    } else {
      for (let i = 0; i < 3; i++) this.spirit('archer');
    }
    b.cue(kind === 'power' ? 'smash' : 'chime', foe.x, foe.d);
    b.journey?.announce(b, (kind === 'power' ? 'Shockwave' : 'Triple haste') + (this.surges === 2 ? ' · ★' : ''));
  }
  private power(b: Battle) {
    return (b.basePower + b.power) * (0.065 + 0.011 * b.party) * (1 + b.stage * 0.018);
  }
  private chain(b: Battle, start: Unit, power: number, count: number, ice: boolean) {
    const seen = new Set([start]);
    let prev = start;
    for (let i = 0; i < count; i++) {
      const t = b.units.find(
        (v) => !seen.has(v) && alive(v) && !object(v) && inReach(prev, v, ice ? 7 : 3.5, ice ? 14 : 7),
      );
      if (!t) return;
      seen.add(t);
      this.spark(t, 0x72eaff, prev, true);
      b.hit(t, power * (ice ? 2 : 1), ice);
      prev = t;
    }
  }
  private burst(b: Battle, target: Unit, power: number, fire: boolean) {
    const venom = fire && !!target.poison;
    this.spark(target, venom ? 0xaaff43 : 0xff8831);
    if (venom) {
      target.poison = 0;
      this.field('cloud', target.x, target.d, 3);
    }
    for (const u of b.units.slice())
      if (alive(u) && inReach(target, u, venom ? 3.4 : 1.9, 4.5)) b.hit(u, power * (venom ? 1.6 : 1));
  }
  use(b: Battle, slot: 0 | 1) {
    if (b.status !== 'playing' || b.journey?.prompt || this.cool[slot] > 0 || b.trial) return false;
    if (b.tutorial && b.lesson !== 6 + slot) return false;
    const spec = techniques[b.hero][slot];
    const foe = techniqueTarget(b);
    const counter = b.journey?.counter;
    if (slot === 0 && b.hero === 'ranger' && counter?.ready(b)) {
      const trap = counter.trap(b)!;
      counter.start(b, trap.x, trap.d);
      trap.life = 0;
      // Blasting a charged trap does not require a surviving target.
      if (!foe) {
        b.cue('burst', trap.x, trap.d);
        this.cool[0] = spec.seconds;
        return true;
      }
    }
    if (slot === 0 && !foe) return false;
    if (slot === 1 && b.hero === 'mage' && counter?.ready(b)) counter.start(b, b.x, 0);
    const intercept = slot === 1 && b.journey?.pirates.ready(b);
    this.cool[slot] = spec.seconds;
    this.trained[slot] = true;
    let portal: number | undefined;
    if (slot === 1) {
      portal = intercept ? b.journey!.pirates.intercept(b) : b.journey?.moth.catch(b);
      b.journey?.bond.onSecond(b);
    }
    const power = this.power(b);
    if (slot === 0 && foe) {
      const interrupted = b.journey?.interrupt(b, foe);
      if (interrupted && this.legendary.has('hands')) this.recover(2);
      const lightning = b.hero === 'mage';
      this.spark(foe, lightning ? 0x89beff : 0xffce73, { x: b.x, d: 0 }, lightning);
      if (b.hero === 'mage') {
        const ice = foe.chill > 0;
        this.chain(b, foe, power * 2.3, 3, ice);
        b.hit(foe, power * (ice ? 6 : 3));
        b.cue('chain', foe.x, foe.d);
      } else if (b.hero === 'ranger') {
        this.burst(b, foe, power * 3.6, true);
        b.cue('burst', foe.x, foe.d);
      } else {
        for (const u of b.units.slice())
          if (alive(u) && Math.abs(u.x - b.x) < 2) {
            if (!u.boss && !object(u)) {
              u.stun = 1.7;
              u.d = Math.min(28, u.d + 3);
            }
            b.hit(u, power * 2.7);
          }
        if (b.guard < 6) b.guard++;
        b.cue('smash', b.x, 0);
      }
      this.releaseGate(b, foe, power);
      b.journey?.gates.smash(b, foe);
    } else if (b.hero === 'mage') {
      const safe = [-3, -1.5, 0, 1.5, 3].filter(
        (x) =>
          Math.abs(x - b.x) > 1.25 &&
          !b.strikes.some((s) => !((s.delay ?? 0) > 0) && Math.abs(x - s.x) < s.width + 0.15),
      );
      safe.sort((x, y) => Math.abs(x - b.x) - Math.abs(y - b.x));
      this.spark({ x: b.x, d: 0 }, 0x9f8dff);
      b.x = b.aim = portal ?? safe[0] ?? (b.x > 0 ? -2.7 : 2.7);
      b.ward = Math.max(1.3, b.ward);
      this.spark({ x: b.x, d: 0 }, 0xbb88ff);
      b.cue('blink', b.x, 0);
    } else if (b.hero === 'ranger') {
      this.field('trap', b.x, 7, 4);
      b.cue('chill', b.x, 7);
    } else {
      const before = b.party;
      b.restore(3);
      if (before < b.party) b.guard += Math.max(0, Math.min(2, b.baseGuard + 2 - b.guard));
      this.parry = 0.75;
      this.spark({ x: b.x, d: 0 }, 0x7bffbb);
      b.cue('shield', b.x, 0);
    }
    return true;
  }

  recover(seconds: number) {
    for (let i = 0; i < this.cool.length; i++) this.cool[i] = Math.max(0, this.cool[i] - seconds);
  }

  forget() {
    this.history.length = 0;
  }
  rewind(b: Battle) {
    if (this.rewound || !this.legendary.has('neck') || !this.history.length) return false;
    const old = this.history[0];
    this.rewound = true;
    b.guard = old.guard;
    b.party = old.party;
    b.x = b.aim = old.x;
    b.ward = 1.75;
    this.spark({ x: b.x, d: 0 }, 0xffde77);
    b.cue('blink', b.x, 0, 'Hourglass');
    return true;
  }
  lost(amount: number) {
    if (this.legendary.has('head')) for (let i = 0; i < Math.min(5, amount); i++) this.spirit('skeleton');
  }
  killed(b: Battle) {
    if (
      b.journey &&
      !b.journey.sweep &&
      this.comboUntil > b.time &&
      !b.starTime &&
      b.kills - this.comboStart >= 5
    ) {
      b.journey.sweep = true;
      b.journey.announce(b, 'Echo sweep · +1 Finesse');
    }
    if (this.legendary.has('weapon') && b.kills % 5 === 0) this.spirit('archer');
    if (b.journey?.runes.has('souls') && b.kills % 3 === 0) {
      this.spirit('shade');
      const j = b.journey;
      if (j.moth.available(j) && ++j.moth.shades === 3) j.moth.wake(b);
    }
  }
  dodge(b: Battle) {
    if (this.legendary.has('shoulders') && b.boss) {
      this.spark(b.boss, 0x57ecff, { x: b.x, d: 0 });
      b.hit(b.boss, b.boss.max * 0.012);
    }
  }
  armed(b: Battle, bolt: Bolt) {
    const runes = b.journey?.runes;
    if (!runes?.size) return;
    this.shot++;
    if (b.time >= this.nextMove) {
      if (runes.has('bounce') && Math.abs(b.x) > 2.4 && hostile(bolt.target)) {
        this.spark(bolt.target, 0xffda65, { x: Math.sign(b.x) * 4.25, d: bolt.target.d / 2 });
        for (const enemy of b.units) {
          if (!hostile(enemy) || enemy.boss || enemy.role === 'spider' || Math.abs(enemy.d - bolt.target.d) > 4.8)
            continue;
          enemy.stun = 1.24;
          this.spark(enemy, 0xffda65, bolt.target);
        }
        this.moveEcho(b);
      }
      if (runes.has('blast') && Math.abs(b.x) < 1.2 && ++this.volleys >= 3) this.moveEcho(b);
    }
    const burst = this.shot % 4 === 0 && (runes.has('blast') || runes.has('flame'));
    bolt.burst = burst;
    bolt.trigger = true;
    if (!runes.has('split')) return;
    const sides = b.units.filter((v) => v !== bolt.target && alive(v) && Math.abs(v.x - b.x) < 3.45);
    for (let i = 0; i < 2; i++) {
      const target = sides[i] ?? bolt.target;
      b.bolts.push({
        ...bolt,
        target,
        x: bolt.x + (i ? -0.6 : 0.6),
        power: bolt.power * 0.55,
        counter: false,
        echo: true,
      });
    }
  }
  ricochet(b: Battle, u: Unit, power: number) {
    const next = b.units.find((v) => v !== u && alive(v) && inReach(u, v, 3.4, 6));
    if (!next) return;
    this.spark(next, 0xfdd673, u);
    b.hit(next, power * 0.6);
  }
  proc(b: Battle, bolt: Bolt) {
    const runes = b.journey?.runes;
    if (!runes?.size) return;
    const t = bolt.target;
    if (runes.has('venom') && !object(t)) t.poison = 2.5;
    if (!bolt.trigger) return;
    const power = bolt.power * 2.2;
    if (bolt.burst) {
      this.burst(b, t, power * (b.journey?.wild === 'blast' && t.role === 'anchor' ? 2 : 1), runes.has('flame'));
      if (b.time - this.lastFire > 0.35) {
        b.cue('burst', t.x, t.d);
        this.lastFire = b.time;
      }
    }
    if (b.time === this.lastRune) return;
    this.lastRune = b.time;
    if (runes.has('bounce')) this.ricochet(b, t, power);
    if (runes.has('storm') && b.time >= this.echo) {
      this.echo = b.time + 0.57;
      const ice = bolt.frost || t.chill > 0;
      this.chain(b, t, power, ice ? 4 : 2, ice);
      this.spark(t, 0x65deff, { x: b.x, d: 0 }, true);
      b.hit(t, power * (ice ? 2 : 1));
    }
  }

  step(b: Battle, dt: number) {
    if (this.alt.has('boots')) {
      if (Math.abs(b.x - this.anchorX) > 0.27) {
        this.rest = 0;
        this.anchorX = b.x;
      } else this.rest += dt;
    }
    if (this.alt.has('weapon') && Math.abs(b.x) > 2.42) {
      const side = Math.sign(b.x);
      if (this.lastRail === -side) {
        this.surgeUntil = b.time + 2;
        b.cue('chain', b.x, 0);
      }
      this.lastRail = side;
    }
    this.parry = Math.max(0, this.parry - dt);
    if (b.journey?.echo) this.footwork(b, dt);
    if (b.status !== 'playing') return;
    this.flare = Math.max(0, this.flare - dt);
    if (this.echoAt && b.time >= this.echoAt) this.echoStrike(b);
    if (this.rain && (this.pulse -= dt) <= 0) {
      this.rain--;
      this.pulse = 0.86;
      const target = b.units.find((u) => alive(u) && b.inLane(u));
      if (b.hero === 'mage' && target) {
        this.spark(target, 0xffb339, { x: target.x - 1.3, d: target.d + 6 });
        this.burst(b, target, this.power(b) * 1.25, true);
      } else if (b.hero === 'ranger') {
        for (const sign of [-1, 1]) {
          const flank = b.units.find((u) => alive(u) && (u.x - b.x) * sign > 0 && Math.abs(u.x - b.x) < 3.4);
          if (flank)
            b.bolts.push({
              x: b.x + sign,
              d: 0,
              target: flank,
              power: this.power(b) * 0.81,
              counter: false,
              frost: !!b.frost || !!b.journey?.runes.has('ice'),
              echo: true,
            });
        }
      }
    }
    this.flank(b);
    this.recover(dt);
    if (this.legendary.has('neck') && !this.rewound) {
      const last = this.history.at(-1);
      if (!last || last.time + 0.1 <= b.time)
        this.history.push({ time: b.time, party: b.party, guard: b.guard, x: b.x });
      while (this.history.length > 1 && this.history[1].time <= b.time - 3) this.history.shift();
    }
    if (this.legendary.has('boots') && Math.abs(b.x - this.trailX) > 0.76) {
      this.field('trail', this.trailX, 1.6, 2.35);
      this.trailX = b.x;
    }
    for (const u of b.units)
      if (u.poison && u.hp > 0) {
        u.poison = Math.max(0, u.poison - dt);
        b.hit(u, this.power(b) * dt * 0.26, false, true);
      }
    for (const f of this.fields) {
      f.life -= dt;
      if ((f.tick -= dt) > 0) continue;
      f.tick = 0.22;
      for (const u of b.units)
        if (alive(u) && inReach(f, u, f.type === 'trail' ? 0.85 : 1.82, f.type === 'trap' ? 6.9 : 3.3)) {
          if (f.type === 'trap') {
            if (hostile(u)) f.armed = true;
            u.chill = 2;
            if (!u.boss && !object(u)) u.stun = 0.35;
          } else if (!object(u)) b.hit(u, this.power(b) * 0.25, false, true);
        }
    }
    if (this.fields.length) this.fields = this.fields.filter((f) => f.life > 0);
    if (this.flashes.length) this.flashes = this.flashes.filter((f) => (f.life -= dt) > 0);
    if (this.spirits.length) {
      this.spirits = this.spirits.filter((s) => (s.life -= dt) > 0);
      if (this.lastSpirit <= b.time) {
        this.lastSpirit = b.time + 0.78;
        const targets = b.units.filter(hostile);
        if (targets.length)
          this.spirits.forEach((s, i) => {
            const target = targets[i % targets.length];
            if (s.kind === 'shade' && Math.abs(target.x - b.x) > 1.72) return;
            b.bolts.push({
              target,
              x: b.x + (i - 2) * 0.45,
              d: 0,
              power:
                this.power(b) *
                (s.kind === 'archer' ? 0.69 : s.kind === 'shade' ? 0.4 : 0.49) *
                (target.role === 'spider' || target.boss ? 0.52 : 1),
              counter: false,
              frost: false,
              echo: true,
            });
          });
      }
    }
  }
}
