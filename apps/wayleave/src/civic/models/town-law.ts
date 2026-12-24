/** The law and the market: eight columns and a blindfold that does not quite fit, and a hall of iron and glass. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, turned } from "../kit/model";
import { circle, column, door, figure, hedge, lampPost, rect } from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import {
  balustrade,
  bays,
  body,
  cornice,
  dentils,
  faces,
  mansard,
  on,
  pediment,
  pilaster,
  urn,
  window,
} from "./classic";
import { ball, chance, oval } from "./leisure";

const TRIM = "plasterWhite";

/** Height of the platform everything of the law stands on. */
const UP = 2.4;
/** Where Justice stands, and the pivot of her scales. */
const JUSTICE: V3 = [-17, 0, -13.5];
const SCALES: V3 = [-15.15, 6.35, -14.1];

const court: Model = {
  item: "court",
  high: 24,
  ground: "grass",
  yard: [{ kind: "paved", ring: rect(0, -13, 47, 14) }],
  trees: [
    [-20, 17],
    [-10, 17.5],
    [10, 17.5],
    [20, 17],
  ],
  build(kit) {
    podium(kit);
    cella(kit);
    for (const x of [-16.5, 16.5]) courtWing(kit, x);
    portico(kit);
    saucer(kit);
    justice(kit);
    queue(kit);
    for (const x of [-12.6, 12.6]) lampPost(kit, [x, 0, -15.6], 4.4);
    for (const x of [-23.2, 23.2]) hedge(kit, [x, -6], [x, 19], 1.1);
    hedge(kit, [-22.5, 19.2], [22.5, 19.2], 1.1);
  },
  moving: [
    // The scales never quite make up their mind.
    {
      build(kit) {
        const [x, y, z] = SCALES;
        kit.near("gold").bar([x - 1.3, y, z], [x + 1.3, y, z], 0.14, 0.14, true);
        for (const s of [-1.25, 1.25]) {
          for (const d of [-0.4, 0.4])
            kit.fine("lineYellow").line(
              [
                [x + s, y, z],
                [x + s + d, y - 1.15, z],
              ],
              0.018,
            );
          kit.near("gold").lathe(
            [x + s, y - 1.3, z],
            [
              [0, 0.05],
              [0.06, 0.36],
              [0.17, 0.5],
              [0.19, 0.01],
            ],
            10,
          );
        }
      },
      move: (m, now) =>
        turned(
          m,
          "z",
          0.17 * Math.sin(now.time * 0.8 + now.seed * 7) + 0.05 * Math.sin(now.time * 2.1),
          SCALES,
        ),
    },
  ],
  lamps: [
    { at: [-7, 4.6, -12.5], range: 20, color: [34, 26, 16] },
    { at: [7, 4.6, -12.5], range: 20, color: [34, 26, 16] },
    { at: [-17, 3, -17], range: 9, color: [20, 16, 11] },
  ],
};

function podium(kit: Kit): void {
  const back = rect(0, 4, 43, 20.4);
  kit.both("stoneGrey").walls(back, { from: 0, to: UP });
  cornice(kit, back, UP - 0.3, 0.25, 0.3, "stone");
  // The portico's own platform and the steps up to it.
  kit.near("stoneGrey").box([0, UP / 2, -8], [24.4, UP, 3.6], false);
  const n = 13;
  for (let i = 0; i < n; i++)
    kit
      .near("stoneGrey")
      .box([0, ((i + 0.5) * UP) / n, -9.8 - (n - i - 0.5) * 0.36], [22, UP / n, 0.36], false);
  kit.far("stoneGrey").facing(
    [
      [-11, 0, -14.5],
      [11, 0, -14.5],
      [11, UP, -9.8],
      [-11, UP, -9.8],
    ],
    [0, 1, -1],
  );
  // Cheeks beside the steps, a lamp of bronze on each.
  for (const x of [-11.7, 11.7]) {
    kit.near("stone").box([x, 1.1, -11.7], [1.4, 2.2, 3.8], false);
    kit.near(TRIM).box([x, 2.3, -11.7], [1.7, 0.2, 4.1]);
    kit.near("bronze").lathe(
      [x, 2.4, -12.8],
      [
        [0, 0.4],
        [0.2, 0.12],
        [1.2, 0.09],
        [1.35, 0.3],
      ],
      8,
    );
    kit.near("lampWarm").lathe(
      [x, 3.75, -12.8],
      [
        [0, 0.2],
        [0.3, 0.3],
        [0.55, 0.02],
      ],
      8,
    );
  }
}

