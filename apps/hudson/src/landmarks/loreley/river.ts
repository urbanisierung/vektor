/** The rock of the Loreley, the towns' churches, and the monument over Rüdesheim with its cable car. */
import type { V3 } from "@vektor/shell";
import { crown, gabled, hipped, tower, windows } from "../allgaeu/parts";
import { belltower } from "../como/parts";
import { block, inset, placed } from "../karlsruhe/parts";
import { cliff } from "../kit/cliff";
import type { Model } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { ropeway } from "../montblanc/ropes";
import { figure } from "../venice/parts";
import { DEEP, flag, hall } from "./fort";

const ROCK: V3 = [-700, 115, -1150];
const loreley: Model = {
  id: "loreley",
  at: ROCK,
  far: 3600,
  build(kit) {
    cliff(kit, ROCK, {
      stations: [
        { wall: [-250, -965], foot: 12, lip: 92, back: [-270, -1130] },
        { wall: [-400, -950], foot: 8, lip: 110, back: [-420, -1130] },
        { wall: [-540, -945], foot: 4, lip: 118, back: [-560, -1130] },
        { wall: [-670, -965], foot: 3, lip: 121, back: [-630, -1130] },
        { wall: [-780, -1010], foot: 2, lip: 120, back: [-660, -1150] },
        { wall: [-845, -1100], foot: 2, lip: 118, back: [-670, -1180] },
        { wall: [-860, -1230], foot: 2, lip: 113, back: [-680, -1250] },
        { wall: [-850, -1380], foot: 4, lip: 106, back: [-660, -1390] },
        { wall: [-835, -1520], foot: 6, lip: 98, back: [-640, -1540] },
        { wall: [-810, -1680], foot: 8, lip: 92, back: [-620, -1700] },
      ],
      stuff: "slateWall",
      meadow: "lawn",
      seed: 77,
      rough: 22,
      shrubs: 0.47,
      ribs: 11,
    });
    // The look-out over the edge, with its rail and flags.
    const [x, y, z] = [-742 - ROCK[0], 121 - ROCK[1], -1075 - ROCK[2]];
    const plan = circle(x, z, 13, 14);
    kit.both("dryStone").walls(plan, { from: y - 14, to: y + 0.4 });
    for (let i = 0; i < 14; i++) {
      const [a, b] = [plan[i]!, plan[(i + 1) % 14]!];
      for (const h of [1, 1.5])
        kit.near("lineGrey").line(
          [
            [a[0], y + h, a[1]],
            [b[0], y + h, b[1]],
          ],
          0.05,
        );
      kit.near("lineGrey").line(
        [
          [a[0], y, a[1]],
          [a[0], y + 1.5, a[1]],
        ],
        0.06,
      );
    }
    flag(kit, [x, y, z], 11, ["black", "red", "gold"]);
    flag(kit, [x + 7, y, z - 3], 11, ["white", "red"]);
  },
};

/** The girl on the pier, combing her hair. */
const STATUE: V3 = [-935, 0, -1862];
const statue: Model = {
  id: "loreley-figure",
  at: STATUE,
  far: 900,
  build(kit) {
    const pier: P2[] = [
      [-3, -26],
      [3, -26],
      [7, 20],
      [-5, 24],
    ];
    kit.both("dryStone").walls(inset(pier, -2), { from: -5, to: 1.8, into: pier });
    kit.both("rockSlate").lathe(
      [0, 1.6, -20],
      [
        [0, 2.4],
        [1.6, 1.7],
        [2.6, 0.9],
        [2.7, 0.05],
      ],
      8,
    );
    figure(kit.both("bronzeDark"), [0, 3.8, -20], 2.6);
    kit.near("bronzeDark").bar([0, 4.4, -20], [1.6, 3.4, -20.6], 0.5);
  },
};

