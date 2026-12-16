import assert from 'node:assert/strict'
import { test } from 'node:test'
import { challenge, levels, progress } from '../dino-ride/levels.js'
import { ride } from '../dino-ride/ride.js'

function waitForFriend(game) {
  const { level, index } = game.state
  if (game.state.phase === 'cruise') game.step(level.cruise[index] + 0.01)
  if (game.state.phase === 'arrive') game.step(2.26)
  if (!game.openingComplete() && (index !== 2 || !game.state.made[2])) game.step(90)
  assert.equal(game.state.phase, 'waiting')
}

function sayHello(game) {
  game.greet()
  game.greet()
  if (game.awaitingChoice()) game.call(game.state.order[2])
  game.step(4.7)
  if (game.state.mode !== 'win') game.step(2.32)
}

test('Tapping Dad or his wheel before the first activity cannot collect a hidden prize', () => {
  for (const [id, action] of [
    ['candy', 'prank'],
    ['hills', 'bell'],
  ]) {
    const events = []
    const game = ride(
      (type) => events.push(type),
      levels.find((level) => level.id === id),
    )
    game.play()
    game[action](false)
    assert.ok(events.includes(action))
    assert.equal(game.state.made[0], false)
    waitForFriend(game)
    game.greet()
    game.touch(0)
    assert.equal(game.state.made[0], true)
  }
})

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
    assert.deepEqual(game.state.made, [false, false, false])
  }
})

test('Each activity awards one sticker per stop, survives pause and resets on replay', () => {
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
        assert.equal(game.state.made[i], false)
        game.touch(target)
        if (targets > 1) game.touch(target)
      }
      assert.equal(game.state.made[i], true)
      game.touch(0)
      sayHello(game)
    }
    assert.deepEqual(earned, [0, 1, 2])
    assert.equal(game.state.mode, 'win')
    game.play()
    assert.equal(game.state.level, level)
    assert.deepEqual(game.state.made, [false, false, false])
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
    assert.equal(game.state.made[i], false)
    waitForFriend(game)
    game[action]()
    assert.equal(game.state.made[i], true)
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
  assert.equal(book.preferences.extraButtons, false)
  book.setPreference('extraButtons', true)
  const restored = progress()
  assert.equal(restored.current, levels[4])
  assert.deepEqual(restored.preferences, {
    muted: true,
    trailer: false,
    outfit: 'castle',
    extraButtons: true,
  })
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
      preferences: { muted: 'false', trailer: 0, outfit: 'missing', extraButtons: 'true' },
    }),
  )
  const migrated = progress()
  assert.deepEqual(migrated.preferences, { muted: false, trailer: true, outfit: null, extraButtons: false })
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

test('Completing three pieces on the approach keeps the road and greets the first friend automatically', () => {
  for (const level of levels) {
    const game = ride(() => {}, level)
    game.play()
    game.step(0.2)
    const { steps, targets } = challenge(level, 0)
    for (let i = 0; i < steps; i++) game.touch(i % targets)
    assert.equal(game.state.made[0], true)
    assert.equal(game.state.travel, level.cruise[0])
    game.step(1.2)
    assert.equal(game.state.phase, 'cruise')
    game.step(level.cruise[0])
    assert.equal(game.state.phase, 'arrive')
    game.step(2)
    game.step(0.5)
    if (steps === 3) {
      assert.equal(game.state.phase, 'hello')
      assert.equal(game.state.hugs, 1)
      game.step(2.5, true, true)
      assert.equal(game.state.phase, 'leave')
    } else {
      game.step(100)
      assert.equal(game.state.phase, 'waiting')
      assert.equal(game.state.hugs, 0)
    }
  }
})

