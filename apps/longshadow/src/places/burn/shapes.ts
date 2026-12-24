/** Shapes of the Burn that the shared kit does not have: single stones, broken rock, limbs, leaves. */
import type { Valley } from "@vektor/longshadow-wasm";
import { add, cross, dot, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Level, Site } from "../kit";
import { boulder, luck, noise } from "../kit/ruin";
import type { Stock } from "../kit/stock";

export type Name =
  | "burnRed"
  | "burnStone"
  | "burnSlab"
  | "burnWood"
  | "burnMetal"
  | "burnLinen"
  | "burnLeaf"
  | "burnFruit";

export interface Ctx {
  /** A stock that takes points of the world. */
  stock(name: Name, level?: Level): Stock;
  /** Height of the land, as the simulation reads it. */
  ground(x: number, z: number): number;
}

function heightAt(
  side: number,
  spacing: number,
  heights: Float32Array,
  x: number,
  z: number,
): number {
  const middle = (side - 1) / 2;
  const [u, v] = [x / spacing + middle, z / spacing + middle];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - j];
  const at = (p: number, q: number): number => heights[q * side + p]!;
  return (
    (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
    (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  );
}

export function context(site: Site, { side, spacing, heights }: Valley): Ctx {
  return {
    // Far off everything is red rock: one batch for all of it.
    stock: (name, level = "near") =>
      site.stock(level === "far" ? "burnRed" : name, level).stand([0, 0, 0], 0),
    ground: (x, z) => heightAt(side, spacing, heights, x, z),
  };
}

const NO_UV = [0, 0] as const;
export const UP: V3 = [0, 1, 0];
export const tri = (stock: Stock, a: V3, b: V3, c: V3): void =>
  stock.face([a, b, c], [NO_UV, NO_UV, NO_UV]);
export const quad = (stock: Stock, a: V3, b: V3, c: V3, d: V3): void =>
  stock.face([a, b, c, d], [NO_UV, NO_UV, NO_UV, NO_UV]);

/** A place along three directions from `o`. */
export const along = (o: V3, u: V3, a: number, v: V3, b: number, w: V3, c: number): V3 => [
  o[0] + u[0] * a + v[0] * b + w[0] * c,
  o[1] + u[1] * a + v[1] * b + w[1] * c,
  o[2] + u[2] * a + v[2] * b + w[2] * c,
];

/** Corners of a stone's outline, counter-clockwise, as parts of its half width and height. */
const OUTLINE: readonly (readonly [number, number])[] = [
  [1, -0.55],
  [1, 0.55],
  [0.65, 1],
  [-0.65, 1],
  [-1, 0.55],
  [-1, -0.55],
  [-0.65, -1],
  [0.65, -1],
];

/**
 * One stone set in a face that looks to `n` (u x v = n): its back `deep` behind `c`, its belly `out` in front. No
 * back side, which nobody sees.
 */
export function stone(
  stock: Stock,
  c: V3,
  [u, v, n]: readonly [V3, V3, V3],
  [hu, hv]: readonly [number, number],
  out: number,
  seed: number,
  deep = 0.08,
): void {
  const back: V3[] = [];
  const front: V3[] = [];
  OUTLINE.forEach(([a, b], i) => {
    const [x, y] = [
      a * hu * (0.9 + 0.1 * luck(seed, i)),
      b * hv * (0.88 + 0.12 * luck(seed, i, 1)),
    ];
    back.push(along(c, u, x, v, y, n, -deep));
    const rise = out * (0.25 + 0.55 * luck(seed, i, 2));
    front.push(along(c, u, x * 0.86, v, y * 0.82, n, rise));
  });
  const belly = along(c, u, (luck(seed, 9) - 0.5) * hu, v, (luck(seed, 9, 1) - 0.5) * hv, n, out);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    quad(stock, back[i]!, back[j]!, front[j]!, front[i]!);
    tri(stock, belly, front[i]!, front[j]!);
  }
}

export interface Lay {
  course: number;
  long: number;
  out: number;
  seed: number;
  /** For a stone at this height, instead of the one given. */
  other?: (at: V3) => Stock;
}