const OBERWESEL: V3 = [-688, 22, 2866];
const oberwesel: Model = {
  id: "oberwesel",
  marks: [10],
  at: OBERWESEL,
  far: 2400,
  build(kit) {
    // Long and high without a transept, red as it was painted in the Middle Ages. The choir looks north-east.
    const [u, v]: [P2, P2] = [
      [0.777, -0.629],
      [0.629, 0.777],
    ];
    const p = (a: number, b: number): P2 => [u[0] * a + v[0] * b, u[1] * a + v[1] * b];
    gabled(kit, [p(-20, -6.5), p(-20, 6.5), p(18, 6.5), p(18, -6.5)], {
      from: -12,
      eaves: 21,
      rise: 11,
      wall: "ligRed",
      roof: "slate",
    });
    for (const k of [-1, 1]) {
      const aisle = [p(-20, 6.5 * k), p(-20, 12 * k), p(8, 12 * k), p(8, 6.5 * k)];
      kit.both("ligRed").walls(aisle, { from: -12, to: 11 });
      kit.both("slate").walls(inset(aisle, -0.5), { from: 11, to: 14.5, into: inset(aisle, 2.4) });
      for (let a = -18; a <= 16; a += 5.6) {
        const [q, r] = [p(a, (a > 8 ? 7.4 : 12.9) * k), p(a, 6.6 * k)];
        kit.both("ligRed").bar([q[0], -6, q[1]], [q[0], a > 8 ? 19 : 10, q[1]], 1.1, 1.6);
        if (a <= 8) kit.near("ligRed").bar([q[0], 10, q[1]], [r[0], 17, r[1]], 0.7, 1);
      }
    }
    const choir = [p(18, -6.5), p(23, -5), p(26, 0), p(23, 5), p(18, 6.5)];
    kit.both("ligRed").walls(choir, { from: -12, to: 21, top: false });
    kit
      .both("slate")
      .walls(inset(choir, -0.5), { from: 21, to: 31, into: choir.map((): P2 => p(18, 0)) });
    windows(kit, choir, [{ y: 5, w: 1.7, h: 13, bay: 5, frame: "marble", pane: "leadedBlue" }]);
    for (const k of [-1, 1]) {
      const side = k > 0 ? [p(18, 6.5), p(-20, 6.5)] : [p(-20, -6.5), p(18, -6.5)];
      windows(
        kit,
        [...side, p(0, 0)],
        [{ y: 13.6, w: 1.5, h: 5.6, bay: 5.6, frame: "marble", pane: "leadedBlue" }],
        { only: [0] },
      );
    }
    const [tx, tz] = p(-24, 0);
    const yaw = 0.68;
    placed(kit.both("ligRed"), [tx, 0, tz], yaw, (s) =>
      s.walls(rect(0, 0, 10, 10), { from: -12, to: 34 }),
    );
    for (const y of [12, 23, 33.6])
      placed(kit.near("marble"), [tx, y, tz], yaw, (s) => s.box([0, 0, 0], [10.6, 0.6, 10.6]));
    windows(kit, block(tx, tz, 10, 10, -yaw), [
      { y: 25, w: 1.4, h: 5.6, bay: 3.6, frame: "marble", pane: "black" },
    ]);
    kit.both("ligRed").walls(circle(tx, tz, 4.3, 8, yaw), { from: 34, to: 42 });
    kit
      .both("slate")
      .walls(circle(tx, tz, 4.7, 8, yaw), { from: 42, to: 66, into: circle(tx, tz, 0.15, 8, yaw) });
    for (let i = 0; i < 4; i++) {
      const a = yaw + Math.PI / 4 + (i * Math.PI) / 2;
      kit.both("slate").lathe(
        [tx + Math.cos(a) * 5.8, 34, tz + Math.sin(a) * 5.8],
        [
          [0, 1.3],
          [5, 0.05],
        ],
        6,
      );
    }
    kit.solid([-16, 12, 12], [16, 12, -12], 24, 46, 3);
    kit.solid([tx, 0, tz], [tx, 58, tz], 9, 9, 3);

    // Towers of the town wall that still stand along the river.
    for (const [x, z, r, to, head] of [
      [-1317, 1963, 4.6, 26, true],
      [-1290, 2021, 3.2, 17, false],
      [-1080, 2270, 3, 16, false],
      [-800, 2560, 3, 15, false],
    ] as const) {
      const [lx, lz] = [x - OBERWESEL[0], z - OBERWESEL[2]];
      const base = -OBERWESEL[1];
      tower(kit, {
        x: lx,
        z: lz,
        r,
        from: base - 3,
        to: base + to,
        wall: "castleStone",
        head: [0.5, 2.6],
        battlements: true,
        slits: [base + 8, base + to - 6],
      });
      // The Ox Tower wears a second, slender one.
      if (head)
        tower(kit, {
          x: lx,
          z: lz,
          r: 2.4,
          from: base + to,
          to: base + to + 11,
          wall: "castleStone",
          head: [0.4, 1.8],
          battlements: true,
          slits: [base + to + 5],
          sides: 8,
        });
      kit.solid([lx, base, lz], [lx, base + to, lz], r * 1.8, r * 1.8, 3);
    }
  },
};

