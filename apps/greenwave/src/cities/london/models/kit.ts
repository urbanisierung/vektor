/** What London's landmarks share: things stood at an angle, walls with relief, pinnacles, balusters, columns. */
import type { Kit } from "@vektor/hudson/landmarks/model";
import { arch, type Outline, type P2, type Shape, type V3 } from "@vektor/shell/shape";

type Stuff = Parameters<Kit["near"]>[0];

/** The kit with its axes at `at`, turned by `yaw` radians to the left. Ask for a shape again before every use: they are shared. */
export interface Spot {
  near(stuff: Stuff): Shape;
  far(stuff: Stuff): Shape;
  both(stuff: Stuff): Shape;
}
export function spot(kit: Kit, at: V3 = [0, 0, 0], yaw = 0): Spot {
  return {
    near: (stuff) => kit.near(stuff).place(at, yaw),
    far: (stuff) => kit.far(stuff).place(at, yaw),
    both: (stuff) => kit.both(stuff).place(at, yaw),
  };
}
/** The four sides of a square house, each with its wall at -z. */
export function sides(kit: Kit, at: V3, draw: (side: Spot, i: number) => void): void {
  for (let i = 0; i < 4; i++) draw(spot(kit, at, (i * Math.PI) / 2), i);
}

/** Of a wall that looks to -z at `z`: a slab over it, `proud` metres thick, without its back. */
export function slab(
  shape: Shape,
  [x0, x1]: P2,
  [y0, y1]: P2,
  z: number,
  proud: number,
  ends = true,
): void {
  const f = z - proud;
  shape.face([
    [x1, y0, f],
    [x0, y0, f],
    [x0, y1, f],
    [x1, y1, f],
  ]);
  if (proud < 0.04) return;
  shape.face([
    [x0, y0, f],
    [x0, y0, z],
    [x0, y1, z],
    [x0, y1, f],
  ]);
  shape.face([
    [x1, y0, z],
    [x1, y0, f],
    [x1, y1, f],
    [x1, y1, z],
  ]);
  if (!ends) return;
  shape.face([
    [x1, y1, f],
    [x0, y1, f],
    [x0, y1, z],
    [x1, y1, z],
  ]);
  shape.face([
    [x0, y0, f],
    [x1, y0, f],
    [x1, y0, z],
    [x0, y0, z],
  ]);
}

/** The opening of a window or a gate as a flat picture on a wall that looks to -z. */
export function pane(
  shape: Shape,
  x: number,
  foot: number,
  wide: number,
  spring: number,
  top: number,
  z: number,
  steps = 3,
): void {
  const drawn =
    top > spring
      ? arch(x, foot, wide, spring, top, steps)
      : ([
          [x + wide / 2, foot],
          [x + wide / 2, spring],
          [x - wide / 2, spring],
          [x - wide / 2, foot],
        ] as P2[]);
  shape.facing(
    drawn.map(([u, v]): V3 => [u, v, z]),
    [0, 0, -1],
  );
}

/** Square, with a steep cap: what stands on every Gothic corner. */
export function pinnacle(
  shape: Shape,
  [x, y, z]: V3,
  wide: number,
  shaft: number,
  cap: number,
): void {
  const h = wide / 2;
  const ring = (r: number): Outline => [
    [x - r, z - r],
    [x + r, z - r],
    [x + r, z + r],
    [x - r, z + r],
  ];
  if (shaft > 0) shape.walls(ring(h), { from: y, to: y + shaft, top: false });
  shape.walls(ring(h * 1.25), {
    from: y + shaft,
    to: y + shaft + cap,
    into: ring(0.03),
    top: false,
  });
}

/** Teeth along the top of a wall that looks to -z. */
export function teeth(
  shape: Shape,
  [x0, x1]: P2,
  y: number,
  z: number,
  high: number,
  wide = 0.9,
  thick = 0.5,
): void {
  const n = Math.max(1, Math.round((x1 - x0) / (2 * wide)));
  const step = (x1 - x0) / n;
  for (let i = 0; i < n; i++)
    shape.box([x0 + (i + 0.5) * step, y + high / 2, z + thick / 2], [step / 2, high, thick], false);
}

/** Round columns in a row, with foot and capital. */
export function column(shape: Shape, [x, y, z]: V3, high: number, r: number, round = 10): void {
  shape.lathe(
    [x, y, z],
    [
      [0, r * 1.35],
      [r * 0.5, r * 1.3],
      [r * 0.7, r],
      [high * 0.4, r],
      [high - r * 2, r * 0.86],
      [high - r * 1.6, r * 0.95],
      [high - r * 0.5, r * 1.35],
      [high, r * 1.4],
    ],
    round,
  );
}

/** An outline's walls one after the other: each a spot in its middle whose wall is at z = 0 and looks to -z, and half its length. */
export function edges(
  kit: Kit,
  outline: Outline,
  draw: (side: Spot, half: number, i: number) => void,
): void {
  const turned = outline.reduce((sum, [x, z], i) => {
    const [u, v] = outline[(i + 1) % outline.length]!;
    return sum + x * v - z * u;
  }, 0);
  const ring = turned > 0 ? outline : outline.toReversed();
  ring.forEach(([x, z], i) => {
    const [u, v] = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(u - x, v - z);
    const [nx, nz] = [(v - z) / long, (x - u) / long];
    draw(spot(kit, [(x + u) / 2, 0, (z + v) / 2], Math.atan2(-nx, -nz)), long / 2, i);
  });
}