test('Bell and jumps boost pedalling, and each bell can call another Honey Hills bee', () => {
  const game = ride(() => {}, levels[2])
  game.play()
  game.bell()
  assert.equal(game.state.made[0], true)
  waitForFriend(game)
  sayHello(game)
  const original = game.state.travel
  game.jump()
  game.step(0.1)
  assert.ok(game.state.age > 0.1)
  game.bell()
  game.step(0.1)
  assert.ok(game.state.age > 0.2 && game.state.age <= 0.25)
  assert.equal(game.state.travel, original)
  assert.deepEqual(game.state.hits, [])
  waitForFriend(game)
  sayHello(game)
  game.touch(1)
  game.bell()
  game.bell()
  assert.deepEqual(game.state.hits, [1, 0, 2])
  game.step(10)
  game.step(10)
  game.step(1)
  game.bell()
  game.bell()
  assert.equal(game.state.phase, 'waiting')
  assert.equal(game.state.hugs, 2)
  game.bell()
  assert.equal(game.state.phase, 'hello')
  for (let i = 0; i < 30; i++) game.bell()
  assert.equal(game.state.hugs, 3)
})

test('An interruption restores a changed route, stars and a partially finished toy', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  let data
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem: (_, v) => {
        data = v
      },
    },
  })
  const book = progress()
  book.remember(levels[1])
  const game = ride(() => {}, book.current)
  game.play()
  game.call(0)
  game.touch(0)
  game.touch(1)
  game.touch(2)
  waitForFriend(game)
  sayHello(game)
  game.touch(2)
  book.saveRide(game.state)
  const restored = progress()
  const next = ride(() => {}, restored.current, restored.checkpoint)
  next.play()
  assert.equal(next.state.hugs, 1)
  assert.deepEqual(next.state.order, game.state.order)
  assert.deepEqual(next.state.made, [true, false, false])
  assert.deepEqual(next.state.hits, [2])
  next.touch(0)
  next.touch(1)
  assert.equal(next.state.made[1], true)
  next.call(1)
  waitForFriend(next)
  next.greet()
  restored.saveRide(next.state)
  const third = ride(() => {}, restored.current, progress().checkpoint)
  third.play()
  assert.equal(third.state.hugs, 2)
  assert.equal(third.state.phase, 'hello')
  third.greet()
  assert.equal(third.awaitingChoice(), true)
  third.choose(0)
  third.step(4.7)
  restored.saveRide(third.state)
  const last = ride(() => {}, restored.current, progress().checkpoint)
  last.play()
  assert.equal(last.state.hugs, 2)
  assert.equal(last.state.index, 2)
  waitForFriend(last)
  sayHello(last)
  assert.equal(last.state.mode, 'win')
  const saved = JSON.parse(data)
  for (const bad of [
    { index: 3 },
    { order: [1, 2, 2] },
    { made: [true, true, true] },
    { hits: [8] },
    { phase: 'win' },
    { level: 'pond' },
  ]) {
    data = JSON.stringify({ ...saved, checkpoint: { ...saved.checkpoint, ...bad } })
    assert.equal(progress().checkpoint, null)
  }
  restored.remember(restored.current, 2)
  assert.equal(progress().checkpoint, null)
  assert.equal(progress().scores.get('bay'), 2)
})

test('Matching toys, including the big rocket and the cave gems, count toward a single shared goal', () => {
  for (const level of levels) {
    const events = []
    const game = ride((type, id) => {
      if (type === 'collect' || type === 'encore') events.push([type, id])
    }, level)
    game.play()
    for (let i = 0; i < 3; i++) {
      waitForFriend(game)
      const { kind, steps, targets } = challenge(level, i)
      game.playToy('other')
      assert.deepEqual(game.state.hits, [])
      if (targets > 1) game.touch(1)
      for (let j = game.state.hits.length; j < steps; j++) {
        game.playToy(kind)
        assert.equal(game.state.hits.length, j + 1)
      }
      assert.equal(game.state.made[i], true)
      game.playToy(kind)
      assert.deepEqual(events.splice(0), [['collect', i]])
      sayHello(game)
    }
    assert.equal(game.state.mode, 'win')
    for (const id of level.stops) game.call(id)
    assert.deepEqual(
      events,
      level.stops.map((id) => ['encore', id]),
    )
    assert.equal(game.state.mode, 'win')
    assert.equal(game.state.hugs, 3)
  }
})

