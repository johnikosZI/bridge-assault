import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
let game, rules, models, levels;
before(async () => {
  game = await createHeadlessEngine(root);
  rules = await game.load('/src/game/breakRules.ts');
  models = await game.load('/src/game/models.ts');
  levels = await game.load('/src/game/levels.ts');
});
after(() => game?.close());

const KINDS = ['collapse', 'tilt', 'swing', 'split'];
const LENGTH = { collapse: 26, tilt: 34, swing: 42, split: 40 };
const spec = (kind, side = 'left', z = 200) => ({ kind, side, z, length: LENGTH[kind] });
const DT = 1 / 60;

/** An empty bridge with one break on it, played through the real engine. */
function play(kind, { side = 'left', lanes = 3, squad = 120, dt = DT, setup, each, steer = () => null, until = 120, calm = true } = {}) {
  const stage = levels.STAGES[42];
  const kept = { ...stage };
  Object.assign(stage, {
    laneCount: lanes, gates: [], knights: stage.knights.filter(k => k.isBoss && !k.isMidBoss), hordes: [], barrels: [], hazards: [], obstacles: [], kegs: [], turrets: [],
    breaks: [spec(kind, side)],
  });
  setup?.(stage);
  const { engine } = game;
  try {
    engine.loadStage(stage.id, true);
    engine.squadCount = squad;
    engine.distance = 150;
    let lowest = squad, frames = 0;
    while (engine.phase === 'playing' && engine.distance < 200 + until && frames++ < 3600) {
      const want = steer(engine, engine.breaks.run);
      if (want !== null) {
        const by = (lanes === 3 ? 13.5 : 10.5) * dt;
        engine.targetX += Math.max(-by, Math.min(by, want - engine.targetX));
      }
      engine.idleTimer = calm ? 0 : engine.idleTimer;
      engine.stepFrame(dt);
      lowest = Math.min(lowest, engine.squadCount);
      each?.(engine, engine.breaks.run);
    }
    assert.ok(frames < 3600, 'the squad got stuck');
    return { engine, lost: engine.losses.lostTo('bridge'), lowest };
  } finally {
    for (const key of Object.keys(stage)) delete stage[key];
    Object.assign(stage, kept);
  }
}

test('every break gives at least 1.2 seconds of warning, even in Turbo', () => {
  for (const { scrollSpeed } of levels.STAGES) for (const kind of KINDS) for (const lanes of [2, 3]) {
    const plan = rules.planBreak(spec(kind), lanes, scrollSpeed);
    assert.ok((plan.openAt - plan.warnAt) / (scrollSpeed * 1.3) >= 1.2);
  }
});

test('a safe place is within reach from either rail for every break, side and bridge width', () => {
  const REACTION = 0.45;
  for (const kind of KINDS) for (const side of ['left', 'right']) for (const lanes of [2, 3]) for (const start of [-1, 1]) for (const save of [-1, 1]) {
    if (kind !== 'split' && save < 0) continue;
    const plan = rules.planBreak(spec(kind, side), lanes, 11.6);
    const run = new rules.BreakRun(plan, 200 + plan.warnAt);
    const foot = rules.newFooting();
    const speed = lanes === 3 ? 13.5 : 10.5;
    let x = start * plan.clampX, target = x, lost = 0;
    for (let t = 0; run.u < plan.length + 4; t += DT) {
      run.advance(DT, 11.6 * DT, x, target, 400);
      target = run.steer(DT, target, true);
      if (t > REACTION) {
        // Read the ground a third of a second ahead, as the arrows and ropes let a player do
        rules.footing(plan, Math.max(run.u, plan.openAt - 1, 0), run.loser || -save, foot);
        const want = kind === 'split' && !run.opened ? save * plan.clampX * 0.6 : (foot.min + foot.max) / 2;
        target += Math.max(-speed * DT, Math.min(speed * DT, want - target));
      }
      x += (target - x) * Math.min(1, DT * 15);
      const due = run.toll(DT, true, x, 400 - lost);
      if (due) { run.paid(due); lost += due; }
      assert.ok(run.footing.max - run.footing.min >= 1.5, 'the safe ground is too narrow to stand on');
    }
    assert.equal(lost, 0, `${kind} ${side} on ${lanes} lanes from ${start} lost ${lost}`);
    if (kind === 'split') assert.equal(run.loser, -save);
  }
});

