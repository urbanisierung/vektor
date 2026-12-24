/**
 * The thin towers south of Central Park: Central Park Tower with its arm out to the east, Steinway with feathered steps down to the
 * south, 432 Park with its square windows, One57 with its falling curves, 220 Central Park South in limestone. And the Brooklyn Tower,
 * six-sided in dark bronze behind the domed bank. The plans are the map's, in metres along the street grid.
 */
import type { Kit, Model } from "./kit/model";
import { piers } from "./kit/piers";
import { circle, type Outline, type P2, rect, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

/** x from, x to, z from, z to. */
type Plot = readonly [number, number, number, number];

const plan = ([x0, x1, z0, z1]: Plot): P2[] => rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);

function block(kit: Kit, stuff: StuffName, outline: Outline, from: number, to: number): void {
  kit.both(stuff).walls(outline, { from, to, top: false });
  kit.both("roof").flat(outline, to);
}
/** Bars round an outline at height `y`. */
function belt(
  kit: Kit,
  stuff: StuffName,
  outline: Outline,
  y: number,
  wide: number,
  high: number,
): void {
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    kit.near(stuff).bar([a[0], y, a[1]], [b[0], y, b[1]], wide, high);
  });
}
function lights(kit: Kit, stuff: "lineLamp" | "lineLampWarm", outline: Outline, y: number): void {
  for (const [x, z] of outline) kit.both(stuff).lamp([x, y, z], 0.35);
}

// Central Park Tower
const SHAFT: Outline = [
  [-2, 10],
  [-5.3, 10],
  [-5.3, -10],
  [-1, -10],
  [-1, -14.6],
  [17.2, -14.6],
  [17.2, 15.1],
  [-2, 15.1],
];

function centralPark(kit: Kit): void {
  // The store below.
  for (const [plot, high] of [
    [[-42.5, 17.1, -22, -17], 23],
    [[17.2, 40.2, -21.9, 39], 27.2],
  ] as const)
    block(kit, "curtain", plan(plot), -4, high);
  block(
    kit,
    "curtain",
    [
      [-42, 24],
      [-42, -17],
      [17.1, -17],
      [17.1, 39],
      [-28, 39],
      [-28, 24],
    ],
    -4,
    44,
  );
  block(kit, "curtain", SHAFT, 44, 468);
  kit.both("steelPale").walls(SHAFT, { from: 468, to: 472, top: false });
  kit.both("roof").flat(SHAFT, 469);
  for (const [plot, high] of [
    [[-5.2, 17.2, 15.1, 23.5], 127],
    [[-24.4, -5.4, -14.3, -2.3], 163],
    [[-5.4, -2.2, -2.2, 6], 237],
    [[-5.3, -1.1, -14.3, -10.1], 332],
  ] as const)
    block(kit, "curtain", plan(plot), 44, high);
  // The arm that reaches out over the neighbour from 89 m up.
  const arm = plan([17.2, 25.7, -10, 14.6]);
  kit.both("curtain").walls(arm, { from: 89, to: 433, bottom: true });
  for (const outline of [SHAFT, arm]) {
    const top = outline === arm ? 433 : 468;
    piers(kit.near("chrome"), outline, {
      from: outline === arm ? 89 : 44,
      to: top,
      bay: 3,
      every: 1,
      wide: 0.22,
      proud: 0.18,
    });
    piers(kit.far("chrome"), outline, {
      from: outline === arm ? 89 : 44,
      to: top,
      bay: 10,
      every: 1,
      wide: 0.7,
      proud: 0.2,
    });
    for (const y of [89.4, 180, 270, 364, top])
      if (y <= top) belt(kit, "steelPale", outline, y, 0.7, 2.4);
  }
  lights(kit, "lineLamp", SHAFT, 472.4);
  kit.both("lineLampRed").lamp([6, 474, 0], 0.5);
}

// Steinway, 111 West 57th: each strip from north to south ends lower than the one before.
const STRIPS = [
  [-23.9, 435],
  [-19.4, 417],
  [-17.8, 405],
  [-16, 393],
  [-14.3, 383],
  [-12.6, 373],
  [-10.9, 358],
  [-9.2, 343],
  [-7.5, 328],
  [-5.7, 308],
  [-4, 283],
  [-2.3, 248],
  [-0.6, 200],
] as const;
const SOUTH = 1.1;

