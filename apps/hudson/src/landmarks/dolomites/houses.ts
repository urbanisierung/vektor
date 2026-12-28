/** The bell tower of Cortina with its church, and the two great huts under the Drei Zinnen. */
import type { V3 } from "@vektor/shell";
import { gabled, hipped, tower, windows } from "../allgaeu/parts";
import { inset } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";

type Four = readonly [P2, P2, P2, P2];

const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);

const CORTINA: V3 = [-1777, 1215.6, -1934.6];
const campanile: Model = {
  id: "cortina-campanile",
  marks: [1],
  at: CORTINA,
  far: 2200,
  build(kit) {
    const stone = "floodMarble";
    const foot: P2[] = [
      [-7.3, 0.3],
      [0.1, 7.3],
      [7.3, -0.2],
      [0, -7.3],
    ];
    const shaft = inset(foot, 0.9);
    kit.both("limestone").walls(foot, { from: -4, to: 5.6, into: inset(foot, 0.5) });
    kit.both(stone).walls(shaft, { from: 5.6, to: 38, top: false });
    // Pilasters on the corners, bands between the floors.
    for (const [x, z] of shaft) {
      const l = Math.hypot(x, z);
      kit
        .near("marble")
        .walls(circle(x - (x / l) * 0.7, z - (z / l) * 0.7, 1.25, 4, 0), { from: 5.6, to: 38 });
    }
    for (const y of [13.5, 21.5, 29.5])
      kit.near("limestone").walls(inset(shaft, -0.35), { from: y, to: y + 0.6, bottom: true });
    windows(kit, shaft, [
      { y: 8.4, w: 0.8, h: 2, bay: 8 },
      { y: 16, w: 0.9, h: 2.6, bay: 8 },
      { y: 24, w: 0.9, h: 2.6, bay: 8 },
    ]);
    // The clock on all four sides.
    shaft.forEach((a, i) => {
      const b = shaft[(i + 1) % 4]!;
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const l = Math.hypot(mx, mz);
      const n: V3 = [mx / l, 0, mz / l];
      const face = (r: number, off: number): V3[] =>
        circle(0, 0, r, 20).map(([u, v]): V3 => [
          mx + n[0] * off - n[2] * u,
          33.8 + v,
          mz + n[2] * off + n[0] * u,
        ]);
      kit.near("bronzeDark").facing(face(2.1, 0.12), n);
      kit.near("white").facing(face(1.75, 0.2), n);
      const at = (u: number, v: number): V3 => [
        mx + n[0] * 0.3 - n[2] * u,
        33.8 + v,
        mz + n[2] * 0.3 + n[0] * u,
      ];
      kit
        .near("black")
        .bar(at(0, -0.2), at(0.5, 1.3), 0.14, 0.05)
        .bar(at(0, 0), at(-0.95, 0.2), 0.18, 0.05);
    });
    // Belfry with open arches and a balustrade, the eight-sided lantern, the spire with its ball of gold.
    const deck = inset(shaft, -1);
    kit.both(stone).walls(shaft, { from: 38, to: 39.2, into: deck, top: false });
    kit.both(stone).walls(deck, { from: 39.2, to: 40 });
    for (const [i, a] of deck.entries()) {
      const b = deck[(i + 1) % 4]!;
      for (let k = 0; k < 12; k++) {
        const t = k / 12;
        kit
          .near("marble")
          .box([a[0] + (b[0] - a[0]) * t, 40.6, a[1] + (b[1] - a[1]) * t], [0.32, 1.2, 0.32]);
      }
      kit.near("marble").bar([a[0], 41.3, a[1]], [b[0], 41.3, b[1]], 0.5, 0.35);
    }
    kit.both(stone).walls(eight(4.7), { from: 40, to: 49.5 });
    windows(
      kit,
      eight(4.7),
      [{ y: 41.6, w: 1.7, h: 5.6, bay: 3, pane: "black", frame: "marble" }],
      { least: 2 },
    );
    kit.both(stone).walls(eight(5.4), { from: 49.5, to: 50.4, bottom: true });
    for (const [x, z] of eight(5))
      kit.near("marble").lathe(
        [x, 50.4, z],
        [
          [0, 0.4],
          [1, 0.3],
          [2.6, 0.04],
        ],
        5,
      );
    kit.both("copper").walls(eight(4.6), { from: 50.4, to: 53, into: eight(3.4), top: false });
    kit.both("copper").walls(eight(3.4), { from: 53, to: 67, into: eight(0.16) });
    kit.both("gold").lathe(
      [0, 66.6, 0],
      [
        [0, 0.1],
        [0.4, 0.62],
        [0.9, 0.75],
        [1.4, 0.5],
        [1.7, 0.08],
      ],
      10,
    );
    kit.near("gold").box([0, 69.6, 0], [0.14, 2.8, 0.14]).box([0, 70.1, 0], [1.3, 0.14, 0.14]);
    kit.solid([0, -3, 0], [0, 50, 0], 10);
    kit.solid([0, 50, 0], [0, 69, 0], 5);
    church(kit);
  },
};

