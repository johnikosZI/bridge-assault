// Same Playwright setup as benchmark.mjs. Measures render capacity independent of
// display refresh. A one-pixel synchronous read waits for every WebGL frame.
// Use benchmark.mjs alongside this for actual presentation cadence with audio.
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const targetFps = Number(process.env.TARGET_FPS ?? 80);
assert.ok(Number.isFinite(targetFps) && targetFps > 0);
const { webkit, chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5198, watch: null },
  plugins: [{
    name: 'throughput-test',
    enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/main.ts')) return code + '\nwindow.game = engine; window.audio = sound;';
    },
  }],
});
const browser = process.env.BROWSER === 'chrome'
  ? await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
  : await webkit.launch();
try {
  await server.listen();
  const page = await browser.newPage({
    viewport: { width: 440, height: 796 }, screen: { width: 440, height: 956 },
    isMobile: true, hasTouch: true, deviceScaleFactor: 3,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    let seed = 117;
    Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => !!window.game);
  await page.evaluate(() => {
    const g = window.game;
    window.audio.setMuted(true);
    g.save.tutorialCompleted = true;
    cancelAnimationFrame(g.rafId);
  });
  for (const stress of [false, true]) {
    const result = await page.evaluate(async ({ stress, budgetMs }) => {
      const g = window.game;
      const gl = g.glContext();
      const pixel = new Uint8Array(4);
      let uploads = 0, pixels = 0;
      const sub = gl.texSubImage2D;
      gl.texSubImage2D = function (...args) {
        const source = args.at(-1);
        if (source instanceof HTMLCanvasElement) {
          uploads++;
          pixels += source.width * source.height;
        }
        return sub.apply(this, args);
      };
      g.loadStage(stress ? 35 : 5, true);
      if (stress) {
        g.squadCount = 210;
        g.chopperTime = g.rifleTime = g.rifleMaxTime = 10;
        g.riflePickup = 'minigun';
        g.spawnKnightEntity({ z: 14, lane: 'center', hp: 1e7, isBoss: true, isMidBoss: true, scale: 1.6 }, 0);
        for (const lane of ['left', 'center', 'right']) {
          g.spawnHordeEntity({ z: 26, lane, count: 50, hpPerEnemy: 1e5 }, 0);
        }
      }
      const times = [];
      let calls = 0, triangles = 0, total = 0;
      let now = performance.now();
      const frames = (stress ? 6 : 180) * 60;
      // Steer across the course and keep the test squad alive through both boss fights.
      for (let i = 0; i < frames && g.phase === 'playing'; i++) {
        if (!stress) {
          g.targetX = g.knights.some(k => k.isBoss && !k.dead && k.z > -22) ? 0 : Math.sin(i / 81) * 2.8;
          g.squadCount = Math.max(36, g.squadCount);
          if (g.perkDraft) g.pickPerk(g.perkDraft[0].id);
        }
        if (i % 180 === 0) await new Promise(requestAnimationFrame);
        const start = performance.now();
        g.lastFrameTime = now;
        now += 1000 / 60;
        g.loop(now);
        cancelAnimationFrame(g.rafId);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const elapsed = performance.now() - start;
        if (i < 30) continue;
        total += elapsed;
        times.push(elapsed);
        const info = g.renderStats();
        calls += info.calls;
        triangles += info.triangles;
      }
      gl.texSubImage2D = sub;
      const n = times.length;
      times.sort((a, b) => a - b);
      return { scene: stress ? 'stress' : 'stage5', frames: n, distance: Math.round(g.distance), phase: g.phase,
        capacityFps: Math.round(1000 * n / total), meanMs: +(total/n).toFixed(2), p95ms: times[Math.floor(n*.95)],
        p99ms: times[Math.floor(n*.99)], overBudget: times.filter(x => x > budgetMs).length,
        calls: Math.round(calls/n), triangles: Math.round(triangles/n), uploads, pixels, error: gl.getError() };
    }, { stress, budgetMs: 1000 / targetFps });
    console.log(JSON.stringify(result));
    assert.equal(result.error, 0);
    if (process.env.TARGET_FPS) {
      assert.ok(result.p99ms <= 1000 / targetFps, `More than 1% of frames missed ${targetFps} FPS`);
    }
    assert.ok(stress ? result.frames === 330 : result.distance > 1100);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
