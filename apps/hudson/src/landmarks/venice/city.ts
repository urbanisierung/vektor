/** The churches and bridges of Venice around Saint Mark's: outlines and axes are the map's, heights the real ones. */
import type { V3 } from "@vektor/shell";
import { house, inset, placed } from "../karlsruhe/parts";
import { ERASE, type Kit, type Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import {
  along,
  band,
  BRICK,
  campanile,
  column,
  dome,
  figure,
  gondola,
  hall,
  LEAD,
  panel,
  spire,
  temple,
  TILES,
  turned,
  WHITE,
  windows,
} from "./parts";

/** The great scroll that leans on the drum of the Salute: a snail's shell with a sweep up to the wall. */
const SCROLL: readonly P2[] = [
  [0, 0],
  [6.2, 0],
  ...Array.from({ length: 9 }, (_, i): P2 => {
    const a = -Math.PI / 2 + (i / 8) * Math.PI * 1.15;
    return [5.4 + Math.cos(a) * 2.5, 2.6 + Math.sin(a) * 2.5];
  }),
  [2.9, 6.1],
  [1.5, 7.6],
  [0.7, 9],
  [0, 9],
];

const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);
const salute: Model = {
  id: "santa-maria-della-salute",
  marks: [5],
  at: [-412.4, 1.6, 2145.5],
  bearing: 358,
  far: 2400,
  build(kit) {
    // Steps, the eight-sided ambulatory with a chapel front on six sides.
    for (let i = 0; i < 7; i++)
      kit
        .both(WHITE)
        .walls(circle(0, -2, 25.4 - i * 0.75, 8, Math.PI / 8), { from: -2, to: i * 0.42 });
    kit.both(WHITE).walls(eight(20.4), { from: 0, to: 17, top: false });
    kit.both(LEAD).walls(eight(20.8), { from: 17, to: 20.4, into: eight(13) });
    kit.near(WHITE).walls(eight(21.2), { from: 16.1, to: 17.1, bottom: true });
    kit.near(WHITE).walls(eight(20.9), { from: 10.4, to: 10.9, bottom: true });
    for (let i = 0; i < 8; i++) {
      const yaw = (i * Math.PI) / 4;
      const face: V3 = [Math.sin(yaw) * -18.85, 2.6, Math.cos(yaw) * -18.85];
      if (i === 4) continue; // the second dome
      if (i === 0) {
        // Main front: a triumphal arch.
        temple(kit, [0, 2.6, -21.4], 0, {
          wide: 17.6,
          high: 15.6,
          rise: 4.4,
          columns: 4,
          figures: 3,
          r: 0.95,
        });
        hall(kit, [0, 0, -18.6], 0, {
          wide: 14,
          long: 6,
          eaves: 19,
          rise: 4.2,
          wall: WHITE,
          roof: LEAD,
        });
        placed(kit.both("glass"), [0, 2.6, -21.4], 0, (s) =>
          panel(s, arch(0, 0, 5.4, 9.4, 12.6, 6), 0.1),
        );
        placed(kit.near("bronzeDark"), [0, 2.6, -21.4], 0, (s) =>
          panel(s, rect(0, 3.2, 3.6, 6.4), 0.16),
        );
        placed(kit.near(WHITE), [0, 2.6, -21.4], 0, (s) => {
          for (const x of [-6.6, 6.6]) for (const y of [3, 9]) figure(s, [x, y, -0.3], 2.6);
          s.box([0, 8, -0.2], [5.4, 0.5, 0.5]);
        });
        continue;
      }
      placed(kit.both(WHITE), face, yaw, (s) => {
        s.box([0, 7.4, 0], [12.6, 15.4, 1.6]);
        s.facing(
          [
            [-6.9, 15.1, -0.9],
            [6.9, 15.1, -0.9],
            [0, 18.6, -0.9],
          ],
          [0, 0, -1],
        );
        for (const k of [-1, 1]) s.bar([k * 7.1, 15, -0.2], [0, 18.8, -0.2], 1.7, 0.6);
      });
      placed(kit.near(WHITE), face, yaw, (s) => {
        for (const x of [-5.6, -3.4, 3.4, 5.6]) column(s, [x, 0, -1], 14.2, 0.5, 7);
        s.box([0, 14.6, -0.7], [13, 0.9, 1.9]);
        for (const x of [-6.6, 0, 6.6]) figure(s, [x, x ? 15.6 : 18.9, -0.4], 2.4);
      });
      placed(kit.both("glass"), face, yaw, (s) => panel(s, arch(0, 3, 4.6, 8.4, 10.8, 5), 0.85));
      placed(kit.near(WHITE), face, yaw, (s) => {
        for (const x of [-0.75, 0.75]) s.box([x, 6.8, -0.95], [0.25, 7.4, 0.2]);
        s.box([0, 8.3, -0.95], [4.6, 0.3, 0.2]);
      });
    }
    // Two scrolls at every corner of the drum, a figure on each.
    for (let i = 0; i < 8; i++)
      for (const d of [-0.155, 0.155]) {
        const a = ((i + 0.5) * Math.PI) / 4 + d;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        kit.both(WHITE).plate(SCROLL, [], [c * 12.4, 17.8, s * 12.4], [c, 0, s], [0, 1, 0], 1.5);
        for (const k of [-1, 1])
          kit
            .near("floodRingDim")
            .plate(
              circle(5.4, 2.6, 1.1, 10),
              [],
              [c * 12.4 + s * 0.8 * k, 17.8, s * 12.4 - c * 0.8 * k],
              [c, 0, s],
              [0, 1, 0],
              0.12,
            );
        figure(kit.near(WHITE), [c * 17.8, 22.8, s * 17.8], 2.6);
      }
    dome(kit, [0, 18.6, 0], {
      r: 12.7,
      drum: 12,
      rise: 15.6,
      lantern: 13,
      wall: WHITE,
      windows: 16,
      ribs: 24,
      cap: "statue",
    });
    // Presbytery with two round ends, its own dome between two bell towers.
    hall(kit, [0, 0, 26.6], 0, {
      wide: 17,
      long: 17,
      eaves: 18,
      rise: 2.4,
      wall: WHITE,
      roof: LEAD,
    });
    for (const k of [-1, 1]) {
      kit.both(WHITE).lathe(
        [k * 8.4, 0, 26.4],
        [
          [-3, 7],
          [15, 7],
        ],
        20,
      );
      kit.both(LEAD).lathe(
        [k * 8.4, 15, 26.4],
        [
          [0, 7.4],
          [2.6, 4.4],
          [4, 0.2],
        ],
        20,
      );
    }
    dome(kit, [0, 19, 26.4], {
      r: 7,
      drum: 5,
      rise: 8.4,
      lantern: 6,
      wall: WHITE,
      windows: 8,
      ribs: 16,
    });
    house(
      kit,
      turned(
        [
          [-13.2, 26.9],
          [-12.9, 34.8],
          [-2.2, 34.4],
          [-2, 39.3],
          [8.9, 37.7],
          [8.1, 27.1],
        ],
        358,
        [0.4, 9.5],
      ),
      { eaves: 14, wall: "decoWhite", roof: TILES, slopes: [[3.4, 2]] },
    );
    for (const x of [-7.6, 7.6]) {
      const at: V3 = [x, 0, 35.6];
      campanile(kit, at, 0, {
        side: 4.6,
        shaft: 30,
        belfry: 36.5,
        wall: WHITE,
        arches: 1,
        lesenes: 1,
      });
      kit.both(LEAD).lathe(
        [x, 37.2, 35.6],
        [
          [0, 2],
          [1, 2.2],
          [2.4, 1.6],
          [3.4, 0.7],
          [5, 0.3],
          [6.6, 0.05],
        ],
        12,
      );
      kit.solid([x, 0, 35.6], [x, 40, 35.6], 5);
    }
    dogana(kit);
  },
};

