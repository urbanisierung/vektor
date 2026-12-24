/** For joy and for order, under a roof. The town hall is here; the arts and the law have files of their own. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import type { Kit, Model } from "../kit/model";
import { circle, column, door, flag, hedge, lampPost, mast, rect } from "../kit/parts";
import { sign } from "../kit/signs";
import { artsModels } from "./town-arts";
import { lawModels } from "./town-law";
import {
  balustrade,
  bays,
  body,
  cornice,
  dentils,
  dial,
  dormer,
  type Face,
  faces,
  hands,
  mansard,
  on,
  pediment,
  pilaster,
  plinth,
  urn,
  window,
} from "./classic";

const TRIM = "plasterWhite";
/** The clock: its middle, half the width of its stage, the radius of a dial. */
const CLOCK: V3 = [0, 29.4, -0.5];
const STAGE = 3;
const R = 1.9;
const DIALS = [
  [[CLOCK[0], CLOCK[1], CLOCK[2] - STAGE], 0],
  [[CLOCK[0], CLOCK[1], CLOCK[2] + STAGE], Math.PI],
  [[CLOCK[0] - STAGE, CLOCK[1], CLOCK[2]], Math.PI / 2],
  [[CLOCK[0] + STAGE, CLOCK[1], CLOCK[2]], -Math.PI / 2],
] as const satisfies readonly (readonly [V3, number])[];

const townHall: Model = {
  item: "town-hall",
  high: 44,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(0, -13.5, 47, 13) },
    { kind: "paved", ring: rect(0, 17, 6, 6) },
    { kind: "parking", ring: rect(17, -15.5, 6, 8) },
  ],
  trees: [
    [-21, 16.5],
    [-12, 17],
    [12, 17],
    [21, 16.5],
  ],
  build(kit) {
    plinth(kit, [0, 3, 43, 20.4], 0.9);
    centre(kit);
    for (const x of [-17, 17]) pavilion(kit, x);
    arcade(kit);
    tower(kit);
    forecourt(kit);
  },
  moving: [
    ...DIALS.flatMap(([at, yaw]) => hands(at as V3, yaw, R)),
    flag([-17, 27.5, 3], "teal", "white", 1.2),
    flag([17, 27.5, 3], "red", "white", 1.2),
  ],
  lamps: [
    { at: [-8, 3.6, -11], range: 18, color: [34, 23, 13] },
    { at: [8, 3.6, -11], range: 18, color: [34, 23, 13] },
  ],
};

/** The middle of the house: two tall storeys over the loggia, a gable over the middle, slate above. */
function centre(kit: Kit): void {
  const all = rect(0, 3, 26, 16);
  body(kit, all, 0.9, 15.3, "stone", "brickFrontPale");
  const [front, back] = faces(0, 3, 26, 16);
  on(kit, front, (k) => {
    for (const x of [-11.2, -8.2, 8.2, 11.2]) {
      window(k, x, 7, 1.5, 3.1, "gable", TRIM);
      window(k, x, 11.6, 1.4, 2.1, "flat", TRIM);
    }
    for (const x of [-12.6, -9.7, -6.6, 6.6, 9.7, 12.6]) pilaster(k, x, 6, 14.3, 0.6, TRIM);
    // Behind the arches: the doors of the loggia, lit.
    for (const x of [-11.1, -7.4, 7.4, 11.1]) window(k, x, 1.5, 1.6, 3.2, "arch", TRIM);
  });
  on(kit, back, (k) => {
    for (const x of bays(26, 7)) {
      window(k, x, 2.2, 1.5, 2.8, "arch", TRIM);
      window(k, x, 7, 1.5, 3, x === 0 ? "bow" : "gable", TRIM);
      window(k, x, 11.6, 1.4, 2.1, "flat", TRIM);
    }
    for (const x of bays(26, 6).slice(0, -1)) pilaster(k, x + 26 / 12, 6, 14.3, 0.55, TRIM);
  });
  door(kit, { at: [0, 0.4, 11], yaw: Math.PI }, { wide: 2.2, steps: 3, trim: TRIM });
  cornice(kit, all, 5.6, 0.25, 0.45, TRIM);
  kit.near("teal").walls(rect(0, 3, 26.16, 16.16), { from: 14.1, to: 14.8, top: false });
  cornice(kit, all, 14.8, 0.6, 0.7, TRIM);
  dentils(kit, back, 14.8, 1.1, TRIM);
  balustrade(
    kit,
    [
      [-13, 11.2],
      [13, 11.2],
    ],
    15.5,
    TRIM,
  );
  mansard(kit, [0, 3, 26, 15.2], 15.5, 4.4, 2.6);
  for (const x of [-10.5, -7, 7, 10.5])
    kit.at([0, 0, -4.1], 0, (k) => dormer(k, x, 16.3, 1.1, 1.4, TRIM));
  for (const x of [-10.5, -5, 0, 5, 10.5])
    kit.at([0, 0, 10.1], Math.PI, (k) => dormer(k, x, 16.3, 1.1, 1.4, TRIM));
  for (const x of [-9, 9]) {
    kit.near("brickPale").box([x, 20.6, 5], [1.6, 2.4, 0.9]);
    kit.near(TRIM).box([x, 21.9, 5], [1.9, 0.25, 1.2]);
    for (const side of [-0.4, 0.4]) kit.fine("rust").box([x + side, 22.3, 5], [0.35, 0.6, 0.35]);
  }
  risalit(kit);
}

