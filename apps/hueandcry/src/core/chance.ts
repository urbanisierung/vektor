/** Fixed random numbers: the same seed gives the same city, traffic and jobs. */
export class Chance {
  constructor(public state: number) {
    this.state >>>= 0;
    // Seeds beside each other must not begin alike.
    for (let i = 0; i < 4; i++) this.next();
  }
  /** 0..1 */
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
  of<T>(from: readonly T[]): T {
    return from[this.below(from.length)]!;
  }
}

/** A seed out of a word, such as a date. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** The shorter way round from one angle to another, -PI..PI. */
export const turnTo = (from: number, to: number): number => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
