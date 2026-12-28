/**
 * Neuschwanstein, part by part with the outlines and heights of the map. Heights are over the lower courtyard, which lies some metres higher
 * here than it does: the map's ground is smooth, and the castle stands on a crag.
 */
import type { V3 } from "@vektor/shell";
import { inset } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import type { P2 } from "../kit/shape";
import { crown, gabled, hipped, type Row, type Tower, tower, windows } from "./parts";

const WALL = "floodMarble";
const DEEP = -9;

const CRAG: readonly P2[] = [
  [-80, 27],
  [-63, 53],
  [-42, 41],
  [-14, 30],
  [6, 33],
  [32, 21],
  [40, 8],
  [66, 5],
  [70, -4],
  [56, -38],
  [44, -40],
  [22, -30],
  [-8, -24],
  [-28, -8],
  [-46, 0],
  [-66, 9],
];

const PALAS_WEST: [P2, P2, P2, P2] = [
  [-74.1, 28.5],
  [-61.4, 46.4],
  [-44.7, 34.6],
  [-57.4, 16.7],
];
const PALAS_EAST: [P2, P2, P2, P2] = [
  [-53.8, 17.9],
  [-47.8, 31.7],
  [-15.8, 17.8],
  [-21.8, 4],
];

function palas(kit: Kit): void {
  const look = { wall: WALL, roof: "slate", from: DEEP } as const;
  gabled(kit, PALAS_WEST, { ...look, eaves: 33, rise: 13.5 });
  gabled(kit, PALAS_EAST, { ...look, eaves: 33, rise: 12.4 });
  // Storey by storey: plain below, twin arches for the living rooms, the tall windows of the singers' hall on top.
  const rows = [
    { y: 3, w: 0.9, h: 1.7, bay: 4.2 },
    { y: 8.4, w: 1, h: 2.2, bay: 4.2 },
    { y: 14, w: 1.05, h: 2.9, bay: 4.4, twin: true },
    { y: 20.2, w: 1.05, h: 3, bay: 4.4, twin: true },
    { y: 26, w: 1.15, h: 4.6, bay: 3.6, twin: true },
  ];
  windows(kit, PALAS_EAST, rows, { only: [1, 3], least: 6 });
  windows(kit, PALAS_EAST, rows.slice(2), { only: [2] });
  windows(kit, PALAS_WEST, rows, { only: [0, 1], least: 6 });
  windows(kit, PALAS_WEST, rows.slice(1), { only: [3] });
  for (const y of [12.6, 24.8]) {
    kit.near("limestone").walls(inset(PALAS_WEST, -0.18), { from: y, to: y + 0.45, bottom: true });
    kit.near("limestone").walls(inset(PALAS_EAST, -0.18), { from: y, to: y + 0.45, bottom: true });
  }
  // The west gable: three arches under the ridge, the great balcony on two floors, a knight on the top.
  const [a, b] = PALAS_WEST;
  const along: P2 = [(b[0] - a[0]) / 21.95, (b[1] - a[1]) / 21.95];
  const out: P2 = [-along[1], along[0]];
  const at = (s: number, off: number): P2 => [
    (a[0] + b[0]) / 2 + along[0] * s + out[0] * off,
    (a[1] + b[1]) / 2 + along[1] * s + out[1] * off,
  ];
  const slab = (s: number, w: number, d: number): P2[] => [
    at(s - w / 2, 0),
    at(s + w / 2, 0),
    at(s + w / 2, d),
    at(s - w / 2, d),
  ];
  windows(
    kit,
    [at(-4, 0), at(4, 0), at(4, -1), at(-4, -1)],
    [{ y: 35.5, w: 1, h: 3.4, bay: 2.4 }],
    { only: [0] },
  );
  kit.both(WALL).walls(slab(0, 11, 2.6), { from: 12, to: 14, bottom: true });
  kit.both(WALL).walls(slab(0, 11, 2.6), { from: 18.4, to: 19.6, bottom: true });
  kit.both("slate").walls(slab(0, 11.6, 3), { from: 24.4, to: 26.4, into: slab(0, 10.6, 0.2) });
  kit.both(WALL).walls(slab(0, 11, 2.6), { from: 23.7, to: 24.4, bottom: true });
  for (let i = 0; i < 7; i++) {
    const [x, z] = at((i - 3) * 1.72, 2.25);
    for (const y of [14, 19.6])
      kit.near("limestone").lathe(
        [x, y, z],
        [
          [0, 0.3],
          [0.3, 0.2],
          [3.3, 0.18],
          [3.8, 0.42],
          [4.4, 0.62],
        ],
        8,
      );
  }
  for (const y of [14.9, 20.5])
    kit.near("limestone").bars(
      [at(-5.3, 0), at(-5.3, 2.4), at(5.3, 2.4), at(5.3, 0)].map(([x, z]): V3 => [x, y, z]),
      0.25,
      0.3,
    );
  for (const s of [-4.4, 0, 4.4])
    kit
      .near("limestone")
      .bar([at(s, 0.2)[0], 9, at(s, 0.2)[1]], [at(s, 2.2)[0], 12, at(s, 2.2)[1]], 0.9, 1);
  const [kx, kz] = at(0, -0.3);
  kit.near("bronze").lathe(
    [kx, 46.6, kz],
    [
      [0, 0.5],
      [0.8, 0.4],
      [1.6, 0.5],
      [2.4, 0.35],
      [2.7, 0.22],
      [3, 0.05],
    ],
    6,
  );
  // Its avant-corps and the winter garden to the north, the loggia to the south.
  hipped(
    kit,
    [
      [-38.4, 4.5],
      [-33.9, 14.7],
      [-29.8, 12.9],
      [-34.3, 2.8],
    ],
    { from: DEEP, eaves: 33, rise: 6.4, deep: 2.1, wall: WALL, roof: "slate" },
  );
  hipped(
    kit,
    [
      [-50.3, 22.7],
      [-46.1, 20.9],
      [-49.8, 12.5],
      [-53.9, 14.2],
    ],
    { from: DEEP, eaves: 33, rise: 3.4, deep: 2, wall: WALL, roof: "slate" },
  );
  windows(
    kit,
    [
      [-38.4, 4.5],
      [-33.9, 14.7],
      [-29.8, 12.9],
      [-34.3, 2.8],
    ],
    rows,
    { only: [3], least: 3 },
  );
  const garden: P2[] = [
    [-33.4, 4.8],
    [-31.9, 8.3],
    [-23.6, 4.8],
    [-25.2, 1.3],
  ];
  hipped(kit, garden, { from: DEEP, eaves: 28, rise: 1.4, deep: 1.6, wall: WALL, roof: "slate" });
  windows(
    kit,
    garden,
    [
      { y: 21.5, w: 1.1, h: 4, bay: 1.7 },
      { y: 14, w: 1, h: 3, bay: 2.8 },
    ],
    { only: [3] },
  );
  hipped(
    kit,
    [
      [-29.9, 23.9],
      [-28.3, 27.4],
      [-18.5, 23.1],
      [-20, 19.6],
    ],
    { from: DEEP, eaves: 18.6, rise: 1.6, deep: 1.7, wall: WALL, roof: "slate" },
  );
  windows(
    kit,
    [
      [-29.9, 23.9],
      [-28.3, 27.4],
      [-18.5, 23.1],
      [-20, 19.6],
    ],
    [rows[0]!, rows[1]!, { y: 14, w: 1, h: 3, bay: 2 }],
    { only: [1] },
  );
}

