/** The numbers of the sound, without Web Audio: what is heard how loud, and the one tune. */
import {
  Cover,
  PLANT_STRIDE,
  PlantKind,
  STREAM_STRIDE,
  type Valley,
} from "@vektor/longshadow-wasm";

const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** Semitones above D4. Each place has a few notes of it, in the order of `Place`. */
export const PHRASES: readonly (readonly number[])[] = [
  [0, 7, 9], // Haverley
  [7, 5, 2, 3], // the Needle
  [5, 9, 12], // the Glasswater
  [10, 7, 3], // Corrie Wood
  [12, 14, 17, 14], // the Stair
  [15, 14, 7], // Sallow
  [9, 5, 7, 2], // the Burn
  [3, 5, 0], // Saltreach
];
export const TUNE: readonly number[] = PHRASES.flat();
export const hertz = (semitones: number): number => 293.66 * 2 ** (semitones / 12);

/** x, z per `Place`, from the story's table. */
export const PLACE_SPOTS: readonly (readonly [number, number])[] = [
  [-420, 420],
  [0, 0],
  [-560, 120],
  [-560, -480],
  [60, -720],
  [430, -115],
  [620, 380],
  [150, 800],
];

export function nearestPlace(x: number, z: number): number {
  let best = 0;
  let metres = Infinity;
  for (let i = 0; i < PLACE_SPOTS.length; i++) {
    const spot = PLACE_SPOTS[i]!;
    const d = Math.hypot(x - spot[0], z - spot[1]);
    if (d < metres) {
      metres = d;
      best = i;
    }
  }
  return best;
}

/** `ratio` to the prime: hum, prime, tierce, quint, nominal. */
export const BELL_PARTIALS = [
  { ratio: 0.5, peak: 0.35, seconds: 16 },
  { ratio: 1, peak: 0.4, seconds: 11 },
  { ratio: 1.2, peak: 0.3, seconds: 8 },
  { ratio: 1.5, peak: 0.16, seconds: 5 },
  { ratio: 2, peak: 0.34, seconds: 3.5 },
] as const;

/** Bit per hour. The hour of the one bell that has just rung, else -1: several at once are a loaded save. */
export function newBells(before: number, now: number): number {
  const rung = now & ~before;
  return rung !== 0 && (rung & (rung - 1)) === 0 ? 31 - Math.clz32(rung) : -1;
}

/** 0 in the light .. 1 when only the held note is left: about eight seconds there, one back. */
export const shadeAfter = (shade: number, lit: boolean, dt: number): number =>
  clamp(lit ? shade - dt : shade + dt / 8);

/** Low-pass over the world, hertz. */
export const cutoff = (shade: number): number => 18_000 * (180 / 18_000) ** clamp(shade);
/** Level of the world. */
export const worldLevel = (shade: number): number => 1 - clamp(shade) ** 3;

/** Of Tam's breath, heard as it runs low: seconds between two, and how loud. Null while there is plenty. */
export function breathing(breath: number, spent: boolean): { every: number; peak: number } | null {
  if (spent) return { every: 0.55, peak: 0.2 };
  const low = clamp((0.5 - breath) / 0.5);
  return low > 0 ? { every: 1.2 - 0.6 * low, peak: 0.04 + 0.14 * low } : null;
}

/** Metres between two steps. */
export const stride = (speed: number): number => 0.55 + 0.16 * speed;

export interface Step {
  /** Of the filtered noise. */
  type: "lowpass" | "bandpass" | "highpass";
  hz: number;
  q: number;
  peak: number;
  seconds: number;
}

const step = (type: Step["type"], hz: number, q: number, peak: number, seconds: number): Step => ({
  type,
  hz,
  q,
  peak,
  seconds,
});

