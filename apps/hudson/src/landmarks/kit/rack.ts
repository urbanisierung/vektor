/** A mountain railway as the map has it: bed, rails, and short trains on it. */
import type { V3 } from "@vektor/shell";
import { placed } from "../karlsruhe/parts";
import type { Kit } from "./model";
import type { StuffName } from "./stuffs";

export function track(kit: Kit, at: V3, points: readonly V3[]): void {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!].map((p): V3 => [
      p[0] - at[0],
      p[1] - at[1],
      p[2] - at[2],
    ]) as [V3, V3];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const [sx, sz] = [(-(b[2] - a[2]) / l) * 0.6, ((b[0] - a[0]) / l) * 0.6];
    kit.both("steelBrown").bar([a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]], 3.2, 1.7, true);
    for (const k of [-1, 1])
      kit.near("lineDark").line(
        [
          [a[0] + sx * k, a[1] + 0.9, a[2] + sz * k],
          [b[0] + sx * k, b[1] + 0.9, b[2] + sz * k],
        ],
        0.07,
      );
  }
}

/** `cars` coaches whose first stands `from` metres along the line, in two colours: below the windows and above. */
export function train(
  kit: Kit,
  at: V3,
  points: readonly V3[],
  t: { from: number; cars: number; low: StuffName; high: StuffName },
): void {
  const spot = (s: number): V3 => {
    let left = s;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (left <= l || i === points.length - 1) {
        const k = left / (l || 1);
        return [
          a[0] + (b[0] - a[0]) * k - at[0],
          a[1] + (b[1] - a[1]) * k - at[1] + 0.8,
          a[2] + (b[2] - a[2]) * k - at[2],
        ];
      }
      left -= l;
    }
    return points[0]!;
  };
  for (let i = 0; i < t.cars; i++) {
    const [a, b] = [spot(t.from + i * 16), spot(t.from + i * 16 + 14.6)];
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    const rise = (b[1] - a[1]) / long;
    // On a slope in four pieces, each a little higher; on the level in one.
    const level = Math.abs(rise) < 0.002;
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * (14.6 / 4);
      const y = x * rise;
      const middle = level ? 0 : x;
      const piece = level ? 14.6 : 14.6 / 4;
      for (const [stuff, up, high, wide] of level && k
        ? []
        : ([
            ["steelDark", 0.5, 0.7, 2.1],
            [t.low, 1.45, 1.3, 2.7],
            ["glass", 2.55, 1, 2.62],
            [t.high, 3.25, 0.5, 2.72],
            ["steelGrey", 3.65, 0.35, 2.2],
          ] as const))
        placed(kit.both(stuff), mid, yaw, (s) => s.box([middle, y + up, 0], [piece, high, wide]));
      placed(kit.near(t.high), mid, yaw, (s) => s.box([x, y + 2.55, 0], [0.3, 1.05, 2.72]));
    }
  }
}
