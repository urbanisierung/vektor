/** The fan's own buildings: palace, market place, St. Stephan, court, station, halls. */
import type { V3 } from "@vektor/shell";
import type { Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";
import { block, bowl, house, inset, placed, portico, roofed } from "./parts";

const PALACE: readonly P2[] = [
  [-46.3, 12.2],
  [-47, 22.1],
  [-37, 33.3],
  [-29.2, 33.9],
  [-28.7, 27],
  [20.9, 30.7],
  [20.4, 37.6],
  [27.2, 38.1],
  [39.5, 29.4],
  [40.3, 18.6],
  [44.6, 18.9],
  [45.3, 9.7],
  [28.6, 8.4],
  [28, 16.7],
  [5.5, 15],
  [6.3, 4.4],
  [2.9, 4.1],
  [4.4, -16.2],
  [-5.6, -16.9],
  [-7.1, 3.4],
  [-10.9, 3.1],
  [-11.7, 13.8],
  [-34, 12.1],
  [-33.4, 4.2],
  [-43.7, 1.1],
  [-50.2, 2.9],
  [-50.8, 11.8],
];
/** From the middle of the palace the 32 streets run out: its axis is four degrees off the grid. */
const palace: Model = {
  id: "karlsruhe-palace",
  marks: [1],
  at: [9100, 15.2, -9300],
  far: 2200,
  build(kit) {
    const look = { wall: "decoCream", roof: "slate", trim: "marble" } as const;
    house(kit, PALACE, {
      ...look,
      eaves: 15.5,
      storey: 5.1,
      bay: 4,
      slopes: [
        [2, 4.5],
        [4.2, 7],
      ],
    });
    // The middle of the front stands out, with a gable.
    portico(kit, [-3.8, 6, 29], Math.PI - 0.075, 6, 19, 8.6, 3.4, 3.4, "marble");
    for (const wing of [
      [
        [-73.6, 64.8],
        [-32.3, 28.8],
        [-41.9, 17.7],
        [-82.8, 54.3],
      ],
      [
        [58.4, 73.2],
        [69.7, 63.4],
        [33.5, 22.6],
        [22.2, 32.5],
      ],
    ] as P2[][])
      house(kit, wing, {
        ...look,
        eaves: 12.5,
        storey: 4.2,
        bay: 3.8,
        slopes: [
          [1.8, 4.6],
          [7.3, 7.6],
        ],
        dormers: 7.6,
      });
    for (const end of [
      [
        [-70.5, 62.1],
        [-79.8, 51.1],
        [-87.5, 57.7],
        [-77.6, 68.9],
      ],
      [
        [56.8, 71.3],
        [63, 78.3],
        [74.3, 68.5],
        [68, 61.4],
      ],
    ] as P2[][])
      house(kit, end, {
        ...look,
        eaves: 15,
        storey: 5,
        bay: 3.8,
        slopes: [
          [1.6, 3.6],
          [4.5, 7.6],
        ],
      });
    // The tower, eight-sided.
    const [x, z] = [0.2, -25];
    const ring = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8 + 0.07);
    kit.both("decoCream").walls(ring(6), { from: -3, to: 33, bay: 4.4, storey: 6 });
    for (const y of [15.4, 26.8, 32.6])
      kit.near("marble").walls(ring(6.4), { from: y, to: y + 0.7, bottom: true });
    kit.both("marble").walls(ring(6.9), { from: 33, to: 34, bottom: true });
    kit.near("line").line(
      [...ring(6.7), ring(6.7)[0]!].map(([a, b]): V3 => [a, 35.1, b]),
      0.06,
    );
    for (const [a, b] of ring(6.7))
      kit.near("line").line(
        [
          [a, 34, b],
          [a, 35.1, b],
        ],
        0.05,
      );
    kit.both("decoCream").walls(ring(4.6), { from: 34, to: 40, bay: 3.4, storey: 6 });
    kit.both("marble").walls(ring(5.2), { from: 40, to: 40.6, bottom: true });
    kit.both("slate").lathe(
      [x, 40.6, z],
      [
        [0, 5],
        [1.2, 4.7],
        [3, 3.7],
        [4.2, 2.3],
        [4.8, 1.7],
      ],
      16,
    );
    kit.both("decoCream").lathe(
      [x, 45.4, z],
      [
        [0, 1.6],
        [2.6, 1.6],
      ],
      8,
    );
    kit.both("slate").lathe(
      [x, 48, z],
      [
        [0, 2],
        [0.8, 1.6],
        [1.6, 0.7],
        [2.2, 0.1],
      ],
      12,
    );
    kit.both("gold").lathe(
      [x, 50, z],
      [
        [0, 0.08],
        [0.5, 0.4],
        [1, 0.08],
        [2.4, 0.03],
      ],
      8,
    );
    kit.solid([x, 0, z], [x, 50, z], 11);
  },
};

