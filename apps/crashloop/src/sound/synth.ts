/**
 * Every sound of the building, computed sample by sample: no files and no node graphs, so that it can
 * be tested without a browser. Results are kept, so ask again as often as you like.
 */
import type { SoundName } from "./names";
import { type Bed, CHORDS, MELODY, type Surface, TEMPO } from "./score";

export interface Clip {
  samples: Float32Array<ArrayBuffer>;
  rate: number;
}

const RATE = 32_000;
/** Loops are long: they get a smaller rate. */
const LOOP_RATE = 24_000;
const TAU = Math.PI * 2;

type Shape = "sine" | "triangle" | "square" | "saw";

interface Tone {
  at?: number;
  hz: number;
  /** Glides there over the length. */
  to?: number;
  seconds: number;
  gain: number;
  shape?: Shape;
  attack?: number;
  release?: number;
  /** Per second of an exponential fade. */
  decay?: number;
  /** Depth as a fraction of `hz`, and hertz. */
  vibrato?: readonly [number, number];
}

interface Noise {
  at?: number;
  seconds: number;
  gain: number;
  /** Hertz: cut off above, cut off below. */
  low?: number;
  high?: number;
  attack?: number;
  release?: number;
  decay?: number;
  /** Slow swell: hertz and depth 0..1. */
  swell?: readonly [number, number];
}

/** Fades in and out at the ends of a sound. */
const envelope = (t: number, length: number, attack: number, release: number): number =>
  Math.min(1, t / attack, (length - t) / release);

/** A buffer being written. `wrap`: what runs past the end comes back at the start, for loops. */
function canvas(duration: number, rate: number, seed: number, wrap = false) {
  const samples = new Float32Array(Math.round(duration * rate));
  let state = seed >>> 0 || 1;
  /** 0..1, the same for the same seed. */
  const random = (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
  const add = (index: number, value: number): void => {
    if (index < samples.length) samples[index]! += value;
    else if (wrap) samples[index % samples.length]! += value;
  };
  const tone = (o: Tone): void => {
    const { hz, to = hz, seconds, gain, shape = "sine", attack = 0.004, decay = 0 } = o;
    const release = o.release ?? Math.min(0.03, seconds / 3);
    const start = Math.round((o.at ?? 0) * rate);
    const length = Math.round(seconds * rate);
    let phase = 0;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      let f = to === hz ? hz : hz * (to / hz) ** (t / seconds);
      if (o.vibrato) f *= 1 + o.vibrato[0] * Math.sin(TAU * o.vibrato[1] * t);
      phase += f / rate;
      const x = phase - Math.floor(phase);
      let v: number;
      if (shape === "sine") v = Math.sin(TAU * x);
      else if (shape === "triangle") v = 1 - 4 * Math.abs(x - 0.5);
      else if (shape === "square") v = Math.tanh(4 * Math.sin(TAU * x));
      else v = 2 * x - 1;
      add(start + i, v * gain * envelope(t, seconds, attack, release) * Math.exp(-decay * t));
    }
  };

  const noise = (o: Noise): void => {
    const { seconds, gain, low = 0, high = 0, attack = 0.002, decay = 0, swell } = o;
    const release = o.release ?? Math.min(0.02, seconds / 3);
    const start = Math.round((o.at ?? 0) * rate);
    const length = Math.round(seconds * rate);
    const a = low ? 1 - Math.exp((-TAU * low) / rate) : 1;
    const b = high ? 1 - Math.exp((-TAU * high) / rate) : 0;
    let soft = 0;
    let softer = 0;
    let floor = 0;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      soft += (random() * 2 - 1 - soft) * a;
      softer += (soft - softer) * a;
      floor += (softer - floor) * b;
      const wave = swell ? 1 - swell[1] * (0.5 + 0.5 * Math.cos(TAU * swell[0] * t)) : 1;
      add(
        start + i,
        (softer - floor) *
          gain *
          wave *
          envelope(t, seconds, attack, release) *
          Math.exp(-decay * t),
      );
    }
  };

  return { samples, rate, random, tone, noise };
}

