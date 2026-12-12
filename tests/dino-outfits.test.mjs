import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from 'three'
import { levels } from '../dino-ride/levels.js'
import { clothes, jacket, helmetCover, outfit } from '../dino-ride/outfits.js'
import { wardrobe } from '../dino-ride/hats.js'

test('Each destination fits both riders, reusing the current clothes until a level change', () => {
  for (const dad of [true, false]) {
    const kit = clothes(dad)
    const joint = new Group()
    const coat = kit.add(joint, jacket)
    const helmet = kit.add(joint, helmetCover)
    const colors = new Set()
    let disposed = 0
    for (const [i, { id }] of levels.entries()) {
      colors.add(outfit(id, dad).shirt)
      kit.wear(id)
      assert.equal(disposed, i * 2)
      for (const part of [coat, helmet]) {
        assert.equal(part.children.length, 1)
        const { geometry } = part.children[0]
        assert.ok(geometry.attributes.position.array.every(Number.isFinite))
        geometry.addEventListener('dispose', () => disposed++)
        kit.wear(id)
        assert.equal(part.children[0].geometry, geometry)
      }
    }
    assert.equal(colors.size, levels.length)
  }
})

test('A dinosaur outfit moves with the next friend and leaves no pieces behind', () => {
  const dress = wardrobe()
  const pals = [0, 1, 2].map(() => ({ head: new Group(), body: new Group() }))
  for (const level of levels) {
    const first = pals[level.stops[0]]
    dress(first, level.id)
    const shirt = first.body.children[0]
    const hat = first.head.children[0]
    assert.ok(shirt)
    assert.equal(Boolean(hat), level.id !== 'valley')
    for (const id of level.stops) {
      dress(pals[id], level.id)
      for (const pal of pals) {
        assert.deepEqual(pal.body.children, pal === pals[id] ? [shirt] : [])
        assert.deepEqual(pal.head.children, pal === pals[id] && hat ? [hat] : [])
      }
    }
  }
})