function steinway(kit: Kit): void {
  const [west, east] = [-12.3, 5.9];
  STRIPS.forEach(([z0, high], i) => {
    const z1 = STRIPS[i + 1]?.[0] ?? SOUTH;
    block(kit, "curtainDark", plan([west, east, z0, z1]), -4, high);
    // The crest of terracotta at each step.
    kit
      .both("limestone")
      .box([(west + east) / 2, high + 0.6, z1 - 0.4], [east - west + 1, 2.2, 0.8]);
    for (const x of [west - 0.3, east + 0.3]) {
      // Terracotta pilasters with a line of bronze, slender windows between.
      for (const s of [0.06, 0.56]) {
        const z = z0 + (z1 - z0) * s;
        const wide = (z1 - z0) * 0.3;
        kit.near("limestone").box([x, (high - 4) / 2, z + wide / 2], [0.6, high + 4, wide]);
        kit
          .near("bronze")
          .box([x + Math.sign(x) * 0.35, (high - 4) / 2, z + wide / 2], [0.12, high + 4, 0.2]);
      }
      kit
        .far("limestone")
        .box([x, (high - 4) / 2, (z0 + z1) / 2], [0.6, high + 4, (z1 - z0) * 0.6]);
    }
    for (const x of i < 3 ? [west, east] : [])
      kit.both("lineLampWarm").lamp([x, high + 2, z1 - 0.4], 0.3);
  });
  for (let x = west; x <= east + 0.1; x += (east - west) / 8) {
    kit.near("bronze").box([x, 215, STRIPS[0][0] - 0.2], [0.22, 438, 0.4]);
    // The open crown.
    kit.both("bronze").box([x, 439, STRIPS[0][0] + 0.3], [0.35, 8 - Math.abs(x + 3.2) * 0.5, 0.6]);
  }
  block(kit, "limestone", plan([-8.3, east, SOUTH, 18.7]), -4, 30);
  kit.both("lineLampRed").lamp([-3.2, 444.5, STRIPS[0][0]], 0.5);
}

// 432 Park Avenue
const FLOOR = 425.5 / (7 * 12 + 6 * 2);
const HALF = 14.3;

/** One face of the white grid around one floor's six windows, seen from -z; near by with their depth. */
function grid(kit: Kit, q: number, y: number): void {
  const shape = kit.near("white").place([0, 0, 0], (q * Math.PI) / 2);
  const bay = (HALF * 2) / 6;
  const [wide, high] = [3.05, 3.05];
  const [sill, head] = [y + (FLOOR - high) / 2, y + (FLOOR + high) / 2];
  const flat = (x0: number, x1: number, y0: number, y1: number): void =>
    shape.face([
      [x1, y0, -HALF],
      [x0, y0, -HALF],
      [x0, y1, -HALF],
      [x1, y1, -HALF],
    ]);
  flat(-HALF, HALF, y, sill);
  flat(-HALF, HALF, head, y + FLOOR);
  const edge = (bay - wide) / 2;
  flat(-HALF, -HALF + edge, sill, head);
  flat(HALF - edge, HALF, sill, head);
  for (let i = 1; i < 6; i++) flat(-HALF + i * bay - edge, -HALF + i * bay + edge, sill, head);
  const back = -HALF + 0.55;
  for (let i = 0; i < 6; i++) {
    const [x0, x1] = [-HALF + i * bay + edge, -HALF + (i + 1) * bay - edge];
    // The reveals: the sides of the hole.
    for (const [a, b, out] of [
      [
        [x0, sill],
        [x0, head],
        [1, 0, 0],
      ],
      [
        [x1, sill],
        [x1, head],
        [-1, 0, 0],
      ],
      [
        [x0, sill],
        [x1, sill],
        [0, 1, 0],
      ],
      [
        [x0, head],
        [x1, head],
        [0, -1, 0],
      ],
    ] as const)
      shape.facing(
        [
          [a[0], a[1], -HALF],
          [b[0], b[1], -HALF],
          [b[0], b[1], back],
          [a[0], a[1], back],
        ],
        out,
      );
  }
  shape.place();
}

