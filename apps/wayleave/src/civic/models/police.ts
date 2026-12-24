/** The police post on its little corner, and the station with its tower, cells and cars. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, turned } from "../kit/model";
import {
  bench,
  bicycles,
  block,
  bush,
  circle,
  clutter,
  door,
  fence,
  figure,
  flag,
  gate,
  grown,
  hedge,
  lampPost,
  mast,
  pitched,
  railing,
  rect,
  type Spot,
  vehicle,
} from "../kit/parts";
import { picture, sign } from "../kit/signs";
import { band, blueLamp, darkness, flowerbed, pane } from "./care-parts";

/** A car of the police: white, a band of blue and yellow, the light on the roof. */
function patrol(kit: Kit, spot: Spot, kind: "car" | "van" = "car"): void {
  vehicle(kit, spot, "white", kind, "lampBlue");
  kit.at(spot.at, spot.yaw ?? 0, (k) => {
    const [x, long] = kind === "car" ? [0.905, 4.1] : [1.005, 5.3];
    for (const side of [-1, 1]) {
      k.near("blue").box([side * x, 0.66, 0], [0.02, 0.22, long]);
      k.fine("yellow").box([side * x * 1.006, 0.49, 0], [0.02, 0.12, long]);
    }
  });
}

// The post.

const HUB = { x: 3.6, z: 0.4, r: 4.3, high: 4.6 };
/** The face of the eight sides that looks at the street. */
const POST_FRONT = HUB.z - HUB.r * Math.cos(Math.PI / 8);
const GARAGE = { x: -6.6, wide: 4.2, z0: -2.6, z1: 5, high: 3.4 };
const CAMERA: V3 = [10, 7.4, -7.6];
const BEACON: V3 = [HUB.x, 10.55, HUB.z];

/** Eight sides of brick under a copper hat: the smallest arm of the law, with room for one car. */
export const policePost: Model = {
  item: "police-post",
  high: 11.4,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(3.6, -7.6, 8, 8.8) },
    { kind: "paved", ring: circle(HUB.x, HUB.z, 5.6, 8, Math.PI / 8) },
    { kind: "parking", ring: rect(GARAGE.x, -7.3, 4.6, 9.4) },
  ],
  trees: [
    [-9.6, 9],
    [9.8, 9.4],
    [1, 10],
  ],
  build(kit) {
    pavilion(kit);
    garage(kit);
    threeLocks(kit);
    fence(
      kit,
      [
        [-9.2, 0, -11.6],
        [-11.6, 0, -11.6],
        [-11.6, 0, 11.6],
        [11.6, 0, 11.6],
        [11.6, 0, -11.6],
        [8, 0, -11.6],
      ],
      1.1,
      "lineDark",
    );
    hedge(kit, [-10.9, -1], [-10.9, 10.9], 0.9, 0.7);
    hedge(kit, [10.9, -3], [10.9, 10.9], 0.9, 0.7);
    flowerbed(kit, [-2, -9.4], 1, "blue");
    flowerbed(kit, [9.3, -3.6], 0.8, "yellow");
    bench(kit, { at: [8.3, 0, 6], yaw: -Math.PI / 2 });
    lampPost(kit, [-2.6, 0, -6.4], 3.4);
    bush(kit, [-3, 0, 7.4], 0.8);
    // The camera's mast; the camera itself moves.
    kit.near("steelWhite").box([CAMERA[0], 3.6, CAMERA[2]], [0.16, 7.2, 0.16], false);
    kit.far("steelWhite").box([CAMERA[0], 3.6, CAMERA[2]], [0.3, 7.2, 0.3], false);
    kit.near("steelDark").box([CAMERA[0], 7.2, CAMERA[2]], [0.5, 0.12, 0.5]);
  },
  moving: [
    gate([GARAGE.x, 0, GARAGE.z0 + 0.1], 3.5, 2.8, "steelBlue"),
    // The camera looks up the street and down the street, and never at the bicycle.
    {
      build(kit) {
        const [x, y, z] = CAMERA;
        kit.near("white").box([x, y + 0.1, z - 0.3], [0.42, 0.38, 0.9]);
        kit.near("white").box([x, y + 0.34, z - 0.45], [0.5, 0.06, 0.95]);
        kit.near("black").box([x, y + 0.1, z - 0.77], [0.26, 0.24, 0.06]);
        kit.near("lineLampRed").lamp([x + 0.14, y + 0.24, z - 0.78], 0.05);
        kit.far("white").box([x, y + 0.1, z - 0.3], [0.42, 0.38, 0.9]);
      },
      move: (m, now) => turned(m, "y", 1.1 * Math.sin(now.time * 0.5 + now.seed * 7), CAMERA),
    },
    // The blue light goes round on the lantern.
    {
      build(kit) {
        const [x, y, z] = BEACON;
        kit.near("lampBlue").box([x, y, z], [1.1, 0.34, 0.34]);
        for (const side of [-1, 1]) kit.near("lineLampBlue").lamp([x + side * 0.6, y, z], 0.2);
        kit.far("lampBlue").box([x, y, z], [0.8, 0.4, 0.4]);
      },
      move: (m, now) => turned(m, "y", now.time * 4 + now.seed * 6, BEACON),
    },
  ],
  lamps: [
    { at: [HUB.x, 3.6, POST_FRONT - 2], range: 12, color: [8, 16, 34] },
    { at: [GARAGE.x, 3.2, -5], range: 9, color: [18, 17, 15] },
  ],
  gates: [{ at: [GARAGE.x, GARAGE.z0], way: [0, -1] }],
};

