/** Numbers that are the same in every browser: only + - * / and Math.sqrt, which the standard pins down to the bit. */

/** Fixed random numbers, 0..1. */
export class Chance {
  constructor(private state: number) {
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
  /** Whole, both ends included. */
  whole(a: number, b: number): number {
    return a + this.below(b - a + 1);
  }
  between(a: number, b: number): number {
    return a + this.next() * (b - a);
  }
  one<T>(from: readonly T[]): T {
    return from[this.below(from.length)]!;
  }
}

/** A seed out of a word, such as a date. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Sine that every browser computes alike; Math.sin may differ in its last bit. */
export function sine(angle: number): number {
  let t = angle / 6.283185307179586;
  t -= Math.floor(t);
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
export const cosine = (angle: number): number => sine(angle + 1.5707963267948966);
