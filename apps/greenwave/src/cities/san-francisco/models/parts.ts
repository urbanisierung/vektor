/** What several of the models share. */
import type { Kit } from "@vektor/hudson/landmarks/model";

import type { V3 } from "@vektor/shell";
import { arch, circle, type P2, rect } from "@vektor/shell/shape";

/** What it is made of: kit/stuffs.ts of the landmarks. */
export type Stuff = Parameters<Kit["near"]>[0];

/** Of the streets: the way north along Van Ness Avenue and all that cross California Street. */
export const GRID = 350.8;

/** Blind arches along both long sides (z) of a block, `foot` at the height of `at`. */
export function arcade(
  kit: Kit,
  stuff: Stuff,
  [x, y, z]: V3,
  wide: number,
  long: number,
  high: number,
): void {
  const n = Math.round(long / 9);
  const each = long / n;
  const holes = Array.from({ length: n }, (_, i) =>
    arch(-long / 2 + each * (i + 0.5), 0.5, each * 0.62, high * 0.55, high * 0.8, 5),
  );
  const outline = [
    [-long / 2, 0],
    [long / 2, 0],
    [long / 2, high],
    [-long / 2, high],
  ] as const;
  for (const side of [-1, 1])
    kit
      .near(stuff)
      .plate(outline, holes, [x + (side * wide) / 2, y, z], [0, 0, side], [0, 1, 0], 0.7);
}

/** A round column with base and capital. */
export function column(
  kit: Kit,
  stuff: Stuff,
  [x, y, z]: V3,
  radius: number,
  high: number,
  sides = 10,
): void {
  kit.near(stuff).lathe(
    [x, y, z],
    [
      [0, radius * 1.3],
      [radius * 0.5, radius * 1.3],
      [radius * 0.7, radius],
      [high - radius * 2.6, radius * 0.86],
      [high - radius * 2.4, radius * 1.05],
      [high - radius * 0.7, radius * 1.45],
      [high - radius * 0.7, radius * 1.6],
      [high, radius * 1.6],
    ],
    sides,
  );
}
/** A flat ring, or a part of one, as a wall `deep` thick from `from` to `to`; round `at`, radii of its middle. */
export function curb(
  kit: Kit,
  stuff: Stuff,
  [x, y, z]: V3,
  radius: number,
  deep: number,
  high: number,
  arc: P2 = [0, Math.PI * 2],
  sides = 48,
): void {
  kit.near(stuff).lathe(
    [x, y, z],
    [
      [0, radius - deep / 2],
      [0, radius + deep / 2],
      [high, radius + deep / 2],
      [high, radius - deep / 2],
      [0, radius - deep / 2],
    ],
    sides,
    arc,
  );
}
/** A roof that rises to a ridge along z (`along` "z") or x, over a rectangle. */
export function gable(
  kit: Kit,
  stuff: Stuff,
  [x, y, z]: V3,
  w: number,
  d: number,
  high: number,
  along: "x" | "z" = "z",
): void {
  const put = (u: number, h: number, v: number): V3 =>
    along === "z" ? [x + u, y + h, z + v] : [x + v, y + h, z + u];
  const [a, b] = along === "z" ? [w / 2, d / 2] : [d / 2, w / 2];
  const shape = kit.both(stuff);
  for (const s of [-1, 1]) {
    shape.facing(
      [put(s * a, 0, -b), put(s * a, 0, b), put(0, high, b), put(0, high, -b)],
      along === "z" ? [s, 1, 0] : [0, 1, s],
    );
    shape.facing(
      [put(-a, 0, s * b), put(a, 0, s * b), put(0, high, s * b)],
      along === "z" ? [0, 0, s] : [s, 0, 0],
    );
  }
}
/** Four faces up to a point. */
export function spire(
  kit: Kit,
  stuff: Stuff,
  [x, y, z]: V3,
  w: number,
  high: number,
  sides = 4,
): void {
  const foot = sides === 4 ? rect(x, z, w, w) : circle(x, z, w / 2, sides, Math.PI / sides);
  kit.both(stuff).walls(foot, {
    from: y,
    to: y + high,
    into: foot.map(([a, b]): P2 => [x + (a - x) * 0.02, z + (b - z) * 0.02]),
  });
}

/** Windows with sills on the wall from `a` to `b`, seen with the wall running to the right: four in ten are lit. */
export function windows(
  kit: Kit,
  a: P2,
  b: P2,
  { from, to, bay, storey }: { from: number; to: number; bay: number; storey: number },
): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const [nx, nz] = [-uz, ux];
  const [across, up] = [Math.floor(long / bay), Math.floor((to - from) / storey)];
  for (let i = 0; i < across; i++)
    for (let k = 0; k < up; k++) {
      const s = (long * (i + 0.5)) / across;
      const y = from + k * storey + 0.9;
      const at = (u: number, v: number, out: number): V3 => [
        a[0] + ux * (s + u) + nx * out,
        y + v,
        a[1] + uz * (s + u) + nz * out,
      ];
      const [w, h] = [bay * 0.2, storey * 0.56];
      const chance = Math.abs(Math.sin(i * 12.9 + k * 78.2 + long) * 4375.8) % 1;
      kit
        .near(chance < 0.4 ? "leadedAmber" : "glass")
        .facing([at(-w, 0, 0.05), at(w, 0, 0.05), at(w, h, 0.05), at(-w, h, 0.05)], [nx, 0, nz]);
      const line = kit.near("floodCream");
      line.bar(at(-w - 0.25, -0.14, 0.15), at(w + 0.25, -0.14, 0.15), 0.3, 0.2);
      line.bar(at(-w - 0.25, h + 0.2, 0.15), at(w + 0.25, h + 0.2, 0.15), 0.3, 0.36);
      kit.near("lineWhite").line([at(0, 0, 0.08), at(0, h, 0.08)], 0.05);
    }
}