/** Both quays of the wedge, from its broad end to the point, and what the roofs between them stand on. */
const north = (t: number): P2 => [-43 + 91 * t, -27.6 + 8.8 * t];
const south = (t: number): P2 => [-31.6 + 82 * t, 40 - 44 * t];
const ridge = (p: P2, q: P2): V3 => [(p[0] + q[0]) / 2, 11.6, (p[1] + q[1]) / 2];
const eave = (p: P2): V3 => [p[0], 8.6, p[1]];
/** The old sea customs at the point: long sheds, and a tower where two giants carry a ball of gold. */
function dogana(kit: Kit): void {
  const shift: P2 = [112.4, -13.5];
  const o = turned(
    [
      [55.1, -20],
      [48, -19],
      [-43.3, -27.9],
      [-34.8, 12.4],
      [-31.7, 14.3],
      [-31.7, 32],
      [-27.4, 46.5],
      [50.3, -4],
      [57.4, -5.2],
    ],
    358,
    shift,
  );
  house(kit, o, { eaves: 8.4, wall: "floodRingPale", roof: TILES, slopes: [[0.4, 0.3]] });
  // One roof beside the other across the wedge.
  for (let i = 0; i < 9; i++) {
    const [t0, t1] = [i / 9.4, (i + 1) / 9.4];
    const [a, b, c, d] = turned([north(t0), north(t1), south(t1), south(t0)], 358, shift);
    const [m, n] = [ridge(a!, b!), ridge(c!, d!)];
    kit.both(TILES).facing([eave(a!), eave(d!), n, m], [-1, 1, 0]);
    kit.both(TILES).facing([eave(b!), eave(c!), n, m], [1, 1, 0]);
    kit.both(WHITE).facing([eave(a!), eave(b!), m], [0, 0, -1]);
    kit.both(WHITE).facing([eave(d!), eave(c!), n], [0, 0, 1]);
    windowsIn(kit, a!, b!);
    windowsIn(kit, c!, d!);
  }
  const [t] = turned([[53, -12.4]], 358, shift) as [P2];
  const at: V3 = [t[0], 0, t[1]];
  kit.both(WHITE).walls(rect(at[0], at[2], 8.6, 8.6), { from: -2, to: 11.4 });
  for (const [x, z] of rect(at[0], at[2], 8, 8))
    for (const k of [-0.4, 0.4]) column(kit.near(WHITE), [x + k, 0, z], 9.6, 0.45, 7);
  kit.near(WHITE).walls(rect(at[0], at[2], 9.8, 9.8), { from: 9.8, to: 10.8, bottom: true });
  kit.both(WHITE).walls(rect(at[0], at[2], 4.4, 4.4), { from: 11.4, to: 14.6 });
  for (const [x, z] of rect(at[0], at[2], 1.8, 1.8)) figure(kit.near("bronze"), [x, 14.6, z], 2.8);
  kit.both("gold").lathe(
    [at[0], 16.8, at[2]],
    Array.from({ length: 9 }, (_, i): P2 => [
      1.7 - Math.cos((i / 8) * Math.PI) * 1.7,
      Math.max(0.03, Math.sin((i / 8) * Math.PI) * 1.7),
    ]),
    16,
  );
  figure(kit.near("bronzeDark"), [at[0], 20.1, at[2]], 3.2);
  kit.solid([at[0], 0, at[2]], [at[0], 22, at[2]], 6);
}
function windowsIn(kit: Kit, a: P2, b: P2): void {
  along(kit.both("black"), a, b, 0, (s) => {
    const x = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
    panel(s, arch(x, 0, 3.4, 4.2, 5.9, 4), 0.12);
  });
}

/** Tall, layered white fronts by Palladio: a high temple over a broad low one. */
function palladian(
  kit: Kit,
  z: number,
  t: { wide: number; high: number; rise: number; broad: number; low: number },
): void {
  const { wide, high, rise, broad, low } = t;
  // The low one behind it, of which only the wings show.
  kit.both(WHITE).box([0, low / 2 - 1, z + 1.6], [broad, low + 2, 1.6]);
  for (const k of [-1, 1]) {
    kit.both(WHITE).facing(
      [
        [k * broad * 0.5, low, z + 0.8],
        [k * wide * 0.4, low, z + 0.8],
        [k * wide * 0.4, low + 4.6, z + 0.8],
      ],
      [0, 0, -1],
    );
    kit
      .both(WHITE)
      .bar([k * (broad / 2 + 0.5), low, z + 1], [k * wide * 0.4, low + 4.9, z + 1], 2.6, 0.7);
    for (const f of [0.29, 0.46])
      kit
        .near(WHITE)
        .box([k * (wide * 0.5 + (broad - wide) * f), low / 2, z + 0.6], [0.9, low, 0.6]);
    kit
      .near(WHITE)
      .box([k * (broad + wide) * 0.25, low - 0.4, z + 0.6], [(broad - wide) * 0.5, 0.8, 1]);
    placed(kit.near("floodRingDim"), [k * (broad + wide) * 0.25, 0, z + 0.8], 0, (s) =>
      panel(s, arch(0, 3, 2, 5.6, 6.6, 3), 0.05),
    );
    figure(kit.near(WHITE), [k * (broad / 2), low + 0.6, z + 1], 3);
  }
  temple(kit, [0, 0, z - 0.4], 0, { wide, high, rise, columns: 4, door: 3.4, figures: 3, r: 0.95 });
  // Smaller gable over the door.
  kit.near(WHITE).bar([-3.4, 9, z - 1], [0, 10.6, z - 1], 1, 0.4);
  kit.near(WHITE).bar([3.4, 9, z - 1], [0, 10.6, z - 1], 1, 0.4);
  kit.near(WHITE).box([0, 8.8, z - 1], [6.8, 0.4, 1]);
  for (let i = 0; i < 5; i++)
    kit.near(WHITE).box([0, 1 - i * 0.4, z - 2.4 - i * 0.6], [wide * 0.8 + i, 0.4, 3]);
}

