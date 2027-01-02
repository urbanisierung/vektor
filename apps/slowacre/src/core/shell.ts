/** The ground of the farm: the shell of a tortoise, plate by plate. x to her left, z towards her head, metres. */

/** Half of her shell, to the edge that one can stand on. */
export const LONG = 34;
export const WIDE = 25;
/** How near to the edge feet go. */
export const EDGE = 0.965;

export interface Spot {
  readonly x: number;
  readonly z: number;
}
export interface Plate extends Spot {
  readonly name: string;
}
/** In the order in which she lets them be used. The first two are there from the beginning, the third is the first field. */
export const PLATES: readonly Plate[] = [
  { x: 0, z: 23, name: "the Nape" },
  { x: 0, z: 0, name: "the Hearth" },
  { x: 0, z: 11.5, name: "the Shoulder" },
  { x: 0, z: -11.5, name: "the Saddle" },
  { x: 13, z: 5.6, name: "the Left Rib" },
  { x: -13, z: 5.6, name: "the Right Rib" },
  { x: 13, z: -5.6, name: "the Left Flank" },
  { x: -13, z: -5.6, name: "the Right Flank" },
  { x: 12.4, z: 16.6, name: "the Left Brow" },
  { x: -12.4, z: 16.6, name: "the Right Brow" },
  { x: 12.4, z: -16.6, name: "the Left Hip" },
  { x: -12.4, z: -16.6, name: "the Right Hip" },
  { x: 0, z: -23, name: "the Rump" },
];
export const NAPE = 0;
export const HEARTH = 1;
export const FIRST = 2;

/** Small plates around the edge, clockwise from her head seen from above her left. */
export const RIMS = 24;
export const rim = (k: number, out = 0.88): Spot => {
  const a = (k / RIMS) * Math.PI * 2;
  return { x: Math.sin(a) * WIDE * out, z: Math.cos(a) * LONG * out };
};
/** Where people come up in the basket, and where one fishes from. */
export const LANDING = rim(6);
export const PERCH = rim(18, 0.93);
/** Plates of the edge that carry a house. */
export const BERTHS: readonly number[] = [4, 20, 8, 16, 2, 22, 10, 14, 11, 13];

export const SITES: readonly (Spot & { high: number })[] = [
  ...PLATES,
  ...Array.from({ length: RIMS }, (_, k) => rim(k, 0.9)),
].map(({ x, z }, i) => ({
  x,
  z,
  high: i >= PLATES.length ? 1.5 : 6.6 * (1 - 0.95 * (x / WIDE) ** 2 - 0.55 * (z / LONG) ** 2),
}));

/** 0 in the middle of the shell, 1 at its edge. */
export const outward = (x: number, z: number): number => Math.hypot(x / WIDE, z / LONG);

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface Ground {
  /** Metres above the edge's own level. */
  high: number;
  /** Which plate, those of the edge after the others, and metres to its seam. */
  site: number;
  seam: number;
  /** The plate on the other side of that seam. */
  other: number;
}
const found: Ground = { high: 0, site: 0, seam: 0, other: 0 };
/** What lies at a place. The answer is reused: read it at once. */
export function groundAt(x: number, z: number): Ground {
  let [near, next, first, second] = [Infinity, Infinity, 0, 0];
  for (let i = 0; i < SITES.length; i++) {
    const s = SITES[i]!;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < near) {
      [next, second] = [near, first];
      [near, first] = [d, i];
    } else if (d < next) [next, second] = [d, i];
  }
  let [sum, high] = [0, 0];
  for (let i = 0; i < SITES.length; i++) {
    const s = SITES[i]!;
    const w = Math.exp(-0.085 * ((s.x - x) ** 2 + (s.z - z) ** 2 - near));
    sum += w;
    high += w * s.high;
  }
  const [a, b] = [SITES[first]!, SITES[second]!];
  const seam = (next - near) / (2 * Math.hypot(a.x - b.x, a.z - b.z));
  // Three rings of growth, each a low step.
  const t = Math.min(1, seam / 1.9) * 3;
  const step = Math.floor(t);
  const share = (step + smooth(0.5, 1, t - step)) / 3;
  const valley = high / sum - 0.42;
  found.high = valley + (a.high - valley) * Math.min(1, share);
  found.site = first;
  found.seam = seam;
  found.other = second;
  return found;
}
export const heightAt = (x: number, z: number): number => groundAt(x, z).high;