test('the widest squad closes ranks onto the ground that is left', () => {
  for (const kind of ['collapse', 'swing', 'split']) for (const lanes of [2, 3]) {
    let widest = 0, checked = 0;
    play(kind, {
      lanes, squad: 900,
      steer: (engine, run) => run?.footing.active ? (run.footing.min + run.footing.max) / 2 : run ? 2.9 : null,
      each: (engine, run) => {
        if (!run?.footing.active || engine.breaks.fit < 0.98) return;
        const reach = engine.formationRadius * engine.playerRoot.scale.x, x = engine.playerRoot.position.x;
        widest = Math.max(widest, engine.formationRadius);
        assert.ok(x - reach > run.footing.left - 0.35 && x + reach < run.footing.right + 0.35,
          `${kind} on ${lanes} lanes: ${x} +- ${reach} on ${run.footing.left}..${run.footing.right}`);
        checked++;
      },
    });
    assert.ok(checked > 20 && widest > 2.5);
  }
});

test('a player who reads the warning loses nobody, in the real engine', () => {
  for (const kind of KINDS) for (const side of ['left', 'right']) for (const lanes of [2, 3]) {
    const { lost } = play(kind, {
      side, lanes, squad: 400,
      steer: (engine, run) => {
        if (!run) return 0;
        const foot = rules.footing(run.plan, Math.max(run.u, run.plan.openAt, 0), run.loser || (side === 'left' ? 1 : -1), rules.newFooting());
        return run.u < run.plan.length + 3 ? (foot.min + foot.max) / 2 : null;
      },
    });
    assert.equal(lost, 0, `${kind} ${side} on ${lanes} lanes`);
  }
});

test('ignoring a break costs soldiers a few at a time and never the whole squad', () => {
  for (const kind of KINDS) for (const lanes of [2, 3]) for (const squad of [1, 5, 120, 400]) {
    let before = squad, biggest = 0;
    const { lost, engine } = play(kind, {
      lanes, squad,
      // Hold the worst place the bridge offers
      steer: (engine, run) => kind === 'swing' ? 4.8 : kind === 'split' ? 0 : -4.8,
      each: engine => { biggest = Math.max(biggest, before - engine.squadCount); before = engine.squadCount; },
    });
    assert.equal(engine.phase, 'playing');
    assert.ok(engine.squadCount >= 1 && lost <= squad / 2, `${kind} took ${lost} of ${squad}`);
    if (squad >= 120) {
      assert.ok(lost > 0, `${kind} on ${lanes} lanes cost nothing`);
      assert.ok(biggest <= squad * 0.31, `${kind} took ${biggest} of ${squad} at once`);
    }
  }
});

test('a tilting deck slides an idle squad toward the low rail, and steering beats it', () => {
  for (const [side, sign] of [['left', -1], ['right', 1]]) {
    let furthest = 0;
    play('tilt', { side, each: engine => { furthest = sign * Math.max(sign * furthest, sign * engine.playerX); } });
    assert.ok(sign * furthest > 2.5);
    play('tilt', { side, steer: (e, run) => run ? -sign * 3 : null, each: (engine, run) => { if (run?.u > 12) assert.ok(-sign * engine.playerX > 2.5); } });
  }
});

