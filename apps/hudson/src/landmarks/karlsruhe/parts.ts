/** What the old houses around Karlsruhe are built of. Axes as on the map (x east, z south) unless a model turns itself. */
import type { V3 } from "@vektor/shell";
import type { Kit } from "../kit/model";
import { area, type Outline, type P2, rect, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

/** The outline moved inwards by `d` metres, as many corners. With half a wing's width it becomes the line of its ridge. */
export function inset(outline: Outline, d: number): P2[] {
  const s = area(outline) > 0 ? 1 : -1;
  const n = outline.length;
  return outline.map(([x, z], i) => {
    const [a, b] = [outline[(i + n - 1) % n]!, outline[(i + 1) % n]!];
    const [u, v] = [dir(a, [x, z]), dir([x, z], b)];
    const [m, k]: [P2, P2] = [
      [-u[1] * s, u[0] * s],
      [-v[1] * s, v[0] * s],
    ];
    const f = d / Math.max(0.35, 1 + m[0] * k[0] + m[1] * k[1]);
    return [x + (m[0] + k[0]) * f, z + (m[1] + k[1]) * f];
  });
}
const dir = (a: P2, b: P2): P2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

export interface House {
  /** Metres above `at`: foot of the walls and of the roof. */
  from?: number;
  eaves: number;
  wall: StuffName;
  roof: StuffName;
  /** Slopes from the eaves up: metres inwards from the walls, metres above the eaves. */
  slopes: readonly P2[];
  /** Metres between windows, and between floors. */
  bay?: number;
  storey?: number;
  trim?: StuffName;
  /** Metres between dormers; none if left out. */
  dormers?: number;
}

/** Walls down into the ground, cornice, and a roof of one or more slopes over any outline. */
export function house(kit: Kit, outline: Outline, h: House): void {
  const { from = 0, eaves, wall, roof, slopes, bay = 3.6, storey = 4.4, trim = "limestone" } = h;
  if (from === 0) kit.both(trim).walls(outline, { from: -4, to: 0, top: false });
  kit.both(wall).walls(outline, { from, to: eaves, bay, storey, top: false });
  const edge = inset(outline, -0.6);
  kit.near(trim).walls(edge, { from: eaves - 0.7, to: eaves, bottom: true, top: false });
  kit.near(trim).walls(inset(outline, -0.15), { from: from + 0.1, to: from + 1.1 });
  let [last, y]: [P2[], number] = [edge, eaves];
  slopes.forEach(([d, up], i) => {
    const next = inset(outline, d);
    kit
      .both(roof)
      .walls(last, { from: y, to: eaves + up, into: next, top: i === slopes.length - 1 });
    [last, y] = [next, eaves + up];
  });
  if (h.dormers) dormers(kit, outline, eaves, h.dormers, roof, trim);
}

/** Small windows in the foot of a roof along every wall that is long enough. */
function dormers(
  kit: Kit,
  o: Outline,
  y: number,
  apart: number,
  roof: StuffName,
  trim: StuffName,
): void {
  const s = area(o) > 0 ? 1 : -1;
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.floor((long - 4) / apart);
    if (n < 1) return;
    const [u, v] = dir(a, b);
    const yaw = Math.atan2(-v, u);
    for (let k = 0; k < n; k++) {
      const t = long / 2 + (k - (n - 1) / 2) * apart;
      const at: V3 = [a[0] + u * t - v * s * 1.5, y, a[1] + v * t + u * s * 1.5];
      placed(kit.near(trim), at, yaw, (w) => w.box([0, 0.5, 0], [1.7, 1.9, 1.8]));
      placed(kit.near(roof), at, yaw, (w) => w.box([0, 2.4, 0], [2.1, 0.3, 2.3]));
      placed(kit.near("glass"), at, yaw, (w) => w.box([0, 0.8, 0], [1.1, 1.3, 1.86]));
    }
  });
}

export function placed(shape: Shape, at: V3, yaw: number, draw: (s: Shape) => void): void {
  shape.place(at, yaw);
  draw(shape);
  shape.place();
}

/** A row of columns under a beam and a gable. The row runs along x around `at`, the gable looks to -z before it is turned. */
export function portico(
  kit: Kit,
  at: V3,
  yaw: number,
  n: number,
  wide: number,
  high: number,
  deep: number,
  gable: number,
  stuff: StuffName,
): void {
  const near = kit.near(stuff);
  placed(near, at, yaw, (s) => {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * (wide - 2.2);
      s.lathe(
        [x, 0, -deep + 1],
        [
          [0, 0.95],
          [0.5, 0.95],
          [0.6, 0.75],
          [high * 0.9, 0.62],
          [high - 0.7, 0.9],
          [high, 1],
        ],
        10,
      );
    }
    for (let i = 0; i < 4; i++)
      s.box([0, -0.3 - i * 0.3, -deep / 2 - i * 0.2], [wide + i * 0.8, 0.3, deep + i * 0.8]);
  });
  placed(kit.both(stuff), at, yaw, (s) => {
    s.box([0, high, -deep / 2], [wide, high * 0.16, deep + 0.3]);
    if (gable > 0) roofed(s, [0, high * 1.16, -deep / 2], wide, deep + 0.3, gable);
  });
  placed(kit.far(stuff), at, yaw, (s) => s.box([0, 0, -deep / 2], [wide * 0.9, high, deep * 0.6]));
}

/** A gabled roof whose ridge runs along z. */
export function roofed(s: Shape, [x, y, z]: V3, wide: number, long: number, rise: number): void {
  const [a, b, f, k] = [x - wide / 2, x + wide / 2, z - long / 2, z + long / 2];
  s.facing(
    [
      [a, y, f],
      [b, y, f],
      [x, y + rise, f],
    ],
    [0, 0, -1],
  );
  s.facing(
    [
      [a, y, k],
      [b, y, k],
      [x, y + rise, k],
    ],
    [0, 0, 1],
  );
  s.facing(
    [
      [a, y, f],
      [a, y, k],
      [x, y + rise, k],
      [x, y + rise, f],
    ],
    [-rise, wide / 2, 0],
  );
  s.facing(
    [
      [b, y, f],
      [b, y, k],
      [x, y + rise, k],
      [x, y + rise, f],
    ],
    [rise, wide / 2, 0],
  );
}

/** A half ball with its foot at `at`, as points for `lathe`. */
export const bowl = (r: number, high = r, n = 8, y = 0): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * (Math.PI / 2);
    return [y + Math.sin(a) * high, Math.max(0.05, Math.cos(a) * r)];
  });

/** Upright battlements along a ring. */
export function battlements(s: Shape, o: Outline, y: number, size = 1.2): void {
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(long / size / 2));
    for (let k = 0; k <= n; k++)
      s.box(
        [a[0] + ((b[0] - a[0]) * k) / n, y, a[1] + ((b[1] - a[1]) * k) / n],
        [size, size, size],
      );
  });
}

/** A square turned by `turn` radians. */
export const block = (x: number, z: number, w: number, d: number, turn: number): P2[] => {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return rect(0, 0, w, d).map(([u, v]): P2 => [x + u * c - v * s, z + u * s + v * c]);
};
