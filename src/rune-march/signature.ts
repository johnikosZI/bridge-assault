import type { Adventure } from './adventure.ts';
import type { Battle } from './battle.ts';

export const signatures = [
  ['Thorn maze', 'Run through the glowing vines in order. Each cut opens the next path.'],
  ['Stampede', 'Face the charge head on. Brace when the horns turn gold.'],
  ['Steam burst', 'Carry water from the blue spring across the bridge. Douse the blazing throat.'],
  ['Poison garden', 'Stand on the spore to ripen it, then get clear before the jaws close.'],
  ['Midnight', 'Catch the pendulum, aim at Jack and Throw. Wait for the star to hit harder.'],
  ['Pearl diver', 'Stay under the moving pearl to steal it before the tide turns.'],
  ['Moonbreaker', 'Stand under the shield to lure a meteor. As soon as it locks red, dodge out.'],
  ['Blackout', 'Shelter under the dark moon when the sun flashes. Then cross the bridge and strike the eye.'],
] as const;

// The projection teaches a single move. The guardian changes sides and
// demands it twice. A perfect ambush leaves a friendly echo for one miss.
export class Signature {
  readonly realm: number;
  constructor(realm: number) {
    this.realm = realm;
  }
  opening = false;
  raid = false;
  turns = 0;
  trapped = false;
  private riposte = false;
  get targetX() {
    return this.realm === 7 ? -this.anchor : this.realm === 0 ? 0 : this.anchor;
  }
  get dueling() {
    return !this.opening && !this.raid;
  }
  // The safe solution is always available. Stay in the strike a little
  // longer to blink through it or parry. A ranger lays a trap before red.
  get bait() {
    return this.realm === 3 || this.realm === 6;
  }
  opportunity(b: Battle) {
    if (!this.bait || this.opening || !this.remaining || this.trapped || !this.aligned(b)) return false;
    if (b.hero === 'ranger') return !this.escape;
    return this.escape && this.remaining <= (b.hero === 'mage' ? 1.04 : 0.79) && (this.realm !== 6 || this.safe);
  }
  counter(b: Battle) {
    if (b.status !== 'playing' || !this.opportunity(b)) return false;
    if (b.hero === 'ranger') {
      this.trapped = true;
      b.cue('chill', b.x, 1);
    } else {
      if (b.hero === 'mage') {
        b.art.spark({ x: -this.anchor, d: 1 }, 0xbdaaff, { x: b.x, d: 0 });
        b.x = b.aim = -this.anchor;
        b.cue('blink', b.x, 0);
      } else b.cue('shield', b.x, 1);
      this.riposte = true;
      this.resolve(b, true);
    }
    return true;
  }
  get bonus() {
    return this.riposte;
  }
  get damage() {
    return Math.min(34, (this.perfect ? 22 : this.rescued ? 14 : 8) + 6 * this.turns);
  }