/** The court room's tall house behind the columns. */
function cella(kit: Kit): void {
  const all = rect(0, 4, 23, 18);
  body(kit, all, UP, 14.4, "stone", "brickFrontPale");
  const [front, back] = faces(0, 4, 23, 18);
  on(kit, front, (k) => {
    for (const x of [-9, -6, 6, 9]) {
      window(k, x, 4.2, 1.5, 3, "gable", TRIM);
      window(k, x, 9, 1.5, 2.8, "arch", TRIM);
    }
    for (const x of [-3, 3]) window(k, x, 9, 1.5, 2.8, "arch", TRIM);
  });
  door(kit, { at: [0, UP, -5] }, { wide: 3, high: 4.6, steps: 0, trim: TRIM, leaf: "wood" });
  on(kit, back, (k) => {
    for (const x of bays(22, 5)) window(k, x, 5, 1.8, 7, "arch", TRIM);
    for (let i = 0; i <= 5; i++) pilaster(k, (i / 5 - 0.5) * 22, UP, 13.4, 0.8, TRIM);
  });
  kit.near("teal").walls(rect(0, 4, 23.14, 18.14), { from: 12.9, to: 13.6, top: false });
  cornice(kit, all, 13.7, 0.7, 0.8, TRIM);
  dentils(kit, back, 13.7, 1.1, TRIM);
  mansard(kit, [0, 4.4, 23, 17], 14.5, 2, 3, "slate", "copper");
}

function courtWing(kit: Kit, x: number): void {
  const out = rect(x, 4, 9, 15);
  body(kit, out, UP, 11.6, "stone", "brickFrontPale");
  const [front, back, left, right] = faces(x, 4, 9, 15);
  const outer = x < 0 ? left : right;
  for (const face of [front, back, outer]) {
    const n = face === outer ? 4 : 2;
    on(kit, face, (k) => {
      for (const u of bays(face.long - 0.6, n)) {
        window(k, u, 3.5, 1.5, 2.9, "arch", TRIM);
        window(k, u, 7.6, 1.5, 2.4, "gable", TRIM);
      }
      for (let i = 0; i <= n; i++)
        pilaster(k, (i / n - 0.5) * (face.long - 0.8), UP, 10.7, 0.65, TRIM);
    });
    dentils(kit, face, 11, 1.1, TRIM);
  }
  kit.near("teal").walls(rect(x, 4, 9.14, 15.14), { from: 10.4, to: 11, top: false });
  cornice(kit, out, 11, 0.55, 0.7, TRIM);
  kit.both("zinc").flat(out, 11.75);
  const [a, b] = [x - 4.4, x + 4.4];
  balustrade(
    kit,
    [
      [a, -3.4],
      [b, -3.4],
      [b, 11.4],
      [a, 11.4],
      [a, -3.4],
    ],
    11.7,
    TRIM,
  );
  for (const [u, v] of [
    [a, -3.4],
    [b, -3.4],
  ] as const)
    urn(kit, [u, 12.8, v], 1.4, TRIM);
}

/** Eight columns, their beam, and the gable. */
function portico(kit: Kit): void {
  const xs = Array.from({ length: 8 }, (_, i) => (i - 3.5) * 3.05);
  for (const x of xs) column(kit, [x, UP, -8.6], 10.2, 0.62, TRIM);
  for (const x of [xs[0]!, xs[7]!]) column(kit, [x, UP, -5.9], 10.2, 0.55, TRIM);
  kit.both("stone").box([0, 13.25, -7.2], [23.4, 1.3, 4.4]);
  kit.near("teal").box([0, 12.75, -9.43], [23.4, 0.2, 0.08]);
  cornice(kit, rect(0, -7.2, 23.4, 4.4), 13.9, 0.45, 0.45, TRIM);
  dentils(kit, { at: [0, 0, -9.4], yaw: 0, long: 23.2 }, 13.9, 0.85, TRIM);
  pediment(kit, [0, 14.35, -9.3], 23.4, 4.6, 7, { trim: TRIM, roof: "copper" });
  sign(kit.near("sign"), "court", [0, 13.25, -9.45], 4.4, 1);
  // In the gable: a balance, and two who bow to it.
  const z = -9.12;
  kit.near("gold").box([0, 16.3, z], [0.22, 2.6, 0.12]);
  kit.near("gold").box([0, 17.3, z], [4.4, 0.18, 0.12]);
  for (const x of [-2, 2]) {
    kit.near("gold").facing(
      [
        [x - 0.7, 16.2, z - 0.02],
        [x, 17.25, z - 0.02],
        [x + 0.7, 16.2, z - 0.02],
      ],
      [0, 0, -1],
    );
    const s = Math.sign(x);
    kit.near("gold").bar([s * 7, 14.9, z], [s * 4.2, 15.5, z], 0.14, 0.7, true);
    ball(kit.near("gold"), [s * 3.8, 15.9, z], [0.4, 0.4, 0.14], 8, 3);
  }
  urn(kit, [0, 19.2, -9.3], 2, "gold");
  for (const x of [-11.9, 11.9]) urn(kit, [x, 14.7, -9.3], 1.7, "gold");
}