function pavilion(kit: Kit): void {
  const { x, z, r, high } = HUB;
  const eight = (by: number): P2[] => circle(x, z, r + by, 8, Math.PI / 8);
  kit.near("stoneGrey").walls(eight(0.22), { from: 0, to: 0.7 });
  kit.near("brickFront").walls(eight(0), { from: 0.7, to: high, top: false });
  kit.far("brickFront").walls(eight(0), { from: 0, to: high, top: false });
  // Quoins of stone at the eight corners.
  for (const [px, pz] of eight(0.02))
    kit.near("stone").box([px, high / 2, pz], [0.34, high, 0.34], false);
  band(kit, eight(0), high - 0.6, high - 0.15, "teal", 0.14);
  band(kit, eight(0), high - 0.15, high + 0.15, "stone", 0.42);
  const hat: readonly P2[] = [
    [0, r + 0.65],
    [0.5, r - 0.25],
    [1.5, r * 0.66],
    [2.5, r * 0.43],
    [3.6, 1.25],
  ];
  kit.near("copper").lathe([x, high + 0.1, z], hat, 8);
  kit.far("copper").lathe(
    [x, high, z],
    [
      [0, r + 0.6],
      [1.5, r * 0.62],
      [3.7, 1.2],
    ],
    8,
  );
  // Ribs on the hat.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    kit.near("lineTeal").line(
      hat.map(([y, q]): V3 => [x + Math.cos(a) * q, high + 0.12 + y, z + Math.sin(a) * q]),
      0.06,
    );
  }
  // The lantern that carries the light.
  kit.near("glassWarm").lathe(
    [x, 8.3, z],
    [
      [0, 1],
      [1.3, 1],
    ],
    8,
  );
  kit.far("copper").lathe(
    [x, 8.3, z],
    [
      [0, 1.1],
      [1.4, 1.1],
      [2, 0],
    ],
    8,
  );
  for (const [px, pz] of circle(x, z, 1.04, 8))
    kit.near("white").box([px, 8.95, pz], [0.12, 1.3, 0.12], false);
  kit.near("copper").lathe(
    [x, 9.55, z],
    [
      [0, 1.35],
      [0.15, 1.3],
      [0.55, 0.6],
      [0.75, 0.1],
    ],
    8,
  );
  kit.near("steelDark").box([x, 10.35, z], [0.14, 0.3, 0.14]);
  kit.near("gold").lathe(
    [x, 10.75, z],
    [
      [0, 0.02],
      [0.14, 0.13],
      [0.28, 0.02],
      [0.65, 0.01],
    ],
    8,
  );
  kit.near("brick").box([x + 2.4, 6.4, z + 1.8], [0.7, 3.4, 0.7]);
  kit.near("stone").box([x + 2.4, 8.15, z + 1.8], [0.92, 0.18, 0.92]);
  // Door with a little gable, the name, two lamps.
  const front = POST_FRONT;
  door(kit, { at: [x, 0, front] }, { wide: 1.4, high: 2.5, steps: 3, leaf: "glassWarm" });
  sign(kit.near("sign"), "police", [x, 3.95, front - 0.82], 2.6, 0.65);
  kit.near("steelDark").box([x, 3.95, front - 0.77], [2.75, 0.78, 0.08]);
  for (const side of [-1, 1])
    kit.near("copper").facing(
      [
        [x, 5.45, front - 0.95],
        [x + side * 1.7, 4.45, front - 0.95],
        [x + side * 1.7, 4.45, front + 0.6],
        [x, 5.45, front + 0.6],
      ],
      [side, 1.6, 0],
    );
  kit.near("stone").facing(
    [
      [x - 1.5, 4.45, front - 0.85],
      [x + 1.5, 4.45, front - 0.85],
      [x, 5.35, front - 0.85],
    ],
    [0, 0, -1],
  );
  picture(kit.fine("picture"), "star", [
    [x + 0.3, 5.05, front - 0.87],
    [x + 0.3, 4.5, front - 0.87],
    [x - 0.3, 4.5, front - 0.87],
    [x - 0.3, 5.05, front - 0.87],
  ]);
  for (const side of [-1, 1]) {
    kit.near("steelDark").box([x + side * 1.75, 2.55, front - 0.28], [0.1, 0.1, 0.6]);
    blueLamp(kit, [x + side * 1.75, 2.62, front - 0.55], 0.2);
  }
  // Windows with bars for whoever has to wait inside.
  pane(kit, { at: [x, 1.5, z + r * Math.cos(Math.PI / 8) + 0.04], yaw: Math.PI }, 1, 1.2, {
    bars: true,
  });
}

