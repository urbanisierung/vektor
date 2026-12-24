/**
 * How grass thins out with distance, and what the shaders are told about it. Blades stand on three lattices,
 * one per ring. With distance fewer of a lattice's blades grow and the others get wider, so that the ground
 * stays as covered; where one ring hands over to the next both grow a share.
 */
import { type GrassDesc, type Tier } from "../api";

export const TILE = 4;
export const TILE_CAP = 1024;
export const KIND_FLOATS = 12;
/** Blades a ring's mesh stands for, and its vertices and indices. */
export const SHAPES = [
  { blades: 1, vertices: 7, indices: [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6] },
  { blades: 1, vertices: 5, indices: [0, 1, 2, 2, 1, 3, 2, 3, 4] },
  { blades: 3, vertices: 9, indices: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
] as const;

export interface Ring {
  /** Metres: the ring's share rises over the first pair, falls over the last. */
  in: readonly [number, number];
  /** Over these fewer blades grow, down to `floor`, and wider ones. */
  thin: readonly [number, number];
  out: readonly [number, number];
  floor: number;
  /** Blade width at full density, metres. */
  width: number;
  /** Blades along a tile's side. */
  side: number;
  /** Instances its part of the buffer holds. */
  cap: number;
}
export interface Field {
  rings: readonly Ring[];
}

/** Metres of blade width per square metre of ground. */
const COVER = 2.4;

function field(sides: number[], caps: number[], reach: number): Field {
  const near = reach >= 90 ? 1 : reach / 90 + 0.05;
  const shape = [
    { in: [-2, -1], thin: [4.5, 11.5], out: [10, 13.5], floor: 0.4 },
    { in: [10, 13.5], thin: [17, 40], out: [36, 45], floor: 0.3 },
    { in: [36, 45], thin: [52, 90], out: [76, 90], floor: 0.4 },
  ] as const;
  return {
    rings: shape.map((r, i) => {
      const side = sides[i]!;
      const scale = (p: readonly [number, number]): [number, number] =>
        i === 2 && p === r.out ? [reach - 14, reach] : [p[0] * near, p[1] * near];
      return {
        in: scale(r.in),
        thin: scale(r.thin),
        out: scale(r.out),
        floor: r.floor,
        width: COVER / ((side / TILE) ** 2 * SHAPES[i]!.blades),
        side,
        cap: caps[i]!,
      };
    }),
  };
}

const HIGH = field([72, 32, 11], [50_000, 64_000, 36_000], 90);
const LOW = field([48, 22, 8], [20_000, 26_000, 14_000], 70);
const FIELDS: Readonly<Record<Tier, Field>> = {
  phone: LOW,
  low: LOW,
  medium: LOW,
  high: HIGH,
  ultra: field([88, 40, 14], [86_000, 104_000, 60_000], 90),
};
export const fieldOf = (tier: Tier): Field => FIELDS[tier];
export const reachOf = (f: Field): number => f.rings.at(-1)!.out[1];

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// grass_place.wgsl has the same two.
const thinned = (r: Ring, d: number): number => 1 + (r.floor - 1) * smooth(r.thin[0], r.thin[1], d);
const share = (r: Ring, d: number): number => smooth(...r.in, d) * (1 - smooth(...r.out, d));
/** The share of a ring's lattice that grows at `d` metres. */
export const keepAt = (r: Ring, d: number): number => thinned(r, d) * share(r, d);

/** Metres of blade width per square metre at `d`, all rings. */
export function coverage(f: Field, d: number): number {
  return f.rings.reduce(
    (sum, r, i) =>
      sum + (keepAt(r, d) * (r.side / TILE) ** 2 * SHAPES[i]!.blades * r.width) / thinned(r, d),
    0,
  );
}

/** Instances of a ring in a view that opens `angle` radians, all of it meadow. */
export function expected(r: Ring, angle: number): number {
  let sum = 0;
  for (let d = 0.25; d < r.out[1]; d += 0.5) sum += keepAt(r, d) * d * 0.5;
  return sum * angle * (r.side / TILE) ** 2;
}

/** One row per layer: colour, height; flower colour, share of flowers; dry, still, reeds, whether it grows. */
export function packKinds(kinds: GrassDesc["kinds"]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(16 * KIND_FLOATS);
  kinds.slice(0, 16).forEach((k, i) => {
    if (!k) return;
    out.set(
      [
        ...k.color,
        k.height,
        ...(k.flowers ?? [0, 0, 0]),
        k.flowers ? 1 : 0,
        k.dry ?? 0,
        k.still ? 1 : 0,
        k.reeds ?? 0,
        1,
      ],
      i * KIND_FLOATS,
    );
  });
  return out;
}