/** The low dome that sits behind it all. */
function saucer(kit: Kit): void {
  const at: V3 = [0, 14.4, 5.5];
  kit.both("stone").walls(circle(0, 5.5, 6.4, 12), { from: 14.4, to: 18.4, top: false });
  for (const [x, z] of circle(0, 5.5, 6.55, 16))
    kit.near(TRIM).box([x, 17.1, z], [0.45, 2.4, 0.45]);
  for (const [x, z] of circle(0, 5.5, 6.4, 16, Math.PI / 16))
    kit.near("glassWarm").box([x, 17.3, z], [0.7, 1.3, 0.7]);
  kit.near(TRIM).lathe(
    at,
    [
      [4, 6.4],
      [4, 7.1],
      [4.5, 7.2],
      [4.55, 6.2],
    ],
    24,
  );
  kit.near("copper").lathe(
    at,
    [
      [4.5, 6.3],
      [5.6, 5.8],
      [6.8, 4.4],
      [7.6, 2.4],
      [7.9, 0.8],
    ],
    24,
  );
  kit.far("copper").lathe(
    at,
    [
      [4, 6.6],
      [6.6, 4.6],
      [8, 0.1],
    ],
    8,
  );
  kit.near(TRIM).lathe(
    at,
    [
      [7.85, 1],
      [8.7, 0.9],
      [8.8, 1.1],
      [9.3, 0.4],
    ],
    10,
  );
  kit.near("gold").lathe(
    at,
    [
      [9.3, 0.15],
      [9.7, 0.35],
      [10.1, 0.02],
    ],
    8,
  );
}

/** Justice in bronze. The blindfold has slipped up on one side. */
function justice(kit: Kit): void {
  const [x, , z] = JUSTICE;
  kit.near("stone").box([x, 1, z], [2.8, 2, 2.8], false);
  kit.near(TRIM).box([x, 2.1, z], [3.2, 0.24, 3.2]);
  kit.near("teal").box([x, 1.55, z - 1.42], [2.2, 0.35, 0.06]);
  kit.far("stone").walls(rect(x, z, 2.8, 2.8), { from: 0, to: 2.2 });
  const bronze = kit.near("copper");
  bronze.lathe(
    [x, 2.2, z],
    [
      [0, 1.05],
      [0.9, 0.75],
      [2, 0.45],
      [2.7, 0.62],
      [3.1, 0.55],
      [3.25, 0.18],
      [3.5, 0.18],
    ],
    10,
  );
  kit.far("copper").walls(rect(x, z, 1.1, 1.1), { from: 2.2, to: 6.4 });
  ball(bronze, [x, 6.15, z], [0.48, 0.55, 0.48], 12, 6);
  ball(bronze, [x, 6.45, z + 0.22], [0.52, 0.4, 0.45], 10, 4);
  // The arm that holds the scales out, and the one that leans on the sword.
  bronze.pipe(
    [
      [x + 0.45, 5.1, z],
      [x + 1.1, 5.4, z - 0.35],
      [SCALES[0], SCALES[1] - 0.05, SCALES[2]],
    ],
    0.16,
    7,
  );
  bronze.pipe(
    [
      [x - 0.45, 5.1, z],
      [x - 1, 4.4, z - 0.25],
      [x - 0.95, 3.8, z - 0.6],
    ],
    0.16,
    7,
  );
  kit.near("chrome").bar([x - 0.95, 2.3, z - 0.75], [x - 0.95, 3.8, z - 0.65], 0.16, 0.06, true);
  kit.near("gold").box([x - 0.95, 3.8, z - 0.65], [0.6, 0.1, 0.14]);
  // The cloth, askew.
  const cloth = Array.from({ length: 9 }, (_, i): V3 => {
    const a = Math.PI * (1.05 + (i / 8) * 0.9);
    const t = i / 8;
    return [x + Math.cos(a) * 0.53, 6.1 + t * t * 0.34, z + Math.sin(a) * 0.53];
  });
  kit.near("white").bars(cloth, 0.08, 0.22);
  kit.fine("white").bar(cloth[0]!, [x - 0.8, 5.6, z + 0.1], 0.04, 0.16, true);
  // And the eye that was not supposed to see.
  kit.near("white").box([x + 0.2, 6.13, z - 0.47], [0.2, 0.14, 0.06]);
  kit.near("black").box([x + 0.23, 6.13, z - 0.515], [0.08, 0.09, 0.04]);
  kit.near("black").box([x - 0.19, 5.93, z - 0.46], [0.18, 0.03, 0.04]);
}

/** All waiting for the same judge. */
function queue(kit: Kit): void {
  const line: readonly [number, number, StuffName, StuffName][] = [
    [10.6, -15.7, "red", "black"],
    [11.9, -16.2, "blue", "black"],
    [13.4, -16.5, "yellow", "blue"],
    [16.6, -16.7, "green", "black"],
    [18, -16.6, "black", "black"],
  ];
  for (const [x, z, coat, legs] of line) figure(kit, { at: [x, 0, z], yaw: 1.3 }, coat, legs);
  goat(kit, [15, 0, -16.7]);
}