/** Weinbrenner's market place: the pyramid over the founder's grave, the church in front of it, the town hall's tower. */
const market: Model = {
  id: "karlsruhe-pyramid",
  marks: [2],
  at: [9047, 17.9, -8780],
  far: 1800,
  build(kit) {
    const turn = 0.066;
    const foot = block(0, 0, 6.6, 6.6, turn);
    kit.both("granite").walls(block(0, 0, 7.6, 7.6, turn), { from: -1, to: 0.35 });
    kit.both("brownstone").walls(foot, { from: 0.35, to: 7.1, into: block(0, 0, 0.1, 0.1, turn) });
    // The church: nave under one long roof, six columns to the square.
    const nave: P2[] = [
      [33.6, 47],
      [31.9, 69.7],
      [74.5, 72.5],
      [75.7, 49.8],
    ];
    house(kit, nave, {
      wall: "decoCream",
      roof: "clayRoof",
      eaves: 16,
      storey: 7.5,
      bay: 5.2,
      slopes: [[0.1, 0.1]],
    });
    placed(kit.both("clayRoof"), [54, 16, 59.7], Math.PI / 2 - turn, (s) =>
      roofed(s, [0, 0, 0], 24.4, 43.4, 6),
    );
    portico(kit, [33, 0, 58.3], Math.PI / 2 - turn, 6, 23, 14, 7, 5.6, "limestone");
    const tower = block(79.9, 62.2, 9.2, 9.2, turn);
    kit.both("decoCream").walls(tower, { from: -2, to: 34, bay: 4.6, storey: 9 });
    kit.both("limestone").walls(inset(tower, -0.6), { from: 34, to: 35, bottom: true });
    kit.both("limestone").walls(inset(tower, 1), { from: 35, to: 45 });
    kit.near("black").walls(inset(tower, 0.95), { from: 37, to: 42.6 });
    for (const [a, b] of inset(tower, 1.2)) kit.near("limestone").box([a, 35, b], [2.2, 10, 2.2]);
    kit.both("limestone").walls(inset(tower, 0.3), { from: 45, to: 45.8, bottom: true });
    kit.both("copper").walls(inset(tower, 0.8), { from: 45.8, to: 60, into: inset(tower, 4.5) });
    kit.both("gold").lathe(
      [79.9, 60, 62.2],
      [
        [0, 0.1],
        [0.6, 0.55],
        [1.2, 0.1],
        [3.4, 0.05],
      ],
      8,
    );
    // The town hall's tower.
    const hall: P2[] = [
      [-62.4, 43.6],
      [-72.7, 42.9],
      [-73.6, 54.1],
      [-63.3, 54.9],
    ];
    kit.both("decoCream").walls(hall, { from: -2, to: 37, bay: 5, storey: 9 });
    kit.both("brownstone").walls(inset(hall, -0.7), { from: 37, to: 38, bottom: true });
    kit.both("decoCream").walls(inset(hall, 1), { from: 38, to: 43, bay: 4, storey: 5 });
    kit.both("copper").walls(inset(hall, 0.4), { from: 43, to: 51, into: inset(hall, 5) });
    kit.near("bronze").lathe(
      [-68, 51, 49],
      [
        [0, 0.5],
        [1.2, 0.35],
        [2.2, 0.5],
        [2.8, 0.1],
      ],
      8,
    );
    kit.solid([79.9, 0, 62.2], [79.9, 60, 62.2], 8);
  },
};

