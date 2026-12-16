import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  costs,
  jump,
  lap,
  monsters,
  newRide,
  readSave,
  roll,
  steering,
  step,
  tracks,
} from '../monster-jam/game.js';

function play(ride, seconds, overrides = {}) {
  const events = [];
  const input = { auto: true, turn: 0, ...overrides };
  const emit = (name, item) => events.push(item?.kind ?? name);
  for (let i = 0; i < seconds * 120; i++) step(ride, 1 / 120, input, emit);
  return events;
}

test('hands-off drivers smash things, catch air, unlock monsters and keep driving on every track', () => {
  assert.equal(tracks.length, 4);
  for (let i = 0; i < tracks.length; i++) {
    const ride = newRide(i);
    const events = play(ride, 37);
    assert.ok(ride.distance >= lap);
    assert.equal(events.filter((e) => e === 'lap').length, 1);
    assert.ok(events.some((e) => tracks[i].props.includes(e)));
    assert.ok(events.includes('ramp'));
    assert.equal(events.filter((e) => e === 'land').length, tracks[i].ramps.length);
    assert.ok(events.filter((e) => e !== 'ramp').length >= costs[1]);
    const more = play(ride, 180);
    assert.ok(more.filter((e) => e !== 'ramp').length >= costs.at(-1));
  }
});

test('manual gas, steering, braking, repeated jumps and low gravity', () => {
  const ride = newRide(0);
  play(ride, 1, { auto: false });
  assert.equal(ride.distance, 0);
  play(ride, 1, { auto: false, gas: true, turn: -1 });
  assert.equal(ride.x, -0.91);
  play(ride, 2, { auto: false, gas: true, turn: 1 });
  assert.equal(ride.x, 0.91);
  play(ride, 1, { brake: true, gas: true });
  assert.ok(ride.speed < 0.02);
  const moon = newRide(3);
  for (const r of [ride, moon]) {
    assert.ok(jump(r));
    assert.ok(!jump(r));
    play(r, 0.8, { auto: false });
  }
  assert.equal(ride.height, 0);
  assert.ok(moon.height > 0);
  assert.deepEqual(play(moon, 2, { auto: false }), ['land']);
});

test('steering respects both landscape directions, portrait, the dead zone and vertical poses', () => {
  assert.equal(steering(roll(30, 0, 0)), 0);
  assert.ok(Math.abs(steering(roll(0, 2, 0))) === 0);
  assert.equal(steering(roll(0, 30, 0)), 1);
  assert.equal(steering(roll(30, 0, 90)), 1);
  assert.equal(steering(roll(-30, 0, 270)), 1);
  assert.equal(steering(roll(-30, 0, -90)), 1);
  assert.equal(steering(roll(0, 30, 180)), -1);
  assert.ok(Math.abs(roll(89, 90, 0) - roll(91, -90, 0)) < 0.0001);
});

test('garage progress survives reload, gates skins and handles invalid saves', () => {
  assert.ok(monsters.length >= 6);
  assert.deepEqual(readSave('broken'), readSave(null));
  assert.deepEqual(readSave('{"stars":-1,"track":5,"paint":99,"body":null,"monster":5}'), readSave(null));
  for (let i = 1; i < monsters.length; i++) {
    assert.equal(readSave(JSON.stringify({ stars: costs[i] - 1, monster: i })).monster, 0);
    const data = {
      ...readSave(null),
      stars: costs[i],
      monster: i,
      paint: 9,
      wheel: 3,
      body: 2,
      track: 2,
      muted: true,
    };
    assert.deepEqual(readSave(JSON.stringify(data)), data);
  }
});
