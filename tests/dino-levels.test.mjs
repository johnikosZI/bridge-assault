import assert from 'node:assert/strict'
import { test } from 'node:test'
import { challenge, levels, progress } from '../dino-ride/levels.js'
import { ride } from '../dino-ride/ride.js'

function waitForFriend(game) {
  const { level, index } = game.state
  game.step(level.cruise[index] + 0.01)
  game.step(2.26)
  game.step(90)
  assert.equal(game.state.phase, 'waiting')
}

function sayHello(game) {
  game.greet()
  game.greet()
  game.step(4.7)
  if (game.state.mode !== 'win') game.step(2.32)
}

test('All ten rides finish without bonuses and introduce the right friends in order', () => {
  assert.ok(levels.length >= 10)
  for (const key of ['id', 'name', 'activity']) {
    assert.equal(new Set(levels.map((level) => level[key])).size, levels.length)
  }
  const calls = []
  const game = ride((type, id) => {
    if (['arrive', 'hello', 'again'].includes(type)) calls.push([type, id])
  })
  for (const level of levels) {
    assert.deepEqual([...level.stops].sort(), [0, 1, 2])
    assert.equal(level.stops.length, level.cruise.length)
    game.play(level)
    for (const [i, id] of level.stops.entries()) {
      assert.equal(game.friend(), id)
      waitForFriend(game)
      sayHello(game)
      assert.equal(game.state.hugs, i + 1)
      assert.deepEqual(calls.splice(0), [
        ['arrive', id],
        ['hello', id],
        ['again', id],
      ])
    }
    assert.equal(game.state.mode, 'win')
    assert.deepEqual(game.state.stars, [false, false, false])
  }
})

test('Each activity awards one star per stop, survives pause and resets on replay', () => {
  for (const level of levels) {
    const earned = []
    const game = ride((type, i) => {
      if (type === 'collect') earned.push(i)
    }, level)
    game.play()
    for (let i = 0; i < level.stops.length; i++) {
      assert.deepEqual(game.state.hits, [])
      const { steps, targets } = challenge(level, i)
      waitForFriend(game)
      for (let n = 0; n < steps; n++) {
        const target = targets > 1 ? targets - n - 1 : 0
        game.pause()
        game.touch(target)
        game.bell()
        game.step(60)
        game.play(levels[0])
        assert.equal(game.state.level, level)
        assert.equal(game.state.hits.length, n)
        assert.equal(game.state.stars[i], false)
        game.touch(target)
        if (targets > 1) game.touch(target)
      }
      assert.equal(game.state.stars[i], true)
      game.touch(0)
      sayHello(game)
    }
    assert.deepEqual(earned, [0, 1, 2])
    assert.equal(game.state.mode, 'win')
    game.play()
    assert.equal(game.state.level, level)
    assert.deepEqual(game.state.stars, [false, false, false])
    assert.deepEqual(game.state.hits, [])
  }
})

test('Rainbow Castle rewards the bell, then a jump, then a prank using the regular controls', () => {
  const game = ride(
    () => {},
    levels.find((level) => level.id === 'castle'),
  )
  game.play()
  for (const [i, action] of ['bell', 'jump', 'prank'].entries()) {
    game[i === 0 ? 'jump' : 'bell']()
    assert.equal(game.state.stars[i], false)
    waitForFriend(game)
    game[action]()
    assert.equal(game.state.stars[i], true)
    sayHello(game)
  }
})

test('Progress remembers completed rides and best stars without touching the family voice', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  const storage = new Map([['dino-ride:voice:v1', 'unchanged']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  })
  const book = progress()
  book.remember(levels[1], 3)
  book.remember(levels[1], 1)
  book.remember(levels[2], 0)
  book.remember(levels[4])
  book.setPreference('muted', true)
  book.setPreference('trailer', false)
  book.setPreference('outfit', 'castle')
  const restored = progress()
  assert.equal(restored.current, levels[4])
  assert.deepEqual(restored.preferences, { muted: true, trailer: false, outfit: 'castle' })
  assert.deepEqual(
    [...restored.scores],
    [
      ['bay', 3],
      ['hills', 0],
    ],
  )
  assert.equal(storage.get('dino-ride:voice:v1'), 'unchanged')
  storage.set(
    'dino-ride:levels:v1',
    JSON.stringify({
      current: 'cave',
      scores: { cave: 2 },
      preferences: { muted: 'false', trailer: 0, outfit: 'missing' },
    }),
  )
  const migrated = progress()
  assert.deepEqual(migrated.preferences, { muted: false, trailer: true, outfit: null })
  assert.equal(migrated.scores.get('cave'), 2)
  storage.set('dino-ride:levels:v1', '{')
  assert.equal(progress().current, levels[0])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw Error('unavailable')
    },
  })
  const session = progress()
  session.remember(levels[7], 2)
  assert.equal(session.scores.get('sky'), 2)
})

test('Calling friends changes only this ride and each friend can be greeted once', () => {
  const route = [...levels[0].stops]
  const game = ride(() => {})
  game.play()
  game.call(2)
  assert.equal(game.state.phase, 'arrive')
  assert.equal(game.friend(), 2)
  game.step(2)
  game.call(2)
  game.call(2)
  assert.equal(game.state.hugs, 1)
  game.call(0)
  assert.deepEqual(game.state.order, [2, 0, 1])
  game.step(2)
  game.step(1.5)
  assert.equal(game.friend(), 0)
  game.call(2)
  assert.equal(game.state.phase, 'cruise')
  game.step(1.5)
  assert.equal(game.state.phase, 'arrive')
  game.step(2)
  game.pause()
  game.call(1)
  assert.equal(game.state.hugs, 1)
  game.play()
  sayHello(game)
  waitForFriend(game)
  sayHello(game)
  assert.equal(game.state.mode, 'win')
  assert.deepEqual(levels[0].stops, route)
  game.play()
  assert.deepEqual(game.state.order, route)
})

test('An earned star shortens the approach without skipping or timing out a greeting', () => {
  for (const level of levels) {
    const game = ride(() => {}, level)
    game.play()
    game.step(0.2)
    const { steps, targets } = challenge(level, 0)
    for (let i = 0; i < steps; i++) game.touch(i % targets)
    assert.equal(game.state.stars[0], true)
    assert.ok(game.state.travel < level.cruise[0])
    game.step(1.2)
    assert.equal(game.state.phase, 'arrive')
    game.step(2)
    game.step(100)
    assert.equal(game.state.phase, 'waiting')
    assert.equal(game.state.hugs, 0)
  }
})
