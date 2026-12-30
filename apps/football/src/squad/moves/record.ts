/** Reads the recordings of recorded.ts: what a body does at a speed and a moment of its stride, and in a shot. */
import { clamp } from "@vektor/people";
import { CYCLE, KICK, MANNERS, SHOT, SPEEDS, STRIDES, SWING, SWINGS } from "./recorded";

/** Channels of a stride. */
export const S = { hips: 0, tilt: 3, spine: 6, wrist: 9, elbow: 12 } as const;
const WIDTH = 15;
/** Channels of a shot with the right foot. */
export const K = { hips: 0, tilt: 3, spine: 6, own: 9, other: 15, foot: 21 } as const;
const DEEP = 24;

const table = (rows: readonly (readonly number[])[]): Float32Array[] =>
  rows.map((row) => Float32Array.from(row, (n) => n / 1000));
const strides = table(STRIDES);
const manners = table(MANNERS);
const swings = table(SWINGS);
const shot = Float32Array.from(SHOT, (n) => n / 1000);
/** Mean of every channel over a stride, per row. */
const means = strides.map((row) =>
  Float32Array.from({ length: WIDTH }, (_, c) => {
    let sum = 0;
    for (let i = 0; i < CYCLE; i++) sum += row[c * CYCLE + i]!;
    return sum / CYCLE;
  }),
);

let row = 0;
let part = 0;
/** Which rows a speed lies between; beyond the fastest recording it stays there. */
function between(speed: number): void {
  row = 0;
  while (row < SPEEDS.length - 2 && speed > SPEEDS[row + 1]!) row++;
  part = clamp((speed - SPEEDS[row]!) / (SPEEDS[row + 1]! - SPEEDS[row]!));
}

/** Smooth through four samples of a closed line. */
function around(line: Float32Array, o: number, at: number): number {
  const i = Math.floor(at);
  const t = at - i;
  const a = line[o + ((i + CYCLE - 1) % CYCLE)]!;
  const b = line[o + (i % CYCLE)]!;
  const c = line[o + ((i + 1) % CYCLE)]!;
  const d = line[o + ((i + 2) % CYCLE)]!;
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/**
 * All channels at a moment of the stride (0: the left foot lands) into `out`, as they differ from their mean, and the means
 * into `mean`. `manner` says how much of each recorded runner somebody has; it fades in with `run`.
 */
export function stride(
  out: Float32Array,
  mean: Float32Array,
  speed: number,
  phase: number,
  manner: ArrayLike<number>,
  run: number,
): void {
  between(speed);
  const at = (phase - Math.floor(phase)) * CYCLE;
  const [a, b] = [strides[row]!, strides[row + 1]!];
  for (let c = 0; c < WIDTH; c++) {
    const o = c * CYCLE;
    let v = around(a, o, at) * (1 - part) + around(b, o, at) * part;
    for (let m = 0; m < manners.length; m++) v += around(manners[m]!, o, at) * manner[m]! * run;
    const middle = means[row]![c]! * (1 - part) + means[row + 1]![c]! * part;
    mean[c] = middle;
    out[c] = v - middle;
  }
}

/** A foot in the air, `t` 0..1 from leaving to landing, into `out`: share of the way made, height, pitch. */
export function flight(out: Float32Array, speed: number, t: number): void {
  between(speed);
  const at = clamp(t) * (SWING - 1);
  const i = Math.min(Math.floor(at), SWING - 2);
  const f = at - i;
  for (let c = 0; c < 3; c++) {
    let v = 0;
    for (let n = 0; n < 2; n++) {
      const line = swings[row + n]!;
      const o = c * SWING + i;
      const b = line[o]!;
      const d = line[o + 1]!;
      const before = i > 0 ? line[o - 1]! : 2 * b - d;
      const after = i < SWING - 2 ? line[o + 2]! : 2 * d - b;
      v +=
        (n ? part : 1 - part) *
        (b +
          0.5 *
            f *
            (d -
              before +
              f * (2 * before - 5 * b + 4 * d - after + f * (3 * (b - d) + after - before))));
    }
    out[c] = v;
  }
}

/** All channels of a shot `t` seconds after the ball was met, negative before; the first and last stay. */
export function strike(out: Float32Array, t: number): void {
  const n = shot.length / DEEP;
  const at = clamp((t - KICK.from) / KICK.step, 0, n - 1.001);
  const i = Math.floor(at);
  const f = at - i;
  for (let c = 0; c < DEEP; c++) {
    const o = c * n;
    const a = shot[o + Math.max(i - 1, 0)]!;
    const b = shot[o + i]!;
    const d = shot[o + i + 1]!;
    const e = shot[o + Math.min(i + 2, n - 1)]!;
    out[c] = b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
  }
}
/** Channels of a shot, for whoever keeps a buffer. */
export const SHOT_WIDTH = DEEP;
export const STRIDE_WIDTH = WIDTH;
