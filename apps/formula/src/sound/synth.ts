/** The sounds of the race that are not the car's engine or tyres. All allocates: for buffers only. */
import { onePole, peakAt, random, resonator, type Samples, seamless } from "@vektor/racing/sound";

export const RATE = 24_000;
type Dice = () => number;
const note = (semitones: number): number => 220 * 2 ** (semitones / 12);

export function noise(): Samples {
  const dice = random(1);
  return seamless(RATE * 3, RATE, () => dice() * 2 - 1);
}

/** Air that a car ahead has torn up: blows of it, no two alike, over a low rumble. */
export function buffet(): Samples {
  const dice = random(6);
  const low = resonator(RATE, 70, 60);
  const body = resonator(RATE, 210, 180);
  const gusts = onePole(RATE, 7);
  return peakAt(
    seamless(RATE * 4, RATE, () => {
      const x = dice() * 2 - 1;
      return (low(x) + 0.5 * body(x)) * (0.15 + Math.abs(gusts(dice() - 0.5)) * 60);
    }),
    0.8,
  );
}

/** Drops on the helmet and the bodywork. */
export function rain(): Samples {
  const dice = random(2);
  const out = new Float32Array(RATE * 3);
  for (let drop = 0; drop < 2600; drop++) {
    const at = Math.floor(dice() * out.length);
    const loud = dice() ** 3;
    const long = 8 + dice() * 50;
    for (let i = 0; i < long * 5; i++) {
      const k = (at + i) % out.length;
      out[k] = out[k]! + (dice() * 2 - 1) * loud * Math.exp(-i / long);
    }
  }
  return peakAt(out, 0.8);
}

/** One throat or horn: a saw through two resonances, added around the loop. */
function voice(out: Samples, at: number, seconds: number, hz: number, loud: number, dice: Dice) {
  const n = Math.floor(seconds * RATE);
  const start = Math.floor(at * RATE);
  const low = resonator(RATE, 500 + 350 * dice(), 140);
  const high = resonator(RATE, 1100 + 800 * dice(), 260);
  const bend = 0.9 + 0.25 * dice();
  let phase = dice();
  for (let i = 0; i < n; i++) {
    const t = i / n;
    phase = (phase + (hz * (1 + (bend - 1) * t)) / RATE) % 1;
    const x = 1 - 2 * phase + (dice() - 0.5);
    const env = Math.min(1, t * 8, (1 - t) * 4);
    const k = (start + i) % out.length;
    out[k] = out[k]! + (low(x) + 0.6 * high(x)) * env * loud;
  }
}

/** Thousands on a hill: a sea of noise, shouts, whistles and air horns. */
export function crowd(): Samples {
  const dice = random(3);
  const seconds = 8;
  const band = resonator(RATE, 700, 900);
  const out = seamless(RATE * seconds, RATE, () => band(dice() * 2 - 1) * 0.5);
  for (let i = 0; i < 620; i++)
    voice(
      out,
      dice() * seconds,
      0.3 + dice() * 1.1,
      110 + dice() * 260,
      0.05 + 0.1 * dice() ** 3,
      dice,
    );
  for (let i = 0; i < 9; i++) {
    const hz = 370 * (dice() < 0.5 ? 1 : 1.19);
    const at = dice() * seconds;
    for (let blast = 0; blast < 3; blast++) voice(out, at + blast * 0.22, 0.16, hz, 0.3, dice);
  }
  return peakAt(out, 0.8);
}

/** A helicopter high up: its blades beat slow noise. A whole number of beats. */
export function helicopter(): Samples {
  const dice = random(4);
  const soft = onePole(RATE, 320);
  let i = 0;
  const raw = seamless(RATE * 2, RATE, () => soft(dice() * 2 - 1));
  for (; i < raw.length; i++) {
    const beat = ((i / RATE) * 19) % 1;
    raw[i] = raw[i]! * (0.35 + Math.exp(-beat * 7));
  }
  return peakAt(raw, 0.8);
}