const inChurch = (p: readonly P2[]): P2[] => p.map(([x, z]) => [x - 13, z - 1.4]);

/** The parish church of 1775, its front to the tower. */
function church(kit: Kit): void {
  const look = { wall: "floodCream", roof: "roof", from: -4 } as const;
  const nave = inChurch([
    [-34.3, -2.5],
    [-24.5, -18.3],
    [-1.1, -4.8],
    [-9.8, 11],
  ]) as unknown as Four;
  gabled(kit, nave, { ...look, eaves: 14, rise: 8 });
  const rows = [{ y: 5.6, w: 1.7, h: 5, bay: 5.2, frame: "marble" }] as const;
  windows(kit, nave, rows, { least: 14 });
  const choir = inChurch([
    [-9.8, 9],
    [-2.1, 13.8],
    [1.5, 13.7],
    [6.5, 6],
    [5.2, 2.7],
    [-1.1, -2.6],
  ]);
  hipped(kit, choir, { ...look, eaves: 12, rise: 6, deep: 4.6 });
  windows(kit, choir, rows, { least: 5 });
  const low = inChurch([
    [-7.7, 18.4],
    [-3.9, 12.7],
    [-11.3, 8.6],
    [-15.1, 13.4],
  ]);
  hipped(kit, low, { ...look, eaves: 6.5, rise: 2.4, deep: 2.6 });
  hipped(
    kit,
    inChurch([
      [3.5, -1.8],
      [-1.1, -4.8],
      [-2.7, -2.3],
      [2, 0.6],
    ]),
    { ...look, eaves: 6, rise: 1, deep: 1 },
  );
  // Buttresses, the portal and a round window in the gable.
  const [a, b, c, d] = nave;
  for (const [p, q] of [
    [b, c],
    [d, a],
  ] as const)
    for (let i = 1; i < 5; i++) {
      const [x, z] = [p[0] + ((q[0] - p[0]) * i) / 5, p[1] + ((q[1] - p[1]) * i) / 5];
      kit.near("marble").walls(circle(x, z, 0.75, 4, 0.5), { from: -3, to: 13 });
    }
  windows(
    kit,
    nave,
    [
      { y: 0, w: 2.6, h: 5, bay: 30, pane: "planks", frame: "marble" },
      { y: 9.5, w: 2.2, h: 2.4, bay: 30, frame: "marble" },
    ],
    { only: [0] },
  );
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  kit.near("gold").box([x, 23.4, z], [0.14, 2.4, 0.14]).box([x, 23.9, z], [1.1, 0.14, 0.14]);
}

/** Red shutters to both sides of every window: they are drawn as a wide red frame. */
const shuttered = (y: number, bay = 2.7) => [
  { y, w: 1.75, h: 1.35, bay, flat: true, pane: "red", frame: "marble" } as const,
  { y: y + 0.02, w: 0.8, h: 1.31, bay, flat: true, frame: "red", lift: 0.12 } as const,
];

const LOCATELLI: V3 = [11527, 2408, -12986];
const move = (p: readonly P2[]): P2[] => p.map(([x, z]) => [x + 13, z + 6]);

