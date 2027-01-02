/** More of Paris than a race needs: what one sees from the air between Vincennes and La Défense. Heights are metres over this map's Seine. */
import type { V3 } from "@vektor/shell";
import { gabled, windows } from "../allgaeu/parts";
import { battlements, inset } from "../karlsruhe/parts";
import { minster } from "../kit/minster";
import { type Kit, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";

const ring = (x: number, z: number, r: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
/** Columns that stand near and are one piece from afar. */
function row(
  kit: Kit,
  at: readonly P2[],
  from: number,
  to: number,
  r: number,
  stuff: StuffName,
): void {
  for (const [x, z] of at) {
    kit.near(stuff).lathe(
      [x, 0, z],
      [
        [from, r],
        [from + (to - from) * 0.4, r],
        [to - 0.6, r * 0.84],
        [to, r * 1.2],
      ],
      8,
    );
    kit.far(stuff).walls(rect(x, z, r * 1.6, r * 1.6), { from, to, top: false });
  }
}

/** White stone that the rain washes whiter: one tall dome, four small ones, a tower behind. */
const sacreCoeur: Model = {
  id: "sacre-coeur",
  marks: [9],
  at: [1526, 87.4, -2773],
  bearing: -4,
  far: 3200,
  build(kit) {
    const stone = "marble";
    const b = kit.both(stone);
    b.walls(rect(0, -12, 48, 78), { from: -12, to: 15 });
    b.walls(rect(0, 1, 50, 21), { from: 0, to: 27, top: false });
    b.walls(rect(0, -2, 21, 60), { from: 0, to: 27, top: false });
    b.walls(ring(0, -32, 17, 16), { from: -8, to: 22 });
    b.walls(ring(0, -32, 10, 16), { from: 20, to: 32, into: ring(0, -32, 4, 16) });
    // Gables of the cross.
    for (const [x0, x1, z0, z1] of [
      [-25, 25, -9.5, 11.5],
      [-10.5, 10.5, -32, 28],
    ] as const) {
      const wide = x1 - x0 > z1 - z0;
      const corners: [P2, P2, P2, P2] = wide
        ? [
            [x0, z0],
            [x0, z1],
            [x1, z1],
            [x1, z0],
          ]
        : [
            [x0, z0],
            [x1, z0],
            [x1, z1],
            [x0, z1],
          ];
      gabled(kit, corners, {
        from: 20,
        eaves: 27,
        rise: 6,
        wall: stone,
        roof: "roofPale",
        trim: stone,
      });
      windows(kit, corners, [{ y: 17, w: 2.2, h: 7, bay: 5, frame: stone }], { least: 12 });
    }
    windows(kit, rect(0, -12, 48, 78), [{ y: 4, w: 1.8, h: 6, bay: 5.5, frame: stone }], {
      least: 20,
    });
    // The front with three arches, and the two riders over it.
    b.walls(rect(0, 31, 27, 8), { from: -10, to: 14 });
    for (const x of [-7.6, 0, 7.6]) {
      const arch = Array.from({ length: 9 }, (_, i): V3 => {
        const a = (i / 8) * Math.PI;
        return [x + Math.cos(a) * 2.7, 6.5 + Math.sin(a) * 2.7, 35.08];
      });
      kit.both("black").facing([[x + 2.7, 0, 35.08], ...arch, [x - 2.7, 0, 35.08]], [0, 0, 1]);
    }
    for (const k of [-1, 1]) {
      kit.both("copper").box([k * 9.6, 17, 31], [1.5, 3.2, 5]);
      kit.near("copper").bar([k * 9.6, 18, 31.5], [k * 9.6, 21.6, 31.2], 1.1);
      kit.near("copper").bar([k * 9.6, 18, 33], [k * 9.6, 19.8, 34.6], 0.9);
    }
    // The steps down to the town.
    for (let i = 0; i < 7; i++)
      b.walls(rect(0, 38 + i * 3.4, 34, 3.6), { from: -14, to: -0.6 - i * 1.3 });
    const egg = (
      x: number,
      z: number,
      r: number,
      y: number,
      drum: number,
      high: number,
      sides: number,
    ): void => {
      const wall = ring(x, z, r, sides);
      b.walls(wall, { from: y, to: y + drum, top: false });
      const n = Math.round(r * 1.9);
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        kit
          .near("black")
          .place([x, y + drum * 0.52, z], -a)
          .box([r, 0, 0], [0.3, drum * 0.62, r * 0.28])
          .place();
        kit
          .near(stone)
          .place([x, y + drum * 0.5, z], -a - Math.PI / n)
          .box([r + 0.3, 0, 0], [0.7, drum * 0.86, 0.5])
          .place();
      }
      b.walls(ring(x, z, r * 1.1, sides), {
        from: y + drum - 0.4,
        to: y + drum + 0.5,
        bottom: true,
      });
      const top = y + drum;
      b.lathe(
        [x, 0, z],
        [0, 0.16, 0.32, 0.48, 0.62, 0.75, 0.86, 0.94, 1].map((t) => [
          top + high * t,
          Math.max(0.16 * r, r * Math.cos(t * Math.PI * 0.5) ** 0.72),
        ]),
        sides,
      );
      b.lathe(
        [x, 0, z],
        [
          [top + high * 0.94, r * 0.2],
          [top + high * 1.1, r * 0.2],
          [top + high * 1.22, 0.1],
        ],
        8,
      );
      kit.near("gold").bar([x, top + high * 1.2, z], [x, top + high * 1.32, z], 0.2);
      kit.solid([x, y, z], [x, top + high, z], r * 1.6, r * 1.6);
    };
    egg(0, 0, 9.4, 32, 17, 27, 24);
    for (const k of [-1, 1]) for (const z of [-15, 15]) egg(k * 15.4, z, 4.6, 25, 9, 11, 12);
    // The bell tower.
    b.walls(rect(0, -54, 11, 11), { from: -10, to: 58, top: false });
    for (const y of [20, 40, 57])
      kit.near(stone).walls(rect(0, -54, 12.4, 12.4), { from: y, to: y + 1, bottom: true });
    windows(kit, rect(0, -54, 11, 11), [{ y: 42, w: 2, h: 12, bay: 3.4, frame: stone }]);
    egg(0, -54, 4.6, 58, 6, 12, 12);
    kit.solid([0, 4, -48], [0, 4, 34], 48, 34, STAND);
    kit.solid([0, 0, -54], [0, 74, -54], 11, 11);
  },
};

const pantheon: Model = {
  id: "pantheon",
  marks: [10],
  at: [1752, 38.5, 1722.5],
  bearing: 18,
  far: 2800,
  build(kit) {
    const stone = "limestone";
    const b = kit.both(stone);
    const cross: readonly (readonly [number, number, number, number])[] = [
      [0, 0, 104, 33],
      [0, 0, 33, 82],
    ];
    for (const [x, z, w, d] of cross) {
      b.walls(rect(x, z, w, d), { from: -5, to: 24 });
      b.walls(rect(x, z, w - 10, d - 10), { from: 23, to: 28 });
      kit.both("leadGrey").walls(rect(x, z, w - 9, d - 9), {
        from: 28,
        to: 32,
        into: rect(x, z, w - 32, 2 + Math.max(0, d - w) * 0.9),
      });
      kit.near(stone).walls(rect(x, z, w + 1.6, d + 1.6), { from: 21.6, to: 23.2, bottom: true });
    }
    // The temple front to the west.
    const front = [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5].map((z): P2 => [-65, z]);
    row(
      kit,
      [
        ...front,
        ...[-16, 16].flatMap((z): P2[] => [
          [-60, z],
          [-55, z],
        ]),
        ...[-10.5, 10.5].map((z): P2 => [-59, z]),
      ],
      1,
      19.5,
      1,
      stone,
    );
    b.walls(rect(-59.5, 0, 14, 35), { from: 19.5, to: 23.2, bottom: true });
    for (const x of [-66.4, -52])
      b.facing(
        [
          [x, 23.2, -17.5],
          [x, 23.2, 17.5],
          [x, 30.5, 0],
        ],
        [-1, 0, 0],
      );
    for (const k of [-1, 1])
      kit.both("leadGrey").facing(
        [
          [-66.8, 23.1, k * 18.2],
          [-46, 23.1, k * 18.2],
          [-46, 30.9, 0],
          [-66.8, 30.9, 0],
        ],
        [0, 1, k * 0.4],
      );
    b.walls(rect(-63, 0, 20, 36), { from: -4, to: 1 });
    // The dome within its ring of columns.
    b.walls(ring(0, 0, 18.5, 24), { from: 28, to: 36 });
    b.walls(ring(0, 0, 12.6, 24), { from: 36, to: 50, top: false });
    row(kit, ring(0, 0, 16.4, 28), 36, 47.4, 0.75, stone);
    b.walls(ring(0, 0, 17.6, 28), { from: 47.4, to: 49.6, bottom: true });
    b.walls(ring(0, 0, 12.2, 24), { from: 49.6, to: 57.6 });
    for (let i = 0; i < 14; i++)
      kit
        .near("black")
        .place([0, 53.5, 0], (i / 14) * Math.PI * 2)
        .box([12.2, 0, 0], [0.3, 4.6, 1.9])
        .place();
    kit.both("leadGrey").lathe(
      [0, 0, 0],
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * Math.PI * 0.46;
        return [57.6 + Math.sin(a) * 14.6, Math.cos(a) * 11.9] as const;
      }),
      24,
    );
    b.lathe(
      [0, 0, 0],
      [
        [71, 2.6],
        [77.5, 2.4],
        [78, 2.9],
        [80.5, 0.3],
      ],
      10,
    );
    kit.near("gold").bar([0, 80, 0], [0, 83, 0], 0.25);
    kit.solid([-66, 12, 0], [52, 12, 0], 33, 40, STAND);
    kit.solid([0, 12, -41], [0, 12, 41], 33, 40, STAND);
    kit.solid([0, 28, 0], [0, 76, 0], 30, 30);
  },
};

