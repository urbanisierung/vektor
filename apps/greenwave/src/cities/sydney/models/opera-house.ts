/**
 * Opera House, 1973: two rows of shells and a little pair beside them on a platform in the harbour. Every shell is a pair of triangles cut out
 * of one sphere of 75 m, as Utzon solved it, meeting in a ridge; the open mouths are closed by walls of glass with the light of the foyers behind them.
 * Axes: -z to the point, where the great mouths look over the water; the ground at 0.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { cut, type P2, rect } from "@vektor/shell/shape";

const R = 75;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The middle of the sphere of radius `r` through three points, on the side away from `out`. */
export function sphere(a: V3, b: V3, c: V3, r: number, out: V3): V3 {
  const [u, v] = [sub(b, a), sub(c, a)];
  const n = cross(u, v);
  const nn = dot(n, n);
  const flat = add(add(a, cross(n, u), dot(v, v) / (2 * nn)), cross(v, n), dot(u, u) / (2 * nn));
  const d = sub(a, flat);
  const lift = Math.sqrt(Math.max(0, r * r - dot(d, d)));
  const w = unit(n);
  return add(flat, w, dot(w, out) > 0 ? -lift : lift);
}
/** From a to b along the sphere's surface around `c`. */
function slerp(a: V3, b: V3, c: V3, t: number): V3 {
  const [p, q] = [sub(a, c), sub(b, c)];
  const angle = Math.acos(Math.min(1, dot(p, q) / (Math.hypot(...p) * Math.hypot(...q))));
  if (angle < 1e-5) return a;
  const [k, l] = [Math.sin((1 - t) * angle), Math.sin(t * angle)].map(
    (s) => s / Math.sin(angle),
  ) as [number, number];
  return [c[0] + p[0] * k + q[0] * l, c[1] + p[1] * k + q[1] * l, c[2] + p[2] * k + q[2] * l];
}

/** A pair of half shells. `mouth`: -1 looks to the point, 1 to the city. Metres along z from the feet: the peak in front, the back behind. */
interface Shell {
  x: number;
  z: number;
  foot: number;
  half: number;
  peak: number;
  front: number;
  back: number;
  low: number;
  mouth: -1 | 1;
}

function shell(kit: Kit, s: Shell, small = 1): void {
  const m = s.mouth;
  const put = (x: number, y: number, z: number): V3 => [s.x + x, y, s.z + m * z];
  const peak = put(0, s.peak, s.front);
  const back = put(0, s.low, -s.back);
  for (const side of [-1, 1]) {
    const foot = put(side * s.half, s.foot, 0);
    const c = sphere(foot, peak, back, R * small, [side, 0.35, 0]);
    // The ridge: where the sphere meets the plane in the middle.
    const mid: V3 = [s.x, c[1], c[2]];
    const ridge = (t: number): V3 => {
      const p = slerp(back, peak, mid, t);
      const r = Math.sqrt(Math.max(1, (R * small) ** 2 - (c[0] - s.x) ** 2));
      const d = unit(sub(p, mid));
      return [s.x, mid[1] + d[1] * r, mid[2] + d[2] * r];
    };
    const flip = side * m > 0;
    // Tiles in fans of chevrons: lids of glossy and of matt tiles in turn, and joints between the ribs.
    const [fans, up] = [12, 14];
    for (let f = 0; f < fans; f++) {
      const rows = (lift: number, a: number, b: number, n: number): V3[][] =>
        [a, b].map((t) => {
          const top = ridge((f + t) / fans);
          return Array.from({ length: n + 1 }, (_, i): V3 => {
            const p = slerp(foot, top, c, 0.03 + (0.97 * i) / n);
            return add(p, unit(sub(p, c)), lift);
          });
        });
      const outer = rows(0.5, 0.02, 0.98, up);
      const shape = kit.near(f % 2 ? "floodTile" : "floodTileDim");
      shape.grid(flip ? outer : outer.toReversed());
      const joint = rows(0.42, 0.9, 1.1, up);
      if (f < fans - 1) kit.near("concrete").grid(flip ? joint : joint.toReversed());
      // Inside: bare concrete ribs that catch the light of the hall.
      const inner = rows(-0.7, 0, 1, 6);
      kit.near("floodStoneDim").grid(flip ? inner.toReversed() : inner);
      if (f % 3 === 0) {
        const wide = [0, 3].map((k) => {
          const top = ridge((f + k) / fans);
          return Array.from({ length: 6 }, (_, i): V3 =>
            slerp(foot, top, c, 0.02 + (0.98 * i) / 5),
          );
        });
        const far = kit.far("floodTile");
        far.grid(flip ? wide : wide.toReversed());
        far.grid(flip ? wide.toReversed() : wide);
      }
    }
    // The rim of the mouth and the ridge, thick pale edges.
    const rim = (n: number, t: number): V3[] =>
      Array.from({ length: n + 1 }, (_, i) => slerp(foot, ridge(t), c, 0.02 + (0.98 * i) / n));
    kit.near("floodWhite").bars(rim(14, 1), 0.9, 1.3);
    kit.near("floodStoneMid").bars(rim(14, 0), 0.7, 1);
    if (side > 0)
      kit.near("floodWhite").bars(
        Array.from({ length: 13 }, (_, i) => ridge(i / 12)),
        1,
        0.8,
      );
    // Glass: from the rim inwards and down in bronze frames, a fold on the way.
    const line = rim(12, 1);
    const sill = s.foot + 0.6;
    const inset = (p: V3): V3 => [s.x + (p[0] - s.x) * 0.92, p[1] - 0.6, p[2] - m * 1.6];
    const foldY = s.foot + (s.peak - s.foot) * 0.42;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [inset(line[i - 1]!), inset(line[i]!)];
      const drop = (p: V3): V3[] => {
        const y = Math.min(p[1], foldY);
        return [p, [p[0], y, p[2] - m * 1.2], [p[0] * 0.98 + s.x * 0.02, sill, p[2] + m * 1.4]];
      };
      const [u, v] = [drop(a), drop(b)];
      for (let k = 0; k < 2; k++) {
        const quad = [u[k]!, v[k]!, v[k + 1]!, u[k + 1]!];
        if (Math.abs(u[k]![1] - u[k + 1]![1]) + Math.abs(v[k]![1] - v[k + 1]![1]) < 0.05) continue;
        kit.near((i + k) % 3 ? "warmWindow" : "leadedAmber").facing(quad, [0, 0, m]);
        kit.far("warmWindow").facing(quad, [0, 0, m]);
      }
      kit.near("lineDark").line(v, 0.13);
    }
    // The foot: a wedge of concrete on which all ribs gather.
    kit.both("floodStoneMid").walls(rect(foot[0], foot[2], 3.2 * small, 5 * small), {
      from: s.foot - 1,
      to: s.foot + 2.2 * small,
    });
  }
}

