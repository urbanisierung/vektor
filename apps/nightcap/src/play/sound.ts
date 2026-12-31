/**
 * Every sound is made here, nothing is loaded. The sleepers snore in time, and over them goes a lullaby that begins alone, as a music box, and
 * gains a voice with every sleeper who comes home.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { What } from "../core/world";

export interface Heard {
  /** How many walk in their sleep, and which share of all is home, 0..1. */
  sleepers: number;
  home: number;
  playing: boolean;
  /** Time stands still, or is wound. */
  still: boolean;
  back: boolean;
  /** Somebody sits up frightened. */
  awake: boolean;
}
export type Own = "button" | "pick" | "jump" | "won" | "failed" | "mark" | "page" | "draw";
export interface Sound {
  volume(sound: number, music: number): void;
  /** `n`: which of several. */
  play(what: What | Own, n?: number): void;
  update(heard: Heard): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Quavers of the lullaby: three beats to a bar, sixteen bars. */
const STEP = 0.36;
const BAR = 6;
const REST = 0;
/** One bar a row, one number for each quaver. */
const TUNE = [
  [67, 0, 0, 64, 0, 65], [67, 0, 72, 0, 71, 0], [69, 0, 0, 65, 0, 67], [69, 0, 0, 0, 0, 0],
  [65, 0, 0, 62, 0, 64], [65, 0, 71, 0, 69, 0], [67, 0, 0, 64, 0, 62], [64, 0, 0, 0, 0, 0],
  [72, 0, 0, 71, 0, 69], [71, 0, 67, 0, 64, 0], [69, 0, 0, 67, 0, 65], [67, 0, 0, 0, 64, 0],
  [62, 0, 65, 0, 69, 0], [67, 0, 0, 65, 0, 62], [60, 0, 64, 0, 62, 0], [60, 0, 0, 0, 0, 0],
].flat(); // prettier-ignore
/** Bass and chord of each bar. */
const CHORDS: readonly (readonly [number, number, number, number])[] = [
  [48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [41, 65, 69, 72],
  [50, 62, 65, 69], [43, 62, 65, 71], [48, 64, 67, 72], [48, 60, 64, 67],
  [45, 64, 69, 72], [40, 64, 67, 71], [41, 65, 69, 72], [48, 64, 67, 72],
  [50, 62, 65, 69], [43, 62, 65, 71], [43, 60, 65, 71], [48, 60, 64, 67],
]; // prettier-ignore
/** Those of the scale on C, for the second voice a third below. */
const SCALE = [0, 2, 4, 5, 7, 9, 11];
export function third(midi: number): number {
  const [octave, k] = [Math.floor(midi / 12), SCALE.indexOf(midi % 12)];
  if (k < 0) return midi - 3;
  return k >= 2 ? octave * 12 + SCALE[k - 2]! : (octave - 1) * 12 + SCALE[k + 5]!;
}

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let filter: BiquadFilterNode;
  let noise: AudioBuffer;
  let [loud, tune, want, live, step, next] = [0.8, 0.6, -1, 0, 0, 0];
  /** When a kind of sound was last made: many at once are one. */
  const last = new Map<string, number>();

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -15;
    limit.connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = loud;
    sfx.connect(limit);
    music = c.createGain();
    music.gain.value = 0;
    filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 9000;
    music.connect(filter).connect(limit);
    const echo = c.createDelay(1);
    echo.delayTime.value = STEP * 1.5;
    const less = c.createGain();
    less.gain.value = 0.28;
    filter.connect(echo).connect(less).connect(limit);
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
    if (!ctx || live > 56) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.02);
    live++;
    o.addEventListener("ended", () => live--);
  };
  const hiss = (
    type: BiquadFilterType,
    f: number,
    gain: number,
    long: number,
    wait = 0,
    to = f,
    out = sfx,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 56) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.setValueAtTime(f, at);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(to, at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(out);
    s.start(at, Math.random() * 0.9);
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  /** Struck metal or glass: a tone and two that do not fit. */
  const chime = (f: number, gain: number, long: number, wait = 0, out = sfx): void => {
    tone(f, gain, long, "sine", wait, f, out);
    tone(f * 2.76, gain * 0.35, long * 0.5, "sine", wait, f * 2.76, out);
    tone(f * 5.4, gain * 0.14, long * 0.22, "sine", wait, f * 5.4, out);
  };
  const DREAM = [55, 79, 62, 50, 72, 67, 74, 43, 76];

  const sounds: Partial<Record<What | Own, (n: number) => void>> = {
    out: () => tone(170, 0.05, 0.16, "triangle", 0, 120),
    give: (n) => {
      const f = hertz(DREAM[n - 1] ?? 72);
      for (const [i, k] of [1, 1.25, 1.5, 2].entries()) chime(f * k, 0.07, 0.7, i * 0.055);
      buzz(12);
    },
    pass: (n) => {
      const f = hertz(DREAM[n - 1] ?? 72);
      chime(f * 1.5, 0.05, 0.4);
      chime(f * 2, 0.045, 0.5, 0.09);
    },
    take: () => tone(700, 0.06, 0.3, "sine", 0, 260),
    refuse: () => {
      tone(196, 0.07, 0.11, "triangle");
      tone(175, 0.07, 0.16, "triangle", 0.11);
    },
    home: (n) => {
      // Each finds the next step of the scale.
      const f = hertz(72 + SCALE[n % 7]!);
      chime(f, 0.085, 1.1);
      chime(f * 1.5, 0.05, 1.2, 0.12);
      hiss("lowpass", 700, 0.09, 0.35, 0.3, 200);
    },
    land: (n) => hiss("lowpass", 420, Math.min(0.2, 0.05 + n * 0.008), 0.16, 0, 120),
    thud: () => {
      tone(110, 0.3, 0.3, "sine", 0, 45);
      hiss("lowpass", 900, 0.2, 0.2, 0, 150);
      buzz(40);
    },
    splash: () => {
      hiss("bandpass", 900, 0.32, 0.5, 0, 2600);
      hiss("lowpass", 500, 0.2, 0.7, 0.08, 200);
      buzz(40);
    },
    wake: () => tone(420, 0.09, 0.22, "triangle", 0, 900),
    shout: () => {
      for (const [i, f] of [520, 660, 610].entries()) tone(f, 0.07, 0.24, "sawtooth", i * 0.04, f * 0.62); // prettier-ignore
    },
    nod: () => tone(480, 0.06, 0.6, "sine", 0, 210),
    pillow: () => hiss("lowpass", 800, 0.12, 0.14, 0, 260),
    dig: () => hiss("bandpass", 1500, 0.08, 0.1, 0, 700),
    spoon: () => {
      hiss("bandpass", 1100, 0.07, 0.1, 0, 600);
      tone(1250, 0.02, 0.05);
    },
    through: () => hiss("highpass", 1800, 0.07, 0.3, 0, 4000),
    float: () => hiss("bandpass", 600, 0.07, 0.8, 0, 1500),
    climb: () => tone(300, 0.05, 0.12, "square", 0, 380),
    swim: () => hiss("bandpass", 500, 0.16, 0.5, 0, 1200),
    hiss: () => {
      hiss("highpass", 3200, 0.2, 0.55);
      tone(740, 0.09, 0.4, "sawtooth", 0.05, 380);
    },
    bell: () => {
      chime(392, 0.24, 2.6);
      chime(392, 0.16, 2.2, 0.42);
    },
    cock: () => {
      for (const [i, [f, to, long]] of ([[620, 700, 0.13], [700, 780, 0.12], [820, 1050, 0.2], [1040, 560, 0.55]] as const).entries()) tone(f, 0.12, long, "sawtooth", [0, 0.16, 0.32, 0.52][i]!, to); // prettier-ignore
    },
    glass: () => {
      hiss("highpass", 4200, 0.28, 0.4);
      for (let i = 0; i < 7; i++) chime(1800 + ((i * 677) % 1900), 0.05, 0.35, i * 0.045);
      buzz(50);
    },
    board: () => {
      hiss("lowpass", 1700, 0.28, 0.16);
      tone(150, 0.22, 0.25, "triangle", 0.02, 60);
      tone(210, 0.1, 0.1, "square", 0.09, 90);
    },
    saw: () => {
      tone(240, 0.07, 0.35, "sawtooth", 0, 330);
      tone(120, 0.2, 0.2, "sine", 0.24, 60);
    },
    stork: () => {
      for (let i = 0; i < 6; i++) hiss("bandpass", 1900, 0.12, 0.03, i * 0.07);
    },
    strike: () => {
      tone(95, 0.18, 0.2, "triangle", 0, 60);
      chime(262, 0.1, 1.6, 0.06);
    },
    slide: () => {
      hiss("lowpass", 260, 0.5, 2.2, 0, 90);
      hiss("bandpass", 900, 0.09, 1.7, 0.1, 350);
    },
    line: () => {
      tone(330, 0.08, 0.5, "triangle", 0, 520);
      hiss("bandpass", 2300, 0.05, 0.5);
    },
    lost: () => tone(330, 0.07, 0.5, "sine", 0, 140),
    failed: () => {
      for (const [i, m] of [67, 65, 62, 60].entries())
        tone(hertz(m - 12), 0.09, 0.9, "triangle", i * 0.24);
    },
    button: () => tone(520, 0.05, 0.07, "triangle", 0, 400),
    pick: (n) => chime(hertz(DREAM[n - 1] ?? 72), 0.045, 0.3),
    jump: () => tone(640, 0.03, 0.05, "sine", 0, 720),
    draw: () => hiss("lowpass", 1200, 0.05, 0.05),
    page: () => hiss("bandpass", 1700, 0.07, 0.18, 0, 900),
    mark: (n) => {
      chime(hertz([76, 79, 84][n] ?? 84), 0.1, 1.4);
      chime(hertz([64, 67, 72][n] ?? 72), 0.06, 1.2);
    },
    won: () => {
      for (const [i, m] of [60, 64, 67, 72, 76, 79].entries()) chime(hertz(m), 0.09, 2, i * 0.13);
    },
  };
  const REST_OF: Partial<Record<What | Own, number>> = { dig: 0.09, spoon: 0.09, out: 0.1, pillow: 0.05, land: 0.05, pass: 0.05, wake: 0.06, shout: 0.12, refuse: 0.15, jump: 0.03, draw: 0.05 }; // prettier-ignore

  const heard: Heard = { sleepers: 0, home: 0, playing: false, still: false, back: false, awake: false }; // prettier-ignore
  /** One quaver, `wait` seconds from now. */
  const beat = (wait: number): void => {
    const [bar, k] = [Math.floor(step / BAR) % 16, step % BAR];
    const chord = CHORDS[bar]!;
    const m = TUNE[bar * BAR + k]!;
    const { home, playing, sleepers } = heard;
    // How many voices: the box alone at first.
    const v = playing ? 1 + home * 7 : 3;
    const voice = (f: number, gain: number, long: number, type: OscillatorType = "sine"): void => tone(f, gain, long, type, wait, f, music); // prettier-ignore
    if (m !== REST) {
      chime(hertz(m + 12), 0.075, 1.3, wait, music);
      if (v > 2.6) voice(hertz(third(m)), 0.045, 0.9, "triangle");
      if (v > 5.5) voice(hertz(m), 0.03, 1.1, "sawtooth");
    }
    if (k === 0) {
      if (v > 1.7) voice(hertz(chord[0]), 0.13, 1.9, "triangle");
      if (v > 4.2) for (const n of chord.slice(1)) voice(hertz(n), 0.026, 2.1, "triangle");
      if (v > 7) chime(hertz(chord[3] + 12), 0.06, 2.4, wait, music);
    }
    if (v > 3.4 && k % 2 === 1) voice(hertz(chord[1 + ((k >> 1) % 3)]! + 12), 0.03, 0.5);
    if (v > 6.3 && (k === 2 || k === 4)) voice(hertz(chord[1]), 0.035, 0.35, "triangle");
    // They breathe in on one and out on four, some of them a little late.
    if (playing && sleepers > 0 && !heard.awake) {
      const many = Math.min(3, 1 + sleepers / 9);
      if (k === 0) hiss("bandpass", 340, 0.045 * many, 0.75, wait, 620, music);
      if (k === 3) {
        hiss("bandpass", 520, 0.035 * many, 0.8, wait, 200, music);
        tone(74 + 9 * (bar % 3), 0.05 * many, 0.55, "sawtooth", wait, 58, music);
      }
      if (sleepers > 6 && k === 4)
        tone(1300, 0.008, 0.5, "sine", wait, 900 + 70 * (bar % 4), music);
    }
  };
  return {
    volume(sound, songs) {
      [loud, tune] = [sound, songs];
      if (!ctx) return;
      sfx.gain.setTargetAtTime(loud, ctx.currentTime, 0.05);
      want = -1;
    },
    play(what, n = 0) {
      if (!ctx || loud === 0) return;
      const now = ctx.currentTime;
      if (now - (last.get(what) ?? -9) < (REST_OF[what] ?? 0.02)) return;
      last.set(what, now);
      sounds[what]?.(n);
    },
    update(now) {
      Object.assign(heard, now);
      if (!ctx || ctx.state !== "running") return;
      const t = ctx.currentTime;
      // Somebody frightened, and the tune holds its breath.
      const level = tune * (heard.awake ? 0.35 : 1);
      if (level !== want) music.gain.setTargetAtTime((want = level), t, 0.25);
      filter.frequency.setTargetAtTime(heard.back ? 420 : heard.still ? 750 : 7000, t, 0.12);
      if (next < t - 1) next = t + 0.1;
      while (next < t + 0.15) {
        if (tune > 0 && !heard.back) beat(next - t);
        next += STEP;
        step = heard.back ? (step + 95) % 96 : (step + 1) % 96;
      }
    },
  };
}