const deep = (p: P2, d: number): V3 => [p[0], p[1], d];
/** A cube of white marble and glass with a hole that Notre-Dame would fit into, on the line that runs from the Louvre through the Arc. */
const arche: Model = {
  id: "grande-arche",
  marks: [11],
  at: [-6322, 31.5, -3428],
  bearing: -58,
  far: 4200,
  build(kit) {
    const [W, D, H] = [53.5, 54, 110];
    const [IN, OUT] = [35, 47.5];
    const b = kit.both("marble");
    for (const k of [-1, 1]) {
      const z = k * D;
      const inner = k * (D - 12);
      // The frame slants in from the edge on all sides.
      const edge: P2[] = [
        [-W, 0],
        [W, 0],
        [W, H],
        [-W, H],
      ];
      const lip: P2[] = [
        [-IN, 0],
        [IN, 0],
        [IN, H - 18],
        [-IN, H - 18],
      ];
      const mid: P2[] = [
        [-OUT, 0],
        [OUT, 0],
        [OUT, H - 6],
        [-OUT, H - 6],
      ];
      for (const i of [1, 2, 3]) {
        const j = (i + 1) % 4;
        b.facing(
          [deep(edge[i]!, z), deep(edge[j]!, z), deep(mid[j]!, z), deep(mid[i]!, z)],
          [0, 0, k],
        );
        const n: V3 = [i === 1 ? -0.6 : i === 3 ? 0.6 : 0, i === 2 ? -0.6 : 0, k];
        b.facing(
          [deep(mid[i]!, z), deep(mid[j]!, z), deep(lip[j]!, inner), deep(lip[i]!, inner)],
          n,
        );
      }
    }
    for (const k of [-1, 1]) {
      kit.both("curtainBlue").walls(rect(k * W * 0.995, 0, 0.4, D * 2 - 3), {
        from: 2,
        to: H - 3,
        top: false,
        bay: 3,
        storey: 3.2,
      });
      b.walls(rect(k * W, 0, 0.9, D * 2), { from: H - 3, to: H, bottom: true });
      // Inside, offices look at each other over the steps.
      kit.both("curtain").facing(
        [
          [k * IN, 6, -D + 12],
          [k * IN, 6, D - 12],
          [k * IN, H - 18, D - 12],
          [k * IN, H - 18, -D + 12],
        ],
        [-k, 0, 0],
      );
    }
    b.facing(
      [
        [-IN, H - 18, -D + 12],
        [IN, H - 18, -D + 12],
        [IN, H - 18, D - 12],
        [-IN, H - 18, D - 12],
      ],
      [0, -1, 0],
    );
    b.flat(rect(0, 0, W * 2, D * 2), H);
    for (let i = -2; i <= 2; i++)
      kit.near("roof").walls(rect(i * 20, 0, 12, 60), { from: H, to: H + 1.6 });
    // The steps, and the cloud of white cloth over them.
    for (let i = 0; i < 6; i++)
      b.walls(rect(0, 0, 70 + (i ? 0 : 38), 108 - i * 7), { from: -4, to: 0.6 + i * 1.3 });
    const cloud = Array.from({ length: 9 }, (_, i) =>
      Array.from({ length: 11 }, (_u, j): V3 => {
        const [u, v] = [i / 8 - 0.5, j / 10 - 0.5];
        return [
          u * 52,
          24 + 4 * Math.sin(u * 9 + v * 6) + 5 * (0.25 - u * u) - 3 * Math.cos(v * 12),
          v * 74,
        ];
      }),
    );
    kit.both("sailCloth").grid(cloud);
    kit.both("sailCloth").grid(cloud.toReversed());
    for (const [x, z] of [
      [-20, -28],
      [20, -28],
      [-20, 0],
      [20, 0],
      [-20, 28],
      [20, 28],
    ] as const)
      kit.near("steelWhite").bar([x, 6, z], [x * 0.8, 23, z], 0.5);
    // The glass shafts of the lifts stand free in the opening.
    for (const x of [14, 19]) {
      kit.both("steelPale").bar([x, 6, -30], [x, H - 18, -30], 1.1);
      for (let y = 14; y < H - 20; y += 9) kit.near("steelPale").box([x, y, -30], [4.4, 0.5, 4.4]);
    }
    for (const k of [-1, 1]) kit.solid([k * 44, 55, -D], [k * 44, 55, D], 19, H, STAND);
    kit.solid([0, H - 9, -D], [0, H - 9, D], W * 2, 18, STAND);
    kit.solid([0, 2, -D], [0, 2, D], 72, 10, STAND);
  },
};

