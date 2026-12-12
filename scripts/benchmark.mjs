// Run with PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/benchmark.mjs
// Requires Chrome or CHROME=/path/to/chromium. No hooks ship in the game.
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5197, watch: null },
  plugins: [
    {
      name: 'benchmark-game',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/main.ts')) return code + '\nwindow.game = engine;';
      },
    },
  ],
});
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-gpu'],
});
const errors = [];
try {
  await server.listen();
  for (const mobile of [true, false]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 440, height: 796 } : { width: 1440, height: 960 },
      deviceScaleFactor: mobile ? 3 : 2,
      hasTouch: mobile,
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => !!window.game);
    const gpu = await page.evaluate(() => {
      const gl = window.game.glContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(mobile ? 'Touch profile' : 'Desktop profile', gpu);
    for (const stage of [1, 3, 8, 15, 22, 29, 'stress']) {
      const sample = await page.evaluate(async (stage) => {
        const g = window.game;
        g.save.tutorialCompleted = true;
        g.loadStage(stage === 'stress' ? 35 : stage, true);
        let boss;
        if (stage === 'stress') {
          // Fill the visible squad, then place a durable mid-boss and three
          // additional packs in the active scene alongside campaign enemies.
          g.squadCount = 210;
          g.spawnKnightEntity({ z: 14, lane: 'center', hp: 1e7, isBoss: true, isMidBoss: true, scale: 1.6 }, 0);
          boss = g.knights.at(-1);
          for (const lane of ['left', 'center', 'right']) {
            g.spawnHordeEntity({ z: 26, lane, count: 50, hpPerEnemy: 1e5 }, 0);
          }
        }
        const frame = () => new Promise(requestAnimationFrame);
        for (let i = 0; i < 45; i++) await frame();
        const times = [];
        let last = await frame();
        const start = last;
        let calls = 0,
          triangles = 0;
        for (let i = 0; i < 300; i++) {
          if (boss && i === 10) {
            g.addCombo(70);
            g.gateShards.open(g.playerX, 4, true);
          }
          if (boss && (i === 40 || i === 145)) {
            boss.hp = boss.maxHp * (i === 40 ? 0.6 : 0.25);
            g.damageDeck(0, i === 40 ? -10 : -5, true);
          }
          const now = await frame();
          times.push(now - last);
          last = now;
          const stats = g.renderStats();
          calls = Math.max(calls, stats.calls);
          triangles = Math.max(triangles, stats.triangles);
          if (g.phase !== 'playing' || g.perkDraft) throw new Error('Sample left gameplay');
        }
        times.sort((a, b) => a - b);
        return {
          stage,
          fps: +((times.length * 1000) / (last - start)).toFixed(2),
          p95ms: +times[Math.ceil(times.length * 0.95) - 1].toFixed(1),
          over20ms: times.filter((t) => t > 20).length,
          calls,
          triangles,
          pixelRatio: g.renderStats().pixelRatio,
        };
      }, stage);
      console.log(JSON.stringify(sample));
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
