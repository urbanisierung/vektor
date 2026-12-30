/** Soft, turned and thin shapes that several things share. */
import { add, cross, dot, type Mesher, scale, sub, unit, type V3 } from "@vektor/shell";

const TAU = Math.PI * 2;
const power = (v: number, p: number): number => Math.sign(v) * Math.abs(v) ** p;

/** A ball, stretched, and with `square` below 1 more like a cushion. `bend` moves a point afterwards. */
export function ball(m: Mesher, at: V3, r: V3, sides = 20, square = 1, bend?: (p: V3) => V3): void {
  const rows: V3[][] = [];
  const n = Math.max(6, Math.round(sides * 0.6));
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (i / n) - Math.PI / 2;
    const [ca, sa] = [power(Math.cos(a), square), power(Math.sin(a), square)];
    const row: V3[] = [];
    for (let k = 0; k < sides; k++) {
      const b = (k / sides) * TAU;
      const p: V3 = [
        r[0] * ca * power(Math.sin(b), square),
        r[1] * sa,
        r[2] * ca * power(Math.cos(b), square),
      ];
      const [x, y, z] = bend ? bend(p) : p;
      row.push([at[0] + x, at[1] + y, at[2] + z]);
    }
    rows.push(row);
  }
  m.grid(rows, true);
}

/** Turned on a lathe around the upright through `at`: heights and radii from below. */
export function turned(
  m: Mesher,
  at: V3,
  profile: readonly (readonly [number, number])[],
  sides = 24,
): void {
  m.lathe(profile, sides, at, "y");
}

/** A sheet with thickness: `f` gives the points for 0..1 in both directions. Both faces, no rim. */
export function sheet(
  m: Mesher,
  nu: number,
  nv: number,
  f: (u: number, v: number) => V3,
  both = false,
): void {
  const rows: V3[][] = [];
  for (let j = 0; j <= nv; j++)
    rows.push(Array.from({ length: nu + 1 }, (_, i) => f(i / nu, j / nv)));
  m.grid(rows);
  if (both) m.grid(rows.toReversed());
}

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

/** Half widths along a leaf. */
export const LEAF = [0.05, 0.6, 0.95, 1, 0.75, 0.4, 0.02];

/** A leaf: raised along its middle, seen from both sides. `up` is about where it faces. */
export function blade(
  m: Mesher,
  from: V3,
  to: V3,
  up: V3,
  wide: number,
  outline: readonly number[] = LEAF,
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