test('Home keeps an unfinished ride and Restart is an explicit fresh start', () => {
  const game = ride(() => {})
  game.play(levels[1])
  game.call(0)
  waitForFriend(game)
  sayHello(game)
  game.touch(1)
  game.pause()
  game.home()
  assert.equal(game.continuing, true)
  game.play()
  assert.equal(game.state.index, 1)
  assert.equal(game.state.hugs, 1)
  assert.equal(game.state.order[0], 0)
  assert.deepEqual(game.state.hits, [1])
  game.pause()
  game.restart()
  assert.equal(game.state.level, levels[1])
  assert.equal(game.state.mode, 'ride')
  assert.equal(game.state.hugs, 0)
  assert.deepEqual(game.state.hits, [])
})

test('Each bike shortcut completes its own activity without awarding duplicate stickers', () => {
  for (const level of levels) {
    const events = []
    const game = ride((type, id) => {
      if (type === 'collect') events.push(id)
    }, level)
    game.play()
    for (let i = 0; i < 3; i++) {
      const { helper, steps, targets } = challenge(level, i)
      for (let n = 0; n < steps; n++) {
        if (helper) game[helper]()
        else game.touch(n % targets)
        game.step(0.86)
      }
      assert.equal(game.state.made[i], true, level.name + ' ' + i)
      waitForFriend(game)
      sayHello(game)
    }
    assert.deepEqual(events, [0, 1, 2])
    game.call(2)
    game.play()
    assert.equal(game.friend(), 2)
    assert.equal(new Set(game.state.order).size, 3)
  }
})

test('Switching places keeps every unfinished ride, including the previous single-checkpoint format', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() =>
    previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage,
  )
  let data
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem: (_, value) => {
        data = value
      },
    },
  })
  const cave = levels[8],
    canyon = levels[5]
  const game = ride(() => {}, cave)
  const book = progress()
  book.remember(cave)
  game.play()
  waitForFriend(game)
  sayHello(game)
  game.touch(0)
  book.saveRide(game.state)
  const { current, checkpoint } = JSON.parse(data)
  data = JSON.stringify({ current, checkpoint })
  const migrated = progress()
  migrated.remember(canyon)
  assert.equal(migrated.checkpoint, null)
  assert.equal(migrated.resume(cave).hugs, 1)
  const second = ride(() => {}, canyon)
  second.play()
  second.call(2)
  migrated.saveRide(second.state)
  migrated.remember(cave)
  const restored = progress()
  assert.deepEqual(restored.checkpoint.hits, [0])
  assert.equal(restored.resume(canyon).order[0], 2)
  restored.remember(cave, 3)
  assert.equal(progress().resume(cave), null)
  assert.equal(progress().resume(canyon).order[0], 2)
})

test('Plain road taps only bounce, and joining a demonstration earns a single sticker', () => {
  for (const level of levels) {
    const prizes = []
    const game = ride((type, i) => {
      if (type === 'collect') prizes.push(i)
    }, level)
    game.play()
    for (let i = 0; i < 3; i++) {
      waitForFriend(game)
      for (let n = 0; n < 7; n++) {
        game.jump(true)
        game.step(0.8)
      }
      assert.equal(game.state.hugs, i)
      assert.equal(game.state.hits.length, 0)
      assert.equal(game.join(), false)
      game.greet()
      assert.equal(game.join(), true)
      assert.equal(game.join(), false)
      assert.equal(game.state.hits.length, challenge(level, i).steps)
      sayHello(game)
    }
    assert.deepEqual(prizes, [0, 1, 2])
    assert.equal(game.join(), false)
  }
})

