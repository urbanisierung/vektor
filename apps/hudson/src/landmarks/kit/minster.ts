/** A church from its measures: nave, arms, choir, towers, in the model's axes with the front at -x and the apse at +x. And a lighthouse. */
import { gabled, type Row, tower, windows } from "../allgaeu/parts";
import { type Kit, STAND } from "./model";
import { circle, type P2, rect } from "./shape";
import type { StuffName } from "./stuffs";

export interface Spire {
  x: number;
  z: number;
  /** Metres from wall to wall, and the tops: of the walls, of the roof. */
  side: number;
  walls: number;
  top: number;
  /** Corners of the roof: 4 or 8. */
  sides?: 4 | 8;
  cover?: StuffName;
  /** Sills of its rows of windows. */
  rows?: readonly number[];
  /** Small spires on the corners. */
  pinnacles?: boolean;
}
export interface Minster {
  wall: StuffName;
  roof: StuffName;
  trim?: StuffName;
  /** From front to choir: x, width, eaves, height of the roof over them. */
  nave: { from: number; to: number; wide: number; eaves: number; rise: number };
  /** Width with the aisles, and the height of their walls. */
  aisles?: { wide: number; eaves: number };
  arms?: { x: number; wide: number; long: number; eaves: number; rise: number };
  /** Radius of the round end; 0 leaves it flat. */
  apse?: number;
  towers?: readonly Spire[];
  /** Metres between windows. */
  bay?: number;
  deep?: number;
  buttresses?: boolean;
}

const box = (x0: number, x1: number, z0: number, z1: number): [P2, P2, P2, P2] => [
  [x0, z0],
  [x0, z1],
  [x1, z1],
  [x1, z0],
];

export function minster(kit: Kit, m: Minster): void {
  const { wall, roof, trim = "limestone", nave: n, aisles, arms, apse = 0, bay = 5.5 } = m;
  const from = -(m.deep ?? 5);
  const half = n.wide / 2;
  const main = box(n.from, n.to, -half, half);
  const tall = (sill: number, high: number, w = 1.6): Row => ({
    y: sill,
    w,
    h: high,
    bay,
    pane: "domGlass",
    frame: trim,
  });
  gabled(kit, main, { from, eaves: n.eaves, rise: n.rise, wall, roof, trim });
  const outer = aisles ? aisles.wide / 2 : half;
  const foot = aisles ? aisles.eaves + (outer - half) * 0.5 : 2;
  windows(kit, main, [tall(foot + 1, n.eaves - foot - 2.5)], { only: [1, 3] });
  // The front: a rose over a portal.
  kit.near("domGlass").facing(
    circle(0, 0, Math.min(2.6, half * 0.42), 12).map(([z, y]) => [
      n.from - 0.14,
      n.eaves - 1 + y,
      z,
    ]),
    [-1, 0, 0],
  );
  kit.near("black").facing(
    [
      [-1.6, 0],
      [-1.6, 4],
      [0, 6],
      [1.6, 4],
      [1.6, 0],
    ].map(([z, y]) => [n.from - 0.15, y!, z!]),
    [-1, 0, 0],
  );
  if (aisles)
    for (const k of [-1, 1]) {
      const a = box(n.from + 1, n.to, k > 0 ? half : -outer, k > 0 ? outer : -half);
      kit.both(wall).walls(a, { from, to: aisles.eaves, top: false });
      kit.both(roof).facing(
        [
          [n.from + 0.6, aisles.eaves - 0.2, k * (outer + 0.5)],
          [n.to + 0.4, aisles.eaves - 0.2, k * (outer + 0.5)],
          [n.to + 0.4, foot, k * half],
          [n.from + 0.6, foot, k * half],
        ],
        [0, 1, k * 0.5],
      );
      windows(kit, a, [tall(2, aisles.eaves - 3.5)], { only: [k > 0 ? 1 : 3] });
    }
  if (arms) {
    const [a, l] = [arms.wide / 2, arms.long / 2];
    const cross: [P2, P2, P2, P2] = [
      [arms.x - a, -l],
      [arms.x + a, -l],
      [arms.x + a, l],
      [arms.x - a, l],
    ];
    gabled(kit, cross, { from, eaves: arms.eaves, rise: arms.rise, wall, roof, trim });
    windows(kit, cross, [tall(arms.eaves * 0.35, arms.eaves * 0.5, 2)], { least: 5 });
  }
  if (apse) {
    const round = (r: number): P2[] =>
      Array.from({ length: 8 }, (_, i): P2 => {
        const a = (i / 7) * Math.PI;
        return [n.to - 0.2 + Math.sin(a) * r, -Math.cos(a) * r];
      });
    kit.both(wall).walls(round(apse), { from, to: n.eaves, top: false });
    kit.both(roof).walls(round(apse + 0.5), {
      from: n.eaves,
      to: n.eaves + n.rise * (apse / half),
      into: round(0.1),
    });
    windows(kit, round(apse), [tall(n.eaves * 0.4, n.eaves * 0.45, 1.3)], { least: 2 });
  }
  if (m.buttresses)
    for (let x = n.from + 1; x <= n.to; x += bay)
      for (const k of [-1, 1]) {
        const high = aisles ? aisles.eaves + 1 : n.eaves - 1;
        kit.near(wall).walls(rect(x, k * (outer + 0.9), 1.1, 2), { from, to: high });
      }
  for (const t of m.towers ?? []) spire(kit, t, wall, m.roof, trim, from);
  kit.solid(
    [n.from, n.eaves / 2, 0],
    [n.to + apse, n.eaves / 2, 0],
    outer * 2,
    n.eaves + n.rise,
    STAND,
  );
}

