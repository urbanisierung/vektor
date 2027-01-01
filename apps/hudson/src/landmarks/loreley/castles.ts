/** The castles of the gorge from Bingen down to Lahnstein. Plans as the map has them, heights as they look from the river. */
import type { V3 } from "@vektor/shell";
import type { Kit, Model } from "../kit/model";
import type { P2 } from "../kit/shape";
import { crown, gabled, tower, windows } from "../allgaeu/parts";
import { bowl, inset } from "../karlsruhe/parts";
import { DEEP, flag, type Fort, fort, outcrop, ruin } from "./fort";

const castle = (
  id: string,
  mark: number,
  at: V3,
  f: Fort,
  more?: (kit: Kit) => void,
  far = 2600,
): Model => ({
  id,
  marks: [mark],
  at,
  far,
  build(kit) {
    fort(kit, f);
    more?.(kit);
  },
});

/** White toll castle on its rock in the middle of the river, built like a ship against the ice. */
const pfalz: Model = {
  id: "pfalzgrafenstein",
  marks: [1],
  at: [1822, 0, 5206],
  far: 2400,
  build(kit) {
    const hull: P2[] = [
      [0.4, -16.3],
      [-12.8, -19.3],
      [-16.6, -6.8],
      [-2.6, 15],
      [15.7, 20.3],
      [15.6, 5.2],
    ];
    const rock = inset(hull, -7);
    kit.both("rockSchist").walls(inset(rock, -5), { from: -8, to: 1.2, into: rock });
    // The bow that splits the ice looks up the river.
    kit.both("dryStone").walls(inset(hull, -1.4), { from: -6, to: 4, into: hull, top: false });
    kit.both("marble").walls(hull, { from: 2, to: 12.4, top: false });
    windows(kit, hull, [
      { y: 7.6, w: 0.8, h: 1.1, bay: 3.2, flat: true, frame: "ligRed" },
      { y: 10.5, w: 0.9, h: 1.1, bay: 2.3, flat: true, frame: "ligRed", pane: "black" },
    ]);
    const eaves = inset(hull, -0.7);
    kit.near("steelBrown").walls(inset(hull, -0.35), { from: 11.9, to: 12.4, bottom: true });
    kit.both("slate").walls(eaves, { from: 12.4, to: 16.6, into: inset(hull, 4), top: false });
    kit
      .both("slate")
      .walls(inset(hull, 4), { from: 14, to: 16.6, into: inset(hull, 4), top: false });
    kit.both("dryStone").flat(inset(hull, 4), 6);
    // Little turrets at the corners, grown out of the walls, with pointed hats.
    hull.forEach(([x, z], i) =>
      tower(kit, {
        x,
        z,
        r: 1.9,
        from: 9.2,
        to: 15.4,
        wall: "marble",
        roof: i % 2 ? 5.4 : 6.6,
        corbel: 3,
        trim: "ligRed",
        slits: [12.6],
        around: 5,
        sides: 10,
      }),
    );
    // The keep with five sides came first, in 1327, and wears a baroque cap.
    const five: P2[] = [
      [4.6, -6],
      [-2.7, -1],
      [1.7, 5.4],
      [7.6, 6.1],
      [9, 0.4],
    ];
    kit.both("marble").walls(five, { from: 0, to: 25 });
    windows(kit, five, [
      { y: 18, w: 0.8, h: 1.3, bay: 4, flat: true, frame: "ligRed" },
      { y: 22, w: 0.9, h: 1.4, bay: 2.6, flat: true, frame: "ligRed" },
    ]);
    kit.near("ligRed").walls(inset(five, -0.35), { from: 24.4, to: 25, bottom: true });
    const [cx, cz] = [3.6, 1];
    kit.both("slate").walls(inset(five, -0.7), { from: 25, to: 27.4, into: inset(five, 2.2) });
    kit.both("slate").lathe([cx, 27.2, cz], [[0, 3.9], [0.8, 4.1], ...bowl(3.9, 3.6, 5, 1.2)], 10);
    kit.near("marble").lathe(
      [cx, 31, cz],
      [
        [0, 1.3],
        [2.4, 1.3],
      ],
      8,
    );
    kit.near("black").lathe(
      [cx, 31.6, cz],
      [
        [0, 1.34],
        [1.2, 1.34],
      ],
      8,
    );
    kit.both("slate").lathe(
      [cx, 33.3, cz],
      [
        [0, 1.7],
        [0.9, 1.3],
        [1.8, 0.5],
        [3.6, 0.05],
      ],
      8,
    );
    kit.solid([-3, 4, -14], [9, 4, 13], 24, 22, 3);
    kit.solid([cx, 0, cz], [cx, 34, cz], 8, 8, 3);
  },
};

