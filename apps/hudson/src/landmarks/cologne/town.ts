/** Cologne beside its cathedral: churches, towers, cranes one can live in, and the palace at Brühl. */
import type { V3 } from "@vektor/shell";
import { gabled, tower, windows } from "../allgaeu/parts";
import { block, house, inset, placed } from "../karlsruhe/parts";
import { ERASE, type Model } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import { ropeway } from "../montblanc/ropes";

/** A tower of four slim ones round a steep middle, over three round arms: the mark of the old town. */
const greatStMartin: Model = {
  id: "great-st-martin",
  marks: [2],
  at: [114, 17, -2060],
  bearing: -4,
  far: 2000,
  build(kit) {
    const wall = "castleStone" as const;
    const x = 10;
    gabled(
      kit,
      [
        [-33, -6.5],
        [-33, 6.5],
        [x, 6.5],
        [x, -6.5],
      ],
      { from: -6, eaves: 21, rise: 8, wall, roof: "slate" },
    );
    windows(
      kit,
      [
        [-33, -6.5],
        [x - 9, -6.5],
        [x - 9, 6.5],
        [-33, 6.5],
      ],
      [{ y: 14.5, w: 1.6, h: 4, bay: 5.4, pane: "domGlass" }],
      { only: [0, 2] },
    );
    for (const k of [-1, 1]) {
      kit.both(wall).walls(rect(-18, k * 9.6, 30, 6.4), { from: -6, to: 9, top: false });
      kit.both("slate").walls(rect(-18, k * 9.6, 30.6, 7), {
        from: 9,
        to: 13,
        into: rect(-18, k * 7.2, 30.4, 1.6),
      });
    }
    // Three apses like the leaves of a clover.
    for (const a of [-Math.PI / 2, 0, Math.PI / 2]) {
      const [cx, cz] = [x + Math.cos(a) * 12, Math.sin(a) * 12];
      kit.both(wall).walls(circle(cx, cz, 7.6, 16), { from: -6, to: 19, top: false });
      kit.both("slate").walls(circle(cx, cz, 8.1, 16), {
        from: 19,
        to: 25.5,
        into: circle(x + Math.cos(a) * 8, Math.sin(a) * 8, 1, 16),
      });
      for (let i = -3; i <= 3; i++) {
        const t = a + i * 0.4;
        const put = (r: number, y: number, d: number): V3 => [
          cx + Math.cos(t) * r - Math.sin(t) * d,
          y,
          cz + Math.sin(t) * r + Math.cos(t) * d,
        ];
        for (const [from, high] of [
          [5, 5],
          [12.5, 4],
        ] as const)
          kit
            .near("domGlass")
            .facing(
              [
                put(7.64, from, -0.6),
                put(7.64, from, 0.6),
                put(7.64, from + high, 0.6),
                put(7.64, from + high, -0.6),
              ],
              [Math.cos(t), 0, Math.sin(t)],
            );
      }
      kit.near("slate").walls(circle(cx, cz, 7.9, 16), { from: 16.4, to: 18, bottom: true });
    }
    kit.both(wall).walls(rect(x, 0, 15.5, 15.5), { from: -6, to: 50, top: false });
    windows(kit, rect(x, 0, 15.5, 15.5), [
      { y: 27, w: 1.5, h: 4, bay: 4, pane: "domGlass" },
      { y: 35, w: 1.5, h: 4, bay: 4, pane: "domGlass" },
      { y: 43, w: 1.5, h: 4.4, bay: 4, pane: "domGlass" },
    ]);
    kit
      .both("slate")
      .walls(rect(x, 0, 16.6, 16.6), { from: 50, to: 75, into: rect(x, 0, 0.3, 0.3) });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        tower(kit, {
          x: x + sx * 8.2,
          z: sz * 8.2,
          r: 2.5,
          from: -6,
          to: 54,
          wall,
          roof: 11,
          cover: "slate",
          sides: 8,
          slits: [20, 30, 40, 49],
        });
    kit.near("gold").bar([x, 75, 0], [x, 78, 0], 0.25);
    kit.solid([x, 0, 0], [x, 54, 0], 20, 20, 3);
    kit.solid([x, 54, 0], [x, 74, 0], 8, 8, 3);
    kit.solid([-33, 11, 0], [x, 11, 0], 26, 30, 3);
  },
};