type Canvas = ReturnType<typeof canvas>;

/** Scales the loudest sample to `peak`: the one place where sounds are balanced. */
function level(c: Canvas, peak: number): Clip {
  const { samples, rate } = c;
  let most = 0;
  for (let i = 0; i < samples.length; i++) most = Math.max(most, Math.abs(samples[i]!));
  const factor = most > 0 ? peak / most : 0;
  for (let i = 0; i < samples.length; i++) samples[i]! *= factor;
  return { samples, rate };
}

const midi = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** A struck bell or glockenspiel bar. */
function bell(c: Canvas, at: number, hz: number, gain: number, seconds: number): void {
  c.tone({ at, hz, gain, seconds, decay: 4 / seconds });
  c.tone({ at, hz: hz * 2.76, gain: gain * 0.25, seconds: seconds * 0.6, decay: 10 / seconds });
  c.tone({ at, hz: hz * 2, gain: gain * 0.2, seconds: seconds * 0.8, decay: 6 / seconds });
}

/** A knock on wood. */
function knock(c: Canvas, at: number, hz: number, gain: number): void {
  c.tone({ at, hz, to: hz * 0.8, gain, seconds: 0.12, decay: 45, attack: 0.001 });
  c.tone({ at, hz: hz * 2.4, gain: gain * 0.35, seconds: 0.06, decay: 80, attack: 0.001 });
  c.noise({ at, seconds: 0.02, gain: gain * 0.6, low: 2500, high: 600, decay: 200 });
}

