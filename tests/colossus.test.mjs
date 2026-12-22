import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine: g, hud, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
// These squads stand still on purpose, which artillery would otherwise punish
g.updateIdlePunisher = () => {};
const { STAGES } = await load('/src/game/levels.ts');
const { WARNING, catches, MAX_WOUND } = await load('/src/game/colossus.ts');

const DT = 1 / 60;
const TITLE = 'The Drowned Colossus';
const empty = { gates: [], hordes: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [], breaks: undefined, turncoats: undefined };
const originals = new Map([48, 49].map(id => [id, STAGES[id - 1]]));

/** An empty bridge with this giant on it, so nothing else can hurt the squad or the hands. */
function start(id, attacks, { hp = 3e5, title = TITLE, troops = 100, lanes = 3 } = {}) {
  const source = originals.get(id);
  STAGES[id - 1] = { ...source, ...empty, laneCount: lanes, knights: source.knights.filter(k => k.isBoss && !k.isMidBoss), colossus: { hp, title, attacks } };
  g.loadStage(id, true);
  g.squadCount = troops;
  return g.colossus;
}
/** Runs until `done`, with the squad's guns off unless `armed`. */
function run(done, { seconds = 60, armed = false, each } = {}) {
  const fire = g.updateSquadFiring;
  if (!armed) g.updateSquadFiring = () => {};
  try {
    for (let i = 0; i < seconds * 60; i++) {
      if (done()) return i * DT;
      each?.(i);
      if (g.perkDraft) g.pickPerk(g.perkDraft[0].id);
      g.stepFrame(DT);
    }
  } finally { g.updateSquadFiring = fire; }
  assert.ok(done(), 'timed out');
}
const steer = x => { g.targetX = x; };
const place = x => { g.targetX = g.playerX = x; };
const proxies = () => g.knights.filter(k => k.giant !== undefined && !k.dead);
const toFinale = c => run(() => c.step === 'finale' && c.emerge >= 2.6, { seconds: 200 });
const defeat = c => run(() => c.boss.dead, { seconds: 200, each: () => {
  g.squadCount = 100;
  for (const k of proxies()) g.damageKnight(k, k.maxHp * 0.002, k.x, k.z, 'bullet');
} });

test('every attack warns for at least 1.2 s and lands where the stage says', () => {
  for (const kind of ['smash', 'grab', 'sweep']) {
    assert.ok(WARNING[kind] >= 1.2);
    for (const lane of ['left', 'center', 'right']) {
      const c = start(49, [{ z: 300, kind, lane }]);
      place(lane === 'left' ? -3.8 : lane === 'right' ? 3.8 : 0);
      run(() => c.attack);
      const from = g.distance;
      const warned = run(() => c.attack.step !== 'warn');
      assert.ok(warned >= 1.2, `${kind} ${warned}`);
      assert.ok(Math.abs(g.distance - 300) < 2, `${kind} landed at ${g.distance}`);
      assert.ok(from < 300 - 12);
      const before = g.squadCount + c.held;
      run(() => c.attack.step === 'recover' || c.held > 0);
      assert.ok(c.held > 0 || g.squadCount < before || (kind === 'smash' && g.squadCount < 100), `${kind} ${lane} hit nobody`);
    }
  }
});

test('any attack can be dodged from either rail, on two lanes or three, once the warning is read', () => {
  for (const lanes of [2, 3]) for (const kind of ['smash', 'grab', 'sweep']) for (const lane of ['left', 'center', 'right']) for (const rail of [-1, 1]) {
    const c = start(49, [{ z: 300, kind, lane }], { lanes, troops: 400 });
    const { clampX } = g.layout;
    place(rail * clampX);
    run(() => c.attack);
    const { laneX, side } = c.attack;
    // Nearest place this attack does not reach
    let safe = null;
    for (let x = -clampX; x <= clampX + 1e-6; x += 0.05) {
      // A fingertip clear of the edge, not balanced on it
      if (!catches(kind, x, laneX, side, lanes) && !catches(kind, x + 0.15, laneX, side, lanes) && !catches(kind, x - 0.15, laneX, side, lanes) && (safe === null || Math.abs(x - g.playerX) < Math.abs(safe - g.playerX))) safe = x;
    }
    assert.notEqual(safe, null, `${lanes} ${kind} ${lane}`);
    const speed = lanes === 3 ? 13.5 : 10.5, begun = g.animTime;
    // Half a second to notice, then the keyboard's steering speed
    run(() => !c.attack, { each: () => {
      if (g.animTime - begun < 0.5) return;
      const d = safe - g.targetX;
      steer(g.targetX + Math.sign(d) * Math.min(Math.abs(d), speed * DT));
    } });
    assert.equal(g.squadCount, 400, `${lanes} lanes, ${kind} ${lane}, from ${rail}`);
  }
});