function goat(kit: Kit, [x, , z]: V3): void {
  const s = kit.near("plaster");
  ball(s, [x, 0.75, z], [0.6, 0.34, 0.3], 10, 4);
  s.bar([x - 0.4, 0.85, z], [x - 0.68, 1.22, z], 0.2, 0.2);
  ball(s, [x - 0.76, 1.28, z], [0.24, 0.17, 0.16], 8, 4);
  s.box([x - 0.98, 1.22, z], [0.22, 0.15, 0.17]);
  for (const side of [-1, 1]) {
    for (const u of [-0.34, 0.34])
      kit.fine("woodGrey").box([x + u, 0.27, z + side * 0.17], [0.1, 0.55, 0.1], false);
    kit
      .near("woodGrey")
      .bar([x - 0.74, 1.4, z + side * 0.08], [x - 0.52, 1.66, z + side * 0.18], 0.07, 0.07, true);
    s.box([x - 0.68, 1.3, z + side * 0.24], [0.1, 0.06, 0.2]);
    kit.fine("black").box([x - 0.86, 1.33, z + side * 0.15], [0.05, 0.05, 0.03]);
  }
  s.bar([x - 0.92, 1.12, z], [x - 0.9, 0.9, z], 0.07, 0.07, true);
  s.bar([x + 0.54, 0.92, z], [x + 0.74, 1.15, z], 0.08, 0.08, true);
}

// The market hall: half width of the nave, where its vault springs and how far it rises; its front and back.
const NAVE = 9;
const SPRING = 8.6;
const RISE = 5.2;
const [Z0, Z1] = [-10.5, 13.5];
const SIDE = 18.5;
/** The weather cock's foot, and the middle of the scale's face. */
const COCK: V3 = [0, 17.1, 1.5];
const SCALE: V3 = [7.6, 2.55, -13.6];
/** A point of the vault: `t` 0..1 from -x to +x, `out` further from its middle. */
const vault = (t: number, out = 0): [number, number] => {
  const a = Math.PI * (1 - t);
  return [Math.cos(a) * (NAVE + out), SPRING + Math.sin(a) * (RISE + out)];
};

const marketHall: Model = {
  item: "market-hall",
  high: 18.5,
  ground: "paved",
  trees: [
    [-21.5, 12],
    [21.5, 12],
    [-21.5, 2],
    [21.5, 2],
  ],
  build(kit) {
    nave(kit);
    for (const s of [-1, 1]) aisle(kit, s);
    gable(kit, Z0, true);
    gable(kit, Z1, false);
    stalls(kit);
    fishSign(kit);
    cat(kit);
    delivery(kit);
    scaleStand(kit);
    for (const x of [-20.5, -4.6, 4.6, 20.5]) lampPost(kit, [x, 0, -14.6], 4);
  },
  moving: [
    // The cock on the lantern looks into the wind.
    {
      build(kit) {
        const [x, y, z] = COCK;
        const g = kit.near("gold");
        g.bar([x, y, z - 1], [x, y, z + 0.9], 0.07, 0.07, true);
        const shape: P2[] = [
          [-0.75, 0.2],
          [-0.5, 0.75],
          [-0.3, 0.55],
          [0.15, 0.5],
          [0.45, 1.05],
          [0.85, 1.15],
          [0.6, 0.75],
          [0.75, 0.25],
          [0.2, 0.1],
          [-0.3, 0.1],
        ];
        g.plate(shape, [], [x, y, z], [0, 0, -1], [0, 1, 0], 0.06);
      },
      move: (m, now) =>
        turned(m, "y", now.windTurn + 0.14 * Math.sin(now.time * 1.7 + now.seed * 9), COCK),
    },
    // Somebody keeps putting melons on and taking them off.
    {
      build(kit) {
        const [x, y, z] = SCALE;
        kit.near("black").facing(
          [
            [x - 0.06, y - 0.12, z - 0.14],
            [x + 0.06, y - 0.12, z - 0.14],
            [x, y + 0.66, z - 0.14],
          ],
          [0, 0, -1],
        );
      },
      move: (m, now) => {
        const load = Math.sin(now.time * 0.7 + now.seed * 5);
        turned(m, "z", 0.9 * Math.tanh(load * 3) + 0.06 * Math.sin(now.time * 9), SCALE);
      },
    },
    // The cat's tail.
    {
      build(kit) {
        kit.near("black").pipe(
          [
            [3.3, 0.12, -14.75],
            [3.75, 0.12, -14.85],
            [4.05, 0.14, -15.2],
            [3.95, 0.3, -15.45],
          ],
          0.08,
          5,
        );
      },
      move: (m, now) =>
        turned(m, "y", 0.5 * Math.sin(now.time * 2.2 + now.seed * 4), [3.3, 0, -14.75]),
    },
  ],
  lamps: [
    { at: [0, 5.5, -7], range: 16, color: [36, 26, 14] },
    { at: [0, 5.5, 5], range: 18, color: [36, 26, 14] },
    { at: [-13, 3.6, -11.5], range: 11, color: [26, 18, 10] },
    { at: [13, 3.6, -11.5], range: 11, color: [26, 18, 10] },
  ],
};