/** Seconds, peak and how it is made. */
const EFFECTS: Record<SoundName, readonly [number, number, (c: Canvas) => void]> = {
  // Two rising beeps out of 1994.
  pager: [
    0.5,
    0.23,
    (c) => {
      for (const [at, hz] of [
        [0, 1568],
        [0.2, 2093],
      ] as const) {
        c.tone({ at, hz, gain: 0.5, seconds: 0.16, shape: "square", release: 0.01 });
        c.tone({ at, hz: hz * 1.005, gain: 0.3, seconds: 0.16 });
      }
    },
  ],
  // A polite double knock on the desk.
  message: [
    0.34,
    0.4,
    (c) => {
      knock(c, 0, 410, 0.9);
      knock(c, 0.13, 520, 1);
    },
  ],
  sent: [
    0.22,
    0.2,
    (c) => {
      c.tone({ hz: 520, to: 1240, gain: 0.6, seconds: 0.11, attack: 0.02, release: 0.05 });
      c.noise({ seconds: 0.18, gain: 0.5, low: 4000, high: 1500, attack: 0.08, release: 0.09 });
    },
  ],
  // Somebody on the other side types, hesitates, types on.
  typing: [
    0.8,
    0.16,
    (c) => {
      for (const at of [0.01, 0.09, 0.15, 0.27, 0.33, 0.55, 0.61, 0.7]) {
        c.noise({
          at,
          seconds: 0.03,
          gain: 0.6 + c.random() * 0.4,
          low: 3000,
          high: 900,
          decay: 150,
        });
        c.tone({ at, hz: 190 + c.random() * 60, gain: 0.15, seconds: 0.03, decay: 120 });
      }
    },
  ],
  // One ring of a desk phone: the bell's hammer at 20 Hz.
  ring: [
    1.3,
    0.28,
    (c) => {
      for (let i = 0; i < 22; i++) {
        const gain = i % 2 ? 0.45 : 0.55;
        c.tone({ at: 0.005 + i * 0.045, hz: 1180, gain, seconds: 0.2, decay: 22 });
        c.tone({ at: 0.005 + i * 0.045, hz: 1470, gain: gain * 0.7, seconds: 0.2, decay: 26 });
      }
    },
  ],
  pickup: [
    0.3,
    0.55,
    (c) => {
      knock(c, 0, 240, 1);
      c.noise({ at: 0.09, seconds: 0.02, gain: 0.8, low: 5000, high: 1200 });
      c.noise({ at: 0.1, seconds: 0.18, gain: 0.12, low: 3000, high: 500 });
    },
  ],
  hangup: [
    0.55,
    0.3,
    (c) => {
      knock(c, 0, 300, 1);
      knock(c, 0.07, 190, 0.9);
      c.tone({ at: 0.22, hz: 425, gain: 0.25, seconds: 0.12 });
      c.tone({ at: 0.4, hz: 425, gain: 0.25, seconds: 0.12 });
    },
  ],
  // The microphone clicks, somebody blows into it, the gong.
  speaker: [
    2.4,
    0.4,
    (c) => {
      c.noise({ seconds: 0.015, gain: 1.2, low: 4000, high: 200 });
      c.noise({ at: 0.05, seconds: 0.2, gain: 0.25, low: 700, attack: 0.05, release: 0.1 });
      bell(c, 0.3, midi(67), 0.5, 1.2);
      bell(c, 0.62, midi(71), 0.5, 1.2);
      bell(c, 0.94, midi(74), 0.55, 1.45);
    },
  ],
  // Paper off a shelf.
  "page-taken": [
    0.38,
    0.22,
    (c) => {
      c.noise({ seconds: 0.22, gain: 0.8, low: 5000, high: 1800, attack: 0.07, release: 0.1 });
      c.noise({ at: 0.2, seconds: 0.16, gain: 1, low: 7000, high: 2500, decay: 25 });
      knock(c, 0.26, 330, 0.3);
    },
  ],
  "page-turn": [
    0.3,
    0.2,
    (c) => {
      c.noise({ seconds: 0.26, gain: 1, low: 6500, high: 2200, attack: 0.12, release: 0.11 });
      c.noise({ at: 0.22, seconds: 0.05, gain: 0.7, low: 3000, high: 800, decay: 70 });
    },
  ],
  button: [
    0.09,
    0.34,
    (c) => {
      c.tone({ hz: 660, to: 430, gain: 0.8, seconds: 0.06, decay: 60, attack: 0.002 });
      c.noise({ seconds: 0.012, gain: 0.5, low: 5000, high: 1500 });
    },
  ],
  "terminal-on": [
    0.6,
    0.24,
    (c) => {
      knock(c, 0, 160, 0.6);
      c.tone({ at: 0.03, hz: 180, to: 880, gain: 0.35, seconds: 0.3, shape: "triangle" });
      bell(c, 0.3, 1320, 0.4, 0.28);
    },
  ],
  "terminal-off": [
    0.4,
    0.2,
    (c) => {
      c.tone({ hz: 880, to: 140, gain: 0.5, seconds: 0.26, shape: "triangle", release: 0.1 });
      knock(c, 0.24, 150, 0.6);
    },
  ],
  // Heard a thousand times: tiny and dull.
  key: [
    0.05,
    0.1,
    (c) => {
      c.noise({ seconds: 0.03, gain: 1, low: 2800, high: 700, decay: 160 });
      c.tone({ hz: 220, gain: 0.3, seconds: 0.035, decay: 110 });
    },
  ],
  // A sinking minor third over a thud, and something small falls off a shelf.
  breaks: [
    1.4,
    0.45,
    (c) => {
      c.tone({ hz: 90, to: 38, gain: 1, seconds: 0.6, decay: 6 });
      c.noise({ seconds: 0.3, gain: 1.2, low: 500, decay: 14 });
      for (const [at, note] of [
        [0.08, 58],
        [0.42, 55],
      ] as const) {
        c.tone({ at, hz: midi(note), gain: 0.3, seconds: 0.55, shape: "square", decay: 4 });
        c.tone({
          at,
          hz: midi(note) * 1.01,
          gain: 0.3,
          seconds: 0.55,
          shape: "triangle",
          decay: 3,
        });
      }
      bell(c, 0.78, 2350, 0.12, 0.3);
      bell(c, 0.95, 1980, 0.08, 0.35);
    },
  ],
  // The toaster is done: the spring lets go, ding, and four warm notes.
  solved: [
    1.9,
    0.42,
    (c) => {
      knock(c, 0, 200, 0.7);
      c.tone({
        at: 0.02,
        hz: 170,
        to: 560,
        gain: 0.45,
        seconds: 0.28,
        vibrato: [0.14, 24],
        decay: 6,
      });
      bell(c, 0.24, midi(96), 0.4, 0.9);
      const tune = [72, 76, 79, 84];
      for (let i = 0; i < tune.length; i++) {
        const at = 0.5 + i * 0.14;
        const seconds = i === 3 ? 0.9 : 0.3;
        c.tone({ at, hz: midi(tune[i]!), gain: 0.4, seconds, shape: "triangle", decay: 2.5 });
        c.tone({ at, hz: midi(tune[i]! - 12), gain: 0.25, seconds, decay: 3 });
      }
    },
  ],
  // The office keyboard's "brass" preset, 1991. The last chord loses its nerve.
  victory: [
    6,
    0.45,
    (c) => {
      const brass = (at: number, note: number, seconds: number, gain: number, bend = 1): void => {
        const hz = midi(note);
        const vibrato = [0.006, 6] as const;
        c.tone({ at, hz, to: hz * bend, gain, seconds, shape: "square", vibrato, release: 0.08 });
        c.tone({
          at,
          hz: hz * 1.006,
          to: hz * bend,
          gain: gain * 0.7,
          seconds,
          shape: "saw",
          release: 0.08,
        });
      };
      const drum = (at: number): void => {
        c.tone({ at, hz: 130, to: 50, gain: 1.1, seconds: 0.2, decay: 14 });
        c.noise({ at, seconds: 0.08, gain: 0.5, low: 3000, high: 500, decay: 40 });
      };
      const call = [
        [0, 67, 0.16],
        [0.2, 67, 0.16],
        [0.4, 67, 0.16],
        [0.6, 72, 0.7],
        [1.4, 68, 0.3],
        [1.75, 70, 0.3],
        [2.1, 72, 0.5],
        [2.7, 70, 0.16],
        [2.9, 72, 0.16],
      ] as const;
      for (const [at, note, seconds] of call) {
        brass(at, note, seconds, 0.22);
        brass(at, note - 5, seconds, 0.12);
        brass(at, note - 12, seconds, 0.14);
        drum(at);
      }
      for (const note of [48, 64, 67, 72]) brass(3.15, note, 1.6, 0.16);
      for (const note of [48, 64, 67, 76])
        brass(4.65, note, 1.3, 0.15, note === 76 ? 0.955 : 0.985);
      for (const at of [3.15, 4.65]) drum(at);
      c.noise({ at: 4.65, seconds: 1.2, gain: 0.35, low: 9000, high: 4000, decay: 3 });
    },
  ],
  // Nine needles, 80 characters per line.
  printer: [
    2,
    0.3,
    (c) => {
      for (let line = 0; line < 4; line++) {
        const at = line * 0.5;
        for (let i = 0; i < 24; i++) {
          if (c.random() < 0.18) continue;
          const dot = at + i * 0.015 + 0.005;
          c.tone({
            at: dot,
            hz: line % 2 ? 940 : 1080,
            gain: 0.25,
            seconds: 0.012,
            shape: "square",
          });
          c.noise({ at: dot, seconds: 0.012, gain: 0.8, low: 6000, high: 2000 });
        }
        c.tone({ at: at + 0.38, hz: 240, to: 130, gain: 0.3, seconds: 0.09, shape: "saw" });
      }
    },
  ],
  stamp: [
    0.4,
    0.75,
    (c) => {
      c.tone({ hz: 150, to: 55, gain: 1, seconds: 0.2, decay: 16 });
      c.noise({ seconds: 0.09, gain: 1.4, low: 1600, high: 100, decay: 35 });
      c.noise({
        at: 0.17,
        seconds: 0.12,
        gain: 0.3,
        low: 4000,
        high: 1500,
        attack: 0.04,
        release: 0.06,
      });
    },
  ],
  errand: [
    0.6,
    0.3,
    (c) => {
      c.tone({ hz: midi(76), gain: 0.6, seconds: 0.18, shape: "triangle", decay: 12 });
      c.tone({ at: 0.11, hz: midi(83), gain: 0.6, seconds: 0.45, shape: "triangle", decay: 7 });
      bell(c, 0.11, midi(95), 0.12, 0.45);
    },
  ],
  // The badge reader does not know you.
  denied: [
    0.55,
    0.2,
    (c) => {
      for (const at of [0, 0.25]) {
        c.tone({ at, hz: 138, gain: 0.5, seconds: 0.19, shape: "square", release: 0.015 });
        c.tone({ at, hz: 146, gain: 0.35, seconds: 0.19, shape: "square", release: 0.015 });
      }
    },
  ],
};

