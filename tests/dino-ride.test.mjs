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
  for (let i = 0; i < 4; i++) {
    assert.equal(loop.state.prank, (startPrank + i) % 4)
    advance(1)
    loop.prank()
  }
  advance(4)
  assert.equal(loop.state.prank, -1)
  loop.pause()
  loop.home()
  assert.equal(loop.state.mode, 'home')
})
