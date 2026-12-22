import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Group } from 'three';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine: g, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const { GraveToll, lanternLane, tollWarning, GRAVE_RADIUS } = await load('/src/game/graveToll.ts');
const { getLaneLayout } = await load('/src/game/models.ts');
const DT = 1 / 60;

test('every toll gives fair warning and a lit lane within reach of either rail', () => {
  // Slowest steering in the game, 2 lanes and 3
  for (const [count, speed] of [[2, 10.5], [3, 13.5]]) {
    const { laneXs, clampX } = getLaneLayout(count);
    for (const contract of [false, true]) {
      for (let start = -clampX; start <= clampX; start += 0.25) {
        const toll = new GraveToll();
        const total = toll.begin(contract);
        let x = start, sounded = 0, open = [], due = Infinity, time = 0, target;
        while (time < total) {
          const next = toll.step(DT, laneXs, x, 0);
          if (next) {
            sounded++;
            assert.ok(next.warning >= 1.2);
            assert.equal(next.graves.length, count - 1);
            assert.ok(!next.graves.includes(next.safeX));
            // Standing still is never safe, and the whole lit lane is
            assert.ok(next.graves.some(lane => Math.abs(lane - x) <= GRAVE_RADIUS + 0.001) || Math.abs(next.safeX - x) > 0.5);
            assert.ok(next.graves.every(lane => Math.abs(lane - next.safeX) > GRAVE_RADIUS));
            const walk = Math.abs(next.safeX - x) / speed;
            assert.ok(walk < next.warning * 0.5, `${walk}`);
            open = [...next.graves];
            due = time + next.warning;
            target = next.safeX;
          }
          if (target !== undefined) x += Math.sign(target - x) * Math.min(Math.abs(target - x), speed * DT);
          time += DT;
          if (time >= due) {
            assert.ok(open.every(lane => Math.abs(lane - x) > GRAVE_RADIUS));
            due = Infinity;
          }
        }
        assert.equal(sounded, contract ? 3 : 2);
        assert.equal(due, Infinity, 'the King recovers only after the last grave');
        assert.equal(toll.light.visible, false);
      }
    }
  }
});

test('the lantern always moves to a neighbouring lane', () => {
  for (const lanes of [[-2.15, 2.15], [-3.8, 0, 3.8]]) {
    for (let x = -4.85; x <= 4.85; x += 0.05) for (const n of [0, 1, 2]) {
      const own = lanes.reduce((best, lane, i) => Math.abs(lane - x) < Math.abs(lanes[best] - x) ? i : best, 0);
      assert.equal(Math.abs(lanternLane(lanes, x, n) - own), 1);
    }
  }
});

test('the light and the graves hold together while the clock stands still', () => {
  const toll = new GraveToll();
  toll.begin(false);
  while (!toll.step(DT, [-3.8, 0, 3.8], 0, 0));
  for (let i = 0; i < 20; i++) toll.step(DT, [-3.8, 0, 3.8], 0, 0);
  const held = toll.light.scale.x;
  for (let i = 0; i < 600; i++) assert.equal(toll.step(0, [-3.8, 0, 3.8], 0, 0), null);
  assert.equal(toll.light.scale.x, held);
  assert.equal(toll.light.visible, true);
  toll.hide();
  assert.equal(toll.light.visible, false);
});

test('the Hollow King tolls in the real fight, then stands exposed', () => {
  g.save.tutorialCompleted = true;
  g.handleDefeat = () => {};
  g.loadStage(42, true);
  const step = () => {
    g.squadCount = 400;
    if (g.perkDraft) g.pickPerk(g.perkDraft[0].id);
    for (const k of g.knights) k.hp = k.isBoss && !k.isMidBoss ? k.maxHp : Math.min(k.hp, 1);
    g.stepFrame(DT);
  };
  const king = () => g.knights.find(k => k.isBoss && !k.isMidBoss);
  let n = 0;
  while (king()?.bossState !== 'special' && n++ < 60 * 400) step();
  assert.equal(king()?.bossState, 'special');
  assert.equal(king().signatureBiome, 'hollow');
  const graves = new Set();
  let losses = 0;
  const lose = g.loseTroops;
  g.loseTroops = function (...args) { if (args[2] === 'mortar') losses++; return lose.apply(this, args); };
  while (king().bossState === 'special' && n++ < 60 * 420) {
    for (const h of g.hazards) if (h.style === 'grave') graves.add(h);
    if (g.graveToll.light.visible) g.targetX = g.graveToll.light.position.x;
    step();
  }
  assert.equal(king().bossState, 'vulnerable');
  assert.equal(graves.size, 2 * (g.layout.laneCount - 1));
  assert.ok([...graves].every(h => h.duration === tollWarning(false) && h.state === 'done'));
  assert.equal(losses, 0, 'following the lantern is always safe');
  g.loseTroops = lose;
  g.loadStage(1, true);
  assert.equal(g.graveToll.light.visible, false);
});