const cache = new Map<string, Clip>();
const keep = (key: string, make: () => Clip): Clip => {
  let clip = cache.get(key);
  if (!clip) cache.set(key, (clip = make()));
  return clip;
};

export const effect = (name: SoundName): Clip =>
  keep(name, () => {
    const [seconds, peak, make] = EFFECTS[name];
    const c = canvas(seconds, RATE, name.length * 7919 + name.charCodeAt(0));
    make(c);
    return level(c, peak);
  });

/** Peak and how it is made. */
const STEPS: Record<Surface, readonly [number, (c: Canvas, tune: number) => void]> = {
  concrete: [
    0.36,
    (c, tune) => {
      c.noise({ seconds: 0.09, gain: 1, low: 1400 * tune, high: 120, decay: 45 });
      c.tone({ hz: 95 * tune, to: 60, gain: 0.3, seconds: 0.08, decay: 40 });
    },
  ],
  // A raised grid floor that rings a little.
  metal: [
    0.3,
    (c, tune) => {
      c.noise({ seconds: 0.05, gain: 1, low: 3500, high: 500, decay: 70 });
      for (const [hz, gain] of [
        [310, 0.35],
        [787, 0.18],
        [1420, 0.1],
      ] as const)
        c.tone({ hz: hz * tune, gain, seconds: 0.22, decay: 22 });
    },
  ],
  carpet: [
    0.22,
    (c, tune) => {
      c.noise({ seconds: 0.11, gain: 1, low: 600 * tune, high: 60, attack: 0.012, decay: 30 });
    },
  ],
  tiles: [
    0.34,
    (c, tune) => {
      c.noise({ seconds: 0.03, gain: 1, low: 5000, high: 900, decay: 140 });
      c.tone({ hz: 1150 * tune, gain: 0.2, seconds: 0.05, decay: 90 });
      c.noise({ at: 0.035, seconds: 0.06, gain: 0.5, low: 1500, high: 200, decay: 60 });
    },
  ],
  gravel: [
    0.3,
    (c, tune) => {
      for (let i = 0; i < 9; i++)
        c.noise({
          at: i * 0.012 + c.random() * 0.008,
          seconds: 0.025,
          gain: 0.4 + c.random() * 0.6,
          low: (2500 + c.random() * 3500) * tune,
          high: 700,
          decay: 90,
        });
    },
  ],
  stone: [
    0.32,
    (c, tune) => {
      knock(c, 0, 180 * tune, 0.7);
      c.noise({ seconds: 0.05, gain: 0.7, low: 2200, high: 300, decay: 70 });
      // The echo of a high room.
      c.noise({ at: 0.09, seconds: 0.12, gain: 0.12, low: 1200, high: 200, decay: 25 });
    },
  ],
};