const TOWERS: readonly Tower[] = [
  // The great stair tower: a wide shaft, an open gallery, a slender second tower, the highest roof of all.
  {
    x: -57.8,
    z: 15.3,
    r: 4.1,
    from: DEEP,
    to: 47.5,
    wall: WALL,
    head: [0.8, 3.4],
    battlements: true,
    slits: [6, 13, 20, 27, 34, 45],
    around: 6,
  },
  {
    x: -57.8,
    z: 15.3,
    r: 2.9,
    from: 47,
    to: 55.5,
    wall: WALL,
    head: [0.4, 2.8],
    roof: 12.5,
    slits: [49.4, 53],
    around: 8,
  },
  { x: -60.6, z: 18.6, r: 0.9, from: 47, to: 57.4, wall: WALL, roof: 5, slits: [54] },
  // South, over the gorge.
  {
    x: -43,
    z: 32.4,
    r: 2.8,
    from: DEEP,
    to: 41.5,
    wall: WALL,
    head: [0.45, 3],
    roof: 11,
    slits: [4, 11, 18, 25, 32, 39],
    around: 7,
  },
  // Little ones that hang on the corners.
  ...(
    [
      [-74, 28.6],
      [-61.4, 46.3],
      [-22, 4.2],
      [-15.9, 17.7],
    ] as const
  ).map(([x, z]): Tower => ({
    x,
    z,
    r: 1.35,
    from: 26,
    corbel: 3.4,
    to: 36,
    wall: WALL,
    head: [0.2, 2.4],
    roof: 6.4,
    slits: [29, 33.8],
  })),
  // The knights' house, and beside the bower.
  {
    x: -3.5,
    z: -14.7,
    r: 2.1,
    from: DEEP,
    to: 33,
    wall: WALL,
    head: [0.35, 2.4],
    roof: 7,
    slits: [8, 15, 22, 30.6],
    around: 5,
  },
  {
    x: -22.7,
    z: -3,
    r: 1.7,
    from: DEEP,
    to: 23,
    wall: WALL,
    head: [0.25, 2],
    roof: 5.5,
    slits: [8, 14, 21],
  },
  {
    x: 2.5,
    z: 25.5,
    r: 2.6,
    from: DEEP,
    to: 15.5,
    wall: WALL,
    roof: 6.5,
    slits: [3, 8, 12.4],
    around: 7,
  },
  { x: -18.6, z: 25.4, r: 1.5, from: DEEP, to: 21, wall: WALL, roof: 6, slits: [6, 12, 18] },
];

