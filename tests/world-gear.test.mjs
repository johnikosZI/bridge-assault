import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(() => close());

const { GEAR, GUNS, HATS, NO_GEAR, PACKS, buyGear, equippedLoadout, gearUnlocked } = await load('/src/game/gear.ts');
const { getEquippedTrooperGeometry } = await load('/src/game/soldiers.ts');
const { STAGES, WORLDS } = await load('/src/game/levels.ts');
const { UNIFORMS } = await load('/src/game/uniforms.ts');
const { CONTRACTS, MASTERIES } = await load('/src/game/mastery.ts');
const { SquadTrophy } = await load('/src/game/trophies.ts');
const { buildCommanderModel } = await load('/src/game/models.ts');
const { loadSave, writeSave } = await load('/src/game/storage.ts');
const progression = await load('/src/game/progression.ts');
const { WorldPowers, RETURN_SECONDS, MUSTER_SECONDS, QUAKE_EVERY, FIST_FAR } = await load('/src/game/worldPowers.ts');

const NEW_GEAR = ['pumpkin', 'coffin', 'reaper', 'diver', 'anchor', 'harpoon'];
const triangles = g => (g.index?.count ?? g.attributes.position.count) / 3;
const total = ({ body, leg, rifle }) => triangles(body) + 2 * triangles(leg) + triangles(rifle);
const shape = g => JSON.stringify([...g.attributes.position.array].map(n => +n.toFixed(3)));

test('new gear costs about one payout of the stage that opens it and never gets cheaper later', () => {
  const items = GEAR.filter(item => NEW_GEAR.includes(item.id)).sort((a, b) => a.clearStage - b.clearStage);
  assert.equal(items.length, 6);
  for (const [i, item] of items.entries()) {
    const stage = STAGES[item.clearStage - 1];
    const payout = stage.clearBonusCoins / 0.44;
    assert.ok(item.price > payout * 0.7 && item.price < payout * 1.05, item.id + ' ' + item.price / payout);
    if (i) assert.ok(item.price > items[i - 1].price);
    const save = { gold: item.price, unlockedStage: item.clearStage, stageStars: {} };
    assert.ok(!gearUnlocked(save, item) && !buyGear(save, item.id));
    save.stageStars[item.clearStage] = 1;
    assert.ok(buyGear(save, item.id));
    assert.equal(save.gold, 0);
  }
});

test('every piece changes the trooper on both graphics settings without adding meshes or weight', () => {
  for (const mobile of [false, true]) {
    const wear = (gear, uniform) => {
      const save = {
        equippedUniform: uniform, equippedHat: gear.hat, equippedPack: gear.pack, equippedGun: gear.gun,
        ownedGear: Object.values(gear).filter(Boolean), stageStars: Object.fromEntries(STAGES.map(s => [s.id, 3])),
      };
      return getEquippedTrooperGeometry(save, mobile);
    };
    const standard = wear(NO_GEAR, null);
    // The heaviest squad anybody could already field
    const heaviest = total(wear({ hat: 'viking', pack: 'rocket', gun: 'sniper' }, 'toxic'));
    const bodies = new Set(), guns = new Set();
    for (const item of [...HATS, ...PACKS]) bodies.add(shape(wear({ ...NO_GEAR, [item.slot]: item.id }, null).body));
    for (const item of GUNS) guns.add(shape(wear({ ...NO_GEAR, gun: item.id }, null).rifle));
    assert.equal(bodies.size, HATS.length + PACKS.length);
    assert.equal(guns.size, GUNS.length);
    const uniforms = biomes => new Set(biomes.map(b => shape(wear(NO_GEAR, b).body))).size;
    const earlier = WORLDS.map(w => w.biome).filter(b => b !== 'hollow' && b !== 'titan');
    assert.equal(uniforms([...earlier, 'hollow', 'titan']), uniforms(earlier) + 2);
    for (const [uniform, gear] of [['hollow', { hat: 'pumpkin', pack: 'coffin', gun: 'reaper' }], ['titan', { hat: 'diver', pack: 'anchor', gun: 'harpoon' }]]) {
      const set = wear(gear, uniform);
      assert.deepEqual(Object.keys(set).sort(), Object.keys(standard).sort());
      assert.ok(total(set) <= heaviest, uniform + ' ' + total(set));
    }
  }
});

test('contract helms, commanders and ultimates each have their own shape and words', () => {
  const helms = new Set(CONTRACTS.filter(c => c.trophy !== 'wake').map(c => {
    const { root } = new SquadTrophy(c.trophy);
    return root.children.map(mesh => shape(mesh.geometry)).join();
  }));
  assert.equal(helms.size, CONTRACTS.filter(c => c.trophy !== 'wake').length);
  const heroes = new Set();
  for (const c of progression.COMMANDER_CATALOG) {
    heroes.add(shape(buildCommanderModel(c.id).torso.children[0].geometry));
    assert.ok(c.upgradeStats.length >= 2, c.id);
    for (const stat of c.upgradeStats) assert.notEqual(stat.value(1), stat.value(5), c.id + ' ' + stat.label);
  }
  assert.equal(heroes.size, progression.COMMANDER_CATALOG.length);
  assert.ok(UNIFORMS.hollow.name === 'Grave Watch' && UNIFORMS.titan.name === 'Titan Hunter');
  for (const ammo of ['spectral', 'quake']) assert.ok(MASTERIES.some(m => m.ammo === ammo));
});

