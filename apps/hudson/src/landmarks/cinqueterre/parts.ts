/** Towers, striped walls and castle walls of the Ligurian coast. Points in the map's metres are moved into a model's axes. */
import type { V3 } from "@vektor/shell";
import { battlements, inset, placed } from "../karlsruhe/parts";
import { ERASE, type Kit, STAND } from "../kit/model";
import { arch, circle, type P2, rect, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

/** Map outlines in the axes of a model whose middle is `at`. */
export const moved = (at: V3, points: readonly P2[]): P2[] =>
  points.map(([x, z]): P2 => [x - at[0], z - at[2]]);

/** Walls in bands of white and dark stone by turns, as churches here have them. */
export function striped(kit: Kit, outline: readonly P2[], from: number, to: number): void {
  const base = Math.max(from, to - 24);
  kit.both("marble").walls(outline, { from, to: base, top: false });
  kit.far("graniteGrey").walls(outline, { from: base, to, top: false });
  const n = Math.max(2, Math.round((to - base) / 1.1));
  const high = (to - base) / n;
  for (let i = 0; i < n; i++)
    kit
      .near(i % 2 ? "marble" : "rockDark")
      .walls(outline, { from: base + i * high, to: base + (i + 1) * high, top: false });
}

/** A round or square tower of stone with its teeth. */
export function tower(
  kit: Kit,
  [x, y, z]: V3,
  t: { r: number; high: number; sides?: number; stuff?: StuffName; turn?: number },
): void {
  const { r, high, sides = 16, stuff = "castleStone", turn = 0 } = t;
  const foot = circle(x, z, r * 1.12, sides, turn);
  const ring = circle(x, z, r, sides, turn);
  kit.both(stuff).walls(foot, { from: y - 6, to: y + high * 0.25, into: ring, top: false });
  kit.both(stuff).walls(ring, { from: y + high * 0.25, to: y + high });
  const out = circle(x, z, r + 0.5, sides, turn);
  kit.near(stuff).walls(out, { from: y + high - 1.2, to: y + high + 0.3, bottom: true });
  battlements(kit.near(stuff), out, y + high + 0.3, 0.9);
  for (let i = 0; i < 4; i++)
    placed(kit.near("black"), [x, y + high * 0.6, z], (i * Math.PI) / 2 + 0.4, (s) =>
      s.facing(
        [
          [-0.35, 0, -r - 0.08],
          [0.35, 0, -r - 0.08],
          [0.35, 1.5, -r - 0.08],
          [-0.35, 1.5, -r - 0.08],
        ],
        [0, 0, -1],
      ),
    );
  kit.solid([x, y - 6, z], [x, y + high, z], r * 1.8, r * 1.8, ERASE | STAND);
}

/** Walls of a castle along an outline: battered below, teeth on top, narrow windows. */
export function rampart(
  kit: Kit,
  outline: readonly P2[],
  from: number,
  to: number,
  stuff: StuffName = "castleStone",
): void {
  const slope = from + (to - from) * 0.3;
  kit.both(stuff).walls(inset(outline, -1.5), { from, to: slope, into: outline, top: false });
  kit.both(stuff).walls(outline, { from: slope, to: to - 1.2, top: false });
  kit.near(stuff).walls(inset(outline, -0.5), { from: to - 1.2, to, bottom: true, top: false });
  kit.both("roofPale").flat(outline, to - 0.9);
  kit.far(stuff).walls(outline, { from: to - 1.2, to, top: false });
  battlements(kit.near(stuff), inset(outline, -0.5), to, 1.1);
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length]!;
    const long = Math.hypot(bx - ax, bz - az);
    for (let d = 4; d < long - 3; d += 7) {
      const t = d / long;
      placed(
        kit.near("black"),
        [ax + (bx - ax) * t, to - 5, az + (bz - az) * t],
        Math.atan2(az - bz, bx - ax),
        (s) => {
          for (const k of [-1, 1] as const)
            s.facing(
              [
                [-0.4, 0, k * 0.07],
                [0.4, 0, k * 0.07],
                [0.4, 1.7, k * 0.07],
                [-0.4, 1.7, k * 0.07],
              ],
              [0, 0, k],
            );
        },
      );
    }
  });
}

