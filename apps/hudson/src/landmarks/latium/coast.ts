/** From the sea to the walls of Rome: the harbour town, the airport, the white cube of EUR, St Paul's, the stadium. */
import type { V3 } from "@vektor/shell";
import { inset, placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type Outline, type P2, rect } from "../kit/shape";
import { column, figure, hall, turned, windows } from "../venice/parts";

/** Six rows of nine arches on each side, all of the same size, in a cube of travertine. */
const civilta: Model = {
  id: "palazzo-della-civilta",
  marks: [18],
  at: [7076.1, 42, 365.8],
  bearing: 20.8,
  far: 1500,
  build(kit) {
    const [side, foot, storey, bays] = [51.4, 5, 8.7, 9];
    const top = foot + storey * 6;
    const bay = (side - 3) / bays;
    kit.both("floodStoneMid").walls(rect(0, 0, 76, 76), { from: -12, to: 1 });
    for (let i = 0; i < 9; i++)
      kit
        .near("floodRingMarble")
        .walls(rect(0, 0, 66 - i * 1.3, 66 - i * 1.3), { from: 1 + i * 0.45, to: 1.45 + i * 0.45 });
    kit.far("floodRingMarble").walls(rect(0, 0, 60, 60), { from: 1, to: foot });
    // The rooms stand back behind the galleries.
    kit
      .near("curtainDark")
      .walls(rect(0, 0, side - 9, side - 9), { from: foot, to: top, bay: bay, storey, top: false });
    for (let i = 0; i <= 6; i++)
      kit
        .near("floodRingMarble")
        .box([0, foot + i * storey - 0.35, 0], [side - 2.4, 0.7, side - 2.4], true);
    kit.both("floodRingMarble").walls(rect(0, 0, side, side), { from: top, to: top + 7.6 });
    kit
      .near("floodRingDim")
      .walls(rect(0, 0, side - 3, side - 3), { from: top + 7.6, to: top + 7.7 });
    kit.near("floodRingMarble").box([0, top + 8.6, 0], [22, 2.4, 22]);
    kit.far("floodRingMarble").walls(rect(0, 0, side, side), { from: foot, to: top, top: false });
    const holes = (steps: number, w: number): P2[][] =>
      Array.from({ length: 54 }, (_, i) => {
        const [x, y] = [((i % 9) - 4) * bay, foot + Math.floor(i / 9) * storey];
        return arch(x, y + 0.02, w, y + 5.3, y + 5.3 + w / 2, steps);
      });
    const outline: P2[] = [
      [-side / 2, foot - 0.4],
      [side / 2, foot - 0.4],
      [side / 2, top],
      [-side / 2, top],
    ];
    for (let k = 0; k < 4; k++) {
      const yaw = (k * Math.PI) / 2;
      placed(kit.near("floodRingMarble"), [0, 0, 0], yaw, (s) =>
        s.plate(outline, holes(4, 3.9), [0, 0, -side / 2 + 0.7], [1, 0, 0], [0, 1, 0], 1.4),
      );
      placed(kit.far("glass"), [0, 0, 0], yaw, (s) => {
        for (const hole of holes(1, 3.8))
          s.facing(
            hole.map(([x, y]): V3 => [x, y, -side / 2 - 0.15]),
            [0, 0, -1],
          );
      });
      // The line of poets, artists, heroes along the top.
      placed(kit.near("floodRingDim"), [0, 0, 0], yaw, (s) => {
        for (let r = 0; r < 3; r++)
          for (let i = 0; i < 26; i++)
            s.box(
              [(i - 12.5) * 1.5 + (i % 3) * 0.12, top + 5.4 - r * 1.7, -side / 2 - 0.02],
              [1, 0.95, 0.1],
            );
      });
      placed(kit.near("floodRingMarble"), [0, 0, 0], yaw, (s) => {
        for (const x of [-29, 29]) {
          s.box([x, 3, -31], [4.4, 5, 7]);
          figure(s, [x, 5.4, -32], 5);
          s.box([x, 6.6, -30], [1.6, 2.6, 4]);
        }
        for (let i = 0; i < 6; i++) figure(s, [(i - 2.5) * bay, foot, -side / 2 - 0.9], 3.4);
      });
    }
    kit.solid([0, -5, 0], [0, top + 8, 0], side);
  },
};

