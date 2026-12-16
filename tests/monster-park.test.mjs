import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRide, readSave, costs } from '../monster-jam/game.js';
import { activate, drivePark, launch, playground, radius, tease } from '../monster-jam/park.js';
import { poke } from '../monster-jam/pranks.js';

function play(chase = false, stars = 0) {
  const ride = newRide(0);
  const p = (ride.park = playground(chase, readSave(JSON.stringify({ stars }))));
  const log = [];
  const emit = (name, item) => log.push([name, item?.kind ?? item]);
  function run(seconds, turn = 0, auto = true) {
    for (let i = 0; i < seconds * 120; i++) {
      drivePark(ride, 1 / 120, { turn, auto }, emit);
      ride.powerTime = Math.max(0, ride.powerTime - 1 / 120);
      ride.jokeTime = Math.max(0, ride.jokeTime - 1 / 120);
    }
  }
  return { p, ride, run, log, emit };
}

test('park starts clear, then crushes the lineup, flips, lands, knocks down blocks and rebuilds', () => {
  const { p, ride, run, log } = play();
  run(0.2);
  assert.equal(log.length, 0);
  run(3.7);
  assert.deepEqual(log.slice(0, 6), [
    ['crush', 'car'],
    ['crush', 'car'],
    ['crush', 'car'],
    ['ramp', undefined],
    ['land', 1],
    ['crush', 'blocks'],
  ]);
  assert.ok(p.toys[0].cooldown > 0);
  run(5);
  assert.equal(p.toys[0].cooldown, 0);
  assert.ok(launch(ride, 18));
  assert.equal(p.trick, 2);
  assert.equal(launch(ride), false);
  run(2.2);
  assert.ok(log.some(([event, trick]) => event === 'land' && trick === 2));
});

test('catch the next locked monster only after three wheel recoveries, even with repeated taps', () => {
  for (const stars of [0, 4, 12, 24, 40, 60]) {
    const { p, run, log } = play(true, stars);
    if (stars < 60) assert.equal(p.rival.monster, costs.indexOf(stars) + 1);
    run(3);
    assert.equal(p.rival.wheels, 0);
    for (let i = 0; i < 30; i++) tease(p);
    run(4);
    assert.equal(p.rival.wheels, 1);
    for (let i = 0; i < 24; i++) {
      tease(p);
      run(0.6);
    }
    assert.equal(p.rival.wheels, 3);
    assert.ok(p.rival.caught);
    assert.equal(log.filter(([event]) => event === 'wheel').length, 2);
    assert.equal(log.filter(([event]) => event === 'friend').length, 1);
    assert.ok(Math.hypot(p.x - p.rival.x, p.z - p.rival.z) < 8);
  }
});

test('powers, mud, wash and auto steering never strand the truck', () => {
  const { p, ride, run, emit, log } = play();
  function go(kind) {
    const toy = p.toys.find((t) => t.kind === kind);
    p.x = toy.x;
    p.z = toy.z;
    run(0.1, 0, false);
  }
  go('mud');
  assert.ok(p.dirt);
  go('wash');
  assert.ok(p.wash);
  assert.equal(p.dirt, 0);
  go('spring');
  assert.ok(ride.height > 0);
  run(2);
  for (let i = 0; i < 6; i++) {
    activate(ride, i, emit);
    assert.equal(ride.power, i);
    run(0.6, 0);
    if (i === 2) assert.ok(ride.height > 2.9);
    if (i === 3) assert.equal(p.dirt, 0);
    run(5, i % 2 ? 1 : -1);
    assert.ok(Math.hypot(p.x, p.z) <= radius + 0.001);
    assert.ok(ride.height >= 0);
    assert.ok(p.debris.length <= 96);
  }
  assert.ok(log.some(([event]) => event === 'spring'));
});

test('nose and belly hit regions follow the visible truck', () => {
  const pos = { x: 190, y: 500, width: 340 };
  assert.equal(poke(pos, 190, 375), 'sneeze');
  assert.equal(poke(pos, 190, 465), 'laugh');
  assert.equal(poke(pos, 190, 311), 'roar');
  assert.equal(poke(pos, 190, 120), undefined);
  assert.equal(poke({ ...pos, nose: { x: 222, y: 280 } }, 222, 280), 'sneeze');
});