/** Metal and stone under the floor. */
export function sparks(): Samples {
  const dice = random(6);
  const out = new Float32Array(RATE);
  const a = resonator(RATE, 3100, 700);
  const b = resonator(RATE, 5600, 1500);
  let env = 0;
  for (let i = 0; i < out.length; i++) {
    if (dice() < 0.006) env = 0.4 + 0.6 * dice();
    env *= 0.996;
    const x = (dice() * 2 - 1) * env;
    out[i] = a(x) + b(x);
  }
  return peakAt(out, 0.7);
}

/** Unburnt fuel on the overrun. */
export function pop(seed: number): Samples {
  const dice = random(40 + seed);
  const out = new Float32Array(Math.floor(RATE * 0.12));
  const body = resonator(RATE, 130 + 60 * dice(), 120);
  const edge = resonator(RATE, 900 + 700 * dice(), 600);
  for (let i = 0; i < out.length; i++) {
    const x = (dice() * 2 - 1) * Math.exp(-i / (RATE * 0.006));
    out[i] = body(x) * 3 + edge(x);
  }
  return peakAt(out, 0.9);
}

/** Two cars, or a car and the wall: a blow, then pieces. */
export function crash(): Samples {
  const dice = random(8);
  const out = new Float32Array(RATE);
  const low = onePole(RATE, 180);
  const carbon = [resonator(RATE, 940, 130), resonator(RATE, 2300, 300)];
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += (45 + 70 * Math.exp(-t * 30)) / RATE;
    const thud = Math.sin(2 * Math.PI * phase) * Math.exp(-t * 14) * 1.4;
    const dull = low(dice() * 2 - 1) * Math.exp(-t * 9) * 2.5;
    const bits =
      (dice() < 0.02 * Math.exp(-t * 4) ? dice() * 8 - 4 : 0) +
      (dice() * 2 - 1) * Math.exp(-t * 25);
    out[i] = thud + dull + carbon[0]!(bits) * 0.8 + carbon[1]!(bits) * 0.5;
  }
  return peakAt(out, 0.95);
}

/** A tone of the start lights: one for each, and a long high one when they go out. */
export function beep(hz: number, seconds: number): Samples {
  const out = new Float32Array(Math.ceil(RATE * seconds));
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.004, (seconds - t) / 0.05);
    out[i] = (Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t)) * env * 0.6;
  }
  return out;
}

/** The air horns at the flag. */
export function horn(): Samples {
  const out = new Float32Array(RATE * 3);
  for (const [at, long] of [
    [0, 0.5],
    [0.65, 1.9],
  ] as const)
    for (const hz of [311, 370, 466]) {
      let phase = 0;
      const soft = onePole(RATE, 2200);
      for (let i = 0; i < long * RATE; i++) {
        const t = i / RATE;
        phase = (phase + (hz * (1 - 0.04 * Math.exp(-t * 25))) / RATE) % 1;
        const env = Math.min(1, t / 0.03, (long - t) / 0.12);
        const k = Math.floor(at * RATE) + i;
        out[k] = out[k]! + soft(1 - 2 * phase) * env;
      }
    }
  return peakAt(out, 0.85);
}

/** The wheel gun of a stop: the motor spins up and the hammer beats. */
export function gun(): Samples {
  const dice = random(9);
  const out = new Float32Array(Math.floor(RATE * 0.55));
  const ring = resonator(RATE, 2600, 250);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const hammer = (t * 62) % 1 < 0.12 ? dice() * 2 - 1 : 0;
    phase = (phase + (300 + 900 * Math.min(1, t * 6)) / RATE) % 1;
    const env = Math.min(1, t / 0.02, (0.55 - t) / 0.08);
    out[i] = (ring(hammer) * 3 + (1 - 2 * phase) * 0.18) * env;
  }
  return peakAt(out, 0.8);
}

