/** Every sound is made here, nothing is loaded. Large things sound deep, small ones high, and what changes glides from one to the other. */
import { buzz, resumeSound } from "@vektor/shell";
import type { What } from "../core/world";

export interface Sound {
  volume(sound: number, music: number): void;
  /** `n`: size or force. `from`: the size that the giver has now. */
  play(what: What | "button" | "done" | "slip", n?: number, from?: number): void;
  update(wing: number, playing: boolean): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** A thing's own note. */
const note = (size: number): number => 560 / Math.max(0.6, Math.abs(size)) ** 0.75;
/** Per wing: how fast, what key, and eight bars of chords as steps from it. */
const WALTZ: readonly {
  beat: number;
  key: number;
  bars: readonly (readonly number[])[];
  tune: readonly number[];
}[] = [
  { beat: 0.5, key: 60, bars: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [0, 4, 7], [2, 5, 9], [7, 11, 17], [0, 4, 7]], tune: [16, -1, 19, 21, 19, -1, 17, 16, 14, 14, -1, -1, 12, 14, 16, 17, -1, 21, 19, 17, 14, 12, -1, -1] }, // prettier-ignore
  { beat: 0.46, key: 65, bars: [[0, 4, 9], [2, 5, 9], [7, 10, 14], [0, 4, 7], [9, 13, 16], [2, 5, 9], [7, 11, 14], [0, 4, 7]], tune: [12, 14, 16, 17, -1, 14, 19, -1, 17, 16, -1, -1, 13, 16, 19, 17, -1, 14, 11, 14, 17, 16, -1, -1] }, // prettier-ignore
  { beat: 0.54, key: 62, bars: [[0, 4, 7, 11], [7, 11, 14], [9, 12, 16], [4, 7, 11], [5, 9, 12], [0, 4, 7], [2, 5, 9], [7, 11, 14]], tune: [23, -1, 19, 21, -1, 19, 16, -1, -1, 14, 16, 19, 21, -1, 17, 16, -1, 12, 14, 17, 16, 14, -1, -1] }, // prettier-ignore
  { beat: 0.56, key: 58, bars: [[0, 4, 7], [4, 8, 11], [9, 12, 16], [5, 9, 12], [2, 5, 9], [7, 11, 14], [0, 4, 7], [7, 11, 14]], tune: [16, 19, -1, 20, 16, -1, 21, 19, 16, 17, -1, -1, 14, 17, 21, 19, -1, 17, 16, -1, 12, 14, -1, -1] }, // prettier-ignore
  { beat: 0.6, key: 57, bars: [[0, 3, 7], [5, 8, 12], [7, 11, 14], [0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14], [0, 3, 7]], tune: [15, -1, 14, 12, -1, 8, 11, -1, 14, 15, -1, -1, 12, 15, 19, 17, -1, 15, 14, 11, 7, 12, -1, -1] }, // prettier-ignore
  { beat: 0.62, key: 55, bars: [[0, 4, 7], [9, 12, 16], [2, 5, 9], [7, 11, 14], [4, 7, 11], [5, 9, 12], [7, 11, 17], [0, 4, 7]], tune: [19, -1, 16, 24, -1, 21, 17, 21, -1, 19, -1, -1, 23, -1, 19, 21, -1, 17, 14, 17, 19, 16, -1, -1] }, // prettier-ignore
];

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let noise: AudioBuffer;
  let [loud, tune, want, live, beat, next] = [0.8, 0.5, -1, 0, 0, 0];
  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -16;
    limit.connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = loud;
    music = c.createGain();
    music.gain.value = 0;
    sfx.connect(limit);
    music.connect(limit);
    // Long corridors.
    const echo = c.createDelay(1);
    echo.delayTime.value = 0.19;
    const less = c.createGain();
    less.gain.value = 0.26;
    const dull = c.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 2200;
    for (const from of [sfx, music]) from.connect(echo);
    echo.connect(dull).connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);
  const tone = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
    out = sfx,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 48) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long * 0.6);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.02);
    live++;
    o.addEventListener("ended", () => live--);
  };
  const hiss = (type: BiquadFilterType, f: number, gain: number, long: number, wait = 0): void => {
    if (!ctx || live > 48) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(sfx);
    s.start(at, Math.random() * 0.8, long + 0.05);
    live++;
    s.addEventListener("ended", () => live--);
  };
  /** A bar of a vibraphone. */
  const bar = (f: number, gain: number, long: number, wait = 0, out = sfx): void => {
    tone(f, gain, long, "sine", wait, f, out);
    tone(f * 4, gain * 0.16, long * 0.35, "sine", wait, f * 4, out);
  };
  return {
    volume(sound, songs) {
      [loud, tune, want] = [sound, songs, -1];
      if (ctx) sfx.gain.setTargetAtTime(sound, ctx.currentTime, 0.05);
    },
    play(what, n = 1, from = 1) {
      if (!ctx) return;
      switch (what) {
        case "button":
          hiss("bandpass", 2400, 0.12, 0.04);
          tone(900, 0.04, 0.05, "triangle");
          break;
        case "slip":
          hiss("highpass", 3200, 0.07, 0.13);
          hiss("highpass", 2400, 0.05, 0.09, 0.09);
          break;
        case "hook":
          tone(500, 0.07, 0.16, "triangle", 0, 820);
          break;
        case "give": {
          // One goes up as it shrinks, the other down as it grows.
          const [a0, a1, b0, b1] = [note(from + 1), note(from), note(n - 1), note(n)];
          tone(a0, 0.09, 0.3, "triangle", 0, a1);
          tone(b0, 0.17, 0.5, "sine", 0.09, b1);
          tone(b0 * 2, 0.05, 0.36, "triangle", 0.09, b1 * 2);
          bar(b1 * 2, 0.07, 0.7, 0.26);
          buzz(12);
          break;
        }
        case "refuse":
          tone(190, 0.1, 0.09, "triangle");
          tone(160, 0.1, 0.13, "triangle", 0.1);
          break;
        case "pick":
          hiss("bandpass", 900, 0.12, 0.09);
          tone(300, 0.06, 0.12, "sine", 0, 430);
          break;
        case "put":
          hiss("lowpass", 700, 0.2, 0.09);
          break;
        case "jump":
          hiss("bandpass", 500 + 900 / n, 0.06, 0.13);
          break;
        case "land":
          hiss("lowpass", 420, Math.min(0.3, n * 0.018), 0.12);
          break;
        case "thud":
          tone(Math.max(38, 170 / Math.sqrt(1 + n * 0.12)), Math.min(0.4, 0.05 + n * 0.005), 0.26, "sine", 0, 34); // prettier-ignore
          hiss("lowpass", 900, Math.min(0.22, n * 0.004), 0.1);
          break;
        case "step":
          hiss("lowpass", 1500 / (1 + n * 0.4), 0.035 + 0.008 * n, 0.05);
          break;
        case "throw":
          tone(160, 0.2, 0.4, "triangle", 0, 720);
          break;
        case "on":
          bar(hertz(76), 0.13, 1);
          bar(hertz(83), 0.1, 1.2, 0.1);
          break;
        case "off":
          bar(hertz(71), 0.08, 0.5);
          break;
        case "open":
        case "shut":
          for (let i = 0; i < 7; i++) hiss("bandpass", 1100 + 60 * (what === "open" ? i : -i), 0.09, 0.05, i * 0.055); // prettier-ignore
          break;
        case "tick":
          tone(1500 / Math.max(1, n) ** 0.4, 0.05, 0.05, "triangle");
          break;
        case "undo":
          tone(620, 0.08, 0.2, "triangle", 0, 380);
          break;
        case "reset":
          hiss("bandpass", 1400, 0.12, 0.3);
          tone(700, 0.07, 0.4, "triangle", 0, 230);
          break;
        case "fell":
        case "lost":
          tone(420, 0.1, 0.4, "sine", 0, 160);
          break;
        case "done":
          [67, 72, 76, 79, 84].forEach((m, i) => bar(hertz(m), 0.12, 1.6, i * 0.09));
      }
    },
    update(wing, playing) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const target = tune * (playing ? 0.8 : 1);
      if (target !== want) {
        want = target;
        music.gain.setTargetAtTime(target, now, 0.4);
      }
      if (tune <= 0) return;
      const { beat: long, key, bars, tune: melody } = WALTZ[wing] ?? WALTZ[0]!;
      if (next < now - 0.5) next = now + 0.1;
      while (next < now + 0.15) {
        const wait = next - now;
        const chord = bars[Math.floor(beat / 3) % bars.length]!;
        const third = beat % 3;
        if (third === 0) tone(hertz(key - 24 + chord[0]!), 0.13, long * 2.4, "triangle", wait, hertz(key - 24 + chord[0]!), music); // prettier-ignore
        else for (const c of chord.slice(1)) bar(hertz(key + c - 12), 0.022, long * 1.1, wait, music); // prettier-ignore
        // It plays its tune in two rounds of four and rests in between: one wants to think.
        const round = Math.floor(beat / 24) % 4;
        const m = melody[beat % 24]!;
        if (round < 2 && m >= 0) bar(hertz(key + m), 0.06, long * 2.6, wait + (third === 1 ? 0.02 : 0), music); // prettier-ignore
        beat++;
        next += long;
      }
    },
  };
}