/** White keep in the middle, and never taken: three wings around a court. */
const marksburg = castle(
  "marksburg",
  2,
  [-6486, 108, -15768],
  {
    wall: "ligCream",
    roof: "slate",
    rings: [
      {
        plan: [
          [-34, -6],
          [-18, -22],
          [10, -34],
          [38, -42],
          [52, -26],
          [34, -2],
          [22, 18],
          [14, 36],
          [-4, 42],
          [-26, 22],
        ],
        to: 3,
        stuff: "castleStone",
      },
    ],
    halls: [
      {
        plan: [
          [-33, 0],
          [-25, 12],
          [8, 9],
          [6, -3],
        ],
        eaves: 12,
        rise: 9,
        floors: 3,
      },
      {
        plan: [
          [6, -3],
          [13, 3],
          [4, 32],
          [-7, 30],
        ],
        eaves: 11,
        rise: 8,
        floors: 3,
      },
      {
        plan: [
          [-30, 10],
          [-24, 18],
          [-6, 31],
          [0, 22],
        ],
        eaves: 10,
        rise: 7,
        floors: 2,
      },
      {
        plan: [
          [16, -33],
          [26, -34],
          [28, -19],
          [18, -17],
        ],
        eaves: 5,
        rise: 6,
        floors: 1,
      },
    ],
    towers: [
      { x: 2, z: 33, r: 3.6, to: 13, roof: 8 },
      { x: -32, z: 3, r: 2.6, to: 15, roof: 6 },
      { x: 42, z: -36, r: 3, to: 7, roof: 5 },
    ],
  },
  (kit) => {
    // The butter churn: a square keep with a slender round one on top.
    const box: P2[] = [
      [-9, 7],
      [-3, 4],
      [0, 10],
      [-6, 13],
    ];
    kit.both("ligCream").walls(box, { from: 0, to: 27 });
    kit.near("limestone").walls(inset(box, -0.6), { from: 24.6, to: 27, bottom: true });
    crown(kit, "ligCream", inset(box, -0.5), 27, 1, 1.3);
    windows(kit, box, [
      { y: 14, w: 0.7, h: 1.5, bay: 8 },
      { y: 20, w: 0.7, h: 1.5, bay: 8 },
    ]);
    tower(kit, {
      x: -4.5,
      z: 8.5,
      r: 2,
      from: 26,
      to: 36,
      wall: "ligCream",
      head: [0.35, 1.8],
      battlements: true,
      slits: [30],
    });
    kit.solid([-4.5, 0, 8.5], [-4.5, 36, 8.5], 7, 7, 3);
    flag(kit, [-4.5, 36, 8.5], 7, ["red", "white"]);
  },
  3200,
);

