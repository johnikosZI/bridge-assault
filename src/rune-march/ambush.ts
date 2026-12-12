import type { Battle, Unit } from './battle.ts';
import type { Adventure } from './adventure.ts';

// A projection blocks the bridge, then carries the outcome to the real duel.
// It never yields a kill, XP or loot. The chapter timer waits for its retreat.
export class Ambush {
  actor?: Unit;
  outcome?: 'repelled' | 'escaped';
  left = 0;
  private round = 0;
  private away = 0;
  private shield = false;
  private failed = false;
  charged = false;

  get casting() {
    return !!this.actor && !this.shield && !this.outcome;
  }
  get atGate() {
    return !!this.actor;
  }

  private challenge(j: Adventure, b: Battle) {
    this.shield = !!(this.round === Number(j.finale));
    const u = this.actor!;
    if (this.shield) {
      u.x = 0;
      u.d = 17;
      if (j.finale) {
        // Rehearse the last phase once before facing the real guardian.

        u.x = j.variant % 2 ? -2.24 : 2.24;
        u.d = 13;
        if (j.special) j.signature.start(b);
        else j.reversal.start(b);
      } else j.rite.start(j, b);
    } else {
      u.d = 11;
      u.x = (j.variant % 2 ? -1 : 1) * 2.34;
      b.art.cool[0] = 0;
      u.channel = this.left = j.castWindow + 0.6;
      b.cue('warning', u.x, u.d);
    }
  }
  step(j: Adventure, b: Battle, dt: number) {
    if (!this.actor) {
      if (
        this.outcome ||
        b.time < (j.finale ? 11 : j.stage >= 5 ? 1.1 : 14) ||
        b.strikes.length ||
        b.walls.length ||
        b.rows.some((r) => r.d < 9)
      )
        return;
      this.actor = b.spawn(b.chapter.form, 0, 17);
      this.actor.veil = 1;
      this.actor.speed = 0;
      b.cue('boss', 0, 17);
      this.challenge(j, b);
      return;
    }
    const u = this.actor;
    if (this.outcome) {
      this.away += dt;
      u.d += 16 * dt;
      if (this.away > 0.7) {
        u.hp = 0;
        this.actor = undefined;
      }
      return;
    }
    if (this.shield && j.finale) {
      const move = j.special ? j.signature : j.reversal;
      move.step(j, b, dt);
      if (move.active) return;
      if (!(j.special ? j.signature.perfect : j.reversal.returned)) this.failed = true;
      this.charged = !this.failed && move.perfect;
      move.perfect = false;
    } else if (this.shield) {
      const result = j.rite.update(j, b, dt);
      if (result === 'waiting') return;
      if (result === 'failed') this.failed = true;
    } else {
      if (u.channel) {
        this.left = Math.max(0, this.left - dt);
        u.channel = this.left;
        if (this.left) return;
        this.failed = true;
      }
      this.left = 0;
    }
    if (++this.round === 1) {
      this.challenge(j, b);
      return;
    }
    if (this.failed) {
      this.outcome = 'escaped';
      j.fail(b, false, 'Guardian escaped');
      j.announce(b, 'Ambush · −1 diamond');
    } else {
      this.outcome = 'repelled';
      b.cue('chime', u.x, u.d, '+1 Finesse');
      j.announce(
        b,
        this.charged
          ? j.special
            ? '★ Echo saved · Full star'
            : '★ Repelled · Full star'
          : 'Repelled · Counter saved',
      );
    }
  }
}