/** The only tower of its height in the middle of Paris; after it nobody was allowed to build another. */
const montparnasse: Model = {
  id: "montparnasse",
  marks: [12],
  at: [-16, 30.5, 2175],
  far: 4200,
  build(kit) {
    const plan: P2[] = (
      [
        [26, -8],
        [29, -16],
        [18, -19],
        [15, -22],
        [9, -32],
        [-2, -25],
        [-15, -12],
        [-24, 1],
        [-28, 8],
        [-26, 8],
        [-29, 16],
        [-18, 20],
        [-15, 22],
        [-10, 32],
        [-3, 28],
        [-2, 29],
        [11, 17],
        [19, 8],
        [27, -7],
      ] as P2[]
    ).toReversed();
    kit.both("curtainDark").walls(plan, { from: -4, to: 206, bay: 2, storey: 3.5 });
    kit.both("bronzeDark").walls(plan, { from: 206, to: 210 });
    for (const y of [14, 150])
      kit.near("bronzeDark").walls(inset(plan, -0.3), { from: y, to: y + 4, bottom: true });
    kit.near("roofPale").flat(circle(0, 0, 9, 20), 210.1);
    kit.both("concrete").walls(rect(20, -44, 92, 46), { from: -4, to: 13 });
    kit.near("lampRed").box([0, 211.5, 0], [0.8, 2, 0.8]);
    kit.solid([0, 0, -6], [0, 210, 6], 44, 46, STAND);
  },
};

