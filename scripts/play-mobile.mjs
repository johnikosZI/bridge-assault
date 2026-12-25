// PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/play-mobile.mjs
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { host: '127.0.0.1', port: 5197, watch: null, hmr: false },
  plugins: [{
    name: 'mobile-playtest', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/main.ts')) return code + '\nObject.assign(window, {engine, save, renderHome, STAGES});';
    },
  }],
});

async function menus(page) {
  const tap = selector => page.locator(selector).tap();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('#install-chip').isVisible(), false);
  await page.evaluate(() => {
    Object.assign(save, {
      unlockedStage: 49, tutorialCompleted: true, selectedCommander: 'pyromancer',
      unlockedCommanders: ['vanguard', 'pyromancer'], gold: 1234567, squadLevel: 5,
      stageStars: Object.fromEntries(STAGES.map(s => [s.id, 3])),
    });
  });
  const problems = await page.evaluate(() => {
    const issues = [];
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    for (const { id } of [...STAGES, { id: 99 }]) {
      save.selectedStage = id;
      renderHome();
      const title = rect('#sp-name');
      const arrows = rect('#stage-arrows');
      if (title.bottom > arrows.top && title.right > arrows.left) issues.push([id, 'title overlaps arrows']);
      const home = document.querySelector('#overlay-title');
      if (home.scrollWidth > home.clientWidth || home.scrollHeight > home.clientHeight) issues.push([id, 'home overflow']);
    }
    save.selectedStage = 14;
    renderHome();
    return issues;
  });
  assert.deepEqual(problems, []);
  for (const name of ['Customize squad', 'Change commander, Pyromancer', 'Endless Mode', 'Play', 'Market', 'Worlds']) {
    const button = page.getByRole('button', { name, exact: true });
    const box = await button.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44, name);
  }
  await tap('#btn-stage-open-worlds');
  const selected = page.locator('.world-stage-card.active');
  assert.equal(await selected.evaluate(el => {
    const list = el.closest('.sheet-scroll').getBoundingClientRect();
    const row = el.getBoundingClientRect();
    return row.top >= list.top && row.bottom <= list.bottom + 1;
  }), true);
  await tap('#world-completion');
  assert.ok(await page.locator('#world-rewards').evaluate(el =>
    el.offsetHeight <= el.parentElement.clientHeight), 'complete reward list fits the viewport');
  const initialGold = await page.evaluate(() => save.gold);
  for (const [shortcut, target] of [
    ['.next-reward button', '#world-crossing'],
    ['button.reward-row:has-text("Furnace Visor")', '.contract-sign'],
  ]) {
    await tap(shortcut);
    await page.waitForFunction(selector => {
      const button = document.querySelector(selector);
      const list = button.closest('.sheet-scroll').getBoundingClientRect();
      const box = (button.closest('.contract-card') ?? button).getBoundingClientRect();
      return button === document.activeElement && box.top >= list.top && box.bottom <= list.bottom + 1;
    }, target);
    assert.equal(await page.evaluate(() => save.gold), initialGold);
    assert.equal(await page.evaluate(() => engine.phase), 'title');
    await tap('#world-completion');
  }
  await page.evaluate(() => { save.gold = 100; renderHome(); });
  assert.ok(await page.locator('.contract-sign').isDisabled());
  assert.match(await page.locator('#reward-list').innerText(), /Need 650 G more to sign/);
  await page.evaluate(gold => { save.gold = gold; save.unlockedStage = 15; save.stageStars = {}; }, initialGold);
  await page.locator('.world-tab').last().tap();
  assert.equal(await page.locator('#world-rewards').isVisible(), false);
  await tap('#world-completion');
  assert.equal(await page.locator('#reward-list .next-reward').count(), 0);
  await tap('#nav-market');
  for (const tab of ['squad', 'commanders', 'weapons']) {
    await tap('#mtab-' + tab);
    assert.ok(await page.locator('#market-scroll').evaluate(el => el.scrollWidth <= el.clientWidth), tab);
    if (tab === 'squad') assert.ok(await page.locator('#btn-market-play').evaluate(el =>
      el.getBoundingClientRect().bottom <= el.closest('.sheet-scroll').getBoundingClientRect().bottom));
  }
  await tap('#nav-play');
  await tap('#home-commander');
  assert.equal(await page.locator('.cmd-name').innerText(), 'Pyromancer');
  await tap('#nav-play');
  await tap('#btn-endless-quick');
  await tap('#endless-modes .endless-close');
  await tap('#btn-appearance');
  await tap('#appearance .look-close');
}

async function pauseMenu(page) {
  const tap = selector => page.locator(selector).tap();
  const dialog = page.getByRole('dialog', { name: /Paused Dustwind Span/i });
  await page.evaluate(() => engine.startGame(2));
  await tap('#btn-pause');
  await dialog.waitFor();
  const frozen = await page.evaluate(() => engine.distance);
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
  const targets = await dialog.getByRole('button').evaluateAll(buttons =>
    buttons.map(button => button.clientWidth >= 44 && button.clientHeight >= 44));
  assert.deepEqual(targets, [true, true, true, true, true]);
  await tap('#btn-pause-mute');
  assert.equal(await page.locator('#btn-mute').getAttribute('aria-label'),
    await page.locator('#btn-pause-mute').getAttribute('aria-label'));
  await tap('#btn-pause-mute');
  await tap('#btn-pause-wiki');
  await tap('#guide-library');
  await tap('#wiki-close');
  await tap('#btn-restart-pause');
  await tap('#confirm-action [value=cancel]');
  assert.equal(await page.evaluate(() => engine.distance), frozen);
  await tap('#btn-resume');
  await page.waitForFunction(start => engine.distance > start, frozen);
  await tap('#btn-pause');
  await tap('#btn-quit-pause');
  await tap('#confirm-accept');
  await page.waitForFunction(() => engine.phase === 'title');
  assert.ok(!await dialog.isVisible());
}

async function twoThumbs(page) {
  await page.evaluate(async () => {
    await engine.startGame(2);
    engine.overdrive = 100;
    engine.emitHud();
  });
  await page.waitForSelector('#btn-ultimate.ready');
  assert.equal(await page.locator('#buff-row button').count(), 0);
  assert.equal(await page.locator('#event-banner').isVisible(), false);
  const session = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  const box = await page.locator('#btn-ultimate').boundingBox();
  const ultimate = { id: 2, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const steer = x => ({ id: 1, x, y: 550 });
  await touch('touchStart', [steer(180)]);
  await touch('touchMove', [steer(140)]);
  const before = await page.evaluate(() => engine.targetX);
  await touch('touchStart', [steer(140), ultimate]);
  await touch('touchEnd', [ultimate]);
  assert.ok(await page.evaluate(() => engine.overdrive < 100), 'second contact fired Overdrive');
  await touch('touchMove', [steer(240)]);
  assert.ok(await page.evaluate(() => engine.targetX) > before, 'steering survived second contact');
  await touch('touchEnd', []);
  assert.equal(await page.evaluate(() => engine.steeringPointer), null);
}

try {
  await server.listen();
  for (const browserType of [webkit, chromium]) {
    const browser = await browserType.launch();
    try {
      for (const [width, height] of [[320, 568], [375, 667], [390, 844], [440, 956]]) {
        const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
        page.setDefaultTimeout(10000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(server.resolvedUrls.local[0]);
        await page.waitForFunction(() => !!window.engine);
        await menus(page);
        if (browserType === chromium && width === 390) await twoThumbs(page);
        await pauseMenu(page);
        assert.deepEqual(errors, []);
        await page.close();
        console.log(browserType.name(), width, height, 'passed');
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
}