test('hands are on the enemy list only while they can be hurt', () => {
  const c = start(49, [{ z: 300, kind: 'smash', lane: 'left' }]);
  place(4.8);
  let shown = 0;
  run(() => c.cursor === 1 && !c.attack, { each: () => {
    const out = c.attack?.step === 'held';
    if (out) shown++;
    assert.equal(proxies().length, out ? 1 : 0);
    if (!out) assert.equal(g.findPriorityTarget(0, 1), null);
  } });
  assert.ok(shown > 100);
  assert.equal(c.wounds[0] + c.wounds[1], 0);
});

test('shooting the hand frees everyone it took, and running out of time loses them', () => {
  for (const rescue of [true, false]) {
    const c = start(49, [{ z: 300, kind: 'grab', lane: 'center' }]);
    place(0);
    run(() => c.held > 0);
    const taken = c.held;
    assert.equal(g.squadCount + taken, 100);
    g.emitHud();
    assert.match(hud.last.bossName, /^FREE YOUR/);
    if (rescue) run(() => !c.held, { armed: true, seconds: 3 });
    else run(() => !c.held, { seconds: 5 });
    assert.equal(g.squadCount, rescue ? 100 : 100 - taken);
    assert.equal(g.losses.lostTo('colossus'), rescue ? 0 : taken);
  }
});

test('a pause or a perk draft freezes the attack, and a restart forgets it', () => {
  const c = start(49, [{ z: 300, kind: 'smash', lane: 'left' }]);
  place(-3.8);
  run(() => c.attack);
  const time = c.attack.time;
  g.phase = 'paused';
  for (let i = 0; i < 200; i++) g.stepFrame(DT);
  assert.equal(c.attack.time, time);
  g.phase = 'playing';
  run(() => c.attack.step === 'held');
  const hand = proxies()[0];
  g.damageKnight(hand, 5000, hand.x, hand.z, 'bullet');
  assert.ok(c.wounds[0] > 0);
  g.loadStage(49, true);
  assert.equal(c.attack, null);
  assert.deepEqual([...c.wounds], [0, 0]);
  assert.equal(c.held, 0);
  assert.equal(proxies().length, 0);
});

test('every kind of damage reaches an exposed hand, and what it loses is missing from the finale', () => {
  const c = start(49, [{ z: 300, kind: 'smash', lane: 'center' }, { z: 420, kind: 'smash', lane: 'center' }]);
  place(-4.8);
  const uses = [
    k => g.damageKnight(k, 500, k.x, k.z, 'bullet'), k => g.applyAoeExplosion(k.x, k.z, 500, 4),
    k => g.detonateCarpetBomb(k.z, 500), k => g.applyLaserTick(500), () => g.ionSweep(-60, 0), () => g.napalmSweep(-60, 0),
  ];
  g.ionDamage = g.napalmDamage = 500;
  run(() => c.attack?.step === 'held');
  place(0);
  for (const [i, use] of uses.entries()) {
    const before = c.attack && c.hands[c.attack.hand].guard;
    use(proxies()[0]);
    assert.ok(c.hands[c.attack.hand].guard < before, 'weapon ' + i);
  }
  const lost = c.wounds[0] + c.wounds[1];
  assert.ok(lost > 0);
  toFinale(c);
  assert.ok(Math.abs(c.boss.hp / c.boss.maxHp - (1 - c.wounds[0] - c.wounds[1])) < 1e-6);
  assert.ok(c.boss.hp / c.boss.maxHp <= 1 - lost);
  g.emitHud();
  assert.equal(hud.last.bossName, TITLE.replace('The ', '').toUpperCase());
  assert.ok(g.getAnchoredBoss() === c.boss);
});

test('a hand can only be worn down so far before the finale', () => {
  const c = start(49, [300, 400, 500, 600].map(z => ({ z, kind: 'smash', lane: 'left' })));
  place(4.8);
  run(() => c.cursor === 4 && !c.attack, { each: () => { for (const k of proxies()) g.damageKnight(k, 1e6, k.x, k.z, 'bullet'); } });
  assert.ok(Math.max(...c.wounds) <= MAX_WOUND + 1e-9);
  assert.ok(g.runCoins > 0);
});

