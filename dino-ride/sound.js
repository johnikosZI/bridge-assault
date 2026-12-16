import quiet from './quiet.wav?inline'
import { mobilePlayback } from './playback.js'
import { loadVoice } from './voice.js'
import { narrator, unpack } from './narrator.js'

// Eighth-note spacing and the notes of each chord to pick out. A dash is a rest.
const tunes = {
  valley: [0.268, '01210-12'],
  bay: [0.25, '0-12-210'],
  hills: [0.232, '120120-2'],
  peaks: [0.298, '2-10-121'],
  candy: [0.218, '011-2210'],
  canyon: [0.272, '0-20-121'],
  pond: [0.346, '1-2-0-21'],
  sky: [0.31, '012-21-0'],
  cave: [0.32, '2--1-0-1'],
  castle: [0.224, '02120122'],
}

export function sound(muted = false) {
  const playback = mobilePlayback(quiet)
  let recordings
  const bank = loadVoice()
    .then((data) => {
      recordings = data ? unpack(data) : null
      return recordings
    })
    .catch(() => null)
  let ctx,
    master,
    reader,
    soundtrack,
    musicLevel,
    retryAt = 0,
    beat = 0,
    nextBeat = 0
  function unlock(force = false) {
    if (muted || document.hidden) return
    playback.start()
    try {
      if (!ctx || ctx.state === 'closed') {
        nextBeat = 0
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        master = ctx.createGain()
        master.gain.value = 0.71
        soundtrack = ctx.createGain()
        soundtrack.connect(master)
        musicLevel = 1
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -9
        limiter.ratio.value = 10
        master.connect(limiter).connect(ctx.destination)
        reader = narrator(ctx, master, bank, window.speechSynthesis)
      }
      if (force || ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch {}
  }
  function say(...args) {
    if (!muted) reader?.say(...args)
  }
  function expression() {
    return reader?.expression() ?? null
  }
  function speaking() {
    return reader?.speaking() ?? false
  }
  function stop(pause = false) {
    playback.stop()
    if (!pause || reader?.speaking()) reader?.clear()
    if (ctx) ctx.suspend().catch(() => {})
  }
  function toggle(paused = false) {
    muted = !muted
    if (muted) stop()
    else if (!paused) {
      unlock(true)
      bell()
    }
    return muted
  }
  function tone(f, end, duration, volume, type = 'sine', delay = 0, quiver = 0, output = master) {
    if (muted || !ctx) return
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    const t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(f, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration * 0.77)
    if (quiver) {
      const lfo = ctx.createOscillator(),
        depth = ctx.createGain()
      lfo.frequency.value = quiver
      depth.gain.value = f * 0.183
      lfo.connect(depth).connect(osc.frequency)
      lfo.start(t)
      lfo.stop(t + duration)
    }
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(volume * (output === master && reader?.busy() ? 0.55 : 1), t + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(env).connect(output)
    osc.start(t)
    osc.stop(t + duration + 0.03)
  }
  function chime(f, v = 0.17, t = 0, len = 0.68, output = master) {
    tone(f, f, len, v, 'sine', t, 0, output)
    tone(f * 2.002, f * 2, len * 0.72, v * 0.33, 'sine', t, 0, output)
    tone(f * 3, f * 3.02, 0.151, v * 0.14, 'sine', t, 0, output)
  }
  function bell() {
    for (const delay of [0, 0.164]) {
      for (const [n, v, d] of [
        [1, 0.2, 1.39],
        [1.006, 0.105, 1.2],
        [2.281, 0.051, 0.72],
        [3.82, 0.023, 0.324],
      ]) {
        tone(n * 1193, n * 1182, d, v, 'sine', delay)
      }
      tone(380, 122, 0.06, 0.06, 'triangle', delay)
    }
  }
  function jump() {
    tone(215, 978, 0.411, 0.21, 'triangle', 0, 10)
    tone(301, 1419, 0.35, 0.092, 'sine', 0.053)
  }
  function prank(i) {
    switch (i) {
      case 0:
        tone(732, 95, 0.45, 0.14, 'triangle', 0, 13)
        tone(136, 598, 0.369, 0.074, 'sine', 0.31)
        break
      case 1:
        for (let t of [0, 0.159, 0.34]) tone(384, t === 0.34 ? 105 : 242, 0.282, 0.19, 'triangle', t, 9)
        break
      case 2:
        for (let n = 0; n < 3; n++) tone(147 + n * 11, 52 + n * 7, 0.738, 0.093, 'sawtooth', 0, 20 + n * 2)
        tone(206, 1089, 0.62, 0.135, 'sine', 0.184)
        break
      case 3:
        if (recordings?.has('duck')) break
        for (let t of [0, 0.197, 0.47]) {
          tone(599, 298, 0.227, 0.091, 'sawtooth', t, 14)
          tone(980, 595, 0.189, 0.123, 'triangle', t)
        }
        break
      case 4:
        for (const t of [0, 0.174, 0.354, 0.788])
          tone(881, t === 0.354 ? 1253 : 418, 0.176, 0.124, 'triangle', t, 27)
        break
      case 5:
        for (let n = 0; n < 7; n++) chime(392 * 2 ** (n / 5), 0.102, 0.067 * n, 0.361)
        break
      case 6:
        tone(923, 112, 0.43, 0.124, 'triangle', 0, 31)
        tone(123, 433, 0.235, 0.135, 'sine', 0.346, 13)
        break
      case 7:
        tone(232, 878, 1.94, 0.102, 'sine', 0, 5)
        break
      case 8:
        for (const t of [0, 0.18, 0.52]) tone(177, 486, 0.21, 0.14, 'triangle', t, 24)
        break
      case 9:
        for (const t of [0, 0.37]) tone(249, 919, 0.34, 0.16, 'sine', t, 11)
        break
      case 10:
        for (let n = 0; n < 10; n++)
          tone(126 + n * 22, 88 + n * 18, 0.12, 0.11, 'triangle', n * (0.16 - n * 0.006))
        break
      case 11:
        for (const [n, f] of [340, 554, 430, 720, 628, 901].entries())
          tone(f, f * 1.73, 0.126, 0.14, 'sine', n * 0.116)
        break
    }
  }
  function twinkle(key) {
    chime([392, 440, 523, 587, 659, 784, 880, 1047][key], 0.072, 0, 0.44)
  }
  function chirp(note) {
    tone(note, note * 1.64, 0.187, 0.12, 'sine', 0, 11)
    tone(note * 1.23, note * 0.93, 0.28, 0.127, 'triangle', 0.146, 8)
  }
  function munch() {
    for (let i = 0; i < 3; i++) tone(375 - i * 29, 105, 0.121, 0.129, 'triangle', 0.59 + i * 0.269, 34)
  }
  let nextLullaby = 0,
    note = 0
  function lullaby() {
    if (muted || !ctx || ctx.state !== 'running' || nextLullaby > ctx.currentTime) return
    nextLullaby = ctx.currentTime + 0.63
    const melody = [392, 523, 659, 587, 523, 392, 330, 294, 349, 440, 523, 494, 440, 349, 330, 262]
    chime(melody[note++ % melody.length], 0.068, 0, 1.63)
  }
  function hello(i) {
    if (i === 0) {
      for (let j = 0; j < 6; j++) tone(384 + j * 88, 940 + j * 142, 0.196, 0.213, 'sine', j * 0.133)
    } else if (i === 1) {
      ;[523, 659, 784, 1047, 988, 1047].forEach((f, n) => chime(f, 0.19, 0.156 * n))
    } else {
      ;[392, 392, 523, 784].forEach((f, n) => tone(f, f * 1.02, 0.47, 0.19, 'triangle', 0.143 * n))
    }
  }
  function pop() {
    tone(528, 1565, 0.152, 0.21)
  }
  function whistle() {
    for (const start of [0, 0.29]) {
      tone(386, 460, 0.27, 0.096, 'triangle', start, 4)
      tone(491, 552, 0.27, 0.09, 'sine', start, 4)
    }
  }
  function drum(high) {
    tone(high ? 460 : 240, high ? 154 : 78, 0.24, 0.23, 'sine')
    tone(870, 226, 0.046, 0.052, 'triangle')
  }
  function prize(index, crystal = false, delay = 0) {
    const f = [523, 659, 784, 1047, 1319][index]
    chime(f, 0.17, delay, crystal ? 1.2 : 0.5)
    if (!crystal) chime(f * 1.5, 0.14, 0.09)
  }
  // The opening of Jingle Bells, played on the same offline chimes as the bikes.
  function jingle() {
    const notes = [523, 587, 659, 698, 784]
    for (const [i, key] of [...'222-222-24012---'].entries()) {
      if (key !== '-') chime(notes[key], 0.074, i * 0.193 + 0.16, 0.63)
    }
  }
  function hooray() {
    // Resolve before Dad's first word, even on the shortest win line.
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => chime(f, 0.14, 0.105 * i, 0.35))
  }
  const chords = [
    [262, 330, 392],
    [220, 262, 330],
    [175, 262, 349],
    [196, 294, 392],
  ]
  function music(region, piano = false) {
    if (muted || document.hidden) return
    if (ctx?.state !== 'running') {
      // An interruption can end while the page is still visible. Touches
      // also retry immediately on devices that require a user gesture.
      if (performance.now() >= retryAt) {
        retryAt = performance.now() + 1000
        unlock()
      }
      return
    }
    const now = ctx.currentTime
    const level = piano ? 0.37 : reader.busy() ? 0.5 : 1
    if (level !== musicLevel) {
      soundtrack.gain.setTargetAtTime(level, now, level < musicLevel ? 0.055 : 0.18)
      musicLevel = level
    }
    // Schedule ahead on the audio clock so an expensive animation frame
    // can't drop a beat. After a long stall, never play missed notes in a burst.
    const [spacing, melody] = tunes[region]
    nextBeat = Math.max(nextBeat, now)
    while (nextBeat < now + 0.3) {
      const delay = nextBeat - now
      const chord = chords[(beat >> 3) % 4]
      const note = melody[beat % 8]
      if (beat % 4 === 0)
        tone(chord[0] / 2, chord[0] / 2, 0.649, 0.053, 'triangle', delay, 0, soundtrack)
      if (beat % 4 === 2 || beat % 8 === 7)
        chord.forEach((f, n) => chime(f, 0.021, delay + 0.022 * n, 0.39, soundtrack))
      if (note !== '-') chime(chord[note] * (beat % 4 === 0 ? 1 : 2), 0.017, delay, 0.431, soundtrack)
      nextBeat += spacing
      beat++
    }
  }
  return {
    hasVoice: bank.then(Boolean),
    busy: () => reader?.busy() ?? false,
    answered: () => reader?.answered(),
    dismiss: () => reader?.dismiss(),
    quiet: () => reader?.clear(),
    expression,
    speaking,
    unlock,
    toggle,
    say,
    stop,
    bell,
    whistle,
    drum,
    jump,
    chirp,
    twinkle,
    munch,
    lullaby,
    prank,
    hello,
    pop,
    prize,
    jingle,
    hooray,
    music,
  }
}
