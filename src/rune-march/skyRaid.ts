import type { Battle } from './battle.ts';
import type { Adventure } from './adventure.ts';
import { maxMages } from './campaign.ts';
import { techniques } from './expedition.ts';
import { hostile } from './combat.ts';

// A ship shadows the party on the approach to Cloud Regatta. A missed
// interception puts real allies in the hold. Capture it to get them back.
export class SkyRaid {
  active = false;
  won = false;
  lost = 0;
  crew: 'idle' | 'away' | 'home' | 'lost' = 'idle';
  private pass = 0;
  private turn = 1;
  private base = 0;
  private wait = 0;
  readonly duration = 5.6;
  left = 0;
  x = 0;
  lane = 0;
  planned(j: Adventure) {
    return j.stage % 4 === 2 && j.moth.bounty !== 'ready' && !j.moth.away;
  }
  begin(j: Adventure, b: Battle) {
    this.active = true;
    this.turn = (j.variant % 2 ? 1 : -1) * (j.route === 'vault' ? -1 : 1);
    this.base = (j.realm % 4) * 0.32;
    this.dive(b);
  }
  private dive(b: Battle) {
    this.left = this.duration;
    this.lane = this.turn * 2.45;
    this.x = -this.lane;
    b.art.cool[1] = 0;
    b.cue('boss', this.x, 16);
  }
  get settling() {
    return this.wait > 0;
  }
  get finished() {
    return !this.active && this.pass > 0;
  }
  get d() {
    return 10 + 6 * (this.left / this.duration) + this.wait * 3;
  }
  aim(b: Battle) {
    return b.hero === 'mage' ? -this.lane : this.lane;
  }
  cost(b: Battle) {
    return Math.min(6, Math.floor(b.party / 4));
  }
  window(b: Battle) {
    if (b.hero === 'ranger') return [0.65, 2.25] as const;
    return [0, b.hero === 'mage' ? 1.35 : 1.08] as const;
  }
  ready(b: Battle) {
    const [end, start] = this.window(b);
    return (
      this.active &&
      !this.settling &&
      this.left > end &&
      this.left <= start &&
      Math.abs(b.x - this.aim(b)) < 1.4 &&
      !b.art.cool[1]
    );
  }
  hint(b: Battle) {
    if (this.settling)
      return this.won
        ? 'Ship captured!'
        : this.pass === 1
          ? 'One more pass · Win them back'
          : 'The raiders escaped';
    const skill = techniques[b.hero][1].short;
    if (this.ready(b)) return '★ ' + skill + ' now!';
    if (b.art.cool[1] || this.left <= this.window(b)[0]) return 'Missed the hook';
    if (Math.abs(b.x - this.aim(b)) >= 1.4)
      return b.hero === 'mage'
        ? 'Stand in the portal'
        : b.hero === 'paladin'
          ? 'Guard the gold lane'
          : 'Aim ahead of the ship';
    return 'Wait for ★ · ' + skill;
  }
  step(b: Battle, dt: number) {
    if (this.settling) {
      this.wait = Math.max(0, this.wait - dt);
      if (!this.wait) {
        if (this.pass === 2 || this.won) this.active = false;
        else {
          this.turn *= -1;
          this.dive(b);
        }
      }
      return;
    }
    this.left = Math.max(0, this.left - dt);
    const t = 1 - this.left / this.duration;
    this.x = this.lane * (-Math.cos(t * Math.PI) + Math.sin(t * Math.PI * 2) * this.base * 0.42);
    if (this.left > 0) return;
    const taken = this.cost(b);
    b.party -= taken;
    this.lost += taken;
    this.pass++;
    this.wait = 1.25;
    if (taken) b.cue('thief', b.x, 1, '−' + taken + ' captured');
    if (this.pass === 2 && this.lost) {
      b.losses += this.lost;
      b.art.lost(this.lost);
      b.firstLoss ||= 'Sky raiders';
    }
  }
  // The ordinary second technique still fires. A correct read turns the
  // hook around, clears the boarders and cancels the next pass.
  intercept(b: Battle) {
    const j = b.journey!;
    this.pass++;
    this.wait = 1.4;
    this.won = true;
    b.party = Math.min(maxMages, b.party + this.lost);
    this.lost = 0;
    b.charge = 100;
    b.art.prime(b);
    for (const u of b.units.slice()) if (hostile(u)) b.hit(u, u.max * 2);
    if (j.route === 'vault') {
      j.secret = true;
      b.gold += 60;
      b.cue('coin', this.x, this.d, '60g', 'gold');
    } else {
      j.rescued = 6;
      b.reward({ kind: 'mages', amount: 6 });
    }
    b.art.spark({ x: this.x, d: this.d }, 0xffde72, { x: b.x, d: 1 });
    b.cue('smash', this.x, this.d);
    return b.hero === 'mage' ? this.lane : undefined;
  }
  canCrew(b: Battle) {
    const j = b.journey!;
    return (
      this.won &&
      !j.vanguard.getTarget(b) &&
      this.crew === 'idle' &&
      j.sailing &&
      j.elapsed < 6 &&
      b.party >= 12 &&
      !j.vanguard.deployed &&
      b.status === 'playing' &&
      !j.prompt
    );
  }
  board(b: Battle) {
    if (!this.canCrew(b)) return false;
    this.crew = 'away';
    b.party -= 6;
    b.cue('relic', b.x, 1);
    b.journey!.announce(b, '3 tailwinds to bring them home');
    return true;
  }
  dock(b: Battle) {
    if (this.crew !== 'away') return;
    if (b.journey!.crossing.collected === 3) {
      this.crew = 'home';
      b.party = Math.min(maxMages, b.party + 6);
      b.gold += 90;
      b.cue('coin', b.x, 1, '90g', 'gold');
      b.journey!.announce(b, 'Crew home · +90g');
    } else {
      this.crew = 'lost';
      b.losses += 6;
      b.art.lost(6);
      b.firstLoss ||= 'Lost crew';
      b.journey!.announce(b, 'Crew lost · −6');
    }
  }
}