test('the finale goes hands, core, rage, collapse, and always leaves a clear lane', () => {
  const c = start(49, []);
  toFinale(c);
  const hp = [], seen = new Set();
  let phase = 0;
  run(() => c.boss.dead, { seconds: 200, each: () => {
    g.squadCount = 100;
    if (c.phase !== phase) { phase = c.phase; hp.push(c.boss.hp / c.boss.maxHp); }
    const a = c.attack;
    if (a) {
      seen.add(`${phase}${a.kind}`);
      assert.ok(a.warn >= 1.2);
      const free = g.layout.laneXs.filter(x => !catches(a.kind, x, a.laneX, a.side, 3) && (a.second === null || !catches(a.kind, x, a.second, a.side, 3)));
      assert.ok(free.length >= 1, a.kind);
    }
    for (const k of proxies()) g.damageKnight(k, k.maxHp * 0.0002, k.x, k.z, 'bullet');
  } });
  assert.equal(phase, 3);
  assert.ok(Math.abs(hp[0] - 1) < 0.01 && Math.abs(hp[1] - 0.6) < 0.01 && Math.abs(hp[2] - 0.3) < 0.01, hp.join());
  assert.ok(seen.size >= 6, [...seen].join());
  run(() => g.phase === 'victory', { seconds: 8 });
  assert.equal(c.step, 'gone');
  assert.equal(c.rig.mesh.visible, false);
});

test('a squad that hits without limit still sees the core and the rage phases fight back', () => {
  const c = start(49, []);
  toFinale(c);
  const landed = { 2: 0, 3: 0 };
  let last = null;
  run(() => c.boss.dead, { seconds: 200, each: () => {
    g.squadCount = 100;
    if (c.attack && c.attack !== last && c.attack.step !== 'warn' && c.phase > 1) {
      last = c.attack;
      landed[c.phase]++;
    }
    for (const k of proxies()) g.damageKnight(k, 1e9, k.x, k.z, 'explosive');
  } });
  assert.ok(landed[2] >= 1 && landed[3] >= 1, JSON.stringify(landed));
});

test('killing it with troopers in its fist brings them home', () => {
  const c = start(49, []);
  toFinale(c);
  place(0);
  run(() => c.held > 0, { seconds: 120, each: () => {
    if (!c.held) g.squadCount = 100;
    if (c.phase < 3) for (const k of proxies()) g.damageKnight(k, k.maxHp * 0.002, k.x, k.z, 'bullet');
  } });
  assert.equal(c.phase, 3);
  const all = g.squadCount + c.held;
  c.boss.hp = c.boss.maxHp * 0.01;
  c.allowance = c.boss.maxHp;
  g.damageKnight(c.boss, 1e9, 0, -14, 'explosive');
  assert.equal(c.held, 0);
  assert.equal(g.winningSquad.count, all);
});

test('contract 108 fights the same giant with its own health and no attacks on the way', () => {
  start(49, [{ z: 20, kind: 'smash', lane: 'left' }, { z: 300, kind: 'smash', lane: 'left' }], { hp: 9e5 });
  return load('/src/game/mastery.ts').then(({ CONTRACTS }) => {
    const contract = CONTRACTS.find(k => k.id === 108);
    g.save.contracts = [contract.trophy];
    g.loadStage(108, true);
    g.squadCount = 100;
    const c = g.colossus;
    assert.equal(c.plan.length, 0);
    toFinale(c);
    assert.ok(Math.abs(c.boss.maxHp - contract.hp * 1.2) < 2);
    defeat(c);
    assert.ok(g.victoryTimer > 0);
    run(() => g.phase === 'victory', { seconds: 8 });
  });
});

test('on a stage with an ordinary boss it harasses, can be driven off, and is gone before the boss', () => {
  for (const shoot of [false, true]) {
    const c = start(48, [{ z: 300, kind: 'smash', lane: 'left' }, { z: 420, kind: 'sweep', lane: 'right' }, { z: 560, kind: 'grab', lane: 'left' }], { hp: 2e4, title: 'The Giant' });
    place(0);
    run(() => g.knights.some(k => k.isBoss && k.z > -40), { seconds: 260, each: () => {
      g.squadCount = 100;
      if (shoot) for (const k of proxies()) g.damageKnight(k, 400, k.x, k.z, 'bullet');
    } });
    assert.equal(c.step, 'gone');
    assert.equal(c.health <= 0, shoot);
    const boss = g.knights.find(k => k.isBoss);
    assert.equal(boss.giant, undefined);
    assert.ok(boss.legend);
  }
});

test('stages without a giant never build or update one', () => {
  g.loadStage(1, true);
  assert.equal(g.colossus.step, 'gone');
  assert.equal(g.colossus.rig.mesh.visible, false);
  assert.equal(g.colossus.marks.mesh.visible, false);
});
