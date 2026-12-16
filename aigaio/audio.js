import { mobilePlayback } from '../dino-ride/playback.js'
import quiet from '../dino-ride/quiet.wav?inline'

// Fetch and decode each instrument cue once. Keep the effects independent of music loading.
const sounds = import.meta.glob('./audio/*', { eager: true, query: '?url', import: 'default' })
const score = './audio/limani.mp3'
const length = 48 * 7 * .26

export function createAudio(prefs) {
  const playback = mobilePlayback(quiet)
  let ctx, music, effects, loop, duck, speech, check
  let awake = false
  const buffers = new Map()
  const loading = new Set()
  const synth = window.speechSynthesis
  const greekVoice = () => synth?.getVoices().find(v => v.localService && /^el([-_]|$)/i.test(v.lang))

  // Ask for the local voice list early. Some engines populate it asynchronously.
  synth?.getVoices()

  async function load(file) {
    if (loading.has(file) || buffers.has(file)) return
    loading.add(file)
    try {
      const response = await fetch(sounds[file])
      if (!response.ok) return
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      buffers.set(file, buffer)
      if (file === score) startLoop()
    } catch {
      // A missed download can retry on the next gesture without blocking a turn.
    } finally {
      loading.delete(file)
    }
  }
  function startLoop() {
    if (!awake || loop || !buffers.has(score) || !prefs.sound || !prefs.music || document.hidden) return
    loop = ctx.createBufferSource()
    loop.buffer = buffers.get(score)
    loop.loop = true
    // Some MP3 decoders leave leading and trailing padding.
    loop.loopStart = loop.buffer.duration > length + .025 ? 1105 / 44100 : 0
    loop.loopEnd = Math.min(loop.buffer.duration, loop.loopStart + length)
    loop.connect(music)
    loop.start(0, loop.loopStart)
  }
  function silenceVoice() {
    if (speech) synth.cancel()
    speech = null
  }
  function sleep() {
    awake = false
    silenceVoice()
    playback.stop()
    check?.disconnect()
    if (ctx && ctx.state !== 'closed') ctx.suspend().catch(() => {})
  }
  function sync() {
    if (document.hidden) return sleep()
    if (!prefs.sound || !prefs.voice) silenceVoice()
    if (!ctx || !awake) return
    const now = ctx.currentTime
    music.gain.setTargetAtTime(prefs.sound ? prefs.music / 100 : 0, now, .018)
    effects.gain.setTargetAtTime(prefs.sound ? prefs.effects / 100 : 0, now, .01)
    if (!prefs.sound) {
      playback.stop()
      check?.disconnect()
      awake = false
      return
    }
    if (prefs.effects) for (const file of Object.keys(sounds)) if (file !== score) load(file)
    if (prefs.music) {
      load(score)
      startLoop()
    }
  }
  function unlock() {
    if (!prefs.sound || document.hidden) return
    // Use the same playback session as Dino Ride and Monster Ruckus, inside
    // the gesture, before creating any Web Audio nodes or awaiting downloads.
    playback.start()
    try {
      if (!ctx || ctx.state === 'closed') {
        awake = false
        loop = null
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        music = ctx.createGain()
        duck = ctx.createGain()
        effects = ctx.createGain()
        music.gain.value = effects.gain.value = 0
        music.connect(duck).connect(ctx.destination)
        effects.connect(ctx.destination)
        ctx.onstatechange = () => {
          if (awake && ctx.state === 'interrupted') unlock()
        }
      }
      if (!awake || ctx.state !== 'running') {
        ctx.resume().catch(() => {})
        // Start a source synchronously, even when all samples are still loading.
        const primer = ctx.createBufferSource()
        primer.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
        primer.connect(effects)
        primer.start()
      }
      awake = true
      sync()
    } catch { /* Retry on the next tap if the device is unavailable. */ }
  }
  function testSound() {
    unlock()
    if (!awake || !ctx) return
    // A fixed-volume check also works when the sliders are at zero or offline.
    check?.disconnect()
    check = ctx.createGain()
    check.connect(ctx.destination)
    for (const [delay, frequency] of [[0, 587], [.16, 740], [.32, 880]]) {
      const note = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime + delay
      note.frequency.value = frequency
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(.23, t + .01)
      gain.gain.exponentialRampToValueAtTime(.001, t + .36)
      note.connect(gain).connect(check)
      note.start(t)
      note.stop(t + .38)
    }
  }
  function soften(seconds) {
    if (!ctx) return
    const now = ctx.currentTime
    duck.gain.cancelScheduledValues(now)
    duck.gain.setTargetAtTime(.29, now, .02)
    duck.gain.setTargetAtTime(1, now + seconds, .18)
  }
  function cue(name) {
    const buffer = buffers.get('./audio/' + name + '.wav')
    if (!awake || !buffer || !prefs.sound || !prefs.effects || document.hidden) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    if (name === 'tick') source.playbackRate.value = .94 + Math.random() * .12
    else soften(buffer.duration * .77)
    source.connect(effects)
    source.start()
  }
  function say(text) {
    if (!awake || !prefs.sound || !prefs.voice || document.hidden || !ctx) return
    const voice = greekVoice()
    if (!voice) return
    silenceVoice()
    const phrase = new SpeechSynthesisUtterance(text)
    phrase.voice = voice
    phrase.lang = 'el-GR'
    phrase.onend = phrase.onerror = () => { if (speech === phrase) speech = null }
    speech = phrase
    soften(1.2)
    try { synth.speak(phrase) } catch { speech = null }
  }
  // Touch browsers may grant audio activation only on release.
  for (const event of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    document.addEventListener(event, unlock, { capture: true, passive: true })
  }
  function restore() {
    if (document.hidden) sleep()
    else if (ctx) unlock()
  }
  document.addEventListener('visibilitychange', restore)
  window.addEventListener('pagehide', sleep)
  window.addEventListener('pageshow', restore)
  return { cue, say, sync, unlock, greekVoice, testSound }
}