function park432(kit: Kit): void {
  block(
    kit,
    "marble",
    [
      [-14.4, -14.4],
      [-14.4, 14],
      [-23, 14],
      [-24, -29.2],
      [14.3, -29.2],
      [14.3, -14.4],
    ],
    -4,
    30,
  );
  const square = rect(0, 0, HALF * 2, HALF * 2);
  const glass = rect(0, 0, HALF * 2 - 1.2, HALF * 2 - 1.2);
  let floor = 0;
  for (let part = 0; part < 7; part++) {
    const from = floor * FLOOR;
    const to = from + 12 * FLOOR;
    kit.near("curtainDark").walls(glass, { from, to, top: true, bottom: true });
    for (let i = 0; i < 12; i++) for (let q = 0; q < 4; q++) grid(kit, q, from + i * FLOOR);
    kit.far("decoWhite").walls(square, { from, to, bottom: true });
    floor += 12;
    if (part === 6) break;
    // Two floors open to the wind: only the frame and the round core.
    for (let i = 0; i < 2; i++) for (let q = 0; q < 4; q++) grid(kit, q, to + i * FLOOR);
    kit.near("steelDark").walls(circle(0, 0, 9, 20), { from: to, to: to + 2 * FLOOR, top: false });
    kit.far("steelDark").walls(rect(0, 0, 20, 20), { from: to, to: to + 2 * FLOOR, top: false });
    floor += 2;
    for (const [x, z] of square) kit.both("lineLampWarm").lamp([x * 0.6, to + 1, z * 0.6], 0.3);
  }
  kit.near("roof").flat(glass, 425.6);
  for (const [x, z] of square) kit.both("lineLampRed").lamp([x, 426.3, z], 0.4);
}

// One57
/** A block whose roof falls in a curve from `high` in the north to `low` in the south. */
function falls(kit: Kit, [x0, x1, z0, z1]: Plot, from: number, low: number, high: number): void {
  const profile = Array.from({ length: 9 }, (_, i): P2 => {
    const t = i / 8;
    return [z0 + (z1 - z0) * t, low + (high - low) * Math.cos((t * Math.PI) / 2) ** 0.7];
  });
  const glass = kit.both("curtainBlue");
  glass.walls(plan([x0, x1, z0, z1]), { from, to: low, top: false });
  const side = (x: number): V3[] => profile.map(([z, y]): V3 => [x, y, z]);
  glass.facing([[x0, low, z0], ...side(x0)], [-1, 0, 0]);
  glass.facing([[x1, low, z0], ...side(x1)], [1, 0, 0]);
  glass.facing(
    [
      [x0, low, z0],
      [x1, low, z0],
      [x1, high, z0],
      [x0, high, z0],
    ],
    [0, 0, -1],
  );
  kit.both("curtain").grid([side(x1), side(x0)]);
  for (const x of [x0, x1]) kit.both("chrome").bars(side(x), 0.5, 0.8);
  for (const i of [0, 3, 6, 8]) {
    const [z, y] = profile[i]!;
    for (const x of [x0, x1]) kit.both("lineLamp").lamp([x, y + 0.7, z], 0.35);
  }
}

function one57(kit: Kit): void {
  falls(kit, [-17.6, 11.8, -16, 17.3], -4, 268, 306);
  block(kit, "curtainBlue", plan([-17.6, 3.2, -17.9, -16]), -4, 306);
  falls(kit, [11.8, 24.7, 6, 17.4], -4, 205, 230);
  falls(kit, [-2.4, 24.7, 17.4, 20.6], -4, 180, 226);
  for (const [plot, high] of [
    [[30, 34.9, -2.5, -0.7], 20],
    [[-22.5, -17.8, -2.6, 27.9], 20],
    [[3.2, 33.6, -0.7, 5.6], 30],
    [[-22.7, -17.6, -18, -2.7], 30],
    [[-22.7, 3.2, -33.7, -18], 30],
    [[-4.9, 33.6, 20.6, 27.9], 35],
    [[-17.6, -4.9, 20.6, 27.9], 45],
    [[-17.6, -2.4, 17.3, 20.6], 95],
    [[8.8, 33.6, 20.6, 24.3], 119.8],
    [[24.7, 33.6, 5.6, 20.6], 119.8],
  ] as const)
    block(kit, "curtain", plan(plot), -4, high);
  // Stripes of silver and dark blue, unevenly spaced, up and down.
  const main = plan([-17.6, 11.8, -16, 17.3]);
  piers(kit.both("steelPale"), main, {
    from: 30,
    to: 268,
    bay: 7.4,
    every: 1,
    wide: 1,
    proud: 0.2,
  });
  piers(kit.near("steelBlue"), main, {
    from: 30,
    to: 268,
    bay: 3.7,
    every: 2,
    first: 1,
    wide: 1.7,
    proud: 0.1,
  });
  for (const x of [-12, -5, 2, 7]) kit.both("steelPale").box([x, 137, 17.5], [0.8, 262, 0.2]);
}

