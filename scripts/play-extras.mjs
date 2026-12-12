// PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/play-extras.mjs
// Drive the real input targets at 60 Hz. No combat, score, or position overrides.
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { webkit } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const seed = Number(process.env.SEED || 770);
const interval = Number(process.env.REACTION_FRAMES || 1);
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5196, watch: null },
  plugins: [
    {
      name: 'bonus-bots',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/main.ts')) return code + '\nwindow.engine = engine;';
        if (id.endsWith('/src/proto/ramp.ts'))
          return code.replace('stage.start(game);', 'window.ramp = game; window.stage = stage; stage.start(game);');
        if (id.endsWith('/src/proto/forest.ts'))
          return code.replace('stage.start(game);', 'window.forest = game; window.stage = stage; stage.start(game);');
      },
    },
  ],
});
const browser = await webkit.launch();
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const page = await browser.newPage({
    viewport: { width: 440, height: 956 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.seed = 77;
    Math.random = () => (window.seed = (Math.imul(1664525, window.seed) + 1013904223) >>> 0) / 4294967296;
    localStorage.setItem('bridge_assault_save_v1', JSON.stringify({ muted: true, shareDiagnostics: false }));
  });
  await page.goto(new URL('proto/forest.html', base).href);
  await page.waitForFunction(() => window.forest);
  const forest = await page.evaluate(
    ({ seed, interval }) => {
      const { forest: f, stage: s } = window;
      const results = [];
      for (const bot of ['idle', 'left', 'right', 'sweep', 'gates', 'dodge', 'scout']) {
        window.seed = seed;
        s.restart();
        let time = 0,
          peak = 0,
          target = 0;
        for (let i = 0; i < 7200 && !s.isEnded; i++) {
          const row = f.gateRows[f.nextGateRow];
          let x = 0;
          if (bot === 'left') x = -3;
          if (bot === 'right') x = 3;
          if (bot === 'sweep') x = Math.sin(i / 55) * 3.7;
          if (['gates', 'dodge', 'scout'].includes(bot)) {
            if (row) {
              const value = (g) => (g.op === 'mul' ? g.v * f.blue.count : f.blue.count + g.v);
              x = value(row.gates[0]) >= value(row.gates[1]) ? row.gates[0].x : row.gates[1].x;
            }
          }
          const marker = f.course.next;
          if (marker && marker.at - f.leaderD < 10) {
            if (bot === 'scout') x = marker.kind === 'crown' || f.course.charged ? marker.x : -marker.x;
            if (bot === 'dodge' && marker.kind === 'rock') x = -marker.x;
          }
          if (i % interval === 0) target = x;
          s.keyAxis = Math.abs(target - f.leaderX) < 0.1 ? 0 : Math.sign(target - f.leaderX);
          const dt = 1 / (60 * s.timeScale);
          s.time += 1 / 60;
          f.update(1 / 60);
          time += dt;
          peak = Math.max(peak, f.blue.count);
        }
        if (s.shell.dataset.state === 'won' && f.blue.z.subarray(0, f.blue.count).some((z) => z > -269)) {
          throw new Error('Forest victory before the rear rank entered the keep');
        }
        results.push({
          bot,
          state: s.shell.dataset.state,
          seconds: Math.round(time),
          peak,
          troops: f.blue.count,
          hits: f.course.hits,
          smashes: f.course.smashes,
        });
      }
      return results;
    },
    { seed, interval },
  );
  console.table(forest);
  await page.goto(new URL('proto/ramp.html', base).href);
  await page.waitForFunction(() => window.ramp);
  const ramp = await page.evaluate(
    ({ seed, interval }) => {
      const { ramp: f, stage: s } = window;
      const results = [];
      for (const bot of ['left', 'charge', 'dodge', 'flank']) {
        window.seed = seed;
        s.restart();
        // Repeat the approach slightly off-centre, without dragging against the rail.
        const lane = bot === 'flank' ? -1.8 : -2.25;
        let target = lane, ticks = 0, atBoss = 0, nearestWave2 = Infinity;
        for (; ticks < 9000 && !s.isEnded; ticks++) {
          const { boss } = f;
          if (boss.active) {
            atBoss ||= f.squad;
            if (f.gates.length || f.barrels.length || f.raiders || f.juggernauts.length)
              throw new Error('The Compactor arrived before the bridge was clear');
          }
          if (ticks % interval === 0 && bot !== 'left') {
            if (boss.active) {
              target = boss.health[0] ? -2.25 : 2.25;
              if (bot !== 'charge' && boss.target !== null && boss.windup > 1.16 && boss.windup < 2.54)
                target = boss.target === 0 ? 2.25 : -2.25;
            } else {
              const gate = f.gates[0], barrel = f.barrels[0];
              const charge = gate
                ? gate.z < -5 && (f.wave === 0 ? !f.smg : gate.value >= gate.max || (!f.rifle && gate.z < -8))
                : barrel && barrel.z < -3 && (f.raiders < 5 || f.juggernauts.length);
              target = barrel && charge ? 2.25 : lane;
            }
          }
          const dx = target - f.squadX;
          s.keyAxis = Math.abs(dx) > 0.12 ? Math.sign(dx) : 0;
          f.update(1 / 60);
          if (f.wave === 1) {
            for (let i = 0; i < f.raiders; i++) nearestWave2 = Math.min(nearestWave2, -f.rz[i]);
          }
        }
        results.push({
          bot, state: s.shell.dataset.state, seconds: Math.round(ticks / 60), nearestWave2: Math.round(nearestWave2),
          rolls: f.rollKills, atBoss, dodges: f.dodges, troops: f.squad,
        });
      }
      return results;
    },
    { seed, interval },
  );
  console.table(ramp);
  assert.equal(ramp[0].state, 'lost');
  assert.equal(ramp[2].state, 'won');
  assert.ok(ramp[2].rolls > 0 && ramp[2].dodges > 0);
  assert.ok(ramp[2].troops > ramp[1].troops);
  const flank = ramp.find((run) => run.bot === 'flank');
  assert.equal(flank.state, 'won');
  assert.ok(Number.isFinite(flank.nearestWave2) && flank.nearestWave2 > 10, JSON.stringify(flank));
  await page.goto(base);
  await page.waitForFunction(() => window.engine);
  const linked = await page.evaluate(
    ({ seed, interval }) => {
      const g = window.engine;
      cancelAnimationFrame(g.rafId);
      const results = [];
      for (const level of [1, 16, 40]) {
        Object.assign(g.save, { squadLevel: level, damageLevel: level, fireRateLevel: level });
        for (const bot of ['idle', 'middle', 'lock', 'sweep', 'fight', 'hunter', 'clear']) {
          window.seed = seed;
          g.loadStage(-1, true);
          const d = g.gateDefense,
            start = g.squadCount;
          let i = 0;
          for (; i < 7200 && g.phase === 'playing'; i++) {
            if (i % interval === 0) {
              const t = (i % 90) / 90;
              if (bot === 'middle') g.targetX = 0;
              if (bot === 'lock') g.targetX = 3.25;
              if (bot === 'fight' || bot === 'clear')
                g.targetX = t < 0.36 ? -3.2 : -1.95 + 3.9 * Math.sin((Math.PI * (t - 0.36)) / 0.64);
              if (bot === 'sweep' || bot === 'hunter')
                g.targetX = t < 0.34 ? -3.2 : t < 0.58 ? -0.75 : t < 0.71 ? 1.1 : t < 0.94 ? 3.3 : 0;
              if ((bot === 'hunter' || bot === 'clear') && d.giantHp > 0 && d.giantZ > -10.3) g.targetX = d.giantX;
            }
            g.stepFrame(1 / 60);
          }
          results.push({
            start,
            bot,
            result: d.sealed ? 'sealed' : !d.remaining ? 'cleared' : g.phase,
            seconds: Math.round(i / 60),
            troops: g.squadCount,
            kills: d.kills,
            lock: Math.floor(d.progress * 100),
            caught: d.recruits,
            giants: d.shattered,
            slams: d.slams,
          });
        }
      }
      return results;
    },
    { seed, interval },
  );
  console.table(linked);
  assert.deepEqual(errors, []);
  assert.ok(forest.every((run) => ['won', 'lost'].includes(run.state)));
  for (const run of forest) {
    if (['idle', 'left', 'right'].includes(run.bot)) assert.equal(run.state, 'lost', JSON.stringify(run));
  }
  assert.equal(forest.find((run) => run.bot === 'scout').state, 'won');
  for (const run of linked) {
    if (['idle', 'middle', 'lock'].includes(run.bot)) assert.equal(run.result, 'defeat', JSON.stringify(run));
    if (run.bot === 'hunter') assert.equal(run.result, 'sealed', JSON.stringify(run));
    if (run.bot === 'clear') assert.equal(run.result, 'cleared', JSON.stringify(run));
  }
} finally {
  await browser.close();
  await server.close();
}
