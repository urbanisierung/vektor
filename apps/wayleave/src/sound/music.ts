/**
 * Slow generated music: eight-second bars of soft chords that wander between neighbours, a bass, and
 * a few bell notes walking the pentatonic scale. Now and then it falls silent for a while.
 */
import { filter, gain, oscillator } from "./kit";

const BAR = 8;

/** Semitones above C3. Each chord lists those it may move to. */
const CHORDS = [
  { notes: [0, 7, 11, 16], next: [1, 2, 3] },
  { notes: [-3, 4, 7, 12], next: [2, 3, 4] },
  { notes: [5, 9, 12, 16], next: [0, 3, 4] },
  { notes: [-5, 2, 9, 12], next: [0, 1] },
  { notes: [2, 9, 12, 17], next: [3, 0] },
] as const;
const SCALE = [12, 14, 16, 19, 21, 24, 26, 28, 31] as const;

const hertz = (semitones: number): number => 130.81 * 2 ** (semitones / 12);
const pick = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)]!;

export function createMusic(ctx: AudioContext, to: AudioNode) {
  const soft = filter(ctx, "lowpass", 1100);
  soft.connect(to);
  /** A voice that rests at zero: a few oscillators behind one level. */
  const voice = (into: AudioNode, ...partials: [OscillatorType, number, number][]) => {
    const level = gain(ctx, 0, into);
    const oscillators = partials.map(([type, ratio, loud]) => ({
      frequency: oscillator(ctx, type, 220 * ratio, gain(ctx, loud, level)).frequency,
      ratio,
    }));
    return { level: level.gain, oscillators };
  };
  type Voice = ReturnType<typeof voice>;
  const pad = [0, 1, 2, 3].map(() => voice(soft, ["triangle", 1, 0.5], ["triangle", 1.004, 0.5]));
  const bass = voice(to, ["sine", 0.5, 1]);
  const bell = voice(to, ["sine", 1, 1], ["sine", 2, 0.2], ["sine", 3, 0.05]);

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

  let wait = 2;
  let chord = 0;
  let step = 4;
  let bars = 0;

  return {
    update(dt: number): void {
      if ((wait -= dt) > 0) return;
      // After some eight bars, a breath of quiet.
      if (bars > 6 && Math.random() < 0.35) {
        bars = 0;
        wait = BAR * (1 + Math.random() * 2);
        return;
      }
      bars++;
      wait = BAR;
      const at = ctx.currentTime + 0.1;
      const notes = CHORDS[chord]!.notes;
      // A voice ends just short of the bar, so that its next note starts from rest.
      for (let i = 0; i < pad.length; i++)
        note(pad[i]!, hertz(notes[i]!), at, 0.03, 2.5, BAR - 0.05);
      note(bass, hertz(notes[0]), at, 0.06, 1, BAR - 0.05);
      // Up to four bell notes, on seconds 0, 2, 4, 6, each near the last.
      for (let beat = 0; beat < 4; beat++) {
        if (Math.random() < 0.55) continue;
        step = Math.min(SCALE.length - 1, Math.max(0, step + pick([-2, -1, -1, 1, 1, 2])));
        note(bell, hertz(SCALE[step]!), at + beat * 2 + pick([0, 0, 0.5]), 0.06, 0.03, 1.4);
      }
      chord = pick(CHORDS[chord]!.next);
    },
  };
}