const PAUL: V3 = [8031.6, 17.5, -2075.6];
const PAUL_TURN = 10.9;
/** From the map to its axes: x along the nave from the river to the apse. */
const paulAt = (points: Outline): P2[] => turned(points, PAUL_TURN, [-PAUL[0], -PAUL[2]]);
const stPaul: Model = {
  id: "st-paul-outside-the-walls",
  marks: [19],
  at: PAUL,
  bearing: PAUL_TURN,
  far: 1400,
  build(kit) {
    const low = paulAt([
      [7969.1, -2109.1],
      [7959.6, -2060.6],
      [7957.4, -2049.4],
      [8048, -2032.5],
      [8077.2, -2026],
      [8093.5, -2027.4],
      [8105.9, -2095.6],
      [8096, -2113.5],
      [8064.8, -2119.4],
      [7972, -2121.8],
    ]);
    const mid = low.reduce((sum, p) => sum + p[1], 0) / low.length;
    const quarter = Math.PI / 2;
    // Two aisles on each side, one lower than the other; the nave above them; the transept across.
    for (const [w, eaves, rise] of [
      [66, 11, 3],
      [48, 17, 3],
    ] as const)
      hall(kit, [-11, 0, mid], quarter, { wide: w, long: 104, eaves, rise, wall: "floodCream" });
    hall(kit, [-8, 0, mid], quarter, {
      wide: 26.5,
      long: 112,
      eaves: 27,
      rise: 5.6,
      wall: "floodStone",
      trim: "floodRingMarble",
    });
    hall(kit, [54, 0, mid], 0, {
      wide: 25,
      long: 72,
      eaves: 27,
      rise: 5.6,
      wall: "floodStone",
      trim: "floodRingMarble",
    });
    for (const side of [-1, 1]) {
      const z = mid + side * 13.25;
      const [p, q]: [P2, P2] = [
        [side * 50 - 8, z],
        [side * -50 - 8, z],
      ];
      const row = { n: 21, long: 100, wide: 2.4, foot: 1.4, spring: 4.6, top: 5.8 };
      windows(kit, p, q, 19.6, "floodRingMarble", row);
      const wall = { n: 5, long: 24, wide: 2.6, foot: 0, spring: 5, top: 6.3 };
      windows(
        kit,
        [54 + side * 12, mid + side * 36],
        [54 - side * 12, mid + side * 36],
        16,
        "floodRingMarble",
        wall,
      );
    }
    // The apse, and behind it the bell tower: a square, an eight-sided storey, a round temple.
    kit.both("floodStone").lathe(
      [66, -3, mid],
      [
        [0, 14],
        [25, 14],
      ],
      20,
      [-quarter, quarter],
    );
    kit.both("clayRoof").lathe(
      [66, 22, mid],
      [
        [0, 14.6],
        [6, 0.1],
      ],
      20,
      [-quarter, quarter],
    );
    const [tx, tz] = paulAt([[8105.6, -2058]])[0]!;
    const tower = kit.both("floodRingMarble");
    for (const [from, to, w] of [
      [-3, 12, 12.6],
      [12, 27, 11.6],
      [27, 40, 10.8],
    ] as const) {
      tower.walls(rect(tx, tz, w, w), { from, to });
      tower.walls(rect(tx, tz, w + 1.2, w + 1.2), { from: to - 0.8, to, bottom: true });
      for (let k = 0; k < 4; k++)
        placed(kit.near("black"), [tx, 0, tz], k * quarter, (s) => {
          for (const x of from > 20 ? [-2.6, 2.6] : [0])
            s.facing(
              arch(x, to - 9, 2.4, to - 4.4, to - 3.2, 4).map(([u, y]): V3 => [
                u,
                y,
                -w / 2 - 0.05,
              ]),
              [0, 0, -1],
            );
        });
    }
    tower.walls(circle(tx, tz, 4.9, 8, Math.PI / 8), { from: 40, to: 51 });
    tower.walls(circle(tx, tz, 5.6, 8, Math.PI / 8), { from: 50.2, to: 51, bottom: true });
    for (let i = 0; i < 8; i++)
      placed(kit.near("black"), [tx, 0, tz], (i * Math.PI) / 4, (s) =>
        s.facing(
          arch(0, 42.2, 1.8, 47, 47.9, 3).map(([u, y]): V3 => [u, y, -4.6]),
          [0, 0, -1],
        ),
      );
    tower.lathe(
      [tx, 51, tz],
      [
        [0, 2.4],
        [8, 2.4],
      ],
      12,
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      column(
        kit.near("floodRingMarble"),
        [tx + Math.cos(a) * 3.6, 51, tz + Math.sin(a) * 3.6],
        7.4,
        0.42,
        6,
      );
    }
    tower.lathe(
      [tx, 58.4, tz],
      [
        [0, 4.4],
        [0.9, 4.4],
        [1, 3.8],
        [3.4, 3.2],
        [5, 1.7],
        [5.7, 0.4],
        [8, 0.06],
      ],
      14,
    );
    kit.solid([tx, 0, tz], [tx, 64, tz], 11);
    // Gold mosaics over the porch, and the court of a hundred and fifty columns with palms and the saint.
    kit.near("mosaic").box([-64.6, 24.6, mid], [0.5, 9.4, 22]);
    kit.near("mosaic").walls(
      [
        [-64.85, mid - 11],
        [-64.6, mid - 11],
        [-64.6, mid + 11],
        [-64.85, mid + 11],
      ],
      {
        from: 29,
        to: 31.6,
        into: [
          [-64.85, mid - 0.4],
          [-64.6, mid - 0.4],
          [-64.6, mid + 0.4],
          [-64.85, mid + 0.4],
        ],
      },
    );
    const [w, d, x0] = [68, 72, -101];
    for (const [cx, cz, lx, lz] of [
      [x0 + w / 2 - 5.5, mid, 11, d],
      [x0 - w / 2 + 5, mid, 10, d],
      [x0, mid - d / 2 + 5, w, 10],
      [x0, mid + d / 2 - 5, w, 10],
    ] as const) {
      kit.both("clayRoof").walls(rect(cx, cz, lx + 0.8, lz + 0.8), {
        from: 11.8,
        to: 14,
        into: lx < lz ? rect(cx, cz, 0.5, lz - 9) : rect(cx, cz, lx - 9, 0.5),
      });
      kit.both("floodRingMarble").box([cx, 11, cz], [lx, 1.7, lz]);
      kit.far("floodStoneMid").box([cx, 5, cz], [lx - 3, 11, lz - 3]);
      const long = Math.max(lx, lz);
      const n = Math.round(long / 4.6);
      for (let i = 0; i <= n; i++)
        for (const e of [-1, 1]) {
          const t = (i / n - 0.5) * (long - 1.6);
          const p: V3 =
            lx < lz
              ? [cx + e * (lx / 2 - 0.9), 0.2, cz + t]
              : [cx + t, 0.2, cz + e * (lz / 2 - 0.9)];
          column(kit.near("floodRingMarble"), p, 10, 0.55, 6);
        }
    }
    kit.both("lawn").box([x0, 0.1, mid], [45, 0.5, 50]);
    kit.near("floodStoneMid").box([x0, 0.2, mid], [46, 0.5, 5]);
    kit.near("floodStoneMid").box([x0, 0.21, mid], [5, 0.5, 51]);
    kit.near("floodRingMarble").box([x0, 2.4, mid], [3, 4, 3]);
    figure(kit.near("floodRingMarble"), [x0, 4.4, mid], 6);
    for (const px of [-13, 13]) for (const pz of [-15, 15]) palm(kit, [x0 + px, 0.3, mid + pz], 14);
    kit.solid([-60, 14, mid], [66, 14, mid], 27, 30);
  },
};