// 220 Central Park South
const LIMESTONE: readonly (readonly [number, Outline])[] = [
  [
    4.5,
    [
      [9, -8],
      [9, -17],
      [14, -17],
      [14, 1],
      [-29, 1],
      [-29, -8],
    ],
  ],
  [13.5, plan([-28.5, 9.9, 18.6, 22.8])],
  [27, plan([8.9, 31.5, -38.5, -34])],
  [
    45,
    [
      [9, -23],
      [13.6, -23],
      [13.6, -22.3],
      [31.5, -22.3],
      [31.5, -15],
      [13.6, -15],
      [13.6, -17],
      [9, -17],
    ],
  ],
  [49.5, plan([13.5, 17.8, -34, -32])],
  [49.5, plan([27.4, 31.5, -34, -32])],
  [54, plan([8.9, 13.5, -34, -32])],
  [54, plan([17.8, 27.4, -34, -32])],
  [63, plan([8.9, 13.5, -32, -29.6])],
  [67.5, plan([13.5, 31.5, -32, -29.6])],
  [72, plan([17.5, 27.2, -29.6, -26.2])],
  [76, plan([8.9, 17.5, -29.6, -25.7])],
  [76, plan([27.2, 31.5, -29.6, -26.2])],
  [78, plan([8.9, 13.6, -25.7, -23.3])],
  [80, plan([13.6, 17.2, -26.2, -22.3])],
  [80, plan([27.9, 31.5, -26.2, -22.3])],
  [84, plan([17.2, 27.9, -26.2, -22.3])],
  [165, plan([9.9, 14.4, 4.9, 18.5])],
  [
    259,
    [
      [-19.2, 1],
      [-19.2, 2],
      [-24, 2],
      [-24, 7],
      [-28.6, 7],
      [-28.6, 1],
    ],
  ],
  [259, plan([-28.6, -24, 14.3, 18.7])],
  [
    259,
    [
      [10.1, 1],
      [10.1, 7],
      [5.4, 7],
      [5.5, 2],
      [0.7, 2],
      [0.7, 1],
    ],
  ],
  [259, plan([5.4, 10.1, 14.2, 18.6])],
  [274, plan([-28.6, -24, 7, 14.3])],
  [274, plan([5.4, 10.1, 7, 14.2])],
  [285, plan([-24, -19.2, 2, 7])],
  [285, plan([-24, -19.2, 14.3, 18.6])],
  [285, plan([0.7, 5.4, 2, 7])],
  [285, plan([0.7, 5.4, 14.2, 18.6])],
];
/** The middle of the tower, inside its notched corners. */
const CORE: Outline = [
  [-24, 7],
  [-19.2, 7],
  [-19.2, 1],
  [0.7, 1],
  [0.7, 7],
  [5.4, 7],
  [5.4, 14.2],
  [0.7, 14.2],
  [0.7, 18.6],
  [-19.2, 18.6],
  [-19.2, 14.3],
  [-24, 14.3],
];

function park220(kit: Kit): void {
  for (const [high, outline] of LIMESTONE) {
    block(kit, "deco", outline, -4, high);
    belt(kit, "limestone", outline, high, 0.6, 1.4);
  }
  block(kit, "deco", CORE, -4, 290);
  piers(kit.near("limestone"), CORE, {
    from: 20,
    to: 292,
    bay: 3.2,
    every: 1,
    wide: 0.9,
    proud: 0.3,
  });
  for (const y of [18, 84, 165, 230, 259, 290]) belt(kit, "limestone", CORE, y, 1, 1.6);
  // The crown: two more storeys of stone, lit.
  const crown = plan([-18, -0.5, 4, 16]);
  kit.both("floodStoneMid").walls(crown, { from: 290, to: 297 });
  piers(kit.near("floodStone"), crown, {
    from: 290,
    to: 299,
    bay: 3,
    every: 1,
    wide: 0.8,
    proud: 0.35,
  });
  lights(kit, "lineLampWarm", crown, 298);
}

