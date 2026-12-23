/** Small pieces of the Stair. All points are local to where the stock stands. */
import { add, cross, scale, sub, unit, type V3 } from "@vektor/shell";
import { luck } from "../kit/ruin";
import type { Stock } from "../kit/stock";

/** One slab with its own corners: top and four sides. Nobody sees underneath. */
function slab(stock: Stock, top: readonly V3[], thick: V3): void {
  const low = top.map((p) => sub(p, thick));
  const uv = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  stock.face(top, uv);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    stock.face([top[i]!, low[i]!, low[j]!, top[j]!], uv);
  }
}

/**
 * Courses of stone slates over a slope. `eave` is the middle of the lower edge, `up` the way to the ridge (its length is
 * the length of the slope), `along` a unit direction across it. Each course covers the head of the one below.
 */
export function slates(
  stock: Stock,
  eave: V3,
  up: V3,
  along: V3,
  wide: number,
  seed: number,
): void {
  const long = Math.hypot(...up);
  const u = scale(up, 1 / long);
  let n = unit(cross(along, u));
  if (n[1] < 0) n = scale(n, -1);
  // Right-handed with the normal, whichever way `along` was given.
  const side = unit(cross(u, n));
  const courses = Math.max(1, Math.round(long / 0.36));
  const step = long / courses;
  for (let c = 0; c < courses; c++) {
    let x = -wide / 2;
    for (let i = 0; x < wide / 2 - 0.02; i++) {
      let w = 0.3 + 0.3 * luck(seed, c, i);
      if (wide / 2 - x - w < 0.2) w = wide / 2 - x;
      // Big slates at the eave, smaller ones toward the ridge; ragged lower edges.
      const from = c * step - 0.07 * luck(seed, i, c) - (c === 0 ? 0.08 : 0);
      const to = Math.min(long, (c + 1.35) * step);
      const lift = 0.055 + 0.04 * luck(c, i, seed);
      const at = (a: number, s: number, h: number): V3 =>
        add(eave, add(scale(side, a), add(scale(u, s), scale(n, h))));
      const lean = 0.012 * (luck(seed, c, i + 40) - 0.5);
      slab(
        stock,
        [
          at(x + 0.008, from + lean, lift),
          at(x + w - 0.008, from - lean, lift),
          at(x + w - 0.008, to, 0.012),
          at(x + 0.008, to, 0.012),
        ],
        scale(n, 0.035),
      );
      x += w;
    }
  }
}

/** A side of a wall: its outward direction and the direction along it. */
export interface Face {
  out: V3;
  along: V3;
}
export const SOUTH: Face = { out: [0, 0, 1], along: [1, 0, 0] };
export const NORTH: Face = { out: [0, 0, -1], along: [-1, 0, 0] };
export const EASTWARD: Face = { out: [1, 0, 0], along: [0, 0, -1] };
export const WESTWARD: Face = { out: [-1, 0, 0], along: [0, 0, 1] };

/** A point on a wall: `a` along it, `y` up, `d` out of it. */
export const on = (at: V3, face: Face, a: number, y: number, d: number): V3 =>
  add(at, add(scale(face.along, a), add([0, y, 0], scale(face.out, d))));

/** A block on a wall, `deep` out of it. */
export function proud(
  stock: Stock,
  at: V3,
  face: Face,
  a: number,
  y: number,
  wide: number,
  high: number,
  deep: number,
  bevel = 0.02,
): void {
  const mid = on(at, face, a, y, deep / 2 - 0.02);
  const flat = Math.abs(face.along[0]) > 0.5;
  stock.box(mid, [flat ? wide : deep + 0.04, high, flat ? deep + 0.04 : wide], 3, bevel);
}

/**
 * A window: a surround of single stones with an arch of three, a dark pane just off the wall, an iron cross. The wall
 * itself is whole; the depth of the surround reads as a recess.
 */
export function window(
  stone: Stock,
  iron: Stock,
  at: V3,
  face: Face,
  wide: number,
  high: number,
): void {
  const [w, h] = [wide / 2, high / 2];
  proud(iron, at, face, 0, 0, wide, high, 0.03, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      proud(
        stone,
        at,
        face,
        s * (w + 0.08),
        -h + ((i + 0.5) * high) / 3,
        0.16,
        high / 3 - 0.02,
        0.13,
      );
    // Two stones lean together over the pane.
    const foot = on(at, face, s * (w + 0.14), h - 0.02, 0.05);
    stone.beam(foot, on(at, face, s * 0.02, h + 0.2, 0.05), 0.17, 0.15, 3, 0.02, face.out);
  }
  proud(stone, at, face, 0, -h - 0.08, wide + 0.5, 0.14, 0.2);
  proud(iron, at, face, 0, 0, 0.035, high, 0.07, 0);
  proud(iron, at, face, 0, h * 0.2, wide, 0.035, 0.07, 0);
}