export const footstep = (surface: Surface, variant: number): Clip =>
  keep(`${surface}${variant}`, () => {
    const [peak, make] = STEPS[surface];
    const c = canvas(0.26, RATE, surface.charCodeAt(0) * 131 + variant + 1);
    make(c, 1 + (variant - 1.5) * 0.06);
    return level(c, peak);
  });

/** Seconds of one round of a room. */
const BED = 8;

/** Noise over the whole loop whose end fades into its start. */
function air(c: Canvas, o: Omit<Noise, "seconds" | "at" | "attack" | "release">): void {
  const fade = 0.5;
  c.noise({ ...o, seconds: BED + fade, attack: fade, release: fade });
}

/** A tone over the whole loop: a whole number of cycles closes it without a click. */
function drone(c: Canvas, hz: number, gain: number, wobble = 0, rate = 1): void {
  const step = 1 / BED;
  const f = Math.round(hz / step) * step;
  const w = Math.round(rate / step) * step;
  for (let i = 0; i < c.samples.length; i++) {
    const t = i / c.rate;
    c.samples[i]! +=
      Math.sin(TAU * f * t) * gain * (1 - wobble * (0.5 + 0.5 * Math.cos(TAU * w * t)));
  }
}

/** `count` events at random moments of the loop. */
function sometimes(c: Canvas, count: number, event: (at: number, i: number) => void): void {
  for (let i = 0; i < count; i++) event(((i + c.random() * 0.8) / count) * BED, i);
}