const spotOf = (line: readonly P2[], t: number): P2 => {
  const u = Math.min(2.9999, t * 3);
  const i = Math.floor(u);
  const [p, q] = [line[i]!, line[i + 1]!];
  return [p[0] + (q[0] - p[0]) * (u - i), p[1] + (q[1] - p[1]) * (u - i)];
};

/** Glass over eleven tracks that swing round towards the bridge. */
const station: Model = {
  id: "central-station",
  marks: [3],
  at: [-122, 20, -2599],
  far: 1800,
  build(kit) {
    const a: readonly P2[] = [
      [97, 88],
      [44, 50],
      [-22, -28],
      [-98, -89],
    ];
    const b: readonly P2[] = [
      [44, 123],
      [-4, 74],
      [-62, 6],
      [-144, -124],
    ];
    const n = 18;
    const ring = (t: number, grow = 0): V3[] => {
      const [p, q] = [spotOf(a, t), spotOf(b, t)];
      return Array.from({ length: 11 }, (_, k): V3 => {
        const s = (1 - Math.cos((k / 10) * Math.PI)) / 2;
        return [
          p[0] + (q[0] - p[0]) * s,
          1 + Math.sin((k / 10) * Math.PI) * (23 + grow),
          p[1] + (q[1] - p[1]) * s,
        ];
      });
    };
    kit.both("vaultGlass").grid(Array.from({ length: n + 1 }, (_, i) => ring(1 - i / n)));
    for (let i = 0; i <= n; i++) kit.near("steelDark").bars(ring(i / n, 0.25), 0.7);
    kit.both("steelGrey").grid([ring(1 / n / 3, 0.4), ring(0, 0.4)]);
    for (let i = 0; i < n; i += 3) {
      const [p, q] = [ring(i / n)[5]!, ring(Math.min(1, (i + 3) / n))[5]!];
      kit.solid([p[0], 9, p[2]], [q[0], 9, q[2]], 48, 22, ERASE);
    }
  },
};

const CRANES: readonly P2[] = [
  [452, -664],
  [412, -823],
  [374, -982],
];
/** Three houses on one leg each, whose arms reach out over the quay like the cranes that stood here. */
const craneHouses: Model = {
  id: "crane-houses",
  marks: [4],
  at: [412, 3, -823],
  far: 2200,
  build(kit) {
    CRANES.forEach(([x, z]) => {
      // u runs to the water in the east.
      placed(kit.both("curtain"), [x - 412, 0, z + 823], 0.24, (s) => {
        s.walls(rect(-8, 0, 17, 17), { from: 0, to: 39, bay: 2.8, storey: 3.5 });
        s.walls(rect(6, 0, 66, 17), { from: 39, to: 60, bay: 2.8, storey: 3.5, bottom: true });
      });
      placed(kit.both("steelWhite"), [x - 412, 0, z + 823], 0.24, (s) => {
        for (const y of [38.4, 46, 53, 60.3]) s.box([6, y, 0], [67, 1, 18]);
        for (const u of [-27.2, 39.2]) s.box([u, 49.6, 0], [0.6, 23, 18]);
        // A glass stair tower holds the far end.
        s.box([-24, 19, 0], [1.2, 38, 1.2]);
      });
      placed(kit.both("glass"), [x - 412, 0, z + 823], 0.24, (s) =>
        s.box([24, 19, 0], [6, 39, 6.4]),
      );
      placed(kit.near("steelWhite"), [x - 412, 0, z + 823], 0.24, (s) => {
        for (const [u, v] of [
          [20.8, -3.4],
          [27.2, -3.4],
          [20.8, 3.4],
          [27.2, 3.4],
        ] as const)
          s.bar([u, 0, v], [u, 39, v], 0.6);
        for (let y = 3; y < 38; y += 3.5) s.box([24, y, 0], [6.6, 0.35, 7]);
      });
      const dir: P2 = [Math.cos(0.24), -Math.sin(0.24)];
      const at = (u: number, y: number): V3 => [x - 412 + dir[0] * u, y, z + 823 + dir[1] * u];
      kit.solid(at(-27, 49.5), at(39, 49.5), 17, 23, 3);
      kit.solid(at(-8, 0), at(-8, 38), 17, 17, 3);
      kit.solid(at(24, 0), at(24, 38), 7, 7, 3);
    });
  },
};

