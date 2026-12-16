import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dialogue } from '../dino-ride/dialogue.js'
import { levels } from '../dino-ride/levels.js'
import { hatchery, pets } from '../dino-ride/hatchery.js'
import { ride, popTime } from '../dino-ride/ride.js'

function store(t, initial) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map([['dino-ride:nest:v1', initial]])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  return values
}

test('Every destination has a different baby, and a three-tap hatch survives reloads', (t) => {
  const values = store(t)
  assert.deepEqual(
    pets.map((p) => p.id),
    levels.map((level) => level.id),
  )
  for (const k of ['skin', 'name', 'note', 'crest']) {
    assert.equal(new Set(pets.map((p) => p[k])).size, levels.length)
  }
  for (const [i, pet] of pets.entries()) {
    let nursery = hatchery()
    for (let n = 0; n < 3; n++) {
      assert.equal(nursery.taps(pet), n)
      nursery.select(pet)
      assert.equal(nursery.friend, pets[i - 1])
      nursery.tap(pet)
      nursery = hatchery()
    }
    assert.equal(nursery.friend, pet)
    nursery.tap(pet)
    assert.equal(nursery.taps(pet), 3)
  }
  hatchery().select(pets[2])
  assert.equal(hatchery().friend, pets[2])
  assert.deepEqual([...values.keys()], ['dino-ride:nest:v1'])
})

test('Unknown, interrupted and unwritable egg saves still allow hatching', (t) => {
  const storage = store(
    t,
    JSON.stringify({ taps: { bay: 4, peaks: -1, pond: 1.5, cave: 2, unknown: 3 }, friend: 'unknown' }),
  )
  const partial = hatchery()
  assert.equal(partial.friend, undefined)
  for (const p of pets) assert.equal(partial.taps(p), p.id === 'cave' ? 2 : 0)
  storage.set('dino-ride:nest:v1', '{')
  assert.ok(pets.every((p) => hatchery().taps(p) === 0))
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new Error('blocked')
    },
  })
  const nursery = hatchery()
  for (let i = 0; i < 3; i++) nursery.tap(pets[0])
  assert.equal(nursery.friend, pets[0])
})

test('Every route cycles through all twelve gags, using real reaction cues and public speech', () => {
  const openers = new Set()
  for (const level of levels) {
    const first = ['banana', 'glasses', 'rainbow', 'duck', 'chicken', 'hair', 'sundae', undefined, 'stinker', 'laugh', 'whee', 'again']
    const dad = dialogue(([cue], text, mode) => {
      assert.equal(mode, 'prank')
      assert.ok(text.length > 0)
      const prop = gags.at(-1)
      assert.equal(cue, gags.length <= first.length || prop === 7 ? first[prop] : 'dare')
    })
    const gags = []
    const game = ride((type, i) => {
      if (type === 'prank') {
        gags.push(i)
        dad.prank(i)
      }
    }, level)
    game.play()
    for (let i = 0; i <= first.length; i++) {
      game.prank()
      game.prank()
      game.step(0.35)
    }
    openers.add(gags[0])
    assert.equal(gags[0], gags.pop())
    assert.deepEqual(gags.sort((a, b) => a - b), [...first.keys()])
  }
  assert.equal(openers.size, 10)
})

test('The gum pop follows ride time and a different prank can cancel it', () => {
  let pops = 0
  const game = ride((event) => {
    if (event === 'gumPop') pops++
  }, levels[1])
  game.play()
  game.prank()
  game.step(popTime - 0.01)
  game.pause()
  game.step(20)
  assert.equal(pops, 0)
  game.play()
  game.step(0.02)
  game.step(6)
  assert.equal(pops, 1)
  game.pause()
  game.home()
  game.play()
  game.prank()
  game.step(0.45)
  game.prank()
  game.step(5)
  assert.equal(pops, 1)
})