/** A note of the themes, added around the loop: a saw or a sine that opens and fades. */
function tone(
  out: Samples,
  at: number,
  seconds: number,
  hz: number,
  loud: number,
  shape: { saw: number; bright: number; rise: number; fade: number },
) {
  const soft = onePole(RATE, shape.bright);
  const start = Math.round(at * RATE);
  const n = Math.round(seconds * RATE);
  let a = 0;
  let b = 0.5;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    a = (a + hz / RATE) % 1;
    b = (b + (hz * 1.006) / RATE) % 1;
    const saw = 1 - a - b;
    const x = shape.saw * saw + (1 - shape.saw) * Math.sin(2 * Math.PI * a);
    const env = Math.min(1, t / shape.rise, (seconds - t) / 0.03) * Math.exp(-t / shape.fade);
    const k = (start + i) % out.length;
    out[k] = out[k]! + soft(x) * env * loud;
  }
}

/** Four bars in E minor, semitones from A3: root of the bass, then the chord. */
const BARS = [
  [-17, [-5, -2, 2]],
  [-21, [-9, -5, -2]],
  [-14, [-2, 2, 5]],
  [-19, [-7, -3, 0]],
] as const;
/** The tune over the second half: beat, semitones, beats long. */
const TUNE: readonly (readonly [number, number, number])[] = [
  [0, 7, 1.5],
  [1.5, 10, 0.5],
  [2, 14, 2],
  [4, 12, 1],
  [5, 10, 1],
  [6, 7, 2],
  [8, 5, 1.5],
  [9.5, 7, 0.5],
  [10, 10, 2],
  [12, 9, 1],
  [13, 5, 1],
  [14, 7, 2],
];

/** The theme of the menu, or with `won` the broad one of the podium: eight bars that loop. */
export function theme(won: boolean): Samples {
  const dice = random(12);
  const beat = 60 / (won ? 92 : 118);
  const out = new Float32Array(Math.round(32 * beat * RATE));
  const lift = won ? 3 : 0;
  const pad = { saw: 1, bright: won ? 2400 : 1500, rise: 0.12, fade: 9 };
  for (let bar = 0; bar < 8; bar++) {
    const [root, chord] = BARS[bar % 4]!;
    const at = bar * 4 * beat;
    for (const step of chord) tone(out, at, 4 * beat, note(step + lift), 0.09, pad);
    for (let eighth = 0; eighth < 8; eighth++) {
      const when = at + (eighth * beat) / 2;
      const bass = { saw: 1, bright: 420, rise: 0.004, fade: 0.22 };
      tone(out, when, beat / 2, note(root + lift + (eighth % 4 === 3 ? 12 : 0)), 0.34, bass);
      const step = chord[[0, 1, 2, 1][eighth % 4]!]!;
      const pluck = { saw: 0.6, bright: 3200, rise: 0.002, fade: 0.09 };
      if (bar >= 2 || won) tone(out, when, beat / 2, note(step + lift + 12), 0.1, pluck);
      // Hats between the beats.
      const start = Math.round((when + beat / 4) * RATE);
      for (let i = 0; i < 900; i++) {
        const k = (start + i) % out.length;
        out[k] = out[k]! + (dice() - dice()) * 0.05 * Math.exp(-i / 160);
      }
    }
    // Kick on every beat, snare on two and four.
    for (let b = 0; b < 4; b++) {
      const start = Math.round((at + b * beat) * RATE);
      let phase = 0;
      for (let i = 0; i < RATE * 0.25; i++) {
        phase += (48 + 110 * Math.exp(-i / (RATE * 0.015))) / RATE;
        const k = (start + i) % out.length;
        const kick =
          Math.sin(2 * Math.PI * phase) * Math.exp(-i / (RATE * 0.07)) * (won && b % 2 ? 0 : 0.55);
        const snare = b % 2 ? (dice() * 2 - 1) * Math.exp(-i / (RATE * 0.05)) * 0.2 : 0;
        out[k] = out[k]! + kick + snare;
      }
    }
  }
  const lead = { saw: 0.7, bright: won ? 3000 : 2200, rise: 0.03, fade: 3 };
  for (const [when, step, long] of TUNE)
    tone(out, (16 + when) * beat, long * beat, note(step + lift), won ? 0.3 : 0.2, lead);
  return peakAt(out, 0.85);
}
