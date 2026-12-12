// The encrypted file contains a length-prefixed table of names and sample counts,
// followed by the trimmed mono clips in table order. Each view shares the same data.
const rate = 24000
const frame = 600

export function unpack(bank) {
  const headerSize = new DataView(bank).getUint16(0, true)
  const sizes = JSON.parse(new TextDecoder().decode(new Uint8Array(bank, 2, headerSize)))
  let offset = 2 + headerSize
  const clips = new Map()
  for (const [name, count] of Object.entries(sizes)) {
    if (!Number.isInteger(count) || count <= 0) throw new Error('Invalid voice clip')
    clips.set(name, new Int16Array(bank, offset, count))
    offset += count * 2
  }
  if (offset !== bank.byteLength) throw new Error('Incorrect voice bank size')
  return clips
}

function recordedLine(ctx, samples) {
  const buffer = ctx.createBuffer(1, samples.length, rate)
  const channel = buffer.getChannelData(0)
  const envelope = new Float32Array(Math.ceil(samples.length / frame))
  for (let i = 0; i < samples.length; i++) {
    const value = samples[i] / 32768
    channel[i] = value
    envelope[Math.floor(i / frame)] += value * value
  }
  for (let i = 0; i < envelope.length; i++) {
    envelope[i] = Math.min(1, 6 * Math.sqrt(envelope[i] / frame))
  }
  return { buffer, envelope }
}

// One narrator for the whole ride. A new action replaces any unplayed lines.
// Finish the current sentence for a follow-up. Small reactions need a quiet gap.
export function narrator(ctx, output, bank, speech) {
  const decoded = new Map()
  let current = null,
    followUp = null,
    pending = [],
    generation = 0,
    loading = false,
    sequence = ''

  function clear() {
    followUp = null
    generation++
    pending = []
    loading = false
    const old = current
    current = null
    if (old?.node) {
      const t = ctx.currentTime
      old.gain.gain.setTargetAtTime(0, t, 0.005)
      old.node.stop(t + 0.025)
    } else if (old?.utterance) speech.cancel()
  }

  function playNext(clips, delay) {
    while (pending.length && !clips.has(pending[0])) pending.shift()
    if (!pending.length) return
    const id = pending.shift()
    if (!decoded.has(id)) decoded.set(id, recordedLine(ctx, clips.get(id)))
    const { buffer, envelope } = decoded.get(id)
    const node = ctx.createBufferSource()
    const gain = ctx.createGain()
    node.buffer = buffer
    node.connect(gain).connect(output)
    const start = ctx.currentTime + delay
    current = { id, node, start, gain, envelope }
    node.onended = () => {
      node.disconnect()
      gain.disconnect()
      if (current?.node !== node) return
      current = null
      playNext(clips, 0.095)
    }
    node.start(start)
  }

  function fallback(text) {
    if (!text || !speech || !globalThis.SpeechSynthesisUtterance) return
    try {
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
      current = { utterance: line, mode: sequence }
      line.onend = line.onerror = () => {
        if (current?.utterance !== line) return
        current = null
        const next = followUp
        followUp = null
        if (next) fallback(next)
      }
      speech.speak(line)
    } catch {
      current = null
    }
  }

  function busy() {
    return loading || current !== null
  }

  function say(ids, text, mode = 'replace', delay = 0.04) {
    if (mode === 'quiet' && busy()) return
    if (mode === 'bonus' && busy()) {
      // A quick second tap should still get a roar, after the bubble instructions.
      if (current?.node && sequence !== 'prank' && current.id !== ids[0] && !pending.includes(ids[0])) {
        pending.push(...ids)
      }
      return
    }
    // The same tap can start a prank and earn a greeting. Keep the joke,
    // even when its samples are still loading, and skip the second prompt.
    if (mode === 'follow' && sequence === 'prank' && busy()) return
    // A new costume needs its own response while that costume is visible.
    if (mode === 'prank' && current?.mode === 'prank') clear()
    const follow = mode === 'follow'
    sequence = mode
    // Finish a spoken introduction, keeping only the newest reaction.
    // A recording can fade immediately via clear() below.
    if (current?.utterance) {
      followUp = text && text !== current.utterance.text ? text : null
      return
    }
    if (follow && current?.node) {
      pending = ids.slice()
      return
    }
    clear()
    const request = generation
    loading = true
    bank.then((clips) => {
      // A tap, mute or return home may have superseded this request while downloading.
      if (request !== generation) return
      loading = false
      if (!clips || !ids.every((id) => clips.has(id))) return fallback(text)
      pending = ids.slice()
      playNext(clips, delay)
    })
  }

  function expression() {
    if (!current?.node) return null
    const t = ((ctx.currentTime - current.start) * rate) / frame
    const k = Math.floor(t)
    const a = current.envelope[k] || 0,
      b = current.envelope[k + 1] || 0
    return a + (b - a) * (t - k)
  }

  function answered() {
    // The child acted but the scene is still visible. Let the recorded
    // phrase finish, dropping the rest (e.g. the question after Peekaboo).
    followUp = null
    pending = []
    if (sequence !== 'prank' && (loading || current?.utterance || current?.start > ctx.currentTime)) clear()
  }

  function dismiss() {
    // Discard any guide for a picture or dinosaur that has gone away.
    // Let a joke play for as long as Dad is still wearing it.
    if (sequence !== 'prank') clear()
    else answered()
  }
  return { say, clear, answered, dismiss, busy, expression, speaking: () => !!current?.utterance }
}