/** A shed of timber for the one car, its roof planted. */
function garage(kit: Kit): void {
  const { x, wide, z0, z1, high } = GARAGE;
  const zm = (z0 + z1) / 2;
  darkness(kit, [x - wide / 2 + 0.28, x + wide / 2 - 0.28], [z0 + 0.3, z1 - 0.3], 2.9, 1);
  patrol(kit, { at: [x, 0.08, 1.4] });
  for (const [px, pz, w, d] of [
    [x - wide / 2 + 0.12, zm, 0.24, z1 - z0],
    [x + wide / 2 - 0.12, zm, 0.24, z1 - z0],
    [x, z1 - 0.12, wide - 0.48, 0.24],
  ] as const) {
    kit.near("wood").box([px, high / 2, pz], [w, high, d], false);
    kit.far("wood").box([px, high / 2, pz], [w, high, d], false);
  }
  kit.near("wood").box([x, 3.1, z0 + 0.12], [wide, 0.6, 0.26]);
  kit.far("wood").box([x, 3.1, z0 + 0.12], [wide, 0.6, 0.26], false);
  for (const side of [-1, 1])
    kit.near("stone").box([x + side * (wide / 2 - 0.12), 1.4, z0], [0.4, 2.8, 0.36], false);
  const roof = rect(x, zm - 0.3, wide + 0.6, z1 - z0 + 0.9);
  kit.near("teal").walls(roof, { from: high, to: high + 0.35, top: false, bottom: true });
  kit.far("teal").walls(roof, { from: high, to: high + 0.35, top: false });
  kit.both("grass").flat(roof, high + 0.32);
  pane(kit, { at: [x - wide / 2, 1.5, 2.4], yaw: Math.PI / 2 }, 1.2, 1, { trim: "white" });
  kit.near("lampWhite").box([x, 3.1, z0 - 0.1], [0.8, 0.12, 0.14]);
}

/** Locked with a chain, a hoop and another chain. It is a police bicycle. */
function threeLocks(kit: Kit): void {
  const [x, z] = [7.3, -7.4];
  bicycles(kit, { at: [x, 0, z], yaw: Math.PI / 2 }, 1);
  const loop = (
    stuff: "lineRed" | "lineYellow" | "lineDark",
    cx: number,
    cy: number,
    r: number,
  ): void => {
    const points = Array.from({ length: 11 }, (_, i): V3 => [
      cx + Math.cos(i * 0.628) * r,
      cy + Math.sin(i * 0.628) * r * 1.2,
      z - 0.34,
    ]);
    kit.fine(stuff).line(points, 0.035, 0, 4);
    kit.fine("gold").box([cx, cy - r * 1.2, z - 0.36], [0.12, 0.15, 0.09]);
  };
  loop("lineRed", x - 0.5, 0.5, 0.2);
  loop("lineYellow", x, 0.65, 0.23);
  loop("lineDark", x + 0.5, 0.45, 0.19);
}

// The station.

