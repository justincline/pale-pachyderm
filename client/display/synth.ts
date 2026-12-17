import type { SoundId } from './soundFor';

interface Tone { type: OscillatorType; from: number; to?: number; start: number; duration: number; gain: number }

/** One note, `start` seconds from now, sliding to `to` if given. */
function tone(ctx: AudioContext, { type, from, to, start, duration, gain }: Tone, out: AudioNode) {
  const at = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + duration);
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(gain, at + 0.002);
  envelope.gain.exponentialRampToValueAtTime(0.01, at + duration); // Any lower and the tail is too faint to hear.
  envelope.gain.linearRampToValueAtTime(0, at + duration + 0.02);
  osc.connect(envelope).connect(out);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

function swoop(ctx: AudioContext, out: AudioNode) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;
  filter.connect(out);
  tone(ctx, { type: 'sawtooth', from: 700, to: 160, start: 0, duration: 0.3, gain: 0.8 }, filter);
}

const SOUNDS: Record<SoundId, (ctx: AudioContext, out: AudioNode) => void> = {
  start: (ctx, out) =>
    [523, 659, 784].forEach((from, i) => tone(ctx, { type: 'triangle', from, start: i * 0.09, duration: 0.16, gain: 0.8 }, out)),
  open: (ctx, out) => {
    tone(ctx, { type: 'sine', from: 659, start: 0, duration: 0.18, gain: 0.8 }, out);
    tone(ctx, { type: 'sine', from: 988, start: 0.1, duration: 0.25, gain: 0.8 }, out);
  },
  steal: swoop,
  lock: (ctx, out) => {
    swoop(ctx, out);
    for (const start of [0.34, 0.43]) tone(ctx, { type: 'square', from: 2200, start, duration: 0.04, gain: 0.4 }, out);
  },
  finish: (ctx, out) =>
    [523, 659, 784, 1047].forEach((from, i) =>
      tone(ctx, { type: 'triangle', from, start: i * 0.18, duration: i === 3 ? 0.7 : 0.25, gain: 0.8 }, out)),
};

export function playSound(ctx: AudioContext, id: SoundId): void {
  const master = ctx.createGain();
  master.gain.value = 0.3;
  master.connect(ctx.destination);
  SOUNDS[id](ctx, master);
}