test('star chests stay in reach for every star in seven worlds', () => {
  const chests = progression.STAR_CHEST_MILESTONES;
  for (let i = 1; i < chests.length; i++) {
    assert.ok(chests[i].stars > chests[i - 1].stars && chests[i].gold > chests[i - 1].gold);
  }
  assert.ok(chests.at(-1).stars <= STAGES.length * 3 - 5);
});

// --- Saves ---

const KEY = 'bridge_assault_save_v1';
test('a damaged or unfamiliar save loses only the broken field', () => {
  const written = {
    gold: 777, unlockedStage: 49, stageStars: { 35: 3 }, squadLevel: 20, trophies: { bad: true }, masteryWins: 'ember', contracts: 5,
    ownedGear: ['beret', 'jetpack', 'coffin'], equippedHat: 'coffin', equippedPack: 'jetpack', equippedGun: 'reaper',
    equippedTrophy: 'moon', equippedTrail: 'lava', equippedUniform: 'space', unlockedCommanders: ['vanguard', 'zed'], selectedCommander: 'zed',
  };
  localStorage.setItem(KEY, JSON.stringify(written));
  const save = loadSave();
  assert.equal(save.gold, 777);
  assert.equal(save.squadLevel, 20);
  for (const list of ['trophies', 'masteryWins', 'contracts']) assert.deepEqual(save[list], [], list);
  for (const key of ['equippedTrophy', 'equippedTrail', 'equippedUniform']) assert.equal(save[key], null, key);
  assert.deepEqual(equippedLoadout(save), { hat: null, pack: null, gun: null });
  assert.notEqual(save.selectedCommander, 'zed');
  // Another version's items are kept for it, and the save can be written again
  assert.ok(save.ownedGear.includes('jetpack') && save.unlockedCommanders.includes('zed'));
  save.gold += 5;
  writeSave(save);
  assert.equal(JSON.parse(localStorage.getItem(KEY)).gold, 782);
  localStorage.setItem(KEY, JSON.stringify({ gold: 9, unlockedStage: 3 }));
  assert.equal(loadSave().gold, 9);
  localStorage.removeItem(KEY);
});

// --- Powers, against a scripted field ---

function field(over = {}) {
  const log = { hits: [], recruits: 0, sweeps: [], slams: [] };
  const giants = [], hordes = [];
  const api = {
    giants: () => giants, hordes: () => hordes, laneXs: () => [-3, 0, 3], playerX: () => 0, squadDps: () => 1000,
    strikeGiant: (g, damage) => log.hits.push([g, damage]), strikeHorde: (h, damage) => log.hits.push([h, damage]),
    sweep: (zMin, zMax, damage) => log.sweeps.push([zMin, zMax, damage]), slam: (x, z, damage) => log.slams.push([x, z, damage]),
    recruit: n => { log.recruits += n; }, pop() {}, banner() {}, shake() {}, burst() {}, ring() {}, sound() {}, ...over,
  };
  const powers = new WorldPowers(api);
  const run = seconds => { for (let i = 0; i < Math.round(seconds * 60); i++) powers.update(1 / 60, 0); };
  return { powers, giants, hordes, log, run };
}
const giant = (x, z, more) => ({ x, z, dead: false, hp: 100, isBoss: false, chargeState: 'approach', ...more });

test('Gravewarden brings back exactly his share of the losses, once, after the delay', () => {
  for (const level of [1, 5]) {
    const { powers, log, run } = field();
    for (let i = 0; i < 20; i++) powers.mourn(5, level);
    run(RETURN_SECONDS - 0.1);
    assert.equal(log.recruits, 0);
    run(0.3);
    assert.equal(log.recruits, Math.round(100 * progression.getWardenReturnShare(level)));
    run(10);
    assert.equal(log.recruits, Math.round(100 * progression.getWardenReturnShare(level)));
  }
  const { powers, log, run } = field();
  powers.mourn(50, 1);
  powers.reset();
  run(6);
  assert.equal(log.recruits, 0);
});

test('Midnight Muster covers the whole deck without a gap, then lets go', () => {
  const { powers, log, run } = field();
  powers.startMuster(3);
  assert.ok(powers.busy);
  run(MUSTER_SECONDS + 0.1);
  assert.ok(!powers.busy);
  assert.ok(log.sweeps[0][1] > 0 && log.sweeps.at(-1)[0] < -60);
  for (let i = 1; i < log.sweeps.length; i++) assert.ok(log.sweeps[i][1] >= log.sweeps[i - 1][0]);
  assert.equal(log.sweeps[0][2], 1000 * progression.getMusterPower(3));
});

