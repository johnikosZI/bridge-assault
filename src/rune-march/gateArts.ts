import type { Battle, Unit } from './battle.ts';
import type { Skill } from './campaign.ts';
import { alive } from './combat.ts';

const names = { mages: 'Pincer', power: 'Siege', haste: 'Rush' };
const moves = { mages: 'Aim on two rails', power: 'First skill cracks seals', haste: 'Cross rails to speed up' };

// Count only gates actually crossed. Rescues, permanent upgrades and
// Skywing's doubled yield do not advance a second specialization.
export class GateArts {
  readonly picks = { mages: 0, power: 0, haste: 0 };
  private rail = 0;
  private next = 0;
  rush = 0;
  progress(kind: Skill) {
    const count = this.picks[kind];
    return names[kind] + (count >= 2 ? ' ✓' : ' ' + count + '/2');
  }
  take(b: Battle, kind: Skill) {
    if (++this.picks[kind] === 2) b.journey!.announce(b, names[kind] + ' · ' + moves[kind], 2.4);
  }
  get siege() {
    return this.picks.power >= 2;
  }
  split(b: Battle) {
    return this.picks.mages >= 2 && b.party >= 8 && Math.abs(b.x) > 1.15;
  }
  step(b: Battle, dt: number) {
    if (this.picks.haste < 2) return;
    this.rush = Math.max(0, this.rush - dt);
    const side = Math.sign(b.x);
    if (Math.abs(b.x) >= 2.38 && this.rail !== side) {
      if (this.rail && b.time >= this.next) {
        this.rush = 1.7;
        this.next = b.time + 4;
        b.ward = Math.max(b.ward, 0.65);
        b.cue('shield', b.x, 1, 'Rush');
      }
      this.rail = side;
    }
    if (this.rush) {
      b.art.recover(dt * 1.5);
    }
  }
  // An exposed boss rewards offensive use of Q. Firing at a ward instead
  // saves the next interrupt, but costs this opportunity for extra damage.
  smash(b: Battle, foe: Unit) {
    if (!this.siege) return;
    if (foe.role === 'anchor' && !foe.veil) {
      for (const other of b.units.slice())
        if (other.role === 'anchor' && !other.veil && alive(other)) {
          b.art.spark(other, 0xffad46, foe);
          b.hit(other, other.max * 6);
        }
      b.art.cool[0] = 0;
      b.cue('smash', foe.x, foe.d, 'Shatter');
    } else if (foe.boss && !b.journey?.sealed && !b.journey?.ambushed) {
      b.hit(foe, foe.max * 0.13);
      b.art.spark(foe, 0xffc549, { x: b.x, d: 0 });
      b.cue('smash', foe.x, foe.d, 'Siege');
    }
  }
}
