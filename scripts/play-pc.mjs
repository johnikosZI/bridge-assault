// Plays the game with a mouse and keyboard in a full computer window.
// PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/play-pc.mjs
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5198, watch: null, hmr: false },
  plugins: [{
    name: 'pc-playtest', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/main.ts')) return code + '\nObject.assign(window, {engine, save, renderHome});';
    },
  }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });

async function play([width, height]) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:5198/');
  await page.waitForFunction(() => window.engine);
  await page.evaluate(() => { Object.assign(save, { unlockedStage: 49, tutorialCompleted: true, selectedStage: 2, gold: 9999 }); renderHome(); });
  const size = `${width}x${height}`;
  const phase = () => page.evaluate(() => engine.phase);
  const shell = await page.locator('#game-shell').boundingBox();
  if (width >= 900) assert.deepEqual([shell.width, shell.height], [width, height], size + ' fills the window');

  // Every screen fits sideways, and Enter plays whatever tab was clicked before
  for (const tab of ['market', 'worlds', 'play']) {
    await page.click('#nav-' + tab);
    assert.ok(await page.locator('#overlay-title').evaluate(el => el.scrollWidth <= el.clientWidth), `${size} ${tab} overflows`);
  }
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => engine.phase === 'playing');
  await page.evaluate(() => engine.endIntro());

  // The squad stops under the cursor on two- and three-lane bridges
  for (const stage of [2, 30]) {
    await page.evaluate(id => { engine.startGame(id); engine.endIntro(); }, stage);
    for (const offset of [-.12, .12]) {
      const x = shell.width / 2 + offset * shell.height;
      await page.mouse.move(shell.x + x, height * .6);
      await page.waitForTimeout(900);
      const squad = await page.evaluate(() => engine.projectToScreen(engine.playerX, 0, 0).sx);
      assert.ok(Math.abs(squad - x) < 25, `${size} stage ${stage}: cursor ${x}, squad ${squad}`);
    }
  }
  await page.keyboard.down('a');
  await page.waitForTimeout(600);
  await page.keyboard.up('a');
  assert.ok(await page.evaluate(() => engine.targetX) < 0, 'A steers left');
  await page.evaluate(() => { engine.overdrive = 100; });
  await page.mouse.click(shell.x + shell.width / 2, height * .6);
  assert.ok(await page.evaluate(() => engine.overdrive) < 50, 'a click fires Overdrive');
  for (const key of ['Escape', 'p']) {
    await page.keyboard.press(key);
    assert.equal(await phase(), 'paused', key);
    await page.keyboard.press(key);
    await page.waitForFunction(() => engine.phase === 'playing');
  }
  assert.deepEqual(errors, []);
  console.log(size, 'ok');
}

try {
  await Promise.all([[1920, 1080], [1280, 600], [2560, 1080], [800, 900]].map(play));
} finally {
  await browser.close();
  await server.close();
}
