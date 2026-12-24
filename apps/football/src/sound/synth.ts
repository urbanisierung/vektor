/** Sample-level building blocks. Everything allocates and is for the making of buffers only. */

export type Stems = Float32Array<ArrayBuffer>[];

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const stems = (rate: number, seconds: number, channels = 1): Stems =>
  Array.from({ length: channels }, () => new Float32Array(Math.ceil(rate * seconds)));

/** Two-pole resonance around `hz`, `width` hertz wide. */
export function resonator(rate: number, hz: number, width: number): (x: number) => number {
  const r = Math.exp((-Math.PI * width) / rate);
  const a = 2 * r * Math.cos((2 * Math.PI * Math.min(hz, rate * 0.45)) / rate);
  const b = r * r;
  const g = (1 - r) * 2;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = g * x + a * y1 - b * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
}

export const onePole = (rate: number, hz: number): ((x: number) => number) => {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / rate);
  let y = 0;
  return (x) => (y += k * (x - y));
};

/** Vowels as two resonances. */
export const VOWELS = {
  a: [750, 1200],
  o: [480, 850],
  e: [520, 1850],
  u: [350, 700],
  i: [320, 2300],
} as const;
export type Vowel = keyof typeof VOWELS;

export interface Voice {
  at: number;
  seconds: number;
  /** Pitch at the start and the end. */
  from: number;
  to: number;
  vowel: Vowel;
  loud: number;
  rise: number;
  fall: number;
}

/** One throat, added to `out`; wraps around, so that loops have no seam. */
export function sing(out: Float32Array, rate: number, v: Voice, dice: () => number): void {
  const n = Math.floor(v.seconds * rate);
  const start = Math.floor(v.at * rate);
  const size = 0.9 + 0.25 * dice();
  const [f1, f2] = VOWELS[v.vowel];
  const low = resonator(rate, f1 * size, 110);
  const high = resonator(rate, f2 * size, 180);
  const shaky = 4 + 3 * dice();
  let phase = dice();
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const hz =
      (v.from + ((v.to - v.from) * i) / n) * (1 + 0.012 * Math.sin(2 * Math.PI * shaky * t));
    phase += hz / rate;
    if (phase >= 1) phase -= 1;
    const air = dice() - 0.5;
    const x = 1 - 2 * phase + 0.6 * air;
    const env = Math.min(1, t / v.rise, (v.seconds - t) / v.fall);
    const at = (start + i) % out.length;
    out[at] = out[at]! + (low(x) + 0.7 * high(x)) * env * v.loud;
  }
}

/** A burst of filtered noise that dies away: claps, scuffs, drops. */
export function burst(
  out: Float32Array,
  rate: number,
  at: number,
  decay: number,
  hz: number,
  width: number,
  loud: number,
  dice: () => number,
): void {
  const band = resonator(rate, hz, width);
  const n = Math.floor(decay * 6 * rate);
  const start = Math.floor(at * rate);
  for (let i = 0; i < n; i++) {
    const k = (start + i) % out.length;
    out[k] = out[k]! + band(dice() * 2 - 1) * Math.exp(-i / (decay * rate)) * loud;
  }
}

/** A tone that dies away, its pitch gliding from `hz` to `end`. */
export function ring(
  out: Float32Array,
  rate: number,
  at: number,
  decay: number,
  hz: number,
  end: number,
  loud: number,
): void {
  const n = Math.min(out.length, Math.floor(decay * 6 * rate));
  const start = Math.floor(at * rate);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const k = (start + i) % out.length;
    phase += (end + (hz - end) * Math.exp((-6 * i) / n)) / rate;
    const env = Math.exp(-i / (decay * rate)) * Math.min(1, i / (0.002 * rate));
    out[k] = out[k]! + Math.sin(2 * Math.PI * phase) * env * loud;
  }
}

/** Scales all stems together to the peak. */
export function level(out: Stems, peak = 0.9): Stems {
  let max = 0;
  for (const s of out) for (let i = 0; i < s.length; i++) max = Math.max(max, Math.abs(s[i]!));
  const k = max > 0 ? peak / max : 0;
  for (const s of out) for (let i = 0; i < s.length; i++) s[i] = s[i]! * k;
  return out;
}
