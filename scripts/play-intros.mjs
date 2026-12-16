// PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/play-intros.mjs
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { webkit } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5198, watch: null, hmr: false },
  plugins: [{
    name: 'intro-playtest', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/main.ts')) return code + '\nObject.assign(window, {engine, save, sound});';
    },
  }],
});
const browser = await webkit.launch();
try {
  await server.listen();
  const page = await browser.newPage({
    viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => !!window.engine);
  await page.locator('#nav-worlds').tap();
  const snapshot = () => page.evaluate(() => JSON.stringify(save));
  const before = await snapshot();
  const skip = page.locator('#intro-skip');
  const names = ['Vanguard', 'Pyromancer', 'Paladin', 'Blight', 'Chrono'];
  for (const [i, name] of names.entries()) {
    await page.locator('.world-tab').nth(i).tap();
    await page.locator('#world-film').tap();
    await skip.waitFor({ state: 'visible' });
    assert.equal(await page.locator('#intro-quote small').textContent(), name);
    if (i === 0) await page.keyboard.press('Escape');
    else if (i < names.length - 1) await skip.tap();
    await skip.waitFor({ state: 'hidden' });
    assert.equal(await snapshot(), before);
    assert.equal(await page.evaluate(() => sound.getMusicMode()), 'off');
    assert.equal(await page.locator('#world-film').isVisible(), true);
  }

  // A disposable save at each world boundary. Time in the film must never spend gameplay time.
  const start = stage => page.evaluate(async id => {
    save.unlockedStage = id;
    save.stageStars = {};
    save.turboMode = true;
    await engine.startGame(id);
  }, stage);
  const restored = () => page.evaluate(() => engine.env.root.parent === engine.scene
    && engine.squadCounter.sprite.visible && sound.getMusicMode() === 'march');
  await start(1);
  await page.waitForFunction(() => engine.intro?.time > .3);
  assert.equal(await page.evaluate(() => engine.distance), 0);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => engine.distance > 0);
  assert.ok(await restored());
  await start(1);
  assert.ok(!await skip.isVisible());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(8);
  assert.ok(!await skip.isVisible());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await start(15);
  await page.waitForFunction(() => engine.intro?.time > 7);
  assert.equal(await page.evaluate(() => engine.distance), 0);
  await page.waitForFunction(() => !engine.intro && engine.distance > 0);
  assert.ok(await restored());
  assert.deepEqual(errors, []);
  console.log('Passed all five replays, save isolation, skip, retry, reduced motion and the campaign handoff.');
} finally {
  await browser.close();
  await server.close();
}
