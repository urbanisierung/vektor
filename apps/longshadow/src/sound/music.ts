/** Sparse music: a place's notes of the one tune on a dulcimer over soft strings, and the held note of the shade. */
import { dial, filter, gain, oscillator, shot } from "./kit";
import { PHRASES, TUNE, hertz, pluck } from "./mix";

/** Seconds between two notes. */
const BEAT = 0.75;

export function createMusic(ctx: AudioContext, to: AudioNode) {
  const phrases = gain(ctx, 1, to);
  const held = gain(ctx, 0, to);
  const soft = filter(ctx, "lowpass", 900);
  soft.connect(held);
  for (const [hz, level] of [
    [hertz(-12), 0.05],
    [hertz(-12) * 1.003, 0.04],
    [hertz(-5), 0.015],
  ] as const) {
    const osc = oscillator(ctx, "triangle", hz);
    osc.connect(gain(ctx, level, soft));
    osc.start();
  }

  const strings = new Map<number, AudioBuffer>();
  for (const note of TUNE) {
    if (strings.has(note)) continue;
    const data = pluck(ctx.sampleRate, hertz(note), 3);
    const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    strings.set(note, buffer);
  }

  function play(notes: readonly number[]): number {
    for (let i = 0; i < notes.length; i++) {
      const source = ctx.createBufferSource();
      source.buffer = strings.get(notes[i]!)!;
      shot(ctx, source, null, phrases, 0.22, 3, i * BEAT, 0.002);
    }
    const seconds = notes.length * BEAT + 3;
    // A soft chord under it, on the first note.
    for (const detune of [-6, 7]) {
      const osc = oscillator(ctx, "sawtooth", hertz(notes[0]! - 12));
      osc.detune.value = detune;
      shot(ctx, osc, filter(ctx, "lowpass", 700), phrases, 0.02, seconds, 0, seconds / 2);
    }
    return seconds;
  }

  const phraseLevel = dial(phrases.gain, 0.6);
  const heldLevel = dial(held.gain, 1.2);
  let wait = 6;

  return {
    update(dt: number, shade: number, place: number, evening: boolean): void {
      const at = ctx.currentTime;
      phraseLevel(1 - shade, at);
      heldLevel(shade, at);
      if ((wait -= dt) > 0 || shade > 0.5) return;
      wait = play(evening ? TUNE : PHRASES[place]!) + 14 + Math.random() * 16;
    },
  };
}

export type Music = ReturnType<typeof createMusic>;