test('the march is one opaque draw per span, clear of the road, and mends itself', async () => {
  const { buildSpan, SPAN_LENGTH } = await load('/src/game/art/spans.ts');
  const { Battlefield } = await load('/src/game/art/battlefield.ts');
  const field = new Battlefield();
  for (const edge of [4.5, 6.3]) for (let index = 0; index < 7; index++) {
    const span = buildSpan('hollow', edge, index, SPAN_LENGTH, false);
    assert.equal(span.children.length, 1);
    const [mesh] = span.children;
    const { position } = mesh.geometry.attributes;
    assert.ok(position.count / 3 < 6000, `${position.count / 3}`);
    for (let i = 0; i < position.count; i++) assert.ok(Math.abs(position.getX(i)) >= edge - 0.27);
    const original = position.array.slice();
    span.position.z = -23;
    field.strike([span], edge, 0, -25, true);
    for (let i = 0; i < 125; i++) field.update(DT, 0, 'hollow', [span]);
    assert.ok(position.array.every(Number.isFinite));
    span.reset();
    assert.deepEqual(position.array, original);
  }
});

test('the ghosts are a single draw and never stand over the road', async () => {
  const { haunt } = await load('/src/game/art/hollow.ts');
  const clock = { elapsed: { value: 0 }, travel: { value: 0 }, strength: { value: 1 } };
  const ghosts = haunt(6.3, clock, 10);
  const seat = ghosts.geometry.getAttribute('seat');
  // 0.9 m of drift, and at most 1.3 times the sheet's 0.62 m, plus its trailing hem
  for (let i = 0; i < seat.count; i++) assert.ok(Math.abs(seat.getX(i)) - 0.9 - 1.3 > 6.3 - 0.27);
  assert.equal(ghosts.material.uniforms.strength, clock.strength);
});

test('the King loses his plates, and his coffin shuts on him', async () => {
  const { Legend } = await load('/src/game/art/legend.ts');
  const { Downfall } = await load('/src/game/art/downfall.ts');
  for (const commander of [true, false]) {
    const torso = new Group();
    const legend = new Legend(torso, 'hollow', commander);
    const [left, right, core] = torso.children[0].children.slice(-3);
    assert.deepEqual([left.visible, right.visible, core.visible], [true, true, false]);
    for (let i = 0; i < 65; i++) legend.update(DT, 0.1, i * DT);
    assert.deepEqual([left.visible, right.visible, core.visible], [false, false, true]);
  }
  const root = new Group(), body = new Group();
  root.add(body);
  const art = new Downfall('hollow', root, body, 1.6);
  const [, coffin, lid] = root.children;
  art.update(0.45, false);
  assert.ok(coffin.visible && body.visible);
  art.update(0.74, false);
  assert.ok(lid.visible && !body.visible && Math.abs(lid.position.x) < 0.01);
  art.update(1, false);
  assert.ok(coffin.position.y < -8 && lid.position.y < -8);
  const pose = p => { art.update(p, true); return root.children.map(o => [o.visible, ...o.position, ...o.scale]); };
  assert.deepEqual(pose(0.05), pose(0.95));
});

test('the baked score loops without a click and sits below full scale', async () => {
  const { bakeHollowCue, bakeToll } = await load('/src/game/hollowScore.ts');
  for (const cue of ['march', 'boss']) {
    const bake = bakeHollowCue(cue);
    let step, slices = 0;
    while (!(step = bake.next()).done) slices++;
    const samples = step.value;
    let peak = 0, jump = 0;
    for (let i = 0; i < samples.length; i++) {
      peak = Math.max(peak, Math.abs(samples[i]));
      if (i) jump = Math.max(jump, Math.abs(samples[i] - samples[i - 1]));
    }
    assert.ok(samples.every(Number.isFinite));
    assert.ok(slices > 80);
    assert.ok(peak > 0.3 && peak < 0.98, `${cue} peak ${peak}`);
    assert.ok(Math.abs(samples[0] - samples.at(-1)) <= jump, `${cue} seam`);
  }
  const toll = bakeToll();
  assert.ok(toll.every(v => Math.abs(v) < 0.98));
  assert.ok(Math.abs(toll.at(-1)) < 0.001);
});
