/**
 * The bedroom as track sees it. One unit is ten centimetres, so that a toy is as large to the engine as a car. x to the right,
 * z towards the door, the window is at the far end (-z). Everything that is drawn stands where these numbers say.
 */
export type P3 = readonly [number, number, number];

/** Something with a top that track can lie on. `from`: its underside, trains fit beneath when that is high enough. */
export interface Slab {
  id: string;
  min: P3;
  max: P3;
}
export const ROOM = { min: [-20, 0, -16] as P3, max: [20, 25, 22] as P3 };
export const RUG = { min: [-10.4, 0, -7.6] as P3, max: [10.8, 0.16, 7.8] as P3 };
export const BED = { min: [-20, 3.2, -15] as P3, max: [-11.4, 5, 5] as P3 };
export const DESK = { min: [12.4, 5.1, -14.4] as P3, max: [20, 5.5, -0.6] as P3 };
export const SHELF = { min: [-10, 0, -16] as P3, max: [-4.4, 7.6, -12.8] as P3 };
export const TOYBOX = { min: [14.6, 0, 8.4] as P3, max: [19.6, 3.6, 12.4] as P3 };
/** Lying about on the rug: the first hills. */
export const BOOKS: readonly Slab[] = [
  { id: "book-low", min: [3.6, 0.16, 1.4], max: [7.8, 0.56, 4.6] },
  { id: "book-high", min: [4.0, 0.56, 1.7], max: [7.2, 1.0, 4.3] },
  { id: "book-alone", min: [-7.6, 0.16, 3.6], max: [-4.8, 0.66, 6.0] },
];
export const SLABS: readonly Slab[] = [
  { id: "rug", ...RUG },
  ...BOOKS,
  { id: "bed", ...BED },
  { id: "desk", ...DESK },
  { id: "shelf", ...SHELF },
];

/** What track goes around, upright boxes. Heights: where it is in the way. */
export interface Block {
  min: readonly [number, number];
  max: readonly [number, number];
  from: number;
  to: number;
}
const post = (x: number, z: number, r: number, from: number, to: number): Block => ({
  min: [x - r, z - r],
  max: [x + r, z + r],
  from,
  to,
});
/** Where passengers want to go, and the thing that stands there. */
export const PLACES = {
  honey: { at: [-15.6, 0, -5.4] as P3, r: 0.6 },
  water: { at: [16.6, 5.5, -7.2] as P3, r: 1.3 },
  high: { at: [-8.9, 7.6, -14.9] as P3, r: 0.45 },
  curtain: { at: [10.2, 0, -14.6] as P3, r: 0.4 },
  box: { at: [14.0, 0, 13.4] as P3, r: 0.1 },
} as const;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];

const { honey, water, high, curtain } = PLACES;
export const BLOCKS: readonly Block[] = [
  // Boards at the head and the foot of the bed, and its legs in the middle.
  { min: [-20, -15.4], max: [-11.4, -14.9], from: 0, to: 9 },
  { min: [-20, 4.9], max: [-11.4, 5.4], from: 0, to: 6.4 },
  post(-11.9, -5, 0.3, 0, 3.2),
  // The pillow.
  { min: [-19, -14.8], max: [-12.4, -11.2], from: 5, to: 8 },
  post(12.9, -13.9, 0.3, 0, 5.1),
  post(12.9, -1.1, 0.3, 0, 5.1),
  { min: [18.6, -14.4], max: [20, -0.6], from: 0, to: 5.1 },
  { min: [SHELF.min[0], SHELF.min[2]], max: [SHELF.max[0], SHELF.max[2]], from: 0, to: 7.6 },
  { min: [TOYBOX.min[0], TOYBOX.min[2]], max: [TOYBOX.max[0], TOYBOX.max[2]], from: 0, to: 9 },
  // The lamp on the desk, the lamp on the floor.
  post(18.2, -12.4, 0.9, 5.5, 9),
  post(-13.2, 7.6, 0.9, 0, 4),
  ...[honey, water, high, curtain].map(({ at, r }) => post(at[0], at[2], r, at[1], at[1] + 3)),
];

