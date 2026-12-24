import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine: g, hud, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const { GREED, GreedRun, curseBoss, cursedBlow, endlessGreedGates, greedBossMultiplier } = await load('/src/game/greed.ts');
const { STAGES, createEndlessChunk, getEndlessLaneCount } = await load('/src/game/levels.ts');
const { crownRoute } = await load('/src/game/campaign.ts');
const { getEndlessDifficultyWave } = await load('/src/game/endless.ts');

const greedGate = { z: 60, lane: 'left', op: 'mul', value: 3, width: 3.4, greed: true };
const cashGate = { z: 90, lane: 'left', op: 'add', value: 0, width: 3.4, cashOut: true };

/** Every chunk of a run, each with the greed gates the engine would add to it. */
function run(seed, waves, first = 1, mode = 'classic') {
  const chunks = [];
  for (let wave = first, z = 0; wave < first + waves; wave++) {
    const chunk = createEndlessChunk(wave, z, seed, getEndlessDifficultyWave(wave, mode));
    chunks.push({ chunk, greed: endlessGreedGates(chunk, seed) });
    z += chunk.length;
  }
  return chunks;
}

const SEEDS = [20261222, 20261223, 20270101, 1, 987654321];

/** What the engine asks for while it streams an Endless run of this many waves. */
function streamed(mode, seed, waves) {
  const first = mode === 'veteran' ? 22 : 1;
  g.endlessRun = { mode, seed, day: mode === 'daily' ? '2026-12-22' : null, firstWave: first };
  const rows = [];
  g.spawnGateRows = specs => { rows.push(...specs); };
  try {
    g.loadStage(99, true);
    while (g.endlessNextWave < first + waves) {
      g.knights = [];
      g.distance = g.endlessSpawnedZ;
      g.streamEndlessChunks();
    }
    return { rows, waves: g.endlessNextWave - first };
  } finally { delete g.spawnGateRows; }
}

beforeEach(() => { g.save.unlockedStage = 49; g.loadStage(36, true); });

test('the Daily Bridge is laid out exactly as it was before greed gates', () => {
  // Taken from the game as it was live before Worlds 6 and 7. A new world changes the scenery and which boss
  // arrives on later waves, so those are left out: the course, health and rewards must not move.
  const hash = createHash('sha256');
  const scenery = new Set(['biome', 'bossStage', 'bossTitle', 'frostMove']);
  const tidy = (key, value) => scenery.has(key) ? undefined : typeof value === 'number' ? Math.round(value * 1e6) / 1e6 : value;
  for (const seed of SEEDS) for (const { chunk } of run(seed, 60)) hash.update(JSON.stringify(chunk, tidy));
  assert.equal(hash.digest('hex'), '198488c40a2a914ad6b8ab6eec004e2d01426549a5ba0acc5486369cc31fdc56');
});

test('the engine adds nothing to a Daily run and only greed gates to the others', () => {
  for (const seed of SEEDS.slice(0, 2)) {
    const daily = streamed('daily', seed, 30);
    assert.deepEqual(daily.rows, run(seed, daily.waves).flatMap(c => c.chunk.gates));
    for (const mode of ['classic', 'veteran']) {
      const { rows, waves } = streamed(mode, seed, 30);
      const chunks = run(seed, waves, mode === 'veteran' ? 22 : 1, mode);
      assert.deepEqual(rows.filter(r => !r.greed && !r.cashOut), chunks.flatMap(c => c.chunk.gates), mode);
      assert.deepEqual(rows.filter(r => r.greed || r.cashOut), chunks.flatMap(c => c.greed), mode);
      assert.ok(rows.some(r => r.greed) && rows.some(r => r.cashOut), mode);
    }
  }
});

test('Endless always leaves a way past, offers a way out and gives time to choose', () => {
  for (let seed = 1; seed <= 200; seed++) for (const first of [1, 22]) {
    const chunks = run(seed, 40, first);
    for (const [i, { chunk, greed }] of chunks.entries()) {
      if (chunk.wave < 4 || chunk.startZ === 0) assert.deepEqual(greed, []);
      assert.ok(greed.length <= 1);
      if (!greed.length) continue;
      const [gate] = greed;
      assert.ok(getEndlessLaneCount(chunk.wave) === 3 || gate.lane !== 'center');
      const near = [...(chunks[i - 1]?.chunk.gates ?? []), ...chunk.gates].filter(o => Math.abs(o.z - gate.z) < 7);
      assert.ok(near.every(o => o.compact && o.lane !== gate.lane), `seed ${seed} wave ${chunk.wave}`);
      if (chunk.wave % 3 === 0) assert.ok(gate.cashOut); else assert.ok(gate.greed);
    }
  }
});

test('a greed gate triples a small squad and caps a big one', () => {
  const small = new GreedRun(), big = new GreedRun();
  assert.equal(small.take(20), 40);
  assert.equal(big.take(400), GREED.troopCap);
  assert.equal(greedBossMultiplier(small), 2);
  small.take(60);
  assert.equal(greedBossMultiplier(small), 4);
  assert.ok(small.prize(1000) > 2 * big.prize(1000), 'the jackpot grows faster than the stack');
  assert.ok(small.cashValue(1000) < small.prize(1000));
});

test('cashing out sells only surviving extra troops, never your own', () => {
  const greed = new GreedRun();
  let squad = 40;
  squad += greed.take(squad);
  assert.equal(squad, 120);
  assert.deepEqual(greed.cashOut(squad, 1000), { troops: 80, gold: 350 });
  assert.equal(greed.multiplier, 1);
  squad = 40 + greed.take(40);
  assert.equal(greed.surplus(squad / 2), 40);
  assert.equal(greed.surplus(1), 0);
  greed.reset();
  assert.equal(greed.surplus(120), 0);
});