/** A pointed or round opening, flat on a wall that looks to -z of the shape's axes. */
export const opening = (
  s: Shape,
  x: number,
  y: number,
  wide: number,
  high: number,
  z: number,
): void =>
  s.facing(
    arch(x, y, wide, y + high - wide * 0.7, y + high, 3).map(([a, b]): V3 => [a, b, z]),
    [0, 0, -1],
  );

export interface Church {
  wide: number;
  long: number;
  eaves: number;
  rise: number;
  /** Ground it stands on. */
  y: number;
  striped?: boolean;
  wall?: StuffName;
}
/** A nave with its gable front at -z of `yaw`, a rose window and a door. */
export function church(kit: Kit, at: V3, yaw: number, c: Church): void {
  const { wide, long, eaves, rise, y, wall = "castleStone" } = c;
  const [a, l] = [wide / 2, long / 2];
  const base: V3 = [at[0], y, at[2]];
  const turn = (stuff: StuffName, level: "near" | "far" | "both", draw: (s: Shape) => void) =>
    placed(kit[level](stuff), base, yaw, draw);
  const sides = rect(0, 0, wide, long);
  turn(wall, "both", (s) => s.walls(sides, { from: -5, to: eaves, top: false }));
  if (c.striped)
    for (let h = 0.6; h < eaves; h += 2.2)
      turn("rockDark", "near", (s) =>
        s.walls(rect(0, 0, wide + 0.12, long + 0.12), { from: h, to: h + 1.1, top: false }),
      );
  turn(wall, "both", (s) => {
    for (const k of [-1, 1] as const)
      s.facing(
        [
          [-a, eaves, k * l],
          [a, eaves, k * l],
          [0, eaves + rise, k * l],
        ],
        [0, 0, k],
      );
  });
  if (c.striped)
    turn("rockDark", "near", (s) => {
      for (let h = 0.3; h < rise - 1.4; h += 2.2)
        for (const k of [-1, 1] as const) {
          const [low, high] = [a * (1 - h / rise), a * (1 - (h + 1.1) / rise)];
          const z = k * (l + 0.07);
          s.facing(
            [
              [-low, eaves + h, z],
              [low, eaves + h, z],
              [high, eaves + h + 1.1, z],
              [-high, eaves + h + 1.1, z],
            ],
            [0, 0, k],
          );
        }
    });
  turn("clayRoof", "both", (s) => {
    for (const k of [-1, 1] as const)
      s.facing(
        [
          [k * (a + 0.5), eaves - 0.2, -l - 0.3],
          [k * (a + 0.5), eaves - 0.2, l + 0.3],
          [0, eaves + rise + 0.2, l + 0.3],
          [0, eaves + rise + 0.2, -l - 0.3],
        ],
        [k, 1, 0],
      );
  });
  turn("marble", "near", (s) =>
    s.facing(
      circle(0, eaves * 0.68, wide * 0.14, 14).map(([u, v]): V3 => [u, v, -l - 0.15]),
      [0, 0, -1],
    ),
  );
  turn("leadedBlue", "near", (s) =>
    s.facing(
      circle(0, eaves * 0.68, wide * 0.11, 14).map(([u, v]): V3 => [u, v, -l - 0.25]),
      [0, 0, -1],
    ),
  );
  turn("black", "near", (s) => opening(s, 0, 0, wide * 0.18, wide * 0.3, -l - 0.2));
  for (const k of [-1, 1] as const)
    for (let z = -l + 4; z < l - 2; z += 6)
      turn("glass", "near", (s) =>
        s.facing(
          [
            [k * (a + 0.1), eaves * 0.45, z],
            [k * (a + 0.1), eaves * 0.45, z + 1.4],
            [k * (a + 0.1), eaves * 0.75, z + 0.7],
          ],
          [k, 0, 0],
        ),
      );
  const [s, co] = [Math.sin(yaw), Math.cos(yaw)];
  kit.solid(
    [at[0] - s * l, y + eaves / 2, at[2] - co * l],
    [at[0] + s * l, y + eaves / 2, at[2] + co * l],
    wide,
    eaves + 4,
    ERASE | STAND,
  );
}
