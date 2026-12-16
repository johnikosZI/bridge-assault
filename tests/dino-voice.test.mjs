import assert from 'node:assert/strict'
import { test } from 'node:test'
import { familyKey } from '../dino-ride/family-link.js'
import { dialogue } from '../dino-ride/dialogue.js'
import { narrator, unpack } from '../dino-ride/narrator.js'

test('Dino Ride reads the recorded clips in order and rejects truncated audio', () => {
  const table = Buffer.from('{"first":2,"next":1}')
  const bytes = Buffer.concat([Buffer.from([table.length, 0]), table, Buffer.from([0, 128, 255, 127, 12, 0])])
  const bank = Uint8Array.from(bytes).buffer
  const lines = unpack(bank)
  assert.deepEqual([...lines.get('first')], [-32768, 32767])
  assert.deepEqual([...lines.get('next')], [12])
  assert.throws(() => unpack(bank.slice(0, -2)))
})

test('Dad saves repeat jokes for returning props and resets even when resuming a checkpoint', () => {
  const cues = []
  const dad = dialogue((ids) => cues.push(ids[0]))
  dad.start()
  dad.start(true)
  for (let i = 0; i < 24; i++) dad.prank(i % 12)
  assert.deepEqual(cues.slice(0, 14), [
    'ready', 'find', 'banana', 'glasses', 'rainbow', 'duck', 'chicken', 'hair', 'sundae', undefined, 'stinker', 'laugh', 'whee', 'again',
  ])
  assert.deepEqual(cues.slice(14), [
    'dare', 'glasses', 'again', 'duck', 'stinker', 'hair', 'laugh', undefined, 'dare', 'laugh', 'again', 'again',
  ])
  dad.start(false, false)
  dad.prank(0)
  assert.deepEqual(cues.slice(26), ['banana'])
})

test('Each win gets one sign-off, including the two new recordings', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push({ ids, text }))
  for (let i = 0; i < 5; i++) {
    dad.start(i > 0)
    dad.finish(i % 2)
  }
  const wins = lines.filter((_, i) => i % 2)
  assert.deepEqual(wins.map(({ ids }) => ids), [['highFive'], ['proud'], ['love'], ['best'], ['highFive']])
  assert.match(wins[1].text, /sticker/)
  assert.doesNotMatch(wins[0].text, /sticker/)
})

test('Each dinosaur gets its own prompt and the bouncing ball never asks for a dance', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push([ids[0], text]))
  for (let i = 0; i < 3; i++) {
    dad.prompt(i)
    dad.greet(i, 'valley', false)
  }
  dad.prompt(0, true)
  assert.deepEqual(lines.map(([id]) => id), ['green', 'roar', 'neck', 'sing', 'orange', undefined, 'tickle'])
  assert.match(lines[5][1], /ball/)
})

// Give clips different sample counts to identify playback without using family audio.
function reader(bank) {
  const started = []
  const ctx = {
    currentTime: 0,
    createBuffer: (_, length) => ({ length, getChannelData: () => new Float32Array(length) }),
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      connect: (gain) => gain,
      disconnect() {},
      stop() { this.stopped = true },
      start() {
        started.push(this)
      },
    }),
  }
  return { ...narrator(ctx, {}, bank), started, ctx }
}

test('Rapid dinosaur taps preserve the greeting and queue just one roar', async () => {
  const clips = ['green', 'tickle', 'bubbles', 'roar'].map((id, i) => [id, new Int16Array(i + 1)])
  const voice = reader(Promise.resolve(new Map(clips)))
  const dad = dialogue(voice.say)
  dad.prompt(0)
  await Promise.resolve()
  dad.greet(0, 'valley', true)
  dad.tickle(0)
  dad.tickle(0)
  dad.bell()
  for (const node of voice.started) node.onended()
  assert.deepEqual(
    voice.started.map((node) => node.buffer.length),
    [1, 3, 4],
  )
  assert.equal(voice.busy(), false)
})