const giorgio: Model = {
  id: "san-giorgio-maggiore",
  marks: [6],
  at: [249.9, 1.6, 2286.7],
  bearing: 289.3,
  far: 2400,
  build(kit) {
    palladian(kit, -33, { wide: 17.6, high: 17.2, rise: 4.6, broad: 34, low: 11.6 });
    hall(kit, [0, 0, -8], 0, {
      wide: 33.4,
      long: 49,
      eaves: 13.6,
      rise: 5,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, -5], 0, {
      wide: 16.6,
      long: 56,
      eaves: 21.6,
      rise: 4,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, 0], Math.PI / 2, {
      wide: 16.2,
      long: 37,
      eaves: 21.6,
      rise: 4,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, 32], 0, { wide: 18, long: 29, eaves: 20, rise: 4, wall: BRICK, trim: WHITE });
    for (const [x, z] of [
      [18.4, 0],
      [-18.4, 0],
      [0, 46],
    ] as const) {
      kit.both(BRICK).lathe(
        [x, 0, z],
        [
          [-3, 7.3],
          [21, 7.3],
        ],
        20,
      );
      kit.near(WHITE).lathe(
        [x, 20.2, z],
        [
          [0, 7.4],
          [0.1, 7.8],
          [1, 7.9],
          [1.1, 7.3],
        ],
        20,
      );
      kit.both(TILES).lathe(
        [x, 21.2, z],
        [
          [0, 7.8],
          [4.2, 0.2],
        ],
        20,
      );
    }
    // Half-round windows high in the nave.
    for (const k of [-1, 1])
      placed(kit.near("glass"), [k * 8.4, 0, 0], (-k * Math.PI) / 2, (s) => {
        for (const x of [-28, -21, -14]) panel(s, arch(k * x, 17.6, 4.4, 18, 20.2, 4), 0.1);
      });
    dome(kit, [0, 24, 0], {
      r: 7.7,
      drum: 5.6,
      rise: 9,
      lantern: 8.6,
      wall: "floodRingPale",
      windows: 16,
      ribs: 20,
      cap: "statue",
    });
    // The bell tower: brick, white where the bells hang, a cone with an angel.
    const [p] = turned([[48.1, -7.7]], 289.3) as [P2];
    const at: V3 = [p[0], 0, p[1]];
    campanile(kit, at, 0.07, {
      side: 9,
      shaft: 42,
      belfry: 51,
      wall: BRICK,
      arches: 3,
      lesenes: 3,
    });
    kit.both(WHITE).lathe(
      [at[0], 51.6, at[2]],
      [
        [0, 3.7],
        [3.6, 3.7],
        [3.7, 4.1],
        [4.3, 4.1],
      ],
      16,
    );
    for (const [x, z] of rect(0, 0, 7.6, 7.6))
      spire(kit.near(WHITE), [at[0] + x, 51.8, at[2] + z], 0.5, 3, 4);
    for (let i = 0; i < 8; i++)
      placed(kit.near("black"), [at[0], 51.8, at[2]], (i * Math.PI) / 4, (s) =>
        panel(s, arch(0, 0.6, 1.2, 2.2, 2.8, 3), 3.72),
      );
    kit.both("floodCopper").lathe(
      [at[0], 55.9, at[2]],
      [
        [0, 3.9],
        [1, 3.5],
        [12.5, 0.4],
      ],
      16,
    );
    figure(kit.both("gold"), [at[0], 68.2, at[2]], 3.6);
    kit.solid([at[0], 50, at[2]], [at[0], 71, at[2]], 5);
  },
};