/** Charles Garnier's opera: a wide front of columns, a flat crown of a dome, and behind it the high roof over the stage. */
const opera: Model = {
  id: "opera-garnier",
  marks: [13],
  at: [698, 21.3, -1147],
  bearing: -16,
  far: 2400,
  build(kit) {
    const stone = "limestone";
    const b = kit.both(stone);
    const part = (
      x: number,
      z: number,
      w: number,
      d: number,
      to: number,
      rows: readonly number[],
    ): void => {
      b.walls(rect(x, z, w, d), { from: -4, to });
      kit
        .near(stone)
        .walls(rect(x, z, w + 1.4, d + 1.4), { from: to - 1.4, to: to - 0.2, bottom: true });
      windows(
        kit,
        rect(x, z, w, d),
        rows.map((y) => ({ y, w: 1.9, h: 4.6, bay: 5.2, frame: stone })),
        { least: 9 },
      );
    };
    part(0, 50, 64, 32, 27, [3, 13]);
    part(0, 10, 62, 52, 30, [4, 15]);
    part(0, -56, 50, 44, 23, [3, 10, 16]);
    // The loggia in front: pairs of columns over arches.
    kit.both("black").box([0, 15.5, 66.2], [52, 9, 0.3]);
    row(
      kit,
      Array.from({ length: 8 }, (_, i): P2[] => [
        [-26 + i * 7.43 - 1.1, 67.6],
        [-26 + i * 7.43 + 1.1, 67.6],
      ]).flat(),
      9.6,
      20.6,
      0.62,
      stone,
    );
    b.walls(rect(0, 67.4, 60, 3.6), { from: -4, to: 9.6 });
    for (let i = 0; i < 7; i++) kit.near("black").box([-22.3 + i * 7.43, 3.6, 69.3], [3.4, 7, 0.2]);
    b.walls(rect(0, 67.2, 62, 4), { from: 20.6, to: 27.5, bottom: true });
    // Harmony and Poetry, gilded, on the corners.
    for (const k of [-1, 1]) {
      b.walls(rect(k * 26, 65, 9, 8), { from: 27, to: 30.5 });
      kit.both("gold").lathe(
        [k * 26, 0, 65.5],
        [
          [30.5, 1.9],
          [33, 1.3],
          [35.5, 1.1],
          [37.4, 0.3],
        ],
        7,
      );
      for (const s of [-1, 1])
        kit.near("gold").bar([k * 26, 34, 65.5], [k * 26 + s * 3, 37.2, 65], 0.7, 1.6);
    }
    // The crown over the hall, of green copper.
    b.walls(ring(-1.8, 9.9, 18.6, 24), { from: 29, to: 37 });
    for (let i = 0; i < 16; i++)
      kit
        .near("black")
        .place([-1.8, 33, 9.9], (i / 16) * Math.PI * 2)
        .box([18.6, 0, 0], [0.3, 3.4, 2.4])
        .place();
    kit.both("copper").lathe(
      [-1.8, 0, 9.9],
      [
        [36.8, 19.6],
        [38.2, 18.9],
        [41.5, 16.4],
        [44.6, 12],
        [46.6, 6.6],
        [47.2, 3.4],
      ],
      32,
    );
    kit.both("gold").lathe(
      [-1.8, 0, 9.9],
      [
        [47, 3.2],
        [48.4, 3.4],
        [50, 1.6],
        [51, 0.3],
      ],
      12,
    );
    // The stage.
    const stage: [P2, P2, P2, P2] = [
      [-29, -42],
      [29, -42],
      [29, -4],
      [-29, -4],
    ];
    gabled(kit, [stage[1], stage[2], stage[3], stage[0]], {
      from: 20,
      eaves: 41,
      rise: 15,
      wall: stone,
      roof: "copper",
      trim: stone,
    });
    kit.both("gold").lathe(
      [0, 0, -4],
      [
        [56, 1.6],
        [59, 1],
        [62, 0.9],
        [64, 0.2],
      ],
      7,
    );
    kit.near("gold").bar([0, 61, -4], [0, 65, -4], 0.5, 2.2);
    for (const k of [-1, 1]) {
      b.walls(ring(k * 36, 10, 10, 16), { from: -4, to: 20 });
      kit.both("copper").lathe(
        [k * 36, 0, 10],
        [
          [20, 10.6],
          [23, 9.4],
          [26, 6],
          [27.6, 2],
          [30, 0.3],
        ],
        20,
      );
    }
    kit.solid([0, 12, -78], [0, 12, 68], 62, 36, STAND);
    kit.solid([-29, 42, -23], [29, 42, -23], 38, 26);
  },
};

