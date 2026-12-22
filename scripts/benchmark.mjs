// Run with PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/benchmark.mjs
// Requires Chrome or CHROME=/path/to/chromium. No hooks ship in the game.
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';

// BROWSER=webkit runs the 440 × 956, 3× iPhone 16 Pro Max layout in desktop WebKit.
// UNCAPPED=1 measures Chromium throughput with vsync off. WebKit stays display-paced.
const uncapped = process.env.UNCAPPED === '1';
const useWebKit = process.env.BROWSER === 'webkit';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5197, watch: null },
  plugins: [
    {
      name: 'benchmark-game',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/proto/kit.ts')) {
          return code.replace('this.game = game;', 'this.game = game; window.bonus = this;');
        }
        if (id.endsWith('/src/main.ts')) return code + '\nwindow.game = engine; window.audio = sound;';
      },
    },
  ],
});
const browser = useWebKit ? await webkit.launch() : await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-gpu', ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])],
});
const errors = [];
try {
  await server.listen();
  for (const mobile of useWebKit ? [true] : [true, false]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 440, height: 956 } : { width: 1440, height: 960 },
      deviceScaleFactor: mobile ? 3 : 2,
      hasTouch: mobile,
      isMobile: mobile,
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForFunction(() => !!window.game);
    // Check the app shell in a fresh context, before the gameplay samples.
    await page.waitForSelector('.campaign-scene svg');
    const idleFrames = await page.evaluate(async () => {
      const renderer = window.game.renderer;
      const before = renderer.info.render.frame;
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
      return renderer.info.render.frame - before;
    });
    assert.equal(idleFrames, 0, 'The menu should not render the hidden bridge');
    for (const tab of ['market', 'worlds', 'play']) {
      await page.click('#nav-' + tab);
      await page.waitForSelector('#tab-' + tab + ':visible');
      assert.ok(await page.evaluate(() => {
        const shell = document.querySelector('#overlay-title');
        return shell.scrollWidth <= shell.clientWidth && shell.scrollHeight <= shell.clientHeight;
      }), 'Menu overflow on ' + tab);
    }
    assert.equal(await page.locator('#world-tabs [role=tab]').count(), 5);
    assert.equal(await page.locator('#armory-grid .upgrade-card').count(), 3);
    await page.waitForFunction(() => window.audio.ctx?.state === 'running' &&
      window.audio.buffers.has('minigun') && window.audio.buffers.has('rotor'));
    const gpu = await page.evaluate(() => {
      const gl = window.game.glContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(mobile ? 'Touch profile' : 'Desktop profile', gpu);
    for (const stage of [0, -1, 1, 3, 4, 7, 8, 15, 22, 29, 'fork', 'retreat', 'stress']) {
      const sample = await page.evaluate(async (stage) => {
        const g = window.game;
        g.save.tutorialCompleted = true;
        g.save.keeps = { 3: { survivors: 55, crowns: 3 }, 34: { survivors: 55, crowns: 3 } };
        const crossing = stage === 'fork' || stage === 'retreat';
        if (crossing) g.save.stageStars[7] = 3;
        g.loadStage(crossing ? 201 : stage === 'stress' ? 35 : stage, true);
        if (crossing) {
          // Seek to the fork or the turn without queuing a minute of sound at once.
          const stop = stage === 'fork' ? 171 : 345;
          window.audio.setMuted(true);
          for (let i = 0; i < 5000 && g.distance < stop; i++) {
            g.squadCount = 207;
            g.stepFrame(1 / 60);
          }
          if (g.distance < stop) throw new Error('Missed crossing sample');
          g.targetX = 3.8;
          window.audio.setMuted(false);
        }
        let boss;
        if (stage === 'stress') {
          // Fill the visible squad, then place a durable mid-boss and three
          // additional packs in the active scene alongside campaign enemies.
          g.squadCount = 210;
          g.chopperTime = g.rifleTime = g.rifleMaxTime = 18;
          g.riflePickup = 'minigun';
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
        if (boss && !(window.audio.loops.rotor.source && window.audio.loops.minigun.source && window.audio.musicGain)) {
          throw new Error('Missing stress-test audio');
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
    // The opt-in counter uses measured frame intervals, independent of diagnostics.
    const readings = await page.evaluate(() => {
      const g = window.game;
      const toggle = document.getElementById('settings-fps');
      const label = document.querySelector('.fps-label');
      const read = () => {
        for (let i = 0; i < 90; i++) g.updateResolutionGovernor(1 / 60);
        return label.hidden ? null : label.textContent;
      };
      g.loadStage(4, true);
      const initial = read();
      toggle.click();
      const enabled = read();
      g.setPaused(true);
      const paused = read();
      g.setPaused(false);
      toggle.click();
      return [initial, enabled, paused, read()];
    });
    assert.deepEqual(readings, [null, '60.0 FPS', null, null]);
    // Exercise the largest normal stack at phone widths, including the optional counter.
    await page.evaluate(() => {
      const g = window.game;
      const shell = document.getElementById('game-shell');
      const row = document.getElementById('buff-row');
      const fps = document.querySelector('.fps-label');
      g.loadStage(4, true);
      g.save.showFps = true;
      for (let i = 0; i < 90; i++) g.updateResolutionGovernor(1 / 60);
      g.activePerks = ['cryo', 'cryo', 'aegis'];
      g.aegisCharges = 1;
      g.domeTime = 3;
      g.chopperTime = 10;
      g.fireRateBonus = 2.35;
      g.damageBonus = 1.75;
      g.emitHud();
      const buttons = [...row.children];
      if (buttons.length !== 6) throw new Error('Missing upgrade');
      for (const width of [320, 375, 390, 440]) {
        shell.style.width = width + 'px';
        const boxes = buttons.map(b => b.getBoundingClientRect());
        if (boxes.some((r, i) => r.y !== boxes[0].y || r.width < 44 || r.height < 44 ||
            r.right > shell.getBoundingClientRect().right || (i && r.left < boxes[i - 1].right))) {
          throw new Error('Stacked upgrades misaligned at ' + width);
        }
        const counter = fps.getBoundingClientRect();
        if (width >= 375 && (counter.left < boxes.at(-1).right || counter.top >= boxes[0].bottom)) {
          throw new Error('Counter displaced by upgrades at ' + width);
        }
      }
      shell.style.removeProperty('width');
      g.save.showFps = false;
      g.chopperTime = 9;
      g.emitHud();
      if (buttons[4] !== row.children[4] || buttons[4].textContent !== '9s') throw new Error('Timer rebuilt the row');
      buttons[5].click();
      if (g.phase !== 'paused' || !document.querySelector('#guide-effect-aegis[aria-pressed=true]')) {
        throw new Error('Dome icon opened the wrong guide entry');
      }
      document.getElementById('wiki-close').click();
      g.setPaused(false);
    });
    // Exercise the full boss-kill transition, including a Titan effect expiring during the finisher.
    await page.evaluate(() => {
      const g = window.game;
      for (const count of [1, 55, 210]) {
        g.loadStage(4, true);
        if (g.winningSquad || g.playerRoot.position.z || !g.squadCounter.sprite.visible) {
          throw new Error('Victory state leaked into the next run');
        }
        if (g.veterans !== 3) throw new Error('Missing veteran guard');
        if (count === 55) {
          for (const gate of g.crownGates) {
            if (!g.gates.some(k => k.crowned && k.rowZ === gate.z)) g.spawnGateRows([gate], gate.z - 10);
            const target = g.gates.find(k => k.crowned && k.rowZ === gate.z);
            g.triggerGate(target);
            g.triggerGate(target);
          }
          if (g.crowns !== 3) throw new Error('Crown counted incorrectly');
        } else if (g.crowns) throw new Error('Crown count leaked between runs');
        g.squadCount = count;
        if (count === 210) {
          g.titanTime = 0.2;
          g.titanBlend = 1;
        }
        g.updatePlayerSquadVisuals(0);
        const bodies = g.soldierBodies;
        const visible = bodies.count;
        const size = g.titanBlend;
        g.spawnKnightEntity({ z: 12, lane: 'center', hp: 1e6, isBoss: true, scale: 1.6 }, 0);
        const boss = g.knights.at(-1);
        g.damageKnight(boss, 1e9, boss.x, boss.z, 'explosive');
        let marched = false;
        for (let i = 0; i < 360; i++) {
          g.stepFrame(1 / 60);
          if (g.soldierBodies !== bodies || bodies.count !== visible || g.squadCount !== count ||
              g.titanBlend !== size || g.playerRoot.scale.x !== 1) throw new Error('Winning formation changed');
          if (g.triumph) {
            marched = true;
            if (g.playerRoot.position.z + g.squadRearZ > g.finishLineGroup.position.z &&
                !g.squadCounter.sprite.visible) throw new Error('Survivor count disappeared early');
          } else if (marched) break;
        }
        if (!marched || g.triumph || g.playerRoot.position.z + g.squadRearZ >= g.finishLineGroup.position.z) {
          throw new Error('Last rank did not clear the doorway');
        }
      }
      const keep = g.save.keeps[4];
      if (keep.survivors !== 210 || keep.crowns !== 3) throw new Error('Keep records lost on replay');
    });
    if (mobile) {
      const idle = await page.evaluate(async () => {
        const g = window.game;
        g.loadStage(4, true);
        g.setPaused(true);
        await new Promise(requestAnimationFrame);
        const before = g.renderer.info.render.frame;
        for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
        const skipped = g.renderer.info.render.frame === before;
        g.setPaused(false);
        await new Promise(requestAnimationFrame);
        return skipped && g.renderer.info.render.frame > before;
      });
      assert.ok(idle, 'Paused scene should rest and resume');
      const ratios = await page.evaluate(() => {
        const g = window.game;
        g.loadStage(4, true);
        g.resolution.step = g.resolution.steps.indexOf(1);
        g.renderer.setPixelRatio(1);
        g.resolution.reset();
        return [48, 48, 60, 48, 48, 48].map((fps) => {
          for (let i = 0; i < 45; i++) g.updateResolutionGovernor(1 / fps);
          return g.renderer.getPixelRatio();
        });
      });
      assert.deepEqual(ratios, [1, 1, 1, 1, 1, 0.88]);
      await page.evaluate(() => document.getElementById('settings-fps').click());
      for (const name of ['forest', 'ramp']) {
        await page.goto(new URL('proto/' + name + '.html', server.resolvedUrls.local[0]).href);
        await page.waitForSelector('[data-state="brief"]');
        const idleFrames = () => page.evaluate(async () => {
          const frame = () => new Promise(requestAnimationFrame);
          await frame();
          const info = window.bonus.renderer.info.render;
          const before = info.frame;
          for (let i = 0; i < 6; i++) await frame();
          return info.frame - before;
        });
        assert.equal(await idleFrames(), 0, name + ' should rest during its briefing');
        await page.tap('.pk-end .btn-primary');
        await page.waitForSelector('.fps-label:visible');
        const sample = await page.evaluate(async (stage) => {
          const frame = () => new Promise(requestAnimationFrame);
          const start = await frame();
          const times = [];
          let last = start;
          for (let i = 0; i < 300; i++) {
            const now = await frame();
            times.push(now - last);
            last = now;
          }
          times.sort((a, b) => a - b);
          return { stage, fps: +(300000 / (last - start)).toFixed(2), p95ms: times[284], over20ms: times.filter(t => t > 20).length };
        }, name);
        console.log(JSON.stringify(sample));
        await page.tap('[aria-label="Pause"]');
        assert.equal(await idleFrames(), 0, name + ' should rest on pause');
        await page.tap('.pk-end .btn-primary');
        await page.waitForSelector('[data-state="playing"] .fps-label:visible');
      }
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