const locatelli: Model = {
  id: "drei-zinnen-hut",
  marks: [2],
  at: LOCATELLI,
  far: 1300,
  build(kit) {
    const main = move([
      [-20.3, -16.5],
      [-26.6, -2.2],
      [-5.2, 7.3],
      [1.2, -6.7],
    ]) as unknown as Four;
    const stone = "limestone";
    gabled(kit, main, {
      from: -8,
      eaves: 9.4,
      rise: 6.6,
      wall: stone,
      roof: "roof",
      trim: "planks",
    });
    windows(kit, main, [...shuttered(1), ...shuttered(4), ...shuttered(7)]);
    // A higher house with a hipped roof stands across it at the end that looks to the towers.
    const head = move([
      [-7.6, -10.8],
      [-13.4, 2.6],
      [-3.6, 7.2],
      [2.4, -6.3],
    ]);
    hipped(kit, inset(head, -0.5), {
      from: -8,
      eaves: 11.6,
      rise: 5.6,
      deep: 4.6,
      wall: stone,
      roof: "roof",
      trim: "planks",
    });
    windows(kit, inset(head, -0.5), [
      ...shuttered(1),
      ...shuttered(4),
      ...shuttered(7),
      { y: 9.6, w: 0.8, h: 1.1, bay: 2.7, flat: true },
    ]);
    tower(kit, {
      x: main[2][0] + 0.6,
      z: main[2][1] - 0.6,
      r: 1.7,
      from: -8,
      to: 12.4,
      wall: stone,
      roof: 4.6,
      cover: "roof",
      slits: [2, 6, 9.8],
      sides: 12,
    });
    for (const [x, z] of [
      [-2, -9],
      [-9, -5],
    ] as const)
      kit.near(stone).box([x, 15, z], [1.1, 5, 1.1]);
    const terrace = move([
      [-31, 2],
      [-22, 14],
      [2, 23],
      [14, 6],
      [6, -8],
    ]);
    kit.both("graniteGrey").walls(terrace, { from: -12, to: -0.2 });
    for (let i = 0; i < 9; i++)
      kit
        .near("planks")
        .box([terrace[1]![0] + 6 + i * 2.4, 0.5, terrace[1]![1] - 4 + i * 0.7], [1.6, 0.8, 1.9]);
    const [fx, fz] = terrace[2]!;
    kit.near("lineWhite").line(
      [
        [fx - 2, -0.2, fz - 3],
        [fx - 2, 9, fz - 3],
      ],
      0.06,
    );
    kit.near("red").facing(
      [
        [fx - 2, 8.9, fz - 3],
        [fx, 8.8, fz - 3.6],
        [fx, 7.6, fz - 3.6],
        [fx - 2, 7.7, fz - 3],
      ],
      [0.3, 0, 1],
    );
  },
};

const auronzo: Model = {
  id: "auronzo-hut",
  marks: [3],
  at: [10425, 2311, -10239],
  far: 1300,
  build(kit) {
    const base: P2[] = [
      [10.3, -14.8],
      [-16, -8.6],
      [-10.6, 14.1],
      [15.7, 7.9],
    ];
    const main: Four = [
      [-10.3, -4],
      [-7.5, 7.9],
      [14.4, 2.7],
      [11.6, -9.1],
    ];
    kit.both("limestone").walls(base, { from: -9, to: 3.6 });
    windows(kit, base, [{ y: 0.8, w: 1.9, h: 1.7, bay: 2.8, flat: true, frame: "planks" }]);
    kit.near("planks").walls(inset(base, -0.2), { from: 3.3, to: 3.8, bottom: true });
    gabled(kit, main, {
      from: 3,
      eaves: 11.4,
      rise: 4.6,
      wall: "marble",
      roof: "steelRed",
      trim: "planks",
    });
    windows(kit, main, [...shuttered(4.6), ...shuttered(7), ...shuttered(9.3)]);
    for (const x of [-3, 5]) kit.near("limestone").box([x, 15.6, -x * 0.24 - 0.5], [1.2, 3.4, 1.2]);
    const ring = [...base, base[0]!].map(([x, z]): V3 => [x, 4.7, z]);
    kit.near("lineBrown").line(ring, 0.05);
    kit.near("lineBrown").line(
      ring.map(([x, , z]): V3 => [x, 4.25, z]),
      0.04,
    );
  },
};

export const HOUSES: readonly Model[] = [campanile, locatelli, auronzo];