  round = 0;
  hits = 0;
  rescued = false;
  perfect = false;
  done = false;
  remaining = 0;
  finish = 0;
  private won = false;
  private side = 1;
  private origin = 0;
  private last = 0;
  private cut = 0;
  private focus = 0;
  private filled = false;
  private safe = false;
  locked?: number;
  get active() {
    return this.remaining > 0 || this.finish > 0;
  }
  get duration() {
    return [4.6, 3.45, 4.3, 4.1, 0, 4.8, 4.25, 4.6][this.realm];
  }
  get phase() {
    return 1 - this.remaining / this.duration;
  }
  get span() {
    return this.realm === 6 ? 1.2 : this.realm === 7 ? 2.15 : 0.99;
  }
  get name() {
    return signatures[this.realm][0];
  }
  get landed() {
    return this.won;
  }
  get anchor() {
    return this.side * 2.46;
  }
  get power() {
    return this.focus;
  }
  get loaded() {
    return this.filled;
  }
  get refuge() {
    return this.safe;
  }
  get x() {
    switch (this.realm) {
      case 0:
        return [this.anchor, -this.anchor, 0][Math.min(2, this.cut)];
      case 2:
        return this.filled ? this.anchor : -this.anchor;
      case 5:
        return this.anchor * Math.cos(this.phase * Math.PI * (this.opening ? 1.45 : 2));
      case 7:
        return this.locked === undefined ? this.anchor : -this.anchor;
      default:
        return this.anchor;
    }
  }
  get escape() {
    return (this.realm === 3 && this.filled) || (this.realm === 6 && this.locked !== undefined);
  }
  get verb() {
    return this.realm === 1 ? 'Brace' : this.realm === 2 ? 'Douse' : this.realm === 7 ? 'Strike' : '';
  }
  aligned(b: Battle) {
    return Math.abs(b.x - this.x) < 1.19;
  }
  canAct(b: Battle) {
    if (!this.remaining || !this.aligned(b)) return false;
    if (this.realm === 1) return this.remaining <= this.span;
    if (this.realm === 2) return this.filled;
    return this.realm === 7 && this.safe;
  }
  hint(b: Battle) {
    if (this.finish && this.won && this.raid)
      return this.riposte
        ? '★ Lock broken · +35g'
        : b.journey?.route === 'village'
          ? 'Knights freed!'
          : 'Treasure freed!';
    if (this.finish && this.riposte) return { mage: 'Blink', paladin: 'Parry', ranger: 'Trap' }[b.hero] + ' · +6%';
    if (this.finish)
      return this.won
        ? '✦ ' + this.name + '!'
        : this.rescued && this.hits > this.last
          ? 'Echo saved you!'
          : this.name + ' missed';
    switch (this.realm) {
      case 0:
        return 'Cut the glowing vine · ' + (this.cut + 1) + '/3';
      case 1:
        return !this.aligned(b)
          ? 'Face the charging tusks'
          : this.remaining > this.span
            ? 'Brace when gold'
            : '★ Brace now!';
      case 2:
        return !this.filled ? 'Collect blue water' : this.aligned(b) ? 'Douse now!' : 'Carry water to the flame';
      case 3:
        return !this.filled ? 'Hold still on the spore' : 'Dodge the bite!';
      case 5:
        return 'Follow the pearl · ' + Math.floor(100 * this.focus) + '%';
      case 6:
        return this.escape ? 'Dodge the meteor!' : this.aligned(b) ? 'Stay until red' : 'Bait meteor onto shield';
      case 7:
        return this.locked === undefined
          ? 'Hide in the shadow'
          : this.safe
            ? this.aligned(b)
              ? 'Strike now!'
              : 'Cross to the eye'
            : 'Caught in the light';
    }
    return '';
  }
  start(b: Battle, raid = false) {
    this.raid = raid;
    this.opening = !b.boss && !raid;
    this.turns = 0;
    this.hits = this.round = 0;
    this.perfect = this.rescued = this.done = false;
    this.side = b.x >= 0 ? -1 : 1;
    this.reset(b);
  }
  private reset(b: Battle) {
    this.trapped = this.riposte = false;
    this.remaining = this.duration;
    this.locked = undefined;
    this.filled = this.safe = this.won = false;
    this.focus = this.cut = 0;
    this.last = this.hits;
    this.origin = b.x;
    if (this.realm === 6 && !this.raid) (b.boss ?? b.journey!.ambush.actor!).x = this.anchor;
    b.cue('shield', this.x, 7);
  }
  use(b: Battle) {
    if (b.status !== 'playing' || !this.canAct(b)) return false;
    this.resolve(b, true);
    return true;
  }
  private resolve(b: Battle, won: boolean) {
    this.remaining = 0;
    this.finish = 0.72;
    this.won = won;
    if (won && this.trapped) this.riposte = true;
    if (this.riposte) this.turns++;
    const echo = !won && this.dueling && !this.rescued && b.journey!.ambush.charged;
    if (echo) this.rescued = true;
    if (!won && !echo) {
      b.cue('warning', this.x, 2);
      return;
    }
    this.hits++;
    const target = this.raid ? { x: this.targetX, d: 9 } : (b.boss ?? b.journey!.ambush.actor)!;
    b.art.spark(target, 0xffdd6b, { x: this.x, d: 2 });
    b.cue('smash', this.x, 5);
  }
  step(j: Adventure, b: Battle, dt: number) {
    if (this.finish) {
      this.finish = Math.max(0, this.finish - dt);
      if (this.finish) return;
      this.round++;
      if (this.raid) j.breakout.open(j, b, this.won, this.riposte);
      if (!this.opening && this.round === 1) {
        this.side *= -1;
        this.reset(b);
        return;
      }
      this.done = true;
      if (this.raid) return;
      this.perfect = this.hits === this.round && !this.rescued;
      if (this.opening) {
        if (this.perfect) b.charge = 100;
        return;
      }
      if (this.hits !== 2) j.fail(b, false, this.name);
      if (b.status !== 'playing' || !this.hits) return;
      const percent = this.damage;
      if (this.perfect) j.mend(b, true);
      b.hit(b.boss!, percent === 34 ? b.boss!.hp : (b.boss!.max * percent) / 100);
      j.announce(b, this.name + ' · ' + percent + '%' + (this.perfect ? ' · +1 Finesse' : ''));
      return;
    }
    this.remaining = Math.max(0, this.remaining - dt);
    const near = this.aligned(b);
    switch (this.realm) {
      case 0:
        if (near) {
          b.cue('chime', this.x, 1);
          if (++this.cut === 3) return this.resolve(b, true);
        }
        break;
      case 2:
        if (near && !this.filled) {
          this.filled = true;
          b.cue('chill', b.x, 0);
        }
        break;
      case 3:
        if (!this.filled) {
          if (!near || Math.abs(this.origin - b.x) > 0.35) {
            this.origin = b.x;
            this.focus = 0;
          } else this.focus = Math.min(1, this.focus + dt / 0.7);
          if (this.focus >= 1) {
            this.filled = true;
            this.remaining = Math.min(this.remaining, 1.48);
            b.cue('warning', this.x, 1);
          }
        }
        if (!this.remaining) return this.resolve(b, this.filled && Math.abs(b.x - this.anchor) > 1.85);
        break;
      case 5:
        if (near) this.focus = Math.min(1, this.focus + dt / 2.35);
        if (this.focus >= 1) return this.resolve(b, true);
        break;
      case 6:
      case 7:
        if (this.locked === undefined && this.remaining <= this.span) {
          this.locked = b.x;
          this.safe = near;
          b.cue('warning', b.x, 1);
        }
        if (this.realm === 6 && !this.remaining)
          return this.resolve(b, this.safe && Math.abs(this.locked! - b.x) > 1.78);
        break;
    }
    if (!this.remaining) this.resolve(b, false);
  }
}