const hullOf = (k: number): P2[] => [
  [0, -44 * k],
  [7 * k, -28 * k],
  [9 * k, -6],
  [9 * k, 22],
  [-9 * k, 22],
  [-9 * k, -6],
  [-7 * k, -28 * k],
];

/** A ship of glass at the tip of the harbour's island. */
const chocolate: Model = {
  id: "chocolate-museum",
  marks: [5],
  at: [309, 3, -1328],
  bearing: -14,
  far: 1500,
  build(kit) {
    // -z is the bow, down the river.
    kit.both("steelWhite").walls(hullOf(1.06), { from: -3, to: 4.4 });
    kit.both("vaultGlass").walls(hullOf(0.96), { from: 4.4, to: 13 });
    kit.both("steelWhite").walls(hullOf(1.06), { from: 13, to: 14 });
    for (let z = -20; z < 20; z += 6)
      kit.near("steelWhite").bars(
        [
          [-8.8, 13.6, z],
          [-5, 17.6, z],
          [0, 19, z],
          [5, 17.6, z],
          [8.8, 13.6, z],
        ],
        0.4,
      );
    kit.both("vaultGlass").grid(
      [-20, 20].map((z): V3[] =>
        [
          [-8.6, 14, z],
          [-5, 17.4, z],
          [0, 18.8, z],
          [5, 17.4, z],
          [8.6, 14, z],
        ]
          .map(([a, b, c]): V3 => [a!, b!, c!])
          .toReversed(),
      ),
    );
    kit.both("brickPlain").walls(rect(0, 46, 20, 46), { from: -3, to: 14, top: false });
    kit.both("slate").walls(rect(0, 46, 21, 47), { from: 14, to: 19, into: rect(0, 46, 6, 40) });
    windows(kit, rect(0, 46, 20, 46), [
      { y: 4, w: 1.4, h: 2.6, bay: 4 },
      { y: 9, w: 1.4, h: 2.6, bay: 4 },
    ]);
    kit.solid([0, 6, -40], [0, 6, 68], 19, 16, 3);
  },
};

/** One of its walls is as round as a slice of cake, the others straight. */
const triangle: Model = {
  id: "triangle",
  marks: [6],
  at: [828, 11, -2263],
  far: 2400,
  build(kit) {
    const r = 17.5;
    const plan = [...circle(0, 0, r, 9, 0.5).slice(0, 8), [4, 20] as P2].toReversed();
    kit.both("curtainBlue").walls(plan, { from: -3, to: 99, bay: 2.6, storey: 3.6 });
    kit.both("steelGrey").walls(inset(plan, -0.3), { from: 99, to: 103.2 });
    kit.near("lineGrey").line(
      [
        [0, 103, 0],
        [0, 112, 0],
      ],
      0.15,
    );
    kit.solid([0, 0, 0], [0, 103, 0], 33, 33, 3);
  },
};

const ovalOf = (k: number, n = 32): P2[] =>
  circle(0, 0, 1, n).map(([x, z]): P2 => [x * 72 * k, z * 62 * k]);

