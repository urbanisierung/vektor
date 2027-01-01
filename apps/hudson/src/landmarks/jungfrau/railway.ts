/** Kleine Scheidegg with its hotel, its trains and the cabins to the Eiger; the Sphinx on the Jungfraujoch. */
import type { V3 } from "@vektor/shell";
import { windows } from "../allgaeu/parts";
import { bowl, house, inset } from "../karlsruhe/parts";
import type { Model } from "../kit/model";
import { track, train } from "../kit/rack";
import type { P2 } from "../kit/shape";
import { needles } from "../montblanc/rock";
import { railing, ropeway } from "../montblanc/ropes";

const here = (at: V3, points: readonly P2[]): P2[] =>
  points.map(([x, z]) => [x - at[0], z - at[2]]);

/** From the Scheidegg up to the Eigergletscher station and into the Eiger, and down towards Wengen. */
const UP: readonly V3[] = [
  [4595, 2062, 1699],
  [4638, 2061, 1681],
  [4668, 2059, 1672],
  [4706, 2057, 1678],
  [4738, 2057, 1699],
  [4761, 2059, 1733],
  [4800, 2078, 1930],
  [4840, 2097, 2130],
  [4845, 2106, 2227],
  [4868, 2112, 2275],
  [4903, 2119, 2301],
  [4989, 2132, 2327],
  [5065, 2133, 2376],
  [5102, 2136, 2380],
  [5198, 2139, 2363],
  [5243, 2140, 2382],
  [5268, 2144, 2411],
  [5281, 2150, 2446],
  [5279, 2160, 2487],
  [5250, 2176, 2551],
  [5219, 2212, 2689],
  [5224, 2222, 2725],
  [5246, 2232, 2761],
  [5278, 2238, 2783],
  [5313, 2244, 2791],
  [5400, 2264, 2770],
  [5486, 2282, 2749],
  [5566, 2294, 2754],
  [5672, 2309, 2771],
  [5769, 2317, 2812],
  [5829, 2322, 2823],
  [5884, 2338, 2796],
  [5930, 2348, 2766],
];
const DOWN: readonly V3[] = [
  [4600, 2065, 1669],
  [4529, 2069, 1716],
  [4502, 2070, 1753],
  [4505, 2064, 1829],
  [4493, 2061, 1872],
  [4400, 2048, 1975],
  [4317, 2036, 2071],
  [4256, 2024, 2219],
  [4183, 2018, 2290],
  [4096, 2022, 2314],
  [4030, 2005, 2386],
  [3858, 1981, 2481],
  [3700, 1944, 2638],
  [3603, 1929, 2673],
  [3400, 1912, 2674],
  [3226, 1896, 2674],
  [3083, 1878, 2734],
];

const SCHEIDEGG: V3 = [4749, 2053, 1644];
const scheidegg: Model = {
  id: "scheidegg",
  marks: [7],
  at: SCHEIDEGG,
  far: 2600,
  build(kit) {
    const at = SCHEIDEGG;
    // Two tall houses of the 1890s joined into one, under dark mansards.
    const hotel = here(at, [
      [4727, 1636],
      [4763, 1666],
      [4771, 1655],
      [4736, 1625],
    ]);
    house(kit, hotel, {
      from: -7,
      eaves: 16.5,
      wall: "ligCream",
      roof: "slate",
      slopes: [
        [1.6, 4.4],
        [6.2, 6.6],
      ],
      dormers: 4.4,
      trim: "white",
    });
    windows(
      kit,
      hotel,
      [1.2, 4.6, 8, 11.4].map((y) => ({
        y,
        w: 1.1,
        h: 1.8,
        bay: 3,
        flat: true,
        frame: "shutterGreen",
        pane: "warmWindow",
      })),
    );
    // The station and its platforms.
    const station = here(at, [
      [4604, 1690],
      [4640, 1674],
      [4644, 1683],
      [4608, 1700],
    ]);
    house(kit, station, {
      from: 0,
      eaves: 13,
      wall: "planks",
      roof: "steelBrown",
      slopes: [[4.6, 3.6]],
      trim: "steelBrown",
    });
    for (const [x, z, w, d, e] of [
      [4570, 1650, 24, 11, 21],
      [4690, 1600, 14, 11, 9],
      [4660, 1720, 12, 10, 11],
    ] as const)
      house(
        kit,
        here(at, [
          [x - w / 2, z - d / 2],
          [x + w / 2, z - d / 2],
          [x + w / 2, z + d / 2],
          [x - w / 2, z + d / 2],
        ]),
        {
          from: e - 16,
          eaves: e,
          wall: "planks",
          roof: "steelBrown",
          slopes: [[4.4, 3.4]],
          trim: "steelBrown",
        },
      );
    track(kit, at, UP);
    track(kit, at, DOWN);
    // Red ones climb into the Eiger, green and yellow ones come from Wengen.
    train(kit, at, UP, { from: 8, cars: 3, low: "steelRed", high: "steelRed" });
    train(kit, at, UP, { from: 640, cars: 3, low: "steelRed", high: "steelRed" });
    train(kit, at, UP, { from: 1310, cars: 3, low: "steelRed", high: "steelRed" });
    train(kit, at, DOWN, { from: 10, cars: 3, low: "shutterGreen", high: "ligYellow" });
    train(kit, at, DOWN, { from: 760, cars: 3, low: "shutterGreen", high: "ligYellow" });
    kit.solid([-14, -2, -9], [14, -2, 12], 14, 26);
  },
};

