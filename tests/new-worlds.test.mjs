import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());

const store = new Map();
globalThis.localStorage = {
  getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key),
};
const { STAGES, WORLDS, BASE_CAMPAIGN, CAMPAIGN_STAGE_COUNT, BOSS_ARENA_CLEARANCE, getEndlessBiome } = await server.ssrLoadModule('/src/game/levels.ts');
const { CROSSINGS, beyondCrossing } = await server.ssrLoadModule('/src/game/crossings.ts');
const { CONTRACTS, MASTERIES } = await server.ssrLoadModule('/src/game/mastery.ts');
const { commanderAtStage } = await server.ssrLoadModule('/src/game/progression.ts');
const { veteranUnlocked } = await server.ssrLoadModule('/src/game/endless.ts');
const { loadSave } = await server.ssrLoadModule('/src/game/storage.ts');

test('every world has seven stages, a commander, an ammo crossing and a contract', () => {
  assert.equal(STAGES.length, CAMPAIGN_STAGE_COUNT);
  assert.deepEqual(STAGES.map(s => s.id), STAGES.map((_, i) => i + 1));
  for (const world of WORLDS) {
    assert.equal(world.stageIds.length, 7);
    const finale = world.id * 7;
    assert.ok(commanderAtStage(finale), world.name);
    assert.ok(MASTERIES.some(m => m.world === world.id), world.name);
    assert.ok(CROSSINGS.some(c => c.worldId === world.id && c.biome === world.biome), world.name);
    assert.ok(CONTRACTS.some(c => c.stage === finale), world.name);
  }
  assert.deepEqual(CROSSINGS.map(beyondCrossing), [8, 15, 22, 29, 36, 43, 99]);
  assert.equal(new Set([...STAGES, ...CROSSINGS, ...CONTRACTS].map(s => s.id)).size, STAGES.length + CROSSINGS.length + CONTRACTS.length);
});

test('late worlds keep climbing without outrunning the player', () => {
  for (let i = BASE_CAMPAIGN; i < STAGES.length; i++) {
    const stage = STAGES[i];
    const boss = stage.knights.find(k => k.isBoss && !k.isMidBoss);
    const earlier = STAGES[i - 7].knights.find(k => k.isBoss && !k.isMidBoss);
    assert.ok(boss.hp > earlier.hp, stage.name);
    assert.ok(stage.scrollSpeed <= 12.4, stage.name + ' ' + stage.scrollSpeed);
    assert.ok(boss.slamPercent <= 0.32, stage.name);
    for (const kind of ['gates', 'hordes', 'barrels', 'hazards', 'obstacles', 'kegs', 'turrets']) {
      for (const item of stage[kind]) assert.ok(item.z < boss.z - BOSS_ARENA_CLEARANCE, stage.name + ' ' + kind);
    }
  }
});

test('Endless keeps its five worlds, and veteran runs still open at the original finale', () => {
  assert.deepEqual([...new Set(Array.from({ length: 60 }, (_, i) => getEndlessBiome(i + 1)))], ['canyon', 'magma', 'frost', 'toxic', 'crimson']);
  assert.ok(veteranUnlocked({ stageStars: { 35: 1 } }));
});

test('a finished campaign opens World 6 on the next launch and keeps everything it had', () => {
  const old = { gold: 1234, unlockedStage: 35, selectedStage: 99, stageStars: { 35: 2 }, squadLevel: 18, trophies: ['crown'], masteryWins: ['piercing'] };
  store.set('bridge_assault_save_v1', JSON.stringify(old));
  const save = loadSave();
  assert.equal(save.unlockedStage, 36);
  for (const key of ['gold', 'selectedStage', 'squadLevel', 'trophies', 'masteryWins', 'stageStars']) assert.deepEqual(save[key], old[key], key);
  store.set('bridge_assault_save_v1', JSON.stringify({ ...old, unlockedStage: 35, stageStars: { 34: 3 } }));
  assert.equal(loadSave().unlockedStage, 35);
});
