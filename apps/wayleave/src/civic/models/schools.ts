/** For learning: schools, the university, the library. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, turned } from "../kit/model";
import {
  bench,
  bicycles,
  bush,
  circle,
  door,
  fence,
  figure,
  flag,
  hedge,
  lampPost,
  mast,
  pitched,
  rect,
} from "../kit/parts";
import { picture, sign } from "../kit/signs";
import { campusModels } from "./campus";

const BELL: V3 = [-9, 14.4, -2];

/** The house of 1902 in brick with its bell, and the glass hall that the good years added. */
export const primarySchool: Model = {
  item: "primary-school",
  high: 18.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-4, -14.5, 40, 11) },
    { kind: "paved", ring: rect(12, 6, 22, 24) },
  ],
  trees: [
    [-20, 14],
    [-8, 16],
    [20, 16],
    [2, 9],
    [21, -16],
  ],
  build(kit) {
    // Two storeys under a steep roof, a gable over the door.
    const old = rect(-9, 0, 26, 12);
    kit.near("stone").walls(rect(-9, 0, 26.3, 12.3), { from: 0, to: 1 });
    kit.near("brickFront").walls(old, { from: 1, to: 8.8, top: false });
    kit.far("brickFront").walls(old, { from: 0, to: 8.8, top: false });
    kit.near("teal").walls(rect(-9, 0, 26.24, 12.24), { from: 8.3, to: 8.8, top: false });
    pitched(kit, [-9, 0, 26, 12], { from: 8.8, high: 5, roof: "tiles", over: 0.7 });
    kit.near("brickFront").walls(rect(-9, -5.8, 8, 2), { from: 0, to: 8.8, top: false });
    pitched(kit, [-9, -5, 8, 4.4], { from: 8.8, high: 3.4, roof: "tiles", over: 0.4 });
    door(kit, { at: [-9, 0, -6.85] }, { wide: 2.4, steps: 4 });
    sign(kit.near("sign"), "primary-school", [-9, 5.05, -6.95], 5.6, 1.15);
    // The bell's little house.
    for (const [x, z] of circle(BELL[0], BELL[2] + 2, 0.9, 4, Math.PI / 4))
      kit.near("white").box([x, 15, z], [0.2, 2.6, 0.2]);
    kit.near("white").box([BELL[0], 13.7, 0], [2, 0.5, 2]);
    kit.both("copper").lathe(
      [BELL[0], 16.2, 0],
      [
        [0, 1.35],
        [0.5, 0.8],
        [1.8, 0.05],
      ],
      8,
    );
    kit.near("gold").lathe(
      [BELL[0], 18, 0],
      [
        [0, 0.03],
        [0.1, 0.16],
        [0.3, 0.02],
      ],
      6,
    );
    // Chimneys.
    for (const x of [-19, 1]) {
      kit.near("brick").box([x, 13.4, 1.6], [1.1, 3, 0.8]);
      kit.near("stone").box([x, 14.95, 1.6], [1.4, 0.2, 1.1]);
    }
    hall(kit);
    yard(kit);
  },
  moving: [
    // The bell rings on the hour, by the page's clock.
    {
      build(kit) {
        kit.near("bronze").lathe(
          [BELL[0], 14.5, 0],
          [
            [0, 0.52],
            [0.12, 0.46],
            [0.5, 0.3],
            [0.75, 0.26],
            [0.85, 0.02],
          ],
          12,
        );
      },
      move(m, now) {
        const past = (now.hour % 1) * 50;
        turned(m, "x", past < 6 ? Math.sin(past * 7) * 0.5 * (1 - past / 6) : 0, [
          BELL[0],
          15.4,
          0,
        ]);
      },
    },
    flag([21.5, 9, -17], "teal", "white"),
    // Nobody is on this swing.
    {
      build(kit) {
        kit
          .fine("lineGrey")
          .line(
            [
              [14, 2.6, 13],
              [14, 0.6, 13],
            ],
            0.02,
          )
          .line(
            [
              [14.6, 2.6, 13],
              [14.6, 0.6, 13],
            ],
            0.02,
          );
        kit.fine("red").box([14.3, 0.58, 13], [0.7, 0.06, 0.3]);
      },
      move: (m, now) => turned(m, "x", 0.45 * Math.sin(now.time * 1.9 + now.seed), [14.3, 2.6, 13]),
    },
  ],
  lamps: [
    { at: [-9, 3.4, -9.5], range: 16, color: [30, 21, 12] },
    { at: [12, 4, 0], range: 18, color: [26, 20, 13] },
  ],
};

