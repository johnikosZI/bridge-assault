import type { Battle } from './battle.ts';
import { guardianTurn } from './encounters.ts';
import { relicPath } from './reversal.ts';

// The guardian's first volley takes physical form. The same moving relic
// returns in the breakout and finale. No star, cooldown or gear is required.
export const furies = [
  ['Briar wall', 'Duck inside the thorns, then break for a rail.'],
  ['Whiteout', 'Leave the avalanche, then switch rails.'],
  ['Fire jaws', 'Cross the two flame jets and finish in the middle.'],
  ['Thorn bloom', 'Lead the spores away from the middle.'],
  ['Clock sweep', 'Keep crossing behind the swinging hand.'],
  ['Undertow', 'Switch between the two outer gaps.'],
  ['Meteor shower', 'Escape the crater and return inside the next impact.'],
  ['Second sun', 'Bait the beam, cross over it, then come back to the middle.'],
] as const;

export class Fury {
  readonly duration = 3.85;
  readonly window = 1.05;
  left = 0;
  x = 0;
  returnTime = 0;
  outcome?: 'broken' | 'clipped' | 'released';
  escort = false;
  get active() {
    return !!(this.left || this.returnTime);
  }
  get gold() {
    return !!this.left && this.left <= this.window;
  }
  aimed(b: Battle) {
    return !!this.left && Math.abs(b.x - this.x) < 1.36;
  }
  begin(b: Battle) {
    if (this.outcome || this.active || b.stage < 2) return false;
    if (b.journey?.special && b.journey.breakout.cleared) {
      this.escort = true;
      this.outcome = 'broken';
      this.returnTime = 1.68;
      b.cue('swarm', b.x, 1);
      return true;
    }
    this.left = this.duration;
    this.x = relicPath(b.realm, 0);
    b.cue('warning', this.x, 7);
    return true;
  }
  get cancelled() {
    return this.outcome === 'broken';
  }
  fire(b: Battle) {
    if (b.status !== 'playing' || !this.aimed(b)) return false;
    b.art.spark({ x: this.x, d: 7 }, 0xffdc68, { x: b.x, d: 0 });
    if (this.gold) {
      this.outcome = 'broken';
      this.returnTime = 0.58;
      b.cue('burst', this.x, 7);
    } else this.release(b, true);
    this.left = 0;
    return true;
  }
  private release(b: Battle, early: boolean) {
    this.outcome = early ? 'clipped' : 'released';
    // Reuse the kingdom's attack grammar. An early shot destroys the
    // opening beat, including both halves of a pincer.
    const turn = guardianTurn(b.realm, b.realm === 3 || b.realm === 7 ? 1 : 0, 0.32, b.x);
    const delay = early ? (turn.hits.find((s) => !!s.delay)?.delay ?? 0) : 0;
    for (const hit of turn.hits) {
      if ((hit.delay ?? 0) < delay) continue;
      b.mark(hit.x, hit.width, hit.life, hit.type, (hit.delay ?? 0) - delay);
      b.strikes.at(-1)!.fury = true;
    }
    if (!early) b.swarm(5, 18, b.x > 0 ? -1 : 1);
    b.journey!.announce(b, early ? 'First wave broken' : 'Dodge · ' + furies[b.realm][0], 1.4);
  }
  step(b: Battle, dt: number) {
    if (this.returnTime) {
      this.returnTime = Math.max(0, this.returnTime - dt);
      if (!this.returnTime) {
        const j = b.journey!,
          boss = b.boss!;
        b.cue('smash', boss.x, boss.d);
        b.hit(boss, boss.max * 0.18);
        j.announce(
          b,
          this.escort
            ? (j.route === 'village' ? 'Knights' : 'Vault spirits') + ' · Opening strike'
            : '★ ' + furies[b.realm][0] + ' shattered',
          1.55,
        );
        j.mend(b, true);
      }
      return;
    }
    this.left = Math.max(0, this.left - dt);
    // Settle in one lane for a full reaction window.
    this.x = relicPath(b.realm, Math.min(this.duration - this.window - 0.35, this.duration - this.left));
    if (!this.left) this.release(b, false);
  }
}