function palm(kit: Kit, [x, y, z]: V3, high: number): void {
  kit.near("wood").lathe(
    [x, y, z],
    [
      [0, 0.4],
      [high, 0.28],
    ],
    6,
  );
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const r = 2.6 + (i % 3) * 0.5;
    kit.near("lawn").bars(
      [
        [x, y + high, z],
        [x + Math.cos(a) * r * 0.6, y + high + 1.2 - (i % 3) * 0.5, z + Math.sin(a) * r * 0.6],
        [x + Math.cos(a) * r, y + high - 0.8 - (i % 3) * 0.7, z + Math.sin(a) * r],
      ],
      0.7,
      0.08,
    );
  }
}

const oval = (a: number, b: number, y: number, n: number): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = ((n - (i % n)) / n) * Math.PI * 2;
    return [Math.cos(t) * a, y, Math.sin(t) * b];
  });
/** A white ring of cloth on a triangular girder, held by masts around the old bowl. */
const olimpico: Model = {
  id: "stadio-olimpico",
  marks: [20],
  at: [6202, 20, -10432],
  bearing: 7,
  far: 2000,
  build(kit) {
    for (const [level, n] of [
      ["near", 96],
      ["far", 40],
    ] as const) {
      // Seats in two tiers, the wall outside, the roof from above and from below.
      const seats = (rows: V3[][], stuff: "seatBlue" | "floodStoneMid" | "floodSteelWhite") =>
        void kit[level](stuff).grid(rows);
      seats([oval(52, 92, 1.5, n), oval(80, 118, 9, n)].toReversed(), "seatBlue");
      seats([oval(82, 120, 11, n), oval(112, 143, 23, n)].toReversed(), "seatBlue");
      seats([oval(80, 118, 9, n), oval(82, 120, 11, n)].toReversed(), "floodStoneMid");
      seats([oval(118, 147, -8, n), oval(112, 143, 23, n)], "floodStoneMid");
      const roof = [
        oval(72, 104, 27.5, n),
        oval(78, 111, 28.6, n),
        oval(98, 131, 30.4, n),
        oval(119, 149, 32.6, n),
        oval(122.5, 152.5, 30, n),
        oval(117, 147, 27.6, n),
      ];
      seats(roof.toReversed(), "floodSteelWhite");
      if (level === "near")
        seats([oval(72, 104, 27.3, n), oval(116, 146, 28.4, n)], "floodSteelWhite");
    }
    const n = 78;
    const [inner, over, outer] = [
      oval(72, 104, 27.7, n),
      oval(98, 131, 30.7, n),
      oval(119, 149, 32.9, n),
    ];
    for (let i = 0; i < n; i++)
      kit.near("lineGrey").line([inner[i]!, over[i]!, outer[i]!], 0.16, i % 2 ? 6 : 12);
    const foot = oval(124, 153, -6, 24);
    const head = oval(120, 150, 29, 24);
    for (let i = 0; i < 24; i++) {
      kit.both("steelWhite").bar(foot[i]!, head[i]!, 1.3);
      kit.near("lineWhite").line([foot[i]!, head[i + 1]!], 0.2, 0);
    }
    // Ways between the blocks of seats.
    const [a, b, c, d] = [
      oval(52, 92, 1.8, 28),
      oval(80, 118, 9.3, 28),
      oval(82, 120, 11.3, 28),
      oval(112, 143, 23.3, 28),
    ];
    for (let i = 0; i < 28; i++) {
      kit.near("floodStoneMid").bar(a[i]!, b[i]!, 1.4, 0.3);
      kit.near("floodStoneMid").bar(c[i]!, d[i]!, 1.4, 0.3);
    }
    const flat = (x: number, z: number): P2[] =>
      oval(x, z, 0, 48)
        .slice(0, 48)
        .map((p): P2 => [p[0], p[2]]);
    kit.both("clay").flat(flat(53, 93), 1.3);
    kit.both("turf").flat(rect(0, 0, 68, 112), 1.42);
    for (let i = 0; i < 6; i++) kit.near("turfDark").flat(rect(0, -47.5 + i * 19, 68, 9.3), 1.47);
    for (const [x, z, w, l] of [
      [0, 52.5, 68, 0.3],
      [0, -52.5, 68, 0.3],
      [34, 0, 0.3, 105],
      [-34, 0, 0.3, 105],
      [0, 0, 68, 0.3],
    ] as const)
      kit.near("white").flat(rect(x, z, w, l), 1.53);
    for (const lane of [0, 1.8, 3.6, 5.4, 7.2]) {
      const ring = oval(51.5 - lane, 91.5 - lane, 1.5, 48);
      kit.near("lineWhite").line(ring, 0.06, 2);
    }
    for (let i = 0; i < 24; i += 2) {
      const [p, q] = [foot[i]!, foot[i + 2]!];
      kit.solid([p[0] * 0.9, 13, p[2] * 0.9], [q[0] * 0.9, 13, q[2] * 0.9], 30, 38);
    }
  },
};

