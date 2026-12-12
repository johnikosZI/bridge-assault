import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from 'three'
import { tricks } from '../dino-ride/tricks.js'

function band(reduced = false) {
  const pals = Array.from({ length: 3 }, () => ({
    head: new Group(),
    body: new Group(),
    feet: [new Group(), new Group()],
  }))
  const heard = []
  const audio = Object.fromEntries(
    ['drum', 'twinkle', 'chirp', 'prize', 'pop'].map((key) => [key, () => heard.push(key)]),
  )
  const acts = tricks(pals, audio, { matches: reduced })
  return { acts, heard }
}

test('Each friend plays a different trick and responds to a tap on the prop only while visible', () => {
  const { acts, heard } = band()
  for (const [i, sound] of ['drum', 'twinkle', 'chirp'].entries()) {
    acts.start(i)
    let lift = 0
    for (let n = 0; n < 10; n++) {
      lift = Math.max(lift, acts.step(0.05))
      acts.pose(i)
    }
    assert.equal(lift > 0, i === 0)
    assert.deepEqual(heard.splice(0), [sound])
    const project = () => [140, 200]
    assert.equal(acts.touch(310, 340, 60, project), false)
    assert.equal(acts.touch(136, 209, 60, project), true)
    assert.deepEqual(heard.splice(0), [['drum', 'prize', 'pop'][i]])
    acts.step(2.2)
    assert.equal(acts.touch(136, 209, 60, project), false)
  }
})

test('Rapid bells allow a stomp to land, and reduced motion keeps the bikes still', () => {
  const { acts, heard } = band(true)
  for (let n = 0; n < 8; n++) {
    acts.start(0, 'bell')
    assert.equal(acts.step(0.05), 0)
    acts.pose(0)
  }
  assert.deepEqual(heard, ['drum'])
  acts.clear()
  assert.equal(acts.step(1), 0)
  assert.equal(
    acts.touch(0, 0, 40, () => [0, 0]),
    false,
  )
})