/** The middle bays stand forward under a gable that says what the house is. */
function risalit(kit: Kit): void {
  const out = rect(0, -5.9, 11.6, 2);
  body(kit, out, 6, 15.3, "stone", "brickFrontPale");
  const face: Face = { at: [0, 0, -6.9], yaw: 0, long: 11.6 };
  on(kit, face, (k) => {
    for (const x of [-3.4, 0, 3.4]) {
      window(k, x, 6.15, 1.9, 4.4, "arch", TRIM);
      window(k, x, 11.6, 1.5, 2.1, "flat", TRIM);
    }
    // Columns in pairs would be vanity; these are only nearly in pairs.
    for (const x of [-5.3, -1.7, 1.7, 5.3]) {
      column(k, [x, 6.1, -0.45], 8, 0.34, TRIM);
      k.near(TRIM).box([x, 6.05, -0.3], [1.1, 0.2, 0.9]);
    }
  });
  kit.near("teal").walls(rect(0, -5.9, 11.76, 2.16), { from: 14.1, to: 14.8, top: false });
  cornice(kit, out, 14.8, 0.6, 0.7, TRIM);
  dentils(kit, face, 14.8, 0.8, TRIM);
  pediment(kit, [0, 15.5, -6.9], 12, 3.4, 4, { roof: "slate", trim: TRIM });
  sign(kit.near("sign"), "town-hall", [0, 16.6, -6.72], 5, 1.25);
  urn(kit, [0, 19.1, -6.8], 1.3, "gold");
  for (const x of [-6, 6]) urn(kit, [x, 15.9, -6.9], 1.1, TRIM);
}

