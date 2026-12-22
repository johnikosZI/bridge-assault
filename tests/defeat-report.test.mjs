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