/** The roof of the arena hangs from one white arch. */
const arena: Model = {
  id: "arena",
  marks: [7],
  at: [1606, 20, -2047],
  bearing: 6,
  far: 2400,
  build(kit) {
    kit.both("curtain").walls(ovalOf(1), { from: -2, to: 21, bay: 6, storey: 5.5, top: false });
    kit.both("steelWhite").walls(ovalOf(1.04), { from: 20.6, to: 22.6, bottom: true });
    kit.both("roofPale").walls(ovalOf(1.02), { from: 22.6, to: 27, into: ovalOf(0.72) });
    kit.both("roofPale").walls(ovalOf(0.72), { from: 27, to: 30, into: ovalOf(0.3) });
    const path = Array.from({ length: 25 }, (_, i): V3 => {
      const t = (i / 24) * 2 - 1;
      return [t * 93, 76 * (1 - t * t) - 1, 0];
    });
    const near = kit.near("steelWhite");
    for (const [dy, dz] of [
      [0, -2],
      [0, 2],
      [3, 0],
    ] as const)
      near.pipe(
        path.map(([x, y]): V3 => [x, y + dy, dz]),
        0.8,
        6,
      );
    path.forEach(([x, y], i) => {
      const next = path[i + 1];
      if (!next) return;
      near.bar([x, y, -2], [next[0], next[1] + 3, 0], 0.4);
      near.bar([x, y, 2], [next[0], next[1] + 3, 0], 0.4);
    });
    kit.far("steelWhite").pipe(path, 2, 4);
    for (let i = 0; i < 24; i += 2) kit.solid(path[i]!, path[i + 2]!, 4, 5);
    for (let i = 4; i <= 20; i += 1) {
      const [x, y] = path[i]!;
      for (const k of [-1, 1])
        kit.near("lineWhite").line(
          [
            [x, y, 0],
            [x * 0.94, 27, k * 30],
          ],
          0.09,
        );
    }
    kit.solid([0, 0, 0], [0, 27, 0], 130, 112, 3);
  },
};

const colonius: Model = {
  id: "colonius",
  marks: [8],
  at: [-1970, 16, -3013],
  far: 4000,
  build(kit) {
    const s = kit.both("concrete");
    s.lathe(
      [0, -3, 0],
      [
        [0, 11],
        [12, 7.4],
        [60, 6],
        [160, 5],
        [214, 4],
      ],
      20,
    );
    for (const [from, to, r] of [
      [165, 169, 20],
      [173.5, 176, 21.5],
    ] as const)
      s.lathe(
        [0, 0, 0],
        [
          [from, 5],
          [from + 2, r - 3],
          [from + 3, r],
          [to, r],
          [to + 0.2, 5],
        ],
        28,
      );
    kit.both("glass").lathe(
      [0, 0, 0],
      [
        [169, 18.4],
        [173.6, 19.6],
      ],
      28,
    );
    kit.both("steelWhite").lathe(
      [0, 0, 0],
      [
        [176, 15],
        [182, 15],
        [182.2, 5],
      ],
      24,
    );
    for (const y of [188, 194, 200])
      s.lathe(
        [0, 0, 0],
        [
          [y, 4],
          [y + 0.3, 10],
          [y + 1.4, 10],
          [y + 1.6, 4],
        ],
        20,
      );
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      for (const y of [191, 197])
        kit.near("steelWhite").lathe(
          [Math.cos(a) * 8.6, y, Math.sin(a) * 8.6],
          [
            [-1.6, 0.1],
            [-1.4, 1.5],
            [1.4, 1.5],
            [1.6, 0.1],
          ],
          8,
        );
    }
    for (let i = 0; i < 6; i++)
      kit
        .both(i % 2 ? "steelWhite" : "red")
        .walls(circle(0, 0, 1.9 - i * 0.24, 8), { from: 212 + i * 9, to: 221 + i * 9 });
    kit.near("lampRed").box([0, 267, 0], [1, 1, 1]);
    kit.solid([0, 0, 0], [0, 165, 0], 13, 13, 3);
    kit.solid([0, 165, 0], [0, 201, 0], 38, 38, 3);
    kit.solid([0, 201, 0], [0, 266, 0], 5, 5, 3);
  },
};

const tentAt = (z: number, w: number, h: number): V3[] =>
  Array.from({ length: 13 }, (_, i): V3 => {
    const a = (i / 12) * Math.PI;
    return [-Math.cos(a) * w, Math.sin(a) ** 0.8 * h, z];
  }).toReversed();

