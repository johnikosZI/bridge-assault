import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels, checkpointFor, readRide } from '../dino-ride/levels.js'
import { ride } from '../dino-ride/ride.js'
import { playChristmas, readChristmas, visit } from '../dino-ride/christmas.js'

const peaks = levels[3]
const start = (saved) => {
  const game = ride(() => {}, peaks, readRide(peaks, saved))
  game.play()
  return game
}
function wait(game) {
  game.step(15)
  game.step(2)
  assert.equal(game.state.phase, 'waiting')
}
function row(game, scene) {
  const { state } = game
  assert.deepEqual(visit(state), { scene, hits: 0 })
  const phase = state.phase
  game.step(90, false, false, true)
  assert.equal(state.phase, phase)
  assert.equal(state.mode, 'ride')
  assert.equal(playChristmas(state, scene, 2), 2)
  assert.equal(playChristmas(state, scene, 2), 0)
  assert.equal(playChristmas(state, scene, 2), 1)
  assert.equal(playChristmas(state, scene, 2), false)
}

test('The Christmas ride waits at all three stops, then launches once on either route', () => {
  for (const route of [0, 1]) {
    const game = start()
    const { state } = game
    assert.equal(state.level.id, 'peaks')
    assert.equal(visit(state), null)
    wait(game)
    game.greet()
    assert.equal(visit(state), null)
    for (let i = 0; i < 3; i++) game.touch(0)
    row(game, 0)
    row(game, 1)
    assert.equal(visit(state), null)
    game.step(2)
    game.step(1)
    assert.equal(state.index, 1)
    assert.equal(state.christmas, 0)
    wait(game)
    if (route) game.greet()
    else for (const i of [1, 0, 2]) game.touch(i)
    row(game, 2)
    row(game, 3)
    game.choose(route)
    game.choose(1 - route)
    game.step(1)
    assert.equal(state.path, route)
    wait(game)
    for (const i of [2, 0, 1]) game.touch(route ? i : 0)
    game.step(2)
    row(game, 4)
    row(game, 5)
    assert.deepEqual(visit(state), { scene: 6, hits: 0 })
    assert.equal(playChristmas(state, 6, 0), 0)
    assert.equal(playChristmas(state, 6, 0), false)
    assert.equal(visit(state), null)
    game.step(1)
    assert.equal(state.mode, 'win')
    assert.deepEqual(state.made, [true, true, true])
    game.play()
    assert.equal(state.christmas, 0)
  }
})

test('A half-decorated tree survives pause and reload, including after peekaboo', () => {
  const game = start()
  wait(game)
  game.opening(true)
  game.reveal(2)
  game.reveal(0)
  assert.equal(visit(game.state), null)
  game.reveal(1)
  playChristmas(game.state, 0, 1)
  game.pause()
  assert.equal(playChristmas(game.state, 0, 0), false)
  const saved = checkpointFor(game.state)
  const restored = start(saved)
  assert.deepEqual(visit(restored.state), { scene: 0, hits: 2 })
  playChristmas(restored.state, 0, 2)
  playChristmas(restored.state, 0, 0)
  playChristmas(restored.state, 1, 2)
  const next = start(checkpointFor(restored.state))
  assert.deepEqual(visit(next.state), { scene: 1, hits: 4 })
  for (const bits of [undefined, -1, 0.5, '7', 8, 61, 127, 128]) assert.equal(readChristmas(bits, 0), 0)
  delete saved.christmas
  assert.deepEqual(visit(start(saved).state), { scene: 0, hits: 0 })
  assert.equal(visit({ ...next.state, level: levels[0] }), null)
})