/** Half of the track's width, and what a train needs above the rails. */
export const HALF = 0.36;
export const CLEAR = 1.75;

const inside = (x: number, z: number, s: Pick<Slab, "min" | "max">, more = 0): boolean =>
  x > s.min[0] - more && x < s.max[0] + more && z > s.min[2] - more && z < s.max[2] + more;

/** Higher steps than this are another storey, lower ones lie in the way like books. */
const STEP = 1.2;
/** The highest top that track of this storey lies on at (x, z), over its whole width. */
export function groundAt(x: number, z: number, level: number, more = HALF): number {
  let y = 0;
  for (const s of SLABS)
    if (s.max[1] > y && s.max[1] <= level + STEP && inside(x, z, s, more)) y = s.max[1];
  return y;
}
/** What hangs above a train that stands at height `y`, or Infinity. */
export function ceilingAt(x: number, z: number, y: number): number {
  let top = Infinity;
  for (const s of SLABS)
    if (s.min[1] > y + 0.5 && s.min[1] < top && inside(x, z, s, HALF)) top = s.min[1];
  return top;
}

/** Where a ray from the camera first meets something with a top, or null: a wall, the side of a thing. */
export function pick(o: ArrayLike<number>, d: ArrayLike<number>): [number, number, number] | null {
  let near = Infinity;
  let hit: [number, number, number] | null = null;
  for (const s of SLABS) {
    let t0 = 0;
    let t1 = Infinity;
    let face = -1;
    for (let k = 0; k < 3; k++) {
      const inv = 1 / (d[k]! || 1e-9);
      const a = (s.min[k]! - o[k]!) * inv;
      const b = (s.max[k]! - o[k]!) * inv;
      const first = Math.min(a, b);
      if (first > t0) {
        t0 = first;
        face = k;
      }
      t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 >= t1 || face < 0 || t0 >= near) continue;
    near = t0;
    hit = face === 1 && d[1]! < 0 ? [o[0]! + d[0]! * t0, s.max[1], o[2]! + d[2]! * t0] : null;
    // The edge of a book or of the rug is no wall.
    if (!hit && s.max[1] - s.min[1] < 0.6 && s.max[1] < 2)
      hit = [o[0]! + d[0]! * t0, s.max[1], o[2]! + d[2]! * t0];
  }
  if (d[1]! < 0) {
    const t = -o[1]! / d[1]!;
    if (t < near) {
      const [x, z] = [o[0]! + d[0]! * t, o[2]! + d[2]! * t];
      if (inside(x, z, ROOM)) return [x, 0, z];
      return null;
    }
  }
  return hit;
}

/** Out of the way of things and walls at height `y`. Writes into `at` from `i`; true when it moved. */
export function pushOut(at: Float64Array, i: number, y: number, more = HALF + 0.2): boolean {
  let moved = false;
  for (const b of BLOCKS) {
    if (y < b.from - 0.05 || y > b.to - 0.05) continue;
    const [x, z] = [at[i]!, at[i + 1]!];
    const sides = [
      x - (b.min[0] - more),
      b.max[0] + more - x,
      z - (b.min[1] - more),
      b.max[1] + more - z,
    ];
    if (sides.some((s) => s <= 0)) continue;
    // Never into a wall.
    const room = [
      b.min[0] - more > ROOM.min[0] + 0.5,
      b.max[0] + more < ROOM.max[0] - 0.5,
      b.min[1] - more > ROOM.min[2] + 0.5,
      b.max[1] + more < ROOM.max[2] - 0.5,
    ];
    let best = -1;
    for (let k = 0; k < 4; k++) if (room[k] && (best < 0 || sides[k]! < sides[best]!)) best = k;
    if (best < 0) continue;
    at[best < 2 ? i : i + 1]! += (best % 2 ? 1 : -1) * sides[best]!;
    moved = true;
  }
  for (let k = 0; k < 2; k++) {
    const axis = k * 2;
    const v = Math.min(ROOM.max[axis]! - 0.8, Math.max(ROOM.min[axis]! + 0.8, at[i + k]!));
    if (v !== at[i + k]) moved = true;
    at[i + k] = v;
  }
  return moved;
}
