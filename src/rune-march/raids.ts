import type { Battle, Unit } from './battle.ts';
import { hostile } from './combat.ts';

export type Raider = 'redcap' | 'skimmer' | 'ironback';
export const isRaider = (kind: string): kind is Raider =>
  kind === 'redcap' || kind === 'skimmer' || kind === 'ironback';

// The individual lanes are landing points. A wedge fans out from the centre,
// ranks reward piercing, and a diagonal can be swept from one rail to the other.
const formations = [
  [0, -1.5, 1.5, -3, 3, 0, -1.5, 1.5],
  [2.3, -1.8, 2.3, -1.8, 0, 2.3, -1.8, 0],
  [3, 1.5, 0, -1.5, -3, 1.5, 0, -1.5],
  [-2.8, 0, 2.8, -1.4, 1.4, -2.8, 0, 2.8],
];
export const leapTime = 0.52;

export function advanceRaider(u: Unit, motion: number) {
  if (u.kind === 'skimmer') {
    // Swoop across the formation, then commit to the final lane.
    u.x = u.origin * Math.cos(Math.min(1, u.age / 1.8) * Math.PI);
  } else if (u.kind === 'ironback' && u.d < 9) {
    // The rush uses the same personal clock as Frost and the Ranger's trap.
    u.d -= motion * 3.8;
  }
  if (u.kind === 'redcap' && u.flank) {
    const t = Math.min(1, u.age / leapTime);
    u.x = u.origin + (u.flank * 4.1 - u.origin) * (1 - t) ** 2;
  }
}