/** A door leaf of boards with two iron straps, standing flat before a wall. `at` is the middle of its foot. */
export function leaf(
  wood: Stock,
  iron: Stock,
  at: V3,
  face: Face,
  wide: number,
  high: number,
): void {
  const n = Math.max(3, Math.round(wide / 0.24));
  for (let i = 0; i < n; i++)
    proud(
      wood,
      at,
      face,
      wide * ((i + 0.5) / n - 0.5),
      high / 2 + 0.02,
      wide / n - 0.015,
      high - 0.05 * luck(i, n),
      0.09,
      0.012,
    );
  for (const y of [0.22, 0.75]) proud(iron, at, face, 0, y * high, wide * 0.92, 0.09, 0.12, 0.01);
  proud(iron, at, face, wide * 0.32, high * 0.48, 0.07, 0.16, 0.15, 0.02);
}

/** A turned column on a square foot with a square cap: fills a post of 0.44 m. `at` is its foot. */
export function column(stock: Stock, at: V3, high: number): void {
  stock.box(add(at, [0, 0.07, 0]), [0.5, 0.14, 0.5], 3, 0.02);
  stock.lathe(
    at,
    [
      [0.13, 0.23],
      [0.18, 0.25],
      [0.24, 0.23],
      [0.27, 0.185],
      [0.32, 0.2],
      [high * 0.4, 0.205],
      [high - 0.42, 0.165],
      [high - 0.37, 0.19],
      [high - 0.32, 0.17],
      [high - 0.2, 0.2],
      [high - 0.13, 0.26],
    ],
    16,
    1,
  );
  stock.box(add(at, [0, high - 0.07, 0]), [0.56, 0.14, 0.56], 3, 0.02);
}

/** A bell with its mouth at `at`, open below, with a clapper. `size`: radius of the mouth. */
export function bell(bronze: Stock, iron: Stock, at: V3, size: number): void {
  const p = (y: number, r: number) => [y * size, r * size] as const;
  bronze.lathe(
    at,
    [
      p(0, 1),
      p(0.08, 1.03),
      p(0.2, 0.9),
      p(0.45, 0.72),
      p(0.9, 0.6),
      p(1.35, 0.55),
      p(1.55, 0.44),
      p(1.66, 0.2),
      p(1.68, 0.01),
    ],
    24,
    1,
  );
  // The inside, turned the other way round.
  bronze.lathe(
    at,
    [p(1.5, 0.01), p(1.4, 0.4), p(0.9, 0.5), p(0.45, 0.62), p(0.12, 0.84), p(0, 1)],
    24,
    1,
  );
  for (const y of [0.3, 1.3])
    bronze.lathe(
      at,
      [p(y - 0.03, y < 1 ? 0.8 : 0.55), p(y, y < 1 ? 0.86 : 0.6), p(y + 0.03, y < 1 ? 0.78 : 0.54)],
      24,
      1,
    );
  iron.box(add(at, [0, 1.8 * size, 0]), [0.35 * size, 0.3 * size, 0.16 * size], 1, 0.02);
  iron.beam(add(at, [0, 1.4 * size, 0]), add(at, [0, 0.1 * size, 0]), 0.09 * size, 0.09 * size, 1);
  iron.lathe(at, [p(-0.08, 0.01), p(0.02, 0.17), p(0.14, 0.01)], 10, 1);
}

/** Loose stones piled into a box of `wide` by `high` by `deep` with its foot at `at`. */
export function stack(
  stock: Stock,
  at: V3,
  wide: number,
  high: number,
  deep: number,
  seed: number,
) {
  const rows = Math.max(1, Math.round(high / 0.24));
  const each = high / rows;
  for (let r = 0; r < rows; r++) {
    const n = Math.max(1, Math.round(wide / 0.55));
    const cut = n > 1 ? 0.5 * (luck(seed, r) - 0.5) : 0;
    for (let i = 0; i < n; i++) {
      const from = i === 0 ? -0.5 : -0.5 + (i + cut) / n;
      const to = i === n - 1 ? 0.5 : -0.5 + (i + 1 + cut) / n;
      const long = (to - from) * wide;
      const jut = (k: number): number => 0.07 * (luck(seed, r * 7 + i, k) - 0.5);
      stock.box(
        add(at, [((from + to) / 2) * wide + jut(0), (r + 0.5) * each, jut(1)]),
        [long - 0.01 + jut(2), each + 0.012, deep + jut(3)],
        2,
        0.07,
      );
    }
  }
}