test('Titan Fist lands once on the boss, and throws back only what can be moved', () => {
  const { powers, giants, hordes, log, run } = field();
  const boss = giant(0, -14, { isBoss: true, hp: 5 }), big = giant(3, -20, { hp: 9000 }), rushing = giant(-3, -10, { chargeState: 'rush' }), far = giant(0, -14 - FIST_FAR - 2);
  const pack = { x: 0, z: -18, dead: false };
  giants.push(big, boss, rushing, far);
  hordes.push(pack);
  powers.startFist(1);
  run(3);
  assert.deepEqual(log.slams, [[0, -14, 1000 * progression.getFistPower(1)]]);
  assert.ok(big.z < -25 && pack.z < -23);
  assert.deepEqual([boss.z, rushing.z, far.z], [-14, -10, -14 - FIST_FAR - 2]);
  assert.ok(!powers.busy && !powers.art.fist.visible);
});

test('Spectral spirits seek another enemy and Quake answers every eighth hit', () => {
  const { powers, giants, hordes, log, run } = field();
  const fallen = giant(0, -20, { dead: true }), near = giant(3, -22), away = giant(-3, -40);
  giants.push(fallen, away, near);
  powers.release(fallen, 10, true);
  run(1);
  assert.equal(log.hits.length, 1);
  assert.equal(log.hits[0][0], near);
  assert.ok(log.hits[0][1] > 10);

  log.hits.length = 0;
  hordes.push({ x: 0, z: -21, dead: false }, { x: 0, z: -45, dead: false });
  for (let i = 0; i < QUAKE_EVERY - 1; i++) powers.round(1, -21, 10);
  assert.equal(log.hits.length, 0);
  powers.round(1, -21, 10);
  assert.deepEqual(new Set(log.hits.map(h => h[0])), new Set([near, hordes[0]]));
});

// --- In the real engine ---

function play(stage, commander, level = 3) {
  engine.save = {
    ...engine.save, gold: 0, unlockedStage: 49, squadLevel: 14, damageLevel: 14, fireRateLevel: 14, tutorialCompleted: true, turboMode: false,
    unlockedCommanders: [commander], commanderLevels: { [commander]: level }, selectedCommander: commander, stageStars: {}, keeps: {},
  };
  engine.loadStage(stage, true);
}
function advance(until, seconds = 60) {
  for (let i = 0; i < seconds * 60 && engine.phase === 'playing' && !until(); i++) {
    if (engine.perkDraft) engine.pickPerk(engine.perkDraft[0].id);
    engine.squadCount = 60;
    engine.stepFrame(1 / 60);
  }
}
const giantAhead = () => engine.knights.find(k => !k.dead && !k.isBoss && k.archetype === 'knight' && k.z > -34 && k.z < -10);

test('both ultimates hurt a real giant, and nothing moves while the game is paused', () => {
  for (const [commander, ultimate] of [['warden', 'muster'], ['breaker', 'fist']]) {
    play(20, commander);
    assert.equal(engine.ultNext, ultimate);
    advance(giantAhead);
    const target = giantAhead();
    assert.ok(target, commander);
    target.hp = target.maxHp = 1e7;
    engine.overdrive = 100;
    assert.ok(engine.triggerUltimate());
    assert.ok(engine.ultimateBusy());
    engine.stepFrame(1 / 60);
    engine.setPaused(true);
    const before = [engine.powers.musterTime, engine.powers.fistTime];
    for (let i = 0; i < 30; i++) engine.loop((engine.lastFrameTime ?? 0) + 16);
    assert.deepEqual([engine.powers.musterTime, engine.powers.fistTime], before);
    engine.setPaused(false);
    const hp = target.hp, dps = engine.squadDps();
    engine.updateSquadFiring = () => {};
    for (let i = 0; i < 180; i++) engine.stepFrame(1 / 60);
    delete engine.updateSquadFiring;
    assert.ok(hp - target.hp > dps * 3, ultimate + ' ' + (hp - target.hp) / dps);
  }
});

test('Titanbreaker hits giants harder, Gravewarden refills the squad, and a new run starts clean', () => {
  const damage = commander => {
    play(20, commander, 5);
    advance(giantAhead);
    const k = giantAhead();
    k.hp = k.maxHp = 1e7;
    engine.damageKnight(k, 1000, k.x, k.z, 'explosive');
    return 1e7 - k.hp;
  };
  assert.ok(Math.abs(damage('breaker') / damage('warden') - progression.getGiantDamageMult(5)) < 1e-6);

  play(20, 'warden', 5);
  engine.squadCount = 100;
  engine.applyTroopDamage(20, 'boss');
  assert.equal(engine.squadCount, 80);
  for (let i = 0; i < 240 && engine.squadCount <= 80; i++) engine.powers.update(1 / 60, 0);
  engine.powers.update(1 / 60, 0);
  assert.equal(engine.squadCount, 88);
  engine.applyTroopDamage(20, 'boss');
  engine.loadStage(20, true);
  const start = engine.squadCount;
  for (let i = 0; i < 300; i++) engine.powers.update(1 / 60, 0);
  assert.equal(engine.squadCount, start);
});
