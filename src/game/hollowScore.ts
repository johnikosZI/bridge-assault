// The Hollow March's own score, baked on the device: a wound-down music box over a bone
// xylophone, a far bell and wind. Pure sample maths, so it can be checked without a browser.

export const SCORE_RATE = 22050;
export type HollowCue = 'march' | 'boss';

/** Semitones above D. A dot rests. Eight bars of eighth notes: Dm Dm Bb A | Dm Gm A Dm. */
const TUNE = [
  '12 . 15 14 12 . 7 .', '12 . 15 19 17 . 15 .', '20 . 17 15 14 . 12 .', '13 . 16 19 16 . 13 .',
  '12 . 15 14 12 . 7 .', '17 . 19 20 22 . 19 .', '21 . 19 16 13 . 16 .', '14 . 12 . . . . .',
];
const ROOTS = [0, 0, -4, -5, 0, 5, -5, 0];
const MINOR = [true, true, false, false, true, true, false, true];
const D2 = 73.42;
const pitch = (semitones: number) => D2 * 2 ** (semitones / 12);

/** One decaying partial, added in place. A two-term recursion, so no trigonometry per sample.
 * Tails wrap round to the start: the loop has no seam. */
function ring(out: Float32Array, at: number, frequency: number, level: number, decay: number) {
  if (frequency > SCORE_RATE * 0.45) return;
  const r = Math.exp(-1 / (decay * SCORE_RATE)), w = (2 * Math.PI * frequency) / SCORE_RATE;
  const k = 2 * r * Math.cos(w), q = r * r;
  let a = 0, b = Math.sin(w) * level;
  const length = Math.min(out.length, Math.ceil(decay * 6 * SCORE_RATE));
  for (let i = 0, j = Math.round(at * SCORE_RATE) % out.length; i < length; i++) {
    // Two milliseconds of attack keeps the strike soft
    out[j] += i < 44 ? (a * i) / 44 : a;
    const next = k * b - q * a;
    a = b;
    b = next;
    if (++j === out.length) j = 0;
  }
}

const BOX: [number, number, number][] = [[1, 1, 0.42], [3.01, 0.28, 0.14], [5.94, 0.13, 0.05]];
const BONE: [number, number, number][] = [[1, 1, 0.055], [3.93, 0.4, 0.024], [9.2, 0.16, 0.012]];
const BELL: [number, number, number][] = [
  [0.5, 0.6, 1.7], [1, 1, 1.2], [1.19, 0.6, 0.95], [1.5, 0.34, 0.75], [2, 0.7, 0.62], [2.66, 0.3, 0.36], [3.98, 0.16, 0.2],
];

function* strike(out: Float32Array, voice: [number, number, number][], at: number, frequency: number, level: number) {
  for (const [ratio, amount, decay] of voice) {
    ring(out, at, frequency * ratio, level * amount, decay);
    yield;
  }
}

function* thump(out: Float32Array, at: number, level: number) {
  ring(out, at, 52, level, 0.11);
  ring(out, at, 88, level * 0.7, 0.045);
  yield;
}

/** Low-passed noise, run round the loop twice so its end meets its start. */
function* wind(out: Float32Array, level: number) {
  let seed = 7, low = 0, slow = 0, gust = 0;
  const turn = (2 * Math.PI) / out.length;
  for (let pass = 0; pass < 2; pass++) {
    for (let from = 0; from < out.length; from += 8192) {
      const to = Math.min(out.length, from + 8192);
      for (let i = from; i < to; i++) {
        // Restart the sequence each pass: the second starts where a loop would
        if (i === 0) seed = 7;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        if (i % 64 === 0) gust = 0.5 + 0.5 * Math.sin(i * turn * 3) * Math.sin(i * turn * 2 + 1);
        low += (0.02 + 0.05 * gust) * (seed / 2147483648 - 1 - low);
        slow += 0.004 * (low - slow);
        if (pass) out[i] += (low - slow) * level * (0.35 + gust);
      }
      yield;
    }
  }
}

/** Held chord: soft sines that swell and sink with each bar. */
function* pad(out: Float32Array, at: number, seconds: number, frequency: number, level: number) {
  const n = Math.round(seconds * SCORE_RATE), start = Math.round(at * SCORE_RATE);
  for (const detune of [0.997, 1.004]) {
    const w = (2 * Math.PI * frequency * detune) / SCORE_RATE, k = 2 * Math.cos(w);
    let a = 0, b = Math.sin(w);
    for (let i = 0, j = start; i < n; i++) {
      const t = i / n;
      out[j] += a * level * 4 * t * (1 - t);
      if (++j === out.length) j = 0;
      if (i % 12000 === 11999) yield;
      const next = k * b - a;
      a = b;
      b = next;
    }
    yield;
  }
}

/** Yields between voices so the bake can be spread over many frames. */
export function* bakeHollowCue(cue: HollowCue): Generator<void, Float32Array<ArrayBuffer>, void> {
  const boss = cue === 'boss';
  const eighth = 30 / (boss ? 138 : 104);
  const bar = eighth * 8;
  const out = new Float32Array(Math.round(bar * 8 * SCORE_RATE));
  yield* wind(out, boss ? 0.5 : 0.85);
  for (let i = 0; i < 8; i++) {
    const at = i * bar, root = ROOTS[i], third = MINOR[i] ? 3 : 4;
    for (const [step, level] of [[0, 0.075], [12, 0.05], [12 + third, 0.034], [19, 0.034]]) {
      yield* pad(out, at, bar, pitch(root + step), boss ? level * 1.2 : level);
    }
    const notes = TUNE[i].split(' ');
    for (let n = 0; n < 8; n++) {
      if (notes[n] === '.') continue;
      yield* strike(out, BOX, at + n * eighth, pitch(Number(notes[n]) + 24), 0.15);
      // In the fight the bones double the tune an octave down, just behind it
      if (boss) yield* strike(out, BONE, at + (n + 0.5) * eighth, pitch(Number(notes[n]) + 12), 0.2);
    }
    if (i % 2 === 0) yield* strike(out, BELL, at, pitch(root + 12), boss ? 0.11 : 0.085);
    // The march is a shuffle of bones: down, down, and a stumble
    for (const n of boss ? [0, 1, 3, 4, 5, 7] : [2, 3, 6]) {
      yield* strike(out, BONE, at + n * eighth, pitch(root + 24 + (n % 2 ? 7 : 0)), n % 2 ? 0.1 : 0.14);
    }
    for (const n of boss ? [0, 3, 4, 6] : [0, 4]) yield* thump(out, at + n * eighth, n ? 0.3 : 0.42);
  }
  // Leave headroom whatever the voices stacked up to
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  for (let i = 0; i < out.length; i++) out[i] *= 0.9 / peak;
  return out;
}

/** The single great bell of the King's toll. */
export function bakeToll(): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(3.4 * SCORE_RATE));
  for (const [ratio, amount, decay] of BELL) ring(out, 0, pitch(12) * ratio, amount * 0.22, decay * 0.5);
  ring(out, 0, 96, 0.3, 0.05);
  // ring() wraps its tails for the loops, so shape the ends of this one-shot
  const fade = SCORE_RATE >> 1;
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