/** The corner pavilions: a step forward, a taller roof, a crest and a flag. */
function pavilion(kit: Kit, x: number): void {
  const out = rect(x, 3, 8, 20);
  body(kit, out, 0.9, 15.3, "stone", "brickFrontPale");
  const [front, back, left, right] = faces(x, 3, 8, 20);
  const outer = x < 0 ? left : right;
  for (const face of [front, back, outer]) {
    const n = face === outer ? 5 : 2;
    on(kit, face, (k) => {
      for (const u of bays(face.long, n)) {
        window(k, u, 2, 1.5, 3, "arch", TRIM);
        window(k, u, 7, 1.6, 3.1, "bow", TRIM);
        window(k, u, 11.6, 1.5, 2.1, "flat", TRIM);
      }
      // Banded stone below, pilasters at the corners above.
      for (const y of [1.8, 2.9, 4]) {
        for (const u of bays(face.long, n + 1))
          k.near("stoneGrey").box([u, y, -0.03], [face.long / (n + 1) - 2.2, 0.14, 0.08]);
      }
      for (const u of [-face.long / 2 + 0.45, face.long / 2 - 0.45])
        pilaster(k, u, 6, 14.3, 0.7, TRIM);
    });
    dentils(kit, face, 14.8, 1.1, TRIM);
  }
  cornice(kit, out, 5.6, 0.25, 0.45, TRIM);
  kit.near("teal").walls(rect(x, 3, 8.16, 20.16), { from: 14.1, to: 14.8, top: false });
  cornice(kit, out, 14.8, 0.6, 0.7, TRIM);
  mansard(kit, [x, 3, 8, 20], 15.5, 6.2, 2.4);
  for (const [face, at] of [
    [front, [x, 0, -6.3]],
    [back, [x, 0, 12.3]],
  ] as const)
    kit.at(at as unknown as V3, face.yaw, (k) => dormer(k, 0, 16.4, 1.6, 1.9, TRIM, "copper"));
  for (const z of [-2, 3, 8])
    kit.at([outer.at[0] - Math.sign(x) * 0.6, 0, z], outer.yaw, (k) =>
      dormer(k, 0, 16.4, 1.2, 1.5, TRIM, "copper"),
    );
  // The crest of the roof.
  for (const z of [-4.5, 10.5]) urn(kit, [x, 21.9, z], 1.4, "gold");
  kit.fine("lineDark").line(
    [
      [x, 22.4, -4.5],
      [x, 22.4, 10.5],
    ],
    0.05,
  );
  for (let z = -3.5; z < 10; z += 1)
    kit.fine("lineDark").line(
      [
        [x, 21.9, z],
        [x, 22.6, z],
      ],
      0.035,
    );
  mast(kit, [x, 21.9, 3], 5.7);
  for (const [a, b] of [
    [-4, -7],
    [4, -7],
    [-4, 13],
    [4, 13],
  ] as const)
    urn(kit, [x + a * 0.96, 15.5, b - Math.sign(b - 3) * 0.2], 1.2, TRIM);
}

/** Seven arches along the forecourt, and on them the balcony for speeches. */
function arcade(kit: Kit): void {
  const [z, n, wide] = [-6.95, 7, 26];
  const holes = bays(wide, n).map((x) => arch(x, 0.9, 2.7, 3.9, 5.2, 6));
  const outline: P2[] = [[-13, 0.9], ...holes.flatMap((h) => h.toReversed()), [13, 0.9]];
  outline.push([13, 5.7], [-13, 5.7]);
  kit.near("stone").plate(outline, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 0.7);
  kit.far("stone").facing(
    [
      [-13, 3.9, z - 0.3],
      [13, 3.9, z - 0.3],
      [13, 5.7, z - 0.3],
      [-13, 5.7, z - 0.3],
    ],
    [0, 0, -1],
  );
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * wide;
    if (i % 7 === 0 || i === 3 || i === 4)
      kit.far("stone").walls(rect(x, z, 1.1, 0.7), { from: 0.9, to: 3.9, top: false });
    // Imposts where the arches spring, a roundel between them.
    kit.near(TRIM).box([x, 3.9, z - 0.05], [1.15, 0.24, 0.9]);
    kit.near(TRIM).box([x, 1.1, z - 0.05], [1.2, 0.4, 0.9]);
    if (i > 0 && i < n)
      kit.near("teal").facing(
        circle(x, 5.02, 0.32, 8).map(([a, b]): V3 => [a, b, z - 0.37]),
        [0, 0, -1],
      );
  }
  for (const x of bays(wide, n)) {
    kit.near(TRIM).box([x, 5.32, z - 0.38], [0.3, 0.55, 0.16]);
    kit.near("lampWarm").box([x, 4.55, -6.4], [0.3, 0.35, 0.3]);
  }
  kit.both("stoneGrey").box([0, 5.85, -6.2], [26.2, 0.3, 2.6]);
  cornice(kit, rect(0, -6.2, 26, 2.2), 5.62, 0.22, 0.36, TRIM);
  balustrade(
    kit,
    [
      [-13, -7.35],
      [13, -7.35],
    ],
    6,
    TRIM,
  );
  // The speaker's box in the middle, a cloth over it.
  kit.near("teal").box([0, 6.45, -7.6], [3, 1.2, 0.1]);
  kit.near("gold").box([0, 6.95, -7.67], [3.1, 0.1, 0.06]);
  kit.near("gold").facing(
    circle(0, 6.45, 0.35, 10).map(([a, b]): V3 => [a, b, -7.66]),
    [0, 0, -1],
  );
  door(kit, { at: [0, 0.9, -5] }, { wide: 2.6, high: 3.4, steps: 0, trim: TRIM, leaf: "wood" });
}