export function spire(
  kit: Kit,
  t: Spire,
  wall: StuffName,
  roof: StuffName,
  trim: StuffName,
  from: number,
): void {
  const { x, z, side, walls, top, sides = 4 } = t;
  const cover = t.cover ?? roof;
  const square = rect(x, z, side, side);
  kit.both(wall).walls(square, { from, to: walls, top: false });
  for (const y of [walls - 0.6, ...(t.rows ?? []).map((v) => v - 1.6)])
    kit
      .near(trim)
      .walls(rect(x, z, side + 0.8, side + 0.8), { from: y, to: y + 0.6, bottom: true });
  windows(
    kit,
    square,
    (t.rows ?? []).map((y) => ({
      y,
      w: side * 0.15,
      h: side * 0.6,
      bay: side * 0.36,
      pane: "black" as const,
      frame: trim,
    })),
  );
  const r = side * (sides === 8 ? 0.53 : 0.74);
  kit.both(cover).walls(circle(x, z, r, sides, Math.PI / sides), {
    from: walls,
    to: top,
    into: circle(x, z, 0.08, sides, Math.PI / sides),
  });
  if (sides === 8) kit.both(roof).flat(rect(x, z, side + 0.4, side + 0.4), walls + 0.05);
  if (t.pinnacles)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const [u, v] = [x + a * side * 0.42, z + b * side * 0.42];
        kit
          .near(wall)
          .walls(rect(u, v, side * 0.16, side * 0.16), { from: walls, to: walls + side * 0.3 });
        kit.near(cover).walls(circle(u, v, side * 0.12, 4, Math.PI / 4), {
          from: walls + side * 0.3,
          to: walls + side * 0.8,
          into: circle(u, v, 0.05, 4, Math.PI / 4),
        });
      }
  kit.near("gold").bar([x, top - 0.2, z], [x, top + 2, z], 0.14);
  kit.solid([x, 0, z], [x, walls, z], side, side, STAND);
  kit.solid([x, walls, z], [x, top, z], side * 0.4, side * 0.4);
}

/** A tower by the sea with a gallery and a lantern of glass. `sides` 4 for a square one. */
export function lighthouse(
  kit: Kit,
  l: {
    high: number;
    r: number;
    wall: StuffName;
    head?: StuffName;
    sides?: number;
    x?: number;
    z?: number;
  },
): void {
  const { high, r, wall, head = "steelDark", sides = 16, x = 0, z = 0 } = l;
  const body = high - r * 1.9;
  const turn = Math.PI / sides;
  const ring = (v: number): P2[] => circle(x, z, v, sides, turn);
  kit.both(wall).walls(ring(r), { from: -4, to: body, into: ring(r * 0.78), top: false });
  kit.both(wall).walls(ring(r * 1.18), { from: body, to: body + 1.1, bottom: true });
  kit.near(head).walls(ring(r * 1.16), { from: body + 1.1, to: body + 2, top: false });
  const lamp = (v: number): P2[] => circle(x, z, v, 10);
  kit.both(wall).walls(lamp(r * 0.55), { from: body + 1.1, to: body + 2.2, top: false });
  kit
    .both("lampWindow")
    .walls(lamp(r * 0.5), { from: body + 2.2, to: body + 2.2 + r * 0.8, top: false });
  kit.both(head).walls(lamp(r * 0.62), {
    from: body + 2.2 + r * 0.8,
    to: high,
    into: lamp(0.1),
    bottom: true,
  });
  for (let i = 1; i < body / 7; i++)
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
      kit
        .near("black")
        .place([x, i * 7, z], a)
        .box([r * (1 - (0.22 * i * 7) / body), 0, 0], [0.4, 1.5, 0.8])
        .place();
  kit.solid([x, 0, z], [x, high, z], r * 1.8, r * 1.8);
}
export { tower };
