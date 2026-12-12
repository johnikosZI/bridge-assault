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

test('Dino Ride uses all 29 cues, with specific first pranks and varied extra reactions', () => {
  const cues = []
  const dad = dialogue(
    (ids) => cues.push(...ids),
    () => 0.8,
  )
  dad.start()
  assert.deepEqual(cues, ['ready'])
  dad.start(true)
  dad.jumpHint()
  for (let i = 0; i < 10; i++) dad.prank(i % 4)
  assert.deepEqual(cues.slice(0, 7), ['ready', 'find', 'jumpHint', 'banana', 'glasses', 'rainbow', 'duck'])
  assert.deepEqual(new Set(cues.slice(7)), new Set(['stinker', 'dare', 'again', 'help', 'laugh', 'squeal']))
  for (let i = 0; i < 3; i++) {
    dad.prompt(i)
    if (!i) dad.prompt(i, null, true)
    dad.greet(i)
    dad.tickle(i)
  }
  dad.jump()
  dad.jump()
  dad.fly()
  dad.leave()
  dad.bell()
  dad.finish()
  assert.deepEqual(cues.slice(13), [
    'green',
    'tickle',
    'bubbles',
    'roar',
    'neck',
    'sing',
    'laugh',
    'orange',
    'dance',
    'laugh',
    'whee',
    'nice',
    'where',
    'hold',
    'beep',
    'highFive',
    'best',
    'love',
  ])
  assert.equal(new Set(cues).size, 29)
  dad.start()
  dad.prank(0)
  assert.equal(cues.at(-1), 'banana')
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
      stop() {},
      start() {
        started.push(this)
      },
    }),
  }
  return { ...narrator(ctx, {}, bank), started }
}

test('Rapid dinosaur taps preserve the greeting and queue just one roar', async () => {
  const clips = ['green', 'tickle', 'bubbles', 'roar'].map((id, i) => [id, new Int16Array(i + 1)])
  const voice = reader(Promise.resolve(new Map(clips)))
  const dad = dialogue(voice.say)
  dad.prompt(0)
  await Promise.resolve()
  dad.greet(0)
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

test('The first stop invites the local game and the bubble request only plays with space bubbles', () => {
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

test('Dad only praises a jump after a jump. Silent family hints never repurpose a dinosaur line', () => {
  const lines = []
  const dad = dialogue((ids, text) => lines.push({ ids, text }))
  dad.greet(0, 'hills', true)
  dad.greet(1, 'pond', true)
  dad.greet(0, 'castle', true)
  dad.greet(2, 'castle', true, true)
  dad.greet(2, 'cave', true)
  dad.rideOn(0)
  dad.prompt(0, 'Sunshine or moonlight?')
  assert.ok(lines.every(({ ids, text }) => !ids.length && text))
  dad.jump()
  dad.jump()
  assert.deepEqual(lines.at(-1).ids, ['nice'])
})

test('A picture choice cannot play a recorded dinosaur request, even after the speaker was busy', async () => {
  const clips = new Map(
    ['green', 'tickle', 'whee', 'nice', 'bubbles'].map((id, i) => [id, new Int16Array(i + 1)]),
  )
  const voice = reader(Promise.resolve(clips))
  const dad = dialogue(voice.say)
  dad.prompt(0)
  await Promise.resolve()
  dad.greet(0, 'valley', true)
  voice.dismiss()
  voice.started[0].onended()
  dad.prompt(0, 'Choose a route')
  await Promise.resolve()
  assert.deepEqual(
    voice.started.map((node) => node.buffer.length),
    [1],
  )
  assert.equal(voice.busy(), false)
})
