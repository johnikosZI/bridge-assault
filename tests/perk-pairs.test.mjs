import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine: g, hud, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const { PAIR_EFFECTS, PERK_CATALOG, PERK_PAIRS, activePairs, pairsCompletedBy, rollPerkChoices } = await load('/src/game/progression.ts');

/** Takes a perk the way a tap on its card does. */
function take(...ids) {
  for (const id of ids) {
    const pairs = pairsCompletedBy(id, g.perkCounts);
    g.perkDraft = [{ ...PERK_CATALOG.find(p => p.id === id), stacks: g.perkCounts[id] ?? 0, pairs }];
    g.pickPerk(id);
  }
}
const raider = (x, z, hp = 1e9) => ({ dead: false, x, z, hp, maxHp: hp, chillTimer: 0, burnTimer: 0, burnPool: 0, dotBank: 0, dotTick: 0, dotColor: 0 });
const shots = () => g.projectiles.filter(p => p.active);
const random = Math.random;

beforeEach(() => {
  Math.random = random;
  g.knights = []; g.hordes = [];
  g.loadStage(1, true);
  g.knights = []; g.hordes = []; g.barrels = []; g.hazards = []; g.kegs = []; g.turrets = []; g.pylons = [];
  for (const p of g.projectiles) p.active = false;
});
after(() => { Math.random = random; });

test('every perk belongs to a pair, and a pair needs both', () => {
  const covered = new Set(PERK_PAIRS.flatMap(p => p.perks));
  for (const { id } of PERK_CATALOG) assert.ok(covered.has(id), id);
  assert.deepEqual(activePairs({ ricochet: 3 }), []);
  assert.deepEqual(activePairs({ ricochet: 1, explosive: 1, crossfire: 1 }).map(p => p.id), ['skipshot', 'pinball']);
});

test('a draft card names only the pairs it would complete', () => {
  assert.deepEqual(pairsCompletedBy('explosive', {}), []);
  assert.deepEqual(pairsCompletedBy('explosive', { ricochet: 1, cryo: 1 }).map(p => p.id), ['skipshot', 'deepfreeze']);
  assert.deepEqual(pairsCompletedBy('explosive', { ricochet: 1, explosive: 1 }), []);
  for (let i = 0; i < 50; i++) for (const card of rollPerkChoices({ rescue: 1 })) {
    assert.deepEqual(card.pairs.map(p => p.id), card.id === 'siphon' ? ['adrenaline'] : []);
  }
});

test('completing a pair says so, and the next run starts without it', () => {
  take('ricochet');
  assert.ok(!g.bannerText?.startsWith('PAIR!'));
  take('explosive');
  assert.equal(g.bannerText, 'PAIR! SKIP SHOT');
  assert.ok(g.pairs.has('skipshot'));
  g.loadStage(1, true);
  assert.equal(g.pairs.size, 0);
});

test('Skip Shot: one bounce in three explodes, and none without the pair', () => {
  Math.random = () => 0;
  const from = raider(0, -20);
  g.hordes = [from, raider(3, -24)];
  const bounce = () => {
    for (const p of g.projectiles) p.active = false;
    g.tryRicochet({ kind: 'bullet', damage: 10 }, from, 0, -20);
    assert.equal(shots().length, 1);
    return shots()[0].aoeRadius > 0;
  };
  take('ricochet');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(bounce), Array(6).fill(false));
  take('explosive');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(bounce), [false, false, true, false, false, true]);
});

test('Pinball: a rail shot bounces only with both perks, and a bounce never bounces again', () => {
  Math.random = () => 0;
  const from = raider(0, -20);
  g.hordes = [from, raider(3, -24)];
  take('ricochet');
  g.tryRicochet({ kind: 'ricochet', rail: true, damage: 10 }, from, 0, -20);
  assert.equal(shots().length, 0);
  take('crossfire');
  g.tryRicochet({ kind: 'ricochet', rail: true, damage: 10 }, from, 0, -20);
  assert.equal(shots().length, 1);
  assert.equal(shots()[0].rail, false);
  g.tryRicochet(shots()[0], from, 0, -20);
  assert.equal(shots().length, 1);
});

test('Deep Freeze: blasts chill, and shards hurt neighbours outside the Frost worlds', () => {
  const hurt = [];
  g.damageHorde = h => hurt.push(h);
  try {
    const target = raider(0, -20), neighbour = raider(1, -20);
    g.hordes = [neighbour];
    take('explosive');
    g.applyHitEffects(target, { kind: 'fireball', damage: 10 });
    g.iceShatter(0, -20, 1);
    assert.equal(target.chillTimer, 0);
    assert.deepEqual(hurt, []);
    take('cryo');
    g.applyHitEffects(target, { kind: 'fireball', damage: 10 });
    g.iceShatter(0, -20, 1);
    assert.ok(target.chillTimer > 0);
    assert.deepEqual(hurt, [neighbour]);
  } finally { delete g.damageHorde; }
});

test('Adrenaline: a Close Call charges more Overdrive', () => {
  take('rescue');
  g.overdrive = 0; g.closeCall();
  assert.equal(g.overdrive, 10);
  take('siphon');
  g.overdrive = 0; g.closeCallCooldown = 0; g.closeCall();
  assert.equal(g.overdrive, PAIR_EFFECTS.adrenalineCharge);
});

test('Supply Line: kills count double for Reinforce only while a pickup runs', () => {
  take('reinforce', 'escort');
  const start = g.squadCount;
  g.addReinforceKills(6);
  assert.equal(g.squadCount, start);
  g.riflePickup = 'minigun';
  g.addReinforceKills(3);
  assert.equal(g.squadCount, start + 1);
});

test('Watchtower: every fourth gate crossed through the middle adds a shield charge', () => {
  take('precision', 'aegis');
  const charges = g.aegisCharges;
  const gate = g.gates.find(other => !other.compact);
  for (let i = 1; i <= 8; i++) {
    g.overdrive = 0;
    Object.assign(gate, { op: 'add', value: 5, x: g.playerX, triggered: false, greed: false, cashOut: false });
    g.triggerGate(gate);
    assert.equal(g.aegisCharges, charges + Math.floor(i / 4), `gate ${i}`);
  }
  assert.equal(hud.last.phase, 'playing');
});