/** Courses of single stones over a rectangle with the middle `c`, `wide` along u and `high` along v. */
export function courses(
  stock: Stock,
  c: V3,
  axes: readonly [V3, V3, V3],
  wide: number,
  high: number,
  { course, long, out, seed, other }: Lay,
): void {
  const [u, v, n] = axes;
  const rows = Math.max(1, Math.round(high / course));
  const tall = high / rows;
  for (let r = 0; r < rows; r++) {
    let x = -wide / 2;
    for (let i = 0; x < wide / 2 - 0.01; i++) {
      let w = long * (0.6 + 0.85 * luck(seed, r, i));
      // No slivers at the end.
      if (wide / 2 - x - w < long * 0.45) w = wide / 2 - x;
      const y = -high / 2 + (r + 0.5) * tall + (luck(seed, r, i + 40) - 0.5) * tall * 0.12;
      const at = along(c, u, x + w / 2, v, y, n, 0);
      stone(
        other?.(at) ?? stock,
        at,
        axes,
        [w / 2 - 0.008, tall / 2 - 0.006],
        out,
        seed + r * 31 + i * 7.7,
      );
      x += w;
    }
  }
}

/** A boulder whose box has the middle `at` and the half sizes `half`. */
export function rock(stock: Stock, at: V3, half: V3, seed: number, cells = 6, yaw = 0): void {
  stock.stand(at, yaw).mesh(boulder(half, seed, cells));
  stock.stand([0, 0, 0], 0);
}

/** A round limb along `path`, `ridge` deep in its bark; u of the texture runs along it. */
export function limb(
  stock: Stock,
  path: readonly V3[],
  radius: readonly number[],
  sides = 8,
  ridge = 0,
  seed = 0,
): void {
  let side: V3 = [1, 0, 0];
  let long = 0;
  const lengths: number[] = [];
  const rows = path.map((p, k) => {
    const way = unit(sub(path[Math.min(path.length - 1, k + 1)]!, path[Math.max(0, k - 1)]!));
    // Carried along from ring to ring, so that the bark does not twist by itself.
    if (Math.abs(dot(way, side)) > 0.9) side = [0, 0, 1];
    side = unit(sub(side, scale(way, dot(side, way))));
    const other = cross(way, side);
    long += k > 0 ? Math.hypot(...sub(p, path[k - 1]!)) : 0;
    lengths.push(long);
    return Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = ((i % sides) / sides) * Math.PI * 2;
      const r = radius[k]! * (1 + ridge * (luck(seed, i % sides) - 0.5 + 0.6 * noise(scale(p, 5))));
      return add(p, add(scale(side, Math.cos(a) * r), scale(other, Math.sin(a) * r)));
    });
  });
  stock.grid(rows, (r, i) => [lengths[r]!, (i / sides) * 2]);
}

/** A thin straight thing: a rope, a rod. */
export const rod = (stock: Stock, a: V3, b: V3, thick: number): void =>
  stock.beam(a, b, thick, thick, 1, 0);

/** A rope that hangs through by `sag`. */
export function rope(stock: Stock, a: V3, b: V3, thick: number, sag: number, pieces = 8): void {
  const at = (t: number): V3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  for (let i = 0; i < pieces; i++) rod(stock, at(i / pieces), at((i + 1) / pieces), thick);
}

/** Cloth through rows of points, seen from both sides. */
export function sheet(stock: Stock, rows: readonly (readonly V3[])[]): void {
  stock.grid(rows, (r, i) => [i, r]);
  stock.grid(
    rows.map((row) => row.map((p): V3 => [p[0], p[1] - 0.006, p[2]]).toReversed()),
    (r, i) => [i, r],
  );
}

/** `n + 1` rows of `m + 1` points of a function over the unit square. */
export const patch = (n: number, m: number, at: (a: number, b: number) => V3): V3[][] =>
  Array.from({ length: n + 1 }, (_, r) =>
    Array.from({ length: m + 1 }, (_p, i) => at(i / m, r / n)),
  );

/** One leaf from its stalk at `at` towards `way`, seen from both sides. */
export function leaf(stock: Stock, at: V3, way: V3, long: number, seed: number): void {
  const across = unit(cross(way, [luck(seed, 1) - 0.5, 1, luck(seed, 2) - 0.5]));
  const tip = add(at, scale(way, long));
  const middle = add(at, scale(way, long * 0.45));
  const fold: V3 = [0, long * 0.12, 0];
  const a = add(add(middle, scale(across, long * 0.3)), fold);
  const b = add(add(middle, scale(across, -long * 0.3)), fold);
  tri(stock, at, a, tip);
  tri(stock, at, tip, b);
  tri(stock, at, tip, a);
  tri(stock, at, b, tip);
}

/** A closed shape turned around the vertical: a jar, a fruit. Inside too, if `open`. */
export function turned(
  stock: Stock,
  at: V3,
  profile: readonly (readonly [number, number])[],
  sides = 12,
  open = false,
): void {
  stock.lathe(at, profile, sides, 1);
  if (open)
    stock.lathe(
      at,
      profile.toReversed().map(([y, r]) => [y, r * 0.86] as const),
      sides,
      1,
    );
}