/** A tent of blue that was put up for a few months in 1996 and never went. */
const musicalDome: Model = {
  id: "musical-dome",
  marks: [9],
  at: [121, 13, -2533],
  bearing: 10,
  far: 1500,
  build(kit) {
    kit
      .both("musicalBlue")
      .grid([
        tentAt(-46, 4, 2),
        tentAt(-40, 21, 15),
        tentAt(-25, 27, 23),
        tentAt(0, 29, 26),
        tentAt(25, 27, 23),
        tentAt(40, 21, 15),
        tentAt(46, 4, 2),
      ]);
    for (const [z, w, h] of [
      [-25, 27.2, 23.3],
      [0, 29.2, 26.3],
      [25, 27.2, 23.3],
    ] as const)
      kit.near("steelWhite").bars(tentAt(z, w, h), 0.7);
    kit.both("vaultGlass").box([-29, 4, 0], [10, 9, 40]);
    kit.solid([0, 10, -40], [0, 10, 40], 52, 24, 3);
  },
};

const koelnturm: Model = {
  id: "cologne-tower",
  marks: [10],
  at: [-1192, 18, -3117],
  bearing: 20,
  far: 2600,
  build(kit) {
    kit
      .both("curtainBlue")
      .walls(rect(-7, 0, 15, 33), { from: -2, to: 148, bay: 2.8, storey: 3.6 });
    kit.both("curtain").walls(rect(8, 2, 16, 29), { from: -2, to: 103, bay: 2.8, storey: 3.6 });
    kit.both("steelGrey").walls(rect(-7, 0, 9, 24), { from: 148, to: 151 });
    kit.both("steelWhite").walls(circle(-7, 0, 0.7, 6), { from: 150, to: 165 });
    kit.solid([-7, 0, 0], [-7, 150, 0], 15, 33, 3);
    kit.solid([8, 0, 2], [8, 103, 2], 16, 29, 3);
  },
};

/** The brick tower of the fair of 1924 at Deutz, a green helm on it. */
const fairTower: Model = {
  id: "fair-tower",
  marks: [12],
  at: [697, 6, -2715],
  bearing: -12,
  far: 2000,
  build(kit) {
    kit.both("brickPlain").walls(rect(0, 0, 11, 11), { from: -3, to: 66, top: false });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        kit.both("brickPlain").walls(rect(sx * 5, sz * 5, 2, 2), { from: -3, to: 68 });
    windows(
      kit,
      rect(0, 0, 11, 11),
      Array.from({ length: 9 }, (_, i) => ({
        y: 8 + i * 6.4,
        w: 0.9,
        h: 3,
        bay: 2.6,
        flat: true,
        frame: "brickPlain" as const,
      })),
    );
    kit.both("copper").walls(rect(0, 0, 9, 9), { from: 66, to: 74 });
    kit.both("copper").walls(rect(0, 0, 9.4, 9.4), { from: 74, to: 82, into: rect(0, 0, 1, 1) });
    kit.both("copper").bar([0, 82, 0], [0, 86, 0], 0.5);
    kit.solid([0, 0, 0], [0, 80, 0], 11, 11, 3);
  },
};

const bed = (x: number, z: number, w: number, d: number): P2[] => rect(x, z, w, d);

