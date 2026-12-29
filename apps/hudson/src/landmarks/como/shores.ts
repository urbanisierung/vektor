/** Bellagio on its headland, and Varenna with its villa by the water and the castle above. */
import type { V3 } from "@vektor/shell";
import { crown, gabled, windows } from "../allgaeu/parts";
import { inset } from "../karlsruhe/parts";
import type { Model } from "../kit/model";
import { arch, circle, type P2 } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { balustrade, belltower, cypress, here, palazzo, tree } from "./parts";

const BELLAGIO: V3 = [1690, 0, -820];
/** The first row on the water, as the map has its houses, with the colour of each and its eaves. */
const FRONT: readonly (readonly [StuffName, number, readonly P2[]])[] = [
  [
    "floodRose",
    15,
    [
      [1606, -750],
      [1605, -753],
      [1586, -756],
      [1589, -731],
      [1607, -733],
      [1610, -750],
    ],
  ],
  [
    "floodYellow",
    14,
    [
      [1608, -760],
      [1619, -760],
      [1628, -766],
      [1628, -776],
      [1606, -776],
    ],
  ],
  [
    "floodRingPale",
    16,
    [
      [1615, -811],
      [1604, -811],
      [1606, -781],
      [1616, -780],
    ],
  ],
  [
    "floodRose",
    13,
    [
      [1620, -811],
      [1620, -819],
      [1597, -820],
      [1597, -811],
    ],
  ],
  [
    "floodYellow",
    17,
    [
      [1633, -840],
      [1596, -842],
      [1597, -824],
      [1638, -822],
      [1638, -831],
      [1632, -834],
    ],
  ],
  [
    "brickPale",
    15,
    [
      [1641, -862],
      [1609, -864],
      [1609, -847],
      [1641, -851],
    ],
  ],
  [
    "floodRose",
    14,
    [
      [1609, -864],
      [1593, -865],
      [1595, -849],
      [1609, -847],
    ],
  ],
  [
    "floodRingPale",
    15,
    [
      [1610, -888],
      [1595, -889],
      [1596, -869],
      [1626, -867],
      [1627, -877],
      [1609, -876],
    ],
  ],
];

