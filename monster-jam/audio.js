// Local synth: wobbling honks, cartoon glissandos, a little engine and reward arpeggios.
const voices = {
  pumpkin: [175, 42, 0.21, 'sawtooth'],
  ghost: [480, 1200, 0.38],
  potty: [122, 38, 0.41, 'sawtooth'],
  cake: [330, 70, 0.18],
  jelly: [158, 620, 0.28],
  chicken: [750, 490, 0.12, 'triangle'],
  duck: [410, 255, 0.18, 'square'],
  fish: [300, 990, 0.11],
  alien: [900, 430, 0.18, 'square'],
  cheese: [200, 57, 0.34, 'sawtooth'],
  hop: [170, 620, 0.32],
  land: [105, 35, 0.18, 'triangle'],
  ramp: [110, 1030, 0.6],
  tap: [470, 780, 0.09],
  honk: [340, 257, 0.28, 'square'],
};
export function sound() {
  let ctx,
    master,
    engine,
    motor,
    muted = false;
  function start() {
    if (!window.AudioContext || muted) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      engine = ctx.createOscillator();
      engine.type = 'triangle';
      motor = ctx.createGain();
      motor.gain.value = 0;
      engine.connect(motor).connect(master);
      engine.start();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function tone(a, b, length, type = 'sine', delay = 0, volume = 0.32) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(type === 'square' ? 0.13 : volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length + 0.055);
    o.connect(gain).connect(master);
    o.start(t);
    o.stop(t + length + 0.07);
  }
  function play(name) {
    if (name === 'win') {
      [523, 659, 784, 1047, 1318].forEach((n, i) => tone(n, n, 0.37, 'triangle', i * 0.092, 0.44));
    } else {
      tone(...voices[name]);
      if (['duck', 'chicken', 'honk', 'fish', 'alien'].includes(name)) {
        const [a, b, length, type] = voices[name];
        tone(a * 1.23, b * 0.95, length * 1.6, type, length * 0.84);
      }
      if (name === 'potty' || name === 'cheese')
        for (let i = 0; i < 7; i++) tone(110 - i * 6, 48, 0.065, 'square', i * 0.054);
      if (name === 'jelly' || name === 'ghost') tone(voices[name][1], 155, 0.32, 'sine', 0.13);
    }
  }
  function rev(speed) {
    if (!ctx) return;
    engine.frequency.setTargetAtTime(48 + speed * 3.8, ctx.currentTime, 0.06);
    motor.gain.setTargetAtTime(speed > 1 ? 0.1 : 0, ctx.currentTime, 0.06);
  }
  return {
    start,
    play,
    rev,
    mute(value) {
      muted = value;
      if (master) master.gain.value = value ? 0 : 0.32;
    },
  };
}