/** Loudness of each room and what is in its air. */
const AIR: Record<Bed, readonly [number, (c: Canvas) => void]> = {
  // Airy and tall, with somebody crossing it far away.
  lobby: [
    0.09,
    (c) => {
      air(c, { gain: 1, low: 700, high: 90, swell: [0.25, 0.3] });
      for (let i = 0; i < 6; i++)
        c.noise({ at: 2 + i * 0.55, seconds: 0.08, gain: 0.5, low: 900, decay: 40 });
    },
  ],
  desk: [
    0.07,
    (c) => {
      air(c, { gain: 1, low: 500, high: 60 });
      drone(c, 120, 0.02);
      sometimes(c, 3, (at) => {
        for (let i = 0; i < 4; i++)
          c.noise({
            at: at + i * 0.11,
            seconds: 0.02,
            gain: 0.3,
            low: 3000,
            high: 900,
            decay: 150,
          });
      });
    },
  ],
  kitchen: [
    0.07,
    (c) => {
      // The fridge, and it has opinions.
      drone(c, 50, 0.2);
      drone(c, 100, 0.3);
      drone(c, 150, 0.08, 0.6, 0.25);
      air(c, { gain: 0.5, low: 300, high: 50 });
      sometimes(c, 2, (at) => bell(c, at, 2600, 0.03, 0.2));
    },
  ],
  warroom: [
    0.08,
    (c) => {
      air(c, { gain: 1, low: 450, high: 70 });
      // A clock that everybody hears after midnight.
      for (let i = 0; i < BED; i++)
        c.noise({ at: i + 0.5, seconds: 0.015, gain: i % 2 ? 0.5 : 0.7, low: 3500, high: 1500 });
    },
  ],
  noc: [
    0.1,
    (c) => {
      air(c, { gain: 0.8, low: 350, high: 40 });
      drone(c, 98, 0.12, 0.3, 0.5);
      sometimes(c, 5, (at, i) =>
        c.tone({ at, hz: [880, 1175, 1319][i % 3]!, gain: 0.05, seconds: 0.09 }),
      );
    },
  ],
  console: [
    0.08,
    (c) => {
      air(c, { gain: 1, low: 900, high: 120, swell: [0.125, 0.2] });
      drone(c, 220, 0.015, 0.8, 0.375);
      sometimes(c, 4, (at) => bell(c, at, 1500 + c.random() * 900, 0.04, 0.25));
    },
  ],
  customers: [
    0.07,
    (c) => {
      air(c, { gain: 1, low: 800, high: 100 });
      // Murmur behind glass.
      sometimes(c, 14, (at) =>
        c.tone({
          at,
          hz: 140 + c.random() * 120,
          gain: 0.05,
          seconds: 0.3,
          shape: "triangle",
          attack: 0.1,
          release: 0.15,
        }),
      );
    },
  ],
  operator: [
    0.1,
    (c) => {
      air(c, { gain: 0.7, low: 600, high: 80 });
      sometimes(c, 6, (at) => {
        const from = 200 + c.random() * 300;
        const to = from * (0.6 + c.random());
        c.tone({
          at,
          hz: from,
          to,
          gain: 0.08,
          seconds: 0.35,
          shape: "saw",
          attack: 0.05,
          release: 0.08,
        });
        c.noise({ at: at + 0.36, seconds: 0.02, gain: 0.4, low: 3000, high: 700 });
      });
    },
  ],
  platform: [
    0.13,
    (c) => {
      air(c, { gain: 1, low: 400, high: 40, swell: [2, 0.6] });
      drone(c, 63, 0.2, 0.7, 2);
      drone(c, 189, 0.05, 0.7, 2);
      sometimes(c, 3, (at) =>
        c.noise({ at, seconds: 0.4, gain: 0.4, low: 7000, high: 3000, attack: 0.02, decay: 8 }),
      );
    },
  ],
  vault: [
    0.072,
    (c) => {
      drone(c, 41, 0.4, 0.3, 0.125);
      drone(c, 61.5, 0.15, 0.5, 0.25);
      air(c, { gain: 0.3, low: 200, high: 30 });
      sometimes(c, 2, (at) => bell(c, at, 3100, 0.02, 0.6));
    },
  ],
  storage: [
    0.1,
    (c) => {
      air(c, { gain: 0.8, low: 1100, high: 150 });
      drone(c, 120, 0.06);
      // Disks looking for something.
      sometimes(c, 16, (at) => {
        const clicks = 2 + Math.floor(c.random() * 7);
        for (let i = 0; i < clicks; i++)
          c.noise({
            at: at + i * 0.028,
            seconds: 0.012,
            gain: 0.3 + c.random() * 0.4,
            low: 3200,
            high: 1200,
          });
      });
    },
  ],
  nodes: [
    0.17,
    (c) => {
      air(c, { gain: 1, low: 2600, high: 180 });
      for (const hz of [118, 121, 236, 355]) drone(c, hz, 0.04);
      drone(c, 1210, 0.012);
      // Coil whine.
      drone(c, 5150, 0.006, 0.8, 0.375);
    },
  ],
  // A choir holds a chord. One of them is a quarter tone off and knows it.
  controlplane: [
    0.11,
    (c) => {
      for (const note of [50, 57, 62, 66, 69]) {
        const flat = note === 66 ? 0.975 : 1;
        for (const [harmonic, gain] of [
          [1, 0.12],
          [2, 0.04],
          [3, 0.015],
        ] as const) {
          drone(c, midi(note) * harmonic * flat, gain, 0.4, 0.125 * (1 + (note % 3)));
          drone(c, midi(note) * harmonic * flat * 1.004, gain * 0.7);
        }
      }
      air(c, { gain: 0.2, low: 900, high: 300 });
    },
  ],
  security: [
    0.07,
    (c) => {
      // A tube light that should have been replaced.
      drone(c, 100, 0.2);
      drone(c, 300, 0.07);
      drone(c, 2400, 0.008, 1, 3);
      air(c, { gain: 0.4, low: 500, high: 60 });
      sometimes(c, 3, (at) => c.noise({ at, seconds: 0.09, gain: 0.3, low: 6000, high: 2000 }));
    },
  ],
  legacy: [
    0.085,
    (c) => {
      drone(c, 50, 0.3);
      drone(c, 100, 0.12);
      drone(c, 150, 0.07);
      air(c, { gain: 0.35, low: 800, high: 100 });
      // The tape drive winds, stops, winds.
      for (const at of [1, 1.9, 5.2]) {
        c.tone({
          at,
          hz: 190,
          to: 320,
          gain: 0.08,
          seconds: 0.7,
          shape: "saw",
          attack: 0.1,
          release: 0.1,
        });
        c.noise({ at, seconds: 0.7, gain: 0.3, low: 2000, high: 600, attack: 0.1, release: 0.1 });
        knock(c, at + 0.75, 140, 0.2);
      }
    },
  ],
  rooftop: [
    0.12,
    (c) => {
      air(c, { gain: 1, low: 500, high: 80, swell: [0.25, 0.75] });
      air(c, { gain: 0.35, low: 1800, high: 700, swell: [0.375, 0.9] });
      drone(c, 55, 0.04, 0.5, 0.125);
      // A car horn, a district away.
      for (const hz of [392, 494])
        c.tone({ at: 5.5, hz, gain: 0.012, seconds: 0.35, attack: 0.05 });
    },
  ],
  corridor: [
    0.08,
    (c) => {
      air(c, { gain: 1, low: 650, high: 70, swell: [0.125, 0.15] });
      drone(c, 75, 0.05);
    },
  ],
};