const stephan: Model = {
  id: "st-stephan",
  marks: [3],
  at: [8765, 14.5, -8696],
  far: 1800,
  build(kit) {
    const [x, z] = [-35.3, -37.6];
    const cross: P2[] = [
      [-30.6, -17.9],
      [-27.3, -16.3],
      [-23.6, -24],
      [-17.9, -21.3],
      [-6.8, -50.2],
      [-43.5, -67.4],
      [-59.1, -40.8],
      [-53.5, -38.1],
      [-57.2, -30.4],
      [-49.2, -26.7],
      [-52.1, -20.6],
      [-37.7, -13.8],
    ];
    house(kit, cross, {
      wall: "decoCream",
      roof: "copper",
      eaves: 11,
      storey: 5.5,
      bay: 5,
      slopes: [[5, 1.6]],
    });
    kit.both("limestone").lathe(
      [x, 0, z],
      [
        [8, 16],
        [16.5, 16],
        [16.5, 16.7],
        [17.6, 16.7],
        [17.6, 15.4],
      ],
      32,
    );
    kit.both("copper").lathe([x, 17.6, z], [[0, 15.6], [0.8, 15.1], ...bowl(15, 11.5, 8, 0.8)], 32);
    kit.both("glass").lathe(
      [x, 29, z],
      [
        [0, 2.6],
        [2, 2.6],
        [2.9, 0.1],
      ],
      12,
    );
    portico(kit, [-48.5, 0, -14.5], Math.PI - 0.45, 4, 15, 9.5, 4, 3.6, "limestone");
    const tower = block(-26.9, -54.8, 9.6, 9.6, 0.45);
    kit.both("decoCream").walls(tower, { from: -2, to: 38, bay: 4.8, storey: 9.5 });
    kit.both("limestone").walls(inset(tower, -0.6), { from: 38, to: 39, bottom: true });
    kit.both("copper").walls(inset(tower, 0.2), { from: 39, to: 48, into: inset(tower, 4.7) });
    kit.solid([x, 16, z], [x, 29, z], 18);
  },
};

/** Five boxes of glass between the palace and the garden: one can look into them. */
const court: Model = {
  id: "constitutional-court",
  marks: [4],
  at: [8860, 13.2, -9190],
  build(kit) {
    for (const [o, from, to] of [
      [
        [
          [-19.3, -25.3],
          [-41.1, -6.3],
          [-22, 15.2],
          [-0.3, -3.8],
        ],
        3.4,
        14,
      ],
      [
        [
          [5.3, -24.4],
          [32.3, 8.1],
          [65.7, -19.6],
          [38.8, -52],
        ],
        3.4,
        20,
      ],
      [
        [
          [98.3, -42.2],
          [77.7, -65.4],
          [56.9, -47.2],
          [77.5, -23.9],
        ],
        3.4,
        11,
      ],
      [
        [
          [38, 36.7],
          [15.6, 11.3],
          [-10.2, 33.9],
          [12.2, 59.3],
        ],
        3.4,
        19,
      ],
      [
        [
          [-15.4, 41.1],
          [-33.2, 20.9],
          [-53.8, 38.9],
          [-35.9, 59.1],
        ],
        3.4,
        14,
      ],
      [
        [
          [-60.1, 31.8],
          [-39.4, 13.6],
          [-48.6, 3.2],
          [-69.3, 21.4],
        ],
        0,
        8.2,
      ],
    ] as [P2[], number, number][]) {
      kit
        .both("curtainDark")
        .walls(o, { from, to, bay: 2.4, storey: 3.6, top: false, bottom: true });
      kit.both("glass").walls(inset(o, 4), { from: -2, to: from, top: false });
      for (const y of [from, to])
        kit.both("steelGrey").walls(inset(o, -0.5), { from: y - 0.5, to: y + 0.2, bottom: true });
      kit.both("roof").walls(inset(o, 0.8), { from: to, to: to + 0.9 });
    }
    const link: P2[] = [
      [-13.2, 7.5],
      [-5.7, 16],
      [-23.7, 31.7],
      [-21.4, 34.2],
      [-10.1, 24.3],
      [-5.3, 29.7],
      [-2.2, 26.9],
      [-6.9, 21.5],
      [3.9, 12],
      [8.7, 17.4],
      [11.7, 14.7],
      [7, 9.4],
      [22.8, -4.5],
      [20.6, -7],
      [-1.6, 12.4],
      [-9.1, 3.9],
    ];
    kit.both("glass").walls(link, { from: -2, to: 6, top: false });
    kit.both("steelGrey").walls(inset(link, -0.3), { from: 6, to: 6.5, bottom: true });
    kit.near("lineGrey").line(
      [
        [-20, 6, 42],
        [-20, 18, 42],
      ],
      0.08,
    );
  },
};

