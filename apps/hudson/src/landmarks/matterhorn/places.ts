/** What people have built up there: the hotel with two domes, the huts, the station inside a rock, the church of Zermatt. */
import type { V3 } from "@vektor/shell";
import { gabled, windows } from "../allgaeu/parts";
import { bowl, house, inset } from "../karlsruhe/parts";
import type { Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";
import { track, train } from "../kit/rack";
import { needles } from "../montblanc/rock";
import { railing, ropeway } from "../montblanc/ropes";

const here = (at: V3, points: readonly P2[]): P2[] =>
  points.map(([x, z]) => [x - at[0], z - at[2]]);

/** The rack railway from the Riffelberg up, as the map has it. */
const RAIL: readonly V3[] = [
  [-41, 2354, -166],
  [15, 2360, -160],
  [56, 2372, -115],
  [63, 2384, -12],
  [111, 2413, 82],
  [103, 2435, 215],
  [37, 2438, 288],
  [9, 2466, 368],
  [-71, 2499, 458],
  [-159, 2520, 518],
  [-310, 2536, 572],
  [-338, 2550, 640],
  [-344, 2565, 736],
  [-400, 2576, 850],
  [-401, 2586, 903],
  [-287, 2636, 1123],
  [-232, 2685, 1380],
  [-209, 2690, 1410],
  [-121, 2704, 1471],
  [-76, 2713, 1479],
  [86, 2736, 1457],
  [126, 2744, 1467],
  [270, 2780, 1596],
  [420, 2811, 1724],
  [517, 2828, 1750],
  [663, 2862, 1707],
  [750, 2881, 1660],
  [963, 2909, 1647],
  [1206, 2958, 1680],
  [1295, 2978, 1719],
  [1341, 2993, 1789],
  [1475, 3018, 1880],
  [1531, 3031, 1880],
  [1576, 3041, 1845],
  [1610, 3043, 1813],
  [1661, 3051, 1807],
  [1765, 3069, 1874],
];

const GORNERGRAT: V3 = [1825, 3085, 1845];
const gornergrat: Model = {
  id: "gornergrat",
  marks: [1],
  at: GORNERGRAT,
  far: 2600,
  build(kit) {
    const at = GORNERGRAT;
    const body = here(at, [
      [1833, 1848],
      [1834, 1828],
      [1814, 1828],
      [1812, 1860],
      [1841, 1861],
      [1841, 1849],
    ]);
    house(kit, body, {
      from: -9,
      eaves: 13.5,
      wall: "graniteGrey",
      roof: "slate",
      slopes: [[4, 2.2]],
      trim: "graniteGrey",
    });
    windows(
      kit,
      body,
      [0.8, 4.2, 7.6, 10.4].map((y) => ({
        y,
        w: 1.3,
        h: 1.6,
        bay: 3.3,
        flat: true,
        frame: "steelBrown",
        pane: "warmWindow",
      })),
    );
    // Two round towers, and on each the silver dome of an observatory.
    for (const [x, z] of here(at, [
      [1816.5, 1828.2],
      [1814.6, 1860],
    ])) {
      kit.both("graniteGrey").walls(circle(x, z, 5.4, 18), { from: -10, to: 16.5 });
      kit.near("steelGrey").walls(circle(x, z, 5.7, 18), { from: 15.8, to: 16.6, bottom: true });
      kit.near("steelWhite").lathe([x, 16.5, z], [[0, 5], [1.4, 5], ...bowl(5, 5, 7, 1.4)], 20);
      kit.far("steelWhite").lathe([x, 16.5, z], [[0, 5], [1.4, 5], ...bowl(5, 5, 3, 1.4)], 9);
      // The slit through which the telescope looks.
      kit.near("steelDark").box([x - 3.4, 20.4, z], [3.4, 2.6, 1.3]);
      for (const y of [2, 6, 10])
        kit.near("glass").walls(circle(x, z, 5.46, 18), { from: y, to: y + 1.3, top: false });
      kit.solid([x, 0, z], [x, 22, z], 9, 9);
    }
    kit.solid([0, -5, -15], [0, -5, 15], 26, 40);
    track(kit, at, RAIL);
    for (const from of [420, 1900, 3560])
      train(kit, at, RAIL, { from, cars: 3, low: "steelBrown", high: "ligCream" });
    // The terrace towards the glaciers, and the chapel below.
    const deck = here(at, [
      [1812, 1861],
      [1842, 1862],
      [1846, 1876],
      [1808, 1874],
    ]);
    kit.both("graniteGrey").walls(deck, { from: -16, to: -0.4 });
    railing(kit, deck, -0.4);
    for (const [x, z] of [
      [-8, 23],
      [0, 24],
      [8, 24],
      [14, 25],
    ] as const) {
      kit.near("steelWhite").lathe(
        [x, -0.4, z],
        [
          [0, 0.07],
          [2.2, 0.07],
        ],
        5,
      );
      kit.near("steelRed").lathe(
        [x, 1.7, z],
        [
          [0, 1.9],
          [0.7, 0.05],
        ],
        8,
      );
    }
    gabled(
      kit,
      here(at, [
        [1801, 1823],
        [1807, 1823],
        [1807, 1831],
        [1801, 1831],
      ]) as [P2, P2, P2, P2],
      { from: -16, eaves: -4.5, rise: 3.4, wall: "graniteGrey", roof: "slate" },
    );
    kit.near("steelBrown").box([-21, 0.6, -18], [0.25, 3, 0.25]);
    kit.near("steelBrown").box([-21, 2.4, -18], [1.5, 0.25, 0.25]);
  },
};

const HOERNLI: V3 = [-6419, 3233, 1980];
const hoernli: Model = {
  id: "hoernli-hut",
  marks: [2],
  at: HOERNLI,
  far: 2200,
  build(kit) {
    const at = HOERNLI;
    // Its shoulder of the ridge: a terrace of dry stone, just as large as the houses need.
    const terrace = here(at, [
      [-6446, 1984],
      [-6418, 1956],
      [-6398, 1976],
      [-6408, 1996],
      [-6428, 2004],
    ]);
    kit.both("gneiss").walls(inset(terrace, -9), { from: -30, to: -1.4, into: terrace });
    const old = here(at, [
      [-6413, 1969],
      [-6406, 1979],
      [-6419, 1990],
      [-6426, 1980],
    ]);
    house(kit, old, {
      from: -6,
      eaves: 9.5,
      wall: "dryStone",
      roof: "steelGrey",
      slopes: [[4.5, 4.5]],
      trim: "steelBrown",
    });
    windows(
      kit,
      old,
      [0.8, 3.8, 6.8].map((y) => ({
        y,
        w: 0.9,
        h: 1.2,
        bay: 2.6,
        flat: true,
        frame: "steelRed",
        pane: "warmWindow",
      })),
    );
    // The new house beside it, clad in metal.
    const wing = here(at, [
      [-6427, 1976],
      [-6438, 1985],
      [-6429, 1996],
      [-6418, 1987],
    ]);
    kit.both("steelPale").walls(wing, { from: -8, to: 10.5 });
    for (const y of [1.4, 4.6, 7.8])
      kit.near("warmWindow").walls(inset(wing, -0.05), { from: y, to: y + 1.1, top: false });
    kit.near("steelDark").walls(inset(wing, -0.4), { from: 10.3, to: 10.9, bottom: true });
    railing(kit, terrace, -1.4);
    kit.solid([0, -6, 0], [0, 11, 0], 26, 26);
  },
};

const MARGHERITA: V3 = [9049, 4500, 8099];
const margherita: Model = {
  id: "margherita-hut",
  marks: [3],
  at: MARGHERITA,
  far: 3600,
  build(kit) {
    const at = MARGHERITA;
    // The Signalkuppe: rock that falls to the east, snow up to the door from the west.
    needles(kit, at, [
      {
        x: 9052,
        z: 8099,
        top: 4551,
        foot: 4330,
        base: 4452,
        r: 74,
        seed: 311,
        along: [1, -0.6, 1.5],
        taper: 0.8,
        snow: 3000,
        white: 0.35,
        lean: [0, 0],
      },
      {
        x: 9010,
        z: 8080,
        top: 4522,
        foot: 4330,
        base: 4440,
        r: 86,
        seed: 312,
        along: [1, 0.2, 1.3],
        taper: 0.9,
        snow: 3000,
        white: 0.8,
      },
    ]);
    const hut = here(at, [
      [9045, 8112],
      [9058, 8088],
      [9053, 8085],
      [9040, 8109],
    ]);
    kit.both("gneiss").walls(inset(hut, -3), { from: 28, to: 47.5, into: inset(hut, -0.6) });
    // Three storeys of wood under copper.
    kit.both("copper").walls(hut, { from: 47, to: 56, top: false });
    for (const y of [48.6, 51.4, 54])
      windows(kit, hut, [
        { y, w: 0.8, h: 0.9, bay: 2.4, flat: true, frame: "steelBrown", pane: "warmWindow" },
      ]);
    kit.both("copper").walls(inset(hut, -0.5), { from: 56, to: 58, into: inset(hut, 2.2) });
    kit.near("steelBrown").walls(inset(hut, -1.6), { from: 46.9, to: 47.3, bottom: true });
    railing(kit, inset(hut, -1.5), 47.3);
    kit.near("lineGrey").line(
      [
        [0, 58, 0],
        [0, 64, 0],
      ],
      0.08,
    );
    kit.solid([2, 48, -11], [-6, 48, 12], 7, 18);
  },
};

const KLEIN: V3 = [-2360, 3760, 6880];
const klein: Model = {
  id: "klein-matterhorn",
  marks: [5],
  at: KLEIN,
  far: 3600,
  build(kit) {
    const at = KLEIN;
    needles(kit, at, [
      {
        x: -2338,
        z: 6878,
        top: 3883,
        foot: 3600,
        base: 3745,
        r: 78,
        seed: 321,
        along: [0.35, 1, 1.35],
        taper: 0.62,
        snow: 3000,
        white: -0.1,
      },
      {
        x: -2368,
        z: 6930,
        top: 3842,
        foot: 3620,
        base: 3752,
        r: 52,
        seed: 322,
        taper: 0.6,
        snow: 3000,
        white: 0,
      },
      {
        x: -2325,
        z: 6812,
        top: 3818,
        foot: 3590,
        base: 3715,
        r: 46,
        seed: 323,
        taper: 0.55,
        snow: 3000,
        white: -0.2,
      },
    ]);
    // The two stations that look out of the rock to the north, and the platform on the very top.
    for (const [points, from, to] of [
      [
        [
          [-2364, 6745],
          [-2348, 6744],
          [-2344, 6790],
          [-2360, 6790],
        ],
        3680,
        3722,
      ],
      [
        [
          [-2399, 6806],
          [-2376, 6803],
          [-2370, 6872],
          [-2396, 6876],
        ],
        3728,
        3772,
      ],
    ] as const) {
      const o = here(at, points);
      const [a, b] = [from - at[1], to - at[1]];
      kit.both("concrete").walls(o, { from: a, to: b - 13, top: false });
      kit.both("steelPale").walls(o, { from: b - 13, to: b });
      kit.near("black").walls(inset(o, -0.12), { from: b - 11, to: b - 4, top: false });
      kit.near("steelGrey").walls(inset(o, -0.8), { from: b - 0.8, to: b + 0.4, bottom: true });
    }
    const lodge = here(at, [
      [-2395, 6934],
      [-2362, 6934],
      [-2358, 6954],
      [-2395, 6950],
    ]);
    kit.both("steelBrown").walls(lodge, { from: 24, to: 47 });
    kit.near("warmWindow").walls(inset(lodge, -0.1), { from: 38, to: 41, top: false });
    const top = here(at, [[-2338, 6878]])[0]!;
    kit
      .both("steelGrey")
      .walls(circle(top[0], top[1], 7, 12), { from: 121, to: 123.4, bottom: true });
    railing(kit, circle(top[0], top[1], 6.8, 12), 123.4);
    kit.near("steelBrown").box([top[0], 126.4, top[1] - 4], [0.3, 6, 0.3]);
    kit.near("steelBrown").box([top[0], 127.6, top[1] - 4], [2.4, 0.3, 0.3]);
    // Up from Trockener Steg: the large cabins, and the many small ones beside them.
    ropeway(kit, at, {
      points: [
        [-2912, 2930, 3228],
        [-2790, 3085, 4000],
        [-2640, 3275, 4950],
        [-2358, 3714, 6750],
      ],
      sag: 26,
      big: true,
      pylons: 42,
      cabins: [
        [1, 0.45, 1],
        [2, 0.62, -1],
      ],
    });
    ropeway(kit, at, {
      points: [
        [-2988, 2925, 3159],
        [-2830, 3110, 4115],
        [-2660, 3330, 5150],
        [-2386, 3764, 6812],
      ],
      sag: 14,
      gauge: 5,
      pylons: 46,
      cabins: [0.12, 0.38, 0.64, 0.9].flatMap((t) =>
        [0, 1, 2].flatMap((i) => [[i, t, 1] as const, [i, (t + 0.13) % 1, -1] as const]),
      ),
    });
  },
};

const CHURCH: V3 = [-1041, 1618, -2164];
const church: Model = {
  id: "zermatt",
  marks: [4],
  at: CHURCH,
  far: 1500,
  build(kit) {
    const at = CHURCH;
    const nave = here(at, [
      [-1060, -2180],
      [-1065, -2160],
      [-1036, -2153],
      [-1031, -2172],
    ]) as [P2, P2, P2, P2];
    gabled(kit, nave, { from: -4, eaves: 10.5, rise: 8.5, wall: "limestone", roof: "slate" });
    windows(kit, nave, [{ y: 3, w: 1.6, h: 5, bay: 6, pane: "leadedAmber" }], { least: 20 });
    // The round choir, and the tower with its sharp green point.
    const [cx, cz] = here(at, [[-1029, -2162]])[0]!;
    kit.both("limestone").walls(circle(cx, cz, 9, 14), { from: -4, to: 9.5, top: false });
    kit.both("slate").lathe(
      [cx, 9.5, cz],
      [
        [0, 9.6],
        [6.5, 0.1],
      ],
      14,
    );
    const [x, z] = here(at, [[-1031, -2148.5]])[0]!;
    const shaft = circle(x, z, 4.4, 4, Math.PI / 4 + 0.22);
    kit.both("limestone").walls(shaft, { from: -4, to: 27, top: false });
    windows(kit, shaft, [{ y: 20.5, w: 1.1, h: 3.2, bay: 3, twin: true, pane: "black" }], {
      least: 3,
    });
    kit.near("limestone").walls(inset(shaft, -0.4), { from: 26.4, to: 27.2, bottom: true });
    kit
      .both("copper")
      .walls(inset(shaft, -0.5), { from: 27.2, to: 31, into: inset(shaft, 1.6), top: false });
    kit.both("copper").walls(inset(shaft, 1.6), { from: 31, to: 47, into: inset(shaft, 3) });
    kit.near("gold").lathe(
      [x, 46.6, z],
      [
        [0, 0.1],
        [0.4, 0.45],
        [0.9, 0.1],
        [2.6, 0.06],
      ],
      8,
    );
    kit.solid([x, 0, z], [x, 44, z], 6, 6);
  },
};

export const PLACES: readonly Model[] = [gornergrat, hoernli, margherita, klein, church];
