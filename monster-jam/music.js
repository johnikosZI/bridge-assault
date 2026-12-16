// Each score runs for 24 bars in 4/4. Keep just the selected course decoded.
const songs = [
  [new URL('./music/midnight-motor.mp3', import.meta.url), 150],
  [new URL('./music/candy-carnival.mp3', import.meta.url), 160],
  [new URL('./music/black-lagoon.mp3', import.meta.url), 168],
  [new URL('./music/orbital-ooze.mp3', import.meta.url), 144],
];

export function soundtrack(ctx, master) {
  const volume = ctx.createGain();
  const level = 0.49;
  volume.gain.value = level;
  volume.connect(master);
  let selected,
    source,
    buffer,
    loading,
    started,
    position = 0;
  let active = false;
  function stop() {
    if (!source) return;
    position = (position + ctx.currentTime - started) % (source.loopEnd - source.loopStart);
    source.stop();
    source.disconnect();
    source = null;
  }
  function play() {
    if (!active || !buffer || source) return;
    const duration = (24 * 4 * 60) / songs[selected][1];
    // Some decoders retain MP3 encoder delay and end padding.
    const lead = buffer.duration - duration > 0.025 ? 1105 / 44100 : 0;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = lead;
    source.loopEnd = Math.min(buffer.duration, lead + duration);
    source.connect(volume);
    started = ctx.currentTime;
    source.start(started, lead + position);
  }
  async function load(track, request) {
    try {
      const response = await fetch(songs[track][0], { signal: request.signal });
      if (!response.ok) return;
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      if (request.signal.aborted) return;
      buffer = decoded;
      play();
    } catch {
      // A course change can interrupt a download. Effects work independently.
    } finally {
      if (loading === request) loading = null;
    }
  }
  function update(track, playing) {
    if (selected !== track) {
      stop();
      loading?.abort();
      loading = buffer = null;
      selected = track;
      position = 0;
    }
    active = track != null && playing;
    if (!active) return stop();
    if (buffer) play();
    else if (!loading) {
      loading = new AbortController();
      void load(track, loading);
    }
  }
  function duck(seconds) {
    const now = ctx.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(level * 0.4, now, 0.025);
    volume.gain.setTargetAtTime(level, now + seconds, 0.14);
  }
  return { update, duck };
}
