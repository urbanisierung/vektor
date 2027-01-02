/** What stands around the bay: cliffs of schist and granite, the wild islet, lighthouses, churches, the dam on the Couesnon. */
import type { V3 } from "@vektor/shell";
import { gabled, windows } from "../allgaeu/parts";
import { noise } from "../dolomites/rock";
import { battlements } from "../karlsruhe/parts";
import { coast } from "../kit/chalk";
import { lighthouse, minster } from "../kit/minster";
import { type Level, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { EDGES } from "./line";

/** Runs of a few metres above the beach need no wall. */
const CLIFFS: readonly Model[] = EDGES.filter((edge) => edge.some((e) => e[2] > 25)).map(
  (edge, i): Model => {
    const middle = edge[Math.floor(edge.length / 2)]!;
    const at: V3 = [middle[0], 0, middle[1]];
    return {
      id: `bay-cliff-${i}`,
      scenery: true,
      at,
      far: 2600,
      build: (kit) =>
        coast(kit, at, edge, {
          stuff: "rockAbbey",
          cap: "bayGrass",
          seed: 40 + i * 5,
          cut: 12,
          bed: 10,
          rough: 11,
          lean: 0.55,
          ends: 0.15,
        }),
    };
  },
);

/** The islet that nobody lives on: birds only. Its shore from the map, its back from photographs: 45 metres, steep in the north. */
const SHORE: readonly P2[] = [
  [-29, -68],
  [-59, -56],
  [-88, -38],
  [-121, -11],
  [-137, -7],
  [-138, 6],
  [-136, 19],
  [-130, 39],
  [-110, 53],
  [-90, 50],
  [-48, 58],
  [15, 61],
  [45, 67],
  [73, 60],
  [110, 52],
  [120, 37],
  [118, 17],
  [124, -1],
  [123, -19],
  [86, -55],
  [57, -66],
  [7, -70],
];
const tombelaine: Model = {
  id: "tombelaine",
  at: [2708, 0, 11_079],
  far: 3200,
  build(kit) {
    const PEAK: P2 = [8, -14];
    const draw = (level: Level, around: number, rings: number): void => {
      const line = Array.from({ length: around }, (_, i): P2 => {
        const t = (i / around) * SHORE.length;
        const [a, b] = [SHORE[Math.floor(t)]!, SHORE[(Math.floor(t) + 1) % SHORE.length]!];
        const f = t % 1;
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      });
      const point = (i: number, j: number): V3 => {
        const p = line[i % around]!;
        const t = j / rings;
        const k = 1.06 - t * 1.06;
        const x = PEAK[0] + (p[0] - PEAK[0]) * k;
        const z = PEAK[1] + (p[1] - PEAK[1]) * k;
        const north = Math.max(0, -p[1] / 70);
        const rise = t ** (0.95 - 0.4 * north);
        const wild =
          (8 * noise(x / 30, z / 30, 71) + 5 * noise(x / 11, z / 11, 72)) *
          Math.min(1, t * 5) *
          (1 - t * 0.5);
        return [x, -5 + 49 * rise + wild, z];
      };
      for (let j = 0; j < rings; j++)
        for (let i = 0; i < around; i++) {
          const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
          for (const tri of [
            [a, b, c],
            [a, c, d],
          ] as const) {
            const [u, v] = [
              tri[1].map((q, k) => q - tri[0][k]!),
              tri[2].map((q, k) => q - tri[0][k]!),
            ];
            const n = [
              u[1]! * v[2]! - u[2]! * v[1]!,
              u[2]! * v[0]! - u[0]! * v[2]!,
              u[0]! * v[1]! - u[1]! * v[0]!,
            ];
            const flat = Math.abs(n[1]!) / (Math.hypot(...n) || 1);
            const green = flat > 0.82 && tri[0][1] > 7;
            kit[level](green ? "bayGrass" : "rockAbbey").facing([...tri], [0, 1, 0]);
          }
        }
    };
    draw("near", 72, 14);
    draw("far", 24, 5);
    // What is left of a fort from the Hundred Years' War.
    kit.both("abbeyStone").walls(rect(46, 30, 9, 1.4), { from: 8, to: 24 });
    kit.near("abbeyStone").walls(rect(41.5, 33, 1.4, 7), { from: 8, to: 20 });
    kit.solid([-90, 7, 0], [90, 7, 0], 90, 14, STAND);
    kit.solid([-50, 20, -12], [56, 20, -12], 56, 36, STAND);
  },
};

/** The dam of 2009 lets the tide in and sends it back with the river, to wash the sand away from the Mont. */
const dam: Model = {
  id: "barrage",
  at: [2765, 0, 15_818],
  bearing: 5,
  far: 2000,
  build(kit) {
    for (let i = 0; i <= 8; i++) {
      const x = -60 + i * 15;
      kit.both("abbeyStone").walls(rect(x, 0, 2.6, 17), { from: -6, to: 6.6 });
      if (i < 8) kit.near("steelDark").box([x + 7.5, 1.6, 2], [12.2, 7, 1.2]);
    }
    kit.both("concrete").box([0, 7, -2], [142, 0.9, 13]);
    // The balcony over the water, of bronze and oak.
    kit.both("woodDark").box([0, 7.2, -12], [96, 0.5, 9]);
    for (const z of [-16.4, -8.6, 4.4])
      kit.near("bronze").box([0, 8.2, z], [z < -10 ? 96 : 140, 1.1, 0.16]);
    for (let x = -40; x <= 40; x += 16)
      kit.near("abbeyStone").walls(rect(x, -13, 1.6, 3), { from: -6, to: 7 });
    kit.solid([-71, 1, 0], [71, 1, 0], 20, 14, STAND);
  },
};

const lihou: Model = {
  id: "phare-cap-lihou",
  marks: [2],
  at: [-4625, 30, -8275],
  far: 2200,
  build(kit) {
    lighthouse(kit, { high: 24, r: 2.9, wall: "abbeyStone", head: "red" });
    gabled(
      kit,
      [
        [5, -5],
        [5, 5],
        [19, 5],
        [19, -5],
      ],
      { from: -6, eaves: 5, rise: 4, wall: "abbeyStone", roof: "slate" },
    );
  },
};
const notreDame: Model = {
  id: "notre-dame-granville",
  marks: [3],
  at: [-4036, 26.5, -8520],
  bearing: 8,
  far: 2200,
  build(kit) {
    minster(kit, {
      wall: "abbeyStone",
      roof: "slate",
      deep: 16,
      nave: { from: -31, to: 22, wide: 10, eaves: 11, rise: 7 },
      aisles: { wide: 19, eaves: 6 },
      arms: { x: -3, wide: 9, long: 33, eaves: 10, rise: 7 },
      apse: 5,
      buttresses: true,
      towers: [{ x: -3, z: 0, side: 9, walls: 25, top: 41, sides: 8, rows: [18] }],
    });
  },
};
const gervais: Model = {
  id: "saint-gervais",
  marks: [5],
  at: [14_068, 97, 8163],
  bearing: -4,
  far: 2600,
  build(kit) {
    minster(kit, {
      wall: "abbeyStone",
      roof: "slate",
      nave: { from: -28, to: 24, wide: 11, eaves: 17, rise: 8 },
      aisles: { wide: 21, eaves: 9 },
      arms: { x: 8, wide: 11, long: 33, eaves: 17, rise: 8 },
      apse: 5.5,
      buttresses: true,
      towers: [
        { x: -33, z: 0, side: 11, walls: 52, top: 74, sides: 8, rows: [22, 38], pinnacles: true },
      ],
    });
  },
};
/** Islands of granite out in the sea: a lighthouse and a fort. */
const chausey: Model = {
  id: "phare-chausey",
  marks: [4],
  at: [-19_987, 10.4, -12_163],
  far: 2200,
  build(kit) {
    kit.both("marble").walls(rect(0, 0, 16, 11), { from: -4, to: 7 });
    windows(kit, rect(0, 0, 16, 11), [{ y: 2.2, w: 1.1, h: 2, bay: 4, flat: true }]);
    lighthouse(kit, { high: 19, r: 2.8, wall: "abbeyStone", head: "red", sides: 4 });
    const fort = circle(-99, -203, 45, 10, 0.2);
    kit.both("abbeyStone").walls(fort, { from: -4, to: 11 });
    battlements(kit.near("abbeyStone"), fort, 11, 1.2);
    kit.both("bayGrass").flat(circle(-99, -203, 42, 10, 0.2), 11.05);
    kit.solid([-144, 4, -203], [-54, 4, -203], 86, 14, STAND);
  },
};
/** A hut of stone with a roof of stone on the cliff of Carolles, where customs men looked out for smugglers. */
const cabin: Model = {
  id: "cabane-vauban",
  at: [-1412, 57.5, 1792],
  bearing: 30,
  far: 900,
  build(kit) {
    gabled(
      kit,
      [
        [-3.4, -2.3],
        [-3.4, 2.3],
        [3.4, 2.3],
        [3.4, -2.3],
      ],
      { from: -3, eaves: 2.2, rise: 2, wall: "abbeyStone", roof: "abbeyStone" },
    );
    kit.near("black").box([0.6, 1, -2.35], [0.9, 1.9, 0.12]);
    kit.solid([-3.4, 1, 0], [3.4, 1, 0], 4.6, 6, STAND);
  },
};

export const BAY: readonly Model[] = [
  ...CLIFFS,
  tombelaine,
  dam,
  lihou,
  notreDame,
  gervais,
  chausey,
  cabin,
];