test('a curse rescales a boss already on the bridge, both ways', () => {
  const boss = { hp: 500, maxHp: 1000, slamPercent: 0.2, curse: 0 };
  curseBoss(boss, { slamPercent: 0.2 }, 2);
  assert.deepEqual([boss.hp, boss.maxHp], [2000, 4000]);
  assert.ok(boss.slamPercent > 0.2 && boss.slamPercent <= GREED.worstBlow);
  curseBoss(boss, { slamPercent: 0.2 }, 0);
  assert.deepEqual(boss, { hp: 500, maxHp: 1000, slamPercent: 0.2, curse: 0 });
  assert.equal(cursedBlow(0.3, 0), 0.3);
  assert.equal(cursedBlow(0.4, 9), GREED.worstBlow);
});

const lone = (...gates) => {
  for (const e of ['gates', 'knights', 'hordes', 'barrels', 'kegs', 'obstacles']) g[e].length = 0;
  g.greed.reset();
  g.spawnGateRows(gates, g.distance);
  return g.gates.slice(-gates.length);
};
const boss = extra => {
  g.spawnKnightEntity({ z: g.distance + 120, lane: 'center', scale: 2, hp: 1000, isBoss: true, slamPercent: 0.2, coinReward: 0, ...extra }, g.distance);
  return g.knights.at(-1);
};

test('crossing a greed gate curses the boss ahead, and the one that spawns later', () => {
  const [gate] = lone(greedGate);
  const near = boss();
  const base = near.maxHp;
  g.squadCount = 30;
  g.triggerGate(gate);
  assert.equal(g.squadCount, 90);
  assert.equal(near.maxHp, base * 2);
  assert.equal(hud.last.greed.multiplier, 2);
  g.knights.length = 0;
  assert.equal(boss().maxHp, base * 2);
});

test('an Endless greed gate adds fewer troops, because they stay for the rest of the run', () => {
  g.endlessRun = { mode: 'classic', seed: 5, day: null, firstWave: 1 };
  g.loadStage(99, true);
  g.squadCount = 200;
  g.triggerGate(lone(greedGate)[0]);
  assert.equal(g.squadCount, 200 + GREED.endlessCap);
  assert.ok(GREED.endlessCap < GREED.troopCap);
});

test('only the next boss is cursed; its jackpot is paid once and the curse ends', () => {
  const [gate] = lone(greedGate);
  const mid = boss({ isMidBoss: true });
  const base = mid.maxHp;
  g.triggerGate(gate);
  const last = boss({ z: g.distance + 140 });
  assert.equal(mid.maxHp, base * 2);
  assert.equal(last.maxHp, base);
  const before = g.runCoins, prize = g.greed.prize(g.greedStake(), true);
  g.payGreedJackpot(0, -14, true);
  assert.equal(g.runCoins, before + prize);
  g.payGreedJackpot(0, -14, true);
  assert.equal(g.runCoins, before + prize);
  assert.equal(g.greed.multiplier, 1);
});

test('a wiped-out squad is paid nothing', () => {
  g.triggerGate(lone(greedGate)[0]);
  const before = g.runCoins;
  g.squadCount = 0;
  g.payGreedJackpot(0, -14, false);
  assert.equal(g.runCoins, before);
});

test('a cash-out gate sleeps until the squad is cursed, then lifts the curse', () => {
  const [gate, cash] = lone(greedGate, cashGate);
  const target = boss();
  const base = target.maxHp;
  assert.ok(g.gateDormant(cash));
  cash.z = 0;
  g.playerX = g.targetX = cash.x;
  g.updateGates(1 / 60);
  assert.equal(cash.triggered, false);
  g.squadCount = 30;
  g.triggerGate(gate);
  assert.equal(g.gateDormant(cash), false);
  const before = g.runCoins;
  g.triggerGate(cash);
  assert.equal(g.squadCount, 30);
  assert.ok(g.runCoins > before);
  assert.equal(target.maxHp, base);
  assert.equal(g.greed.multiplier, 1);
});

test('restarting and going home clear the curse', () => {
  for (const leave of [() => g.loadStage(36, true), () => g.returnToTitle(), () => g.loadStage(99, true)]) {
    g.greed.take(20);
    leave();
    assert.equal(g.greed.stacks, 0);
    assert.equal(g.greed.won, 0);
  }
});

test('crowns never sit on a greed or cash-out gate', () => {
  for (const stage of STAGES) {
    const route = [...crownRoute(stage)];
    const gates = stage.gates.flatMap(gate => gate.compact ? [gate] : [{ ...greedGate, z: gate.z, lane: 'left' }, { ...cashGate, z: gate.z, lane: 'right' }, gate]);
    assert.deepEqual([...crownRoute({ ...stage, gates })], route, stage.name);
  }
});

test('greed gates belong to Worlds 6 and 7 and always leave a lane open', () => {
  for (const stage of STAGES) {
    const special = stage.gates.filter(gate => gate.greed || gate.cashOut);
    if (stage.id < 36) assert.equal(special.length, 0, stage.name);
    for (const gate of special) {
      assert.equal(stage.gates.filter(o => o !== gate && (o.greed || o.cashOut) && Math.abs(o.z - gate.z) < 20).length, 0, stage.name);
      assert.ok(gate.width <= 3.6, stage.name);
    }
    if (special.some(gate => gate.greed)) assert.ok(special.some(gate => gate.cashOut), stage.name + ' needs a way out');
  }
});