test('the half of a split the squad is not on falls, with its prize', () => {
  for (const pick of [-1, 1]) {
    let fell = 0, start = 0;
    const { engine } = play('split', {
      steer: () => pick * 3.4,
      each: (engine, run) => {
        if (!run) return;
        if (run.u < 6) { start = engine.squadCount; assert.equal(engine.barrels.length + engine.gates.filter(g => !g.triggered).length, 2); }
        fell = Math.max(fell, engine.breaks.falling.length);
      },
    });
    assert.equal(fell, 1);
    // Troops wait on the left, a weapon on the right
    if (pick < 0) assert.ok(engine.squadCount > start && !engine.riflePickup);
    else assert.equal(engine.losses.lostTo('cache'), 0);
  }
});

test('the prize cache cannot be emptied before the bridge splits', () => {
  play('split', {
    steer: () => 3.4,
    each: (engine, run) => { if (run && !run.opened) for (const b of engine.barrels) assert.equal(b.broken, false); },
  });
});

test('whatever stands over a hole falls, pays out and goes back to its pool', () => {
  let peak = 0;
  const { engine } = play('collapse', {
    steer: () => 4,
    setup: stage => Object.assign(stage, {
      knights: [{ z: 214, lane: 'left', hp: 1e7, speed: 0 }, ...stage.knights],
      hordes: [{ z: 218, lane: 'left', count: 30, hpPerEnemy: 1e6, speed: 0 }],
      gates: [{ z: 212, lane: 'left', op: 'add', value: 9 }, { z: 212, lane: 'right', op: 'add', value: 5 }],
      barrels: [{ z: 210, lane: 'left', hp: 1e7, reward: 'minigun' }],
      obstacles: [{ z: 208, lane: 'left' }, { z: 210, lane: 'right' }],
      turrets: [{ z: 216, side: 'left', hp: 1e7 }],
    }),
    each: engine => { peak = Math.max(peak, engine.breaks.falling.length); },
  });
  assert.equal(peak, 5, 'knight, gate, cache, barrier and turret');
  assert.equal(engine.kills, 31);
  assert.ok(engine.runCoins > 0);
  assert.equal(engine.breaks.falling.length, 0);
  assert.equal(engine.losses.lostTo('barrier'), 0, 'the only way past is clear');
  for (const pool of engine.enemyPool.values()) for (const v of pool) assert.equal(v.root.position.y, 0);
});

test('things on a swinging span move with it and end up where they started', () => {
  let away = 0, last = null;
  play('swing', {
    setup: stage => { stage.gates = [{ z: 222, lane: 'center', op: 'add', value: 9 }]; },
    steer: () => 4.5,
    each: (engine, run) => {
      const gate = engine.gates[0];
      if (!gate) return;
      if (run) away = Math.max(away, Math.abs(gate.x));
      assert.equal(gate.visual.root.position.x, gate.x);
      last = gate.x;
    },
  });
  assert.ok(away > 1.5);
  assert.notEqual(last, null);
});

test('pausing or stopping the bridge freezes a break', () => {
  for (const kind of KINDS) {
    let tried = false;
    play(kind, {
      each: (engine, run) => {
        if (tried || !run || run.u < run.plan.openAt + 3) return;
        tried = true;
        const before = [run.u, run.since, engine.squadCount, engine.targetX];
        engine.phase = 'paused';
        for (let i = 0; i < 240; i++) engine.stepFrame(DT);
        engine.phase = 'playing';
        assert.deepEqual([run.u, run.since, engine.squadCount, engine.targetX], before);
        // A boss that stops the squad on broken ground takes nobody with it
        const troops = engine.squadCount;
        for (let i = 0; i < 240; i++) { engine.breaks.moving = false; run.toll(DT, false, -4, troops); }
        assert.equal(engine.squadCount, troops);
      },
    });
    assert.ok(tried);
  }
});