/** Of the saddle's skin over its middle, -1..1 each way. */
const high = (u: number, v: number): number => 10.5 + 3.8 * u * u - 4.2 * v * v;

/** 1953: a skin of concrete six centimetres thin, hung between two arches like a saddle. */
const saddle: Model = {
  id: "schwarzwaldhalle",
  marks: [5],
  at: [8858, 13.3, -7982],
  bearing: -5,
  build(kit) {
    const [a, b] = [36, 24];
    const at = (r: number, t: number): V3 => {
      const [u, v] = [Math.cos(t) * r, Math.sin(t) * r];
      return [u * a, high(u, v), v * b];
    };
    const n = 48;
    const angle = (i: number): number => (-i / n) * Math.PI * 2;
    kit
      .both("roofPale")
      .grid(
        [1, 0.7, 0.35, 0.01].map((r) => Array.from({ length: n + 1 }, (_, i) => at(r, angle(i)))),
      );
    const edge = Array.from({ length: n + 1 }, (_, i) => at(1.01, angle(i)));
    kit.near("concrete").pipe(edge, 0.6, 6);
    // All glass below, thin posts in it.
    const wall = edge.map(([x, y, z]): [V3, V3] => [
      [x * 0.96, -2, z * 0.96],
      [x * 0.96, y - 0.3, z * 0.96],
    ]);
    for (let i = 0; i < n; i++) {
      kit
        .both("glass")
        .facing(
          [wall[i]![0], wall[i + 1]![0], wall[i + 1]![1], wall[i]![1]],
          [wall[i]![0][0], 0, wall[i]![0][2]],
        );
      kit.near("steelWhite").bar(wall[i]![0], wall[i]![1], 0.3);
    }
    kit.both("plaza").walls(block(0, 22, 82, 20, 0), { from: -2, to: 4.5 });
    kit.near("glass").walls(block(0, 22, 82.2, 20.2, 0), { from: 0.8, to: 3.6, top: false });
  },
};

const station: Model = {
  id: "karlsruhe-station",
  at: [8804, 17.1, -7107],
  build(kit) {
    // Art nouveau in front stays as the map has it. The hall's vault, clock and the roofs over the tracks.
    const yaw = 0.375;
    for (let i = 0; i < 5; i++)
      placed(kit.near("steelDark"), [8.4, 16, -4.4], yaw, (s) =>
        s.box([-26 + i * 13, 0, 0], [0.5, 8.6, 18]),
      );
    placed(kit.both("clearGlass"), [8.4, 16, -4.4], yaw, (s) => {
      const arc = Array.from({ length: 9 }, (_, i): P2 => [
        Math.cos((i / 8) * Math.PI) * 10,
        Math.sin((i / 8) * Math.PI) * 9,
      ]);
      s.grid([-33, 33].map((x) => arc.map(([z, y]): V3 => [x, y, -z])));
    });
    placed(kit.both("lampWarm"), [10, 12, 20], yaw, (s) => s.box([0, 0, 0], [3, 3, 0.4]));
  },
};

/** A rectangle with round corners. */
const ring = (w: number, d: number, r: number, y: number): V3[] => {
  const out: V3[] = [];
  for (const [sx, sz, from] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ] as const)
    for (let k = 0; k <= 6; k++) {
      const t = ((from + k / 6) * Math.PI) / 2;
      out.push([sx * (w / 2 - r) + Math.cos(t) * r, y, sz * (d / 2 - r) + Math.sin(t) * r]);
    }
  return [...out, out[0]!].toReversed();
};
const flat = (r: V3[]): P2[] => r.slice(0, -1).map((p): P2 => [p[0], p[2]]);

