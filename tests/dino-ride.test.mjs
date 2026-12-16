import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ride } from '../dino-ride/ride.js'

test('Dino Ride waits for each friend, pauses safely and resets the first prank on replay', () => {
  const loop = ride(() => {})
  const advance = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) loop.step(1 / 60)
  }
  loop.play()
  advance(9)
  for (let n = 0; n < 3; n++) {
    assert.equal(loop.state.phase, 'waiting')
    advance(1000)
    assert.equal(loop.state.phase, 'waiting')
    loop.pause()
    const before = { ...loop.state }
    loop.prank()
    loop.greet()
    advance(1)
    assert.deepEqual(before, loop.state)
    loop.play()
    for (let i = 0; i < 7; i++) loop.greet()
    assert.equal(loop.state.hugs, n + 1)
    advance(4.5)
    loop.jump()
    loop.prank()
    if (n === 1) {
      assert.equal(loop.state.path, null)
      loop.choose(0)
    }
    advance(19.5)
    assert.equal(loop.state.prank, -1)
    assert.ok(loop.state.jumpAge >= 1)
  }
  assert.equal(loop.state.mode, 'win')
  loop.play()
  assert.equal(loop.state.hugs, 0)
  loop.prank()
  loop.prank()
  const startPrank = loop.state.prank
  assert.equal(startPrank, 0)
  for (const id of [0, 8, 1, 2]) {
    assert.equal(loop.state.prank, id)
    advance(1)
    loop.prank()
  }
  advance(4)
  assert.equal(loop.state.prank, -1)
  loop.pause()
  loop.home()
  assert.equal(loop.state.mode, 'home')
})

test('The green arrow and a route tap each start a full leg, even under rapid taps', async () => {
  const { levels, challenge } = await import('../dino-ride/levels.js')
  for (const level of levels) {
    for (const boost of [false, true]) {
      const game = ride(() => {}, level)
      game.play()
      game.step(10)
      game.step(2)
      for (const index of [1, 2]) {
        game.greet()
        game.step(3, false, true)
        if (index === 2) {
          game.choose(1)
          game.choose(0)
        } else {
          game.rideOn()
          game.rideOn()
        }
        assert.equal(game.state.phase, 'leave')
        game.step(0.8)
        assert.equal(game.state.phase, 'cruise')
        assert.equal(game.state.index, index)
        assert.equal(game.state.hugs, index)
        assert.equal(game.state.travel, level.cruise[index])
        if (index === 2) assert.equal(game.state.path, 1)
        const goal = challenge(level, index, game.state.path)
        let ticks = 0
        while (game.state.phase === 'cruise' && ticks < 800) {
          if (boost) {
            if (!game.state.made[index]) game.playToy(goal.kind)
            game.bell(false)
            game.jump(true)
          }
          game.step(1 / 60)
          ticks++
        }
        assert.equal(game.state.phase, 'arrive')
        assert.ok(ticks >= 480 && ticks <= 721)
        assert.ok(Math.abs(ticks / 60 - level.cruise[index] / (boost ? 1.25 : 1)) < 0.02)
        assert.equal(game.state.made[index], boost)
        game.step(2)
      }
    }
  }
})

test('A mid-bridge save resumes at the same spot and old saves start on solid ground', async () => {
  const { levels, readRide, checkpointFor } = await import('../dino-ride/levels.js')
  const { crossing } = await import('../dino-ride/crossing.js')
  const level = levels[0]
  const game = ride(() => {}, level)
  game.play()
  game.step(10)
  game.step(2)
  game.greet()
  game.rideOn()
  game.step(1)
  game.step(game.state.travel / 2)
  game.pause()
  const save = checkpointFor(game.state)
  game.step(40)
  assert.equal(game.state.age, save.cruiseAge)
  const restored = ride(() => {}, level, readRide(level, save))
  restored.play()
  assert.equal(restored.state.age, game.state.age)
  for (const [w, h] of [[7, 15], [19, 9]]) {
    const center = crossing(restored.state, w, h, false)
    assert.ok(center.lift > 0.4 && Math.abs(center.tilt) < 0.001)
    const calm = crossing(restored.state, w, h, true)
    assert.equal(calm.lift, 0)
    assert.equal(calm.tilt, 0)
    for (const age of [0, restored.state.travel]) {
      const bank = crossing({ ...restored.state, age }, w, h, false)
      assert.ok(bank.lift < 0.001 && Math.abs(bank.tilt) < 0.001)
    }
  }
  for (const cruiseAge of [undefined, NaN, -1, 'invalid']) {
    assert.equal(readRide(level, { ...save, cruiseAge }).age, 0)
  }
})

test('Three distinct bubbles or friends start the next leg once, even through a pause and more taps', () => {
  for (const peek of [false, true]) {
    const events = []
    const game = ride((event) => events.push(event))
    game.play()
    game.step(7)
    game.step(2)
    game.opening(peek)
    for (const i of [2, 0, 2, 0]) {
      game.reveal(i)
      if (!peek) game.playToy('planet')
      game.step(10, false, true)
      assert.equal(game.state.phase, 'hello')
    }
    game.reveal(1)
    if (peek) game.join()
    game.step(0.6, true, true)
    game.pause()
    game.step(99)
    assert.equal(game.state.phase, 'hello')
    game.play()
    for (let i = 0; i < 8; i++) {
      game.reveal(1)
      game.stay()
      game.prank()
      game.step(0.1, true, true)
    }
    assert.equal(game.state.phase, 'leave')
    game.step(0.8)
    assert.equal(game.state.index, 1)
    assert.equal(game.state.travel, 11)
    assert.equal(events.filter((e) => e === 'collect').length, 1)
    assert.equal(events.filter((e) => e === 'rideOn').length, 1)
  }
})

test('A finished shared activity still departs after a reload', async () => {
  const { levels, checkpointFor, readRide } = await import('../dino-ride/levels.js')
  const hills = levels.find((l) => l.id === 'hills')
  const game = ride(() => {}, hills)
  game.play()
  game.step(8)
  game.step(2)
  game.greet()
  game.touch(0)
  assert.equal(game.openingComplete(), false)
  game.finishTandem()
  const next = ride(() => {}, hills, readRide(hills, checkpointFor(game.state)))
  next.play()
  next.step(1.3, true, true)
  assert.equal(next.state.phase, 'leave')
  next.step(1)
  assert.equal(next.state.index, 1)
  assert.equal(next.openingComplete(), false)
})