const redentore: Model = {
  id: "il-redentore",
  marks: [7],
  at: [-596.1, 1.4, 2793.6],
  bearing: 8.9,
  far: 2200,
  build(kit) {
    palladian(kit, -48.6, { wide: 19.6, high: 17, rise: 4.8, broad: 28.6, low: 12.4 });
    // A plain storey rises behind the gable.
    kit.both(WHITE).box([0, 11, -46.4], [16.4, 25.6, 1.6]);
    for (let i = 0; i < 11; i++)
      kit.near(WHITE).box([0, 0.6 - i * 0.28, -52 - i * 0.7], [13, 0.3, 4]);
    hall(kit, [0, 0, -29], 0, {
      wide: 28.4,
      long: 36,
      eaves: 12.8,
      rise: 3,
      wall: "floodRingPale",
      trim: WHITE,
    });
    hall(kit, [0, 0, -25], 0, {
      wide: 18,
      long: 44,
      eaves: 21.4,
      rise: 4.4,
      wall: "floodRingPale",
      trim: WHITE,
    });
    for (const k of [-1, 1]) {
      // Buttresses in pairs between the chapels.
      for (const z of [-44, -34, -24, -14])
        for (const d of [-0.9, 0.9]) {
          kit.near(WHITE).box([k * 10.6, 16.6, z + d], [3.8, 6.4, 0.7]);
        }
      placed(kit.near("glass"), [k * 9.05, 0, 0], (-k * Math.PI) / 2, (s) => {
        for (const x of [-39, -29, -19]) panel(s, arch(k * x, 17.2, 4.6, 17.8, 20.2, 4), 0.08);
      });
      kit.both("floodRingPale").lathe(
        [k * 9.4, 0, 0],
        [
          [-3, 8],
          [20.6, 8],
        ],
        22,
      );
      kit.near(WHITE).lathe(
        [k * 9.4, 19.8, 0],
        [
          [0, 8.1],
          [0.1, 8.5],
          [0.9, 8.6],
          [1, 8],
        ],
        22,
      );
      kit.both(TILES).lathe(
        [k * 9.4, 20.7, 0],
        [
          [0, 8.5],
          [3.6, 0.2],
        ],
        22,
      );
      // Two round towers like minarets behind the dome.
      const at: V3 = [k * 8.4, 0, 13.4];
      kit.both(WHITE).lathe(
        at,
        [
          [-3, 1.9],
          [30, 1.75],
          [30.1, 2.2],
          [30.7, 2.2],
          [30.8, 1.5],
          [34.6, 1.5],
          [34.7, 2],
          [35.2, 2],
        ],
        12,
      );
      kit.both(LEAD).lathe(
        [at[0], 35.2, at[2]],
        [
          [0, 1.9],
          [6.4, 0.08],
        ],
        12,
      );
      for (let i = 0; i < 4; i++)
        placed(kit.near("black"), [at[0], 30.8, at[2]], (i * Math.PI) / 2, (s) =>
          panel(s, arch(0, 0.5, 0.9, 2.4, 2.9, 3), 1.5),
        );
      kit.solid([at[0], 0, at[2]], [at[0], 41, at[2]], 3.4);
    }
    kit.both("floodRingPale").box([0, 10, 0], [18, 27, 18]);
    kit.both(LEAD).walls(rect(0, 0, 18.6, 18.6), { from: 23.5, to: 25, into: rect(0, 0, 14, 14) });
    dome(kit, [0, 24, 0], {
      r: 7.9,
      drum: 6,
      rise: 9.6,
      lantern: 9.6,
      wall: WHITE,
      windows: 12,
      ribs: 24,
      cap: "statue",
    });
    hall(kit, [0, 0, 17], 0, { wide: 12, long: 20, eaves: 17, rise: 3, wall: "floodRingPale" });
    kit.both("floodRingPale").lathe(
      [0, 0, 27],
      [
        [-3, 6],
        [17, 6],
      ],
      16,
    );
    kit.both(TILES).lathe(
      [0, 17, 27],
      [
        [0, 6.4],
        [3, 0.2],
      ],
      16,
    );
    kit.solid([0, 0, -26], [0, 23, -26], 20, 44);
    kit.solid([0, 0, 0], [0, 38, 0], 15);
    kit.solid([0, 38, 0], [0, 48, 0], 3);
  },
};

/** A tall church of brick by the begging friars: pilasters, a little arcade under the eaves, pointed windows. */
function gothicBay(kit: Kit, a: P2, b: P2, n: number, foot: number, top: number, wide = 1.7): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  windows(kit, a, b, 0, WHITE, {
    n,
    long,
    wide,
    foot,
    spring: top - wide * 1.4,
    top,
    frame: 0.3,
    steps: 3,
  });
  along(kit.near(BRICK), a, b, 0, (s) => {
    for (let i = 0; i <= n; i++) s.box([(i * long) / n, top / 2, -0.25], [1.1, top + 3, 0.7]);
  });
  along(kit.near(WHITE), a, b, 0, (s) => {
    band(s, long, top + 1.6, 0.35, 0.8);
    for (let i = 0; i < long / 1.1; i++) s.box([i * 1.1 + 0.5, top + 1.1, -0.1], [0.45, 0.7, 0.3]);
  });
}

/** Brick front of three parts whose middle rises highest, white niches on its corners. */
function friars(
  kit: Kit,
  z: number,
  f: { wide: number; low: number; mid: number; high: number; portal: number },
): void {
  const { wide, low, mid, high, portal } = f;
  const [a, b] = [wide / 2, wide * 0.27];
  const line: P2[] = [
    [-a, -3],
    [a, -3],
    [a, low],
    [b + 1.6, mid],
    [b, mid + 1.2],
    [b, high - 3.6],
    [b * 0.55, high - 1.6],
    [0, high],
    [-b * 0.55, high - 1.6],
    [-b, high - 3.6],
    [-b, mid + 1.2],
    [-b - 1.6, mid],
    [-a, low],
  ];
  kit.both(BRICK).plate(line, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 1.6);
  const s = kit.near(WHITE);
  for (let i = 2; i < line.length; i++) {
    const [p, q] = [line[i]!, line[(i + 1) % line.length]!];
    if (Math.abs(p[0] - q[0]) > 0.2 && q[1] > 0)
      s.bar([p[0], p[1] + 0.2, z], [q[0], q[1] + 0.2, z], 2.2, 0.55, true);
  }
  for (const [x, y] of [
    [-a + 0.7, low],
    [a - 0.7, low],
    [-b + 0.7, high - 3.4],
    [b - 0.7, high - 3.4],
    [0, high],
  ] as const) {
    for (const [u, v] of rect(0, 0, 1.3, 1.3)) s.box([x + u, y + 1.7, z + v], [0.25, 2.8, 0.25]);
    s.box([x, y + 0.2, z], [1.9, 0.5, 1.9]);
    figure(s, [x, y + 0.4, z], 2);
    spire(s, [x, y + 3.1, z], 1.2, 2.8, 4);
  }
  for (const x of [-b - 0.4, b + 0.4, -a + 0.7, a - 0.7])
    kit
      .near(BRICK)
      .box(
        [x, (Math.abs(x) > b + 1 ? low : mid) / 2, z - 0.9],
        [1.5, Math.abs(x) > b + 1 ? low : mid, 1],
      );
  const rose = (
    stuff: typeof WHITE | "glass",
    x: number,
    y: number,
    r: number,
    out: number,
  ): void => placed(kit.near(stuff), [0, 0, z], 0, (t) => panel(t, circle(x, y, r, 20), out));
  for (const [x, y, r] of [
    [0, high * 0.68, 2.9],
    [-a * 0.72, low * 0.66, 1.5],
    [a * 0.72, low * 0.66, 1.5],
  ] as const) {
    rose(WHITE, x, y, r + 0.55, 0.88);
    rose("glass", x, y, r, 0.98);
  }
  placed(kit.near(WHITE), [0, 0, z], 0, (t) =>
    panel(t, arch(0, 0, portal + 2.4, portal * 1.25, portal * 2.1, 5), 1),
  );
  placed(kit.near("black"), [0, 0, z], 0, (t) =>
    panel(t, arch(0, 0, portal, portal * 1.2, portal * 1.8, 5), 1.1),
  );
  for (const x of [-portal * 0.72, portal * 0.72])
    column(s, [x, 0, z - 1.3], portal * 1.4, 0.35, 7);
}

