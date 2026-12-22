import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const { risingCount, risingSeconds, risingWaves, risingGap, freedEvery, GRAVE_LIMIT, MAX_RISEN, CONTRACT_FALLEN, CLIMB_SECONDS } = await load('/src/game/turncoats.ts');
const { STAGES } = await load('/src/game/levels.ts');
const { turncoats } = engine;
const stage = STAGES[38];
const finale = stage.knights.find(k => k.isBoss && !k.isMidBoss);

/** A fight with nothing else on the bridge: the squad cannot shoot unless asked, and the boss never attacks. */
function fight({ fallen = 0, squad = 120, midBoss = false, flagged = true, id = 39 } = {}) {
  const was = stage.turncoats;
  stage.turncoats = flagged;
  engine.loadStage(id, true);
  stage.turncoats = was;
  for (const list of ['gates', 'hordes', 'barrels', 'hazards', 'obstacles', 'kegs', 'turrets', 'knights']) engine[list] = [];
  engine.stage = { ...engine.stage, gates: [], hordes: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [], breaks: [], knights: [] };
  engine.updateSquadFiring = engine.updateBossPhases = engine.updateSlamCycle = engine.updateIdlePunisher = engine.updateZones = engine.updateBossRelief = () => {};
  engine.squadCount = squad;
  engine.applyTroopDamage(fallen, 'boss');
  engine.squadCount = squad;
  engine.spawnKnightEntity({ ...finale, isMidBoss: midBoss, z: 10, hp: 1e6 }, 0);
  return engine.knights[0];
}
const run = seconds => { for (let i = 0; i < seconds * 60; i++) engine.stepFrame(1 / 60); };
const risen = () => engine.hordes.filter(h => h.turncoat && !h.dead);
const standing = () => risen().reduce((sum, h) => sum + h.count, 0);
const lantern = () => turncoats.hud(engine.hordes);

test('the curve starts at zero, climbs with every loss, flattens and never passes the cap or half the squad', () => {
  for (let lost = 0; lost <= GRAVE_LIMIT; lost++) assert.equal(risingCount(lost, 200), 0);
  let last = 0;
  for (let lost = 5; lost < 5000; lost += 5) {
    const count = risingCount(lost, 9999);
    assert.ok(count >= last && count <= lost && count <= MAX_RISEN);
    last = count;
  }
  assert.equal(last, MAX_RISEN);
  assert.ok(risingCount(40, 500) - risingCount(20, 500) > risingCount(120, 500) - risingCount(100, 500));
  for (const squad of [10, 25, 60, 120]) assert.ok(risingCount(1000, squad) <= Math.max(3, squad / 2));
  assert.equal(risingCount(50, 0), 0);
});

test('health is a fixed number of seconds of the squad\'s own fire, shorter for a handful of survivors', () => {
  assert.ok(risingSeconds(100, 100) > risingSeconds(20, 100));
  assert.ok(risingSeconds(1e6, 200) <= 20);
  assert.ok(risingSeconds(150, 10) < risingSeconds(150, 100) * 0.8);
  assert.ok(freedEvery(20) < freedEvery(200));
  for (const lost of [5, 50, 500]) assert.ok(risingGap(lost, 100) >= 3.5);
});

test('waves add up to the whole rising', () => {
  for (let count = 0; count <= MAX_RISEN; count++) {
    const waves = risingWaves(count);
    assert.equal(waves.reduce((a, b) => a + b, 0), count);
    assert.ok(waves.length <= 3 && waves.every(n => n > 0));
  }
});

test('real losses fill the lantern, red gates do not', () => {
  fight();
  engine.loseTroops(0.1, 1, 'slam');
  assert.equal(lantern().count, 12);
  engine.triggerGate({ op: 'add', value: -30, compact: true, visual: { frameMat: engine.armorMat }, x: 0, z: 0, width: 3 });
  assert.equal(engine.squadCount, 78);
  assert.equal(lantern().count, 12);
});