/** Iron posts, a vault of zinc with a glazed crown, and a lantern along the ridge. */
function nave(kit: Kit): void {
  const long = Z1 - Z0;
  const n = 8;
  const strip = (stuff: ReturnType<Kit["near"]>, a: number, b: number, out = 0): void => {
    const [[x0, y0], [x1, y1]] = [vault(a, out), vault(b, out)];
    const points: V3[] = [
      [x0, y0, Z0],
      [x1, y1, Z0],
      [x1, y1, Z1],
      [x0, y0, Z1],
    ];
    stuff.facing(points, [x0 + x1, y0 + y1 - 2 * SPRING, 0]);
  };
  for (let i = 0; i < 16; i++) {
    const glazed = i === 3 || i === 4 || i === 11 || i === 12;
    strip(kit.near(glazed ? "clear" : i < 3 || i > 12 ? "copper" : "zinc"), i / 16, (i + 1) / 16);
  }
  for (let i = 0; i < 6; i++) strip(kit.far("zinc"), i / 6, (i + 1) / 6);
  // Ribs over the roof, one above every pair of posts.
  for (let k = 0; k <= n; k++) {
    const z = Z0 + (k / n) * long;
    const rib = Array.from({ length: 13 }, (_, i): V3 => [...vault(i / 12, 0.08), z]);
    kit.near("teal").bars(rib, 0.22, 0.18);
    for (const s of [-1, 1]) {
      kit.near("teal").box([s * NAVE, SPRING / 2, z], [0.34, SPRING, 0.34], false);
      // Brackets that make an arch of each bay.
      for (const d of [-1, 1])
        if (z + d * 1.4 > Z0 && z + d * 1.4 < Z1)
          kit.fine("lineTeal").line(
            [
              [s * NAVE, SPRING - 1.6, z],
              [s * NAVE, SPRING - 0.7, z + d * 0.4],
              [s * NAVE, SPRING - 0.15, z + d * 1.4],
            ],
            0.07,
          );
    }
  }
  for (const s of [-1, 1]) {
    kit.both("teal").box([s * (NAVE + 0.05), SPRING, (Z0 + Z1) / 2], [0.4, 0.45, long]);
    // The high windows above the aisles' roofs.
    kit.near("glassWarm").box([s * (NAVE - 0.06), 8.05, (Z0 + Z1) / 2], [0.06, 0.9, long - 0.4]);
  }
  // The lantern.
  const [mid, lo] = [1.5, SPRING + RISE - 0.3];
  kit.near("glassWarm").box([0, lo + 0.8, mid], [3, 1.2, 15], false);
  for (let z = -6; z <= 9; z += 2.5)
    for (const x of [-1.55, 1.55]) kit.near("teal").box([x, lo + 0.8, z], [0.2, 1.4, 0.2]);
  kit.far("teal").walls(rect(0, mid, 3.2, 15.2), { from: lo, to: lo + 1.5, top: false });
  for (const s of [-1, 1])
    kit.both("copper").facing(
      [
        [s * 2, lo + 1.45, mid - 8],
        [0, lo + 2.5, mid - 8],
        [0, lo + 2.5, mid + 8],
        [s * 2, lo + 1.45, mid + 8],
      ],
      [s, 2, 0],
    );
  for (const z of [mid - 7.95, mid + 7.95])
    kit.near("teal").facing(
      [
        [-2, lo + 1.45, z],
        [2, lo + 1.45, z],
        [0, lo + 2.5, z],
      ],
      [0, 0, z - mid],
    );
  kit.near("lineDark").line(
    [
      [0, lo + 2.4, mid],
      [0, COCK[1], mid],
    ],
    0.06,
  );
  ball(kit.near("gold"), [0, COCK[1] - 0.25, mid], [0.22, 0.22, 0.22], 8, 4);
  kit.near("concrete").flat(rect(0, (Z0 + Z1) / 2, 2 * SIDE, long), 0.05);
}