const frari: Model = {
  id: "frari",
  marks: [8],
  at: [-1058.6, 1.8, 1455],
  bearing: 48.8,
  far: 2400,
  build(kit) {
    friars(kit, -46, { wide: 31, low: 17.5, mid: 21, high: 31.5, portal: 4 });
    hall(kit, [0, 0, -14], 0, {
      wide: 30.4,
      long: 64,
      eaves: 16.4,
      rise: 8,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, -9], 0, {
      wide: 14.6,
      long: 73,
      eaves: 25,
      rise: 5,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, 27.4], Math.PI / 2, {
      wide: 15,
      long: 47,
      eaves: 25,
      rise: 5,
      wall: BRICK,
      trim: WHITE,
    });
    gothicBay(kit, [15.2, -45], [15.2, 18], 6, 5, 13.4);
    gothicBay(kit, [-15.2, 18], [-15.2, -45], 6, 5, 13.4);
    gothicBay(kit, [7.3, -45], [7.3, 18], 6, 20.4, 23.6, 1.3);
    gothicBay(kit, [-7.3, 18], [-7.3, -45], 6, 20.4, 23.6, 1.3);
    // Choir and chapels, tall and many-sided.
    const choir = (x: number, r: number, high: number, z: number): void => {
      const ring = circle(x, z, r, 10, Math.PI / 10);
      kit.both(BRICK).walls(ring, { from: -3, to: high, top: false });
      kit.near(WHITE).walls(inset(ring, -0.4), { from: high - 0.8, to: high, bottom: true });
      kit.both(TILES).walls(inset(ring, -0.6), {
        from: high,
        to: high + r * 0.6,
        into: circle(x, z, 0.2, 10, Math.PI / 10),
      });
      for (let i = 1; i < 6; i++) {
        const t = Math.PI + (i / 6 - 0.5) * Math.PI * 0.99;
        for (const y of r > 5 ? [6, 15.5] : [5])
          placed(kit.near("glass"), [x, 0, z], t, (s) =>
            panel(
              s,
              arch(0, y, r * 0.3, y + (r > 5 ? 6 : 6.5), y + (r > 5 ? 7.8 : 8), 3),
              r * 0.955 + 0.16,
            ),
          );
      }
    };
    hall(kit, [0, 0, 38], 0, {
      wide: 14.6,
      long: 10,
      eaves: 25,
      rise: 5,
      wall: BRICK,
      trim: WHITE,
    });
    choir(0, 7.6, 25, 43);
    for (const x of [-20.4, -12.6, 12.6, 20.4]) choir(x, 3.9, 16, 37);
    kit.both(BRICK).box([0, 7, 36], [47, 20, 6]);
    // The second tallest bell tower of the city, eight-sided on top.
    const [p] = turned([[-0.1, 17.4]], 48.8) as [P2];
    const at: V3 = [p[0], 0, p[1]];
    campanile(kit, at, 0, { side: 9.6, shaft: 47, belfry: 56, wall: BRICK, arches: 3, lesenes: 3 });
    const ring = (r: number): P2[] => circle(at[0], at[2], r, 8, Math.PI / 8);
    kit.both(BRICK).walls(ring(3.9), { from: 56.6, to: 65.4, top: false });
    kit.both(WHITE).walls(ring(4.4), { from: 65.4, to: 66.4, bottom: true });
    kit.near(WHITE).walls(ring(4.2), { from: 57.4, to: 58, bottom: true });
    for (let i = 0; i < 8; i++) {
      placed(kit.near("black"), [at[0], 57.6, at[2]], (i * Math.PI) / 4, (s) =>
        panel(s, arch(0, 1.4, 1.3, 5.4, 6.3, 3), 3.62),
      );
      const [x, z] = ring(4.1)[i]!;
      spire(kit.near(WHITE), [x, 66.4, z], 0.32, 1.7, 4);
    }
    kit.both(TILES).walls(ring(3.8), { from: 66.4, to: 68.2, into: ring(0.1) });
    kit.solid([at[0], 54, at[2]], [at[0], 68, at[2]], 8.4);
  },
};