const rheinstein = castle(
  "rheinstein",
  3,
  [8451, 52, 15150],
  {
    wall: "castleStone",
    roof: "slate",
    rings: [
      {
        plan: [
          [3.5, -16],
          [-4.9, -18.1],
          [-14.3, -24.9],
          [-20.2, -22.9],
          [-9.9, 1.5],
          [-10.4, 11.9],
          [-14, 19],
          [0.3, 24.7],
          [6.3, 11.2],
          [26, 5.4],
          [25.8, -0.2],
          [14.3, -11.5],
        ],
        to: 7,
      },
      {
        plan: [
          [-9.9, 1.5],
          [6.5, -3.1],
          [6, -8],
          [-5, -16],
          [-16, -11.6],
        ],
        to: 15,
      },
    ],
    towers: [
      { x: -13, z: -19, r: 3.4, to: 21, head: [0.5, 2.4], battlements: true },
      { x: -11, z: 15, r: 2.9, to: 17, head: [0.4, 2.2], battlements: true },
      { x: 15, z: -5, r: 2.3, to: 13, head: [0.4, 2], battlements: true },
    ],
    keeps: [{ x: -1, z: 20, side: 7, to: 10, yaw: 0.3 }],
  },
  (kit) => {
    windows(
      kit,
      [
        [-9.9, 1.5],
        [6.5, -3.1],
        [6, -8],
        [-5, -16],
        [-16, -11.6],
      ],
      [
        { y: 9.5, w: 1, h: 2.2, bay: 3 },
        { y: 4.5, w: 1, h: 2.2, bay: 3 },
      ],
    );
    flag(kit, [-13, 21, -19], 6, ["black", "red", "gold"]);
  },
);

const reichenstein = castle("reichenstein", 4, [8099, 35, 13865], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [26, 20],
        [9, -23],
        [14, -27],
        [-18.6, -16.5],
        [-20, 0],
        [-7, 21],
        [0, 27],
        [11, 31],
      ],
      to: 7,
    },
  ],
  halls: [
    {
      plan: [
        [-18, -14],
        [8, -22],
        [11, -12],
        [-16, -2],
      ],
      eaves: 14,
      rise: 6,
      steps: 4,
      floors: 3,
    },
    {
      plan: [
        [-19, 0],
        [-8, -4],
        [0, 16],
        [-8, 20],
      ],
      eaves: 11,
      rise: 5,
      steps: 4,
    },
  ],
  towers: [
    { x: 9, z: -23, r: 3.2, to: 20, head: [0.5, 2.2], battlements: true },
    { x: 8, z: 28, r: 3, to: 12, head: [0.4, 2], battlements: true },
    { x: -19, z: -6, r: 2.2, to: 19, head: [0.4, 2], battlements: true },
  ],
  keeps: [{ x: 15, z: 8, side: 8, deep: 9, to: 21, yaw: 0.35 }],
});

const sooneck = castle("sooneck", 5, [6061, 133, 12278], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [-21, -12],
        [-34, 8.6],
        [-8, 19],
        [8.4, 24.5],
        [17, 11],
        [26, 1.5],
        [33, -15],
        [26, -21],
        [4, -23],
      ],
      to: 6,
    },
  ],
  halls: [
    {
      plan: [
        [-18, -8],
        [-10, -16],
        [8, -4],
        [2, 6],
      ],
      eaves: 13,
      rise: 6,
      steps: 4,
      floors: 3,
    },
  ],
  towers: [
    { x: -28, z: 7, r: 2.6, to: 11, head: [0.4, 2], battlements: true },
    { x: 28, z: -16, r: 2.6, to: 10, head: [0.4, 2], battlements: true },
    { x: 7, z: 20, r: 2.4, to: 10, head: [0.4, 2], battlements: true },
  ],
  keeps: [{ x: 8, z: 3, side: 10, to: 24, yaw: 0.5 }],
});

/** Burnt by the French in 1689 and left as it was. */
const ehrenfels: Model = {
  id: "ehrenfels",
  marks: [6],
  at: [9995, 60, 17158],
  far: 2200,
  build(kit) {
    const wall = "dryStone" as const;
    outcrop(
      kit,
      [
        [24.7, -7.8],
        [-7.3, -23.5],
        [-28.8, 9],
        [1.5, 16.4],
        [29.8, -4.1],
      ],
      -3,
    );
    ruin(
      kit,
      [
        [24.7, -7.8],
        [9, -15.5],
        [-7.3, -23.5],
        [-16, -12],
        [-26.8, 1.4],
        [-28.8, 9],
      ],
      [20, 27, 27, 17, 20, 14],
      wall,
      3,
    );
    ruin(
      kit,
      [
        [-28.8, 9],
        [-17, 16.5],
        [1.5, 16.4],
        [20, 13.7],
        [29.8, -4.1],
        [24.7, -7.8],
      ],
      [14, 6, 5, 9, 12, 20],
      wall,
      2,
    );
    ruin(
      kit,
      [
        [-14, -8],
        [-10, 8],
        [12, 6],
      ],
      [12, 14, 9],
      wall,
      1.6,
    );
    for (const [x, z] of [
      [24.7, -7.8],
      [-7.3, -23.5],
    ] as const) {
      tower(kit, { x, z, r: 4.2, from: DEEP, to: 31, wall, slits: [10, 18, 26], sides: 14 });
      kit.solid([x, 0, z], [x, 31, z], 8, 8, 3);
    }
  },
};

