/** Every buffer of the match: the crowd, the pitch, the chants and the menu's theme. All made here. */
import {
  burst,
  level,
  onePole,
  random,
  resonator,
  ring,
  sing,
  type Stems,
  stems,
  VOWELS,
  type Vowel,
} from "./synth";

type Dice = () => number;
const VOWEL_NAMES = Object.keys(VOWELS) as Vowel[];
const between = (d: Dice, low: number, high: number): number => low + d() * (high - low);
const note = (semitones: number): number => 220 * 2 ** (semitones / 12);

/** Both ears get their own crowd. */
function wide(
  rate: number,
  seconds: number,
  seed: number,
  fill: (s: Float32Array, d: Dice) => void,
) {
  const out = stems(rate, seconds, 2);
  out.forEach((s, c) => fill(s, random(seed + c * 101)));
  return out;
}

/** The hiss of thousands far away, breathing slowly. Seamless: the breathing fits the length. */
function sea(out: Float32Array, rate: number, hz: number, loud: number, d: Dice): void {
  const band = resonator(rate, hz, hz * 1.4);
  const soft = onePole(rate, hz * 3);
  const fade = Math.floor(rate / 2);
  const n = out.length;
  const raw = new Float32Array(n + fade);
  for (let i = 0; i < raw.length; i++) raw[i] = soft(band(d() * 2 - 1));
  for (let i = 0; i < n; i++) {
    const mix = i < fade ? raw[i]! * (i / fade) + raw[n + i]! * (1 - i / fade) : raw[i]!;
    out[i] = out[i]! + mix * loud * (1 + 0.2 * Math.sin((2 * Math.PI * 3 * i) / n));
  }
}

function talk(out: Float32Array, rate: number, seconds: number, d: Dice): void {
  for (let i = 0; i < 90 * seconds; i++) {
    const hz = between(d, 95, 260);
    const long = between(d, 0.12, 0.45);
    sing(
      out,
      rate,
      {
        at: d() * seconds,
        seconds: long,
        from: hz,
        to: hz * between(d, 0.85, 1.15),
        vowel: VOWEL_NAMES[Math.floor(d() * 5)]!,
        loud: between(d, 0.2, 1) ** 2,
        rise: 0.04,
        fall: long * 0.5,
      },
      d,
    );
  }
}

/** Many at once: from `at`, each a little late, its pitch gliding by `glide`. */
function shout(
  out: Float32Array,
  rate: number,
  d: Dice,
  o: {
    n: number;
    at: number;
    late: number;
    long: number;
    glide: number;
    vowel: Vowel;
    rise: number;
  },
): void {
  for (let i = 0; i < o.n; i++) {
    const hz = between(d, 130, 420);
    const long = o.long * between(d, 0.6, 1);
    sing(
      out,
      rate,
      {
        at: o.at + d() ** 2 * o.late,
        seconds: long,
        from: hz,
        to: hz * o.glide,
        vowel: o.vowel,
        loud: between(d, 0.3, 1),
        rise: o.rise * between(d, 0.6, 1.6),
        fall: long * 0.45,
      },
      d,
    );
  }
}

function claps(out: Float32Array, rate: number, at: number, n: number, spread: number, d: Dice) {
  for (let i = 0; i < n; i++)
    burst(out, rate, at + d() * spread, 0.006, between(d, 900, 2600), 900, between(d, 0.2, 1), d);
}

/** Own tunes: semitones above A3 and beats; `null` rests. Drum hits in beats. */
export const CHANTS: readonly {
  beat: number;
  vowel: Vowel;
  melody: readonly (readonly [number | null, number])[];
  drums: readonly number[];
  clap: readonly number[];
}[] = [
  {
    beat: 0.42,
    vowel: "o",
    melody: [
      [-5, 1.5],
      [2, 0.5],
      [0, 1],
      [-2, 1],
      [-5, 2],
      [null, 1],
      [-2, 1],
      [0, 1.5],
      [3, 0.5],
      [2, 1],
      [-4, 1],
      [-2, 3],
      [null, 1],
    ],
    drums: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15],
    clap: [],
  },
  {
    beat: 0.36,
    vowel: "a",
    melody: [
      [0, 1],
      [0, 0.5],
      [0, 0.5],
      [5, 1],
      [null, 1],
      [3, 1],
      [3, 0.5],
      [3, 0.5],
      [-2, 1],
      [null, 1],
      [0, 1],
      [3, 1],
      [7, 1.5],
      [5, 0.5],
      [0, 2],
      [null, 2],
    ],
    drums: [0, 1, 1.5, 4, 5, 5.5, 8, 9, 12, 13, 13.5, 14],
    clap: [3, 7, 11, 15, 18, 19],
  },
  {
    beat: 0.55,
    vowel: "e",
    melody: [
      [-2, 2],
      [3, 1],
      [2, 1],
      [-2, 1],
      [-7, 1],
      [-5, 2],
      [0, 2],
      [5, 1],
      [3, 1],
      [2, 3],
      [null, 1],
    ],
    drums: [0, 1.5, 2, 4, 5.5, 6, 8, 9.5, 10, 12, 13.5, 14],
    clap: [1, 3, 5, 7, 9, 11, 13, 15],
  },
  {
    beat: 0.31,
    vowel: "a",
    melody: [
      [7, 0.5],
      [7, 0.5],
      [3, 1],
      [8, 1],
      [7, 2],
      [null, 1],
      [5, 0.5],
      [5, 0.5],
      [2, 1],
      [7, 1],
      [5, 2],
      [null, 1],
      [3, 1],
      [2, 1],
      [0, 2],
      [null, 2],
    ],
    drums: [0, 0.5, 2, 4, 6, 6.5, 8, 10, 12, 12.5, 14, 16, 18, 19],
    clap: [1, 3, 5, 7, 9, 11, 13, 15, 17],
  },
];

