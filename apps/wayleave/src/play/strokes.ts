/** From what a hand draws to roads: pure geometry, metres. */
import type { Point } from "@vektor/wayleave-wasm";

export type Curve = readonly [Point, Point, Point];

export const between = (a: Point, b: Point, t = 0.5): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
export const apart = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const straight = (a: Point, b: Point): Curve => [a, between(a, b), b];

/** The middle point of a curve that runs through `through` halfway. */
export const bendThrough = (a: Point, through: Point, b: Point): Point => [
  2 * through[0] - (a[0] + b[0]) / 2,
  2 * through[1] - (a[1] + b[1]) / 2,
];

const offLine = (p: Point, a: Point, b: Point): number => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / Math.max(dx * dx + dz * dz, 1e-6);
  return apart(p, between(a, b, Math.min(1, Math.max(0, t))));
};
/** The corners that matter (Douglas and Peucker). */
export function simplify(points: readonly Point[], tolerance: number): Point[] {
  if (points.length < 3) return [...points];
  const [first, last] = [points[0]!, points.at(-1)!];
  let [worst, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const off = offLine(points[i]!, first, last);
    if (off > worst) [worst, at] = [off, i];
  }
  if (worst <= tolerance) return [first, last];
  return [
    ...simplify(points.slice(0, at + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(at), tolerance),
  ];
}
/** A freehand line as few curves that go over into each other without a kink. */
export function curvesOf(points: readonly Point[], tolerance = 7): Curve[] {
  const v = simplify(points, tolerance);
  if (v.length < 2) return [];
  if (v.length === 2) return [straight(v[0]!, v[1]!)];
  return v
    .slice(1, -1)
    .map((corner, i) => [
      i === 0 ? v[0]! : between(v[i]!, corner),
      corner,
      i === v.length - 3 ? v.at(-1)! : between(corner, v[i + 2]!),
    ]);
}

/** Two rows of plots back to back, and a street. */
export const BLOCK = 88;
const MOST = 14;
/** Streets over a rectangle between two corners, along `yaw` and across it. */
export function gridOf(a: Point, b: Point, yaw: number, block = BLOCK): Curve[] {
  const [ux, uz] = [Math.cos(yaw), Math.sin(yaw)];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const wide = dx * ux + dz * uz;
  const deep = -dx * uz + dz * ux;
  const at = (u: number, v: number): Point => [a[0] + ux * u - uz * v, a[1] + uz * u + ux * v];
  const parts = (long: number) => Math.min(MOST, Math.max(1, Math.round(Math.abs(long) / block)));
  const [across, down] = [parts(wide), parts(deep)];
  if (Math.abs(wide) < 24 || Math.abs(deep) < 24) return [];
  const roads: Curve[] = [];
  for (let i = 0; i <= down; i++)
    roads.push(straight(at(0, (deep * i) / down), at(wide, (deep * i) / down)));
  for (let i = 0; i <= across; i++)
    roads.push(straight(at((wide * i) / across, 0), at((wide * i) / across, deep)));
  return roads;
}

/** Whether a place lies in the rectangle between two corners, along `yaw`. */
export function inBox(p: Point, a: Point, b: Point, yaw: number): boolean {
  const [ux, uz] = [Math.cos(yaw), Math.sin(yaw)];
  const run = (q: Point) => (q[0] - a[0]) * ux + (q[1] - a[1]) * uz;
  const over = (q: Point) => -(q[0] - a[0]) * uz + (q[1] - a[1]) * ux;
  const [s, t, w, d] = [run(p), over(p), run(b), over(b)];
  return s >= Math.min(0, w) && s <= Math.max(0, w) && t >= Math.min(0, d) && t <= Math.max(0, d);
}

/** Whether a place can be as near as that to a curve at all. */
export const within = ([a, b, c]: Curve, p: Point, reach: number): boolean =>
  p[0] > Math.min(a[0], b[0], c[0]) - reach &&
  p[0] < Math.max(a[0], b[0], c[0]) + reach &&
  p[1] > Math.min(a[1], b[1], c[1]) - reach &&
  p[1] < Math.max(a[1], b[1], c[1]) + reach;

/** Nearest place on a curve: how far, and the bearing of the road there. */
export function nearestOn(c: Curve, p: Point): { away: number; yaw: number } {
  let away = Infinity;
  let yaw = 0;
  let last = c[0];
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const next = between(between(c[0], c[1], t), between(c[1], c[2], t), t);
    const off = offLine(p, last, next);
    if (off < away) {
      away = off;
      yaw = Math.atan2(next[1] - last[1], next[0] - last[0]);
    }
    last = next;
  }
  return { away, yaw };
}

/** Places on the way from one to the other, `step` apart, without the first. */
export function along(a: Point, b: Point, step: number): Point[] {
  const n = Math.max(1, Math.ceil(apart(a, b) / step));
  return Array.from({ length: n }, (_, i) => between(a, b, (i + 1) / n));
}
