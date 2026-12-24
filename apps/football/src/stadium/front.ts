/** The line in plan along which a stand begins, clockwise seen from above: to the right for who looks at the stand from the pitch. */

/** x and z, the normal that points away from the pitch, metres along the line. */
export interface Knot {
  x: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
}
/** Between knots everything is straight, normals included. Behind the line lies depth `d`, along the normals. */
export interface Front {
  readonly knots: readonly Knot[];
  readonly closed: boolean;
  readonly length: number;
}

const front = (points: readonly Omit<Knot, "s">[], closed: boolean): Front => {
  let s = 0;
  const all = closed ? [...points, points[0]!] : points;
  const knots = all.map((p, i) => {
    const q = all[i - 1] ?? p;
    s += Math.hypot(p.x - q.x, p.z - q.z);
    return { ...p, s };
  });
  return { knots, closed, length: s };
};

/** Corners turn by at most this much from knot to knot. */
const TURN = (4 * Math.PI) / 180;

/** |x / a| ^ n + |z / b| ^ n = 1, from the left end on. */
export function oval(a: number, b: number, n: number): Front {
  const steps = Math.round((Math.PI * 2) / TURN);
  const m = 1 / (n - 1);
  return front(
    Array.from({ length: steps }, (_, i) => {
      const angle = -Math.PI + (i / steps) * Math.PI * 2;
      const [c, d] = [Math.cos(angle), Math.sin(angle)];
      const [p, q] = [Math.abs(a * c), Math.abs(b * d)];
      const t = (p ** (n * m) + q ** (n * m)) ** (1 / n);
      return {
        x: (Math.sign(c) * a * p ** m) / t,
        z: (Math.sign(d) * b * q ** m) / t,
        nx: c,
        nz: d,
      };
    }),
    true,
  );
}

const corner = (cx: number, cz: number, r: number, from: number, to: number) => {
  const steps = Math.ceil(Math.abs(to - from) / TURN);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    const [nx, nz] = [Math.cos(angle), Math.sin(angle)];
    return { x: cx + nx * r, z: cz + nz * r, nx, nz };
  });
};
const Q = Math.PI / 2;

/** Rectangle of half sizes `x` and `z` with round corners. */
export const rounded = (x: number, z: number, r: number): Front =>
  front(
    [
      corner(-x + r, -z + r, r, -2 * Q, -Q),
      corner(x - r, -z + r, r, -Q, 0),
      corner(x - r, z - r, r, 0, Q),
      corner(-x + r, z - r, r, Q, 2 * Q),
    ].flat(),
    true,
  );
/** The same without its right side: from (end, z) around the left to (end, -z). */
export const horseshoe = (x: number, z: number, r: number, end: number): Front =>
  front(
    [
      { x: end, z, nx: 0, nz: 1 },
      ...corner(-x + r, z - r, r, Q, 2 * Q),
      ...corner(-x + r, -z + r, r, 2 * Q, 3 * Q),
      { x: end, z: -z, nx: 0, nz: -1 },
    ],
    false,
  );
/** One straight stand: its middle in front at `at` along the normal, `half` to both sides. */
export function straight(nx: number, nz: number, at: number, half: number): Front {
  const end = (k: number) => ({ x: nx * at - nz * k, z: nz * at + nx * k, nx, nz });
  return front([end(-half), end(half)], false);
}

export interface Spot {
  x: number;
  z: number;
  nx: number;
  nz: number;
}
/** The place `s` along the line and `d` behind it. */
export function spot({ knots, closed, length }: Front, s: number, d: number, out: Spot): Spot {
  const at = closed ? ((s % length) + length) % length : s;
  let [lo, hi] = [0, knots.length - 1];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (knots[mid]!.s <= at) lo = mid;
    else hi = mid;
  }
  const [a, b] = [knots[lo]!, knots[hi]!];
  const t = (at - a.s) / (b.s - a.s || 1);
  out.nx = a.nx + (b.nx - a.nx) * t;
  out.nz = a.nz + (b.nz - a.nz) * t;
  out.x = a.x + (b.x - a.x) * t + out.nx * d;
  out.z = a.z + (b.z - a.z) * t + out.nz * d;
  return out;
}
/** `from`, the knots between, `to`: what a strip along the line is cut at. */
export function cuts({ knots, length, closed }: Front, from: number, to: number): number[] {
  const out = [from];
  for (const turn of closed ? [0, length] : [0])
    for (const { s } of knots)
      if (s + turn > from + 1e-3 && s + turn < to - 1e-3 && s + turn > out.at(-1)! + 1e-6)
        out.push(s + turn);
  out.push(to);
  return out;
}
/** Length of the line `d` behind the front between two places. */
export function stretch(line: Front, from: number, to: number, d: number): number {
  let sum = 0;
  const p = { x: 0, z: 0, nx: 0, nz: 0 };
  let [x, z] = [NaN, NaN];
  for (const s of cuts(line, from, to)) {
    spot(line, s, d, p);
    if (!Number.isNaN(x)) sum += Math.hypot(p.x - x, p.z - z);
    [x, z] = [p.x, p.z];
  }
  return sum;
}
/** The nearest place on the front: how far along, how far behind (negative: on the pitch's side). */
export function locate({ knots }: Front, x: number, z: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity };
  for (let i = 1; i < knots.length; i++) {
    const [a, b] = [knots[i - 1]!, knots[i]!];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    // Behind a corner the strip widens: walk its edges, not only its front.
    const side = (k: Knot, px: number, pz: number): number => -k.nz * px + k.nx * pz;
    const before = side(a, x - a.x, z - a.z);
    const after = side(b, x - b.x, z - b.z);
    if (before < -1e-6 || after > 1e-6) continue;
    const t = before / (before - after || 1);
    const [nx, nz] = [a.nx + (b.nx - a.nx) * t, a.nz + (b.nz - a.nz) * t];
    const d = ((x - a.x - dx * t) * nx + (z - a.z - dz * t) * nz) / (nx * nx + nz * nz);
    if (Math.abs(d) < Math.abs(best.d)) best = { s: a.s + (b.s - a.s) * t, d };
  }
  return best;
}