test('The bell works on the toy before starting an exchange with a waiting friend', () => {
  const game = ride(() => {}, levels[1])
  game.play()
  waitForFriend(game)
  for (let i = 0; i < 3; i++) game.bell()
  assert.equal(game.state.made[0], true)
  assert.equal(game.state.hugs, 0)
  for (let i = 0; i < 3; i++) game.bell()
  assert.equal(game.state.hugs, 1)
})

test('Each of the 30 sticker pictures unlocks its own playground', async () => {
  const { games } = await import('../dino-ride/playground.js')
  const { drawings } = await import('../dino-ride/pictures.js')
  const actions = []
  for (const level of levels) {
    assert.equal(games[level.id].length, level.stops.length)
    const icons = [0, 1].map((i) => drawings[challenge(level, i).kind](i, 3, i))
    assert.notEqual(icons[0], icons[1])
    for (const [name, title] of games[level.id]) {
      assert.ok(title)
      actions.push(name)
    }
  }
  assert.equal(new Set(actions).size, 30)
})
test('Friends copy rapid jokes and wait for a reply before awarding a friendship star', () => {
  const game = ride(() => {})
  game.play()
  waitForFriend(game)
  for (let i = 0; i < 20; i++) {
    game.prank()
    game.step(0.38)
  }
  assert.equal(game.state.phase, 'waiting')
  assert.equal(game.state.hugs, 0)
  game.step(1.1)
  game.prank()
  game.step(1.1)
  game.prank()
  assert.equal(game.state.hugs, 1)
})
test('Riding on without picking a path still takes the full ride to the last friend', () => {
  const game = ride(() => {})
  game.play()
  waitForFriend(game)
  game.greet()
  game.rideOn()
  game.step(1)
  waitForFriend(game)
  game.greet()
  game.step(9)
  assert.ok(game.awaitingChoice())
  game.rideOn()
  game.step(1)
  assert.equal(game.state.path, null)
  assert.equal(game.state.index, 2)
  assert.equal(game.state.phase, 'cruise')
  assert.equal(game.state.travel, game.state.level.cruise[2])
  waitForFriend(game)
  sayHello(game)
  assert.equal(game.state.mode, 'win')
})

test('A beckoning portrait brings the next dinosaur into reach within two seconds', () => {
  const game = ride(() => {})
  game.play()
  waitForFriend(game)
  game.greet()
  game.step(1.3)
  game.call(2)
  for (let i = 0; i < 120; i++) game.step(1 / 60)
  game.greet()
  assert.equal(game.state.hugs, 2)
  assert.equal(game.friend(), 2)
})

test('Unfinished toys remain playable while steering and carry the remaining pieces through a detour', async () => {
  const { readRide, checkpointFor } = await import('../dino-ride/levels.js')
  const level = levels[1]
  const game = ride(() => {}, level)
  game.play()
  game.touch(1)
  waitForFriend(game)
  game.greet()
  game.step(12, true)
  assert.equal(game.state.phase, 'hello')
  assert.equal(game.canCollect(), true)
  game.touch(2)
  assert.deepEqual(game.state.unfinished[0], [1, 2])
  game.step(4)
  assert.equal(game.state.phase, 'hello')
  game.step(2.1)
  const saved = checkpointFor(game.state)
  const restored = ride(() => {}, level, readRide(level, saved))
  restored.play()
  assert.equal(restored.state.index, 1)
  assert.deepEqual(restored.state.unfinished, [[1, 2], [], []])
  waitForFriend(restored)
  restored.greet()
  for (const i of [2, 0, 1]) restored.touch(i)
  assert.equal(restored.state.made[1], true)
  assert.deepEqual(restored.state.unfinished, [[1, 2], [], []])
  const bad = checkpointFor(restored.state)
  bad.unfinished[0] = [25, 99]
  assert.deepEqual(readRide(level, bad).unfinished[0], [])
})