/** A side hall under a lean-to roof: brick below, iron arches and glass above. */
function aisle(kit: Kit, s: number): void {
  const long = Z1 - Z0;
  const x = s * SIDE;
  const mid = (Z0 + Z1) / 2;
  kit.near("brick").box([x, 0.65, mid], [0.45, 1.3, long], false);
  kit.near("stone").box([x, 1.36, mid], [0.6, 0.14, long]);
  kit.far("brick").walls(rect(x, mid, 0.45, long), { from: 0, to: 1.3, top: false });
  kit.far("glass").walls(rect(x, mid, 0.2, long), { from: 1.3, to: 5.2, top: false });
  const face = { at: [x, 0, mid] as V3, yaw: -s * (Math.PI / 2), long };
  on(kit, face, (k) => {
    for (const u of bays(long, 8)) {
      const hole = arch(u, 1.45, 2.55, 3.8, 5.05, 5);
      k.near("clear").facing(
        hole.map(([a, b]): V3 => [a, b, 0]),
        [0, 0, -1],
      );
      k.near("teal").bars(
        hole.slice(1, -1).map(([a, b]): V3 => [a, b, -0.05]),
        0.14,
        0.14,
      );
      k.fine("teal").box([u, 3, -0.02], [0.08, 3.1, 0.08]);
    }
    for (let i = 0; i <= 8; i++)
      k.near("teal").box([(i / 8 - 0.5) * long, 3.2, -0.05], [0.3, 3.9, 0.34]);
  });
  kit.both("teal").box([x, 5.35, mid], [0.55, 0.5, long + 0.3]);
  const points: V3[] = [
    [s * (SIDE + 0.6), 5.5, Z0 - 0.3],
    [s * NAVE, 7.6, Z0 - 0.3],
    [s * NAVE, 7.6, Z1 + 0.3],
    [s * (SIDE + 0.6), 5.5, Z1 + 0.3],
  ];
  kit.both("zinc").facing(points, [s * 0.2, 1, 0]);
  for (let k = 0; k <= 8; k++) {
    const z = Z0 + (k / 8) * long;
    kit.near("teal").bar([s * (SIDE + 0.55), 5.58, z], [s * NAVE, 7.68, z], 0.14, 0.12);
    if (k < 8 && k % 2 === 1)
      kit.near("clear").facing(
        [
          [s * 16, 6.12, z + 0.6],
          [s * 11.5, 7.12, z + 0.6],
          [s * 11.5, 7.12, z + 2.4],
          [s * 16, 6.12, z + 2.4],
        ],
        [s * 0.2, 1, 0],
      );
  }
  // The ends of the aisle: brick, one wide arch, a stepped head.
  for (const [z, look] of [
    [Z0, -1],
    [Z1, 1],
  ] as const) {
    const at = s * ((SIDE + NAVE) / 2);
    const w = SIDE - NAVE;
    const hole = arch(0, 0.02, 5.6, 2.7, 5, 6);
    const head: P2[] = [
      [-w / 2, 0],
      ...hole.toReversed(),
      [w / 2, 0],
      [w / 2, s > 0 ? 5.7 : 7.6],
      [-w / 2, s > 0 ? 7.6 : 5.7],
    ];
    kit.near("brick").plate(head, [], [at, 0, z], [1, 0, 0], [0, 1, 0], 0.4);
    kit.far("brick").facing(
      [
        [at - w / 2, 0, z],
        [at + w / 2, 0, z],
        [at + w / 2, s > 0 ? 5.7 : 7.6, z],
        [at - w / 2, s > 0 ? 7.6 : 5.7, z],
      ],
      [0, 0, look],
    );
    kit.near("stone").bars(
      hole.slice(1, -1).map(([a, b]): V3 => [at + a, b, z + look * 0.22]),
      0.34,
      0.2,
    );
    kit
      .near("stone")
      .bar([at - w / 2, head.at(-1)![1], z], [at + w / 2, head.at(-2)![1], z], 0.6, 0.22);
    kit.near("teal").box([at, 5.45, z + look * 0.22], [1.6, 0.4, 0.06]);
    for (const u of [-w / 2, w / 2]) {
      kit.near("brick").box([at + u, 3, z], [0.8, 6, 0.8], false);
      urn(kit, [at + u, 6, z], 1.2, "stone");
    }
  }
}

/** An end of the nave: a great arched window in iron over an open way in. */
function gable(kit: Kit, z: number, front: boolean): void {
  const look = front ? -1 : 1;
  const outline = Array.from({ length: 17 }, (_, i) => vault(i / 16));
  const glass: V3[] = [[-NAVE, 5, z], ...outline.map(([x, y]): V3 => [x, y, z]), [NAVE, 5, z]];
  kit.near("clear").facing(glass, [0, 0, look]);
  kit.far("zinc").facing(glass, [0, 0, look]);
  const iron = kit.near("teal");
  iron.bars(
    outline.map(([x, y]): V3 => [x, y + 0.05, z]),
    0.5,
    0.34,
  );
  iron.bars(
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = Math.PI * (1 - i / 12);
      return [Math.cos(a) * NAVE * 0.52, SPRING - 1.4 + Math.sin(a) * (RISE * 0.62), z];
    }),
    0.2,
    0.2,
  );
  for (let i = 1; i < 8; i++) {
    const [x, y] = vault(i / 8);
    iron.bar([x * 0.2, SPRING - 1.4 + (i % 8 ? 0.6 : 0), z], [x, y, z], 0.14, 0.14);
  }
  kit.both("teal").box([0, 5, z], [2 * NAVE + 0.4, 0.55, 0.6]);
  for (const x of [-6, -3, 0, 3, 6]) iron.box([x, 6.4, z], [0.18, 2.4, 0.18]);
  iron.box([0, SPRING - 1.2, z], [2 * NAVE, 0.24, 0.2]);
  for (const x of [-4.4, 4.4]) iron.box([x, 2.4, z], [0.28, 4.8, 0.28], false);
  // Brick towers hold the arch at both sides.
  for (const s of [-1, 1]) {
    const x = s * (NAVE + 0.1);
    kit.near("brick").box([x, 5.2, z], [1.5, 10.4, 1.3], false);
    kit.far("brick").walls(rect(x, z, 1.5, 1.3), { from: 0, to: 10.4, top: false });
    for (const y of [1.3, 5, 8.6]) kit.near("stone").box([x, y, z], [1.75, 0.3, 1.55]);
    kit.near("teal").box([x, 9.5, z], [1.6, 0.5, 1.4]);
    kit.near("stone").box([x, 10.55, z], [1.9, 0.35, 1.7]);
    kit.far("copper").lathe(
      [x, 10.7, z],
      [
        [0, 0.95],
        [2.3, 0.04],
      ],
      5,
    );
    kit.near("copper").lathe(
      [x, 10.7, z],
      [
        [0, 0.95],
        [0.5, 0.85],
        [1.3, 0.4],
        [2.3, 0.04],
      ],
      8,
    );
    urn(kit, [x, 12.9, z], 0.8, "gold");
  }
}

