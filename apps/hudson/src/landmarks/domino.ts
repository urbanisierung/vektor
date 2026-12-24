/**
 * The Domino sugar refinery in Williamsburg: the old shell of brick with its tall round-headed windows, a new house of glass with a
 * barrel vault rising out of it, and the chimney on the river front.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, type P2, rect, type V3 } from "./kit/shape";

/** A stretch of old wall from `a` to `b` (seen from outside, left to right): brick, piers, rows of round-headed windows, a cornice. */
function front(kit: Kit, a: P2, b: P2, high: number): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const at = (s: number, y: number, out: number): V3 => [
    a[0] + ux * s - uz * out,
    y,
    a[1] + uz * s + ux * out,
  ];
  const out: V3 = [-uz, 0, ux];
  const slab = (from: number, to: number, proud: number, back: number): P2[] =>
    [
      [0, proud],
      [long, proud],
      [long, -back],
      [0, -back],
    ].map(([s, o]) => {
      const p = at(from + (s! / long) * (to - from), 0, o!);
      return [p[0], p[2]];
    });
  kit.both("brickPlain").walls(slab(0, long, 0, 1.2), { from: -3, to: high });
  kit.both("brickPlain").walls(slab(-0.4, long + 0.4, 0.5, 1.5), {
    from: high - 1.6,
    to: high - 0.4,
    bottom: true,
  });
  kit.near("floodStoneDim").walls(slab(-0.2, long + 0.2, 0.35, 1.35), {
    from: 6,
    to: 6.8,
    bottom: true,
  });
  const bays = Math.max(1, Math.round(long / 5.4));
  const bay = long / bays;
  for (let i = 0; i <= bays; i++) {
    const s = Math.min(Math.max(i * bay, 0.6), long - 0.6);
    kit.near("brickPlain").walls(slab(s - 0.6, s + 0.6, 0.45, 0), {
      from: -3,
      to: high - 1.6,
      top: false,
    });
  }
  for (let i = 0; i < bays; i++) {
    const c = (i + 0.5) * bay;
    for (let y = 8; y + 7 < high; y += 8.6) {
      const shape = arch(c, y, 3, y + 5, y + 6.5, 4);
      kit.near("warmWindow").facing(
        shape.map(([s, h]) => at(s, h, 0.12)),
        out,
      );
      kit.near("lineDark").line([at(c, y, 0.2), at(c, y + 6.3, 0.2)], 0.1);
      kit
        .far("warmWindow")
        .facing(
          [
            at(c - 1.5, y, 0.12),
            at(c + 1.5, y, 0.12),
            at(c + 1.5, y + 6, 0.12),
            at(c - 1.5, y + 6, 0.12),
          ],
          out,
        );
    }
  }
}

function vault(kit: Kit): void {
  const [x0, x1, half, spring, rise] = [-33, 33, 18, 52, 12.5];
  kit.both("curtainBlue").walls(rect((x0 + x1) / 2, 0, x1 - x0, half * 2), {
    from: 6,
    to: spring,
    top: false,
  });
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 16 : 6;
    const curve = Array.from({ length: n + 1 }, (_, i): P2 => {
      const a = Math.PI * (i / n);
      return [Math.cos(a) * half, spring + Math.sin(a) * rise];
    });
    kit[level]("curtainBlue").grid([x0, x1].map((x) => curve.map(([z, y]): V3 => [x, y, z])));
    for (const [x, o] of [
      [x0, -1],
      [x1, 1],
    ] as const)
      kit[level]("curtainBlue").facing(
        curve.map(([z, y]): V3 => [x, y, z]),
        [o, 0, 0],
      );
    if (level === "far") continue;
    for (let x = x0; x <= x1; x += 5.5)
      kit.near("steelWhite").bars(
        curve.map(([z, y]): V3 => [x, y + 0.1, z * 1.004]),
        0.35,
      );
    for (const i of [3, 6, 8, 10, 13]) {
      const [z, y] = curve[i]!;
      kit.near("lineWhite").line(
        [
          [x0, y + 0.2, z],
          [x1, y + 0.2, z],
        ],
        0.12,
      );
    }
  }
}

function chimney(kit: Kit): void {
  const z = -24;
  kit.both("brickPlain").walls(rect(0, z, 8.4, 6), { from: -3, to: 54 });
  kit.near("floodStoneDim").walls(rect(0, z, 9.2, 6.8), { from: 52.4, to: 53.4, bottom: true });
  const round = (level: "near" | "far", sides: number): void => {
    kit[level]("brickPlain").lathe(
      [0, 0, z],
      [
        [54, 3.1],
        [73.4, 2.5],
        [73.6, 3],
        [75, 3],
        [75, 2.2],
      ],
      sides,
    );
    kit[level]("black").flat(circle(0, z, 2.2, sides), 74.8);
  };
  round("near", 16);
  round("far", 8);
  for (const y of [58, 70])
    kit.near("steelDark").walls(circle(0, z, 3.25, 12), { from: y, to: y + 0.4, bottom: true });
  kit.both("lineLampRed").lamp([0, 75.6, z + 2.6], 0.4);
  kit.solid([0, 54, z], [0, 75, z], 6);
}

export const domino: Model = {
  id: "domino",
  marks: [51],
  at: [227, 3, 1730],
  bearing: 289.5,
  build(kit) {
    // The shell, its ends higher than its sides.
    for (const s of [-1, 1]) front(kit, [s * 38.5, s * 22.5], [s * 38.5, -s * 22.5], 44);
    for (const [from, to, high] of [
      [37.3, 20, 41],
      [20, -20, 38],
      [-20, -37.3, 41],
    ] as const) {
      front(kit, [from, -22.5], [to, -22.5], high);
      front(kit, [-from, 22.5], [-to, 22.5], high);
    }
    kit.both("roof").flat(rect(0, 0, 75, 43), 5.9);
    vault(kit);
    chimney(kit);
  },
};