const BOPPARD: V3 = [-10598, 12, -11363];
const boppard: Model = {
  id: "boppard",
  marks: [15],
  at: BOPPARD,
  far: 2400,
  build(kit) {
    const white = "marble" as const;
    gabled(
      kit,
      [
        [-22, -5],
        [-22, 5],
        [17, 5],
        [17, -5],
      ],
      { from: -8, eaves: 17, rise: 7, wall: white, roof: "slate" },
    );
    for (const k of [-1, 1]) {
      const aisle: P2[] = [
        [-21, 5 * k],
        [-21, 10 * k],
        [10, 10 * k],
        [10, 5 * k],
      ];
      kit.both(white).walls(aisle, { from: -8, to: 9 });
      kit.both("slate").walls(inset(aisle, -0.5), { from: 9, to: 12.5, into: inset(aisle, 2.2) });
      windows(kit, aisle, [{ y: 3, w: 1.1, h: 3.4, bay: 4.4, frame: "ligRose", pane: "glass" }]);
    }
    const choir: P2[] = [
      [17, -5],
      [23.5, -4],
      [27, 0],
      [23.5, 4],
      [17, 5],
    ];
    kit.both(white).walls(choir, { from: -8, to: 15, top: false });
    kit
      .both("slate")
      .walls(inset(choir, -0.5), { from: 15, to: 21, into: choir.map((): P2 => [17, 0]) });
    windows(kit, choir, [{ y: 8, w: 1.2, h: 4, bay: 4, frame: "ligRose", pane: "glass" }]);
    // Two towers beside the choir, joined by a small bridge under the roof.
    for (const z of [-8, 8]) {
      belltower(kit, 13.5, z, {
        side: 6.6,
        foot: -8,
        shaft: 27,
        belfry: 33,
        wall: white,
        trim: "ligRose",
        cap: 17,
        kind: "spire",
        cover: "slate",
      });
      kit.solid([13.5, 0, z], [13.5, 42, z], 6, 6, 3);
    }
    kit.both("slate").bar([13.5, 25, -5], [13.5, 25, 5], 2, 2.6);
    kit.solid([-22, 8, 0], [24, 8, 0], 20, 28, 3);
  },
};

const MONUMENT: V3 = [11400, 229, 16533];
const niederwald: Model = {
  id: "niederwald",
  marks: [8],
  at: MONUMENT,
  // Germania looks down to the river.
  bearing: 152,
  far: 2200,
  build(kit) {
    const stone = "castleStone" as const;
    kit.both(stone).walls(rect(0, 4, 46, 34), { from: -26, to: -2 });
    for (let i = 0; i < 10; i++)
      kit.near("limestone").box([0, -2.2 + i * 0.5, -10 + i * 0.8], [22 - i * 0.6, 0.5, 2]);
    for (const k of [-1, 1]) {
      kit.both(stone).box([k * 16, -1, -2], [8, 8, 18]);
      kit.both("bronzeDark").box([k * 16, 3.4, -6], [4, 0.8, 4]);
      figure(kit.both("bronzeDark"), [k * 16, 3.6, -6], 5.5);
      kit.near("bronzeDark").bar([k * 16, 6, -6], [k * 18.6, 8.4, -7], 0.4);
    }
    kit.both(stone).box([0, 7, 4], [15, 12, 11]);
    kit.both("bronzeDark").box([0, 6, -1.7], [11.5, 4.2, 0.5]);
    kit.both("limestone").box([0, 13.2, 4], [16, 1, 12]);
    kit.both(stone).walls(rect(0, 4, 10, 8), { from: 13, to: 24, into: rect(0, 4, 6.4, 6) });
    kit.both("limestone").box([0, 24.3, 4], [7.6, 1, 7.2]);
    kit.near("bronzeDark").box([0, 18.5, -0.3], [4.4, 3.6, 0.3]);
    // The crown held up in the right hand, the sword in the left.
    const bronze = kit.both("bronzeDark");
    bronze.lathe(
      [0, 24.8, 4],
      [
        [0, 2.5],
        [0.6, 2.5],
        [1, 2],
        [5, 1.6],
        [7.4, 1.5],
        [9, 1.2],
        [9.8, 0.5],
        [10.1, 0.65],
        [11.2, 0.75],
        [12, 0.4],
        [12.3, 0.05],
      ],
      10,
    );
    bronze.bar([-1.1, 33.4, 4], [-3, 35.6, 3.6], 0.7);
    bronze.bar([-3, 35.4, 3.6], [-3.1, 38.4, 3.4], 0.6);
    bronze.lathe(
      [-3.1, 38.4, 3.4],
      [
        [0, 0.5],
        [0.4, 0.8],
        [0.8, 0.5],
      ],
      8,
    );
    bronze.bar([1.2, 33, 4], [2.6, 30.6, 3.2], 0.7);
    bronze.bar([2.8, 32, 3], [3, 25, 2.8], 0.35);
    kit.solid([0, -6, 4], [0, 37, 4], 13, 11, 3);
  },
};

