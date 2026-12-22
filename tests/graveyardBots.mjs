/** Bots for Graveyard Shift. They only steer, exactly as a thumb does. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);

/** Where each bot wants to stand right now. `r` holds the bot's own memory. */
function choose(bot, g, { LAMPS, CANDLES, BELL }, r) {
  if (bot === 'idle') return { x: 0, z: 0.6 };
  if (bot === 'careless') {
    // Chases whatever is closest, never looks at the oil or the candles
    let best = null, near = 7;
    for (let i = 0; i < g.shades; i++) {
      if (!g.mode[i]) continue;
      const d = dist(g, g.hx[i], g.hz[i]);
      if (d < near) { near = d; best = { x: g.hx[i], z: g.hz[i] }; }
    }
    return best || { x: 3 * Math.sin(g.time / 2), z: -3 + 3 * Math.cos(g.time / 3) };
  }
  const novice = bot === 'novice';
  const king = g.king.mode === 'walk';
  let lamp = null, reach = Infinity;
  g.lamps.forEach((l, i) => {
    const d = dist(g, LAMPS[i].x, LAMPS[i].z);
    if (l.lit && d < reach) { reach = d; lamp = LAMPS[i]; }
  });
  const refill = king ? (novice ? 0.42 : 0.55) : novice ? 0.16 : 0.34;
  if (r.fetching && g.oil > 0.9) r.fetching = false;
  if (lamp && (g.oil < refill || r.fetching)) { r.fetching = true; return lamp; }
  let crowd = 0, best = null, top = -Infinity;
  for (let i = 0; i < g.shades; i++) {
    if (!g.mode[i]) continue;
    crowd++;
    const x = g.hx[i], z = g.hz[i];
    const late = (z - g.z > 0 ? 1 : 0) + Math.max(0, z + 1) * (novice ? 0.35 : 0.8);
    let company = 0;
    for (let j = 0; j < g.shades; j++) if (g.mode[j] && Math.hypot(g.hx[j] - x, g.hz[j] - z) < 2.2) company++;
    const score = late + company * 0.5 - dist(g, x, z) * (novice ? 0.55 : 0.4) + (g.heavy[i] ? -0.6 : 0);
    if (score > top) { top = score; best = { x, z: z + 0.35 }; }
  }
  if (!novice && !g.bell.used && crowd >= 9 && g.oil > 0.3) return { x: BELL.x - 0.6, z: BELL.z + 0.5 };
  if (king && (!best || top < (novice ? 3.5 : 2.2))) return { x: g.king.x, z: g.king.z + 2.1 };
  return best || { x: 0, z: -1.5 };
}

const HANDS = {
  decent: { think: 0.3, wobble: 0.35, speed: 7 },
  novice: { think: 0.6, wobble: 1, speed: 5.2 },
  careless: { think: 0.6, wobble: 0.8, speed: 6 },
  idle: { think: 1, wobble: 0, speed: 0 },
};

export function play(run, bot, seed, limit = 260) {
  const random = seeded(seed), hands = seeded(seed + 9);
  const events = {};
  const g = new run.GraveyardRun((event, x, z, n) => { events[event] = (events[event] ?? 0) + 1; }, random);
  const { think, wobble, speed } = HANDS[bot];
  const memory = {};
  let target = { x: 0, z: 0.6 }, wait = 0;
  const dt = 1 / 60;
  while (g.state === 'night' && g.time < limit) {
    wait -= dt;
    if (wait <= 0) {
      wait = think * (0.7 + 0.6 * hands());
      const want = choose(bot, g, run, memory);
      target = { x: want.x + (hands() - 0.5) * wobble, z: want.z + (hands() - 0.5) * wobble };
    }
    const dx = target.x - g.goalX, dz = target.z - g.goalZ, d = Math.hypot(dx, dz);
    const step = Math.min(1, speed * dt / (d || 1));
    if (speed) g.steer(dx * step, dz * step);
    g.update(dt);
  }
  return {
    state: g.state, seconds: Math.round(g.time), troops: g.troops, best: g.best, candles: g.candlesLit,
    rescued: g.rescued, stolen: g.stolen, cause: g.state === 'lost' ? g.cause : '', kingAt: g.king.mode === 'away' ? 0 : 1, events,
  };
}
