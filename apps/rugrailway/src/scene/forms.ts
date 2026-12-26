/** Soft and turned shapes that several toys share. */
import { type Mesher, type V3 } from "@vektor/shell";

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

/** The outline of a star with five points. */
export const starOutline = (r: number, inner = 0.5, turn = 0): [number, number][] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU + turn;
    const s = i % 2 ? r * inner : r;
    return [Math.sin(a) * s, Math.cos(a) * s];
  });
/** A star with a front that comes to a ridge. */
export function star(m: Mesher, at: V3, u: V3, v: V3, r: number, deep: number): void {
  const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const p = (a: number, b: number, c: number): V3 => [
    at[0] + u[0] * a + v[0] * b + n[0] * c,
    at[1] + u[1] * a + v[1] * b + n[1] * c,
    at[2] + u[2] * a + v[2] * b + n[2] * c,
  ];
  const rim = starOutline(r);
  for (let i = 0; i < 10; i++) {
    const [a, b] = [rim[i]!, rim[(i + 1) % 10]!];
    m.face([p(0, 0, deep), p(...a, 0), p(...b, 0)], n);
    m.face([p(0, 0, -deep), p(...a, 0), p(...b, 0)], [-n[0], -n[1], -n[2]]);
  }
}