/** On its own small rock at the mouth of the gorge. */
const mouse: Model = {
  id: "maeuseturm",
  marks: [7],
  at: [10018, 0, 17540],
  far: 1800,
  build(kit) {
    const yellow = "ligOchre" as const;
    kit.both("rockSchist").walls(
      [
        [-16, -8],
        [-4, -12],
        [15, -7],
        [17, 5],
        [4, 11],
        [-13, 8],
      ],
      {
        from: -6,
        to: 1.6,
        into: [
          [-10, -5],
          [-3, -7],
          [10, -5],
          [11, 3],
          [3, 7],
          [-8, 5],
        ],
      },
    );
    const box: P2[] = [
      [3.9, -4.4],
      [3.9, 3.6],
      [-3.7, 3.6],
      [-3.7, -4.4],
    ];
    kit.both(yellow).walls(box, { from: 0, to: 20 });
    kit.near(yellow).walls(inset(box, -0.5), { from: 18.2, to: 20, bottom: true });
    crown(kit, yellow, inset(box, -0.4), 20, 1, 1.4);
    windows(kit, box, [
      { y: 5, w: 0.9, h: 1.9, bay: 3.2 },
      { y: 9.5, w: 0.9, h: 1.9, bay: 3.2 },
      { y: 14, w: 0.9, h: 1.9, bay: 3.2 },
    ]);
    tower(kit, {
      x: 4.6,
      z: 0.2,
      r: 1.9,
      from: 0,
      to: 24.6,
      wall: yellow,
      head: [0.35, 1.8],
      battlements: true,
      slits: [6, 12, 17],
    });
    for (const [x, z] of [
      [-3.7, -4.4],
      [-3.7, 3.6],
    ] as const)
      tower(kit, {
        x,
        z,
        r: 0.9,
        from: 16,
        to: 22.4,
        corbel: 2,
        wall: yellow,
        roof: 2.6,
        slits: [19],
        around: 3,
        sides: 8,
      });
    kit.solid([0, 0, -0.4], [0, 24, -0.4], 11, 9, 3);
  },
};

/** Red walls in front, a round and a square tower, and the town of Oberwesel below. */
const schoenburg = castle("schoenburg", 9, [-560, 92, 3200], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [-34, -40],
        [-12, -44],
        [4, -30],
        [6, -8],
        [24, 6],
        [40, 16],
        [36, 42],
        [14, 46],
        [-6, 34],
        [-30, 14],
        [-36, -10],
      ],
      to: 5,
    },
  ],
  halls: [
    {
      plan: [
        [24, 18],
        [32, 34],
        [2, 34],
        [-4, 16],
      ],
      eaves: 11,
      rise: 6,
    },
    {
      plan: [
        [-30, -44],
        [-12, -44],
        [-12, -28],
        [-29, -30],
      ],
      eaves: 13,
      rise: 9,
      floors: 3,
    },
    {
      plan: [
        [-34, -6],
        [-24, -18],
        [-18, -10],
        [-30, 2],
      ],
      eaves: 10,
      rise: 7,
    },
  ],
  towers: [
    { x: -17, z: 4, r: 4.6, to: 24, head: [0.5, 2.4], battlements: true },
    { x: 36, z: 38, r: 3, to: 9, roof: 6 },
  ],
  keeps: [{ x: -27, z: 20, side: 9, deep: 11, to: 21, yaw: 0.9, wall: "ligRose" }],
});