/** The square tower with its corbelled gallery, a round one on top of it. */
function square(kit: Kit): void {
  const low: P2[] = [
    [16.1, -21.2],
    [19.8, -12.7],
    [28.1, -16.2],
    [24.4, -24.8],
  ];
  const high: P2[] = [
    [15.2, -21.6],
    [19.5, -11.7],
    [29.2, -15.9],
    [24.9, -25.8],
  ];
  kit.both(WALL).walls(low, { from: DEEP, to: 25.6, top: false });
  kit.both(WALL).walls(low, { from: 25.6, to: 27.6, into: high, top: false });
  kit.both(WALL).walls(high, { from: 27.6, to: 32.6 });
  kit.near("limestone").walls(inset(high, -0.2), { from: 32.1, to: 32.6, bottom: true });
  kit.near("limestone").walls(inset(high, -0.12), { from: 27.4, to: 27.8, bottom: true });
  windows(kit, high, [{ y: 28.7, w: 0.9, h: 2.4, bay: 1.7 }]);
  windows(kit, low, [
    { y: 3, w: 0.9, h: 2, bay: 5 },
    { y: 9.5, w: 0.9, h: 2.2, bay: 5 },
    { y: 15.6, w: 0.9, h: 2.4, bay: 5, twin: true },
    { y: 21.4, w: 0.9, h: 2.4, bay: 5, twin: true },
  ]);
  crown(kit, WALL, high, 32.6, 1, 1.3);
  const [x, z] = [22.1, -18.8];
  tower(kit, {
    x,
    z,
    r: 3.2,
    from: 32,
    to: 42.6,
    wall: WALL,
    head: [0.9, 3],
    battlements: true,
    slits: [35.4, 40.4],
    around: 10,
  });
  tower(kit, { x, z, r: 2.3, from: 42, to: 45.6, wall: WALL, roof: 5.2, slits: [43.6], around: 8 });
}

