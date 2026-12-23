/** The evening tune: soft strings, a bass and a few bell-like notes, scheduled a bar at a time. */
import { filter, gain, oscillator } from "./kit";
import { BARS, BEAT, hertz } from "./mix";

export function createMusic(ctx: AudioContext, to: AudioNode) {
  const soft = filter(ctx, "lowpass", 1100);
  soft.connect(to);
  /** A voice that rests at zero: a few oscillators behind one level. */
  const voice = (into: AudioNode, ...partials: [OscillatorType, number, number][]) => {
    const level = gain(ctx, 0, into);
    const oscillators = partials.map(([type, ratio, loud]) => {
      const osc = oscillator(ctx, type, 220 * ratio);
      osc.connect(gain(ctx, loud, level));
      osc.start();
      return { frequency: osc.frequency, ratio };
    });
    return { level: level.gain, oscillators };
  };
  type Voice = ReturnType<typeof voice>;
  const pad = [0, 1, 2, 3].map(() => voice(soft, ["triangle", 1, 0.5], ["triangle", 1.004, 0.5]));
  const bass = voice(to, ["sine", 0.5, 1]);
  const bell = voice(to, ["sine", 1, 1], ["sine", 2, 0.25], ["sine", 3, 0.06]);

  function note(v: Voice, hz: number, at: number, peak: number, rise: number, end: number): void {
    for (let i = 0; i < v.oscillators.length; i++) {
      const o = v.oscillators[i]!;
      o.frequency.setValueAtTime(hz * o.ratio, at);
    }
    v.level.setValueAtTime(0, at);
    v.level.linearRampToValueAtTime(peak, at + rise);
    v.level.exponentialRampToValueAtTime(0.0005, at + end);
    v.level.setValueAtTime(0, at + end);
  }

  let wait = 1;
  let next = 0;

  return {
    update(dt: number): void {
      if ((wait -= dt) > 0) return;
      const bar = BARS[next]!;
      next = (next + 1) % BARS.length;
      const seconds = bar.melody.length * BEAT;
      wait = seconds;
      const at = ctx.currentTime + 0.1;
      // A voice ends just short of the bar, so that its next note starts from rest.
      for (let i = 0; i < pad.length; i++)
        note(pad[i]!, hertz(bar.chord[i]!), at, 0.035, 2.5, seconds - 0.05);
      note(bass, hertz(bar.chord[0]), at, 0.07, 0.8, seconds - 0.05);
      for (let i = 0; i < bar.melody.length; i++) {
        const semitones = bar.melody[i]!;
        if (semitones === null) continue;
        let held = 1;
        while (i + held < bar.melody.length && bar.melody[i + held] === null) held++;
        note(bell, hertz(semitones), at + i * BEAT, 0.08, 0.04, held * BEAT - 0.02);
      }
    },
  };
}