/** A row of shells: one to the city, the highest behind it, two more that shelter under it towards the point. */
function hall(kit: Kit, x: number, z: number, k: number, foot: number): void {
  const one = (
    at: number,
    half: number,
    peak: number,
    front: number,
    back: number,
    low: number,
    mouth: -1 | 1,
  ): void =>
    shell(kit, {
      x,
      z: z + at * k,
      foot,
      half: half * k,
      peak: foot + peak * k,
      front: front * k,
      back: back * k,
      low: foot + low * k,
      mouth,
    });
  one(36, 15, 27, 19, 14, 11, 1);
  one(12, 24, 54, 27, 23, 15, -1);
  one(-22, 20, 42, 23, 16, 14, -1);
  one(-50, 15, 27, 19, 14, 11, -1);
  // Low side shells close the gaps between them.
  for (const [a, half, h] of [
    [24, 14, 11],
    [-6, 17, 12],
    [-37, 13, 9],
  ] as const)
    kit.near("floodStoneDim").walls(rect(x, z + a * k, half * 1.7 * k, 15 * k), {
      from: foot,
      to: foot + h * k,
      into: rect(x, z + a * k, half * 0.5 * k, 11 * k),
    });
}

function podium(kit: Kit): void {
  // The platform: reconstituted pink granite, rounded at the point, a broad band of dark windows, lamps along the edge.
  const outline: P2[] = [
    [-55, 78],
    [-55, -30],
    [-47, -62],
    [-34, -78],
    [-8, -85],
    [16, -85],
    [38, -78],
    [49, -62],
    [55, -30],
    [55, 78],
  ];
  const grown = (d: number): P2[] =>
    outline.map(([x, z]) => [x + Math.sign(x) * d, z + Math.sign(z) * d]);
  kit.both("floodStoneDim").walls(grown(5), { from: -4, to: 3.2 });
  kit.both("floodStoneDim").walls(outline, { from: 3.2, to: 13 });
  kit.near("floodStoneMid").walls(grown(0.4), { from: 12.2, to: 13.3 });
  for (let i = 1; i < outline.length; i++) {
    const [a, b] = [outline[i - 1]!, outline[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.floor(long / 3.2);
    const [nx, nz] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const out = nx * (a[0] + b[0]) + nz * (a[1] + b[1]) > 0 ? 0.05 : -0.05;
      const at: V3 = [
        a[0] + (b[0] - a[0]) * t + nx * out,
        7.6,
        a[1] + (b[1] - a[1]) * t + nz * out,
      ];
      kit
        .near(k % 5 ? "warmWindow" : "glass")
        .box(at, [Math.abs(nz) * 2.3 + 0.2, 2.2, Math.abs(nx) * 2.3 + 0.2]);
      if (k % 4 === 0) {
        kit.near("lineLampWarm").lamp([at[0] + nx * out * 90, 4, at[2] + nz * out * 90], 0.2);
        kit.far("lineLampWarm").lamp([at[0] + nx * out * 90, 4, at[2] + nz * out * 90], 0.3);
      }
    }
  }
  // The steps, as wide as the house, up to the shells.
  for (let i = 0; i < 24; i++)
    kit
      .near(i % 2 ? "floodStoneMid" : "floodStoneDim")
      .box([4, 3.2 + (i + 0.5) * 0.4, 101 - i], [88, 0.42, 1.05]);
  kit.far("floodStoneMid").walls(rect(4, 89, 88, 24), { from: 3, to: 4, into: rect(4, 78, 88, 2) });
  // The forecourt.
  kit.both("roofPale").walls(cut(0, 110, 110, 34, 5), { from: -3, to: 3.1 });
}

export const operaHouse: Model = {
  id: "opera-house",
  marks: [3],
  at: [566, 0, -544],
  bearing: 13,
  far: 1300,
  build(kit) {
    podium(kit);
    hall(kit, -21, 2, 1, 13);
    hall(kit, 27, 4, 0.86, 13);
    // The restaurant.
    const one = (z: number, half: number, peak: number, mouth: -1 | 1): void =>
      shell(
        kit,
        {
          x: -43,
          z,
          foot: 13,
          half,
          peak: 13 + peak,
          front: 8,
          back: 7,
          low: 13 + peak * 0.4,
          mouth,
        },
        0.45,
      );
    one(72, 7.5, 14, 1);
    one(60, 6.5, 11.5, -1);
  },
};