function wings(kit: Kit): void {
  const look = { wall: WALL, roof: "slate", from: DEEP } as const;
  // The knights' house, and the long gallery between it and the gate.
  const knights: [P2, P2, P2, P2] = [
    [-15.2, -13],
    [-11.6, -4.6],
    [-2.4, -8.6],
    [-6, -16.9],
  ];
  gabled(kit, [knights[0], knights[3], knights[2], knights[1]], {
    ...look,
    eaves: 26.4,
    rise: 5.2,
  });
  const rows = [
    { y: 8.4, w: 0.95, h: 2.3, bay: 3 },
    { y: 13, w: 0.95, h: 2.3, bay: 3 },
    { y: 17.6, w: 0.95, h: 2.4, bay: 3, twin: true },
    { y: 22, w: 0.95, h: 2.4, bay: 3 },
  ];
  windows(kit, knights, rows);
  const east: P2[] = [
    [3.7, -11.2],
    [1.8, -15.4],
    [-4.2, -12.8],
    [-2.4, -8.6],
  ];
  const west: P2[] = [
    [-14.7, -11.7],
    [-18.1, -10.2],
    [-15, -3.1],
    [-11.6, -4.6],
  ];
  for (const side of [east, west]) {
    hipped(kit, side, { ...look, eaves: 22.6, rise: 3.6, deep: 2 });
    windows(kit, side, rows.slice(0, 3), { least: 3 });
  }
  hipped(
    kit,
    [
      [-17, -7.8],
      [-22.7, -5.3],
      [-20.7, -0.7],
      [-15, -3.1],
    ],
    { ...look, eaves: 17, rise: 2.4, deep: 2 },
  );
  const gallery: [P2, P2, P2, P2] = [
    [-25.2, 1.3],
    [-23.6, 4.8],
    [19.3, -13.8],
    [17.8, -17.3],
  ];
  gabled(kit, gallery, { ...look, eaves: 16, rise: 3 });
  windows(
    kit,
    gallery,
    [
      { y: 1.6, w: 0.9, h: 1.8, bay: 4 },
      { y: 7.6, w: 1.5, h: 3, bay: 2.6 },
      { y: 12.2, w: 0.9, h: 2.2, bay: 2.6, twin: true },
    ],
    { least: 10 },
  );
  gabled(
    kit,
    [
      [24.9, -23.6],
      [26.2, -20.7],
      [42.6, -27.8],
      [41.3, -30.8],
    ],
    { ...look, eaves: 12, rise: 2.4 },
  );
  windows(
    kit,
    [
      [24.9, -23.6],
      [26.2, -20.7],
      [42.6, -27.8],
      [41.3, -30.8],
    ],
    [
      { y: 3, w: 0.8, h: 1.8, bay: 3 },
      { y: 7.8, w: 0.9, h: 2.4, bay: 2.6 },
    ],
    { least: 10 },
  );
  // The bower, south of the upper court.
  const bower: [P2, P2, P2, P2] = [
    [-12.3, 20.5],
    [-9.6, 27.2],
    [13.5, 17.6],
    [10.6, 10.9],
  ];
  gabled(kit, bower, { ...look, eaves: 13, rise: 5.6 });
  gabled(
    kit,
    [
      [4.6, 24.8],
      [-0.3, 26.9],
      [-4.6, 15.8],
      [0.3, 13.7],
    ],
    { ...look, eaves: 13, rise: 5 },
  );
  windows(kit, bower, [
    { y: -3, w: 0.8, h: 1.5, bay: 3.4 },
    { y: 1.6, w: 0.9, h: 2, bay: 3.2 },
    { y: 5.6, w: 0.95, h: 2.4, bay: 3.2, twin: true },
    { y: 9.6, w: 0.95, h: 2.2, bay: 3.2 },
  ]);
  hipped(
    kit,
    [
      [-12.3, 20.5],
      [-18.5, 23.1],
      [-16.6, 27.5],
      [-10.4, 24.8],
    ],
    { ...look, eaves: 10.6, rise: 2, deep: 2 },
  );
  // The upper court on its walls, the lower one before it.
  const upper: P2[] = [
    [21.6, 16.5],
    [30.5, 12.9],
    [27.1, 5],
    [31.3, 3.1],
    [29.8, -0.5],
    [31.7, -5],
    [29.7, -9.6],
    [24.9, -11.6],
    [19.3, -13.8],
    [-23, 4],
    [-16, 18],
    [-12, 21],
    [11, 15],
  ];
  kit.both("limestone").walls(upper, { from: DEEP, to: 6 });
  crown(kit, WALL, upper.slice(0, 8), 6, 0.9, 1.1);
  windows(kit, upper, [{ y: 0.4, w: 2, h: 3.8, bay: 4, frame: WALL }], {
    only: [2, 4, 5],
    least: 3,
  });
  const lower: P2[] = [
    [19, -20],
    [24, 16],
    [32, 14],
    [58, 2],
    [46, -29],
    [26, -24],
  ];
  kit.both("limestone").walls(lower, { from: DEEP - 6, to: 0 });
  crown(
    kit,
    WALL,
    [
      [31, 13.6],
      [54.5, 3],
    ],
    0,
    1,
    2.2,
  );
}