/** The brick shell of the main temple over the forum, and the theatre with its half circle of steps. */
const OSTIA: V3 = [-7480, 3.5, 9420];
const ostia: Model = {
  id: "ostia-antica",
  marks: [21, 22],
  at: OSTIA,
  far: 1000,
  build(kit) {
    const theatre: V3 = [-7352 - OSTIA[0], 0, 9334 - OSTIA[2]];
    const turn = (30 * Math.PI) / 180;
    const half: P2 = [0, Math.PI];
    placed(kit.both("floodStoneMid"), theatre, turn, (s) => {
      // Each step for itself, so that the edges stay hard.
      for (let i = 0; i < 16; i++) {
        const [y, r] = [0.8 + i * 0.68, 12 + i * 1.5];
        for (const step of [
          [
            [y, r + 1.5],
            [y, r],
          ],
          [
            [y, r],
            [y - 0.68, r],
          ],
        ] as P2[][])
          s.lathe([0, 0, 0], step, 24, half);
      }
      s.flat(
        circle(0, 0, 12, 24).filter(([, z]) => z >= -0.01),
        0.4,
      );
    });
    placed(kit.both("floodBrick"), theatre, turn, (s) => {
      s.lathe(
        [0, -3, 0],
        [
          [0, 37],
          [9.5, 37],
          [9.6, 36.1],
        ],
        28,
        half,
      );
      for (const x of [-24.5, 24.5]) s.box([x, 4, -0.4], [25, 13, 1.2]);
      // Stage: a low wall with niches; behind it the columns with stone masks.
      s.box([0, 0.6, -5], [34, 2.4, 1.4]);
      s.box([0, 0.5, -11], [40, 1.6, 9]);
    });
    placed(kit.near("floodBrickDim"), theatre, turn, (s) => {
      for (let i = 0; i < 21; i++) {
        const a = ((i + 0.5) / 21) * Math.PI;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        s.facing(
          arch(0, 0, 3.2, 3.4, 5, 3).map(([u, y]): V3 => [c * 37.1 - d * u, y, d * 37.1 + c * u]),
          [c, 0, d],
        );
      }
    });
    placed(kit.near("floodRingMarble"), theatre, turn, (s) => {
      for (const x of [-15, -11, -7, 7, 11, 15]) column(s, [x, 1.2, -13], 6, 0.42, 7);
      for (const k of [0.25, 0.5, 0.75])
        s.box([Math.cos(k * Math.PI) * 14, 1.2, Math.sin(k * Math.PI) * 14], [0.8, 0.5, 0.8]);
    });
    const temple: V3 = [-7630.5 - OSTIA[0], 0, 9498.8 - OSTIA[2]];
    placed(kit.both("floodBrick"), temple, (31 * Math.PI) / 180, (s) => {
      s.box([0, 1, -3], [15.6, 7, 25]);
      s.box([0, 11.5, 7.2], [13.6, 14, 1.6]);
      for (const x of [-6.1, 6.1]) s.box([x, 11.5, 0], [1.6, 14, 15.8]);
      for (const x of [-4.6, 4.6]) s.box([x, 11, -7.4], [4.4, 13, 1.4]);
      s.box([0, 16.5, -7.4], [13.6, 3, 1.4]);
      for (const x of [-5.4, 0.8, 5.8]) s.box([x, 18.9, 7.2], [2.2, 1.4, 1.5]);
    });
    placed(kit.both("floodStoneMid"), temple, (31 * Math.PI) / 180, (s) => {
      for (let i = 0; i < 12; i++) s.box([0, 4 - i * 0.36, -15.8 - i * 0.55], [11, 0.4, 0.8]);
      s.box([0, 1, -19], [11, 3, 6]);
    });
    placed(kit.near("black"), temple, (31 * Math.PI) / 180, (s) => {
      for (const k of [-1, 1]) for (const z of [-4, 0, 4]) s.box([k * 6.93, 8.4, z], [0.1, 3, 2]);
    });
  },
};