test('the ordinary deck comes back unchanged, after a full break and after quitting in the middle', () => {
  for (const kind of KINDS) {
    const { engine } = play(kind, { steer: () => 3 });
    assert.equal(engine.breaks.run, null);
    assert.equal(engine.env.deck.position.z, -75);
    assert.equal(engine.env.deck.geometry.type, 'BoxGeometry');
    const rolled = engine.env.bridgeTexture.offset.y / engine.env.deckScrollFactor;
    assert.ok(Number.isFinite(rolled));
    assert.equal(engine.playerRoot.rotation.z, 0);
    assert.ok(Math.abs(engine.playerRoot.scale.x - 1) < 1e-6);
  }
  const { engine } = play('tilt', { until: 14 });
  assert.notEqual(engine.breaks.run, null);
  engine.loadStage(1, true);
  assert.equal(engine.breaks.run, null);
  assert.equal(engine.env.deck.geometry.type, 'BoxGeometry');
  assert.equal(engine.playerRoot.rotation.z, 0);
  assert.equal(engine.playerRoot.position.y, 0);
});

test('reduced motion keeps the danger and drops the camera roll and shake', () => {
  // The stand-in page asks for reduced motion
  let shook = 0;
  const { lost, engine } = play('tilt', { steer: () => -4.8, each: engine => {
    assert.equal(engine.breaks.roll, 0);
    shook = Math.max(shook, engine.shakeStrength);
  } });
  assert.ok(lost > 0);
  // Gunfire has its own faint kick
  assert.ok(shook < 0.05);
  engine.breaks.still = { matches: false };
  let rolled = 0;
  engine.breaks.lean = 0.1;
  rolled = engine.breaks.roll;
  engine.breaks.lean = 0;
  engine.breaks.still = { matches: true };
  assert.ok(rolled > 0);
});

test('idle artillery holds its fire while the ground is limited', () => {
  play('collapse', { calm: false, steer: () => 4, setup: s => { s.breaks[0].length = 44; }, each: (engine, run) => { if (engine.breaks.busy && run.u > run.plan.warnAt + 1) assert.equal(engine.idleTimer, 0); } });
});

test('the defeat screen names the bridge', async () => {
  const { LossLog } = await game.load('/src/game/defeatReport.ts');
  const log = new LossLog();
  log.add('bridge', 14);
  assert.equal(log.report().headline, 'The bridge took 14 troops.');
});

test('stages without breaks are played exactly as authored', () => {
  for (const stage of levels.STAGES) if (!stage.breaks) assert.equal(rules.prepareBreaks(stage).stage, stage);
});

test('the validator refuses bad placements and the game leaves them out', () => {
  const stage = { ...levels.STAGES[38], gates: [], barrels: [], obstacles: [] };
  const mid = stage.knights.find(k => k.isMidBoss), boss = stage.knights.find(k => k.isBoss && !k.isMidBoss);
  const at = (...breaks) => ({ ...stage, breaks });
  const bad = {
    'mid-boss': spec('collapse', 'left', mid.z - 40),
    'boss arena': spec('tilt', 'left', boss.z - 80),
    'opening run': spec('swing', 'left', 30),
    'length must be': { ...spec('split'), length: 90 },
  };
  for (const [reason, b] of Object.entries(bad)) {
    assert.match(rules.checkBreaks(at(b)).join(), new RegExp(reason));
    assert.equal(rules.prepareBreaks(at(b)).plans.length, 0);
  }
  assert.match(rules.checkBreaks(at(spec('tilt', 'left', 200), spec('tilt', 'left', 260))).join(), /too close/);
  assert.deepEqual(rules.checkBreaks(at(spec('tilt', 'left', 200), spec('split', 'left', 400))), []);
  assert.deepEqual(rules.checkBreaks(at(spec('collapse', 'left', mid.z + 30))), []);
  const colossus = { ...at(spec('tilt', 'left', 200)), colossus: { hp: 1, title: 'x', attacks: [{ z: 215, kind: 'smash', lane: 'left' }] } };
  assert.match(rules.checkBreaks(colossus).join(), /colossus/);
});

test('every break the campaign ships passes the validator', () => {
  for (const stage of levels.STAGES) assert.deepEqual(rules.checkBreaks(stage), [], `stage ${stage.id}`);
});
