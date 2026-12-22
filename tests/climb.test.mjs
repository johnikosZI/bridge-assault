import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { ClimbRun, CAP, FORK_FROM, FORK_TO, LOCKS, RUNES, T, TRACK, zoneCovers } =
  await server.ssrLoadModule('/src/proto/climbRun.ts');

const DT = 1 / 60;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where a player who can see the screen would steer. `skill` is the share of threats they notice. */
function decide(run, notices, bold) {
  const swat = run.swats.find(s => s.active && !s.landed);
  if (swat && notices('swat' + run.time.toFixed(0).slice(0, -1) + swat.zone + Math.round(run.time - swat.t))) {
    if (swat.zone === 'centre') return run.x < 0 ? -TRACK : TRACK;
    return swat.zone === 'left' ? 3.4 : -3.4;
  }
  if (run.shakeT >= 0 && notices('shake' + run.chain.h)) return run.chain.x;
  const rock = run.rocks.find(r => r.active && r.h > run.h - run.ry);
  if (rock && notices('rock' + rock.x + Math.round(run.time - rock.t))) {
    if (run.route && run.h < FORK_TO) return run.route * (Math.abs(rock.x) > 3 ? 2 : 4.6);
    return rock.x === 0 ? TRACK : -Math.sign(rock.x) * 2.6;
  }
  if (run.phase === 'crown') return LOCKS[run.lock];
  const near = h => h > run.h - 3 && h < run.h + 14;
  const plates = run.plates.filter(p => p.h - p.length / 2 < run.h + run.ry + 8 && p.h + p.length / 2 > run.h - run.ry && notices('plate' + p.h));
  const clear = x => plates.every(p => Math.abs(x - p.x) > p.w / 2 + run.rx * 0.8);
  if (run.h > FORK_FROM - 18 && run.h < FORK_FROM) return (bold ? run.bold : -run.bold) * 3;
  const goals = [...run.runes.filter(r => !r.broken && near(r.h)), ...run.ledges.filter(l => !l.taken && l.h > run.h && near(l.h))]
    .filter(g => !run.route || run.h >= FORK_TO || Math.sign(g.x) === run.route)
    .sort((a, b) => a.h - b.h);
  const goal = goals.find(g => clear(g.x));
  if (goal) return goal.x;
  if (clear(run.x)) return run.x;
  for (const x of [0, 2, -2, 3, -3, 4.6, -4.6]) if (clear(x) && (!run.route || run.h >= FORK_TO || Math.sign(x) === run.route)) return x;
  return run.x;
}

function play(seed, { react = 0.3, skill = 1, bold = true, pilot } = {}) {
  const random = seeded(seed);
  const run = new ClimbRun(() => {}, random);
  const seen = new Map();
  const mind = seeded(seed + 999);
  const notices = key => {
    if (!seen.has(key)) seen.set(key, mind() < skill);
    return seen.get(key);
  };
  const plan = [];
  const wait = Math.round(react * 60);
  for (let i = 0; i < 60 * 240 && (run.phase === 'climb' || run.phase === 'crown'); i++) {
    plan.push(pilot ? pilot(run, i) : decide(run, notices, bold));
    const target = plan[Math.max(0, i - wait)];
    const most = T.keySpeed * DT;
    run.step(DT, Math.max(-most, Math.min(most, target - run.x)));
    assert.ok(run.count >= 0 && run.count <= CAP && Math.abs(run.x) <= TRACK);
  }
  return run;
}

const batch = (n, options) => Array.from({ length: n }, (_, i) => play(i * 31 + 7, options));
const wins = runs => runs.filter(r => r.phase === 'won').length / runs.length;
export const describe = runs => ({
  wins: wins(runs),
  seconds: Math.round(runs.reduce((s, r) => s + r.time, 0) / runs.length),
  troops: Math.round(runs.reduce((s, r) => s + r.count, 0) / runs.length),
  peak: Math.round(runs.reduce((s, r) => s + r.peak, 0) / runs.length),
  height: Math.round(runs.reduce((s, r) => s + r.h, 0) / runs.length),
  runes: +(runs.reduce((s, r) => s + r.runesBroken, 0) / runs.length).toFixed(1),
});