/** By `Cover`. */
const STEPS: readonly Step[] = [
  step("bandpass", 1800, 0.7, 0.16, 0.14), // meadow
  step("lowpass", 700, 0.7, 0.3, 0.13), // forest
  step("bandpass", 2400, 2.5, 0.28, 0.05), // rock
  step("lowpass", 1100, 0.7, 0.25, 0.12), // sand
  step("bandpass", 3200, 1, 0.2, 0.1), // burnt
  step("highpass", 4200, 1, 0.14, 0.13), // frost
  step("bandpass", 1100, 1, 0.26, 0.08), // path
  step("lowpass", 1500, 2, 0.3, 0.2), // snow
  step("bandpass", 2000, 2, 0.24, 0.07), // chalk
  step("bandpass", 2900, 3, 0.3, 0.12), // shingle
  step("bandpass", 1600, 1.5, 0.32, 0.18), // scree
  step("bandpass", 2100, 2.2, 0.28, 0.06), // red rock
  step("bandpass", 1500, 0.8, 0.14, 0.1), // alp
  step("lowpass", 900, 6, 0.32, 0.18), // marsh
];
export const stepSound = (cover: number): Step => STEPS[cover] ?? STEPS[Cover.meadow]!;

export const windLevel = (height: number, trees: number): number =>
  (0.05 + 0.3 * clamp(height / 300)) * (1 - 0.65 * clamp(trees));

export const attenuation = (metres: number): number => 1 / (1 + (metres / 12) ** 2);

/** -1 left .. 1 right: of a source at `dx, dz` from a listener looking along `fx, fz`. */
export function pan(dx: number, dz: number, fx: number, fz: number): number {
  const length = Math.hypot(dx, dz) * Math.hypot(fx, fz);
  return length > 0 ? Math.max(-1, Math.min(1, (dz * fx - dx * fz) / length)) : 0;
}

/** The sample of a map of the valley nearest to x, z. */
export function sample(
  { side, spacing }: Pick<Valley, "side" | "spacing">,
  map: ArrayLike<number>,
  x: number,
  z: number,
): number {
  const half = (side - 1) / 2;
  const i = Math.max(0, Math.min(side - 1, Math.round(x / spacing + half)));
  const j = Math.max(0, Math.min(side - 1, Math.round(z / spacing + half)));
  return map[i + side * j]!;
}

const CELL = 32;
const CELLS = 64;
const cell = (v: number): number =>
  Math.max(0, Math.min(CELLS - 1, Math.floor(v / CELL) + CELLS / 2));

/** Trees per cell of 32 m. Allocates: once. */
export function treeGrid(plants: Float32Array): Uint16Array {
  const grid = new Uint16Array(CELLS * CELLS);
  for (let at = 0; at < plants.length; at += PLANT_STRIDE) {
    if (plants[at] === PlantKind.boulder) continue;
    grid[cell(plants[at + 1]!) + CELLS * cell(plants[at + 3]!)]!++;
  }
  return grid;
}

/** 0 open .. 1 among trees. */
export const treesAt = (grid: Uint16Array, x: number, z: number): number =>
  clamp(grid[cell(x) + CELLS * cell(z)]! / 12);

/** Writes the metres to the nearest running stream, and to the nearest place where one falls. Held water is silent. */
export function nearestWater(
  streams: Float32Array,
  x: number,
  z: number,
  out: { water: number; fall: number },
  held?: (stretch: number) => boolean,
): void {
  out.water = Infinity;
  out.fall = Infinity;
  for (let at = 0; at < streams.length; at += STREAM_STRIDE) {
    const d = Math.hypot(streams[at]! - x, streams[at + 1]! - z);
    if (d < out.water && !held?.(streams[at + 6]!)) out.water = d;
    const next = at + STREAM_STRIDE;
    if (
      d < out.fall &&
      next < streams.length &&
      streams[next + 5] !== 1 &&
      streams[at + 2]! - streams[next + 2]! >= 1 &&
      // The fall is the stretch after that of its lip.
      !held?.(streams[at + 6]! + 1)
    )
      out.fall = d;
  }
}

/** A plucked string (Karplus-Strong), for the dulcimer. */
export function pluck(rate: number, hz: number, seconds: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(rate * seconds));
  const period = Math.max(2, Math.round(rate / hz));
  for (let i = 0; i < period; i++) out[i] = Math.random() * 1.6 - 0.8;
  // Loses 60 dB over the length, whatever the pitch.
  const loss = 0.001 ** (period / out.length);
  for (let i = period; i < out.length; i++)
    out[i] = loss * 0.5 * (out[i - period]! + out[i - period + 1]!);
  return out;
}