/** The stadium in the Hardtwald, new since 2023: one roof all around. */
const stadium: Model = {
  id: "wildpark-stadium",
  marks: [6],
  at: [9728, 14.4, -9996],
  bearing: -40.4,
  far: 2400,
  build(kit) {
    // Goals at both ends of x.
    kit.both("turf").walls(flat(ring(118, 78, 8, 0)), { from: -1, to: 0.1 });
    for (let i = 0; i < 6; i++) kit.near("lawn").box([-44 + i * 17.5, 0.1, 0], [8.75, 0.03, 68]);
    const mark = (a: V3, b: V3): void => void kit.near("white").bar(a, b, 0.25, 0.04);
    for (const z of [-34, 34]) mark([-52.5, 0.16, z], [52.5, 0.16, z]);
    for (const x of [-52.5, 0, 52.5]) mark([x, 0.16, -34], [x, 0.16, 34]);
    for (const s of [-1, 1]) {
      mark([s * 36, 0.16, -20], [s * 36, 0.16, 20]);
      for (const z of [-20, 20]) mark([s * 36, 0.16, z], [s * 52.5, 0.16, z]);
      kit.near("white").box([s * 53.4, 0.1, 0], [1.6, 2.4, 7.3]);
    }
    const round = circle(0, 0, 9.15, 32);
    round.forEach((p, i) =>
      mark([p[0], 0.16, p[1]], [round[(i + 1) % 32]![0], 0.16, round[(i + 1) % 32]![1]]),
    );
    // Seats in KSC blue, a gangway half way up.
    kit.both("seatBlue").grid([ring(120, 80, 8, 1), ring(150, 110, 16, 9)].map((r) => r));
    kit.both("concrete").grid([ring(150, 110, 16, 9), ring(156, 116, 18, 9)]);
    kit.both("seatBlue").grid([ring(156, 116, 18, 9.8), ring(190, 150, 32, 20)]);
    kit.both("concrete").grid([ring(190, 150, 32, 20), ring(206, 166, 40, 20)]);
    kit
      .both("curtainDark")
      .walls(flat(ring(206, 166, 40, 0)), { from: -3, to: 20, bay: 4, storey: 5.5, top: false });
    // The roof: a white band outside, light sheets within.
    kit.both("steelWhite").grid([ring(212, 172, 42, 18), ring(214, 174, 42, 23.5)].toReversed());
    kit.both("roofPale").grid([ring(136, 96, 14, 25.5), ring(214, 174, 42, 23.5)].toReversed());
    kit.both("steelGrey").grid([ring(136, 96, 14, 24.6), ring(212, 172, 42, 21.8)]);
    kit.both("steelWhite").grid([ring(136, 96, 14, 24.6), ring(136, 96, 14, 25.5)]);
    const [inner, outer] = [ring(140, 100, 15, 24.4), ring(208, 168, 41, 21.6)];
    inner.forEach((p, i) => i % 2 || kit.near("steelWhite").bar(p, outer[i]!, 0.5, 1.4));
    inner.forEach((p, i) => i % 2 && kit.near("lampWhite").box([p[0], 23.9, p[2]], [2.4, 0.5, 1]));
  },
};

const gottesaue: Model = {
  id: "gottesaue",
  marks: [7],
  at: [10720, 13.8, -8340],
  build(kit) {
    const look = { wall: "decoCream", roof: "slate", trim: "brownstone" } as const;
    house(
      kit,
      [
        [50.7, 82],
        [50.3, 32.9],
        [35.9, 33],
        [36.2, 82],
      ],
      { ...look, eaves: 15, bay: 4, storey: 5, slopes: [[7.2, 9]], dormers: 8 },
    );
    for (const [x, z] of [
      [34.5, 29],
      [51, 28.8],
      [34.7, 86],
      [51, 86.3],
      [31.8, 57.6],
    ] as const) {
      kit.both("decoCream").lathe(
        [x, 0, z],
        [
          [-3, 3.8],
          [17.5, 3.8],
        ],
        16,
      );
      kit.both("brownstone").lathe(
        [x, 17.5, z],
        [
          [0, 4.3],
          [0.7, 4.3],
        ],
        16,
      );
      kit.both("slate").lathe(
        [x, 18.2, z],
        [
          [0, 4.2],
          [1.4, 3.6],
          [3, 2],
          [4.6, 1],
          [7.5, 0.1],
        ],
        16,
      );
    }
  },
};

export const TOWN: readonly Model[] = [
  palace,
  market,
  stephan,
  court,
  saddle,
  station,
  stadium,
  gottesaue,
];
