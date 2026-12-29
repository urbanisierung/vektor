/** What the villas and churches on the lake are built of. Outlines as on the map (x east, z south) unless a model turns. */
import type { V3 } from "@vektor/shell";
import { hipped, type Row, windows } from "../allgaeu/parts";
import { placed } from "../karlsruhe/parts";
import type { Kit } from "../kit/model";
import { arch, circle, type Outline, type P2, rect, Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

export const here = (at: V3, points: readonly P2[]): P2[] =>
  points.map(([x, z]) => [x - at[0], z - at[2]]);

/** Rows of shuttered windows, one above the other. */
export const storeys = (from: number, n: number, high = 3.5, shutter: StuffName = "white"): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    y: from + i * high,
    w: 1.1,
    h: 1.9,
    bay: 3.4,
    flat: true,
    frame: shutter,
  }));

export interface Palazzo {
  /** Metres above `at`: deep foot, where the rows of windows begin, the eaves. */
  from: number;
  floor: number;
  eaves: number;
  wall: StuffName;
  roof?: StuffName;
  shutter?: StuffName;
  storey?: number;
}

/** Stuccoed walls with windows under a low roof of tiles. */
export function palazzo(kit: Kit, outline: Outline, p: Palazzo): void {
  const { from, floor, eaves, wall, roof = "clayRoof", storey = 3.6 } = p;
  hipped(kit, outline, { from, eaves, rise: 2.6, deep: 3.2, wall, roof });
  const n = Math.max(1, Math.floor((eaves - floor) / storey));
  // Far away the roofs and walls are enough: a pane for every window would cost too much.
  const near = Object.assign(Object.create(kit) as Kit, { far: () => new Shape() });
  windows(near, outline, storeys(floor + 1, n, storey, p.shutter));
}

/** The pencil of dark green that stands in every garden here. */
export function cypress(kit: Kit, [x, y, z]: V3, high = 14): void {
  const r = high * 0.09;
  kit.near("foliageDark").lathe(
    [x, y - 1, z],
    [
      [0, r * 0.3],
      [high * 0.14, r],
      [high * 0.5, r * 0.95],
      [high * 0.8, r * 0.55],
      [high + 1, 0.1],
    ],
    7,
  );
}

/** A round crown: a plane tree, an oak, or clipped low and wide. */
export function tree(
  kit: Kit,
  [x, y, z]: V3,
  r: number,
  flat = 0.8,
  stuff: StuffName = "foliageDark",
): void {
  const trunk = r * 0.7;
  kit.near("planks").lathe(
    [x, y - 1, z],
    [
      [0, r * 0.09],
      [trunk + 1, r * 0.06],
    ],
    5,
  );
  kit.near(stuff).lathe(
    [x, y + trunk, z],
    [
      [-r * 0.2 * flat, 0.1],
      [0, r * 0.75],
      [r * 0.35 * flat, r],
      [r * 0.8 * flat, r * 0.8],
      [r * 1.15 * flat, 0.1],
    ],
    9,
  );
}

/** A rail of stone on short balusters. */
export function balustrade(kit: Kit, path: readonly V3[], stuff: StuffName = "marble"): void {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    kit.near(stuff).bar([a[0], a[1] + 1.05, a[2]], [b[0], b[1] + 1.05, b[2]], 0.35, 0.2);
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.4));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      kit
        .near(stuff)
        .box(
          [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 0.5, a[2] + (b[2] - a[2]) * t],
          [0.22, 1, 0.22],
          false,
        );
    }
  }
}

export interface Bell {
  side: number;
  /** Metres above `at`. */
  foot: number;
  /** Top of the shaft, where the bells hang. */
  shaft: number;
  belfry: number;
  wall: StuffName;
  trim?: StuffName;
  /** Height of what stands on top, and what it is. */
  cap: number;
  kind?: "pyramid" | "dome" | "spire";
  cover?: StuffName;
  clock?: boolean;
  yaw?: number;
}

/** A square bell tower: shaft, a room with open arches, and a cap. */
export function belltower(kit: Kit, x: number, z: number, b: Bell): void {
  const {
    side,
    foot,
    shaft,
    belfry,
    wall,
    trim = "marble",
    cap,
    kind = "pyramid",
    cover = "clayRoof",
    yaw = 0,
  } = b;
  const h = side / 2;
  const at: V3 = [x, 0, z];
  placed(kit.both(wall), at, yaw, (s) =>
    s.walls(rect(0, 0, side, side), { from: foot, to: shaft, top: false }),
  );
  // Cornices.
  for (const y of [foot + (shaft - foot) * 0.55, shaft, belfry])
    placed(kit.near(trim), at, yaw, (s) => s.box([0, y, 0], [side + 0.7, 0.45, side + 0.7]));
  const high = belfry - shaft;
  for (let k = 0; k < 4; k++) {
    const turn = yaw + (k * Math.PI) / 2;
    placed(kit.near(wall), at, turn, (s) => {
      const hole = arch(0, high * 0.16, side * 0.44, high * 0.6, high * 0.82, 4);
      s.plate(
        [
          [-h, 0],
          [h, 0],
          [h, high],
          [-h, high],
        ],
        [hole],
        [0, shaft, -h + 0.3],
        [1, 0, 0],
        [0, 1, 0],
        0.6,
      );
    });
    if (b.clock)
      placed(kit.near("white"), at, turn, (s) =>
        s.facing(
          circle(0, shaft - side * 0.45, side * 0.27, 12).map(([u, v]): V3 => [u, v, -h - 0.2]),
          [0, 0, -1],
        ),
      );
    placed(kit.near("black"), at, turn, (s) => {
      if (!b.clock) return;
      const y = shaft - side * 0.45;
      s.bar([0, y, -h - 0.25], [0, y + side * 0.2, -h - 0.25], 0.2, 0.1);
      s.bar([0, y, -h - 0.25], [side * 0.13, y, -h - 0.25], 0.1, 0.25);
    });
  }
  placed(kit.near("bronzeDark"), at, yaw, (s) =>
    s.box([0, shaft + high * 0.45, 0], [side * 0.28, high * 0.28, side * 0.28]),
  );
  placed(kit.far(wall), at, yaw, (s) =>
    s.box([0, (shaft + belfry) / 2, 0], [side * 0.9, high, side * 0.9]),
  );
  const y = belfry + 0.2;
  if (kind === "pyramid")
    placed(kit.both(cover), at, yaw, (s) =>
      s.walls(rect(0, 0, side + 0.5, side + 0.5), {
        from: y,
        to: y + cap,
        into: rect(0, 0, 0.3, 0.3),
      }),
    );
  else if (kind === "spire")
    kit.both(cover).walls(circle(x, z, side * 0.55, 8, yaw), {
      from: y,
      to: y + cap,
      into: circle(x, z, 0.15, 8, yaw),
    });
  else {
    kit.both(wall).walls(circle(x, z, side * 0.4, 8, yaw), { from: y, to: y + cap * 0.3 });
    kit.both(cover).lathe(
      [x, y + cap * 0.3, z],
      [
        [0, side * 0.45],
        [cap * 0.2, side * 0.42],
        [cap * 0.4, side * 0.25],
        [cap * 0.55, side * 0.06],
        [cap * 0.7, 0.08],
      ],
      8,
    );
  }
  kit.near("gold").box([x, y + cap + 0.9, z], [0.15, 1.8, 0.15]);
  kit.near("gold").box([x, y + cap + 1.2, z], [0.9, 0.15, 0.15]);
  kit.solid([x, foot, z], [x, y + cap, z], side);
}