/** The clock tower: shaft, four dials, an open belfry, a copper cap and a golden ship of the state. */
function tower(kit: Kit): void {
  const [cx, , cz] = CLOCK;
  const shaft = rect(cx, cz, 6.4, 6.4);
  body(kit, shaft, 15, 26, "stone", "brickFrontPale");
  for (const face of faces(cx, cz, 6.4, 6.4)) {
    on(kit, face, (k) => {
      window(k, 0, 21.2, 1.8, 3.6, "arch", TRIM);
      for (const x of [-2.75, 2.75]) pilaster(k, x, 15.5, 25.4, 0.8, TRIM);
    });
  }
  cornice(kit, shaft, 25.6, 0.55, 0.8, TRIM);
  const stage = rect(cx, cz, 2 * STAGE, 2 * STAGE);
  kit.both("stone").walls(stage, { from: 26.4, to: 32, top: false });
  for (const face of faces(cx, cz, 2 * STAGE, 2 * STAGE))
    on(kit, face, (k) => {
      for (const x of [-2.65, 2.65]) pilaster(k, x, 26.4, 31.6, 0.55, TRIM);
    });
  for (const [at, yaw] of DIALS) dial(kit, at as V3, yaw, R, TRIM);
  kit.near("teal").walls(rect(cx, cz, 6.14, 6.14), { from: 31.5, to: 32, top: false });
  cornice(kit, stage, 32, 0.6, 0.7, TRIM);
  for (const [x, z] of rect(cx, cz, 6.2, 6.2)) urn(kit, [x, 32.7, z], 1.5, TRIM);
  // The belfry: eight columns, a bell behind them, a ring above.
  for (const [x, z] of circle(cx, cz, 2.2, 8, Math.PI / 8))
    kit.near(TRIM).lathe(
      [x, 32.7, z],
      [
        [0, 0.34],
        [0.3, 0.26],
        [3.1, 0.2],
        [3.3, 0.34],
        [3.6, 0.34],
      ],
      8,
    );
  kit.near("bronze").lathe(
    [cx, 33.6, cz],
    [
      [0, 1],
      [0.2, 0.9],
      [0.9, 0.6],
      [1.4, 0.5],
      [1.6, 0.05],
    ],
    12,
  );
  kit.near("black").bar([cx - 2, 35.3, cz], [cx + 2, 35.3, cz], 0.2);
  kit.far(TRIM).walls(rect(cx, cz, 2.4, 2.4), { from: 32.7, to: 36.3, top: false });
  kit.near(TRIM).lathe(
    [cx, 36.2, cz],
    [
      [0, 2.55],
      [0, 2.75],
      [0.5, 2.85],
      [0.55, 2.4],
    ],
    16,
  );
  kit.near("copper").lathe(
    [cx, 36.75, cz],
    [
      [0, 2.6],
      [0.7, 2.55],
      [1.6, 2.1],
      [2.4, 1.3],
      [2.8, 0.75],
      [3, 0.7],
    ],
    16,
  );
  kit.far("copper").lathe(
    [cx, 36.2, cz],
    [
      [0, 2.8],
      [1.8, 2.3],
      [3.4, 0.7],
      [5, 0.6],
      [6.4, 0.05],
    ],
    8,
  );
  for (const [x, z] of circle(cx, cz, 0.55, 6)) kit.near(TRIM).box([x, 40.4, z], [0.14, 1.5, 0.14]);
  kit.near("glassWarm").box([cx, 40.3, cz], [0.6, 1.2, 0.6]);
  kit.near("copper").lathe(
    [cx, 41.1, cz],
    [
      [0, 0.9],
      [0.5, 0.65],
      [1.4, 0.12],
    ],
    12,
  );
  kit.near("gold").lathe(
    [cx, 42.4, cz],
    [
      [0, 0.1],
      [0.25, 0.3],
      [0.5, 0.08],
      [1.4, 0.03],
    ],
    8,
  );
  kit.fine("gold").box([cx + 0.35, 43.65, cz], [0.7, 0.4, 0.05]);
}