/** The summer house of an archbishop: three wings of yellow and white, the garden drawn with a ruler. */
const augustusburg: Model = {
  id: "augustusburg",
  marks: [11],
  at: [-3652, 26, 10_176],
  bearing: 0,
  far: 2200,
  build(kit) {
    const wings: readonly P2[][] = [
      rect(28, 0, 18, 70),
      rect(-8, -28, 56, 14),
      rect(-8, 28, 56, 14),
    ];
    for (const w of wings) {
      house(kit, w, {
        eaves: 14,
        wall: "floodYellow",
        roof: "slate",
        slopes: [
          [2, 5.5],
          [5.6, 8],
        ],
        bay: 3.6,
        storey: 4.6,
        trim: "marble",
        dormers: 7,
      });
      windows(kit, w, [
        { y: 1.4, w: 1.4, h: 2.8, bay: 3.6, frame: "marble" },
        { y: 5.8, w: 1.4, h: 3.2, bay: 3.6, frame: "marble" },
        { y: 10.6, w: 1.4, h: 1.9, bay: 3.6, frame: "marble", flat: true },
      ]);
      const [x, z] = [(w[0]![0] + w[2]![0]) / 2, (w[0]![1] + w[2]![1]) / 2];
      const [dx, dz] = [Math.abs(w[0]![0] - w[2]![0]), Math.abs(w[0]![1] - w[2]![1])];
      kit.solid([x - dx / 2, 11, z], [x + dx / 2, 11, z], dz, 24, 3);
    }
    // The garden lies south of the palace: lawns with borders, two round basins, four clipped rows.
    kit.both("plaza").walls(bed(20, 120, 120, 160), { from: -3, to: 0.15 });
    for (const sx of [-1, 1]) {
      for (const [z, d] of [
        [78, 52],
        [140, 52],
      ] as const) {
        kit.both("foliageDark").walls(bed(20 + sx * 30, z, 44, d), { from: 0, to: 0.6 });
        kit.both("lawn").walls(bed(20 + sx * 30, z, 41, d - 3), { from: 0, to: 0.66 });
        for (const k of [-1, 1]) {
          kit.near("ligRose").walls(block(20 + sx * 30, z + k * d * 0.22, 26, 5, 0.3 * k * sx), {
            from: 0,
            to: 0.85,
          });
          for (let i = -2; i <= 2; i++)
            kit
              .near("foliageDark")
              .walls(circle(20 + sx * 30 + i * 9, z + k * (d / 2 - 1.4), 1.3, 6), {
                from: 0,
                to: 4.6,
                into: circle(20 + sx * 30 + i * 9, z + k * (d / 2 - 1.4), 0.1, 6),
              });
        }
      }
      kit.both("foliageDark").walls(bed(20 + sx * 66, 118, 7, 168), { from: -3, to: 9 });
    }
    for (const z of [109, 190]) {
      kit.both("marble").walls(circle(20, z, 11.5, 24), { from: -1, to: 0.9 });
      kit.both("water").flat(circle(20, z, 10.6, 24), 0.96);
      kit.near("steelWhite").lathe(
        [20, 0.9, z],
        [
          [0, 0.5],
          [6, 0.25],
          [7, 0.02],
        ],
        6,
      );
    }
  },
};

/** Over the river beside the zoo bridge since 1957. */
const ROPES: V3 = [1196, 40, -3729];
const cableCar: Model = {
  id: "cologne-cable-car",
  at: ROPES,
  far: 2200,
  build(kit) {
    const points: readonly V3[] = [
      [1443, 20, -3332],
      [1400, 44, -3401],
      [1215, 62, -3700],
      [1018, 48, -4016],
      [950, 20, -4126],
    ];
    ropeway(kit, ROPES, {
      points,
      sag: 22,
      gauge: 3.4,
      pylons: 44,
      cabins: [
        [0, 0.5, 1],
        [1, 0.15, -1],
        [1, 0.4, 1],
        [1, 0.62, -1],
        [1, 0.85, 1],
        [2, 0.1, -1],
        [2, 0.35, 1],
        [2, 0.6, -1],
        [2, 0.85, 1],
        [3, 0.5, -1],
      ],
    });
    for (const [x, , z] of [points[0]!, points.at(-1)!]) {
      kit
        .both("steelWhite")
        .walls(block(x - ROPES[0], z - ROPES[2], 24, 14, 1), { from: -32, to: -18.5 });
      kit
        .both("steelRed")
        .walls(block(x - ROPES[0], z - ROPES[2], 25, 15, 1), { from: -18.5, to: -17.5 });
    }
  },
};

export const TOWN: readonly Model[] = [
  greatStMartin,
  station,
  craneHouses,
  chocolate,
  triangle,
  arena,
  colonius,
  musicalDome,
  koelnturm,
  fairTower,
  augustusburg,
  cableCar,
];