/** A castle of the Prussian king, ochre and toothed like a toy. */
const stolzenfels = castle(
  "stolzenfels",
  11,
  [-10557, 55, -19221],
  {
    wall: "floodYellow",
    roof: "roofPale",
    rings: [
      {
        plan: [
          [-13, -20],
          [-8, -19],
          [13, -5],
          [16, 8],
          [19, 20],
          [6, 24],
          [-5, 30],
          [-13, 26],
          [-17, -10],
        ],
        to: 9,
      },
      {
        plan: [
          [-12, -8],
          [5, -12],
          [9, 4],
          [-9, 8],
        ],
        to: 15,
      },
      {
        plan: [
          [-10, 8],
          [8, 5],
          [13, 19],
          [-7, 26],
        ],
        to: 13,
      },
    ],
    towers: [
      { x: -14, z: -9, r: 2.4, to: 20, head: [0.35, 1.8], battlements: true, sides: 8 },
      { x: 9, z: -6, r: 2.2, to: 18, head: [0.35, 1.8], battlements: true, sides: 8 },
      { x: 18, z: 19, r: 2.4, to: 14, head: [0.35, 1.8], battlements: true, sides: 8 },
      { x: -11, z: 25, r: 2.2, to: 16, head: [0.35, 1.8], battlements: true, sides: 8 },
    ],
    keeps: [{ x: 1, z: -14, side: 8.5, deep: 9.5, to: 29, yaw: 0.2 }],
  },
  (kit) => {
    const fronts: readonly (readonly P2[])[] = [
      [
        [-12, -8],
        [5, -12],
        [9, 4],
        [-9, 8],
      ],
      [
        [-10, 8],
        [8, 5],
        [13, 19],
        [-7, 26],
      ],
    ];
    fronts.forEach((plan, i) =>
      windows(kit, plan, [
        { y: 10 - i * 2, w: 1.2, h: 2.4, bay: 3 },
        { y: 5 - i, w: 1.2, h: 2.4, bay: 3 },
      ]),
    );
    // The chapel stands before it, two slim towers with open tops.
    outcrop(
      kit,
      [
        [37, -6],
        [51, -8],
        [52, 0],
        [37, 2],
      ],
      -4,
    );
    gabled(
      kit,
      [
        [37, 2],
        [37, -6],
        [51, -8],
        [52, 0],
      ],
      { from: DEEP, eaves: 9, rise: 5, wall: "ligRose", roof: "slate" },
    );
    for (const z of [-5, 1])
      tower(kit, {
        x: 50,
        z,
        r: 1.5,
        from: DEEP,
        to: 17,
        wall: "ligRose",
        roof: 6,
        slits: [6, 13],
        sides: 8,
      });
  },
);

const lahneck = castle("lahneck", 12, [-9112, 62, -19601], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [-19, -14],
        [-1.5, -18.6],
        [14, -17],
        [24, -7],
        [24, 0],
        [15, 16],
        [-10, 20],
        [-19, 12],
      ],
      to: 8,
    },
  ],
  halls: [
    {
      plan: [
        [-17, -12],
        [-8, -15],
        [-5, 16],
        [-14, 17],
      ],
      eaves: 15,
      rise: 7,
      floors: 3,
    },
    {
      plan: [
        [-4, -17],
        [12, -16],
        [12, -7],
        [-4, -6],
      ],
      eaves: 14,
      rise: 7,
      floors: 3,
    },
  ],
  towers: [
    { x: 22, z: -3, r: 3.2, to: 16, head: [0.4, 2], battlements: true },
    { x: -15, z: 18, r: 2.4, to: 17, roof: 7 },
  ],
  // Five sides, the sharp one towards the hill.
  keeps: [{ x: 6, z: 8, side: 9, to: 29, yaw: 0.6 }],
});

