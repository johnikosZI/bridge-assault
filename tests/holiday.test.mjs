import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine: g, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const holiday = await load('/src/game/holiday.ts');
const { STAGES, WORLDS, ENDLESS_BIOMES, BOSS_ARENA_CLEARANCE } = await load('/src/game/levels.ts');
const { loadSave, resetSave, writeSave } = await load('/src/game/storage.ts');
const { ownsUniform } = await load('/src/game/uniforms.ts');
const { HOLIDAY_STAGE_IDS: IDS, holidayStage, holidayRank, holidaySeason, holidayEntryStage, nextHolidayStage, squadLevelOf } = holiday;

const at = (squadLevel, damageLevel = squadLevel, fireRateLevel = squadLevel) => ({ ...resetSave(), squadLevel, damageLevel, fireRateLevel });
const bossOf = stage => stage.knights.find(k => k.isBoss && !k.isMidBoss);

test('the holiday world stays outside the campaign, Endless and star totals', () => {
  assert.ok(!STAGES.some(s => s.biome === 'holiday' || IDS.includes(s.id)));
  assert.ok(!WORLDS.some(w => w.biome === 'holiday'));
  assert.ok(!ENDLESS_BIOMES.includes('holiday'));
});

test('every stage is sound at every level', () => {
  for (const level of [1, 2, 5, 9, 15, 26, 45]) for (const id of IDS) {
    const stage = holidayStage(id, at(level)), boss = bossOf(stage), label = `${stage.name} at level ${level}`;
    assert.equal(stage.biome, 'holiday', label);
    assert.ok(boss.hp > 0 && Number.isFinite(boss.hp), label);
    assert.ok(boss.slamPercent <= 0.32, label);
    assert.ok(stage.scrollSpeed <= 12.4, label);
    for (const kind of ['gates', 'hordes', 'barrels', 'hazards', 'obstacles', 'kegs', 'turrets'])
      for (const item of stage[kind]) assert.ok(item.z < boss.z - BOSS_ARENA_CLEARANCE, `${label} ${kind}`);
  }
});

test('enemies toughen with the squad, on any mix of upgrades', () => {
  for (const id of IDS) {
    const hp = [1, 3, 6, 12, 24, 40].map(level => bossOf(holidayStage(id, at(level))).hp);
    assert.deepEqual(hp, [...hp].sort((a, b) => a - b));
    assert.equal(new Set(hp).size, hp.length);
  }
  assert.equal(squadLevelOf(at(1)), 1);
  assert.equal(squadLevelOf(at(7)), 7);
  for (const lopsided of [at(12, 1, 1), at(1, 12, 1), at(1, 1, 12)]) {
    const level = squadLevelOf(lopsided);
    assert.ok(level > 1 && level < 12, `${level}`);
  }
  assert.equal(holidayRank(at(1)), 1);
});

test('pay never beats the last campaign stage', () => {
  const best = Math.max(...STAGES.map(s => s.clearBonusCoins));
  for (const id of IDS) assert.ok(holidayStage(id, at(60)).clearBonusCoins <= best);
});

test('the advert runs from 25 November to 6 January', () => {
  const on = (month, day) => holidaySeason(new Date(2026, month - 1, day));
  assert.deepEqual([on(11, 24), on(11, 25), on(12, 24), on(1, 6), on(1, 7), on(7, 1)], [false, true, true, true, false, false]);
});

test('a new player can clear the whole event without moving the campaign', () => {
  g.save = resetSave();
  const before = { unlocked: g.save.unlockedStage, stars: { ...g.save.stageStars }, boot: g.save.tutorialCompleted };
  for (const id of IDS) {
    assert.equal(holidayEntryStage(g.save), id);
    assert.equal(ownsUniform(g.save, 'holiday'), false);
    g.loadStage(id, true);
    assert.equal(g.stage.id, id);
    g.handleVictory();
    if (g.triumph) g.endTriumph();
    assert.ok(g.save.holidayStars[id] >= 1);
    assert.equal(g.save.selectedStage, nextHolidayStage(id) ?? id);
  }
  assert.equal(ownsUniform(g.save, 'holiday'), true);
  assert.equal(g.uniformReward, 'holiday');
  assert.deepEqual({ unlocked: g.save.unlockedStage, stars: { ...g.save.stageStars }, boot: g.save.tutorialCompleted }, before);
});

test('a worse replay or an older tab never lowers holiday stars', () => {
  const save = resetSave();
  save.holidayStars = { 701: 3, 702: 1 };
  writeSave(save);
  writeSave({ ...save, holidayStars: { 701: 1, 703: 2 } });
  assert.deepEqual({ ...loadSave().holidayStars }, { 701: 3, 702: 1, 703: 2 });
});