test('Calling a different waiting dinosaur brings that friend over without gifting a star', () => {
  for (const level of levels) {
    const game = ride(() => {}, level)
    game.play()
    waitForFriend(game)
    game.touch(0)
    const hits = game.state.hits.slice()
    game.call(level.stops[2])
    assert.equal(game.state.phase, 'arrive')
    assert.equal(game.friend(), level.stops[2])
    assert.deepEqual(game.state.hits, hits)
    assert.equal(game.state.hugs, 0)
    waitForFriend(game)
    sayHello(game)
    assert.equal(game.state.hugs, 1)
    assert.equal(game.friend(), level.stops[1])
  }
})

test('The opening activity stays for the spoken cue and a late tap, with an immediate shortcut', () => {
  const game = ride(() => {})
  game.play()
  waitForFriend(game)
  game.greet()
  game.step(4.2)
  assert.equal(game.state.phase, 'hello')
  game.stay()
  game.step(1.1)
  assert.equal(game.state.phase, 'hello')
  game.call(2)
  game.stay()
  game.step(0.1)
  assert.equal(game.state.phase, 'leave')
  game.step(1)
  assert.equal(game.friend(), 2)
})

test('Replay rotates the leader unless Oliver has chosen a specific friend', () => {
  const game = ride(() => {})
  game.play()
  for (const [first, pick] of [
    [0, null],
    [1, 2],
    [2, null],
  ]) {
    assert.equal(game.friend(), first)
    for (let n = 0; n < 3; n++) {
      waitForFriend(game)
      sayHello(game)
    }
    if (pick !== null) game.call(pick)
    game.play()
  }
})

test('All twenty route choices start the ride on the first tap and survive a reload', async () => {
  const { readRide, checkpointFor } = await import('../dino-ride/levels.js')
  for (const level of levels)
    for (const path of [0, 1]) {
      const prizes = []
      const game = ride((type, i) => {
        if (type === 'collect') prizes.push(i)
      }, level)
      game.play()
      waitForFriend(game)
      game.choose(path)
      assert.equal(game.state.path, null)
      sayHello(game)
      waitForFriend(game)
      game.choose(5)
      game.pause()
      game.choose(path)
      assert.equal(game.state.path, null)
      game.play()
      game.choose(path)
      assert.equal(game.state.path, path)
      assert.equal(game.state.phase, 'leave')
      for (let n = 0; n < 6; n++) {
        game.step(0.1, true, true)
        game.choose(n % 2)
      }
      assert.equal(game.state.path, path)
      assert.deepEqual(prizes, [1])
      assert.equal(game.state.hugs, 2)
      const data = checkpointFor(game.state)
      const restored = ride(() => {}, level, readRide(level, data))
      restored.play()
      assert.equal(restored.state.path, path)
      assert.equal(restored.state.index, 2)
      assert.equal(restored.state.phase, 'cruise')
      const oldSave = readRide(level, { ...data, phase: 'hello' })
      assert.equal(oldSave.index, 2)
      assert.equal(oldSave.path, path)
      waitForFriend(restored)
      assert.equal(restored.state.path, path)
      sayHello(restored)
      assert.equal(restored.state.mode, 'win')
      restored.play()
      assert.equal(restored.state.path, null)
      assert.equal(readRide(level, { ...data, path: -1 }).path, null)
    }
})

test('A late pop renews six seconds of play and the ride resumes when idle', () => {
  const game = ride(() => {})
  game.play()
  waitForFriend(game)
  game.greet()
  game.step(3.17)
  for (let n = 0; n < 3; n++) {
    game.stay()
    game.step(5.9)
    assert.equal(game.state.phase, 'hello')
    assert.equal(game.state.hugs, 1)
  }
  game.step(0.11)
  assert.equal(game.state.phase, 'leave')
})