/** Which windows are lit: the same in every load. */
export const lit = (a: number, b: number, share: number): boolean =>
  ((Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1) ** 2 < share ** 2;

export interface Front {
  from: number;
  to: number;
  /** Heights where storeys begin, over `from`; the last one ends at `to`. */
  storeys: readonly number[];
  bay: number;
  /** Share of lit windows. Default a third. */
  lit?: number;
  /** The wall under the floodlights. */
  wall?: Stuff;
}
/** The walls of a building under floodlights: buttresses with pinnacles between pointed windows. */
export function gothic(kit: Kit, outline: Outline, f: Front, top = true): void {
  spot(kit)
    .near(f.wall ?? "floodStoneMid")
    .walls(outline, { from: f.from, to: f.to, top });
  edges(kit, outline, (s, half, side) => {
    if (half < 1.2) return;
    const n = Math.max(1, Math.round((half * 2) / f.bay));
    const bay = (half * 2) / n;
    for (let i = 0; i <= n; i++) {
      const x = -half + i * bay;
      slab(
        s.near("floodStone"),
        [Math.max(-half, x - 0.32), Math.min(half, x + 0.32)],
        [f.from, f.to + 0.4],
        0,
        0.55,
        false,
      );
      if (i < n) pinnacle(s.near("floodStone"), [x, f.to + 0.2, -0.2], 0.62, 1.7, 2.6);
    }
    f.storeys.forEach((begin, k) => {
      const y = f.from + begin;
      const high = (f.storeys[k + 1] ?? f.to - f.from) - begin;
      slab(s.near("floodStone"), [-half, half], [y - 0.25, y + 0.1], 0, 0.3);
      for (let i = 0; i < n; i++)
        for (const dx of bay > 3.4 ? [-0.5, 0.5] : [0]) {
          const x = -half + (i + 0.5) * bay + dx * bay * 0.36;
          const wide = bay > 3.4 ? bay * 0.27 : bay * 0.45;
          const on = lit(x + side * 7.7 + k, half + k * 3.1, f.lit ?? 0.34);
          pane(
            s.near(on ? "warmWindow" : "glass"),
            x,
            y + high * 0.2,
            wide,
            y + high * 0.72,
            y + high * 0.72 + wide * 0.7,
            -0.03,
          );
        }
    });
    slab(s.near("floodStone"), [-half, half], [f.to - 0.7, f.to + 0.5], 0, 0.35);
    teeth(s.near("floodStone"), [-half, half], f.to + 0.5, -0.35, 0.7, 0.55, 0.35);
  });
}

/** The same in the manner of Rome: pilasters, square windows, a heavy cornice, a balustrade. */
export function classic(kit: Kit, outline: Outline, f: Front, top = true): void {
  spot(kit)
    .near(f.wall ?? "floodStoneMid")
    .walls(outline, { from: f.from, to: f.to, top });
  edges(kit, outline, (s, half, side) => {
    if (half < 0.9) return;
    const n = Math.max(1, Math.round((half * 2) / f.bay));
    const bay = (half * 2) / n;
    const first = f.from + (f.storeys[1] ?? 0);
    if (half > 2)
      for (let i = 0; i <= n; i++) {
        const x = -half + i * bay;
        slab(
          s.near("floodStone"),
          [Math.max(-half, x - 0.42), Math.min(half, x + 0.42)],
          [first, f.to - 1.3],
          0,
          0.32,
          false,
        );
      }
    f.storeys.forEach((begin, k) => {
      const y = f.from + begin;
      const high = (f.storeys[k + 1] ?? f.to - f.from - 1.3) - begin;
      slab(s.near("floodStone"), [-half, half], [y - 0.3, y + 0.12], 0, 0.42);
      if (half < 1.2) return;
      for (let i = 0; i < n; i++) {
        const x = -half + (i + 0.5) * bay;
        const wide = bay * 0.36;
        slab(
          s.near("floodStone"),
          [x - wide / 2 - 0.2, x + wide / 2 + 0.2],
          [y + high * 0.2, y + high * 0.84],
          0,
          0.05,
          false,
        );
        const on = lit(x + side * 5.3 + k, half + k * 1.7, f.lit ?? 0.34);
        pane(
          s.near(on ? "warmWindow" : "glass"),
          x,
          y + high * 0.24,
          wide,
          y + high * 0.76,
          y + high * 0.76 + (k === 0 ? wide / 2 : 0),
          -0.09,
        );
      }
    });
    slab(s.near("floodStone"), [-half, half], [f.to - 1.3, f.to - 0.4], 0, 0.45);
    slab(s.near("floodStone"), [-half - 0.6, half + 0.6], [f.to - 0.4, f.to + 0.1], 0, 1);
    const m = Math.max(1, Math.round(half * 1.6));
    for (let i = 0; i < m; i++)
      slab(
        s.near("floodStoneMid"),
        [-half + ((i + 0.25) * 2 * half) / m, -half + ((i + 0.75) * 2 * half) / m],
        [f.to + 0.1, f.to + 1],
        0,
        0.1,
        false,
      );
    slab(s.near("floodStone"), [-half, half], [f.to + 1, f.to + 1.25], 0, 0.3);
  });
}
