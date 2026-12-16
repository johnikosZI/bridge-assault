// Fetch and decode each instrument cue once. Keep the effects independent of music loading.
const sounds = import.meta.glob('./audio/*', { eager: true, query: '?url', import: 'default' })
const score = './audio/limani.mp3'
const length = 48 * 7 * .26

export function createAudio(prefs) {
  let ctx, music, effects, loop, duck, speech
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
    if (loop || !buffers.has(score) || !prefs.sound || !prefs.music || document.hidden) return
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
  function sync() {
    if (!prefs.voice || !prefs.sound || document.hidden) silenceVoice()
    if (!ctx) return
    if (document.hidden) {
      ctx.suspend().catch(() => {})
      return
    }
    const now = ctx.currentTime
    music.gain.setTargetAtTime(prefs.sound ? prefs.music / 100 : 0, now, .018)
    effects.gain.setTargetAtTime(prefs.sound ? prefs.effects / 100 : 0, now, .01)
    if (!prefs.sound) return
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    if (prefs.music) {
      load(score)
      startLoop()
    }
    if (prefs.effects) for (const file of Object.keys(sounds)) if (file !== score) load(file)
  }
  function unlock() {
    if (!prefs.sound || document.hidden) return
    if (!ctx) {
      try {
        ctx = new AudioContext()
        music = ctx.createGain()
        duck = ctx.createGain()
        effects = ctx.createGain()
        music.gain.value = effects.gain.value = 0
        music.connect(duck).connect(ctx.destination)
        effects.connect(ctx.destination)
      } catch { return }
    }
    sync()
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
    if (!buffer || !prefs.sound || !prefs.effects || document.hidden) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    if (name === 'tick') source.playbackRate.value = .94 + Math.random() * .12
    else soften(buffer.duration * .77)
    source.connect(effects)
    source.start()
  }
  function say(text) {
    if (!prefs.sound || !prefs.voice || document.hidden || !ctx) return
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
  for (const event of ['pointerdown', 'touchend', 'click', 'keydown']) {
    document.addEventListener(event, unlock, { capture: true, passive: true })
  }
  document.addEventListener('visibilitychange', sync)
  return { cue, say, sync, unlock, greekVoice }
}
