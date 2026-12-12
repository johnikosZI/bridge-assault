import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mobilePlayback } from '../dino-ride/playback.js'

test('Dino Ride requests playback on iPhone and iPads using a desktop user agent', () => {
  for (const device of [{ userAgent: 'iPhone' }, { platform: 'MacIntel', maxTouchPoints: 5 }]) {
    device.audioSession = { type: 'auto' }
    const playback = mobilePlayback('quiet.wav', device)
    playback.start()
    assert.equal(device.audioSession.type, 'playback')
    device.audioSession.type = 'ambient'
    playback.start()
    assert.equal(device.audioSession.type, 'playback')
  }
  const desktop = { platform: 'MacIntel', maxTouchPoints: 0, audioSession: { type: 'auto' } }
  mobilePlayback('quiet.wav', desktop).start()
  assert.equal(desktop.audioSession.type, 'auto')
})

test('Older WebKit uses a single inline player that stops on mute and can restart', (t) => {
  const players = []
  const previous = globalThis.Audio
  t.after(() => {
    if (previous) globalThis.Audio = previous
    else delete globalThis.Audio
  })
  globalThis.Audio = class {
    paused = true
    constructor(src) {
      this.src = src
      players.push(this)
    }
    setAttribute(name) {
      this[name] = true
    }
    async play() {
      this.paused = false
    }
    pause() {
      this.paused = true
    }
  }
  const playback = mobilePlayback('quiet.wav', {
    userAgent: 'iPad',
    audioSession: Object.freeze({ type: 'auto' }),
  })
  playback.start()
  const [player] = players
  assert.equal(player.src, 'quiet.wav')
  assert.ok(player.loop && player.playsinline && !player.paused)
  playback.stop()
  assert.ok(player.paused)
  playback.start()
  assert.equal(players.length, 1)
  assert.equal(player.paused, false)
})
