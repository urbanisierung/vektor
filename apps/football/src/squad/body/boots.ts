/** Low football boots: upper on a last, sole plate with toe spring, laces, studs. */
import { bone, bump, clamp, curve, type P3, type Pull, ramp } from "@vektor/people";
import { type Ctx, legPoint, legPull, pick, rows } from "./limbs";
import { Region } from "./regions";

const HEEL = 0.076;
const LONG = 0.29;
/** Along the foot from heel (0) to toe (1): half breadth, top of the upper, shift outwards. */
const LAST = curve([
  [0, 0.004, 0.06, 0],
  [0.04, 0.029, 0.086, 0],
  [0.14, 0.0385, 0.102, 0],
  [0.27, 0.04, 0.104, 0],
  [0.42, 0.042, 0.095, -0.002],
  [0.57, 0.048, 0.073, -0.001],
  [0.71, 0.053, 0.059, 0.002],
  [0.85, 0.047, 0.05, 0.001],
  [0.95, 0.033, 0.042, -0.002],
  [1, 0.004, 0.032, -0.004],
]);
/** How high the sole has left the ground. */
const spring = (t: number): number => 0.022 * ramp(0.68, 1, t) ** 1.5 + 0.004 * ramp(0.12, 0, t);
const toePull = (side: string, t: number): Pull => {
  const w = ramp(0.62, 0.8, t);
  return [
    [bone(`foot${side}`), 1 - w],
    [bone(`toe${side}`), w],
  ];
};

export function boots(c: Ctx): void {
  const near = c.level === 2;
  // Without studs the plate comes down to the ground.
  const under = near ? 0.011 : 0.002;
  const long = pick(
    c,
    [0, 0.12, 0.3, 0.6, 0.86, 1],
    [0, 0.04, 0.14, 0.28, 0.44, 0.6, 0.73, 0.87, 0.96, 1],
    [
      0, 0.015, 0.04, 0.09, 0.16, 0.23, 0.3, 0.37, 0.44, 0.51, 0.58, 0.63, 0.68, 0.74, 0.81, 0.88,
      0.94, 0.98, 1,
    ],
  );
  for (const side of [-1, 1]) {
    const e = side < 0 ? "L" : "R";
    const x0 = 0.0945;
    const middle = (t: number): number => side * (x0 + LAST(t, 3));
    const z = (t: number): number => HEEL - t * LONG;
    /** The upper: `a` from the middle of the top, positive outwards. */
    const upper = (t: number, a: number, more: number, out: P3): void => {
      const [s, co] = [Math.sin(a), Math.cos(a)];
      const low = 0.022 + spring(t);
      const end = t <= 0 || t >= 1;
      const top = LAST(t, 2) + spring(t) * 0.5 + 0.007 * bump(t - 0.44, 0.08) * bump(a, 0.55);
      // Toes bend here.
      const crease = 0.0022 * bump(t - 0.63, 0.016) + 0.0016 * bump(t - 0.69, 0.014);
      const h = Math.max(0, top - low - crease * Math.max(0, co));
      const up = Math.sign(co) * Math.abs(co) ** 0.75;
      // Round in section, the sides drawing in towards the top.
      const wide = (LAST(t, 1) + more) * (co > 0 ? 1 - 0.22 * co ** 3 : 1);
      out[0] = middle(t) + side * Math.sign(s) * Math.abs(s) ** 0.8 * (end ? 0 : wide);
      out[1] = low + (end ? 0.4 : 0.5 + 0.5 * up) * h + more * Math.max(0, co);
      out[2] = z(t);
    };
    rows(c, Region.boot, pick(c, 7, 10, 18), long, {
      closed: true,
      flip: side < 0,
      at: (u, t, out) => upper(t, (u - 0.5) * Math.PI * 2, 0, out),
      uv: (u, t) => [(u - 0.5) * 0.26, t],
      pull: (_u, t) => toePull(e, t),
    });
    // The plate: a rim a little wider than the upper, and the face underneath.
    rows(c, Region.sole, pick(c, 4, 8, 10), long, {
      closed: true,
      flip: side < 0,
      at(u, t, out) {
        const a = u * Math.PI * 2;
        const [s, co] = [Math.sin(a), Math.cos(a)];
        const end = t <= 0 || t >= 1;
        const wide = end ? 0 : LAST(t, 1) + 0.0035;
        out[0] = middle(t) + side * Math.sign(s) * Math.abs(s) ** 0.45 * wide;
        out[1] =
          under + spring(t) + (0.5 + 0.5 * Math.sign(co) * Math.abs(co) ** 0.45) * (0.025 - under);
        out[2] = z(t) + (t <= 0 ? 0.003 : t >= 1 ? -0.003 : 0);
      },
      uv: (_u, t) => [0, t],
      pull: (_u, t) => toePull(e, t),
    });
    if (c.level === 0) continue;
    // The collar around the ankle, padded, dipping under the ankle bones.
    rows(c, Region.boot, pick(c, 0, 10, 24), [0, 1, 2], {
      closed: true,
      flip: side < 0,
      at(u, i, out) {
        const a = (u - 0.5) * Math.PI * 2;
        const y = 0.1 + 0.008 * bump(a + Math.PI / 2, 0.5) - 0.006 * bump(Math.sin(a), 0.4);
        legPoint(
          c,
          side,
          y - (i === 0 ? 0.022 : i === 1 ? 0 : -0.003),
          a,
          [0.009, 0.011, 0.005][i]!,
          out,
        );
      },
      uv: (u, i) => [i === 0 ? (u - 0.5) * 0.24 : -1, 0.12],
      pull: (_u) => legPull(side, 0.08),
    });
    if (!near) continue;
    for (const t of [0.4, 0.45, 0.5, 0.55, 0.6])
      rows(c, Region.sole, 4, [-0.0042, 0, 0.0042], {
        flip: side > 0,
        at(u, w, out) {
          const a = (u - 0.5) * 0.85;
          const at = t + w / LONG + 0.012 * (u - 0.5) * (t % 0.1 > 0.025 ? 1 : -1);
          upper(at, a, w === 0 ? 0.0032 : 0.0004, out);
        },
        uv: () => [-1, clamp(t)],
        pull: () => toePull(e, t),
      });
    for (const [t, x] of STUDS)
      rows(c, Region.sole, 6, [1, 0, -1], {
        closed: true,
        flip: true,
        at(u, i, out) {
          const a = u * Math.PI * 2;
          const r = i === 1 ? 0.008 : i === 0 ? 0.0042 : 0;
          out[0] = middle(t) + side * x + Math.cos(a) * r;
          out[1] = i === 1 ? under + spring(t) + 0.001 : 0;
          out[2] = z(t) + Math.sin(a) * r;
        },
        uv: () => [1, t],
        pull: () => toePull(e, t),
      });
  }
}
/** Twelve studs: along the foot, and out of its middle. */
const STUDS: readonly (readonly [number, number])[] = [
  [0.07, -0.021],
  [0.07, 0.021],
  [0.2, -0.025],
  [0.2, 0.025],
  [0.54, -0.031],
  [0.54, 0.031],
  [0.68, -0.036],
  [0.68, 0.036],
  [0.8, -0.031],
  [0.8, 0.031],
  [0.91, 0],
  [0.62, 0],
];