// Brooklyn Tower
const HEXAGON: Outline = [
  [-16.3, 2],
  [-15, -11],
  [-1, -17.8],
  [17.8, -6],
  [17, 9],
  [4, 15.7],
];
const shrunk = (k: number): P2[] =>
  HEXAGON.map(([x, z]): P2 => [1 + (x - 1) * k, -1 + (z + 1) * k]);
const BANK: readonly (readonly [number, Outline])[] = [
  [
    19.3,
    [
      [-23.6, -2.8],
      [-21.3, -34.6],
      [-14.6, -38.2],
      [38.8, 7.1],
      [29.7, 11.1],
      [24.7, 10.1],
      [23.9, 18.3],
      [22.2, 19.2],
      [25.3, 25.6],
      [21, 27.7],
      [20.7, 29.7],
      [19.8, 30.2],
      [-5, 13.2],
      [-4.9, 10.3],
      [3.5, 15.9],
      [17.2, 9.1],
      [17.9, -6.4],
      [-0.7, -18],
      [-14.8, -11.1],
      [-16.6, 2.3],
    ],
  ],
  [
    33.3,
    [
      [-5.2, 11.2],
      [-5.3, 13.3],
      [19.8, 30.5],
      [21.1, 29.9],
      [21.2, 28.1],
      [25.6, 25.8],
      [34.2, 43.7],
      [-16.5, 70.4],
      [-28.6, 61.5],
      [-27, 59.1],
      [-23.6, -2.4],
    ],
  ],
];

function brooklyn(kit: Kit): void {
  for (const [high, outline] of BANK) {
    block(kit, "marble", outline, -4, high);
    belt(kit, "marble", outline, high, 1, 1.4);
    piers(kit.near("limestone"), outline, {
      from: 0,
      to: high - 1.5,
      bay: 4,
      every: 1,
      wide: 1.1,
      proud: 0.4,
    });
  }
  // The banking hall's round porch and its dome.
  const hall: V3 = [-2.3, 0, 40.7];
  kit.both("marble").walls(circle(hall[0], hall[2], 10.2, 18), { from: -4, to: 19.3 });
  kit.both("roofPale").lathe(
    hall,
    [
      [19.3, 8.5],
      [21, 8.3],
      [25, 6.8],
      [28, 4.2],
      [29.5, 1.5],
      [31.5, 0],
    ],
    18,
  );
  let from = -4;
  for (const [to, k] of [
    [228, 1],
    [262, 0.9],
    [288, 0.77],
    [305, 0.62],
    [317, 0.45],
    [325, 0.27],
  ] as const) {
    const plate = shrunk(k);
    block(kit, "curtainDark", plate, from, to);
    const rise = { from: Math.max(from, 20), to: to + 3.5, every: 1, proud: 0.45 };
    piers(kit.near("bronzeDark"), plate, { ...rise, bay: 3.1, wide: 0.75 });
    piers(kit.far("bronzeDark"), plate, { ...rise, bay: 8, wide: 2 });
    belt(kit, "black", plate, to, 1.2, 2);
    lights(kit, "lineLampWarm", plate, to + 4.2);
    from = to;
  }
  kit.both("lineLampRed").lamp([1, 331, -1], 0.5);
}

const tower = (id: string, mark: number, [x, y, z]: V3, build: (kit: Kit) => void): Model => ({
  id,
  marks: [mark],
  at: [x, y, z],
  bearing: 29,
  far: 2400,
  build,
});

export const supertalls: readonly Model[] = [
  tower("central-park-tower", 38, [-915, 24.3, -4045], centralPark),
  tower("steinway", 39, [-635, 18.5, -3866], steinway),
  tower("432-park", 40, [-155.6, 15, -3511], park432),
  tower("one57", 41, [-762, 23, -3947], one57),
  tower("220-central-park-south", 42, [-897, 24, -4107], park220),
  tower("brooklyn-tower", 55, [-1035, 11.6, 4381], brooklyn),
];