function chant(rate: number, i: number): Stems {
  const song = CHANTS[i]!;
  const beats = song.melody.reduce((sum, [, b]) => sum + b, 0);
  const out = wide(rate, beats * song.beat + 0.6, 40 + i, (s, d) => {
    let at = 0.1;
    for (const [semitones, long] of song.melody) {
      if (semitones !== null)
        for (let k = 0; k < 28; k++) {
          const hz = note(semitones) * (k % 4 === 0 ? 0.5 : 1) * between(d, 0.978, 1.022);
          sing(
            s,
            rate,
            {
              at: at + d() * 0.07,
              seconds: long * song.beat * 0.96,
              from: hz * 0.97,
              to: hz,
              vowel: song.vowel,
              loud: between(d, 0.4, 1) * 0.3,
              rise: 0.06,
              fall: 0.1,
            },
            d,
          );
        }
      at += long * song.beat;
    }
    for (const b of song.drums) {
      ring(s, rate, 0.1 + b * song.beat, 0.09, 130, 62, 0.9);
      burst(s, rate, 0.1 + b * song.beat, 0.012, 220, 200, 1.5, d);
    }
    for (const b of song.clap) claps(s, rate, 0.1 + b * song.beat, 60, 0.04, d);
    sea(s, rate, 700, 0.5, d);
  });
  return level(out);
}

/** The menu's theme: eight bars in D, a rising call over broad chords. */
const THEME: readonly { chord: readonly number[]; tune: readonly (number | null)[] }[] = [
  { chord: [-7, 0, 5, 9], tune: [5, null, 12, null, 10, 9, null, 5] },
  { chord: [-9, -2, 3, 7], tune: [7, null, null, 3, 5, null, 7, null] },
  { chord: [-12, -5, 0, 4], tune: [12, null, 16, null, 14, null, 12, 7] },
  { chord: [-10, -3, 2, 5], tune: [9, null, null, null, 5, 7, 9, null] },
  { chord: [-7, 0, 5, 9], tune: [17, null, 16, 12, null, 14, null, 9] },
  { chord: [-14, -7, -2, 2], tune: [10, null, 14, null, 17, null, 16, 14] },
  { chord: [-12, -5, 0, 4], tune: [16, null, null, 12, 19, null, null, 16] },
  { chord: [-5, 2, 7, 11], tune: [19, null, 17, null, 16, null, 14, null] },
];

function theme(rate: number): Stems {
  const beat = 60 / 112;
  const bar = 4 * beat;
  const out = stems(rate, bar * THEME.length, 2);
  /** Bright saws behind a filter that opens. */
  const brass = (
    hz: number,
    at: number,
    long: number,
    loud: number,
    pan: number,
    bright: number,
  ) => {
    const n = Math.floor(long * rate);
    const soft = onePole(rate, bright);
    let p = 0;
    let q = 0.3;
    for (let i = 0; i < n; i++) {
      p = (p + hz / rate) % 1;
      q = (q + (hz * 1.006) / rate) % 1;
      const t = i / rate;
      const v = soft(1 - p - q) * Math.min(1, t / 0.05, (long - t) / 0.12) * loud;
      const k = (Math.floor(at * rate) + i) % out[0]!.length;
      out[0]![k] = out[0]![k]! + v * (1 - pan);
      out[1]![k] = out[1]![k]! + v * pan;
    }
  };
  const d = random(7);
  THEME.forEach(({ chord, tune }, b) => {
    const at = b * bar;
    chord.forEach((s, i) => brass(note(s), at, bar, 0.18, 0.2 + 0.2 * i, 900));
    for (let i = 0; i < 8; i++) {
      const on = at + (i * beat) / 2;
      const step = tune[i];
      if (step != null) {
        let held = 1;
        while (i + held < 8 && tune[i + held] === null) held++;
        brass(note(step), on, (held * beat) / 2, 0.42, 0.5, 2600);
      }
      brass(note(chord[0]! - 12), on, beat * 0.4, 0.4, 0.5, 500);
      for (const s of out) burst(s, rate, on, 0.012, 7000, 3000, 0.1, d);
    }
    for (const s of out) {
      for (const k of [0, 2, 2.5]) ring(s, rate, at + k * beat, 0.08, 140, 50, 0.7);
      for (const k of [1, 3]) burst(s, rate, at + k * beat, 0.05, 1800, 2500, 0.7, d);
    }
  });
  return level(out);
}

