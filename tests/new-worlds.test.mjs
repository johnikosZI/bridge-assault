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
const { STAGES, WORLDS, BASE_CAMPAIGN, CAMPAIGN_STAGE_COUNT, BOSS_ARENA_CLEARANCE, ENDLESS_BIOMES, createEndlessChunk, getEndlessBiome } = await server.ssrLoadModule('/src/game/levels.ts');
const { CROSSINGS, beyondCrossing } = await server.ssrLoadModule('/src/game/crossings.ts');
const { CONTRACTS, MASTERIES } = await server.ssrLoadModule('/src/game/mastery.ts');
const { commanderAtStage, PERK_CATALOG, PERK_EFFECTS, perkCardText, perkMaxed, rollPerkChoices } = await server.ssrLoadModule('/src/game/progression.ts');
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

test('Endless visits every campaign world in order, each with its own final boss', () => {
  assert.deepEqual(ENDLESS_BIOMES, WORLDS.map(w => w.biome));
  for (const [i, world] of WORLDS.entries()) {
    const bossWave = 3 * (i + 1);
    for (const wave of [bossWave - 2, bossWave - 1, bossWave]) assert.equal(getEndlessBiome(wave), world.biome, 'wave ' + wave);
    const boss = createEndlessChunk(bossWave, 0, 17).knights.find(k => k.isBoss);
    const finale = STAGES[world.stageIds.at(-1) - 1].knights.find(k => k.isBoss && !k.isMidBoss);
    assert.equal(boss.bossStage, world.stageIds.at(-1), world.name);
    assert.equal(boss.bossTitle, finale.bossTitle, world.name);
  }
  assert.equal(getEndlessBiome(3 * WORLDS.length + 1), WORLDS[0].biome);
});

test('a repeat perk card says what the next pick changes', () => {
  const card = (id, stacks) => perkCardText({ ...PERK_CATALOG.find(p => p.id === id), stacks });
  assert.equal(card('ricochet', 0), PERK_CATALOG.find(p => p.id === 'ricochet').desc);
  assert.equal(card('ricochet', 1), 'Bounce chance 55% → 80%');
  assert.equal(card('ricochet', 2), 'Bounce chance 80% → 100%');
  assert.equal(card('ricochet', 3), 'Bounce chance 100% (max)');
  assert.equal(card('cryo', 1), 'Slow 35% → 45% · Chill 3s → 3.5s');
  assert.equal(card('cryo', 3), 'Slow 55% (max) · Chill 4s → 4.5s');
  assert.equal(card('reinforce', 1), 'Kills per troop 12 → 9');
  for (const perk of PERK_CATALOG) {
    if (perk.id === 'aegis') continue;
    for (let stacks = 1; stacks <= 6; stacks++) {
      const text = card(perk.id, stacks);
      assert.match(text, /→|\(max\)/, perk.name);
      assert.ok(text.length <= 42, perk.name + ': ' + text);
    }
  }
  assert.equal(PERK_EFFECTS.ricochetChance(0), 0);
});

test('a draft never offers a maxed perk, and always has three different cards', () => {
  const firstMaxed = id => Array.from({ length: 12 }, (_, n) => n).find(n => perkMaxed(id, n));
  assert.deepEqual(['ricochet', 'reinforce', 'explosive', 'cryo', 'aegis'].map(firstMaxed), [3, 4, 4, undefined, undefined]);
  const capped = ['ricochet', 'reinforce', 'explosive'];
  for (const cryo of [false, true]) {
    for (let run = 0; run < 40; run++) {
      const owned = {};
      // Draft until all three are maxed, however the cards fall, then 20 more to see that none comes back
      for (let draft = 0, extra = 20; extra > 0 && draft < 400; draft++) {
        const first = rollPerkChoices(owned, [], cryo);
        const second = rollPerkChoices(owned, first, cryo);
        for (const cards of [first, second]) {
          assert.equal(new Set(cards.map(c => c.id)).size, 3);
          // Whatever is offered again must still improve something
          for (const c of cards) if (c.stacks && c.id !== 'aegis') assert.match(perkCardText(c), /→/, c.name + ' ' + c.stacks);
        }
        assert.ok(second.every(c => !first.some(f => f.id === c.id)), 'a reroll deals new cards');
        // Take a capped perk whenever one is on offer, to max them all as early as possible
        const pick = second.find(c => capped.includes(c.id)) ?? second[0];
        owned[pick.id] = (owned[pick.id] ?? 0) + 1;
        if (capped.every(id => perkMaxed(id, owned[id] ?? 0))) extra--;
      }
      assert.deepEqual([owned.ricochet, owned.reinforce, owned.explosive], [3, 4, 4]);
    }
  }
});

test('veteran runs still open at the original finale', () => {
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