const bellagio: Model = {
  id: "bellagio",
  marks: [1],
  at: BELLAGIO,
  far: 2000,
  build(kit) {
    for (const [wall, eaves, outline] of FRONT) {
      const o = here(BELLAGIO, outline);
      palazzo(kit, o, {
        from: -4,
        floor: 4.5,
        eaves,
        wall,
        storey: 3.4,
        shutter: wall === "floodRose" ? "white" : "steelGreen",
      });
      // Arcades under the house, awnings over the walk by the water.
      const west = Math.min(...o.map((p) => p[0]));
      const zs = o.map((p) => p[1]);
      const [a, b] = [Math.min(...zs), Math.max(...zs)];
      const n = Math.max(1, Math.floor((b - a) / 3.6));
      for (let i = 0; i < n; i++) {
        const z = a + ((i + 0.5) * (b - a)) / n;
        kit.near("black").facing(
          arch(0, 0.3, 2.6, 2.6, 3.9, 4).map(([u, v]): V3 => [west - 0.3, v, z + u]),
          [-1, 0, 0],
        );
        if (i % 2 === 0)
          kit.near(i % 4 ? "steelOrange" : "steelRed").facing(
            [
              [west - 0.3, 4.3, z - 1.6],
              [west - 0.3, 4.3, z + 1.6],
              [west - 2.4, 3.2, z + 1.6],
              [west - 2.4, 3.2, z - 1.6],
            ],
            [-1, 2, 0],
          );
      }
    }
    // The quay and its landing stage.
    kit.both("graniteGrey").box([1578 - 1690, -0.6, -815 + 820], [7, 3, 150]);
    kit.near("planks").box([1558 - 1690, 0.6, -800 + 820], [34, 0.6, 7]);
    for (let i = 0; i < 14; i++) tree(kit, [1580 - 1690, 1, -884 + 820 + i * 10.5], 2.6, 0.9);

    // San Giacomo: Romanesque, three apses to the east, the square tower of the town wall before it.
    const nave = here(BELLAGIO, [
      [1687, -898],
      [1684, -879],
      [1718, -874],
      [1720, -893],
    ]) as [P2, P2, P2, P2];
    gabled(kit, nave, {
      from: 24,
      eaves: 45,
      rise: 6,
      wall: "graniteGrey",
      roof: "clayRoof",
      trim: "brownstone",
    });
    windows(kit, nave, [{ y: 38, w: 1, h: 3.4, bay: 5.5 }], { only: [1, 3] });
    for (const [dz, r, top] of [
      [0, 5, 43],
      [-6.6, 2.8, 39],
      [6.6, 2.8, 39],
    ] as const) {
      const [x, z] = [1719 - 1690, -883.5 + 820 + dz];
      kit.both("graniteGrey").lathe(
        [x, 0, z],
        [
          [27, r],
          [top, r],
        ],
        12,
      );
      kit.both("clayRoof").lathe(
        [x, 0, z],
        [
          [top, r + 0.4],
          [top + r * 0.55, 0.1],
        ],
        12,
      );
    }
    belltower(kit, 1681 - 1690, -897 + 820, {
      side: 8,
      foot: 24,
      shaft: 55,
      belfry: 63,
      wall: "graniteGrey",
      cap: 7,
      kind: "dome",
      cover: "copper",
      clock: true,
    });

    // Villa Serbelloni on the crest, among cypresses.
    const villa = here(BELLAGIO, [
      [1874, -804],
      [1866, -802],
      [1870, -786],
      [1828, -773],
      [1811, -780],
      [1812, -796],
      [1803, -798],
      [1802, -778],
      [1812, -762],
      [1829, -759],
      [1887, -774],
      [1884, -790],
      [1879, -788],
    ]);
    palazzo(kit, villa, {
      from: 70,
      floor: 88,
      eaves: 101,
      wall: "floodYellow",
      storey: 4,
      shutter: "steelGreen",
    });
    for (let i = 0; i < 22; i++) {
      const a = i * 0.9;
      const [x, z] = [
        1844 + Math.cos(a) * (50 + (i % 4) * 9),
        -778 + Math.sin(a) * (30 + (i % 3) * 8),
      ];
      cypress(kit, [x - 1690, i % 2 ? 86 : 83, z + 820], 12 + (i % 5) * 2);
    }
    // The grand hotel by the water, cream and long, with its terrace.
    const hotel = here(BELLAGIO, [
      [1627, -1031],
      [1657, -1028],
      [1663, -985],
      [1647, -949],
      [1643, -916],
      [1616, -919],
      [1613, -961],
      [1635, -988],
      [1627, -1013],
    ]);
    palazzo(kit, hotel, {
      from: -4,
      floor: 3,
      eaves: 22,
      wall: "floodRing",
      storey: 4.4,
      roof: "clayRoof",
      shutter: "white",
    });
    kit.near("white").walls(inset(hotel, -0.5), { from: 5.6, to: 6.2, bottom: true, top: false });
    const edge = [
      [1596 - 1690, 2, -1000 + 820],
      [1596 - 1690, 2, -915 + 820],
    ] as const;
    kit.both("limestone").box([1603 - 1690, -0.5, -957 + 820], [16, 5, 86]);
    balustrade(kit, edge);
    for (let i = 0; i < 6; i++) {
      kit.near(i % 2 ? "steelWhite" : "steelOrange").lathe(
        [1603 - 1690, 4.4, -990 + 820 + i * 14],
        [
          [0, 2.2],
          [0.9, 0.1],
        ],
        8,
      );
      cypress(kit, [1610 - 1690, 3, -996 + 820 + i * 15], 8);
    }
    kit.solid([1845 - 1690, 90, -779 + 820], [1845 - 1690, 104, -779 + 820], 40, 14);
  },
};