/** A referee's pea whistle. */
export function whistle(rate: number, seconds: number): Stems {
  const out = stems(rate, seconds + 0.05);
  const s = out[0]!;
  const d = random(3);
  const air = resonator(rate, 3000, 500);
  let p = 0;
  let q = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / rate;
    const pea = Math.sin(2 * Math.PI * 38 * t);
    p += (2850 * (1 + 0.025 * pea)) / rate;
    q += (3170 * (1 + 0.02 * pea)) / rate;
    const env = Math.max(0, Math.min(1, t / 0.012, (seconds - t) / 0.04));
    s[i] =
      (Math.sin(2 * Math.PI * p) + 0.7 * Math.sin(2 * Math.PI * q) + 0.5 * air(d() * 2 - 1)) *
      (0.75 + 0.25 * pea) *
      env;
  }
  return level(out, 0.8);
}

/** The bowl's echo: the far stand answers first, then a long, darkening tail. */
export function bowl(rate: number): Stems {
  const out = wide(rate, 3.2, 90, (s, d) => {
    let soft = 0;
    for (let i = 0; i < s.length; i++) {
      const t = i / rate;
      soft += (0.75 - 0.6 * (t / 3.2)) * (d() * 2 - 1 - soft);
      s[i] = soft * Math.exp(-t / 0.65) * Math.min(1, t / 0.06);
    }
    for (const t of [0.19, 0.27, 0.41, 0.58])
      burst(s, rate, t + d() * 0.02, 0.008, 900, 1200, 1.4, d);
  });
  return level(out, 0.7);
}

const one = (
  rate: number,
  seconds: number,
  seed: number,
  fill: (s: Float32Array, d: Dice) => void,
) => {
  const out = stems(rate, seconds);
  fill(out[0]!, random(seed));
  return level(out);
};