const zanipolo: Model = {
  id: "santi-giovanni-e-paolo",
  marks: [9],
  at: [189.4, 1.8, 1198],
  bearing: 289.1,
  far: 2400,
  build(kit) {
    friars(kit, -68, { wide: 30, low: 18, mid: 23, high: 35, portal: 4.2 });
    hall(kit, [0, 0, -29], 0, { wide: 29, long: 77, eaves: 17, rise: 8, wall: BRICK, trim: WHITE });
    hall(kit, [0, 0, -22], 0, {
      wide: 14.8,
      long: 91,
      eaves: 29.4,
      rise: 4.6,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, 0], Math.PI / 2, {
      wide: 15.4,
      long: 47,
      eaves: 29.4,
      rise: 4.6,
      wall: BRICK,
      trim: WHITE,
    });
    hall(kit, [0, 0, 12], 0, {
      wide: 14.8,
      long: 18,
      eaves: 29.4,
      rise: 4.6,
      wall: BRICK,
      trim: WHITE,
    });
    gothicBay(kit, [14.5, -66], [14.5, -8], 5, 6, 14.4);
    gothicBay(kit, [-14.5, -8], [-14.5, -66], 5, 6, 14.4);
    gothicBay(kit, [7.4, -66], [7.4, -8], 5, 24, 27.8, 1.5);
    gothicBay(kit, [-7.4, -8], [-7.4, -66], 5, 24, 27.8, 1.5);
    // Great windows in the ends of the crossing.
    for (const k of [-1, 1]) {
      const yaw = (-k * Math.PI) / 2;
      placed(kit.near(WHITE), [k * 23.5, 0, 0], yaw, (s) =>
        panel(s, arch(0, 8, 8.6, 21, 28, 6), 0.1),
      );
      placed(kit.near("glass"), [k * 23.5, 0, 0], yaw, (s) =>
        panel(s, arch(0, 8.6, 7.6, 21, 27.2, 6), 0.2),
      );
      placed(kit.near(WHITE), [k * 23.5, 0, 0], yaw, (s) => {
        for (const x of [-1.9, 0, 1.9]) s.box([x, 15.6, -0.3], [0.3, 14, 0.2]);
        for (const y of [13, 17.6, 21.6]) s.box([0, y, -0.3], [7.6, 0.3, 0.2]);
      });
    }
    for (const [x, z, r, high] of [
      [0, 23, 7.6, 29.4],
      [10.8, 13, 3.9, 20],
      [-10.8, 13, 3.9, 20],
      [18.6, 13, 3.7, 20],
      [-18.6, 13, 3.7, 20],
    ] as const) {
      const ring = circle(x, z, r, 10, Math.PI / 10);
      kit.both(BRICK).walls(ring, { from: -3, to: high, top: false });
      kit.near(WHITE).walls(inset(ring, -0.4), { from: high - 0.8, to: high, bottom: true });
      kit.both(TILES).walls(inset(ring, -0.6), {
        from: high,
        to: high + r * 0.6,
        into: circle(x, z, 0.2, 10, Math.PI / 10),
      });
      for (let i = -2; i <= 2; i++)
        for (const y of r > 5 ? [7, 17.6] : [6])
          placed(kit.near("glass"), [x, 0, z], Math.PI + (i * Math.PI) / 5, (s) =>
            panel(s, arch(0, y, r * 0.3, y + 7, y + 8.6, 3), r * 0.955 + 0.16),
          );
    }
    kit.both("floodRingPale").lathe(
      [0, 31, 0],
      [
        [0, 7.4],
        [4, 7.4],
      ],
      24,
    );
    dome(kit, [0, 33.4, 0], {
      r: 7,
      drum: 3.6,
      rise: 9,
      lantern: 7,
      wall: BRICK,
      windows: 12,
      ribs: 20,
      swell: 0.05,
    });
    // The Rosary chapel to the north, chapels to the south.
    hall(kit, turnedAt([20.2, -17.7]), Math.PI / 2, {
      wide: 10.8,
      long: 27,
      eaves: 12,
      rise: 3,
      wall: BRICK,
    });
    for (const [x, z] of [
      [-17.6, -44],
      [-17.6, -22],
    ] as const) {
      hall(kit, [x, 0, z], Math.PI / 2, {
        wide: 8.4,
        long: 8,
        eaves: 10,
        rise: 2.2,
        wall: BRICK,
        trim: WHITE,
      });
      kit
        .both(BRICK)
        .walls(circle(x - 3.4, z, 4.6, 8, Math.PI / 8), { from: -3, to: 9.6, top: false });
      kit
        .near(WHITE)
        .walls(circle(x - 3.4, z, 4.9, 8, Math.PI / 8), { from: 9, to: 9.6, bottom: true });
      kit.both(TILES).walls(circle(x - 3.4, z, 5.1, 8, Math.PI / 8), {
        from: 9.6,
        to: 12.2,
        into: circle(x - 3.4, z, 0.2, 8, Math.PI / 8),
      });
    }
    kit.solid([0, 44, 0], [0, 53, 0], 3);
  },
};
/** Map metres from the dome to the middle of the chapel. */
const turnedAt = (map: P2): V3 => {
  const [p] = turned([map], 289.1) as [P2];
  return [p[0], 0, p[1]];
};

/** Height of the way over the Rialto bridge, by metres from its middle. */
const deck = (x: number): number =>
  1.4 + 6.4 * Math.max(0, 1 - Math.max(0, Math.abs(x) - 4.4) / 18.6);