const FRONT = -8;
const BACK = 6;
const EAVES = 12.2;
const TOWER = { x: 19.2, z: -7.4, r: 4 };
const MASTFOOT: V3 = [16.5, 0, 13.5];
const BAR: V3 = [-10.2, 1.05, -15.8];

/** The barrier of the car park goes up for those who may. */
const barrier: Moving = {
  build(kit) {
    const [x, y, z] = BAR;
    for (let i = 0; i < 7; i++) {
      const stuff = i % 2 ? "white" : "red";
      kit.near(stuff).box([x - 0.5 - i, y, z], [1, 0.18, 0.12]);
    }
    kit.far("red").box([x - 3.5, y, z], [7, 0.18, 0.12]);
    kit.near("steelDark").box([x + 0.45, y, z], [0.7, 0.34, 0.24]);
    kit
      .fine("lineLampRed")
      .lamp([x - 3.5, y + 0.17, z], 0.09)
      .lamp([x - 6.8, y + 0.17, z], 0.09);
  },
  move: (m, now) => turned(m, "z", -1.42 * now.open, BAR),
};

export const policeStation: Model = {
  item: "police-station",
  high: 27.5,
  ground: "grass",
  yard: [
    { kind: "parking", ring: rect(-15.2, -2, 16.4, 34) },
    { kind: "paved", ring: rect(6.5, -14, 25, 12) },
    { kind: "paved", ring: rect(12, 12, 8, 12) },
  ],
  trees: [
    [-3.5, -17],
    [22, -17],
    [22, 3],
    [22, 17],
    [3, 18],
    [-3, 18],
  ],
  build(kit) {
    mainHouse(kit);
    portal(kit);
    cornerTower(kit);
    cells(kit);
    radioMast(kit);
    carPark(kit);
    forecourt(kit);
  },
  moving: [
    barrier,
    flag([-4.2, 9.9, -14.6], "blue", "white"),
    // The radar, which has found nothing yet.
    {
      build(kit) {
        const [x, , z] = MASTFOOT;
        kit.near("steelWhite").box([x, 24.85, z], [3.6, 0.7, 0.2]);
        kit.near("steelRed").box([x, 24.85, z - 0.13], [3.7, 0.14, 0.05]);
        kit.near("steelDark").box([x, 24.4, z], [0.3, 0.4, 0.3]);
        kit.far("steelWhite").box([x, 24.85, z], [3.6, 0.7, 0.2]);
      },
      move: (m, now) => turned(m, "y", now.time * 1.6 + now.seed * 6, MASTFOOT),
    },
  ],
  lamps: [
    { at: [6.5, 3.8, -13], range: 16, color: [8, 17, 36] },
    { at: [-15, 4, -6], range: 18, color: [24, 23, 20] },
    { at: [20, 3, -13], range: 10, color: [26, 17, 9] },
  ],
  gates: [{ at: [-13.7, -15.8], way: [0, -1] }],
};

/** Grey stone below, red brick above, slate on top: it means to stay. */
function mainHouse(kit: Kit): void {
  const [x0, x1] = [-6, 19];
  const outline = rect((x0 + x1) / 2, (FRONT + BACK) / 2, x1 - x0, BACK - FRONT);
  const ground = 4.4;
  kit.near("stoneGrey").walls(outline, { from: 0, to: ground, top: false });
  kit.far("stoneGrey").walls(outline, { from: 0, to: ground, top: false });
  // Courses of rusticated stone.
  for (let y = 0.55; y < ground - 0.3; y += 0.75)
    kit.near("stoneGrey").walls(grown(outline, 0.09), { from: y, to: y + 0.14, bottom: true });
  kit.near("stone").walls(grown(outline, 0.22), { from: ground, to: ground + 0.35, bottom: true });
  kit.near("brickFront").walls(outline, { from: ground + 0.35, to: EAVES - 0.7, top: false });
  kit.far("brickFront").walls(outline, { from: ground, to: EAVES, top: false });
  band(kit, outline, EAVES - 1.05, EAVES - 0.55, "teal", 0.1);
  kit
    .near("stone")
    .walls(grown(outline, 0.3), { from: EAVES - 0.55, to: EAVES - 0.1, top: false, bottom: true });
  pitched(kit, [(x0 + x1) / 2, -1, x1 - x0, BACK - FRONT], {
    from: EAVES,
    high: 5.2,
    hip: 5,
    roof: "slate",
    over: 0.5,
  });
  // Pilasters of stone between pairs of windows.
  for (const x of [x0 + 0.2, -0.9, 13.6])
    for (const z of [FRONT - 0.08, BACK + 0.08])
      kit.near("stone").box([x, (ground + EAVES) / 2, z], [0.55, EAVES - ground - 1, 0.24], false);
  for (const x of [-4, -1.9, 0.6, 12.4, 14.6])
    pane(kit, { at: [x, 1.2, FRONT - 0.02] }, 1.15, 2.1, { round: true, bars: false });
  for (const z of [-5, -1, 3])
    pane(kit, { at: [x0 - 0.02, 1.2, z], yaw: Math.PI / 2 }, 1.2, 2.1, { round: true });
  for (const x of [11, 14, 17])
    pane(kit, { at: [x, 1.2, BACK + 0.02], yaw: Math.PI }, 1.1, 1.9, { bars: true });
  for (const x of [-3, 3.5, 12]) {
    kit.near("brick").box([x, 16.4, -0.5], [1.1, 3.4, 0.8]);
    kit.near("stone").box([x, 18.15, -0.5], [1.35, 0.22, 1.05]);
  }
  // Dormers to the street.
  for (const x of [-1.8, 14]) {
    const z = -6;
    kit.near("stone").box([x, 14, z + 0.6], [1.7, 1.5, 1.6]);
    pane(kit, { at: [x, 13.5, z - 0.22] }, 0.9, 0.9, { trim: "white", glass: "glassWarm" });
    kit.near("copper").lathe(
      [x, 14.75, z + 0.3],
      [
        [0, 1.25],
        [0.5, 0.7],
        [1.3, 0.03],
      ],
      4,
    );
  }
}