/** All its pipes are on the outside: blue for air, green for water, yellow for power, red for people. */
const pompidou: Model = {
  id: "centre-pompidou",
  marks: [14],
  at: [2215, 20.3, 130],
  bearing: 20,
  far: 2200,
  build(kit) {
    // Long way along z, the square in front to the west.
    const [X, L] = [24, 83];
    kit.both("curtain").walls(rect(0, 0, X * 2, L * 2), { from: -3, to: 40, bay: 3.2, storey: 7 });
    kit.both("roofPale").walls(rect(0, 0, X * 2 + 1, L * 2 + 1), { from: 40, to: 41 });
    const s = kit.near("steelWhite");
    for (const k of [-1, 1]) {
      const x = k * (X + 6);
      for (let i = 0; i <= 13; i++) {
        const z = -L + (i * L * 2) / 13;
        kit.both("steelWhite").bar([x, 0, z], [x, 42, z], 0.6);
        for (let y = 7; y <= 42; y += 7) s.bar([k * X, y, z], [x, y, z], 0.4);
        if (i === 13) continue;
        const next = z + (L * 2) / 13;
        for (let y = 0; y < 42; y += 7) {
          kit.near("lineWhite").line(
            [
              [x, y, z],
              [x, y + 7, next],
            ],
            0.1,
          );
          kit.near("lineWhite").line(
            [
              [x, y + 7, z],
              [x, y, next],
            ],
            0.1,
          );
        }
      }
      for (let y = 7; y <= 42; y += 7) kit.both("steelWhite").bar([x, y, -L], [x, y, L], 0.45);
    }
    // The stairs in their glass tube climb the west front.
    const x = -X - 8.6;
    for (let i = 0; i < 5; i++) {
      const [z0, z1] = [L - 12 - i * 28, L - 12 - (i + 1) * 28 + 8];
      const [y0, y1] = [8 + i * 7, 15 + i * 7];
      for (const level of ["near", "far"] as const) {
        kit[level]("glass").bar([x, y0 + 1.6, z0], [x, y1 + 1.6, z1], 3.2, 3.2);
        kit[level]("red").bar([x, y0 - 0.2, z0], [x, y1 - 0.2, z1], 3.5, 0.5);
        kit[level]("glass").bar([x, y1 + 1.6, z1], [x, y1 + 1.6, z1 - 8], 3.2, 3.2);
        kit[level]("red").bar([x, y1 - 0.2, z1], [x, y1 - 0.2, z1 - 8], 3.5, 0.5);
      }
    }
    // The pipes of the east front.
    const paints = [
      "musicalBlue",
      "zaanGreen",
      "musicalBlue",
      "ligYellow",
      "musicalBlue",
      "red",
    ] as const;
    for (let i = 0; i < 44; i++) {
      const z = -L + 3 + i * 3.7;
      const paint = paints[(i * 7) % 6]!;
      const wide = 1 + ((i * 5) % 4) * 0.45;
      kit.both(paint).bar([X + 3.2, 1, z], [X + 3.2, 38 + ((i * 3) % 5) * 1.6, z], wide);
      if (i % 4 === 1) kit.near(paint).bar([X + 3.2, 30, z], [X + 3.2, 30, z + 12], wide * 0.8);
    }
    for (let i = 0; i < 9; i++) {
      const z = -64 + i * 16;
      kit.both(i % 3 ? "musicalBlue" : "marble").box([12, 43.4, z], [13, 4.6, 7]);
      kit.near("marble").lathe(
        [-8, 0, z],
        [
          [41, 1.2],
          [46, 1.2],
          [47.4, 2],
          [47.5, 0.1],
        ],
        12,
      );
    }
    kit.solid([0, 18, -L], [0, 18, L], X * 2 + 14, 46, STAND);
  },
};

