/** Cables that hang from point to point, their cabins and pylons, all in map metres. */
import type { V3 } from "@vektor/shell";
import type { Kit } from "../kit/model";

export const local = (at: V3, [x, y, z]: V3): V3 => [x - at[0], y - at[1], z - at[2]];

/** `sag` metres through in the middle of a span. */
export function hang(a: V3, b: V3, sag: number, t: number): V3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
}

export interface Ropeway {
  /** Where it is held, in map metres. */
  points: readonly V3[];
  /** Metres that a span hangs through, for every 1,000 m of it. */
  sag?: number;
  /** Half the distance of the two lanes. */
  gauge?: number;
  /** Span and place on it, 0..1, and the lane. */
  cabins?: readonly (readonly [number, number, -1 | 1])[];
  big?: boolean;
  /** Steel towers at the points between the ends, this many metres high. */
  pylons?: number;
}

const side = (a: V3, b: V3): [number, number] => {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
};

export function ropeway(kit: Kit, at: V3, r: Ropeway): void {
  const { sag = 20, gauge = 6, big = false } = r;
  const points = r.points.map((p) => local(at, p));
  const span = (i: number, lane: number, t: number): V3 => {
    const [a, b] = [points[i]!, points[i + 1]!];
    const [sx, sz] = side(a, b);
    const deep = (sag * Math.hypot(b[0] - a[0], b[2] - a[2])) / 1000;
    const [x, y, z] = hang(a, b, deep, t);
    return [x + sx * gauge * lane, y, z + sz * gauge * lane];
  };
  for (let i = 0; i + 1 < points.length; i++)
    for (const lane of [-1, 1]) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const n = Math.min(12, Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 200)));
      kit.both("lineDark").line(
        Array.from({ length: n + 1 }, (_, k) => span(i, lane, k / n)),
        0.09,
      );
    }
  for (const [i, t, lane] of r.cabins ?? []) {
    const [x, y, z] = span(i, lane, t);
    const [a, b] = [points[i]!, points[i + 1]!];
    const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    const [long, wide, high] = big ? [8, 3.6, 3] : [3, 2.2, 2.2];
    const hung = big ? 5 : 2.6;
    kit.both("steelDark").bar([x, y, z], [x, y - hung, z], 0.4);
    for (const [stuff, down, h] of [
      ["steelRed", hung + high * 0.82, high * 0.36],
      ["glass", hung + high * 0.46, high * 0.36],
      ["steelWhite", hung + high * 0.14, high * 0.3],
    ] as const) {
      const shape = kit.both(stuff);
      shape.place([x, y - down, z], yaw);
      shape.box([0, 0, 0], [long, h, wide]);
      shape.place();
    }
  }
  if (r.pylons)
    for (let i = 1; i + 1 < points.length; i++) {
      const p = points[i]!;
      const [sx, sz] = side(points[i - 1]!, points[i + 1]!);
      const foot = p[1] - r.pylons;
      for (const [u, v] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ] as const)
        kit
          .both("steelPale")
          .bar([p[0] + u * 4, foot - 6, p[2] + v * 4], [p[0] + u * 1.2, p[1], p[2] + v * 1.2], 0.7);
      kit
        .both("steelPale")
        .bar(
          [p[0] - sx * (gauge + 2), p[1] - 0.5, p[2] - sz * (gauge + 2)],
          [p[0] + sx * (gauge + 2), p[1] - 0.5, p[2] + sz * (gauge + 2)],
          2,
          1,
          true,
        );
      for (let k = 1; k < 4; k++) {
        const y = foot + (r.pylons * k) / 4;
        const w = 4 - (2.8 * k) / 4;
        kit.near("lineGrey").line(
          [
            [p[0] - w, y, p[2] - w],
            [p[0] + w, y, p[2] - w],
            [p[0] + w, y, p[2] + w],
            [p[0] - w, y, p[2] + w],
            [p[0] - w, y, p[2] - w],
          ],
          0.15,
        );
      }
      kit.solid([p[0], foot, p[2]], [p[0], p[1], p[2]], 9, 9);
    }
}

/** A railing around an outline at height y. */
export function railing(kit: Kit, ring: readonly (readonly [number, number])[], y: number): void {
  const loop = [...ring, ring[0]!];
  for (const up of [0.6, 1.2])
    kit.near("lineGrey").line(
      loop.map(([x, z]): V3 => [x, y + up, z]),
      0.05,
    );
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [loop[i]!, loop[i + 1]!];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5));
    for (let k = 0; k < n; k++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      kit.near("lineGrey").line(
        [
          [x, y, z],
          [x, y + 1.2, z],
        ],
        0.04,
      );
    }
  }
}
