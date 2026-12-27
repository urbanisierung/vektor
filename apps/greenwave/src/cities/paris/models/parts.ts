/** What the landmarks of Paris share. */
import type { Kit } from "@vektor/hudson/landmarks/model";
import { arch, type P2, rect, type V3 } from "@vektor/shell/shape";

/** Value at `x` of a curve through points, straight in between. */
export const between = (points: readonly P2[], x: number): number => {
  const i = Math.max(
    1,
    points.findIndex(([at]) => at >= x),
  );
  const [[a, p], [b, q]] = [points[i - 1]!, points[i]!];
  return p + (q - p) * Math.max(0, Math.min(1, (x - a) / (b - a)));
};

/** A steep roof of slate with a flat top over a rectangle, a gilded edge and lucarnes on all sides. */
export function pavilion(
  kit: Kit,
  [x, y, z]: V3,
  [w, d]: P2,
  high: number,
  /** Metres its top is smaller on each side. */
  inwards = Math.min(w, d) * 0.22,
  gilt = false,
): void {
  const top = rect(x, z, w - inwards * 2, d - inwards * 2);
  kit.both("slate").walls(rect(x, z, w, d), { from: y, to: y + high, into: top });
  const edge = kit.near(gilt ? "floodGold" : "floodStoneMid");
  edge.walls(rect(x, z, w - inwards * 2 + 0.5, d - inwards * 2 + 0.5), {
    from: y + high,
    to: y + high + 0.55,
  });
  kit.near("floodStone").walls(rect(x, z, w + 0.7, d + 0.7), { from: y - 0.5, to: y + 0.35 });
  const count = Math.max(1, Math.round(w / 6));
  for (let i = 0; i < count; i++)
    for (const side of [-1, 1]) {
      const at = x + ((i + 0.5) / count - 0.5) * (w - inwards);
      const face = z + side * (d / 2 - 0.5);
      kit.near("floodStoneMid").box([at, y + 1.7, face], [2, 3.2, 1.4]);
      kit.near("lampWindow").box([at, y + 1.7, face + side * 0.72], [0.95, 2, 0.05]);
    }
}

/** Upright cylinders with a foot and a capital; `at` their feet. */
export function columns(
  kit: Kit,
  at: readonly V3[],
  high: number,
  r: number,
  stuff: "floodStone" | "floodStoneMid" | "floodCream" | "floodMarble" = "floodStone",
  sides = 12,
): void {
  for (const p of at) {
    kit.near(stuff).lathe(
      p,
      [
        [0, r * 1.35],
        [r * 0.5, r * 1.3],
        [r * 0.7, r],
        [high - r * 2.2, r * 0.86],
        [high - r * 2, r * 0.95],
        [high - r * 0.4, r * 1.4],
        [high, r * 1.45],
      ],
      sides,
    );
    kit.far(stuff).box([p[0], p[1] + high / 2, p[2]], [r * 1.7, high, r * 1.7], false);
  }
}

/** Corners of a round arch over an opening from foot to top. */
export const opening = (x: number, foot: number, w: number, top: number, steps = 8): P2[] =>
  arch(x, foot, w, top - w / 2, top, steps);

/** Bronze or stone people, horses and wings, as one sees them from a moving car: a group of tapering bodies. Its foot at `at`. */
export function group(
  kit: Kit,
  [x, y, z]: V3,
  [w, high, d]: V3,
  count: number,
  stuff:
    | "floodStone"
    | "floodStoneMid"
    | "floodCream"
    | "floodCopper"
    | "floodCopperDim"
    | "floodGold",
): void {
  for (let i = 0; i < count; i++) {
    // Every other one a little darker: floodlit stone has no shade of its own.
    const shape = kit.near(stuff === "floodCream" && i % 2 ? "floodStone" : stuff);
    const t = count > 1 ? i / (count - 1) - 0.5 : 0;
    // The tallest in the middle, those at the sides lean inwards.
    const tall = high * (1 - 1.3 * Math.abs(t) * (0.8 + 0.2 * (i % 2)));
    const r = Math.min(w / count, tall * 0.2);
    const foot: V3 = [x + t * w * 0.8, y, z + (i % 2 ? 0.2 : -0.2) * d];
    shape.lathe(
      foot,
      [
        [0, r * 1.25],
        [tall * 0.2, r],
        [tall * 0.45, r * 0.72],
        [tall * 0.62, r * 1.05],
        [tall * 0.78, r * 0.8],
        [tall * 0.83, r * 0.32],
        [tall * 0.9, r * 0.5],
        [tall * 0.97, r * 0.4],
        [tall, 0],
      ],
      7,
    );
    // A raised arm or a wing.
    shape.bar(
      [foot[0], y + tall * 0.7, foot[2]],
      [foot[0] + (t < 0 ? -1 : 1) * r * 1.7, y + tall * (0.86 + 0.1 * (i % 3)), foot[2]],
      r * 0.32,
      r * 0.6,
      true,
    );
  }
  kit.far(stuff).box([x, y + high * 0.4, z], [w * 0.5, high * 0.8, d * 0.6]);
}

/** `p`, so many metres higher. */
export const up = (p: V3, h: number): V3 => [p[0], p[1] + h, p[2]];

/** A row of balusters as one reads it at speed: rail, plinth, and posts between them. */
export function balustrade(kit: Kit, a: V3, b: V3, stuff: "floodStone" | "floodStoneMid"): void {
  const shape = kit.near(stuff);
  shape.bar(up(a, 0.12), up(b, 0.12), 0.42, 0.24, true);
  shape.bar(up(a, 1), up(b, 1), 0.4, 0.18, true);
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const count = Math.floor(long / 0.9);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const wide = i % 6 ? 0.2 : 0.46;
    shape.box([p[0], p[1] + 0.56, p[2]], [wide, 0.7, wide], false);
  }
}