export const bed = (name: Bed): Clip =>
  keep(`bed ${name}`, () => {
    const [peak, make] = AIR[name];
    const c = canvas(BED, LOOP_RATE, name.length * 977 + name.charCodeAt(1), true);
    make(c);
    return level(c, peak);
  });

/** Far away and muffled: somebody else's problem, so far. */
export const siren = (): Clip =>
  keep("siren", () => {
    const c = canvas(4, LOOP_RATE, 5);
    for (const [at, from, to] of [
      [0, 430, 620],
      [2, 620, 430],
    ] as const) {
      c.tone({
        at,
        hz: from,
        to,
        gain: 0.6,
        seconds: 2,
        shape: "triangle",
        attack: 0.3,
        release: 0.3,
      });
    }
    return level(c, 0.07);
  });

const BEAT = 60 / TEMPO;
export const MUSIC_SECONDS = CHORDS.length * 4 * BEAT;

const beatAt = (bar: number, beat: number): number => (bar * 4 + beat) * BEAT;

/** The elevator: bass, electric piano, a shy flute, shaker and rim click. */
export const music = (): Clip =>
  keep("music", () => {
    const c = canvas(MUSIC_SECONDS, LOOP_RATE, 1962, true);
    CHORDS.forEach(([root, ...chord], bar) => {
      for (const [beat, note, beats] of [
        [0, root!, 1.4],
        [1.5, root! + 7, 0.45],
        [2, root! + 7, 1.4],
        [3.5, root!, 0.45],
      ] as const)
        c.tone({
          at: beatAt(bar, beat),
          hz: midi(note - 12),
          gain: 0.5,
          seconds: beats * BEAT,
          decay: 2.5,
          attack: 0.012,
        });
      // The bossa's two bars of chords.
      for (const beat of bar % 2 ? [0.5, 2, 3] : [0, 1.5, 3])
        for (const note of chord) {
          const seconds = 0.8 * BEAT;
          c.tone({
            at: beatAt(bar, beat),
            hz: midi(note),
            gain: 0.1,
            seconds,
            decay: 4,
            attack: 0.008,
          });
          c.tone({ at: beatAt(bar, beat), hz: midi(note) * 2, gain: 0.018, seconds, decay: 9 });
        }
      for (let i = 0; i < 8; i++)
        c.noise({
          at: beatAt(bar, i / 2),
          seconds: 0.07,
          gain: i % 2 ? 0.13 : 0.07,
          low: 9000,
          high: 5000,
          attack: 0.012,
          decay: 45,
        });
      for (const beat of bar % 2 ? [1, 2.5] : [0, 1.5, 3]) knock(c, beatAt(bar, beat), 820, 0.1);
    });
    for (const [beat, note, beats] of MELODY) {
      const seconds = beats * BEAT * 0.95;
      const vibrato = [0.005, 5] as const;
      c.tone({
        at: beat * BEAT,
        hz: midi(note),
        gain: 0.2,
        seconds,
        attack: 0.04,
        release: 0.09,
        vibrato,
      });
      c.tone({
        at: beat * BEAT,
        hz: midi(note),
        gain: 0.05,
        seconds,
        shape: "triangle",
        attack: 0.06,
        release: 0.09,
      });
    }
    return level(c, 0.3);
  });