const stahleck = castle("stahleck", 13, [1843, 92, 7950], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [-32, 4],
        [-10, -14],
        [14, -30],
        [30, -12],
        [14, 8],
        [2, 20],
        [-12, 30],
      ],
      to: 5,
    },
  ],
  halls: [
    {
      plan: [
        [8, -26],
        [16, -30],
        [27, -14],
        [20, -7],
      ],
      eaves: 11,
      rise: 8,
      floors: 3,
    },
    {
      plan: [
        [-22, 9],
        [-16, 3],
        [9, -15],
        [15, -7],
      ],
      eaves: 10,
      rise: 8,
      floors: 2,
    },
    {
      plan: [
        [-30, 6],
        [-21, 9],
        [-10, 23],
        [-14, 28],
      ],
      eaves: 8,
      rise: 7,
      floors: 2,
    },
  ],
  towers: [
    { x: -6, z: 11, r: 4.6, to: 23, roof: 9 },
    { x: 24, z: -24, r: 2.4, to: 12, roof: 6 },
  ],
});

/** The largest of them all until it was blown up in 1797. */
const rheinfels: Model = {
  id: "rheinfels",
  marks: [14],
  at: [-2468, 70, -2655],
  far: 2600,
  build(kit) {
    const wall = "dryStone" as const;
    outcrop(
      kit,
      [
        [-78, -84],
        [44, -8],
        [58, 6],
        [44, 40],
        [-4, 40],
        [-50, -10],
        [-84, -62],
      ],
      -2,
    );
    ruin(
      kit,
      [
        [-78, -90],
        [-52, -78],
        [-30, -52],
        [-6, -34],
        [18, -22],
        [40, -4],
      ],
      [9, 7, 12, 14, 8, 6],
      wall,
      3,
    );
    ruin(
      kit,
      [
        [-78, -90],
        [-90, -66],
        [-74, -36],
        [-48, -12],
        [-26, 12],
        [2, 36],
        [26, 44],
      ],
      [9, 5, 7, 6, 9, 5, 7],
      wall,
      3,
    );
    ruin(
      kit,
      [
        [-42, -20],
        [-36, -40],
        [-14, -32],
        [-20, -8],
        [-42, -20],
      ],
      [20, 25, 23, 17, 20],
      wall,
      2.4,
    );
    ruin(
      kit,
      [
        [-60, -44],
        [-50, -62],
        [-34, -50],
      ],
      [16, 21, 14],
      wall,
      2,
    );
    for (const [x, z, r, to] of [
      [-38, -36, 4, 27],
      [-72, -78, 4.6, 13],
      [14, 38, 3.4, 21],
    ] as const) {
      tower(kit, { x, z, r, from: DEEP, to, wall, slits: [to - 5, to - 12] });
      kit.solid([x, 0, z], [x, to, z], r * 1.8, r * 1.8, 3);
    }
    fort(kit, {
      wall: "ligCream",
      roof: "slate",
      halls: [
        {
          plan: [
            [30, 6],
            [42, 12],
            [32, 34],
            [20, 26],
          ],
          eaves: 11,
          rise: 7,
          floors: 3,
        },
        {
          plan: [
            [44, -2],
            [56, 4],
            [44, 26],
            [34, 20],
          ],
          eaves: 9,
          rise: 6,
        },
      ],
    });
  },
};

const maus = castle("maus", 16, [-3137, 102, -4645], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [1, -17],
        [-12, -18],
        [-15, 0],
        [-12, 11],
        [15, 16],
        [18, 6],
        [6, -4],
      ],
      to: 9,
    },
  ],
  halls: [
    {
      plan: [
        [-12, -16],
        [-2, -15],
        [-5, 4],
        [-13, 2],
      ],
      eaves: 14,
      rise: 7,
      steps: 3,
      floors: 3,
    },
    {
      plan: [
        [-11, 4],
        [-9, 11],
        [14, 15],
        [15, 7],
      ],
      eaves: 12,
      rise: 6,
      steps: 3,
    },
  ],
  towers: [
    { x: 1, z: -6, r: 3.9, to: 30, head: [0.5, 2.4], battlements: true },
    { x: -12, z: -17, r: 1.9, to: 17, roof: 6 },
    { x: 16, z: 12, r: 1.9, to: 14, roof: 5 },
  ],
});

