import { loadVoice } from './voice.js'

// Mono signed PCM, little endian, 24 kHz. The game only bundles the spoken take.
const rate = 24000
function recordedLine(ctx, samples) {
  const buffer = ctx.createBuffer(1, samples.length, rate)
  const channel = buffer.getChannelData(0)
  const envelope = new Float32Array(Math.ceil(samples.length / 600))
  for (let i = 0; i < samples.length; i++) {
    const value = samples[i] / 32768
    channel[i] = value
    envelope[Math.floor(i / 600)] += value * value
  }
  for (let i = 0; i < envelope.length; i++) {
    envelope[i] = Math.min(1, 6 * Math.sqrt(envelope[i] / 600))
  }
  return { buffer, envelope }
}

export function sound() {
  const speech = window.speechSynthesis
  let take, activeTake, samples
  loadVoice().then(data => { samples = data })
  let ctx,
    master,
    muted = false,
    beat = 0,
    nextBeat = 0,
    voice
  function unlock() {
    if (muted) return
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        master = ctx.createGain()
        master.gain.value = 0.71
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -9
        limiter.ratio.value = 10
        master.connect(limiter).connect(ctx.destination)
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch {}
  }
  function playRecording() {
    if (muted || !ctx || activeTake) return
    if (!samples) {
      say('Oliver! What did you do with my bike?')
      return
    }
    if (voice) {
      speech.cancel()
      voice = null
    }
    take ??= recordedLine(ctx, samples)
    const node = ctx.createBufferSource()
    node.buffer = take.buffer
    node.connect(master)
    const start = ctx.currentTime + 0.17
    activeTake = { node, start }
    node.onended = () => {
      node.disconnect()
      if (activeTake?.node === node) activeTake = null
    }
    node.start(start)
  }
  // Use the audio clock so the expression also pauses with the recording.
  function expression() {
    if (!activeTake) return null
    const t = 40 * (ctx.currentTime - activeTake.start)
    const k = Math.floor(t)
    const a = take.envelope[k] || 0,
      b = take.envelope[k + 1] || 0
    return a + (b - a) * (t - k)
  }
  function stop(pause = false) {
    if (!pause && activeTake) {
      activeTake.node.stop()
      activeTake = null
    }
    if (voice) {
      speech?.cancel()
      voice = null
    }
    if (ctx) ctx.suspend().catch(() => {})
  }
  function toggle() {
    muted = !muted
    if (muted) stop()
    else {
      unlock()
      bell()
    }
    return muted
  }
  function say(text) {
    if (activeTake || !speech || muted || !window.SpeechSynthesisUtterance) return
    try {
      if (voice) speech.cancel()
      const line = new SpeechSynthesisUtterance(text)
      line.lang = 'en-US'
      const voices = speech.getVoices().filter((v) => v.localService && v.lang.startsWith('en'))
      line.voice =
        voices.find((v) => /Evan|Tom|Aaron|Alex|Daniel|Reed|David/i.test(v.name)) ||
        voices.find((v) => v.lang === 'en-US') ||
        null
      line.pitch = 1.09
      line.rate = 0.93
      line.volume = 0.86
      voice = line
      line.onend = line.onerror = () => {
        if (line === voice) voice = null
      }
      speech.speak(line)
    } catch {
      voice = null
    }
  }
  function tone(f, end, duration, volume, type = 'sine', delay = 0, quiver = 0) {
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
    env.gain.linearRampToValueAtTime(volume, t + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(env).connect(master)
    osc.start(t)
    osc.stop(t + duration + 0.03)
  }
  function chime(f, v = 0.17, t = 0, len = 0.68) {
    tone(f, f, len, v, 'sine', t)
    tone(f * 2.002, f * 2, len * 0.72, v * 0.33, 'sine', t)
    tone(f * 3, f * 3.02, 0.151, v * 0.14, 'sine', t)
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
        playRecording()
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
        for (let t of [0, 0.197, 0.47]) {
          tone(599, 298, 0.227, 0.091, 'sawtooth', t, 14)
          tone(980, 595, 0.189, 0.123, 'triangle', t)
        }
    }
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
  function hooray() {
    ;[523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => chime(f, 0.178, 0.131 * i, 1.16))
  }
  function music() {
    if (muted || !ctx || ctx.state !== 'running' || nextBeat > ctx.currentTime) return
    nextBeat = Math.max(nextBeat + 0.268, ctx.currentTime + 0.188)
    const chords = [
      [262, 330, 392],
      [220, 262, 330],
      [175, 262, 349],
      [196, 294, 392],
    ]
    const chord = chords[(beat >> 3) % 4]
    const notes = [0, 1, 2, 1, 0, 2, 1, 2]
    const v = activeTake ? 0.012 : voice ? 0.028 : 0.058
    if (beat % 4 === 0) tone(chord[0] / 2, chord[0] / 2, 0.649, v * 1.716, 'triangle')
    if (beat % 4 === 2 || beat % 8 === 7) chord.forEach((f, n) => chime(f, v * 0.675, 0.022 * n, 0.39))
    if (beat % 8 !== 5) chime(chord[notes[beat % 8]] * (beat % 4 === 0 ? 1 : 2), v * 0.552, 0, 0.431)
    beat++
  }
  return { expression, unlock, toggle, say, stop, bell, jump, prank, hello, pop, hooray, music }
}