const CAR: V3 = [12260, 120, 16510];
const cable: Model = {
  id: "ruedesheim-cable-car",
  at: CAR,
  far: 2000,
  build(kit) {
    const ends: readonly [V3, V3] = [
      [12924, 30, 16706],
      [11601, 246, 16317],
    ];
    const on = (t: number, over: number, ground: number): V3 => [
      ends[0][0] + (ends[1][0] - ends[0][0]) * t,
      ground + over,
      ends[0][2] + (ends[1][2] - ends[0][2]) * t,
    ];
    ropeway(kit, CAR, {
      points: [
        on(0, 6, 26),
        on(0.2, 15, 57),
        on(0.4, 15, 81),
        on(0.6, 15, 115),
        on(0.8, 15, 178),
        on(1, 6, 240),
      ],
      sag: 24,
      gauge: 3,
      pylons: 14,
      cabins: [0, 1, 2, 3, 4].flatMap((i) =>
        [0.15, 0.48, 0.82].flatMap((t) => [[i, t, 1] as const, [i, t + 0.1, -1] as const]),
      ),
    });
    for (const [x, y, z] of ends)
      hall(
        kit,
        {
          plan: [
            [x - CAR[0] - 8, z - CAR[2] - 6],
            [x - CAR[0] - 8, z - CAR[2] + 6],
            [x - CAR[0] + 8, z - CAR[2] + 6],
            [x - CAR[0] + 8, z - CAR[2] - 6],
          ],
          from: y - CAR[1] - 10,
          eaves: y - CAR[1] + 4,
          rise: 4,
          floors: 1,
        },
        "ligCream",
        "slate",
      );
  },
};

const ABBEY: V3 = [13432, 158, 15254];
const hildegard: Model = {
  id: "hildegard",
  marks: [20],
  at: ABBEY,
  far: 2400,
  build(kit) {
    const stone = "castleStone" as const;
    // Its long side lies along the slope: u along the church to its towers, v downhill.
    const u: P2 = [0.852, -0.523];
    const p = (a: number, b: number): P2 => [u[0] * a - u[1] * b, u[1] * a + u[0] * b];
    gabled(kit, [p(-54, -14), p(-54, 4), p(34, 4), p(34, -14)], {
      from: -16,
      eaves: 15,
      rise: 9,
      wall: stone,
      roof: "slate",
    });
    windows(
      kit,
      [p(-54, -14), p(-54, 4), p(34, 4), p(34, -14)],
      [{ y: 8, w: 1.5, h: 4, bay: 6, frame: "limestone" }],
    );
    hipped(kit, [p(-46, 8), p(-46, 48), p(-34, 48), p(-34, 8)], {
      from: DEEP,
      eaves: 11,
      rise: 6,
      deep: 5,
      wall: stone,
      roof: "slate",
    });
    hipped(kit, [p(-34, 38), p(-34, 48), p(22, 48), p(22, 38)], {
      from: DEEP,
      eaves: 11,
      rise: 6,
      deep: 4.5,
      wall: stone,
      roof: "slate",
    });
    hipped(kit, [p(12, 4), p(12, 38), p(22, 38), p(22, 4)], {
      from: DEEP,
      eaves: 11,
      rise: 6,
      deep: 4.5,
      wall: stone,
      roof: "slate",
    });
    for (const plan of [
      [p(-46, 8), p(-46, 48), p(-34, 48), p(-34, 8)],
      [p(-34, 38), p(-34, 48), p(22, 48), p(22, 38)],
      [p(12, 4), p(12, 38), p(22, 38), p(22, 4)],
    ])
      windows(kit, plan, [
        { y: 7.4, w: 1, h: 2, bay: 3.6 },
        { y: 3, w: 1, h: 2, bay: 3.6 },
        { y: -2, w: 1, h: 2, bay: 3.6 },
      ]);
    const yaw = Math.atan2(-u[1], u[0]);
    for (const b of [-17, 7]) {
      const [x, z] = p(36, b);
      belltower(kit, x, z, {
        side: 8,
        foot: -16,
        shaft: 27,
        belfry: 34,
        wall: stone,
        trim: "limestone",
        cap: 9,
        cover: "slate",
        yaw,
      });
      kit.solid([x, 0, z], [x, 38, z], 8, 8, 3);
    }
    const [ax, az] = p(44, -5);
    kit.both(stone).walls(circle(ax, az, 9, 12), { from: -16, to: 11, top: false });
    kit
      .both("slate")
      .walls(circle(ax, az, 9.6, 12), { from: 11, to: 17, into: circle(ax, az, 0.2, 12) });
    crown(kit, "limestone", circle(ax, az, 9.2, 12), 10.4, 1, 0.7);
    const [a, b] = [p(-54, -5), p(40, -5)];
    kit.solid([a[0], 5, a[1]], [b[0], 5, b[1]], 18, 38, 3);
    const [c, d] = [p(-40, 28), p(20, 28)];
    kit.solid([c[0], 2, c[1]], [d[0], 2, d[1]], 40, 24, 3);
  },
};

export const RIVER: readonly Model[] = [
  loreley,
  statue,
  oberwesel,
  boppard,
  niederwald,
  cable,
  hildegard,
];