const VARENNA: V3 = [3450, 0, -3350];
const varenna: Model = {
  id: "varenna",
  marks: [2],
  at: VARENNA,
  far: 2200,
  build(kit) {
    // San Giorgio with the tallest tower of the village.
    const church = here(VARENNA, [
      [3403, -3347],
      [3408, -3330],
      [3432, -3338],
      [3426, -3354],
    ]) as [P2, P2, P2, P2];
    gabled(kit, church, { from: 30, eaves: 49, rise: 5, wall: "brickPale", roof: "clayRoof" });
    const [x, z] = [3430 - 3450, -3358 + 3350];
    belltower(kit, x, z, {
      side: 7.4,
      foot: 28,
      shaft: 66,
      belfry: 74,
      wall: "floodRingDim",
      cap: 11,
      kind: "dome",
      cover: "leadGrey",
      clock: true,
      yaw: 0.32,
    });
    // Little San Giovanni by the shore.
    const small = here(VARENNA, [
      [3310, -3322],
      [3310, -3310],
      [3330, -3308],
      [3330, -3320],
    ]) as [P2, P2, P2, P2];
    gabled(kit, small, { from: 14, eaves: 24, rise: 3, wall: "graniteGrey", roof: "clayRoof" });
    kit.both("graniteGrey").lathe(
      [3331 - 3450, 0, -3314 + 3350],
      [
        [14, 4],
        [22, 4],
        [24.5, 0.1],
      ],
      12,
    );
    belltower(kit, 3312 - 3450, -3323 + 3350, {
      side: 3.4,
      foot: 14,
      shaft: 27,
      belfry: 31,
      wall: "graniteGrey",
      cap: 3.5,
    });

    // Villa Monastero: a long ochre front on the water, garden terraces to the south.
    const villa = here(VARENNA, [
      [3691, -3089],
      [3730, -3042],
      [3740, -3049],
      [3720, -3075],
      [3723, -3081],
      [3700, -3096],
    ]);
    palazzo(kit, villa, {
      from: -4,
      floor: 1.5,
      eaves: 13,
      wall: "floodOchreDim",
      storey: 3.7,
      shutter: "steelGreen",
    });
    const shore: V3[] = [
      [3672 - 3450, 1.5, -3108 + 3350],
      [3700 - 3450, 1.5, -3064 + 3350],
      [3728 - 3450, 1.5, -3030 + 3350],
      [3760 - 3450, 1.5, -2996 + 3350],
    ];
    for (let i = 1; i < shore.length; i++) {
      const [a, b] = [shore[i - 1]!, shore[i]!];
      kit.both("graniteGrey").bar([a[0] + 2, 0, a[2] - 1.5], [b[0] + 2, 0, b[2] - 1.5], 4, 3, true);
    }
    balustrade(kit, shore);
    shore.forEach(([a, , c], i) => {
      cypress(kit, [a + 6, 1, c - 6], 15 - i);
      cypress(kit, [a + 12, 2, c - 3], 11 + i);
      tree(kit, [a + 9, 1, c - 14], 4);
    });
    // The little round temple at the end of the walk.
    const [tx, tz] = [3757 - 3450, -3005 + 3350];
    for (const [u, v] of circle(tx, tz, 3.2, 8))
      kit.near("marble").lathe(
        [u, 1.5, v],
        [
          [0, 0.34],
          [4.6, 0.3],
        ],
        6,
      );
    kit.both("marble").lathe(
      [tx, 6.1, tz],
      [
        [0, 3.8],
        [0.7, 3.8],
        [1.4, 2.9],
        [2.6, 1.6],
        [3.1, 0.1],
      ],
      12,
    );

    // Castello di Vezio: the square tower and what is left of the walls, on the spur above.
    const tower = here(VARENNA, [
      [3594, -3421],
      [3607, -3421],
      [3607, -3408],
      [3594, -3408],
    ]);
    kit.both("graniteGrey").walls(tower, { from: 130, to: 185 });
    crown(kit, "graniteGrey", tower, 185, 1.7, 2);
    windows(kit, tower, [
      { y: 168, w: 0.9, h: 2.2, bay: 6 },
      { y: 176, w: 1.4, h: 2.6, bay: 6 },
    ]);
    const walls = here(VARENNA, [
      [3575, -3432],
      [3622, -3436],
      [3628, -3400],
      [3582, -3394],
    ]);
    walls.forEach(([ax, az], i) => {
      const [bx, bz] = walls[(i + 1) % walls.length]!;
      const low = [128, 140, 150, 135][i]!;
      const high = [163, 166, 168, 162][i]!;
      kit
        .both("graniteGrey")
        .bar([ax, (low + high) / 2, az], [bx, (low + high) / 2, bz], 2, high - low, true);
    });
    crown(kit, "graniteGrey", walls, 165, 1.6, 1.6);
    for (let i = 0; i < 12; i++)
      cypress(
        kit,
        [3560 - 3450 + i * 7, 140 + i * 3, -3385 + 3350 - (i % 3) * 5],
        11 + (i % 3) * 2,
      );
    kit.solid([3600 - 3450, 140, -3415 + 3350], [3600 - 3450, 187, -3415 + 3350], 16);
  },
};

export const SHORES: readonly Model[] = [bellagio, varenna];