/** Red brick with a stepped gable between two round towers of pale stone. */
function gate(kit: Kit): void {
  const brick = "brickPlain";
  const middle: [P2, P2, P2, P2] = [
    [57.3, -10.8],
    [51.8, -23.8],
    [44.6, -20.7],
    [50.2, -7.8],
  ];
  gabled(kit, middle, {
    from: DEEP - 8,
    eaves: 16.6,
    rise: 6.4,
    wall: brick,
    roof: "slate",
    steps: 5,
  });
  const rows = [
    { y: 8.4, w: 1, h: 2.2, bay: 2.6, frame: "limestone" },
    { y: 12.6, w: 1, h: 2.4, bay: 2.6, frame: "limestone" },
  ] as const;
  windows(kit, middle, rows, { only: [0, 1, 2, 3] });
  // The way through, on both sides.
  const portal: Row[] = [{ y: 0, w: 3.8, h: 5.8, bay: 13, pane: "black", frame: "limestone" }];
  windows(kit, middle, portal, { only: [0, 2] });
  for (const wing of [
    [
      [41.3, -30.8],
      [46.7, -18.1],
      [52.5, -20.6],
      [47.1, -33.2],
    ],
    [
      [61, -0.8],
      [55.5, -13.6],
      [49.8, -11.2],
      [55.3, 1.6],
    ],
  ] as P2[][]) {
    kit.both(brick).walls(wing, { from: DEEP - 8, to: 11.4 });
    kit.near("limestone").walls(inset(wing, -0.3), { from: 10.7, to: 11.4, bottom: true });
    kit.near("limestone").walls(inset(wing, -0.2), { from: 6, to: 6.35, bottom: true });
    crown(kit, brick, wing, 11.4, 1.1, 1.3);
    kit.both("slate").walls(inset(wing, 1), { from: 11.4, to: 14, into: inset(wing, 3.1) });
    windows(kit, wing, [
      { y: 1.5, w: 0.95, h: 2, bay: 3 },
      { y: 7.2, w: 0.95, h: 2.4, bay: 2.8, twin: true },
    ]);
  }
  for (const [x, z] of [
    [47.4, -33.4],
    [61.7, -0.7],
  ] as const)
    tower(kit, {
      x,
      z,
      r: 2.1,
      from: DEEP - 8,
      to: 17.6,
      wall: "floodCream",
      head: [0.4, 2],
      battlements: true,
      roof: 3.4,
      slits: [2, 7, 12, 15.9],
      around: 6,
    });
  // The road climbs to it between low walls.
  const road: V3[] = [
    [53, -17, -0.2],
    [66, -27, -3],
    [80, -33, -9],
    [92, -32, -15],
    [103, -26, -21],
  ].map(([x, z, y]): V3 => [x!, y! - 9, z!]);
  kit.both("limestone").bars(road, 6.4, 18);
  for (const side of [-1, 1])
    kit.near("limestone").bars(
      road.map(([x, y, z]): V3 => [x + side * 1.4, y + 9.4, z + side * 2.7]),
      0.6,
      1.2,
    );
}