/** A stall: table, two posts, a striped awning, crates heaped with what is in season. */
function stall(kit: Kit, at: V3, yaw: number, stripe: StuffName, seed: number): void {
  kit.at(at, yaw, (k) => {
    k.near("wood").box([0, 0.45, 0], [2.8, 0.9, 1.3], false);
    for (const x of [-1.35, 1.35])
      for (const z of [-0.6, 0.6])
        k.fine("steelDark").box([x, 1.3, z], [0.07, 2.6 - z * 0.5, 0.07], false);
    for (let i = 0; i < 6; i++) {
      const x = -1.5 + i * 0.5;
      const stuff = i % 2 ? "white" : stripe;
      k.near(stuff).facing(
        [
          [x, 2.25, -1.05],
          [x + 0.5, 2.25, -1.05],
          [x + 0.5, 2.85, 0.65],
          [x, 2.85, 0.65],
        ],
        [0, 1, -0.4],
      );
      k.fine(stuff).facing(
        [
          [x, 2.02, -1.05],
          [x + 0.5, 2.02, -1.05],
          [x + 0.5, 2.25, -1.05],
          [x, 2.25, -1.05],
        ],
        [0, 0, -1],
      );
    }
    const goods = ["red", "orange", "green", "yellow", "red", "green"] as const;
    for (let i = 0; i < 4; i++) {
      const x = -1.02 + i * 0.68;
      const what = goods[Math.floor(chance(seed + i, 3) * goods.length)]!;
      k.fine("woodGrey").box([x, 1, -0.2], [0.6, 0.2, 0.8]);
      ball(k.fine(what), [x, 1.1, -0.2], [0.27, 0.22, 0.36], 6, 2, 0);
    }
  });
}

function stalls(kit: Kit): void {
  const colours = ["red", "blue", "green", "teal", "orange"] as const;
  let k = 0;
  for (const z of [-6, -0.8, 4.4, 9.6])
    for (const [x, yaw] of [
      [-6.2, -Math.PI / 2],
      [6.2, Math.PI / 2],
    ] as const)
      stall(kit, [x, 0, z], yaw, colours[k++ % 5]!, k);
  for (const x of [-16.4, -12, 12, 16.4]) stall(kit, [x, 0, -13.2], 0, colours[k++ % 5]!, k);
  for (const [x, z, coat] of [
    [-2, -8, "red"],
    [1.6, -3, "blue"],
    [-1, 4, "green"],
    [-14.2, -15, "yellow"],
    [10, -15.2, "black"],
  ] as const)
    figure(kit, { at: [x, 0, z], yaw: chance(x, z) * 6 }, coat);
}

/** Over the door: a fish of quality, with a monocle, and the name. */
function fishSign(kit: Kit): void {
  const z = Z0 - 0.55;
  kit.near("steelDark").box([0, 4.3, z + 0.2], [8.4, 0.16, 0.3]);
  kit.near("teal").box([0, 4.95, z + 0.05], [6.6, 1.5, 0.16]);
  sign(kit.near("sign"), "market-hall", [0, 4.95, z - 0.05], 6, 1.4);
  const y = 7.1;
  const fish = oval(0, 0, 2.4, 1.15, 18);
  kit.near("chrome").plate(fish, [], [-0.4, y, z], [1, 0, 0], [0, 1, 0], 0.34);
  kit.near("chrome").plate(
    [
      [0, 0],
      [1.4, 1.1],
      [1.05, 0],
      [1.4, -1.1],
    ],
    [],
    [1.75, y, z],
    [1, 0, 0],
    [0, 1, 0],
    0.26,
  );
  kit.near("blue").plate(
    [
      [-0.9, 0],
      [0.9, 0],
      [0.5, 0.75],
    ],
    [],
    [0, y + 1.05, z],
    [1, 0, 0],
    [0, 1, 0],
    0.18,
  );
  for (const x of [-0.6, 0.1, 0.8])
    kit.fine("lineTeal").line(
      [
        [x, y + 0.55, z - 0.19],
        [x + 0.3, y, z - 0.19],
        [x, y - 0.55, z - 0.19],
      ],
      0.035,
    );
  const disc = (x: number, v: number, r: number, stuff: StuffName, out: number): void =>
    kit.near(stuff).facing(
      circle(x, v, r, 12).map(([a, b]): V3 => [a, b, z - out]),
      [0, 0, -1],
    );
  disc(-1.8, y + 0.3, 0.34, "white", 0.19);
  disc(-1.87, y + 0.33, 0.14, "black", 0.2);
  kit.near("lineYellow").line(
    circle(-1.8, y + 0.3, 0.5, 16)
      .concat([[-1.3, y + 0.3]])
      .map(([a, b]): V3 => [a, b, z - 0.26]),
    0.07,
  );
  kit.fine("lineYellow").line(
    [
      [-1.8, y - 0.2, z - 0.26],
      [-1.5, y - 0.9, z - 0.3],
      [-0.9, y - 1.3, z - 0.2],
    ],
    0.02,
  );
  // A mouth that disapproves.
  kit.near("black").bar([-2.75, y - 0.3, z - 0.2], [-2.05, y - 0.15, z - 0.2], 0.05, 0.07, true);
}