/** The middle steps forward: an arch, a balcony, a gable with the star, two blue lamps. */
function portal(kit: Kit): void {
  const x = 6.5;
  const z = FRONT - 1;
  const hole = arch(0, 0.001, 3, 3.3, 4.8, 12);
  const face: P2[] = [
    [-3.6, 0],
    [3.6, 0],
    [3.6, 5.2],
    [-3.6, 5.2],
  ];
  kit.near("stone").plate(face, [hole], [x, 0, z + 0.2], [1, 0, 0], [0, 1, 0], 0.4);
  for (const side of [-1, 1])
    kit.near("stone").box([x + side * 3.35, 2.6, z + 0.7], [0.5, 5.2, 0.7], false);
  kit
    .near("brickFront")
    .walls(rect(x, z + 0.55, 7.2, 1.1), { from: 5.2, to: EAVES - 0.1, top: false });
  kit.far("stone").box([x, 2.6, z + 0.5], [7.2, 5.2, 1], false);
  kit.far("brickFront").walls(rect(x, z + 0.55, 7.2, 1.1), { from: 5.2, to: EAVES, top: false });
  for (const side of [-1, 1]) {
    kit.near("stone").box([x + side * 3.55, 8.6, z - 0.05], [0.5, 7, 0.3], false);
    kit
      .near("stone")
      .bar([x + side * 4, EAVES, z - 0.15], [x, EAVES + 3.5, z - 0.15], 0.4, 0.4, true);
    kit.both("slate").facing(
      [
        [x, EAVES + 3.5, z - 0.05],
        [x + side * 4, EAVES, z - 0.05],
        [x + side * 4, EAVES, -3],
        [x, EAVES + 3.5, -3],
      ],
      [side, 1.2, 0],
    );
  }
  kit.both("stone").facing(
    [
      [x - 3.8, EAVES - 0.1, z - 0.02],
      [x + 3.8, EAVES - 0.1, z - 0.02],
      [x, EAVES + 3.35, z - 0.02],
    ],
    [0, 0, -1],
  );
  picture(kit.near("picture"), "star", [
    [x + 0.9, EAVES + 2.1, z - 0.06],
    [x + 0.9, EAVES + 0.3, z - 0.06],
    [x - 0.9, EAVES + 0.3, z - 0.06],
    [x - 0.9, EAVES + 2.1, z - 0.06],
  ]);
  // The door deep in the arch.
  kit.near("glassWarm").box([x, 2.3, FRONT - 0.08], [3.2, 4.6, 0.1], false);
  kit.near("steelBlue").box([x, 1.6, FRONT - 0.18], [2.4, 3.2, 0.08], false);
  for (const side of [-1, 1]) {
    kit.near("glassWarm").box([x + side * 0.6, 2.3, FRONT - 0.24], [0.7, 1, 0.04]);
    kit.fine("gold").box([x + side * 0.14, 1.4, FRONT - 0.26], [0.07, 0.4, 0.07]);
  }
  kit.fine("black").box([x, 1.6, FRONT - 0.25], [0.05, 3.2, 0.03]);
  const ring = arch(x, 0, 3.3, 3.3, 4.97, 12)
    .slice(1)
    .map(([a, b]): V3 => [a, b, z - 0.06]);
  kit.near("stone").bars(ring, 0.3, 0.3);
  for (let i = 0; i < 3; i++)
    kit
      .near("stoneGrey")
      .box(
        [x, 0.08 + i * 0.08, z - 1.4 + i * 0.4],
        [5.4 - i * 0.5, 0.16 + i * 0.16, 1.6 - i * 0.4],
        false,
      );
  sign(kit.near("sign"), "police", [x, 5.55, z - 0.5], 4.4, 1.1);
  kit.near("stone").box([x, 5.55, z - 0.4], [4.7, 1.35, 0.14]);
  // The balcony above, for addresses to the public that never come.
  kit.near("stone").box([x, 6.4, z - 0.55], [5.4, 0.25, 1.3]);
  railing(
    kit,
    [
      [x - 2.65, 6.52, z],
      [x - 2.65, 6.52, z - 1.15],
      [x + 2.65, 6.52, z - 1.15],
      [x + 2.65, 6.52, z],
    ],
    1,
    "lineDark",
    0.45,
  );
  for (const dx of [-2.55, 2.55])
    kit.near("stone").bar([x + dx, 5.4, z], [x + dx, 6.3, z - 0.9], 0.3);
  for (const side of [-1, 1]) {
    const px = x + side * 3.6;
    kit.near("stone").box([px, 0.7, z - 1.6], [0.8, 1.4, 0.8], false);
    kit.near("steelDark").box([px, 2.1, z - 1.6], [0.14, 1.4, 0.14], false);
    blueLamp(kit, [px, 2.9, z - 1.6], 0.34);
  }
}