/** Steps, lamps, flower beds, and the bay that is the mayor's. */
function forecourt(kit: Kit): void {
  for (const x of [-12.6, -5.6, 5.6, 12.6]) lampPost(kit, [x, 0, -11.5], 4);
  for (const x of [-9, 9]) {
    kit.near("stone").walls(rect(x, -14.5, 7, 3), { from: 0, to: 0.45, top: false });
    kit.near("hedge").flat(rect(x, -14.5, 6.6, 2.6), 0.42);
    for (let i = 0; i < 18; i++)
      kit
        .fine(i % 3 === 0 ? "white" : "red")
        .box([x - 2.8 + (i % 9) * 0.7, 0.55, -15 + Math.floor(i / 9)], [0.35, 0.3, 0.35]);
  }
  hedge(kit, [-23.2, -7], [-23.2, 19], 1.1);
  hedge(kit, [23.2, -7], [23.2, 19], 1.1);
  hedge(kit, [-22.5, 19.2], [22.5, 19.2], 1.1);
  for (let x = -6; x <= 6; x += 2)
    if (x !== 0)
      kit.near("stoneGrey").lathe(
        [x, 0, -16.8],
        [
          [0, 0.2],
          [0.55, 0.16],
          [0.62, 0.24],
          [0.8, 0.02],
        ],
        8,
      );
  // The mayor's bay: a crown on the board, and what the mayor drives.
  kit.near("steelDark").bar([20.3, 0, -12], [20.3, 1.8, -12], 0.09);
  kit.near("teal").box([20.3, 2.15, -12], [1.3, 0.9, 0.08]);
  kit.near("gold").plate(
    [
      [-0.42, -0.22],
      [0.42, -0.22],
      [0.45, 0.26],
      [0.2, 0.02],
      [0, 0.3],
      [-0.2, 0.02],
      [-0.45, 0.26],
    ],
    [],
    [20.3, 2.15, -12.06],
    [1, 0, 0],
    [0, 1, 0],
    0.04,
  );
  pennyFarthing(kit, [16.6, 0, -15.5]);
}

function pennyFarthing(kit: Kit, [x, y, z]: V3): void {
  const wheel = (cx: number, r: number): void => {
    const rim = Array.from({ length: 21 }, (_, i): V3 => {
      const a = (i / 20) * Math.PI * 2;
      return [x + cx + Math.cos(a) * r, y + r + Math.sin(a) * r, z];
    });
    kit.fine("lineDark").line(rim, 0.04, 0, 4);
    for (let i = 0; i < 8; i++)
      kit.fine("lineGrey").line([[x + cx, y + r, z], rim[Math.round(i * 2.5)]!], 0.012);
  };
  wheel(-0.25, 0.85);
  wheel(1.05, 0.26);
  kit.near("lineTeal").line(
    [
      [x - 0.25, y + 0.85, z],
      [x - 0.2, y + 1.9, z],
      [x + 0.35, y + 1.55, z],
      [x + 0.75, y + 0.9, z],
      [x + 1.05, y + 0.26, z],
    ],
    0.04,
  );
  kit.fine("lineGrey").line(
    [
      [x - 0.2, y + 1.9, z - 0.35],
      [x - 0.2, y + 1.9, z + 0.35],
    ],
    0.03,
  );
  kit.fine("rubber").box([x + 0.12, y + 1.83, z], [0.34, 0.09, 0.2]);
}

export const townModels: readonly Model[] = [townHall, ...artsModels, ...lawModels];
