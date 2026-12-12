import type { Strike, Unit } from './battle.ts';
import { clamp } from './campaign.ts';

// Measured in personal movement time, so a Frost hit also slows the wind-up,
// leap, lane change and pursuit rather than only changing forward speed.
export function advanceNative(u: Unit, realm: number, motion: number, captain: number) {
  const t = u.age;
  const lane = u.origin;
  const phase = t * 3 + u.id;
  let pace = 1;
  switch (realm) {
    case 0:
      u.x = lane + Math.asin(Math.sin(phase)) * 0.68;
      break;
    case 1:
      u.x = lane * 0.8 + Math.sin(t * 2.3 + lane * 0.54) * 1.16;
      break;
    case 2:
      pace = 0.18 + 2.05 * Math.abs(Math.cos(t * 4.4 + u.id)) ** 4;
      break;
    case 3:
      u.x = lane + Math.sin(phase * 0.68) * (u.small ? 0.74 : 0.23);
      pace = u.small ? 1.45 : 0.83;
      break;
    case 4:
      pace = t % 1.4 < 0.82 ? 0.08 : 2.7;
      break;
    case 5:
      u.x = lane * 0.76 + Math.sin(t * 1.8) * 1.45;
      break;
    case 6:
      u.x = lane * clamp(u.d / 24, 0.15, 1) + Math.sin(phase) * 0.87;
      pace = 1.3;
      break;
    case 7:
      if (u.d < 17) u.x += clamp(captain - u.x, -motion * 1.78, motion * 1.78);
      break;
  }
  u.x = clamp(u.x, -3.65, 3.65);
  u.d -= u.speed * pace * motion;
}

export function guardianX(realm: number, t: number) {
  switch (realm) {
    case 0:
      return 1.92 * Math.sin(t * 0.52);
    case 1:
      return 2.6 * Math.tanh(2.35 * Math.sin(t * 0.89));
    case 2:
      return 2.22 * Math.sin(t * 0.85);
    case 3:
      return 1.68 * Math.sin(t * 0.56);
    case 4:
      return 2.67 * Math.tanh(4 * Math.sin(t * 0.82));
    case 5:
      return 2.42 * Math.cos(t * 0.66);
    case 6:
      return 2.8 * Math.sin(t * 0.88);
    default:
      return 2.6 * Math.sin(t * 0.75) * Math.cos(t * 0.32);
  }
}

export type Pattern = {
  hits: Pick<Strike, 'x' | 'width' | 'life' | 'delay' | 'type'>[];
  ward: boolean;
  swarm: number;
  duration: number;
};

// A beat can contain simultaneous marks. Consecutive beats don't start
// counting down until the previous one lands, even during the final phase.
export function guardianTurn(realm: number, turn: number, fraction: number, player: number): Pattern {
  const plan: Pattern = { hits: [], ward: false, swarm: 0, duration: 0 };
  const phase = fraction < 0.45;
  const side = player < 0 ? -1 : 1;
  const tick = phase ? 1.14 : 1.43;
  function beat(time: number, xs: number[], width: number, type: Strike['type'] = 'realm') {
    for (const x of xs) plan.hits.push({ x, width, life: time, delay: plan.duration, type });
    plan.duration += time;
  }
  const aimed = () => beat(tick, [player], 1.58);
  const pinch = () => beat(tick, [-2.85, 2.85], 1.76);
  const half = (direction: number, type: Strike['type'] = 'realm') => beat(tick, [direction * 2.1], 2.14, type);
  switch (realm) {
    case 0: // A thicket grows in from the rails. Destroy the seed pod between cycles.
      if (turn % 3 === 0) {
        pinch();
        beat(1.48, [0], 1.32);
      } else if (turn % 3 === 1) {
        plan.ward = true;
        plan.swarm = phase ? 6 : 3;
      } else aimed();
      break;
    case 1: // The mammoth stamps down a wide path, then the avalanche sweeps back.
      if (turn % 2 === 0) {
        beat(tick + 0.16, [clamp(player, -2, 2)], 2.15);
        half(-side);
      } else {
        plan.swarm = phase ? 8 : 5;
        aimed();
      }
      break;
    case 2: // Left, right, jaws.
      if (turn % 2 === 0) {
        half(side, 'fire');
        half(-side, 'fire');
        beat(tick, [-2.9, 2.9], 1.78, 'fire');
      } else {
        aimed();
        plan.swarm = phase ? 5 : 2;
      }
      break;
    case 3: // Cut the bud before she can feed on it.
      if (turn % 3 === 0) {
        plan.ward = true;
        plan.swarm = 3;
      } else if (turn % 3 === 1) {
        aimed();
        pinch();
      } else {
        plan.swarm = phase ? 7 : 4;
        beat(tick, [0], 1.46);
      }
      break;
    case 4: // A pendulum sweeps back to where it started.
      if (turn % 2 === 0) {
        half(side);
        half(-side);
        half(side);
      } else {
        plan.ward = true;
        plan.swarm = phase ? 7 : 4;
      }
      break;
    case 5: // One tentacle leaves an outer gap. The next one steals that gap.
      if (turn % 2 === 0) {
        beat(tick, [0, side * 2.8], 1.43);
        beat(tick, [0, -side * 2.8], 1.43);
      } else {
        plan.ward = true;
        plan.swarm = phase ? 9 : 5;
      }
      break;
    case 6: // Meteors repeat the shape of the first crater on both flanks.
      if (turn % 2 === 0) {
        aimed();
        pinch();
        beat(tick, [0], 1.64);
      } else {
        plan.swarm = phase ? 10 : 6;
        half(side);
      }
      break;
    case 7: // The eye opens, calls echoes, then closes on the remaining lane.
      if (turn % 3 === 0) {
        plan.ward = true;
        plan.swarm = fraction < 0.33 ? 12 : 6;
        // The closing beam forces a choice between the ward and the flock.
        aimed();
        if (phase) pinch();
      } else if (turn % 3 === 1) {
        aimed();
        half(-side);
        if (fraction < 0.67) pinch();
      } else {
        beat(tick, [0], 1.47);
        pinch();
        if (phase) beat(tick, [0], 1.48);
      }
      break;
  }
  plan.duration = Math.max(plan.duration, plan.ward ? 3.4 : 0) + (phase ? 0.57 : 0.84);
  return plan;
}