/** The sports hall: glass between timber, a planted roof that leans. */
function hall(kit: Kit): void {
  const [x0, x1, z0, z1] = [5.5, 21, -8.5, 3.5];
  const out: P2[] = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  kit.near("concrete").walls(rect(13.25, -2.5, 15.8, 12.3), { from: 0, to: 0.5 });
  kit.near("glassFront").walls(out, { from: 0.5, to: 5.6, top: false });
  kit.far("glassFront").walls(out, { from: 0, to: 5.8, top: false });
  kit.both("wood").box([13.25, 5.85, -2.5], [17.2, 0.5, 13.8]);
  kit.both("grass").flat(rect(13.25, -2.5, 16.4, 13), 6.12);
  kit.near("glassWarm").box([3.7, 2, -1.5], [4, 3.6, 3], false);
  kit.near("steelDark").box([3.7, 3.9, -1.5], [4.2, 0.2, 3.3]);
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 2; k++) {
      const [x, z] = [9 + i * 4.2, -6 + k * 5];
      picture(kit.near("picture"), "solar", [
        [x + 1.8, 7.3, z + 1.1],
        [x + 1.8, 6.4, z - 1.1],
        [x - 1.8, 6.4, z - 1.1],
        [x - 1.8, 7.3, z + 1.1],
      ]);
      kit.near("steelDark").box([x, 6.6, z + 0.9], [3.2, 1.1, 0.1]);
    }
}

function yard(kit: Kit): void {
  fence(
    kit,
    [
      [-13, 0, -19.4],
      [-23.4, 0, -19.4],
      [-23.4, 0, 19.4],
      [23.4, 0, 19.4],
      [23.4, 0, -19.4],
      [-5, 0, -19.4],
    ],
    1.3,
    "lineGreen",
  );
  for (const x of [-13, -5]) {
    kit.near("brick").box([x, 1, -19.4], [0.8, 2, 0.8], false);
    kit.near("stone").lathe(
      [x, 2, -19.4],
      [
        [0, 0.6],
        [0.15, 0.6],
        [0.2, 0.3],
        [0.5, 0.36],
        [0.75, 0.02],
      ],
      8,
    );
  }
  hedge(kit, [-22.6, -18.4], [-14.5, -18.4], 0.9);
  bicycles(kit, { at: [5, 0, -16.5] }, 12);
  bench(kit, { at: [-15, 0, -11], yaw: 0 });
  bench(kit, { at: [-3, 0, -11], yaw: 0 });
  lampPost(kit, [-13.5, 0, -14]);
  lampPost(kit, [-4.5, 0, -14]);
  mast(kit, [21.5, 0, -17], 9.2);
  // The playground's paint: hopscotch, and a chessboard with one piece too many.
  picture(kit.fine("picture"), "hopscotch", [
    [9, 0.05, 12],
    [9, 0.05, 8],
    [6, 0.05, 8],
    [6, 0.05, 12],
  ]);
  picture(kit.near("picture"), "chess", [
    [20.5, 0.05, 13],
    [20.5, 0.05, 8],
    [15.5, 0.05, 8],
    [15.5, 0.05, 13],
  ]);
  for (const [x, z, stuff] of [
    [16.4, 8.9, "white"],
    [18.9, 10.8, "black"],
    [17.7, 12.1, "white"],
    [15, 14.6, "red"],
  ] as const)
    kit.fine(stuff).lathe(
      [x, 0.05, z],
      [
        [0, 0.26],
        [0.1, 0.26],
        [0.2, 0.14],
        [0.6, 0.1],
        [0.65, 0.2],
        [0.9, 0.17],
        [1, 0.02],
      ],
      9,
    );
  // A slide and the frame of the swings.
  kit.near("red").bar([9, 2.1, 15.5], [12.4, 0.4, 15.5], 0.7, 0.08);
  for (const z of [15.15, 15.85]) kit.fine("yellow").bar([9, 2.3, z], [12.4, 0.6, z], 0.06, 0.3);
  kit
    .near("lineGrey")
    .line(
      [
        [8.4, 0, 15.1],
        [8.4, 3, 15.1],
      ],
      0.05,
    )
    .line(
      [
        [8.4, 0, 15.9],
        [8.4, 3, 15.9],
      ],
      0.05,
    );
  for (let i = 0; i < 6; i++)
    kit.fine("lineGrey").line(
      [
        [8, 0.35 * i + 0.3, 15.1],
        [8, 0.35 * i + 0.3, 15.9],
      ],
      0.03,
    );
  kit
    .near("lineTeal")
    .line(
      [
        [13, 0, 12.2],
        [13, 2.7, 13],
        [13, 0, 13.8],
      ],
      0.05,
    )
    .line(
      [
        [17, 0, 12.2],
        [17, 2.7, 13],
        [17, 0, 13.8],
      ],
      0.05,
    )
    .line(
      [
        [13, 2.7, 13],
        [17, 2.7, 13],
      ],
      0.05,
    );
  // The last one is late, as every day.
  figure(kit, { at: [-9.6, 0, -18.5], yaw: Math.PI }, "red", "blue");
  for (const x of [-21, -18, 1.8]) bush(kit, [x, 0, -8.2], 0.9);
}

export const schoolModels: readonly Model[] = [primarySchool, ...campusModels];