export function recipes(rate: number) {
  return {
    murmur: () =>
      level(
        wide(rate, 7, 1, (s, d) => {
          talk(s, rate, 7, d);
          sea(s, rate, 450, 1.6, d);
        }),
        0.8,
      ),
    /** Everybody on their feet: held, rising voices. */
    excite: () =>
      level(
        wide(rate, 5, 5, (s, d) => {
          for (let k = 0; k < 10; k++)
            shout(s, rate, d, {
              n: 16,
              at: k * 0.5,
              late: 0.5,
              long: 1.4,
              glide: 1.12,
              vowel: k % 3 ? "a" : "e",
              rise: 0.25,
            });
          sea(s, rate, 1100, 2.5, d);
        }),
        0.85,
      ),
    roar: () =>
      level(
        wide(rate, 9, 9, (s, d) => {
          const o = { late: 0.25, long: 3.5, rise: 0.08 };
          shout(s, rate, d, { ...o, n: 90, at: 0, glide: 1.1, vowel: "e" });
          shout(s, rate, d, { ...o, n: 90, at: 0.1, glide: 1.2, vowel: "a" });
          for (let k = 1; k < 7; k++)
            shout(s, rate, d, {
              n: 40 - k * 4,
              at: k * 0.9,
              late: 0.8,
              long: 2.6,
              glide: 0.95,
              vowel: "a",
              rise: 0.3,
            });
          const hiss = new Float32Array(s.length);
          sea(hiss, rate, 1400, 9, d);
          for (let i = 0; i < s.length; i++) {
            const t = i / rate;
            const env = Math.min(1, t / 0.2) * Math.min(1, (9 - t) / 6);
            s[i] = (s[i]! + hiss[i]!) * env;
          }
        }),
        0.95,
      ),
    groan: () =>
      level(
        wide(rate, 2.6, 13, (s, d) => {
          shout(s, rate, d, {
            n: 70,
            at: 0,
            late: 0.2,
            long: 2,
            glide: 1.25,
            vowel: "u",
            rise: 0.15,
          });
          shout(s, rate, d, {
            n: 90,
            at: 0.35,
            late: 0.3,
            long: 2,
            glide: 0.68,
            vowel: "o",
            rise: 0.2,
          });
        }),
      ),
    jeer: () =>
      level(
        wide(rate, 3, 17, (s, d) => {
          for (let k = 0; k < 60; k++) {
            const hz = between(d, 1900, 3300);
            const at = d() * 0.6;
            const long = between(d, 0.8, 2.2);
            let p = 0;
            for (let i = 0; i < long * rate; i++) {
              const t = i / rate;
              p += (hz * (1 + 0.03 * Math.sin(2 * Math.PI * 5 * t))) / rate;
              const j = (Math.floor(at * rate) + i) % s.length;
              s[j] = s[j]! + Math.sin(2 * Math.PI * p) * Math.min(1, t / 0.15, (long - t) / 0.3);
            }
          }
          shout(s, rate, d, {
            n: 40,
            at: 0.1,
            late: 0.5,
            long: 2,
            glide: 0.9,
            vowel: "u",
            rise: 0.3,
          });
        }),
        0.7,
      ),
    applause: () =>
      level(
        wide(rate, 4, 19, (s, d) => {
          for (let k = 0; k < 16; k++)
            claps(s, rate, k * 0.22, Math.round(130 * (1 - k / 18)), 0.3, d);
        }),
        0.8,
      ),
    chant0: () => chant(rate, 0),
    chant1: () => chant(rate, 1),
    chant2: () => chant(rate, 2),
    chant3: () => chant(rate, 3),
    theme: () => theme(rate),
    rain: () =>
      level(
        wide(rate, 4, 23, (s, d) => {
          sea(s, rate, 2600, 1.2, d);
          for (let i = 0; i < 2500; i++)
            burst(s, rate, d() * 4, 0.002, between(d, 1500, 6000), 1500, d() ** 3, d);
        }),
        0.7,
      ),
    kick: () =>
      one(rate, 0.3, 29, (s, d) => {
        ring(s, rate, 0, 0.035, 210, 75, 1);
        burst(s, rate, 0, 0.008, 1300, 1600, 2.2, d);
      }),
    bounce: () =>
      one(rate, 0.25, 31, (s, d) => {
        ring(s, rate, 0, 0.03, 140, 70, 1);
        burst(s, rate, 0, 0.012, 500, 500, 0.8, d);
      }),
    post: () =>
      one(rate, 1.4, 37, (s, d) => {
        for (const [hz, loud, decay] of [
          [523, 1, 0.3],
          [1187, 0.7, 0.22],
          [1993, 0.4, 0.12],
          [2741, 0.3, 0.08],
        ] as const)
          ring(s, rate, 0, decay, hz, hz, loud);
        burst(s, rate, 0, 0.006, 2000, 2000, 3, d);
      }),
    net: () =>
      one(rate, 0.8, 41, (s, d) => {
        burst(s, rate, 0, 0.09, 2400, 2800, 1, d);
        for (let i = 0; i < 25; i++)
          burst(s, rate, d() ** 2 * 0.4, 0.01, between(d, 1200, 4000), 700, 0.5, d);
      }),
    boot: () =>
      one(rate, 0.2, 43, (s, d) => {
        burst(s, rate, 0, 0.015, 800, 700, 1, d);
        ring(s, rate, 0, 0.02, 180, 100, 0.3);
      }),
    scuff: () =>
      one(rate, 0.4, 47, (s, d) => {
        burst(s, rate, 0, 0.05, 1600, 1800, 1, d);
        ring(s, rate, 0.02, 0.03, 120, 60, 0.8);
      }),
    call: () =>
      one(rate, 0.45, 53, (s, d) => {
        sing(
          s,
          rate,
          { at: 0, seconds: 0.15, from: 190, to: 240, vowel: "e", loud: 1, rise: 0.02, fall: 0.05 },
          d,
        );
        sing(
          s,
          rate,
          {
            at: 0.17,
            seconds: 0.26,
            from: 260,
            to: 180,
            vowel: "a",
            loud: 1,
            rise: 0.02,
            fall: 0.12,
          },
          d,
        );
      }),
    /** The announcer's gong: three struck bars. */
    gong: () =>
      one(rate, 3, 59, (s) => {
        [523.25, 659.25, 783.99].forEach((hz, i) => {
          ring(s, rate, i * 0.42, 0.5, hz, hz, 1);
          ring(s, rate, i * 0.42, 0.2, hz * 2.76, hz * 2.76, 0.3);
        });
      }),
    short: () => whistle(rate, 0.3),
  } satisfies Record<string, () => Stems>;
}
export type SoundName = keyof ReturnType<typeof recipes>;