/** Round, at the corner, with a needle of copper: seen from the other end of the town. */
function cornerTower(kit: Kit): void {
  const { x, z, r } = TOWER;
  const round = (by: number): P2[] => circle(x, z, r + by, 16, Math.PI / 16);
  kit.near("stoneGrey").walls(round(0.05), { from: 0, to: 4.4, top: false });
  kit.far("stoneGrey").walls(circle(x, z, r, 8), { from: 0, to: 4.4, top: false });
  for (let y = 0.55; y < 4.1; y += 0.75)
    kit.near("stoneGrey").walls(round(0.14), { from: y, to: y + 0.14, bottom: true });
  kit.near("stone").walls(round(0.3), { from: 4.4, to: 4.75, bottom: true });
  kit.near("brickFront").walls(round(0), { from: 4.75, to: 15.4, top: false, bay: 2 });
  kit.far("brickFront").walls(circle(x, z, r, 8), { from: 4.4, to: 16.4, top: false });
  band(kit, round(0), EAVES - 1.05, EAVES - 0.55, "teal", 0.14);
  // The lookout: arches all around under the needle.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    kit.at([x + Math.sin(a) * (r - 0.02), 15.4, z - Math.cos(a) * (r - 0.02)], -a, (k) => {
      pane(k, { at: [0, 0.3, -0.06] }, 1.2, 1.7, { round: true, glass: "glassWarm" });
    });
  }
  kit.near("brick").walls(round(0), { from: 15.4, to: 18.2, top: false });
  kit.near("stone").walls(round(0.45), { from: 18.2, to: 18.7, bottom: true });
  const needle: readonly P2[] = [
    [0, r + 0.6],
    [0.7, r - 0.4],
    [3.2, 1.9],
    [6.2, 0.6],
    [8, 0.08],
  ];
  kit.near("copper").lathe([x, 18.7, z], needle, 16);
  kit.far("copper").lathe(
    [x, 16.4, z],
    [
      [0, r + 0.5],
      [2.3, r - 0.2],
      [5, 2],
      [10.3, 0],
    ],
    8,
  );
  kit.near("gold").lathe(
    [x, 26.6, z],
    [
      [0, 0.02],
      [0.2, 0.25],
      [0.45, 0.03],
      [1, 0.01],
    ],
    8,
  );
  pane(kit, { at: [x, 1.3, z - r - 0.05] }, 1.1, 2, { round: true, glass: "glassWarm" });
  kit.near("steelDark").box([x, 3.9, z - r - 0.3], [0.1, 0.1, 0.6]);
  blueLamp(kit, [x, 3.95, z - r - 0.55], 0.24);
}

