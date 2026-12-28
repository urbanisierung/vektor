/** Hohenschwangau, Linderhof with its park, the ruin of Ehrenberg, and St. Mang in Füssen. */
import type { V3 } from "@vektor/shell";
import { bowl, inset, placed, portico, roofed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { crown, gabled, hipped, tower, windows } from "./parts";

/** The square block with its towers, ochre and full of battlements. */
const hohenschwangau: Model = {
  id: "hohenschwangau",
  marks: [2],
  at: [-7068, 845, -8392],
  far: 2200,
  build(kit) {
    const ochre = "floodYellow";
    const main: P2[] = [
      [-11, 2.1],
      [-1.1, 9.6],
      [13.9, -0.4],
      [5.2, -7.2],
      [-0.6, -8],
      [-5.8, -5.5],
    ];
    const ring: P2[] = [
      [-10.9, 3.4],
      [-8, 5.4],
      [-8.4, 7.1],
      [-6.8, 9.5],
      [-4.2, 9.3],
      [-1.1, 10.8],
      [1, 10.7],
      [13.3, 2.3],
      [14.8, -2.4],
      [12.3, -4.6],
      [4.4, -8.7],
      [0.5, -9.5],
      [-3.5, -12.3],
      [-8.7, -8.9],
      [-8.4, -5.9],
      [-11.7, -0.1],
    ];
    kit.both(ochre).walls(ring, { from: -10, to: 16.4 });
    kit.near("limestone").walls(inset(ring, -0.25), { from: 15.6, to: 16.4, bottom: true });
    kit.near("limestone").walls(inset(ring, -0.15), { from: 4.4, to: 4.8, bottom: true });
    crown(kit, ochre, ring, 16.4, 1, 1.4);
    kit.both(ochre).walls(inset(main, 0.6), { from: 16.4, to: 20.4 });
    crown(kit, ochre, inset(main, 0.6), 20.4, 1, 1.3);
    kit.both("clayRoof").walls(inset(main, 1.4), { from: 20.4, to: 23.4, into: inset(main, 5) });
    const rows = [
      { y: 1.2, w: 1.1, h: 2, bay: 3.2, flat: true },
      { y: 5.8, w: 1.2, h: 2.8, bay: 3 },
      { y: 10.4, w: 1.2, h: 2.6, bay: 3 },
    ];
    windows(kit, ring, rows, { least: 3 });
    windows(kit, inset(main, 0.6), [{ y: 17.2, w: 0.9, h: 1.8, bay: 2.6 }]);
    for (const [x, z, r, to] of [
      [-13.6, 2.1, 2.9, 23.5],
      [-1.1, 12.6, 2.9, 23.5],
      [16.2, 0.7, 3, 23.5],
      [-3.4, -9.6, 3, 24.5],
    ] as const)
      tower(kit, {
        x,
        z,
        r,
        from: -10,
        to,
        wall: ochre,
        head: [0.45, 2.6],
        battlements: true,
        slits: [2, 7, 12, 17.5, 21.4],
        around: 6,
        sides: 8,
      });
    kit.solid([-12, 7, 1.5], [14.5, 7, 0.5], 20, 34);
    // Chimneys, the terraces before it and the wall around the hill.
    for (const [x, z] of [
      [-3, 0],
      [3, 2.5],
      [7, -2],
    ] as const)
      kit.near(ochre).box([x, 23, z], [1.1, 4, 1.1]);
    kit.both(ochre).walls(
      [
        [6.7, -21.4],
        [-2.7, -16.7],
        [0.5, -9.5],
        [4.4, -8.7],
        [9.9, -20.9],
      ],
      { from: -9, to: 2 },
    );
    crown(
      kit,
      ochre,
      [
        [6.7, -21.4],
        [-2.7, -16.7],
      ],
      2,
      0.9,
      0.9,
    );
    const annex: P2[] = [
      [-12.7, -17.2],
      [-8.7, -8.9],
      [-5, -11.8],
      [-0.8, -12.2],
      [-4.6, -20.9],
    ];
    kit.both(ochre).walls(annex, { from: -9, to: 6 });
    crown(kit, ochre, annex, 6, 0.9, 1.1);
    windows(kit, annex, [{ y: 1.6, w: 1.1, h: 2.4, bay: 3 }]);
    const terrace: P2[] = [
      [-24, 6],
      [-13, 19],
      [4, 23],
      [22, 12],
      [27, 0],
      [20, -14],
      [12, -25],
      [-8, -26],
      [-20, -14],
    ];
    kit.both("limestone").walls(terrace, { from: -14, to: -1.4, top: false });
    kit.both("lawn").flat(terrace, -1.6);
    crown(kit, "limestone", terrace, -1.4, 1.5, 0.8);
  },
};

const PALACE: readonly P2[] = [
  [12.5, -5.7],
  [11.7, -5.7],
  [10.6, -11.2],
  [5.5, -11.2],
  [5.4, -15.1],
  [-5.9, -15],
  [-5.9, -11.1],
  [-10.6, -11],
  [-10.5, -8.4],
  [-11.8, -5.7],
  [-12.4, -5.7],
  [-12.4, 0.5],
  [-11.8, 0.5],
  [-10.5, 3.2],
  [-10.4, 13.6],
  [-4.5, 13.6],
  [-4.4, 15],
  [4.9, 15],
  [4.9, 13.5],
  [10.8, 13.4],
  [10.7, 3.9],
  [11.7, 0.5],
  [12.5, 0.5],
];
/** The small white palace; its water runs down the hill behind it, the great basin and the terraces lie in front. */
const linderhof: Model = {
  id: "linderhof",
  marks: [4],
  at: [9838, 960.2, -10175],
  far: 2200,
  build(kit) {
    const white = "floodRingMarble";
    kit.both("limestone").walls(inset(PALACE, -0.4), { from: -4, to: 1.2 });
    kit.both(white).walls(PALACE, { from: 1.2, to: 5.2, top: false });
    kit.near("limestone").walls(inset(PALACE, -0.35), { from: 5.2, to: 5.7, bottom: true });
    kit.both(white).walls(PALACE, { from: 5.2, to: 12.6, top: false });
    kit.near(white).walls(inset(PALACE, -0.6), { from: 11.8, to: 12.6, bottom: true });
    windows(
      kit,
      PALACE,
      [
        { y: 1.9, w: 1.1, h: 2.4, bay: 2.7 },
        { y: 6.5, w: 1.3, h: 3.9, bay: 2.7 },
      ],
      { least: 3.5 },
    );
    // Half columns and vases, the steep roof with a flat top.
    const side = PALACE.length;
    PALACE.forEach(([x, z], i) => {
      const [a, b] = PALACE[(i + 1) % side]!;
      const n = Math.floor(Math.hypot(a - x, b - z) / 2.7);
      if (n < 1) return;
      for (let k = 0; k <= n; k++) {
        const [u, v] = [x + ((a - x) * k) / n, z + ((b - z) * k) / n];
        kit.near(white).lathe(
          [u, 5.7, v],
          [
            [0, 0.42],
            [0.4, 0.3],
            [5.4, 0.27],
            [6.1, 0.48],
          ],
          7,
        );
        kit.near(white).lathe(
          [u, 12.6, v],
          [
            [0, 0.3],
            [0.5, 0.18],
            [1, 0.42],
            [1.5, 0.12],
          ],
          6,
        );
      }
    });
    kit.both("slate").walls(inset(PALACE, 0.7), { from: 12.6, to: 15.8, into: inset(PALACE, 2.4) });
    kit.both("copper").walls(
      [
        [-3.4, -6],
        [3.4, -6],
        [3.4, 5],
        [-3.4, 5],
      ],
      {
        from: 15.8,
        to: 17,
        into: [
          [-1.5, -4],
          [1.5, -4],
          [1.5, 3],
          [-1.5, 3],
        ],
      },
    );
    // The front: portal with three arches, a gable full of figures, Atlas with the globe.
    placed(kit.both(white), [0, 12.6, 13.6], 0, (s) => {
      s.box([0, 1, 0], [9.6, 2, 2.4]);
      roofed(s, [0, 2, 0], 9.6, 2.4, 2.2);
    });
    portico(kit, [0, 5.7, 15], Math.PI, 5, 9.4, 6.2, 1.6, 0, white);
    kit.near(white).lathe(
      [0, 17, 14],
      [
        [-0.2, 0.7],
        [0.6, 0.5],
        [1.6, 0.55],
        [2.2, 0.3],
      ],
      8,
    );
    kit.near("gold").lathe(
      [0, 19.1, 14],
      [
        [0, 0.05],
        [0.3, 0.6],
        [0.8, 0.8],
        [1.3, 0.6],
        [1.6, 0.05],
      ],
      10,
    );
    for (const x of [-4.4, -2.2, 2.2, 4.4])
      kit.near(white).lathe(
        [x, 14.6 + (4.8 - Math.abs(x)) * 0.35, 14.4],
        [
          [0, 0.45],
          [1, 0.3],
          [1.6, 0.36],
          [2, 0.18],
        ],
        6,
      );
    // The basin with the gilded group, whose jet is higher than the roof.
    const basin: P2[] = [
      [-8, 44],
      [-8, 69],
      [-6, 70],
      [-5, 73],
      [-3, 76],
      [-1, 79],
      [2, 79.4],
      [5, 77.6],
      [6, 73],
      [8.6, 70],
      [10, 69],
      [10, 44],
      [6, 43],
      [4, 40],
      [-2, 40],
      [-4, 43],
    ];
    kit.both("limestone").walls(
      [
        [-27, 24],
        [27, 24],
        [27, 91],
        [-27, 91],
      ],
      { from: -8, to: 0.2 },
    );
    kit.both("marble").walls(inset(basin, -0.8), { from: -5, to: 0.8, top: false });
    kit.both("marble").flat(inset(basin, -0.8), 0.8, true, [basin]);
    kit.both("water").flat(basin, 0.45);
    kit.near("gold").lathe(
      [1, 0.45, 60],
      [
        [0, 2.2],
        [0.8, 1.7],
        [1.3, 0.8],
        [2.2, 0.9],
        [3.2, 0.3],
      ],
      12,
    );
    kit.near("gold").lathe(
      [-0.8, 0.45, 61],
      [
        [0, 0.6],
        [1.6, 0.35],
        [2.1, 0.1],
      ],
      8,
    );
    kit.near("gold").lathe(
      [2.8, 0.45, 61],
      [
        [0, 0.6],
        [1.6, 0.35],
        [2.1, 0.1],
      ],
      8,
    );
    kit.near("floodFall").lathe(
      [1, 1.4, 60],
      [
        [0, 0.16],
        [9, 0.3],
        [16, 0.7],
        [19.4, 1],
        [21.2, 0.5],
        [22, 0.05],
      ],
      8,
    );
    kit.near("floodFall").lathe(
      [1, 0.5, 60],
      [
        [0, 3],
        [0.6, 2.6],
        [2, 1.3],
        [5, 0.7],
      ],
      10,
    );
    // Beds with low hedges on both sides, and the white figures between them.
    for (const x of [-15, 17])
      for (const z of [36, 60, 84]) {
        kit.near("lawn").walls(rect(x, z, 9, 17), { from: -6, to: 0.5 });
        kit.near("foliageOlive").walls(rect(x, z, 5.6, 13.6), { from: 0.45, to: 1.1 });
        kit.near("floodCream").walls(rect(x, z, 4.8, 12.8), { from: 0.5, to: 1.2 });
        for (const e of [-8, 8])
          kit.near(white).lathe(
            [x, 0.5, z + e],
            [
              [0, 0.5],
              [1.2, 0.45],
              [1.3, 0.3],
              [2.6, 0.36],
              [3.1, 0.12],
            ],
            6,
          );
      }
    // Three terraces up the slope, stairs to both sides, and the round temple of Venus on the top.
    const steps: readonly [number, number, number][] = [
      [92, 32, 3],
      [106, 28, 6.6],
      [121, 23, 10.4],
    ];
    for (const [z, half, y] of steps) {
      kit.both("floodCream").walls(
        [
          [-half, z],
          [half, z],
          [half, z + 24],
          [-half, z + 24],
        ],
        { from: -8, to: y, top: false },
      );
      kit.both("lawn").flat(
        [
          [-half, z],
          [half, z],
          [half, z + 24],
          [-half, z + 24],
        ],
        y,
      );
      kit.near(white).walls(
        [
          [-half, z - 0.3],
          [half, z - 0.3],
          [half, z + 0.3],
          [-half, z + 0.3],
        ],
        { from: y, to: y + 0.9 },
      );
      for (let i = -3; i <= 3; i++)
        windows(
          kit,
          [
            [i * 6 - 2, z],
            [i * 6 + 2, z],
            [i * 6 + 2, z + 1],
            [i * 6 - 2, z + 1],
          ],
          [{ y: y - 3, w: 1.7, h: 2.6, bay: 4, pane: "foliageOlive", frame: white }],
          { only: [0], least: 3 },
        );
      for (const s of [-1, 1])
        for (let k = 0; k < 9; k++)
          kit
            .near("marble")
            .box([s * (half - 3 - k * 0.8), y - 3.6 + k * 0.4, z - 1.4], [1, 0.45, 2.4]);
    }
    const temple: V3 = [1, 14.6, 157];
    kit.both("limestone").walls(circle(temple[0], temple[2], 9, 16), { from: 4, to: 14 });
    kit.both(white).walls(circle(temple[0], temple[2], 5.4, 16), { from: 14, to: 14.7 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      kit.both(white).lathe(
        [temple[0] + Math.cos(a) * 4.3, 14.7, temple[2] + Math.sin(a) * 4.3],
        [
          [0, 0.5],
          [0.4, 0.36],
          [5, 0.3],
          [5.5, 0.5],
        ],
        7,
      );
    }
    kit
      .both(white)
      .walls(circle(temple[0], temple[2], 5, 16), { from: 20.2, to: 21.4, bottom: true });
    kit.both("copper").lathe([temple[0], 21.4, temple[2]], bowl(4.7, 2.8, 5), 16);
    kit.near(white).lathe(
      [temple[0], 14.7, temple[2]],
      [
        [0, 0.9],
        [1.4, 0.8],
        [1.5, 0.4],
        [3.2, 0.4],
        [3.8, 0.15],
      ],
      8,
    );
    // North of the palace thirty marble steps with water on them, down to the fountain of Neptune.
    const n = 30;
    for (let k = 0; k < n; k++) {
      const z = -46 - k * 2.6;
      const y = 6 - (z + 25) * 0.183;
      kit.near("floodFall").box([-0.3, y - 0.9, z], [3.4, 2, 2.7], false);
      for (const x of [-2.4, 1.8]) kit.near(white).box([x, y - 0.8, z], [0.7, 2.6, 2.7], false);
    }
    const low: P2[] = circle(0, -37, 5, 18).map(([x, z]): P2 => [x * 1.3, z]);
    kit.near("marble").flat(inset(low, -0.7), 7.6, true, [low]);
    kit.near("marble").walls(inset(low, -0.7), { from: 2, to: 7.6, top: false });
    kit.near("water").flat(low, 7.3);
    kit.near("gold").lathe(
      [0, 7.2, -37],
      [
        [0, 1.5],
        [0.8, 1],
        [1.8, 0.7],
        [2.6, 0.2],
      ],
      8,
    );
    // The pavilion at the head of the water.
    kit.both(white).walls(circle(-0.5, -131, 5, 8, Math.PI / 8), { from: 16, to: 33 });
    windows(kit, circle(-0.5, -131, 5, 8, Math.PI / 8), [{ y: 27.4, w: 1.7, h: 3.4, bay: 4 }], {
      least: 2,
    });
    kit.both("copper").lathe(
      [-0.5, 33, -131],
      [
        [0, 5.5],
        [1.6, 4.4],
        [2.8, 2],
        [3.4, 0.3],
        [4.6, 0.05],
      ],
      12,
    );
  },
};

const ruinWall = (
  kit: Kit,
  path: readonly P2[],
  y: readonly number[],
  thick: number,
  high: number,
  seed: number,
): void => {
  path.slice(1).forEach((b, i) => {
    const a = path[i]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(long / 3.2));
    for (let k = 0; k < n; k++) {
      const [s, t] = [k / n, (k + 1) / n];
      const ground = y[i]! + (y[i + 1]! - y[i]!) * ((s + t) / 2);
      const broken = Math.abs(
        Math.sin(k * 2.3 + i * 5.1 + seed) * 0.6 + Math.sin(k * 0.9 + seed) * 0.4,
      );
      const top = ground + high * (1 - 0.55 * broken);
      const at = (f: number, h: number): V3 => [
        a[0] + (b[0] - a[0]) * f,
        h,
        a[1] + (b[1] - a[1]) * f,
      ];
      const low = ground - 18;
      kit
        .both("granite")
        .bar(
          at(s, (top + low) / 2),
          at(t, (top + low) / 2),
          thick,
          top - low,
          k === 0 || k === n - 1 || broken > 0.3,
        );
      if (k % 3 === 1 && high > 7) {
        const mid2 = at((s + t) / 2, ground + high * 0.3);
        const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
        for (const side of [-1, 1])
          kit.near("black").facing(
            [
              [-0.5, 0],
              [0.5, 0],
              [0.5, 1.5],
              [0, 2],
              [-0.5, 1.5],
            ].map(([d, h]): V3 => [
              mid2[0] + u * d! - v * side * (thick / 2 + 0.08),
              mid2[1] + h!,
              mid2[2] + v * d! + u * side * (thick / 2 + 0.08),
            ]),
            [-v * side, 0, u * side],
          );
      }
    }
  });
};
const closed = (p: readonly P2[]): P2[] => [...p, p[0]!];

/** What is left of the castle over the gorge: the curtain walls of the inner and the outer ward, the keep and the hall without roofs. */
const ehrenberg: Model = {
  id: "ehrenberg",
  marks: [5],
  at: [-8448, 1080, 1598],
  far: 1600,
  build(kit) {
    // Heights of the hill at these corners.
    ruinWall(
      kit,
      closed([
        [-22, -18],
        [4, -34],
        [32, -14],
        [34, 6],
        [18, 22],
        [-8, 30],
        [-26, 10],
      ]),
      [12, 20, 11, 4, -2, 4, 7, 12],
      1.8,
      8,
      1,
    );
    ruinWall(
      kit,
      closed([
        [-16, -12],
        [-2, -20],
        [6, -8],
        [-8, 0],
      ]),
      [23, 26, 27, 25, 23],
      1.7,
      15,
      2,
    );
    ruinWall(
      kit,
      closed([
        [8, -14],
        [22, -10],
        [20, 3],
        [6, 0],
      ]),
      [25, 20, 16, 23, 25],
      1.6,
      11,
      3,
    );
    ruinWall(
      kit,
      [
        [-10, 6],
        [4, 6],
        [8, 16],
        [-6, 18],
      ],
      [24, 24, 14, 13],
      1.4,
      7,
      4,
    );
    ruinWall(
      kit,
      [
        [-26, 10],
        [-40, 26],
        [-30, 44],
        [-8, 42],
        [4, 28],
      ],
      [7, -1, -10, -9, -2],
      1.6,
      6,
      5,
    );
    // The restored gate tower at the lower wall.
    const gate: P2[] = [
      [-36, 28],
      [-30, 34],
      [-24, 28],
      [-30, 22],
    ];
    hipped(kit, gate, { from: -24, eaves: 9, rise: 5, deep: 4, wall: "granite", roof: "planks" });
    windows(kit, gate, [{ y: 2, w: 0.8, h: 1.5, bay: 3 }]);
  },
};

/** The abbey church: a tower from the Middle Ages with a saddle roof, white walls and red tiles. */
const stMang: Model = {
  id: "st-mang",
  marks: [6],
  at: [-9862, 819, -9588],
  far: 1800,
  build(kit) {
    const look = { wall: "floodRingMarble", roof: "clayRoof", from: -8 } as const;
    // The tower: a tall shaft with friezes, twin openings for the bells.
    const shaft: [P2, P2, P2, P2] = [
      [-4.1, -25.3],
      [-11.6, -20.6],
      [-7.1, -13.2],
      [0.3, -17.8],
    ];
    gabled(kit, shaft, { ...look, eaves: 33, rise: 8.4 });
    for (const y of [10, 17.5, 25, 31.6])
      kit.near("limestone").walls(inset(shaft, -0.22), { from: y, to: y + 0.5, bottom: true });
    windows(kit, shaft, [
      { y: 12, w: 0.7, h: 1.8, bay: 5 },
      { y: 19.4, w: 0.9, h: 2.4, bay: 5 },
      { y: 26.4, w: 1.4, h: 3.6, bay: 5, twin: true, pane: "black" },
    ]);
    kit.solid([-5.6, -8, -19.2], [-5.6, 40, -19.2], 9);
    // Nave, choir and transept.
    const nave: P2[] = [
      [15.8, -14.9],
      [-26.5, 8.9],
      [-28.8, 12.8],
      [-28.4, 16.8],
      [-23.7, 20],
      [-19.9, 19.1],
      [20.7, -6.3],
    ];
    const tall = [{ y: 8, w: 1.7, h: 6, bay: 5.4 }];
    hipped(kit, nave, { ...look, eaves: 17, rise: 5, deep: 4.6 });
    windows(kit, nave, tall, { least: 4 });
    gabled(
      kit,
      [
        [-6.2, -8.9],
        [-22.8, 1],
        [-9, 24.2],
        [7.9, 13.8],
      ],
      { ...look, eaves: 17, rise: 7 },
    );
    gabled(
      kit,
      [
        [-8.3, -12.4],
        [0.9, -18.2],
        [16.2, 7.5],
        [7.4, 13],
      ],
      { ...look, eaves: 17, rise: 5 },
    );
    windows(
      kit,
      [
        [-6.2, -8.9],
        [-22.8, 1],
        [-9, 24.2],
        [7.9, 13.8],
      ],
      tall,
      { least: 9 },
    );
    windows(
      kit,
      [
        [-8.3, -12.4],
        [0.9, -18.2],
        [16.2, 7.5],
        [7.4, 13],
      ],
      tall,
      { least: 9 },
    );
    kit.both("copper").lathe(
      [4.3, 20.4, -2.3],
      [
        [0, 4.6],
        [1.4, 4.2],
        [2.8, 2.9],
        [3.6, 1.2],
        [4.8, 1.1],
        [5.6, 0.1],
      ],
      12,
    );
    hipped(
      kit,
      [
        [21.7, -18.4],
        [15.8, -14.9],
        [20.7, -6.3],
        [25.7, -9.4],
        [27.7, -13.5],
        [25.7, -17.5],
      ],
      { ...look, eaves: 9, rise: 3, deep: 4 },
    );
    hipped(
      kit,
      [
        [0.9, -18.2],
        [6.1, -9.4],
        [15.8, -14.9],
        [10.4, -23.9],
      ],
      { ...look, eaves: 8.6, rise: 2.6, deep: 3 },
    );
    // Two wings of the monastery that belong to it.
    const wing: [P2, P2, P2, P2] = [
      [4.2, 16.1],
      [18.6, 34.8],
      [29.3, 28.9],
      [16.2, 7.5],
    ];
    gabled(kit, [wing[3], wing[0], wing[1], wing[2]], { ...look, eaves: 12.5, rise: 6.5 });
    const other: [P2, P2, P2, P2] = [
      [16.2, 7.5],
      [22.1, 16.7],
      [35.2, 8.5],
      [29.2, -0.7],
    ];
    gabled(kit, other, { ...look, eaves: 12.5, rise: 6 });
    const rows = [1.2, 5, 8.8].map((y) => ({ y, w: 1.1, h: 1.9, bay: 3.2, flat: true }));
    windows(kit, wing, rows);
    windows(kit, other, rows);
  },
};

export const CASTLES: readonly Model[] = [hohenschwangau, linderhof, ehrenberg, stMang];