// Supplement the authored encounters. Strong builds get another rush after a
// short breath. A party already facing a horde never gets buried in spawns.
export class Raids {
  private last = -Infinity;
  private wave = 0;
  private clear = 0;
  step(b: Battle, dt: number) {
    const j = b.journey;
    if (
      !j ||
      j.prompt ||
      (j.pirates.active && j.pirates.settling) ||
      j.company.fighting ||
      j.previewing ||
      b.boss ||
      j.ambushed ||
      (j.sky.egg && j.stage >= 6 && j.stage % 4 === 2 && b.rows.some((row) => row.d > 7)) ||
      j.segment === 'boss' ||
      j.segment === 'spider' ||
      j.segment === 'rift' ||
      b.time < 0.3
    )
      return;
    const road = j.segment === 'road';
    const remaining = road ? (b.length - b.travel) / b.speed : j.duration - j.elapsed;
    if (remaining < 1.25 || b.units.length >= 9) return;
    // The gap and the wave behind it are one encounter. Let players collect
    // the final coins, pass the wall, then sweep the waiting pack.
    if (road && b.walls.some((w) => w.d < b.speed * 3.15)) return;
    let hostiles = 0;
    for (const u of b.units) {
      if (road && u.kind === 'bat') return;
      if (hostile(u)) hostiles++;
    }
    this.clear = hostiles ? 0 : this.clear + dt;
    const chase = j.segment === 'chase' || j.segment === 'gauntlet';
    const hold = j.segment === 'ambush' || j.segment === 'siege';
    const pincer = j.gates.picks.mages >= 2 && b.party >= 8;
    const interval = pincer ? 1.6 : chase ? 1.8 : hold ? 1.98 : 2.25;
    const age = b.time - this.last;
    if (hostiles >= 4 || (age < interval && (this.clear < 0.26 || age < (pincer ? 0.77 : 1.16)))) return;
    if (road && b.time < 4 && this.wave && hostiles) return;
    // Don't crowd a party that's trying to recover. They still get the next
    // wave once the last foe is down, and all scripted attacks remain.
    const depleted = b.party < 10 && !b.guard;
    if (depleted && hostiles) return;

    const opening = this.wave === 0;
    // Teach the first approach consistently, even when replaying on an old save.
    const turn = this.wave++ + (road && !j.stage ? j.realm * 3 : j.variant);
    const pattern = opening ? 0 : turn % formations.length;
    const side = Math.floor(turn / 2) % 2 ? 1 : -1;
    // The local population has its own movement model. Give it enough
    // space in the ordinary waves to change a player's steering plan.
    const home =
      (road && b.stage > 0 && turn % 3 === 1 && !b.walls.length && !j.sky.flying && !j.sky.egg && !j.liveFork) ||
      j.breakout.active;
    if (!opening && home && !depleted) {
      const pack = { remaining: 4, raid: true };
      for (let i = 0; i < 4; i++) {
        const x = [
          i % 2 ? 2.7 : -2.7,
          (i - 1.5) * 0.91,
          i % 2 ? 0 : -side * 2.6,
          (i - 1.5) * 1.6,
          (i % 2 ? 1 : -1) * 2.61,
          (i - 1.5) * 1.48,
          [3, -3, 0, 2.4][i],
          i % 2 ? 3.33 : -3.33,
        ][b.realm];
        const u = b.spawn('native', x, 18 + (b.realm === 5 ? i * 0.25 : i * 1.08));
        u.speed = 2.83;
        u.pack = pack;
        u.hp = u.max *= 0.68;
      }
      this.last = b.time;
      this.clear = 0;
      return;
    }
    const gap = b.walls[0]?.x;
    const row = b.rows[0];
    const leap = !opening && (turn % 3 !== 0 || !!row);
    const rush = !opening && !depleted && turn % 5 === 3;
    const lanes = formations[pattern];
    const size = Math.min(9 - hostiles, rush ? 8 : opening ? 5 : 4);
    // Each space has a distinct population and geometry. Keep the opener's
    // readable wedges, but change both the mix and attack direction inside.
    if (!road && !gap && !depleted && (j.room || turn % 3 === 0)) {
      const count = Math.min(size, j.room ? 4 : 6);
      const pack = { remaining: count, raid: true };
      for (let i = 0; i < count; i++) {
        const lane = lanes[i] * side;
        const d = (hold && !j.room ? 14 : 18) + i * 1.6;
        const foe =
          j.room === 'village'
            ? i % 2
              ? 'bat'
              : 'imp'
            : j.room === 'vault'
              ? i === 0
                ? 'brute'
                : i === 1
                  ? 'skimmer'
                  : 'bat'
              : i % 3 === 0
                ? 'native'
                : 'imp';
        const u = b.spawn(foe, lane, d);
        u.pack = pack;
        u.speed = hold ? 4.85 : 2.6;
        if (foe === 'bat' && turn % 2 && i === 0) {
          u.role = 'assassin';
          u.speed = hold ? 3.14 : 0.85;
        }
      }
      this.last = b.time;
      this.clear = 0;
      return;
    }
    const wave = turn % 6;
    const mix = !opening && !gap && (!road || b.time > 6);
    // Armoured leaders sprint straight down a lane. Leave the other lanes
    // to their lighter escorts, particularly at a double gate.
    const heavy = mix && !row && wave % 3 === 2;
    const pack = { remaining: size };
    const depth = opening ? 13 : hold ? 15 : row && row.d > 20 ? row.d - 5 : chase ? 22 : 18;
    for (let i = 0; i < size; i++) {
      // Keep the coin trail clear even for a player who commits to the gap early.
      const lane = gap ? -Math.sign(gap) * [0, 1.5, 3][i % 3] : lanes[i] * side;
      const offset = gap || pattern === 3 ? Math.floor(i / 3) * 2.6 : i * (pattern === 2 ? 1.32 : 1);
      let kind: Raider = 'redcap';
      if (mix && (wave === 1 || (wave === 4 && i % 2))) kind = 'skimmer';
      if (heavy && i % 4 === 0) kind = 'ironback';
      const u = b.spawn(kind, lane, depth + offset);
      u.speed = hold ? 5.35 : opening ? 1.4 : 2.6 + (i % 2) * 0.55;
      if (kind === 'ironback') u.speed *= 0.65;
      u.pack = pack;
      if (leap && kind === 'redcap') {
        u.flank = Math.sign(lane) || side;
        advanceRaider(u, 0);
      }
    }
    if (rush) b.cue('swarm', 0, depth);
    else if (heavy) b.cue('march', 0, depth);
    else if (mix && wave === 1) b.cue('flap', 0, depth);
    this.last = b.time;
    this.clear = 0;
  }
}