const onApron = (o: Outline): P2[] => o.map(([x, z]) => [x - AIRPORT[0], z - AIRPORT[2]]);
/** The two long piers of glass, and the tower that watches over them. */
const AIRPORT: V3 = [-10880, 2.5, 4820];
const fiumicino: Model = {
  id: "fiumicino",
  marks: [23],
  at: AIRPORT,
  far: 2200,
  build(kit) {
    const piers = [
      onApron([
        [-11030.4, 4666.8],
        [-11052.4, 4674.4],
        [-11091.7, 4640],
        [-11102, 4652],
        [-11073.3, 4681.6],
        [-10970, 4957.5],
        [-10913.7, 4930.1],
        [-10933.7, 4873],
      ]),
      onApron([
        [-10705.7, 4803.7],
        [-10718.5, 4785.8],
        [-10888.6, 4903.6],
        [-10890.5, 4932.3],
        [-10874, 4957],
        [-10686.6, 4840],
      ]),
    ];
    for (const o of piers) {
      kit.both("concrete").walls(o, { from: -5, to: 5, top: false });
      kit.both("curtainBlue").walls(o, { from: 5, to: 15, bay: 3, storey: 5, top: false });
      const wide = inset(o, -4);
      kit.both("floodSteelWhite").walls(wide, { from: 15, to: 16.2, bottom: true, top: false });
      kit.both("floodSteelWhite").walls(wide, { from: 16.2, to: 19, into: inset(o, 7) });
      kit.near("vaultGlass").walls(inset(o, 8.5), { from: 19, to: 19.7 });
    }
    // Bridges to the aircraft.
    const bridges: [P2, P2][] = [
      [
        [-11054, 4732],
        [-11095, 4745],
      ],
      [
        [-11039, 4773],
        [-11080, 4788],
      ],
      [
        [-11024, 4813],
        [-11065, 4826],
      ],
      [
        [-11009, 4854],
        [-11050, 4867],
      ],
      [
        [-10993, 4894],
        [-11035, 4908],
      ],
      [
        [-10948, 4833],
        [-10907, 4817],
      ],
      [
        [-10934, 4873],
        [-10891, 4856],
      ],
      [
        [-10847, 4953],
        [-10838, 4964],
      ],
      [
        [-10767, 4895],
        [-10758, 4906],
      ],
    ];
    for (const [a, b] of bridges) {
      const [p, q] = onApron([a, b]) as [P2, P2];
      kit.near("steelWhite").bar([p[0], 7, p[1]], [q[0], 6, q[1]], 4, 3.4, true);
      kit.near("steelGrey").bar([q[0], -3, q[1]], [q[0], 6, q[1]], 1.4);
    }
    const [x, z] = onApron([[-10190, 4560]])[0]!;
    kit.both("concrete").lathe(
      [x, -5, z],
      [
        [0, 5],
        [6, 4],
        [50, 3.6],
        [54, 7],
      ],
      20,
    );
    kit.both("glass").lathe(
      [x, 49, z],
      [
        [0, 6.4],
        [4.4, 7.8],
      ],
      20,
    );
    kit.both("steelWhite").lathe(
      [x, 48.6, z],
      [
        [0, 6.8],
        [0.1, 8],
        [0.8, 8],
        [0.9, 6.4],
      ],
      20,
    );
    kit.both("steelWhite").lathe(
      [x, 53.4, z],
      [
        [0, 8],
        [0.9, 8],
        [1.8, 3],
        [4.6, 2.6],
        [4.8, 0.1],
      ],
      20,
    );
    kit.near("lineRed").line(
      [
        [x, 58, z],
        [x, 66, z],
      ],
      0.12,
    );
    kit.solid([x, 0, z], [x, 58, z], 14);
  },
};

export const COAST: readonly Model[] = [civilta, stPaul, olimpico, ostia, fiumicino];