/** The roof hangs over the stands like a ring of Saturn, held by eighteen needles. */
const stade: Model = {
  id: "stade-de-france",
  marks: [15],
  at: [2778, 21, -6970],
  bearing: -14,
  far: 3800,
  build(kit) {
    const N = 72;
    /** Half the width and half the length at a distance from the pitch. */
    const oval = (a: number, b: number, y: number, n = N): V3[] =>
      Array.from({ length: n + 1 }, (_, i) => {
        const t = (i / n) * Math.PI * 2;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        return [Math.sign(c) * Math.abs(c) ** 0.9 * a, y, Math.sign(s) * Math.abs(s) ** 0.9 * b];
      });
    const up = (rows: V3[][], stuff: StuffName): void => {
      // It faces away from cross(along, next row).
      kit.both(stuff).grid(rows.toReversed());
    };
    // The stands, from the pitch outwards.
    up(
      [
        oval(54, 76, 1),
        oval(76, 98, 9),
        oval(77, 99, 12),
        oval(110, 128, 24),
        oval(118, 136, 33),
      ].toReversed(),
      "seatBlue",
    );
    for (let i = 0; i < 36; i++) {
      const [a, b] = [oval(54, 76, 1.5, 36)[i]!, oval(117, 135, 33.5, 36)[i]!];
      kit
        .near("concrete")
        .bar(
          [a[0], a[1], a[2]],
          [a[0] + (b[0] - a[0]) * 0.34, 9.6, a[2] + (b[2] - a[2]) * 0.34],
          0.9,
          0.3,
        );
    }
    kit.both("turf").flat(rect(0, 0, 76, 112), 0.5);
    kit.both("clay").flat(
      oval(52, 74, 0, 48)
        .slice(0, 48)
        .map(([x, , z]): P2 => [x, z]),
      0.35,
    );
    for (const x of [-34, 34]) kit.near("white").box([x, 0.56, 0], [0.3, 0.06, 100]);
    for (const z of [-50, 0, 50]) kit.near("white").box([0, 0.56, z], [68, 0.06, 0.3]);
    // Glass and concrete outside.
    up([oval(122, 140, -3), oval(122, 140, 14)], "concrete");
    up([oval(121, 139, 14), oval(126, 144, 30)], "glass");
    // The roof, 42 m over the pitch: white below and above, dark glass towards the inside.
    up([oval(140, 162, 40), oval(84, 104, 42)], "steelPale");
    up([oval(84, 104, 42), oval(74, 94, 42.4)], "glass");
    up([oval(74, 94, 41.6), oval(140, 162, 36)], "steelWhite");
    up([oval(140, 162, 36), oval(140, 162, 40)], "steelWhite");
    for (let i = 0; i < 18; i++) {
      const t = ((i + 0.5) / 18) * Math.PI * 2;
      const [x, z] = [Math.cos(t), Math.sin(t)];
      const foot: V3 = [x * 124, 0, z * 144];
      const tip: V3 = [x * 126, 64, z * 146];
      kit.both("steelWhite").bar(foot, tip, 1.1);
      for (const [a, b] of [
        [140, 162],
        [100, 121],
      ] as const)
        kit.near("lineWhite").line([tip, [x * a, 41, z * b]], 0.16);
    }
    for (let i = 0; i < 12; i++) {
      const t0 = (i / 12) * Math.PI * 2;
      const t1 = ((i + 1) / 12) * Math.PI * 2;
      kit.solid(
        [Math.cos(t0) * 110, 21, Math.sin(t0) * 130],
        [Math.cos(t1) * 110, 21, Math.sin(t1) * 130],
        52,
        42,
        STAND,
      );
    }
  },
};