export const neuschwanstein: Model = {
  id: "neuschwanstein",
  marks: [1],
  at: [-6050, 953, -8615],
  far: 2600,
  build(kit) {
    palas(kit);
    square(kit);
    wings(kit);
    gate(kit);
    for (const t of TOWERS) tower(kit, t);
    // The crag it grows out of.
    crag(kit);
    // What an aircraft would hit: the Palas, the towers, the gate. Lower walls are in the map.
    kit.solid([-68, 18, 37.4], [-49.5, 18, 24.4], 21, 54);
    kit.solid([-49.5, 18, 24.4], [-18.8, 18, 10.9], 14.5, 54);
    kit.solid([-57.8, 40, 15.3], [-57.8, 66, 15.3], 8);
    kit.solid([-43, -9, 32.4], [-43, 51, 32.4], 5.5);
    kit.solid([22.1, -9, -18.8], [22.1, 50, -18.8], 9.5);
    kit.solid([-20, 4, -1.5], [18, 4, -15.5], 5, 28);
    kit.solid([-14, 10, -9], [-3, 10, -13.5], 9, 40);
    kit.solid([45, 2, -25], [57, 2, -5], 13, 34);
    kit.near("lineWhite").line(
      [
        [-57.8, 69, 15.3],
        [-57.8, 71, 15.3],
      ],
      0.05,
    );
  },
};

/** Rock from deep below up to the foot of the walls, flat on the top. */
function crag(kit: Kit): void {
  const rows = (level: "near" | "far", n: number, high: number): void => {
    const ring = resample(CRAG, n);
    const [cx, cz] = [-8, 5];
    const grid = Array.from({ length: high + 1 }, (_, k) => {
      const f = k / high;
      const y = -48 + 47 * f;
      return ring.map(([x, z], i): V3 => {
        const s = i / n;
        const [dx, dz] = [x - cx, z - cz];
        const l = Math.hypot(dx, dz) || 1;
        const wave =
          Math.sin(s * 63) * 2.2 + Math.sin(s * 151 + y * 0.12) * 1.5 + Math.sin(s * 25 + 1) * 3;
        const ledge = (k % 3) - 1;
        const off = (1 - f) * 52 + (1 - f * 0.75) * (wave - ledge * 1.8) - 1.5;
        return [
          x + (dx / l) * off,
          f === 1 ? -1 : y + Math.sin(s * 88 + k) * 0.9,
          z + (dz / l) * off,
        ];
      });
    });
    kit[level]("dolomite").grid(grid, (r, i) => [(i / n) * 2.4, -(grid[r]![i]![1] + 60) / 170]);
  };
  rows("near", 96, 14);
  rows("far", 24, 4);
  kit.both("lawn").flat(CRAG, -1.2);
}
function resample(outline: readonly P2[], n: number): P2[] {
  const long = outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const all = long.reduce((x, y) => x + y, 0);
  return Array.from({ length: n + 1 }, (_, i) => {
    let left = ((i % n) / n) * all;
    let k = 0;
    while (left > long[k]!) left -= long[k++]!;
    const [a, b] = [outline[k]!, outline[(k + 1) % outline.length]!];
    return [a[0] + ((b[0] - a[0]) * left) / long[k]!, a[1] + ((b[1] - a[1]) * left) / long[k]!];
  });
}
