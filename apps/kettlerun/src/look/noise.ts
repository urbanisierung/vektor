/** Numbers that look like chance and are the same on every computer. */
export function dice(seed: number): (from?: number, to?: number) => number {
  let s = (seed * 2654435761) >>> 0;
  return (from = 0, to = 1) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (to - from);
  };
}

const at = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};

export const smooth = (low: number, high: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

/** Soft hills between -1 and 1, one unit apart. */
export function hills(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  const low = at(i, j, seed) * (1 - u) + at(i + 1, j, seed) * u;
  const high = at(i, j + 1, seed) * (1 - u) + at(i + 1, j + 1, seed) * u;
  return (low * (1 - v) + high * v) * 2 - 1;
}