test('they climb for at least 1.2 s before they can touch anyone, then march in with the boss', () => {
  const boss = fight({ fallen: 60 });
  run(1.65);
  assert.equal(engine.bannerText, 'YOUR FALLEN RISE');
  assert.equal(risen().length, 0);
  assert.equal(lantern().risen, true);
  assert.equal(lantern().count, risingCount(60, 120));
  assert.ok(CLIMB_SECONDS >= 1.2);
  run(CLIMB_SECONDS);
  assert.equal(risen().length, 1);
  assert.ok(risen()[0].z < boss.z);
});

test('troops they take never come back, in this fight or the next', () => {
  const boss = fight({ fallen: 60, midBoss: true });
  engine.playerX = engine.targetX = 0;
  run(30);
  assert.ok(engine.losses.lostTo('turncoats') > 0);
  assert.equal(risen().length, 0);
  assert.deepEqual(lantern(), { count: 0, risen: false });
  engine.loseTroops(0, 7, 'boss');
  run(10);
  assert.equal(risen().length, 0, 'one rising a boss');
  assert.equal(lantern().count, 7, 'what the mid-boss took waits for the finale');
  boss.hp = 0;
});

test('a clean run is paid once and meets nobody, a scratch is forgiven without pay', () => {
  fight({ fallen: 0 });
  run(12);
  assert.equal(engine.runCoins, Math.round(stage.clearBonusCoins * 0.12 / 25) * 25);
  assert.ok(engine.runCoins >= 1000, 'worth having this late in the campaign');
  assert.equal(risen().length, 0);
  assert.equal(lantern(), null);
  fight({ fallen: GRAVE_LIMIT });
  run(12);
  assert.equal(engine.runCoins, 0);
  assert.equal(risen().length, 0);
});

test('some of those shot down rejoin, and weapons hit them like any raider', () => {
  fight({ fallen: 200, squad: 50 });
  run(3.3);
  const before = engine.squadCount, wave = standing();
  engine.applyAoeExplosion(risen()[0].x, risen()[0].z, 1e6, 3);
  assert.equal(standing(), 0);
  assert.equal(engine.squadCount - before, Math.floor(wave / freedEvery(50)));
});

test('the mid-boss dying frees whoever is left, the finale leaves the winning count alone', () => {
  for (const midBoss of [true, false]) {
    const boss = fight({ fallen: 60, midBoss });
    run(3.3);
    const left = standing(), before = engine.squadCount;
    assert.ok(left > 0);
    let shown;
    const { onHud } = engine;
    engine.onHud = snap => { shown = snap.fallen; };
    engine.damageKnight(boss, 1e9, 0, boss.z, 'explosive');
    run(1 / 60);
    engine.onHud = onHud;
    assert.equal(risen().length, 0);
    assert.ok(!shown?.risen, 'the lantern lets go of them at once');
    if (midBoss) assert.ok(engine.squadCount > before);
    else assert.equal(engine.squadCount, before);
    engine.perkDraftTimer = -1;
    run(8);
    assert.equal(risen().length, 0, 'later waves stay buried');
    if (engine.triumph) engine.endTriumph();
  }
});

test('pausing freezes the climb and restarting empties the graves', () => {
  fight({ fallen: 60 });
  run(2);
  const left = turncoats.climbs[0].left;
  engine.setPaused(true);
  run(5);
  assert.equal(turncoats.climbs[0].left, left);
  engine.setPaused(false);
  fight({ fallen: 0 });
  assert.equal(turncoats.climbs.length, 0);
  assert.equal(lantern().count, 0);
});

test('other stages and Endless never keep count, and a contract opens with its own dead', () => {
  fight({ flagged: false });
  engine.loseTroops(0.5, 1, 'boss');
  assert.equal(lantern(), null);
  engine.loadStage(99, true);
  engine.loseTroops(0.5, 1, 'boss');
  assert.equal(lantern(), null);

  STAGES[41].turncoats = true;
  engine.save.contracts = ['lantern'];
  engine.loadStage(107, true);
  assert.equal(engine.contract?.id, 107);
  assert.deepEqual(lantern(), { count: CONTRACT_FALLEN, risen: false });
  engine.loadStage(1, false);
  assert.equal(lantern(), null);
});

test('a freed soldier cannot bring a wiped squad back to life', () => {
  fight({ fallen: 40 });
  engine.squadCount = 0;
  turncoats.fell(60, 0, -5);
  assert.equal(engine.squadCount, 0);
});