const rialto: Model = {
  id: "rialto-bridge",
  marks: [10],
  at: [-317.6, 0.9, 1327.3],
  bearing: 39.7,
  far: 1800,
  build(kit) {
    // x runs along the bridge from the San Polo side to San Marco, 48 m; -z looks up the canal.
    const [half, wide] = [24, 22.8];
    const span: P2[] = Array.from({ length: 21 }, (_, i): P2 => {
      const a = (i / 20) * Math.PI;
      return [-Math.cos(a) * 14.4, -1.4 + Math.sin(a) * 7.4];
    });
    const top = [-half, -4.4, 4.4, half].map((x): P2 => [x, deck(x)]);
    const side: P2[] = [
      [-half, -4],
      [-14.4, -4],
      ...span,
      [14.4, -4],
      [half, -4],
      ...top.toReversed(),
    ];
    const across = wide / 2 - 0.5;
    for (const k of [-1, 1])
      kit.both(WHITE).plate(side, [], [0, 0, k * across], [1, 0, 0], [0, 1, 0], 1);
    // Under the arch, and the way over it.
    kit
      .both("floodRingPale")
      .grid([across, -across].map((z) => span.map(([x, y]): V3 => [x, y, z])));
    kit
      .both("floodRingPale")
      .grid([-across, across].map((z) => top.map(([x, y]): V3 => [x, y - 0.05, z])).toReversed());
    kit
      .near("marble")
      .grid(
        [-1, 1]
          .map((k) => span.map(([x, y]): V3 => [x * 1.045, y * 1.045 + 0.5, k * 0.1]))
          .map((row, i) => row.map(([x, y]): V3 => [x, y, -wide / 2 - 0.1 + i * 0.3])),
      );
    for (const k of [-1, 1]) {
      // Ring of the arch, cornice, balustrade.
      const ring = [0, 1].map((o) =>
        span.map(([x, y]): V3 => [
          x * (1 + o * 0.075),
          (y + 1.4) * (1 + o * 0.12) - 1.4,
          k * (wide / 2 + 0.12),
        ]),
      );
      kit.near("floodRingPale").grid(k > 0 ? ring.toReversed() : ring);
      for (let i = 1; i < top.length; i++) {
        const [a, b] = [top[i - 1]!, top[i]!];
        kit
          .near("marble")
          .bar(
            [a[0], a[1] - 0.1, k * (wide / 2 + 0.2)],
            [b[0], b[1] - 0.1, k * (wide / 2 + 0.2)],
            1,
            0.45,
            true,
          );
        kit
          .both("marble")
          .bar(
            [a[0], a[1] + 1.1, k * (wide / 2 - 0.1)],
            [b[0], b[1] + 1.1, k * (wide / 2 - 0.1)],
            0.45,
            0.25,
            true,
          );
        const n = Math.round((b[0] - a[0]) / 0.55);
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n;
          kit
            .near("marble")
            .box(
              [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 0.55, k * (wide / 2 - 0.1)],
              [0.22, 1, 0.22],
            );
        }
      }
      // Six shops on every side of each row, one step lower each, under roofs of lead.
      const z = k * 4.9;
      for (const e of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const x = e * (4.3 + 1.45 + i * 2.9);
          const y = deck(x + e * 1.45);
          kit.both("floodRingPale").box([x, y + 1.6, z], [2.86, 5, 4.4]);
          for (const f of [-1, 1]) {
            placed(kit.near("marble"), [x, y, z], f > 0 ? 0 : Math.PI, (s) => {
              panel(s, arch(0, 0, 2.5, 2.6, 3.7, 4), 2.24);
              s.box([0, 4.1, -2.3], [2.9, 0.35, 0.5]);
            });
            placed(kit.near(i % 2 ? "black" : "steelBrown"), [x, y, z], f > 0 ? 0 : Math.PI, (s) =>
              panel(s, arch(0, 0, 1.9, 2.5, 3.4, 4), 2.32),
            );
            // Slope of the roof.
            kit.both(LEAD).facing(
              [
                [x - 1.5, y + 4.1, z + f * 2.6],
                [x + 1.5, y + 4.1, z + f * 2.6],
                [x + 1.5, y + 5.5, z],
                [x - 1.5, y + 5.5, z],
              ],
              [0, 1, f * 0.6],
            );
          }
          kit.both("floodRingPale").facing(
            [
              [x + e * 1.45, y + 4, z - 2.4],
              [x + e * 1.45, y + 4, z + 2.4],
              [x + e * 1.45, y + 5.4, z],
            ],
            [e, 0, 0],
          );
          kit.near(i % 3 ? "steelGreen" : "red").box([x, y + 2.9, z - k * 2.9], [2.5, 0.1, 1.3]);
        }

      // The two halves of the great arch in the middle.
      const y = deck(0);
      placed(kit.both(WHITE), [0, y, k * 4.9], 0, (s) => {
        const door = arch(0, 0, 3.6, 3.9, 5.7, 6).toReversed();
        s.plate(
          [[-4.1, 0], ...door, [4.1, 0], [4.1, 6.7], [0, 8.7], [-4.1, 6.7]],
          [],
          [0, 0, 0],
          [1, 0, 0],
          [0, 1, 0],
          4.6,
        );
      });
      kit.both(LEAD).facing(
        [
          [-4.4, y + 6.7, k * 4.9 - 2.6],
          [-4.4, y + 6.7, k * 4.9 + 2.6],
          [0, y + 8.9, k * 4.9 + 2.6],
          [0, y + 8.9, k * 4.9 - 2.6],
        ],
        [-0.5, 1, 0],
      );
      kit.both(LEAD).facing(
        [
          [4.4, y + 6.7, k * 4.9 - 2.6],
          [4.4, y + 6.7, k * 4.9 + 2.6],
          [0, y + 8.9, k * 4.9 + 2.6],
          [0, y + 8.9, k * 4.9 - 2.6],
        ],
        [0.5, 1, 0],
      );
      for (const x of [-3.2, 3.2]) kit.near("marble").box([x, y + 3, k * 7.3], [0.7, 6, 0.4]);
      kit.near("marble").box([0, y + 6.5, k * 7.25], [8.8, 0.5, 0.6]);
    }
    // Steps across, as thin shadows.
    for (const e of [-1, 1])
      for (let i = 0; i < 22; i++) {
        const x = e * (5 + i * 0.84);
        for (const [z, w] of [
          [0, 5],
          [-9.1, 3.8],
          [9.1, 3.8],
        ] as const)
          kit.near("marble").box([x, deck(x) + 0.02, z], [0.42, 0.2, w], false);
      }
    // Gondolas on their way under it, others at the bank below.
    gondola(kit, [3, -1.1, -20], 0.12, false);
    gondola(kit, [-5, -1.1, 21], 0.05, false);
    for (let i = 0; i < 9; i++) gondola(kit, [-17.4 + i * 0.4, -1.1, 21 + i * 2.2], 1.5);
    kit.solid([-24, -3, 0], [-24, 20, 0], 1, 1, ERASE);
    kit.solid([0, -4, 0], [0, 24, 0], 47, 24, ERASE);
    const path = [
      [-24, 1],
      [-15.5, 3.4],
      [-9, 6.6],
      [0, 8.4],
      [9, 6.6],
      [15.5, 3.4],
      [24, 1],
    ] as const;
    for (let i = 1; i < path.length; i++) {
      const [[x0, y0], [x1, y1]] = [path[i - 1]!, path[i]!];
      kit.solid([x0, y0 + 1.5, 0], [x1, y1 + 1.5, 0], wide, 4.4);
    }
    for (const e of [-1, 1]) kit.solid([e * 19.4, -4, 0], [e * 19.4, 3.5, 0], 9, wide);
    kit.solid([-4.2, 12, 0], [4.2, 12, 0], 14.6, 9);
  },
};

const accademia: Model = {
  id: "accademia-bridge",
  at: [-864, 0.9, 2034.6],
  bearing: 119.4,
  far: 1500,
  build(kit) {
    // x runs along the bridge, 48 m of timber over the canal.
    const [half, w] = [24.5, 3.1];
    const rise = (x: number, foot: number, high: number): number =>
      foot + (high - foot) * (1 - (x / half) ** 2);
    const n = 16;
    const row = (foot: number, high: number, z: number): V3[] =>
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const x = -half + (i * 2 * half) / n;
        return [x, rise(x, foot, high), z];
      });
    kit.both("planks").grid([row(1.4, 7.4, -w), row(1.4, 7.4, w)].toReversed());
    kit.both("planks").grid([row(1.1, 7.1, -w), row(1.1, 7.1, w)]);
    for (const z of [-w, w]) {
      const [low, high] = [row(-1, 5.6, z), row(1.3, 7.3, z)];
      kit.both("steelBrown").bars(low, 0.5, 0.7);
      kit.both("steelBrown").bars(high, 0.45, 0.6);
      kit.both("steelBrown").bars(row(2.7, 8.6, z), 0.24, 0.2);
      for (let i = 0; i <= n; i++) {
        kit.near("steelBrown").bar(low[i]!, [low[i]![0], high[i]![1] + 1.35, z], 0.3);
        if (i) kit.near("steelBrown").bar(low[i - 1]!, high[i]!, 0.26);
        if (i) kit.near("steelBrown").bar(high[i - 1]!, low[i]!, 0.26);
      }
      kit.near("lineBrown").line(row(2.1, 8, z), 0.05);
    }
    kit.near("steelBrown").bars(row(0, 6.2, 0), 0.3, 0.5);
    for (const e of [-1, 1]) {
      kit.both("floodRingPale").box([e * 22.6, -0.6, 0], [4.6, 4.4, 8.4]);
      for (let i = 0; i < 26; i++)
        kit
          .near("floodRingPale")
          .box(
            [e * (9 + i * 0.6), rise(9 + i * 0.6, 1.4, 7.4) + 0.05, 0],
            [0.12, 0.12, 5.8],
            false,
          );
      kit.solid([e * 22.6, -3, 0], [e * 22.6, 2, 0], 4.6, 8);
    }
    const path = [-24, -12, 0, 12, 24].map((x): V3 => [x, rise(x, 1.8, 7.4), 0]);
    for (let i = 1; i < path.length; i++) kit.solid(path[i - 1]!, path[i]!, 6.4, 2);
  },
};