/** A black cat who has been looking at that fish all morning. */
function cat(kit: Kit): void {
  const s = kit.near("black");
  const [x, z] = [3, -14.8];
  ball(s, [x, 0.38, z], [0.28, 0.4, 0.34], 10, 5);
  ball(s, [x - 0.06, 0.92, z + 0.04], [0.23, 0.21, 0.2], 10, 5);
  for (const u of [-0.2, 0.08])
    s.facing(
      [
        [x + u - 0.02, 1.06, z + 0.03],
        [x + u + 0.15, 1.06, z + 0.03],
        [x + u + 0.03, 1.33, z + 0.03],
      ],
      [0, 0, -1],
    );
  for (const u of [-0.12, 0.1]) s.box([x + u, 0.16, z + 0.3], [0.12, 0.32, 0.14]);
  // Its eyes are turned up and back to the door.
  for (const u of [-0.15, 0.02]) kit.fine("yellow").box([x + u, 1.0, z + 0.22], [0.07, 0.07, 0.05]);
}

function delivery(kit: Kit): void {
  for (const [x, z, yaw, load] of [
    [-7.5, -13.6, 0.5, "orange"],
    [20.8, -7, 0, "green"],
  ] as const)
    kit.at([x, 0, z], yaw, (k) => {
      k.near("teal").box([0, 0.75, 0], [1.3, 0.12, 2], false);
      for (const u of [-0.65, 0.65]) {
        k.near("wood").box([u, 0.95, 0], [0.07, 0.3, 2]);
        const rim = Array.from({ length: 11 }, (_, i): V3 => {
          const a = (i / 10) * Math.PI * 2;
          return [u * 1.15, 0.5 + Math.sin(a) * 0.45, 0.2 + Math.cos(a) * 0.45];
        });
        k.near("lineDark").line(rim, 0.05);
        for (let i = 0; i < 5; i++) k.fine("lineGrey").line([rim[i]!, rim[i + 5]!], 0.02);
        k.fine("wood").bar([u * 0.7, 0.75, -1], [u * 0.7, 0.9, -2], 0.07);
      }
      for (let i = 0; i < 5; i++)
        ball(k.fine(load), [(i % 2) * 0.55 - 0.27, 1.08, -0.6 + i * 0.3], [0.3, 0.28, 0.3], 7, 3);
    });
  for (const [x, z] of [
    [20.6, -9.4],
    [21.6, -8.8],
    [-20.8, -9],
  ] as const) {
    kit.near("wood").lathe(
      [x, 0, z],
      [
        [0, 0.35],
        [0.5, 0.46],
        [1, 0.35],
        [1.02, 0.01],
      ],
      9,
    );
  }
}

/** The public scale by the door. */
function scaleStand(kit: Kit): void {
  const [x, y, z] = SCALE;
  kit.near("steelRed").box([x, 0.55, z], [0.5, 1.1, 0.4], false);
  kit.near("steelRed").box([x, 1.45, z], [0.22, 0.7, 0.22], false);
  const face = circle(x, y, 0.85, 16);
  kit.near("steelRed").plate(face, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 0.22);
  kit.near("white").facing(
    circle(x, y, 0.72, 16).map(([a, b]): V3 => [a, b, z - 0.12]),
    [0, 0, -1],
  );
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (-0.15 + (i / 8) * 1.3);
    kit
      .fine("black")
      .box([x + Math.cos(a) * 0.6, y + Math.sin(a) * 0.6, z - 0.13], [0.06, 0.06, 0.02]);
  }
  kit.near("chrome").lathe(
    [x, 3.5, z],
    [
      [0, 0.1],
      [0.1, 0.6],
      [0.22, 0.72],
      [0.24, 0.01],
    ],
    12,
  );
  for (const [u, w] of [
    [-0.25, 0.05],
    [0.28, -0.1],
  ] as const)
    ball(kit.fine("green"), [x + u, 3.95, z + w], [0.3, 0.28, 0.3], 8, 4);
}

export const lawModels: readonly Model[] = [court, marketHall];