/** The highest keep of the Middle Ages that still stands, 52 metres, where kings of France slept behind three metres of wall. */
const donjon: Model = {
  id: "vincennes",
  marks: [16],
  at: [8238, 28.3, 2109],
  bearing: 8,
  far: 2600,
  build(kit) {
    const stone = "limestone";
    const b = kit.both(stone);
    b.walls(rect(0, 0, 16.4, 16.4), { from: -6, to: 47 });
    windows(
      kit,
      rect(0, 0, 16.4, 16.4),
      [10, 18, 26, 34, 41].map((y) => ({ y, w: 1.3, h: 3.2, bay: 7, frame: stone })),
    );
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const c = ring(x * 8.2, z * 8.2, 3.5, 14);
        b.walls(c, { from: -6, to: 49, top: false });
        b.walls(ring(x * 8.2, z * 8.2, 4, 14), { from: 45.6, to: 50, bottom: true });
        battlements(kit.near(stone), ring(x * 8.2, z * 8.2, 3.9, 10), 50.4, 0.8);
        for (const y of [14, 24, 34])
          kit.near("black").box([x * 11.6, y, z * 8.2], [0.3, 1.6, 0.5]);
      }
    b.walls(rect(0, 0, 18, 18), { from: 44, to: 47.6, bottom: true });
    battlements(kit.near(stone), rect(0, 0, 17.6, 17.6), 48, 0.9);
    b.walls(rect(-2, -2, 11, 11), { from: 47, to: 51 });
    b.walls(rect(9, -12, 6, 9), { from: -4, to: 44 });
    // A wall of its own with a walk on top, towers on its corners, a moat around.
    const [w, d] = [29, 27];
    for (const k of [-1, 1]) {
      b.walls(rect(0, k * d, w * 2, 3), { from: -9, to: 12 });
      b.walls(rect(k * w, 0, 3, d * 2), { from: -9, to: 12 });
      for (const z of [-1, 1]) {
        b.walls(ring(k * w, z * d, 4, 12), { from: -9, to: 15 });
        kit.both("slate").walls(ring(k * w, z * d, 4.5, 12), {
          from: 15,
          to: 21,
          into: ring(k * w, z * d, 0.1, 12),
        });
      }
    }
    battlements(kit.near(stone), rect(0, 0, w * 2 + 2.4, d * 2 + 2.4), 12.4, 0.9);
    for (const z of [-5, 5]) {
      b.walls(ring(w + 3, 12 + z, 4, 14), { from: -9, to: 21 });
      kit.both("slate").walls(ring(w + 3, 12 + z, 4.4, 14), {
        from: 21,
        to: 28,
        into: ring(w + 3, 12 + z, 0.1, 14),
      });
    }
    b.walls(rect(w + 2, 12, 7, 10), { from: -9, to: 19 });
    kit.near("black").box([w + 5.6, 3.4, 12], [0.3, 6, 3.4]);
    kit.solid([0, 0, 0], [0, 50, 0], 22, 22, STAND);
    kit.solid([-30, 4, 0], [34, 4, 0], 58, 16, STAND);
  },
};