if (process.env.CLIMB_TABLE) {
  console.table({
    expert: describe(batch(60, { react: 0.25 })),
    'expert, quiet route': describe(batch(60, { react: 0.25, bold: false })),
    decent: describe(batch(60, { react: 0.4, skill: 0.85 })),
    beginner: describe(batch(60, { react: 0.55, skill: 0.62 })),
    careless: describe(batch(60, { react: 0.6, skill: 0.25 })),
    idle: describe(batch(60, { pilot: () => 0 })),
    'left edge': describe(batch(60, { pilot: () => -4.6 })),
    sweeping: describe(batch(60, { pilot: (_, i) => Math.sin(i / 55) * 4 })),
  });
}

test('an attentive climber always reaches and topples the crown', () => {
  const runs = batch(40, { react: 0.3 });
  assert.equal(wins(runs), 1);
  for (const run of runs) assert.ok(run.time > 90 && run.time < 150, `took ${run.time.toFixed(0)} s`);
});

test('a decent climber usually wins and a careless one loses', () => {
  assert.ok(wins(batch(60, { react: 0.4, skill: 0.85 })) > 0.7);
  const beginner = wins(batch(60, { react: 0.55, skill: 0.62 }));
  assert.ok(beginner > 0.2 && beginner < 0.75, `beginner won ${beginner}`);
  assert.ok(wins(batch(60, { react: 0.6, skill: 0.25 })) < 0.08);
});

test('holding still, hugging an edge and sweeping blindly all lose', () => {
  for (const pilot of [() => 0, () => -4.6, () => 4.6, (_, i) => Math.sin(i / 55) * 4]) assert.equal(wins(batch(20, { pilot })), 0);
});

test('both routes up the back can be won, and the bold one pays better', () => {
  const bold = describe(batch(40, { react: 0.3, bold: true }));
  const quiet = describe(batch(40, { react: 0.3, bold: false }));
  assert.equal(quiet.wins, 1);
  assert.ok(bold.peak > quiet.peak && bold.runes > quiet.runes);
});

test('every threat gives at least 1.2 s of warning and leaves room from either rail', () => {
  const heard = new Map();
  let run;
  const listen = (event, x) => {
    if (event.endsWith('Warn')) heard.set(event + (event === 'swatWarn' || event === 'shakeWarn' ? '' : x), run.time);
    const pair = { slam: 'swatWarn', shake: 'shakeWarn', rockFall: 'rockWarn' + x, plateOpen: 'plateWarn' + x }[event];
    if (pair) assert.ok(run.time - heard.get(pair) >= 1.2, `${event} after ${run.time - heard.get(pair)} s`);
  };
  for (let seed = 1; seed < 20; seed++) {
    run = new ClimbRun(listen, seeded(seed));
    while (run.phase === 'climb' || run.phase === 'crown') {
      // Immortal, so the whole course is heard
      run.safe.fill(9);
      if (run.count < 20) run.join(20);
      run.step(DT, 0);
      if (run.time > 200) break;
    }
  }
  // The widest squad fits beside every hand, and can cross to the clear side in time
  for (const [zone, x] of [['left', 3.4], ['right', -3.4], ['centre', TRACK], ['centre', -TRACK]]) {
    assert.ok(!zoneCovers(zone, x - 2.5 * Math.sign(x)), zone);
  }
  assert.ok((TRACK + 3.4) / T.keySpeed < 1.2);
});

test('runs are repeatable, reset cleanly and stop for good once decided', () => {
  const a = play(5), b = play(5);
  assert.deepEqual([a.phase, a.time, a.count, a.runesBroken], [b.phase, b.time, b.count, b.runesBroken]);
  const before = a.time;
  a.step(DT, 1);
  assert.equal(a.time, before);
  a.reset(seeded(5));
  assert.equal(a.phase, 'climb');
  assert.equal(a.count, T.startTroops);
  assert.ok(a.runes.length === RUNES && a.runes.every(r => !r.broken) && a.plates.every(p => !p.open));
});