const EXPRESS: V3 = [6400, 2100, 1700];
const express: Model = {
  id: "grindelwald",
  at: EXPRESS,
  far: 3500,
  build(kit) {
    const at = EXPRESS;
    // The station at the glacier: a wedge of dark metal and glass with the cabins' gate to the north-east.
    const hall = here(at, [
      [5777, 2729],
      [5802, 2728],
      [5816, 2710],
      [5795, 2701],
    ]);
    kit.both("steelDark").walls(hall, { from: 200, to: 241 });
    kit.near("glass").walls(inset(hall, -0.15), { from: 229, to: 237, top: false });
    kit.near("steelPale").walls(inset(hall, -0.6), { from: 240, to: 241.5, bottom: true });
    kit.solid([-604, 200, 1010], [-604, 241, 1010], 26, 26);
    ropeway(kit, at, {
      points: [
        [9130, 952, -2699],
        [8796, 1050, -2170],
        [7790, 1540, -540],
        [6775, 1945, 1129],
        [6475, 2115, 1646],
        [5800, 2336, 2715],
      ],
      sag: 18,
      gauge: 6,
      pylons: 60,
      cabins: [0, 1, 2, 3, 4].flatMap((i) =>
        (i === 0 || i === 3 ? [0.4] : [0.08, 0.28, 0.48, 0.68, 0.88]).flatMap((t) => [
          [i, t, 1] as const,
          [i, (t + 0.11) % 1, -1] as const,
        ]),
      ),
    });
  },
};

const JOCH: V3 = [6420, 3463, 5850];
const joch: Model = {
  id: "jungfraujoch",
  marks: [6],
  at: JOCH,
  far: 4000,
  build(kit) {
    const at = JOCH;
    needles(kit, at, [
      // The rock that the observatory stands on, and the lower one between it and the saddle.
      {
        x: 6504,
        z: 5833,
        top: 3556,
        foot: 3360,
        base: 3485,
        r: 84,
        seed: 151,
        along: [1, -0.1, 1.35],
        taper: 0.8,
        snow: 3000,
        white: 0.05,
      },
      {
        x: 6440,
        z: 5846,
        top: 3506,
        foot: 3360,
        base: 3462,
        r: 60,
        seed: 152,
        along: [1, -0.1, 1.3],
        taper: 0.7,
        snow: 3000,
        white: 0.45,
      },
    ]);
    // The Sphinx: a terrace round a stone house, and the dome.
    const plate = here(at, [
      [6484, 5822],
      [6522, 5818],
      [6525, 5838],
      [6488, 5845],
    ]);
    const top = 3561 - at[1];
    kit.both("concrete").walls(inset(plate, 1.5), { from: top - 22, to: top - 1, into: plate });
    kit.near("steelGrey").walls(inset(plate, -0.8), { from: top - 1, to: top - 0.6, bottom: true });
    railing(kit, inset(plate, -0.6), top - 0.6);
    const hut = here(at, [
      [6491, 5826],
      [6517, 5822],
      [6519, 5833],
      [6494, 5839],
    ]);
    kit.both("graniteGrey").walls(hut, { from: top - 1, to: top + 6.5 });
    kit.near("glass").walls(inset(hut, -0.08), { from: top + 1, to: top + 3.6, top: false });
    kit.near("steelGrey").walls(inset(hut, -0.5), { from: top + 6.1, to: top + 6.7, bottom: true });
    const [dx, dz] = here(at, [[6509, 5829]])[0]!;
    for (const level of ["near", "far"] as const)
      kit[level]("steelPale").lathe(
        [dx, top + 6.5, dz],
        [[0, 3.6], [1.6, 3.6], ...bowl(3.6, 3.6, level === "near" ? 6 : 3, 1.6)],
        level === "near" ? 18 : 9,
      );
    kit.near("steelDark").box([dx + 2.4, top + 10, dz], [2.6, 2, 1]);
    // The lift's shaft down through the rock ends in the house below it.
    const europe = here(at, [
      [6359, 5875],
      [6333, 5860],
      [6281, 5842],
      [6266, 5853],
      [6276, 5875],
      [6300, 5878],
      [6350, 5889],
    ]);
    kit.both("steelPale").walls(europe, { from: -48, to: -8 });
    for (const y of [-26, -21, -16])
      kit.near("glass").walls(inset(europe, -0.1), { from: y, to: y + 2.8, top: false });
    kit.near("steelGrey").walls(inset(europe, -0.6), { from: -8.6, to: -7.6, bottom: true });
    const station = here(at, [
      [6386, 5888],
      [6400, 5888],
      [6419, 5907],
      [6402, 5909],
      [6388, 5901],
    ]);
    house(kit, station, {
      from: -30,
      eaves: 6,
      wall: "dryStone",
      roof: "copper",
      slopes: [[4, 3]],
      trim: "steelBrown",
    });
    // A flag on the snow where everybody has a picture taken.
    kit.near("lineGrey").line(
      [
        [-60, 12, -22],
        [-60, 24, -22],
      ],
      0.08,
    );
    kit.near("red").box([-58, 22.4, -22], [4, 3, 0.1]);
    kit.near("white").box([-58, 22.4, -22], [2, 0.6, 0.16]);
    kit.near("white").box([-58, 22.4, -22], [0.6, 2, 0.16]);
    kit.solid([84, 30, -18], [84, 112, -18], 34, 24);
  },
};

export const RAILWAY: readonly Model[] = [scheidegg, express, joch];