test('A new prank supersedes older requests and mute cancels even a pending download', async () => {
  const clips = new Map(['banana', 'glasses', 'rainbow'].map((id, i) => [id, new Int16Array(i + 1)]))
  const voice = reader(Promise.resolve(clips))
  const dad = dialogue(voice.say)
  dad.prank(0)
  voice.clear()
  await Promise.resolve()
  assert.equal(voice.started.length, 0)
  dad.prank(0)
  await Promise.resolve()
  dad.prank(1)
  dad.prank(2)
  assert.equal(voice.started.length, 1)
  await Promise.resolve()
  // The new prank has started before the old response reaches its end.
  assert.deepEqual(
    voice.started.map((node) => node.buffer.length),
    [1, 3],
  )
  voice.started[0].onended()
  assert.equal(voice.started[1].buffer.length, 3)
  voice.clear()
  voice.started[1].onended()
  assert.equal(voice.busy(), false)
  assert.equal(voice.expression(), null)
})

test('A restored voice key must come from the fragment of a link to this game', () => {
  const home = 'https://example.org/games/dino-ride/'
  const key = 'ab'.repeat(16)
  const fragment = '#voice=' + key
  assert.equal(familyKey(home + '?v=1' + fragment, home), key)
  assert.equal(familyKey(home + 'index.html' + fragment, home), key)
  assert.equal(familyKey(home, home), undefined)
  assert.equal(familyKey(home + '?voice=' + key, home), undefined)
  assert.equal(familyKey('https://example.net/games/dino-ride/' + fragment, home), undefined)
  assert.equal(familyKey(home + 'other/' + fragment, home), undefined)
  assert.equal(familyKey(home + '#voice=bad', home), undefined)
  assert.equal(familyKey('invalid', home), undefined)
})

test('The public greeting introduces the ride with Dad', () => {
  let greeting
  dialogue((ids, line) => {
    greeting = line
  }).start()
  assert.match(greeting, /bike ride with Dad/)
})

test('Device speech finishes the current line and drops stale prompts during rapid play', async (t) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance')
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', old)
    else delete globalThis.SpeechSynthesisUtterance
  })
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text
    }
  }
  const spoken = []
  let stopped = 0
  const speech = {
    getVoices: () => [],
    speak: (line) => spoken.push(line),
    cancel: () => stopped++,
  }
  const voice = narrator({}, {}, Promise.resolve(null), speech)
  const dad = dialogue(voice.say)
  dad.start()
  await Promise.resolve()
  dad.prompt(1)
  dad.greet(1)
  dad.prank(0)
  dad.prank(1)
  assert.equal(spoken.length, 1)
  assert.equal(stopped, 0)
  spoken[0].onend()
  assert.equal(spoken.length, 2)
  assert.match(spoken[1].text, /nose/)
  dad.prank(3)
  await Promise.resolve()
  assert.equal(stopped, 1)
  assert.match(spoken[2].text, /duck/)
  spoken[1].onend()
  assert.equal(voice.busy(), true)
  dad.greet(2)
  voice.clear()
  spoken[2].onend()
  assert.equal(stopped, 2)
  assert.equal(spoken.length, 3)
  assert.equal(voice.busy(), false)
})

test('The bubble invitation only plays with bubbles still on screen in Dino Valley and Bubble Bay', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push([ids[0], text]))
  for (const place of [
    'valley',
    'bay',
    'hills',
    'peaks',
    'candy',
    'canyon',
    'pond',
    'sky',
    'cave',
    'castle',
  ]) {
    dad.greet(0, place, true)
  }
  assert.equal(new Set(lines.map(([, text]) => text)).size, 10)
  assert.deepEqual(lines[0], ['bubbles', 'Pop the space bubbles!'])
  dad.greet(0, 'bay', false)
  assert.ok(lines.slice(1).every(([clip, text]) => clip !== 'bubbles' && !/bubble/i.test(text)))
})

test('Spoken prompts name the picture that is visible before Dad joins the first game', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push([ids, text]))
  for (const place of ['hills', 'candy', 'canyon', 'castle']) dad.greet(0, place, true, false, false)
  assert.deepEqual(lines, [
    [[], 'Tap the bee!'],
    [[], 'Tap the candy!'],
    [[], 'Tap the flower!'],
    [[], 'Tap the flag!'],
  ])
})