test('An unfinished opening can wait forever or leave immediately for the waving friend', async () => {
  const { checkpointFor, readRide } = await import('../dino-ride/levels.js')
  const game = ride(() => {}, levels[0], null, new Map([['valley', 3]]))
  game.play()
  waitForFriend(game)
  assert.equal(game.state.peek, true)
  game.opening(true)
  game.reveal(1)
  game.reveal(1)
  game.reveal(3)
  game.step(60, false, true)
  assert.equal(game.state.phase, 'hello')
  const save = readRide(levels[0], checkpointFor(game.state))
  const next = ride(() => {}, levels[0], save)
  next.play()
  assert.equal(next.state.peek, true)
  assert.deepEqual(next.state.revealed, [1])
  next.step(120, false, true)
  assert.equal(next.state.phase, 'hello')
  next.call(2)
  next.step(0.1, false, true)
  assert.equal(next.state.phase, 'leave')
  next.step(1)
  assert.equal(next.friend(), 2)
})

test('The dinosaur and bell leave both routes open until Oliver chooses a picture', () => {
  const prizes = []
  const game = ride((type, i) => {
    if (type === 'collect') prizes.push(i)
  })
  game.play()
  waitForFriend(game)
  sayHello(game)
  waitForFriend(game)
  game.greet()
  game.bell()
  game.greet()
  game.step(60)
  assert.equal(game.state.phase, 'hello')
  assert.equal(game.state.path, null)
  assert.equal(game.awaitingChoice(), true)
  assert.deepEqual(prizes, [])
  const pick = 1
  game.choose(pick)
  assert.equal(game.state.path, pick)
  assert.equal(game.state.hugs, 2)
  assert.deepEqual(prizes, [1])
  assert.equal(game.state.phase, 'leave')
  for (let n = 0; n < 8; n++) {
    game.choose(pick)
    game.choose(1 - pick)
    game.step(0.1)
  }
  assert.equal(game.state.path, pick)
  assert.equal(game.state.phase, 'cruise')
  assert.equal(game.state.index, 2)
  assert.deepEqual(prizes, [1])
})

test('The last friend receives the completed toy after the handoff, with or without a tap', () => {
  for (const level of levels)
    for (const early of [true, false]) {
      const game = ride(() => {}, level)
      game.play()
      for (let i = 0; i < 2; i++) {
        waitForFriend(game)
        sayHello(game)
      }
      const { steps, targets } = challenge(level, 2)
      if (!early) waitForFriend(game)
      for (let n = 0; n < steps; n++) game.touch(n % targets)
      if (early) waitForFriend(game)
      game.step(1.2)
      game.pause()
      game.step(20)
      assert.equal(game.state.hugs, 2)
      game.play()
      game.step(0.8)
      assert.equal(game.state.hugs, 3)
      game.greet()
      game.step(3)
      assert.equal(game.state.mode, 'win')
      assert.equal(game.state.hugs, 3)
    }
})

test('Every fork changes the final activity and preserves both current and pre-fork saves', async () => {
  const { checkpointFor, readRide } = await import('../dino-ride/levels.js')
  for (const level of levels) {
    assert.notDeepEqual(challenge(level, 2, 0), challenge(level, 2, 1))
    for (const path of [0, 1]) {
      const game = ride(() => {}, level)
      game.play()
      waitForFriend(game)
      sayHello(game)
      waitForFriend(game)
      game.choose(path)
      game.step(5)
      game.step(1)
      waitForFriend(game)
      const goal = challenge(level, 2, path)
      const old = challenge(level, 2)
      assert.equal(goal.steps, old.steps)
      for (let i = 0; i < goal.steps; i++) {
        game.touch(i % goal.targets)
        const save = checkpointFor(game.state)
        const expected = game.state.hits
        assert.deepEqual(readRide(level, save).hits, expected)
        delete save.routeToys
        save.hits = expected.map((_, k) => k % old.targets)
        assert.deepEqual(readRide(level, save).hits, expected)
      }
      assert.equal(game.state.made[2], true)
      game.step(2)
      game.step(3)
      assert.equal(game.state.mode, 'win')
    }
  }
})
