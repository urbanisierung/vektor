/** Shapes for what is alive or thin: bodies by their outline, tapering limbs, spikes, feathers. */
import { add, cross, dot, type Mesher, scale, sub, unit, type V3 } from "@vektor/shell";

const TAU = Math.PI * 2;

/** How a body looks where one cuts it: z, height of the middle, half width, half height. */
export type Cut = readonly [number, number, number, number];

/** A smooth way through all numbers: `per` places between every two. */
export function smooth<T extends readonly number[]>(points: readonly T[], per: number): T[] {
  const out: T[] = [];
  const at = (i: number): T => points[Math.max(0, Math.min(points.length - 1, i))]!;
  for (let i = 0; i + 1 < points.length; i++)
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(
        b.map((v, j) => {
          const [p, n] = [(c[j]! - a[j]!) / 2, (d[j]! - v) / 2];
          const w = c[j]!;
          return v + p * t + (3 * (w - v) - 2 * p - n) * t * t + (2 * (v - w) + p + n) * t * t * t;
        }) as unknown as T,
      );
    }
  out.push(points.at(-1)!);
  return out;
}

/** A body along z, from its first cut to its last. `of` names the material at a z: stripes. */
export function loft(of: (z: number) => Mesher, cuts: readonly Cut[], sides = 20): void {
  const ring = ([z, y, rx, ry]: Cut): V3[] =>
    Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      return [Math.cos(a) * rx, y + Math.sin(a) * ry, z];
    });
  for (let i = 1; i < cuts.length; i++)
    of((cuts[i - 1]![0] + cuts[i]![0]) / 2).grid([ring(cuts[i - 1]!), ring(cuts[i]!)], true);
}

/** Two directions that stand upright on `t`; the three are like x, y, z. */
function across(t: V3): [V3, V3] {
  const side = unit(cross(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t));
  return [side, cross(t, side)];
}

/** A tube with a radius at each point, for legs and stems. */
export function limb(
  m: Mesher,
  path: readonly V3[],
  radius: readonly number[] | ((t: number) => number),
  sides = 7,
): void {
  const last = path.length - 1;
  let u: V3 | null = null;
  const rows = path.map((p, i) => {
    const t = unit(sub(path[Math.min(last, i + 1)]!, path[Math.max(0, i - 1)]!));
    if (!u) [u] = across(t);
    u = unit(sub(u, scale(t, dot(u, t))));
    const v = cross(t, u);
    const r = typeof radius === "function" ? radius(i / last) : radius[i]!;
    const side = u;
    return Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      return add(p, add(scale(side, Math.cos(a) * r), scale(v, Math.sin(a) * r)));
    });
  });
  m.grid(rows, true);
}

/** A thorn, a bristle: a cone without a foot. */
export function spike(m: Mesher, from: V3, to: V3, r: number, sides = 3): void {
  const [u, v] = across(unit(sub(to, from)));
  const at = (k: number): V3 => {
    const a = (k / sides) * TAU;
    return add(from, add(scale(u, Math.cos(a) * r), scale(v, Math.sin(a) * r)));
  };
  for (let k = 0; k < sides; k++) m.tri(at(k), at(k + 1), to);
}

/** Half widths along a feather or a leaf. */
const FEATHER = [0.35, 0.85, 1, 1, 0.92, 0.6, 0.05];
export const LEAF = [0.05, 0.6, 0.95, 1, 0.75, 0.4, 0.02];

/** A feather or a narrow leaf: raised along its middle, seen from both sides. `up` is about where it faces. */
export function blade(
  m: Mesher,
  from: V3,
  to: V3,
  up: V3,
  wide: number,
  outline: readonly number[] = FEATHER,
  droop = 0,
): void {
  const way = sub(to, from);
  const side = unit(cross(up, way));
  const n = unit(cross(way, side));
  const rows = outline.map((w, i): V3[] => {
    const t = i / (outline.length - 1);
    const p = add(add(from, scale(way, t)), scale(n, -droop * t * t));
    return [
      add(p, scale(side, wide * w)),
      add(p, scale(n, wide * w * 0.28)),
      add(p, scale(side, -wide * w)),
    ];
  });
  m.grid(rows);
  m.grid(rows.map((r) => r.toReversed()));
}

/** A piece of a ball's skin: a lens on a surface at `at` that faces `out`. */
export function spot(m: Mesher, at: V3, out: V3, r: number, tall = r, sides = 10): void {
  const n = unit(out);
  const [u, v] = across(n);
  const rim = (k: number, s: number, h: number): V3 => {
    const a = (k / sides) * TAU;
    return add(
      at,
      add(add(scale(u, Math.cos(a) * r * s), scale(v, Math.sin(a) * tall * s)), scale(n, h)),
    );
  };
  const deep = Math.min(r, tall) * 0.3;
  const rows = [
    [1, 0],
    [0.75, 0.55],
    [0.4, 0.9],
    [0.001, 1],
  ].map(([s, h]) => Array.from({ length: sides }, (_, k) => rim(k, s!, h! * deep)));
  m.grid(rows, true);
}