test('Songs, paint, pictures and choices use matching recordings and preserve public directions', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push({ ids, text }))
  dad.greet(1, 'cave', true)
  dad.picture('notes')
  dad.greet(0, 'castle', true)
  dad.greet(0, 'bay', true, false, false)
  dad.greet(2, 'castle', true, true)
  dad.choice('Sunshine or moonlight?')
  dad.picture('flower')
  assert.deepEqual(lines.map(({ ids }) => ids), [
    ['playSong'], ['makeSong'], ['paintRainbow'], ['bubbles'], ['peek', 'findFriends'],
    ['whichWay'], [],
  ])
  assert.ok(lines.every(({ text }) => text))
  dad.leave(true)
  dad.leave(false)
  dad.fly()
  dad.bell()
  dad.jump()
  dad.jump()
  assert.deepEqual(lines.slice(-6).map(({ ids }) => ids[0]), ['go', 'hold', 'where', 'beep', 'whee', 'nice'])
})

test('A fast pop lets Dad finish the greeting and drops the now-stale bubble prompt', async () => {
  const clips = new Map(['green', 'bubbles', 'whichWay'].map((id, i) => [id, new Int16Array(i + 1)]))
  const voice = reader(Promise.resolve(clips))
  const dad = dialogue(voice.say)
  dad.prompt(0)
  await Promise.resolve()
  voice.ctx.currentTime = 1
  voice.answered()
  dad.greet(0, 'valley', true)
  voice.answered()
  assert.ok(!voice.started[0].stopped)
  voice.started[0].onended()
  assert.equal(voice.busy(), false)
  dad.choice('Choose a route')
  await Promise.resolve()
  assert.deepEqual(voice.started.map((node) => node.buffer.length), [1, 3])
  voice.dismiss()
  assert.ok(voice.started[1].stopped)
})

test('Revealing a face immediately skips the question after Peekaboo', async () => {
  for (const tapped of [true, false]) {
    const clips = new Map(['peek', 'findFriends'].map((id, i) => [id, new Int16Array(i + 1)]))
    const voice = reader(Promise.resolve(clips))
    const dad = dialogue(voice.say)
    dad.greet(0, 'valley', true, true)
    await Promise.resolve()
    voice.ctx.currentTime = 0.4
    if (tapped) voice.answered()
    voice.started[0].onended()
    assert.equal(voice.started.length, tapped ? 1 : 2)
    assert.ok(!voice.started[0].stopped)
  }
})

test('A prank that earns the greeting keeps its own line even while loading', async () => {
  const clips = new Map(['duck', 'bubbles', 'roar'].map((id, i) => [id, new Int16Array(i + 1)]))
  const voice = reader(Promise.resolve(clips))
  const dad = dialogue(voice.say)
  dad.prank(3)
  voice.answered()
  dad.greet(0, 'valley', true)
  await Promise.resolve()
  dad.tickle(0)
  voice.started[0].onended()
  assert.deepEqual(voice.started.map((node) => node.buffer.length), [1])
  assert.equal(voice.busy(), false)
})

test('Starting to paint during the flag bell cancels the upcoming rainbow invitation', async () => {
  const voice = reader(Promise.resolve(new Map([['paintRainbow', new Int16Array(1)]])))
  dialogue(voice.say).greet(0, 'castle', true)
  await Promise.resolve()
  voice.ctx.currentTime = 0.32
  voice.answered()
  assert.ok(voice.started[0].stopped)
  assert.equal(voice.busy(), false)
})

test('Dad introduces Santa’s Village and prompts the snowball only during its own activity', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push([ids, text]))
  dad.start(false, true, 'peaks')
  dad.start(false, false, 'peaks')
  dad.greet(0, 'peaks', true, false, false)
  dad.start(true, true, 'peaks')
  dad.greet(0, 'peaks', true, true)
  dad.start(false, true, 'bay')
  assert.deepEqual(lines.map(([ids]) => ids), [
    ['santaRide'], ['snowball'], ['santaRide'], ['peek', 'findFriends'], ['ready'],
  ])
  assert.match(lines[0][1], /Santa/)
  assert.match(lines[1][1], /snowball/)
})

test('A quick launch lets Dad finish the invitation before Merry Christmas', async () => {
  const clips = new Map([['flySanta', new Int16Array(2)], ['merryChristmas', new Int16Array(3)]])
  const voice = reader(Promise.resolve(clips))
  voice.say(['flySanta'], '', 'follow')
  await Promise.resolve()
  voice.ctx.currentTime = 0.3
  voice.answered()
  voice.say(['merryChristmas'], '', 'follow', 0.58)
  assert.equal(voice.started.length, 1)
  assert.ok(!voice.started[0].stopped)
  voice.started[0].onended()
  assert.deepEqual(voice.started.map((node) => node.buffer.length), [2, 3])
})