const chapelVincennes: Model = {
  id: "sainte-chapelle-de-vincennes",
  scenery: true,
  marks: [18],
  at: [8368, 27.6, 2151],
  bearing: 1,
  far: 2000,
  build(kit) {
    minster(kit, {
      wall: "limestone",
      roof: "slate",
      nave: { from: -21, to: 14, wide: 13, eaves: 20, rise: 13 },
      apse: 6.3,
      bay: 6,
      buttresses: true,
      towers: [
        { x: -21, z: -7.4, side: 2.6, walls: 26, top: 36, sides: 8 },
        { x: -21, z: 7.4, side: 2.6, walls: 26, top: 36, sides: 8 },
      ],
    });
  },
};

/** Napoleon wanted a temple for his army; it became a church that looks like one. */
const madeleine: Model = {
  id: "madeleine",
  scenery: true,
  marks: [17],
  at: [166, 18.6, -925],
  bearing: 25.5,
  far: 2000,
  build(kit) {
    const stone = "limestone";
    const b = kit.both(stone);
    // Front to the south, +z.
    b.walls(rect(0, 0, 43, 106), { from: -3, to: 4 });
    for (let i = 0; i < 6; i++)
      b.walls(rect(0, 53 + i * 1.8, 34, 2), { from: -3, to: 3.4 - i * 0.62 });
    b.walls(rect(0, -2, 29, 82), { from: 4, to: 24 });
    const sides = Array.from({ length: 18 }, (_, i): P2[] => [
      [-19.5, -49 + i * 5.75],
      [19.5, -49 + i * 5.75],
    ]).flat();
    const ends = Array.from({ length: 6 }, (_, i): P2[] => [
      [-13.9 + i * 5.57, 48.75],
      [-13.9 + i * 5.57, -49],
    ]).flat();
    row(kit, [...sides, ...ends], 4, 23.4, 1, stone);
    b.walls(rect(0, 0, 42, 102), { from: 23.4, to: 27.6, bottom: true });
    gabled(
      kit,
      [
        [21.4, -51.6],
        [21.4, 51.6],
        [-21.4, 51.6],
        [-21.4, -51.6],
      ],
      { from: 27.4, eaves: 27.8, rise: 8, wall: stone, roof: "leadGrey", trim: stone },
    );
    kit.near("bronzeDark").box([0, 9, 39.2], [5, 10, 0.3]);
    kit.solid([0, 14, -52], [0, 14, 52], 42, 36, STAND);
  },
};

export const TOWN: readonly Model[] = [
  sacreCoeur,
  pantheon,
  arche,
  montparnasse,
  opera,
  pompidou,
  stade,
  donjon,
  chapelVincennes,
  madeleine,
];
