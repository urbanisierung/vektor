/** Shapes that the palace is put together from. */
import type { Mesher, V3 } from "@vektor/shell";

export type P2 = readonly [number, number];
export const TAU = Math.PI * 2;
const { sin, cos } = Math;

/** Turned things: profile of [height, radius]; `put` places a point. */
export function lathe(
  m: Mesher,
  profile: readonly P2[],
  segments: number,
  put: (p: V3) => V3,
): void {
  // Outside is left of the way up, so those drawn from above are turned round.
  const o = put([0, 0, 0]);
  const [a, b, c] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).map((e) => {
    const p = put(e);
    return [p[0] - o[0], p[1] - o[1], p[2] - o[2]] as const;
  }) as [V3, V3, V3]; // prettier-ignore
  // So are those that `put` mirrors.
  const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); // prettier-ignore
  const up = profile.at(-1)![0] >= profile[0]![0] === det >= 0;
  const rows = (up ? profile : profile.toReversed()).map(([y, r]) =>
    Array.from({ length: segments }, (_, k): V3 => {
      const turn = (k / segments) * TAU;
      return put([sin(turn) * r, y, cos(turn) * r]);
    }),
  );
  m.grid(rows, true);
}
export const lift =
  (x: number, y: number, z: number, s = 1) =>
  (p: V3): V3 => [x + p[0] * s, y + p[1] * s, z + p[2] * s];
/** A strip along a line, seen from both sides. */
export function ribbon(m: Mesher, path: readonly V3[], side: (i: number) => V3): void {
  const a = path.map((p, i): V3 => {
    const s = side(i);
    return [p[0] - s[0], p[1] - s[1], p[2] - s[2]];
  });
  const b = path.map((p, i): V3 => {
    const s = side(i);
    return [p[0] + s[0], p[1] + s[1], p[2] + s[2]];
  });
  m.grid([a, b]);
  m.grid([b, a]);
}
