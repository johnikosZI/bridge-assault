import assert from 'node:assert/strict';
import test from 'node:test';

test('the defeat line names the main cause, or the final blow when losses were spread out', async (t) => {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());
  const { LossLog } = await server.ssrLoadModule('/src/game/defeatReport.ts');
  const log = new LossLog();
  assert.equal(log.report(), null);
  log.add('raiders', 18);
  log.add('slam', 1);
  assert.equal(log.report().headline, 'Raiders took 18 troops.');
  log.reset();
  for (const cause of ['raiders', 'mortar', 'boss', 'slam']) log.add(cause, 5);
  assert.equal(log.report().cause, 'slam');
  log.reset();
  log.add('mortar', 1);
  assert.equal(log.report().headline, 'Mortar shells took 1 troop.');
});

test('the suggested upgrade answers the defeat, is affordable and never runs far ahead of the others', async (t) => {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());
  const { nextUpgrade } = await server.ssrLoadModule('/src/game/defeatReport.ts');
  const at = (squad, damage, rate) => [
    { key: 'squadLevel', level: squad, cost: 300 }, { key: 'damageLevel', level: damage, cost: 350 }, { key: 'fireRateLevel', level: rate, cost: 400 },
  ];
  assert.equal(nextUpgrade('raiders', at(2, 2, 2), 1000).key, 'damageLevel');
  assert.equal(nextUpgrade('slam', at(2, 2, 2), 1000).key, 'squadLevel');
  assert.equal(nextUpgrade('slam', at(6, 2, 2), 1000).key, 'damageLevel');
  assert.equal(nextUpgrade('raiders', at(2, 2, 2), 320).key, 'squadLevel');
  assert.equal(nextUpgrade('raiders', at(2, 2, 2), 299), null);
  assert.equal(nextUpgrade(undefined, at(1, 1, 1), 1000).key, 'squadLevel');
});

test('gates stay put in the distance, clear the squad before the choice and rise without a jump', async (t) => {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());
  const { gateLift } = await server.ssrLoadModule('/src/game/gateLift.ts');
  for (const front of [-0.6, -1.6, -2.7]) for (const compact of [false, true]) {
    assert.equal(gateLift(-14, front, 0, compact), 0);
    // A squad 200 strong stands about 1.2m tall. The digits start at about a third of the card.
    assert.ok(gateLift(-1, front, 0, compact) + (compact ? 1.75 : 2.85) * 0.33 >= 1.2, `${front} ${compact}`);
    // A banner in front is about 3.4m tall from the camera's side when a full gate gets there
    if (!compact) assert.ok(gateLift(front - 0.6, front, 1, false) + 2.85 * 0.33 > 3.2);
    let last = 0;
    for (let z = -14; z <= 1.2; z += 0.17) {
      const lift = gateLift(z, front, 0, compact);
      assert.ok(lift >= last && lift - last < 0.09);
      last = lift;
    }
  }
});

test('Boot Camp fires OVERDRIVE for a recruit who never finds the button, so the last boss cannot drag on', async (t) => {
  const { createHeadlessEngine } = await import('../scripts/headlessEngine.mjs');
  const names = ['window', 'document', 'localStorage', 'location', 'matchMedia', 'screen', 'Image', 'requestAnimationFrame', 'cancelAnimationFrame',
    'addEventListener', 'removeEventListener', 'devicePixelRatio', 'HeadlessRenderer'];
  const original = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  const { engine, close } = await createHeadlessEngine(new URL('..', import.meta.url).pathname);
  t.after(async () => {
    await close();
    for (const [name, descriptor] of original) descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name];
  });
  engine.loadStage(0, true);
  let seconds = 0;
  for (; engine.phase === 'playing' && seconds < 200; seconds += 1 / 60) engine.stepFrame(1 / 60);
  assert.ok(seconds < 120, `took ${Math.round(seconds)}s`);
  assert.ok(engine.squadCount >= 5);
});