const stucky: Model = {
  id: "molino-stucky",
  marks: [11],
  at: [-1599, 1.6, 2471],
  far: 2600,
  build(kit) {
    const look = {
      wall: "brickRed",
      roof: TILES,
      trim: "floodRingPale",
      bay: 3.4,
      storey: 3.9,
    } as const;
    // The mill's wings around their yards, as the map has them.
    house(
      kit,
      [
        [-46.7, -90.9],
        [-72.8, -18.6],
        [-57.4, -12.1],
        [-39.6, -61.8],
        [-25.7, -56.1],
        [-29.9, -46.4],
        [-1.2, -34.9],
        [2.4, -44.1],
        [14.1, -38.9],
        [9.1, -51.9],
        [-25.3, -66.8],
        [-19.9, -81],
      ],
      { ...look, eaves: 21, slopes: [[5, 3.6]] },
    );
    house(
      kit,
      [
        [15.1, -70],
        [9.1, -51.9],
        [14.1, -38.9],
        [22.8, -45.9],
        [34.2, -40.3],
        [26.9, -23.1],
        [39.5, -21.1],
        [43.2, -19.6],
        [34.8, 3.3],
        [47.1, 6.1],
        [64.7, -43.2],
        [66.3, -51.4],
      ],
      { ...look, eaves: 25, slopes: [[5, 3.6]] },
    );
    house(
      kit,
      [
        [18.2, -27],
        [-0.7, 14.3],
        [13.9, 20.9],
        [24.8, -3],
        [31.6, -0.1],
        [39.5, -21.1],
        [26.9, -23.1],
      ],
      { ...look, eaves: 19, slopes: [[4, 3]] },
    );
    house(
      kit,
      [
        [30.2, 1.5],
        [17.6, 33.9],
        [-55, -3.1],
        [-60.8, 8.6],
        [-29, 24.7],
        [-41.7, 61.8],
        [-0.3, 83],
        [-2.8, 89],
        [-9.8, 86],
        [-12.8, 93.6],
        [2.6, 99.9],
        [8.9, 100.4],
        [47.1, 6.1],
      ],
      { ...look, eaves: 17, slopes: [[4.5, 3.2]] },
    );
    // The high house at the canal: nine floors, a stepped gable, turrets.
    const yaw = -0.35;
    const at: V3 = [40, 0, -50];
    placed(kit.both("brickRed"), at, yaw, (s) =>
      s.walls(rect(0, 0, 25, 24), { from: -3, to: 35, bay: 3.1, storey: 3.9, top: false }),
    );
    placed(kit.both(TILES), at, yaw, (s) =>
      s.walls(rect(0, 0, 25.6, 24.6), { from: 35, to: 43, into: rect(0, 0, 25, 0.4) }),
    );
    placed(kit.both(BRICK), at, yaw, (s) => {
      for (const [w, y] of [
        [25, 36.4],
        [19, 39.4],
        [13, 42.4],
        [7, 45.4],
      ] as const)
        s.box([0, (33 + y) / 2, -12], [w, y - 33, 1.3]);
    });
    placed(kit.near("floodRingPale"), at, yaw, (s) => {
      for (const [w, y] of [
        [25, 36.4],
        [19, 39.4],
        [13, 42.4],
        [7, 45.4],
      ] as const)
        s.box([0, y, -12], [w + 0.5, 0.45, 1.8]);
      for (const y of [8, 20, 32]) s.box([0, y, 0], [25.6, 0.5, 24.6]);
      s.box([0, 38, -12.7], [9.4, 2.6, 0.2]);
    });
    placed(kit.near("glass"), at, yaw, (s) => {
      for (const x of [-7, -3.5, 0, 3.5, 7]) panel(s, arch(x, 33, 1.5, 35, 36, 3), 12.75);
    });
    placed(kit.both(BRICK), at, yaw, (s) => {
      for (const x of [-12.5, 12.5]) s.walls(circle(x, -12, 1.7, 8, 0.39), { from: 0, to: 41 });
    });
    placed(kit.both("floodCopper"), at, yaw, (s) => {
      for (const x of [-12.5, 12.5]) spire(s, [x, 41, -12], 2.1, 7);
    });
    // The tower with its pointed roof on the corner to the west.
    const corner: V3 = [-37.6, 0, -84.6];
    placed(kit.both("brickRed"), corner, yaw, (s) =>
      s.walls(rect(0, 0, 9, 9), { from: -3, to: 33, bay: 3, storey: 4, top: false }),
    );
    placed(kit.both("floodRingPale"), corner, yaw, (s) => s.box([0, 33.3, 0], [10.4, 0.9, 10.4]));
    placed(kit.both(BRICK), corner, yaw, (s) => s.box([0, 36, 0], [8.6, 5, 8.6]));
    placed(kit.near("lampWindow"), corner, yaw, (s) => {
      for (const x of [-2.4, 0, 2.4]) panel(s, arch(x, 34.4, 1.3, 36.4, 37.4, 3), 4.4);
    });
    placed(kit.both("floodCopper"), corner, yaw, (s) =>
      s.walls(rect(0, 0, 10, 10), { from: 38.4, to: 51, into: rect(0, 0, 0.2, 0.2) }),
    );
    placed(kit.near(BRICK), corner, yaw, (s) => {
      for (const [x, z] of rect(0, 0, 9.2, 9.2)) spire(s, [x, 33.6, z], 0.9, 7);
    });
    kit.both(BRICK).lathe(
      [4, 0, 30],
      [
        [0, 2],
        [44, 1.3],
        [44.1, 1.7],
        [45.4, 1.7],
      ],
      12,
    );
    kit.solid([-37.6, 0, -84.6], [-37.6, 47, -84.6], 9);
    kit.solid([40, 0, -50], [40, 42, -50], 24);
    kit.solid([4, 0, 30], [4, 45, 30], 3.4);
  },
};

export const CITY: readonly Model[] = [
  salute,
  giorgio,
  redentore,
  frari,
  zanipolo,
  rialto,
  accademia,
  stucky,
];
