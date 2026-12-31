/** Numbers that are the same in every browser: only + - * / and Math.sqrt, which the standard pins down to the bit. */

/** Fixed random numbers, 0..1. */
export class Chance {
  constructor(public state: number) {
    this.state >>>= 0;
    // Seeds beside each other must not begin alike.
    for (let i = 0; i < 4; i++) this.next();
  }
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }
  /** Whole, 0 to n - 1. */
  below(n: number): number {
    return Math.floor(this.next() * n);
  }
  between(a: number, b: number): number {
    return a + this.next() * (b - a);
  }
  /** `count` different ones. */
  some<T>(from: readonly T[], count: number): T[] {
    const rest = [...from];
    const out: T[] = [];
    while (out.length < count && rest.length > 0)
      out.push(rest.splice(this.below(rest.length), 1)[0]!);
    return out;
  }
}

/** A seed out of a word, such as a date. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Sine of a part of a whole turn. Math.sin may differ in its last bit from browser to browser. */
export function wave(turns: number): number {
  let t = turns - Math.floor(turns);
  let sign = 1;
  if (t >= 0.5) {
    t -= 0.5;
    sign = -1;
  }
  if (t > 0.25) t = 0.5 - t;
  const x = t * 6.283185307179586;
  const s = x * x;
  return (
    sign * x * (1 - (s / 6) * (1 - (s / 20) * (1 - (s / 42) * (1 - (s / 72) * (1 - s / 110)))))
  );
}

/** 0..1 for whole numbers, always the same. */
export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 1540483477);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Value noise, 0..1, one feature per unit. */
export function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(x - i);
  const v = smooth(y - j);
  const a = hash(i, j, seed);
  const b = hash(i + 1, j, seed);
  const c = hash(i, j + 1, seed);
  const d = hash(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Several octaves, 0..1. */
export function rough(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let most = 0;
  let amp = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x, y, seed + o * 101);
    most += amp;
    amp *= 0.5;
    x = x * 2.03 + 11.7;
    y = y * 2.03 + 5.3;
  }
  return sum / most;
}
/** In space, 0..1. */
export function noise3(x: number, y: number, z: number, seed: number): number {
  const k = Math.floor(y);
  const v = smooth(y - k);
  const a = noise(x, z, seed + k * 7919);
  return a + (noise(x, z, seed + (k + 1) * 7919) - a) * v;
}
/** 0 below `a`, 1 above `b`, soft between. */
export function ease(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return smooth(t);
}
