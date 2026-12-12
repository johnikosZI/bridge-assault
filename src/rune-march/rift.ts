import type { Battle } from './battle.ts';
import type { Adventure } from './adventure.ts';

// Only an aimed first technique can expose a mirror. Regular attacks, summons
// and star powers remain useful against the pursuers around them.
export class Rift {
  score = 0;
  brilliant = 0;
  get prize() {
    return this.score === 3 && this.brilliant > 0;
  }
  get zone() {
    return this.window ? 0.65 / this.window : 0;
  }
  shining(j: Adventure) {
    return this.gold && this.start + this.cueAt + this.window - j.elapsed <= 0.65;
  }
  round = -1;
  private target = 0;
  private lit = false;
  private spent = false;
  private start = 0;
  private cueAt = 0;
  private window = 0;
  private trueLane = 0;
  outcome?: 'opened' | 'closed';
  get origin() {
    return this.trueLane;
  }
  get lane() {
    return this.target;
  }
  get gold() {
    return this.lit && !this.spent;
  }
  get ready() {
    return this.round >= 0 && !this.spent;
  }
  aim(b: Battle) {
    return Math.abs(b.x - this.target) < 1.08;
  }
  fraction(j: Adventure) {
    return Math.min(1, Math.max(0, (this.start + this.cueAt + this.window - j.elapsed) / this.window));
  }
  step(j: Adventure, b: Battle) {
    const turn = Math.min(2, Math.floor(j.elapsed / 5.2));
    const side = (j.variant + turn) % 2 ? 1 : -1;
    const x = [-2.78, 0, 2.78][(j.variant + turn * 2 + Math.floor(j.variant / 3)) % 3];
    if (turn !== this.round) {
      this.round = turn;
      this.start = turn * 5.2;
      // Each kingdom has a different cadence. Vary the rest before the
      // reveal so a memorised button sequence cannot solve the next visit.
      const cadence = [1.62, 2.24, 1.45, 2.62, 1.35, 2.41, 1.94, 2.02][j.realm];
      this.cueAt = cadence + ((turn * 7 + j.variant) % 5) * 0.17;
      this.window = Math.min(
        4.86 - this.cueAt,
        j.stage < 4 ? 1.91 : j.stage < 12 ? 1.51 : j.stage < 20 ? 1.32 : 1.12,
      );
      this.trueLane = x;
      this.lit = false;
      this.spent = false;
      b.art.cool[0] = 0;
      this.target = x === 0 ? side * 2.78 : -x;
      b.mark(this.target, 1.44, Math.max(1.2, this.cueAt - 0.15), 'hex');
      b.swarm(5, 16, side);
    }
    const phase = j.elapsed - this.start;
    if (!this.lit && phase >= this.cueAt) {
      this.lit = true;
      this.target = x;
      if (!this.spent) b.cue('warning', x, 10);
    }
    if (this.lit && !this.spent && j.stage >= 4) {
      const u = (phase - this.cueAt) / this.window;
      const delta = this.trueLane === 0 ? side * 2.78 : -this.trueLane;
      const curve = [0, 0.65, 0.25, 0.82, 0.47, 0.94, 0.62, 1][j.realm];
      this.target = this.trueLane + delta * curve * Math.sin(Math.PI * u);
    }
    if (!this.spent && phase >= this.cueAt + this.window) {
      this.spent = true;
      j.announce(b, 'Mirror faded', 0.5);
    }
  }
  challenge(j: Adventure, b: Battle) {
    if (!this.ready || !this.aim(b)) return false;
    const precise = this.shining(j);
    if (precise) {
      this.brilliant++;
      j.precision++;
    }
    this.spent = true;
    b.art.cool[0] = Math.max(0, this.start + 5.2 - j.elapsed);
    if (this.lit) {
      this.score++;
      j.interrupts++;
      b.art.prime(b);
      b.cue('chime', this.target, 10);
      j.announce(b, precise ? '★ Mirror · +1 Finesse' : 'Mirror broken · ' + this.score + '/3', 0.98);
    } else {
      b.cue('hex', this.target, 10);
      j.announce(b, 'Decoy · Wait for gold');
      b.mark(b.x, 1.4, 1.68, 'hex');
    }
    return true;
  }
}
