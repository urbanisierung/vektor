/** What several of the models share. Axes of a model: x right, y up, z back. */
import type { Kit } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import type { P2 } from "@vektor/shell/shape";

export type Stuff = Parameters<Kit["near"]>[0];

/** Points of the map (x east, z south) as seen from where the model stands. */
export const from = (x: number, z: number, points: readonly P2[]): P2[] =>
  points.map(([a, b]): P2 => [a - x, b - z]);
export const mid = (a: P2, b: P2, t = 0.5): P2 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
export const at = ([x, z]: P2, y: number): V3 => [x, y, z];

/** The wall from `a` to `b` of a house round (0, 0): points `u` metres along it, at height y, `out` metres before it. */
export function wall(a: P2, b: P2) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const away = (a[0] + b[0]) * uz - (a[1] + b[1]) * ux > 0 ? 1 : -1;
  const [nx, nz] = [uz * away, -ux * away];
  return {
    long,
    out: [nx, 0, nz] as V3,
    at: (u: number, y: number, out = 0): V3 => [
      a[0] + ux * u + nx * out,
      y,
      a[1] + uz * u + nz * out,
    ],
  };
}
