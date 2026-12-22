import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { STAGES, BASE_CAMPAIGN } = await server.ssrLoadModule('/src/game/levels.ts');
const { CONTRACTS } = await server.ssrLoadModule('/src/game/mastery.ts');
const { checkBreaks } = await server.ssrLoadModule('/src/game/breakRules.ts');
const late = STAGES.slice(BASE_CAMPAIGN);
const bossesOf = stage => stage.knights.filter(k => k.isBoss).map(k => k.z);

test('the first 35 stages have none of the new set pieces', () => {
  for (const stage of STAGES.slice(0, BASE_CAMPAIGN)) {
    assert.ok(!stage.turncoats && !stage.colossus && !stage.breaks && !stage.gates.some(g => g.greed || g.cashOut), `stage ${stage.id}`);
  }
});

test('each new world keeps to its own idea, and both offer bargains with a way out', () => {
  for (const stage of late) {
    assert.equal(!!stage.turncoats, stage.biome === 'hollow', `stage ${stage.id}`);
    assert.equal(!!stage.colossus, stage.biome === 'titan', `stage ${stage.id}`);
    const greed = stage.gates.filter(g => g.greed), out = stage.gates.filter(g => g.cashOut);
    assert.equal(greed.length, stage.id === 36 ? 1 : 2);
    assert.equal(out.length, 1);
    assert.ok(greed.every(g => g.z < out[0].z));
    // Both gates and the way out belong to the same boss
    const bosses = bossesOf(stage);
    assert.ok(bosses.every(z => z < greed[0].z || z > out[0].z), `stage ${stage.id}`);
  }
});

test('a bargain never stands on anything else', () => {
  for (const stage of late) for (const gate of stage.gates.filter(g => g.greed || g.cashOut)) {
    const at = `stage ${stage.id}, gate at ${gate.z}`;
    for (const other of stage.gates) if (other !== gate) assert.ok(Math.abs(other.z - gate.z) >= 5, `${at}: gate at ${other.z}`);
    for (const list of ['barrels', 'kegs', 'obstacles']) for (const o of stage[list]) {
      assert.ok(Math.abs(o.z - gate.z) >= (o.lane === gate.lane ? 8 : 4), `${at}: ${list} at ${o.z}`);
    }
    for (const a of stage.colossus?.attacks ?? []) assert.ok(Math.abs(a.z - gate.z) >= 12, `${at}: the giant strikes at ${a.z}`);
  }
});

test('the giant is met in person on Stage 49 and in its contract', () => {
  const finale = STAGES[48].knights.find(k => k.isBoss && !k.isMidBoss);
  assert.equal(finale.bossTitle, STAGES[48].colossus.title);
  assert.ok(CONTRACTS.some(c => c.stage === 49));
  for (const stage of STAGES.slice(42, 48)) assert.ok(!stage.knights.some(k => k.bossTitle === stage.colossus.title));
});

test('every break is safe to play, and leaves the giant and the bargains alone', () => {
  for (const stage of late) {
    assert.equal(!!stage.breaks, stage.id >= 39, `stage ${stage.id}`);
    assert.deepEqual(checkBreaks(stage), [], `stage ${stage.id}`);
    for (const b of stage.breaks ?? []) for (const g of stage.gates) {
      if (g.greed || g.cashOut) assert.ok(g.z < b.z - 12 || g.z > b.z + b.length + 12, `stage ${stage.id}: ${b.kind} at ${b.z} and the bargain at ${g.z}`);
    }
  }
});