/** The cells look out on the car park, through bars. One guest has left. */
function cells(kit: Kit): void {
  const [x0, x1, z1, high] = [-4, 8, 16, 8.4];
  const outline = rect((x0 + x1) / 2, (BACK + z1) / 2, x1 - x0, z1 - BACK);
  block(kit, outline, { to: high, front: "stone", trim: "stoneGrey", plinth: 0.8 });
  band(kit, outline, high - 1.15, high - 0.7, "teal", 0.08);
  clutter(kit, [2, 11, 10, 8], high, 5, 8);
  for (const y of [1.6, 4.8]) {
    for (let i = 0; i < 4; i++)
      pane(kit, { at: [x0 - 0.04, y, BACK + 1.6 + i * 2.3], yaw: Math.PI / 2 }, 0.9, 1.1, {
        bars: true,
        trim: "stoneGrey",
      });
    for (let i = 0; i < 5; i++)
      pane(kit, { at: [x0 + 1.4 + i * 2.3, y, z1 + 0.04], yaw: Math.PI }, 0.9, 1.1, {
        bars: true,
        trim: "stoneGrey",
      });
  }
  // Sheets knotted end to end, from the second window on the upper floor.
  const z = BACK + 3.9;
  const way: V3[] = [
    [x0 - 0.05, 4.9, z],
    [x0 - 0.36, 4.75, z],
    [x0 - 0.34, 3.6, z + 0.12],
    [x0 - 0.3, 2.5, z - 0.08],
    [x0 - 0.36, 1.5, z + 0.1],
    [x0 - 0.5, 0.6, z],
  ];
  way.slice(1).forEach((p, i) => {
    kit.near(i % 2 ? "white" : "foam").bar(way[i]!, p, 0.46, 0.1, true);
    if (i) kit.near("white").box(way[i]!, [0.26, 0.28, 0.62]);
  });
  kit.fine("blue").box([x0 - 0.38, 2.9, z + 0.04], [0.06, 0.7, 0.34]);
  // His slippers, left where he landed, and footprints leading away.
  for (let i = 0; i < 7; i++)
    kit.fine("black").box([x0 - 0.9 - i * 0.7, 0.06, z + (i % 2) * 0.3], [0.3, 0.02, 0.14]);
}

/** A lattice of red and white, with drums and dishes. */
function radioMast(kit: Kit): void {
  const [x, , z] = MASTFOOT;
  const high = 24;
  const wide = (y: number): number => 1.6 - (1.1 * y) / high;
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const;
  const at = (i: number, y: number): V3 => {
    const [a, b] = corners[i % 4]!;
    return [x + a * wide(y), y, z + b * wide(y)];
  };
  for (let k = 0; k < 8; k++) {
    const [y0, y1] = [k * 3, k * 3 + 3];
    const stuff = k % 2 ? "lineWhite" : "lineRed";
    for (let i = 0; i < 4; i++) {
      kit.near(stuff).line([at(i, y0), at(i, y1)], 0.09);
      kit.near(stuff).line([at(i, y0), at(i + 1, y1)], 0.035);
      kit.fine(stuff).line([at(i + 1, y0), at(i, y1)], 0.035);
      kit.near(stuff).line([at(i, y1), at(i + 1, y1)], 0.04);
    }
    kit.far(stuff).line(
      [
        [x, y0, z],
        [x, y1, z],
      ],
      0.4,
    );
  }
  kit.near("concrete").box([x, 0.2, z], [4, 0.4, 4]);
  kit.near("steelDark").box([x, high + 0.1, z], [1.5, 0.2, 1.5]);
  for (const [y, dx, dz] of [
    [18, 0.9, -0.2],
    [20, -0.8, 0.4],
    [15, -0.3, -1],
  ] as const) {
    kit.near("white").pipe(
      [
        [x + dx, y, z + dz],
        [x + dx * 1.45, y, z + dz * 1.45],
      ],
      0.55,
      12,
    );
    kit.near("white").facing(
      circle(0, 0, 0.55, 12).map(([a, b]): V3 => [
        x + dx * 1.45 - (dz * a) / Math.hypot(dx, dz),
        y + b,
        z + dz * 1.45 + (dx * a) / Math.hypot(dx, dz),
      ]),
      [dx, 0, dz],
    );
  }
  kit.near("lineLampRed").lamp([x + 0.6, high + 0.45, z + 0.6], 0.16);
}

