import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duet } from '../dino-ride/duet.js'

test('Dad plays a short phrase and each star waits through off-key play', () => {
  const d = duet()
  assert.equal(d.step(0), undefined)
  assert.equal(d.step(1.7), 2)
  assert.equal(d.step(1.7), undefined)
  assert.equal(d.step(2.3), 4)
  assert.equal(d.prompt(2.4), -1)
  assert.equal(d.prompt(3), 2)
  assert.equal(d.played, false)
  d.press(2, 3)
  assert.equal(d.prompt(3.6), 4)
  d.press(1, 3.61)
  assert.equal(d.prompt(4.2), 4)
  d.press(4, 4.2)
  assert.equal(d.cheer, 4.2)
  assert.equal(d.played, true)
  assert.deepEqual([d.step(5.2), d.step(5.8), d.step(6.4)], [2, 1, 4])
  assert.equal(d.prompt(7), 3)
})
test('Free play cuts in at once, echoes the last four valid notes and resets on a new ride', () => {
  const d = duet()
  for (const i of [0, 2, 2, 3, 5, 6]) d.press(i, 0.4)
  assert.deepEqual(
    [1.3, 1.9, 2.5, 3.1].map((t) => d.step(t)),
    [2, 2, 3, 5],
  )
  assert.equal(d.key(3.3), 5)
  assert.equal(d.key(3.7), -1)
  assert.equal(duet().played, false)
})
