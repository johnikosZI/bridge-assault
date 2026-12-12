import type { Hero } from './heroes.ts';

// One stride is two footfalls. The planted part covers exactly the distance
// the paving travels beneath a boot, including during slow motion.
export const stride = 3.12;
export const stature = 1.36;
const contact = 0.26;
const reach = (contact * stride) / (2 * stature);
const cycle = Math.PI * 2;
const swingTime = { mage: 0.32, paladin: 0.43, ranger: 0.225 };

export class Motion {
  phase = 0;
  run = 0;
  strafe = 0;
  blockedAt = -Infinity;
  injuredAt = -Infinity;

  // A quick catch, then a longer recovery. Sample on the battle clock so
  // pausing or dropping a render frame cannot repeat the impact.
  reaction(now: number, type: 'block' | 'injury') {
    const elapsed = now - (type === 'block' ? this.blockedAt : this.injuredAt);
    if (elapsed < 0 || elapsed >= 0.34) return 0;
    return elapsed < 0.05 ? elapsed / 0.05 : ((0.34 - elapsed) / 0.29) ** 2;
  }

  private lastStep = -Infinity;
  private released = -Infinity;
  private raised = -Infinity;

  advance(dt: number, forward: number, sideways: number, now: number) {
    if (!dt) return false;
    // A short side step gets a low, quick crossing stride. Teleports don't
    // send the animation through several cycles in a single frame.
    const lateral = Math.min(Math.abs(sideways), dt * 5);
    const travel = Math.hypot(forward, lateral * 0.72);
    const mix = 1 - Math.exp(-dt * 18);
    this.run += (Math.min(1, travel / (dt * 3)) - this.run) * mix;
    this.strafe += (Math.sign(sideways) * (lateral / (dt * 5)) - this.strafe) * mix;
    const next = this.phase + travel / stride;
    const landed = Math.floor(next * 2) > Math.floor(this.phase * 2);
    this.phase = next % 1;
    if (!landed || now - this.lastStep < 0.18) return false;
    this.lastStep = now;
    return true;
  }

  strike(hero: Hero, now: number) {
    // At high haste a single gesture can release several shots. Let it
    // follow through instead of resetting the arm on every projectile.
    if (now - this.released >= swingTime[hero] * 0.8) {
      if (now - this.released > 0.48) this.raised = now;
      this.released = now;
    }
  }

  aiming(now: number) {
    const elapsed = now - this.released;
    return Math.max(0, Math.min(1, (now - this.raised) / 0.055, (0.48 - elapsed) / 0.18));
  }

  attack(hero: Hero, now: number) {
    const elapsed = (now - this.released) / swingTime[hero];
    if (elapsed >= 1) return 0;
    const t = elapsed < 0.23 ? elapsed / 0.23 : (1 - elapsed) / 0.77;
    return t * t * (3 - 2 * t);
  }

  get pump() {
    return this.run * Math.cos((this.phase + 0.09) * cycle);
  }

  get height() {
    const flight = 0.5 - 0.5 * Math.cos((this.phase - contact / 2) * 2 * cycle);
    return 0.276 + this.run * (0.018 + 0.081 * flight);
  }
}

// Angles of the thigh, knee and boot in a two-link chain. The ankle tracks a
// straight line in stance, then the heel lifts and the knee leads the return.
export function legPose(motion: Motion, side: number, mounted: boolean) {
  if (mounted) return { thigh: 1.17, knee: -1.44, boot: 0.24, spread: 0.62 * side };
  const { run, strafe } = motion;
  const phase = (motion.phase + (side < 0 ? 0.5 : 0)) % 1;
  const u = Math.max(0, (phase - contact) / (1 - contact));
  const arc = Math.sin(Math.PI * u);
  const path = u
    ? reach * Math.cos(Math.PI * u) + 0.108 * Math.sin(cycle * u)
    : reach * ((2 * phase) / contact - 1);
  const lift = arc * (0.12 + 0.15 * arc + 0.09 * Math.cos(Math.PI * u));
  const z = (1 - run) * side * 0.093 + run * path * (1 - 0.58 * Math.abs(strafe));
  const down = motion.height + 0.36 - 0.105 - run * lift;
  const angle = Math.atan2(-z, down);
  const bend = Math.acos(Math.min(0.992, Math.hypot(z, down) / 0.68));
  return {
    thigh: angle + bend,
    knee: -2 * bend,
    boot: bend - angle - run * lift * 2.25,
    spread: side * 0.086 - path * strafe * 0.66,
  };
}