/** Cars in their bays behind the fence and the barrier, and the hut of who minds it. */
function carPark(kit: Kit): void {
  fence(
    kit,
    [
      [-18, 0, -15.8],
      [-23.4, 0, -15.8],
      [-23.4, 0, 19.4],
      [-7, 0, 19.4],
      [-7, 0, 9],
    ],
    2,
    "lineDark",
  );
  for (const z of [-7, -3.4, 0.2, 7.4, 11]) patrol(kit, { at: [-20.4, 0, z], yaw: -Math.PI / 2 });
  patrol(kit, { at: [-10, 0, -1], yaw: Math.PI / 2 }, "van");
  patrol(kit, { at: [-10, 0, 3], yaw: Math.PI / 2 }, "van");
  for (let i = 0; i < 4; i++) patrol(kit, { at: [-19 + i * 3, 0, 16.4], yaw: Math.PI });
  // The barrier's post, and the hut.
  kit.near("steelYellow").box([BAR[0] + 0.1, 0.55, BAR[2]], [0.5, 1.1, 0.5], false);
  kit.near("steelYellow").box([BAR[0] - 7.2, 0.45, BAR[2]], [0.2, 0.9, 0.2], false);
  const hut = rect(-20, -13.4, 2.6, 2.6);
  kit.near("brickPale").walls(hut, { from: 0, to: 1, top: false });
  kit.near("glassWarm").walls(hut, { from: 1, to: 2.4, top: false });
  kit.far("brickPale").walls(hut, { from: 0, to: 2.4, top: false });
  for (const [x, z] of hut) kit.near("white").box([x, 1.7, z], [0.16, 1.4, 0.16], false);
  kit.both("copper").lathe(
    [-20, 2.4, -13.4],
    [
      [0, 2.2],
      [0.3, 1.7],
      [1.1, 0.05],
    ],
    4,
  );
  figure(kit, { at: [-18.2, 0, -13.6], yaw: -0.4 }, "blue", "black");
  for (const x of [-16, -18.4]) {
    kit.near("orange").lathe(
      [x, 0.04, -9.8],
      [
        [0, 0.24],
        [0.7, 0.04],
      ],
      8,
    );
    kit.fine("white").lathe(
      [x, 0.04, -9.8],
      [
        [0.28, 0.17],
        [0.42, 0.13],
      ],
      8,
    );
  }
}

function forecourt(kit: Kit): void {
  mast(kit, [-4.2, 0, -14.6], 10);
  for (const [a, b] of [
    [-6, 1],
    [13.5, 23.2],
  ] as const) {
    railing(
      kit,
      [
        [a, 0, -19.2],
        [b, 0, -19.2],
      ],
      1.1,
      "lineDark",
      0.5,
    );
    hedge(kit, [a + 0.4, -18.4], [b - 0.4, -18.4], 0.8);
  }
  bench(kit, { at: [-1, 0, -11.5] });
  bicycles(kit, { at: [14, 0, -13.4] }, 6);
  lampPost(kit, [0.5, 0, -16.5]);
  lampPost(kit, [12.5, 0, -16.5]);
  hedge(kit, [23.3, -13], [23.3, 19.4], 1.1);
  hedge(kit, [-6.4, 19.4], [23.3, 19.4], 1.1);
  // A constable, and a dog who is also one.
  figure(kit, { at: [9.3, 0, -12.6], yaw: 0.2 }, "blue", "black");
  kit.fine("blue").lathe(
    [9.3, 1.68, -12.6],
    [
      [0, 0.16],
      [0.1, 0.17],
      [0.22, 0.02],
    ],
    8,
  );
  kit.fine("rust").box([10.1, 0.45, -12.7], [0.26, 0.3, 0.7]);
  kit.fine("rust").box([10.1, 0.72, -13.05], [0.22, 0.24, 0.28]);
  for (const dx of [-0.08, 0.08]) {
    kit.fine("black").box([10.1 + dx, 0.9, -13], [0.06, 0.16, 0.05]);
    for (const dz of [-0.28, 0.28])
      kit.fine("black").box([10.1 + dx, 0.15, -12.7 + dz], [0.07, 0.3, 0.07]);
  }
}

export const policeModels: readonly Model[] = [policePost, policeStation];