/** Round keep towards the hill, two slim towers and a high house towards the river. */
const katz = castle(
  "katz",
  17,
  [-1140, 96, -2456],
  {
    wall: "castleStone",
    roof: "slate",
    rings: [
      {
        plan: [
          [-27, 6],
          [-10, -12],
          [8, -26],
          [24, -14],
          [34, 8],
          [30, 22],
          [-8, 32],
          [-24, 24],
        ],
        to: 4,
      },
    ],
    halls: [
      {
        plan: [
          [-24, 13],
          [-10, 8],
          [-6, 24],
          [-20, 29],
        ],
        eaves: 17,
        rise: 9,
        steps: 5,
        floors: 4,
      },
      {
        plan: [
          [-10, 8],
          [-3, -2],
          [10, -17],
          [15, -10],
        ],
        eaves: 11,
        rise: 7,
        floors: 2,
      },
    ],
    towers: [
      { x: 9, z: 1, r: 5.2, to: 25, head: [0.6, 2.8], battlements: true },
      { x: -25, z: 13, r: 2.3, to: 21, roof: 8 },
      { x: -20, z: 30, r: 2.3, to: 21, roof: 8 },
      { x: 32, z: 15, r: 2.6, to: 8, roof: 5 },
    ],
  },
  undefined,
  3200,
);

const gutenfels = castle("gutenfels", 18, [1814, 73, 4691], {
  wall: "castleStone",
  roof: "slate",
  rings: [
    {
      plan: [
        [28, -24],
        [-14, -26],
        [-32, 4],
        [-26, 24],
        [14, 28],
        [30, 8],
      ],
      to: 2,
    },
    {
      plan: [
        [12.6, -8.6],
        [-6.8, -13.2],
        [-11.8, 8.5],
        [7.6, 13],
      ],
      to: 17,
    },
  ],
  halls: [
    {
      plan: [
        [-28, 6],
        [-18, 2],
        [-14, 18],
        [-24, 22],
      ],
      eaves: 8,
      rise: 5,
    },
  ],
  keeps: [{ x: 10, z: -4, side: 9, to: 31, yaw: -0.22 }],
});

/** Two castles of one family, a wall between them: the hostile brothers. */
const brothers: Model = {
  id: "sterrenberg",
  marks: [19],
  at: [-7540, 118, -9262],
  far: 2600,
  build(kit) {
    fort(kit, {
      wall: "castleStone",
      roof: "slate",
      halls: [
        {
          plan: [
            [-74, -62],
            [-64, -70],
            [-54, -58],
            [-64, -50],
          ],
          eaves: 7,
          rise: 5,
        },
        {
          plan: [
            [64, 44],
            [76, 38],
            [88, 58],
            [76, 66],
          ],
          eaves: 15,
          rise: 7,
          floors: 3,
        },
      ],
      rings: [
        {
          plan: [
            [-120, -58],
            [-80, -84],
            [-50, -66],
            [-44, -32],
            [-70, -16],
            [-112, -34],
          ],
          to: 3,
        },
        {
          plan: [
            [56, 40],
            [80, 30],
            [104, 56],
            [92, 78],
            [64, 70],
          ],
          to: 5,
        },
      ],
      keeps: [
        { x: -84, z: -48, side: 9, to: 24, yaw: 0.4, wall: "ligCream" },
        { x: 92, z: 62, side: 9, deep: 12, to: 23, yaw: -0.5 },
      ],
    });
    // The wall between the two.
    ruin(
      kit,
      [
        [-30, -40],
        [-22, -12],
        [-10, 18],
      ],
      [12, 13, 10],
      "dryStone",
      3,
    );
  },
};

export const CASTLES: readonly Model[] = [
  pfalz,
  marksburg,
  rheinstein,
  reichenstein,
  sooneck,
  ehrenfels,
  mouse,
  schoenburg,
  stolzenfels,
  lahneck,
  stahleck,
  rheinfels,
  maus,
  katz,
  gutenfels,
  brothers,
];
