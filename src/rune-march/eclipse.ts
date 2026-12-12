import type { Adventure } from './adventure.ts';
import type { Battle } from './battle.ts';

// Blood Moon replaces the crossing. The first phase follows the player,
// the second commits to that lane. A fast escape reflects the blow.
export class Eclipse {
  active = false;
  round = -1;
  target = 0;
  aim = 0;
  locked = false;
  resolved = false;
  left = 0;
  duration = 1;
  cleared = 0;
  flare = 0;
  get prize() {
    return this.cleared === 3;
  }
  get lined() {
    return Math.abs(this.aim - this.target) <= 1.05;
  }
  get label() {
    if (this.resolved) return this.flare ? 'Chain broken' : 'Diamond lost';
    if (this.locked) return 'Dodge the meteor!';
    return this.lined ? 'Hold for lock' : 'Lure it onto gold';
  }
  step(j: Adventure, b: Battle) {
    const turn = Math.min(2, Math.floor(j.elapsed / 6.25));
    const age = j.elapsed - turn * 6.25;
    const tier = Math.floor(j.stage / 4);
    const lockAt = 3.33 - tier * 0.12 - turn * 0.22;
    const fall = 1.56 - tier * 0.055 - turn * 0.14;
    if (turn !== this.round) {
      this.round = turn;
      this.resolved = this.locked = false;
      this.flare = 0;
      const lane = (j.variant + turn * 2 + Math.floor(j.variant / 3)) % 3;
      this.target = (lane - 1) * 2.78;
      b.swarm(6 + tier, 20, b.x > 0 ? -1 : 1);
      b.cue('relic', this.target, 8);
    }
    if (this.resolved) return;
    if (!this.locked) {
      this.aim = b.x;
      this.duration = lockAt;
      this.left = lockAt - age;
      if (this.left > 0) return;
      this.locked = true;
      b.cue('warning', this.aim, 1);
    }
    this.duration = fall;
    this.left = lockAt + fall - age;
    if (this.left > 0) return;
    this.resolved = true;
    if (this.lined && Math.abs(b.x - this.aim) > 1.54) {
      this.cleared++;
      j.crossing.collected++;
      this.flare = 1;
      b.cue('burst', this.target, 6);
      b.power += 10;
      b.art.prime(b);
      for (const u of b.units.slice()) if (!u.hidden) b.hit(u, u.max, false, true);
      j.announce(b, this.prize ? 'Moon · +1 level · +3% power' : '+10% power', 1.25);
    } else {
      j.fail(b, false, 'Missed meteor');
      j.announce(b, this.lined ? 'Meteor hit · −1 ◆' : 'Chains intact · −1 ◆', 1.28);
    }
  }
}
