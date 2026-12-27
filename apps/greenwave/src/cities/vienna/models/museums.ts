/**
 * The twin museums of 1891, Art and Natural History: over each the octagonal dome of green copper, 54 m and its figure to 65 m, the
 * columned middle pavilion and the figures along the roof at 30 m. The houses are the map's; their domes are left out there.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group, opening } from "../../paris/models/parts";

/** A regular octagon with a face to the front. */
const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);

/** The ring of a round window of the drum. */
const round = (r: number): P2[] => circle(0, 39.9, r, 10);

/** Drum, dome, lantern and figure over the middle of the house. */
function dome(kit: Kit): void {
  const pale = kit.near("floodCream");
  const gold = kit.near("floodGold");
  kit.near("floodStoneMid").walls(eight(10.2), { from: 28, to: 32.6 });
  pale.walls(eight(10.6), { from: 32.6, to: 33.2, bottom: true });
  kit.near("floodStone").walls(eight(9.7), { from: 33.2, to: 41 });
  pale.walls(eight(10.5), { from: 41, to: 41.7, bottom: true });
  gold.walls(eight(10.55), { from: 41.3, to: 41.45, top: false });
  kit.near("floodStoneMid").walls(eight(9.8), { from: 41.7, to: 43 });
  kit.far("floodStone").walls(eight(10), { from: 28, to: 43 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [nx, nz] = [Math.cos(a), Math.sin(a)];
    const [u, out]: [V3, V3] = [
      [-nz, 0, nx],
      [nx, 0, nz],
    ];
    const on = (side: number, deep: number, y: number): V3 => [
      out[0] * deep + u[0] * side,
      y,
      out[2] * deep + u[2] * side,
    ];
    const face = 9.7 * Math.cos(Math.PI / 8);
    // A tall round-headed window in each face, a round one over it.
    kit
      .near("warmWindow")
      .plate(opening(0, 34, 2.4, 38.6), [], on(0, face + 0.04, 0), u, [0, 1, 0], 0.08);
    pale.bars(
      opening(0, 34, 2.9, 38.85).map(([x, y]) => on(x, face + 0.1, y)),
      0.28,
    );
    kit.near("lampWarm").plate(round(0.6), [], on(0, face + 0.05, 0), u, [0, 1, 0], 0.08);
    pale.bars(
      [...round(0.78), round(0.78)[0]!].map(([x, y]) => on(x, face + 0.12, y)),
      0.22,
    );
    // Columns in pairs at the corners, and a vase over them.
    const b = a + Math.PI / 8;
    for (const turn of [-0.085, 0.085]) {
      const p: V3 = [Math.cos(b + turn) * 9.95, 33.2, Math.sin(b + turn) * 9.95];
      columns(kit, [p], 7.8, 0.38, "floodCream", 8);
    }
    group(kit, [Math.cos(b) * 10, 41.7, Math.sin(b) * 10], [0.9, 2.6, 0.9], 1, "floodStone");
  }
  // The dome: eight curved fields with a rib on every edge and a round window in each.
  const profile: readonly P2[] = [
    [43, 9.4],
    [45.5, 9.1],
    [48, 8.1],
    [50.3, 6.5],
    [52.2, 4.5],
    [53.4, 3.1],
  ];
  const copper = kit.both("floodCopperMid");
  for (let i = 1; i < profile.length; i++) {
    const [[y0, r0], [y1, r1]] = [profile[i - 1]!, profile[i]!];
    copper.walls(eight(r0), { from: y0, to: y1, into: eight(r1), top: i === profile.length - 1 });
  }
  for (let i = 0; i < 8; i++) {
    const b = (i / 8) * Math.PI * 2 + Math.PI / 8;
    kit.near("floodGold").bars(
      profile.map(([y, r]): V3 => [Math.cos(b) * r, y + 0.1, Math.sin(b) * r]),
      0.24,
    );
    const a = (i / 8) * Math.PI * 2;
    const r = 9.15 * Math.cos(Math.PI / 8);
    const at: V3 = [Math.cos(a) * r, 0, Math.sin(a) * r];
    const u: V3 = [-Math.sin(a), 0, Math.cos(a)];
    kit.near("floodStone").plate(circle(0, 45.6, 1.15, 10), [], at, u, [0, 1, 0], 0.7);
    kit
      .near("warmWindow")
      .plate(
        circle(0, 45.6, 0.65, 10),
        [],
        [Math.cos(a) * (r + 0.4), 0, Math.sin(a) * (r + 0.4)],
        u,
        [0, 1, 0],
        0.04,
      );
  }
  // The lantern, its little dome and the figure.
  pale.walls(eight(3.6), { from: 53.4, to: 54, bottom: true });
  kit.near("lampWarm").lathe(
    [0, 54, 0],
    [
      [0, 1.6],
      [3.2, 1.6],
    ],
    8,
  );
  columns(
    kit,
    circle(0, 0, 2.5, 8).map(([x, z]): V3 => [x, 54, z]),
    3.2,
    0.27,
    "floodCream",
    7,
  );
  pale.walls(eight(3.2), { from: 57.2, to: 57.8, bottom: true });
  kit.both("floodCopperMid").lathe(
    [0, 57.8, 0],
    [
      [0, 2.6],
      [1, 2.2],
      [1.8, 1.2],
      [2.3, 0.5],
      [3, 0.45],
    ],
    12,
  );
  gold.lathe(
    [0, 60.8, 0],
    [
      [0, 0.55],
      [0.3, 0.75],
      [0.6, 0.4],
    ],
    8,
  );
  group(kit, [0, 61.3, 0], [1.4, 3.7, 0.7], 1, "floodGold");
  kit.far("floodGold").box([0, 62.6, 0], [0.8, 4, 0.8], false);
  kit.far("floodStone").walls(eight(3), { from: 53.4, to: 58 });
}

/** The middle of the front: an arched porch, columns through two storeys, a pediment and its figures. */
function pavilion(kit: Kit): void {
  const pale = kit.near("floodCream");
  const stone = kit.near("floodStone");
  kit.far("floodStoneMid").box([0, 4.7, -18.6], [29.6, 9.4, 0.8], false);
  kit.near("floodStoneMid").plate(
    [
      [-14.8, 0],
      [14.8, 0],
      [14.8, 9.4],
      [-14.8, 9.4],
    ],
    [-11.6, -5.6, 0, 5.6, 11.6].map((x) => opening(x, 0.05, Math.abs(x) > 8 ? 2.8 : 3.8, 7.6, 8)),
    [0, 0, -18.6],
    [1, 0, 0],
    [0, 1, 0],
    0.8,
  );
  for (const x of [-11.6, -5.6, 0, 5.6, 11.6]) {
    kit.near("lampWarm").box([x, 5.4, -18], [0.4, 0.6, 0.25]);
    pale.box([x, 7.9, -19.05], [0.7, 0.8, 0.3]);
  }
  pale.walls(rect(0, -18.2, 30.4, 2.2), { from: 9.4, to: 10.2, bottom: true });
  balustrade(kit, [-8.4, 10.2, -19.1], [8.4, 10.2, -19.1], "floodStone");
  columns(
    kit,
    [-13.4, -9.8, -7.3, -2.8, 2.8, 7.3, 9.8, 13.4].map((x): V3 => [x, 10.2, -18.4]),
    13,
    0.6,
    "floodCream",
    12,
  );
  // The great arched windows behind the columns.
  for (const [x, w] of [
    [-5.05, 3.2],
    [0, 4],
    [5.05, 3.2],
  ] as const) {
    kit
      .near("warmWindow")
      .plate(opening(x, 11.5, w, 21.5, 8), [], [0, 0, -16.35], [1, 0, 0], [0, 1, 0], 0.08);
    stone.box([x, 16.5, -16.45], [w, 0.3, 0.1]);
  }
  kit.both("floodStone").walls(rect(0, -18, 29.8, 2.2), { from: 23.2, to: 25, bottom: true });
  pale.walls(rect(0, -18.1, 30.8, 2.8), { from: 25, to: 25.6, bottom: true });
  kit.near("floodGold").box([0, 23.9, -19.14], [16, 0.5, 0.06]);
  kit.both("floodCream").plate(
    [
      [-9.4, 25.6],
      [9.4, 25.6],
      [0, 30.4],
    ],
    [],
    [0, 0, -18.7],
    [1, 0, 0],
    [0, 1, 0],
    1,
  );
  for (let i = -4; i <= 4; i++)
    group(kit, [i * 1.5, 25.6, -19.3], [1, 3.4 - Math.abs(i) * 0.55, 0.3], 1, "floodStone");
  for (const [x, y] of [
    [-9.4, 25.6],
    [0, 30.3],
    [9.4, 25.6],
  ] as const)
    group(kit, [x, y, -18.7], [1.4, 3.6, 0.7], 1, "floodStone");
  for (const x of [-13.4, 13.4]) group(kit, [x, 25.6, -18.6], [2.4, 3.8, 0.8], 2, "floodStone");
}

/** Balustrade and figures along the front and the two ends. */
function roofline(kit: Kit): void {
  const runs: readonly (readonly [P2, P2])[] = [
    [
      [-70, -10.7],
      [-15, -10.7],
    ],
    [
      [15, -10.7],
      [70, -10.7],
    ],
    [
      [-85.3, -16.1],
      [-70.3, -16.1],
    ],
    [
      [70.3, -16.1],
      [85, -16.1],
    ],
    [
      [-86.2, -16],
      [-86.2, 55],
    ],
    [
      [86, -16],
      [86, 55],
    ],
  ];
  for (const [[a, b], [c, d]] of runs) {
    balustrade(kit, [a, 30, b], [c, 30, d], "floodStone");
    const long = Math.hypot(c - a, d - b);
    const count = Math.round(long / 8.5);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const [x, z] = [a + (c - a) * t, b + (d - b) * t];
      kit.near("floodStoneMid").box([x, 30.6, z], [0.9, 1.2, 0.9], false);
      group(kit, [x, 31.2, z], [0.9, 2.6, 0.6], 1, "floodStone");
    }
  }
}

function build(kit: Kit): void {
  dome(kit);
  pavilion(kit);
  roofline(kit);
}

export const kunsthistorisches: Model = {
  id: "kunsthistorisches",
  marks: [8],
  at: [712.6, 24.2, -97.3],
  bearing: 318,
  far: 900,
  build,
};

export const naturhistorisches: Model = {
  id: "naturhistorisches",
  at: [588.1, 24.3, -237],
  bearing: 138,
  far: 900,
  build,
};
