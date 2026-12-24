/** The sewage works: four round basins with turning bridges, two eggs in which the rest ferments, and nobody has time to sit down. */
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import {
  bench,
  bush,
  circle,
  door,
  figure,
  hedge,
  lampPost,
  pitched,
  railing,
  rect,
  ring,
  vehicle,
} from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { ball, chance, flowers, parasol } from "./leisure";
import { archWindow } from "./power-parts";

/** Turned around a vertical, every step of the profile with edges of its own. */
function turn(shape: Shape, at: V3, profile: readonly P2[], sides: number): void {
  for (let i = 1; i < profile.length; i++) shape.lathe(at, [profile[i - 1]!, profile[i]!], sides);
}

const R = 6.2;
/** The round basins: x, z, what is in them, how fast the bridge goes. */
const ROUNDS = [
  [-24, -10.4, "waterFoul", 0.11],
  [-9.8, -10.4, "waterFoul", 0.14],
  [-24, 8.8, "water", 0.09],
  [-9.8, 8.8, "water", 0.12],
] as const;
/** The long basins with air in them: middle of each along z. */
const LONG = [-6.6, 1.6] as const;
const [LX0, LX1, LW] = [1.5, 29.5, 6.2];
/** The two eggs. */
const EGGS = [6.6, 19.8] as const;
const [EGG_Z, TOWER_X] = [13, 13.2];

export const sewageWorks: Model = {
  item: "sewage-works",
  high: 25.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(13.5, -15.2, 36, 8) },
    { kind: "paved", ring: rect(-17, -0.8, 29, 4.6) },
    { kind: "paved", ring: rect(16.5, 12.5, 30, 12) },
    { kind: "sand", ring: rect(-0.7, 8, 4, 22) },
  ],
  trees: [
    [-30, -1],
    [-30, 17.5],
    [-17, 17.8],
    [-2, 17.5],
    [30, 6.5],
    [-16.8, -17.6],
    [-2.5, -17.5],
  ],
  build(kit) {
    for (const [x, z, water] of ROUNDS) round(kit, x, z, water);
    for (const z of LONG) oblong(kit, z);
    for (const x of EGGS) egg(kit, x);
    liftTower(kit);
    holder(kit);
    pipes(kit);
    house(kit);
    rest(kit);
    yard(kit);
  },
  moving: [
    ...ROUNDS.map(([x, z, , speed], i) => bridge(x, z, speed, i * 1.9)),
    ...[0, 1, 2].map(bubbles),
  ],
  smoke: [
    { at: [9, 1.3, LONG[0]], kind: "splash", rate: 3, up: 0.7 },
    { at: [21, 1.3, LONG[1]], kind: "splash", rate: 3, up: 0.7 },
  ],
  lamps: [
    { at: [13, 5, -15], range: 18, color: [34, 25, 15] },
    { at: [13, 5, 9], range: 16, color: [28, 22, 14] },
  ],
};

function round(kit: Kit, x: number, z: number, water: StuffName): void {
  const at: V3 = [x, 0, z];
  turn(
    kit.near("concrete"),
    at,
    [
      [0, R + 0.45],
      [1.15, R + 0.45],
      [1.15, R + 0.6],
      [1.4, R + 0.6],
      [1.4, R],
      [0.9, R],
    ],
    32,
  );
  kit.near("teal").lathe(
    at,
    [
      [0.62, R + 0.48],
      [0.95, R + 0.48],
    ],
    32,
  );
  kit.far("concrete").lathe(
    at,
    [
      [0, R + 0.55],
      [1.4, R + 0.55],
    ],
    8,
  );
  kit.near(water).flat(circle(x, z, R, 32), 1.05);
  kit.far(water).flat(circle(x, z, R + 0.55, 8), 1.4);
  // The weir inside the rim, and the well in the middle.
  turn(
    kit.near("concreteDark"),
    at,
    [
      [1.2, R - 0.55],
      [1.2, R - 0.75],
      [1, R - 0.75],
    ],
    32,
  );
  turn(
    kit.near("concrete"),
    at,
    [
      [0.8, 1.5],
      [1.45, 1.5],
      [1.45, 1.25],
      [1.1, 1.25],
    ],
    16,
  );
  kit.near("foam").flat(circle(x, z, 1.25, 16), 1.12);
  kit.near("steel").lathe(
    at,
    [
      [1, 0.55],
      [2.1, 0.55],
      [2.1, 0.75],
      [2.3, 0.01],
    ],
    12,
  );
  // What floats.
  for (let i = 0; i < 9; i++) {
    const [a, q] = [chance(i, x + z) * 6.28, 2.2 + chance(i, x - z) * 3];
    kit
      .fine(i % 3 ? "earth" : "foam")
      .flat(circle(x + Math.cos(a) * q, z + Math.sin(a) * q, 0.12 + chance(i) * 0.18, 5), 1.07);
  }
}

/** The bridge that goes round and round and sweeps. */
function bridge(x: number, z: number, speed: number, phase: number): Moving {
  return {
    build(kit) {
      const end = R + 0.5;
      kit.near("steel").box([x + end / 2, 1.85, z], [end, 0.14, 1.2]);
      kit.far("steelWhite").flat(rect(x + end / 2, z, end, 1.2), 2);
      for (const s of [-0.55, 0.55]) {
        kit.near("steelDark").box([x + end / 2, 1.68, z + s], [end, 0.24, 0.1]);
        const rail: V3[] = [
          [x + 0.6, 1.9, z + s],
          [x + end, 1.9, z + s],
        ];
        kit.near("lineWhite").line(
          rail.map(([a, b, c]): V3 => [a, b + 1, c]),
          0.04,
        );
        railing(kit, rail, 1, "lineWhite", 1.4);
      }
      // The motor on its wheels on the rim.
      kit.near("steelYellow").box([x + end + 0.05, 2.15, z], [0.9, 0.7, 1.3]);
      for (const s of [-0.45, 0.45])
        kit.near("rubber").pipe(
          [
            [x + R + 0.15, 1.6, z + s],
            [x + R + 0.45, 1.6, z + s],
          ],
          0.22,
          8,
        );
      kit.near("lampWarm").box([x + end, 2.62, z], [0.2, 0.2, 0.2]);
      // The scraper's boards, hung into the water.
      for (let q = 2; q < R - 0.8; q += 1.3) {
        kit.fine("steelDark").box([x + q, 1.4, z + 0.5], [0.08, 0.8, 0.08]);
        kit
          .near("zinc")
          .bar([x + q - 0.4, 1.14, z + 0.3], [x + q + 0.4, 1.14, z + 1.3], 0.08, 0.14);
      }
    },
    move(m, now) {
      CENTRE[0] = x;
      CENTRE[2] = z;
      turned(m, "y", now.time * speed + now.seed * 6.28 + phase, CENTRE);
    },
  };
}
const CENTRE: [number, number, number] = [0, 0, 0];

function oblong(kit: Kit, z: number): void {
  const [x, w] = [(LX0 + LX1) / 2, LX1 - LX0];
  for (const side of [-1, 1])
    kit.near("concrete").box([x, 0.75, z + (side * (LW - 0.4)) / 2], [w, 1.5, 0.4], false);
  for (const px of [LX0 + 0.2, LX1 - 0.2])
    kit.near("concrete").box([px, 0.75, z], [0.4, 1.5, LW - 0.8], false);
  kit.near("waterFoul").flat(rect(x, z, w - 0.8, LW - 0.8), 1.15);
  kit.far("concrete").walls(rect(x, z, w, LW), { from: 0, to: 1.4, top: false });
  kit.far("waterFoul").flat(rect(x, z, w, LW), 1.4);
  // Baffles, so that everything takes its time.
  for (let i = 1; i < 4; i++)
    kit.near("concrete").box([LX0 + (i * w) / 4, 0.75, z], [0.3, 1.4, LW - 0.8], false);
  // The walk down the middle with its air pipe.
  kit.near("steelDark").box([x, 1.62, z], [w, 0.1, 1]);
  for (const s of [-0.5, 0.5])
    railing(
      kit,
      [
        [LX0 + 0.2, 1.67, z + s],
        [LX1 - 0.2, 1.67, z + s],
      ],
      1,
      "lineGrey",
      2.4,
    );
  kit.near("steelGreen").pipe(
    [
      [LX0 + 0.3, 2, z + 0.3],
      [LX1 - 0.6, 2, z + 0.3],
    ],
    0.2,
    8,
  );
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1])
      kit.fine("steelGreen").pipe(
        [
          [LX0 + 2 + i * 3, 2, z + 0.3],
          [LX0 + 2 + i * 3, 2, z + s * 1.9],
          [LX0 + 2 + i * 3, 0.9, z + s * 1.9],
        ],
        0.07,
        5,
      );
}

/** The air comes up in heaps of foam, which rise and sink again under the surface. */
function bubbles(k: number): Moving {
  return {
    build(kit) {
      for (let i = k; i < 96; i += 3) {
        const col = Math.floor(i / 11);
        const z = LONG[i % 2]! + (i % 4 < 2 ? -1 : 1) * (1.1 + chance(i, 2) * 1.3);
        const x = LX0 + 2 + col * 3 + (chance(i, 3) - 0.5) * 1.6;
        const r = 0.14 + chance(i, 4) * 0.3;
        ball(kit.near("foam"), [x, 1.08, z], [r, r * 0.55, r], 6, 2, 0);
      }
    },
    move(m, now) {
      turned(m, "y", 0, CENTRE);
      moved(
        m,
        0.1 * Math.sin(now.time * 1.3 + k * 2),
        0.22 * Math.sin(now.time * 2.1 + k * 2.09) - 0.08,
        0,
      );
    },
  };
}

/** A digester: an egg of metal, 22 m, with a teal waist and a cap to look into. */
function egg(kit: Kit, x: number): void {
  const at: V3 = [x, 0, EGG_Z];
  const shell: P2[] = [
    [1.6, 2.7],
    [3, 3.45],
    [5, 4.25],
    [7.5, 4.75],
    [10, 4.9],
    [12.5, 4.75],
    [15, 4.25],
    [17.5, 3.4],
    [19.3, 2.55],
    [20.6, 1.9],
  ];
  turn(
    kit.near("concrete"),
    at,
    [
      [0, 3.6],
      [1.2, 3.4],
      [1.2, 2.9],
      [1.7, 2.9],
      [1.7, 2.7],
    ],
    24,
  );
  kit.near("sheet").lathe(at, shell, 24);
  kit.far("sheet").lathe(
    at,
    [
      [0, 3],
      [8, 4.95],
      [16, 4],
      [22.8, 0.8],
    ],
    6,
  );
  const radius = (y: number): number => {
    const i = Math.max(
      1,
      shell.findIndex(([h]) => h >= y),
    );
    const [a, b] = [shell[i - 1]!, shell[i]!];
    return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
  };
  // Seams, and the city's waist band.
  for (const y of [3, 5, 7.5, 15, 17.5])
    kit.near("zinc").lathe(
      at,
      [
        [y - 0.07, radius(y - 0.07) + 0.03],
        [y + 0.07, radius(y + 0.07) + 0.03],
      ],
      24,
    );
  kit.near("teal").lathe(
    at,
    [8.7, 10, 11.3].map((y): P2 => [y, radius(y) + 0.05]),
    24,
  );
  kit.far("teal").lathe(
    at,
    [8.7, 11.3].map((y): P2 => [y, 5.05]),
    6,
  );
  // The cap, the gallery round it and the little hat.
  turn(
    kit.near("steelWhite"),
    at,
    [
      [20.5, 1.95],
      [20.9, 2.7],
      [21.1, 2.7],
      [21.1, 1.3],
      [22.2, 1.3],
    ],
    20,
  );
  kit.near("teal").lathe(
    at,
    [
      [22.2, 1.45],
      [22.7, 1.1],
      [23.1, 0.6],
      [23.25, 0.01],
    ],
    16,
  );
  railing(kit, ring(circle(x, EGG_Z, 2.6, 16), 21.1), 1.05, "lineWhite", 1);
  kit.near("glass").facing(
    circle(x, 21.65, 0.3, 10).map(([a, b]): V3 => [a, b, EGG_Z - 1.33]),
    [0, 0, -1],
  );
  kit.near("lineLampRed").lamp([x, 23.6, EGG_Z], 0.2);
  // A door in the foot.
  kit.near("steelDark").box([x, 0.9, EGG_Z - 3.5], [1.1, 1.8, 0.2], false);
  kit.near("stone").box([x, 1.95, EGG_Z - 3.5], [1.5, 0.22, 0.4]);
}

/** The newer part: a lift in glass and timber between the eggs, and the two bridges at the top. */
function liftTower(kit: Kit): void {
  const [x, z] = [TOWER_X, EGG_Z];
  const out = rect(x, z, 2.8, 2.8);
  kit.near("concrete").walls(rect(x, z, 3.2, 3.2), { from: 0, to: 0.5 });
  kit.near("glassFront").walls(out, { from: 0.5, to: 21, top: false, storey: 3.4, bay: 1.4 });
  kit.far("glassFront").walls(out, { from: 0, to: 23, top: false });
  for (const [px, pz] of out) kit.near("wood").box([px, 11.7, pz], [0.34, 22.4, 0.34], false);
  for (const y of [7, 14]) kit.near("wood").walls(rect(x, z, 3, 3), { from: y, to: y + 0.25 });
  kit.near("glassWarm").walls(out, { from: 21, to: 23, top: false });
  kit.both("wood").box([x, 23.15, z], [3.8, 0.3, 3.8]);
  kit.both("grass").flat(rect(x, z, 3.4, 3.4), 23.32);
  kit.near("teal").walls(rect(x, z, 2.95, 2.95), { from: 20.7, to: 21.05, top: false });
  for (const s of [-1, 1]) {
    const beside = EGGS[s < 0 ? 0 : 1];
    const [a, b] = [x + s * 1.4, beside - s * 2.6];
    kit.near("steelDark").box([(a + b) / 2, 21, z], [Math.abs(b - a), 0.16, 1.3]);
    for (const side of [-0.62, 0.62]) {
      railing(
        kit,
        [
          [a, 21.08, z + side],
          [b, 21.08, z + side],
        ],
        1.05,
        "lineWhite",
        0.9,
      );
      kit.near("steelWhite").bar([a, 19, z + side], [b, 20.9, z + side], 0.14, 0.18);
    }
  }
  door(
    kit,
    { at: [x, 0, z - 1.5] },
    { wide: 1.2, high: 2.4, steps: 1, trim: "wood", leaf: "teal" },
  );
  // Somebody up there is looking down into the basins.
  figure(kit, { at: [10.4, 21.1, z - 0.3], yaw: 0 }, "orange", "blue");
}

/** Where the gas goes: a soft dome. */
function holder(kit: Kit): void {
  const [x, z] = [27.6, 13.5];
  const at: V3 = [x, 0, z];
  turn(
    kit.near("concrete"),
    at,
    [
      [0, 3.9],
      [0.8, 3.9],
      [0.8, 3.6],
    ],
    24,
  );
  const dome: P2[] = Array.from({ length: 8 }, (_, i): P2 => {
    const a = (i / 7) * (Math.PI / 2);
    return [2.4 + Math.sin(a) * 3.6, Math.max(0.01, Math.cos(a) * 3.6)];
  });
  kit.near("white").lathe(at, [[0.8, 3.6], ...dome], 24);
  kit.far("white").lathe(
    at,
    [
      [0, 3.7],
      [3, 3.6],
      [6, 0.01],
    ],
    6,
  );
  kit.near("teal").lathe(
    at,
    [
      [1.6, 3.63],
      [2.4, 3.63],
    ],
    24,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    kit.near("lineDark").line(
      dome.map(([y, r]): V3 => [x + Math.cos(a) * (r + 0.04), y, z + Math.sin(a) * (r + 0.04)]),
      0.03,
    );
  }
  kit.near("lineDark").line(
    [
      [x, 6, z],
      [x, 7.4, z],
    ],
    0.05,
  );
}

function pipes(kit: Kit): void {
  const run = (path: V3[], r = 0.42): void => {
    kit.near("steelGreen").pipe(path, r, 10);
  };
  // From the house to the long basins, on to the round ones, and up to the eggs.
  run([
    [24, 0, -11.2],
    [24, 2.2, -11.2],
    [24, 2.2, -8.6],
    [24, 1.2, -8.6],
  ]);
  run([
    [LX0 + 0.3, 0.6, -2.5],
    [-0.7, 0.6, -2.5],
    [-0.7, 0.6, -10.4],
    [-3, 0.6, -10.4],
  ]);
  run([
    [-17, 0.4, -10.4],
    [-17, 0.4, 8.8],
  ]);
  run([
    [-3.2, 0.5, 8.8],
    [-0.7, 0.5, 8.8],
    [-0.7, 0.5, EGG_Z],
    [3.2, 0.5, EGG_Z],
  ]);
  // Gas from both caps, down the back of the lift, along the ground to the dome.
  const back = EGG_Z + 1.9;
  for (const x of EGGS)
    run(
      [
        [x, 22, EGG_Z + 1.2],
        [x, 22.4, back],
        [TOWER_X, 22.4, back],
      ],
      0.18,
    );
  run(
    [
      [TOWER_X, 22.4, back],
      [TOWER_X, 0.6, back],
      [TOWER_X, 0.6, 18.6],
      [27.6, 0.6, 18.6],
      [27.6, 0.6, 16.8],
    ],
    0.18,
  );
  for (const [x, z] of [
    [-17, 2.6],
    [-0.7, -6],
  ] as const) {
    kit.near("concrete").box([x, 0.2, z], [1.4, 0.4, 0.8], false);
    kit.near("red").pipe(
      Array.from({ length: 11 }, (_, i): V3 => {
        const t = (i / 10) * Math.PI * 2;
        return [x + Math.cos(t) * 0.45, 1.6, z + Math.sin(t) * 0.45];
      }),
      0.06,
      5,
    );
    kit.near("steelDark").bar([x, 0.7, z], [x, 1.6, z], 0.1);
  }
}

/** The control house of 1900, with the laboratory that came later. */
function house(kit: Kit): void {
  const [x, z, w, d] = [24.5, -15, 10, 6.6];
  const front = z - d / 2;
  kit.near("stone").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 0.8 });
  kit.near("brick").walls(rect(x, z, w, d), { from: 0.8, to: 6, top: false });
  kit.far("brick").walls(rect(x, z, w, d), { from: 0, to: 6, top: false });
  kit.near("teal").walls(rect(x, z, w + 0.14, d + 0.14), { from: 4.6, to: 5.05, top: false });
  kit.near("stone").walls(rect(x, z, w + 0.4, d + 0.4), { from: 5.6, to: 6 });
  pitched(kit, [x, z, w, d], { from: 6, high: 3.2, roof: "tiles", over: 0.45 });
  for (const dx of [-3.3, 3.3]) archWindow(kit, [x + dx, 1.3, front], 1.5, 2.9);
  for (const dx of [-3, 0, 3]) archWindow(kit, [x + dx, 1.3, z + d / 2], 1.3, 2.6, Math.PI, false);
  archWindow(kit, [x + w / 2, 1.3, z], 1.6, 2.9, -Math.PI / 2, false);
  door(kit, { at: [x, 0, front - 0.1] }, { wide: 1.5, high: 2.6, steps: 2, leaf: "teal" });
  sign(kit.near("sign"), "watts", [x, 4, front - 0.3], 4.4, 1);
  // The gable's clock of brick: a round vent, and a chimney.
  kit.near("brick").box([x + 3.4, 9.3, z], [0.8, 2.4, 0.8]);
  kit.near("stone").box([x + 3.4, 10.6, z], [1.05, 0.2, 1.05]);
  // The laboratory.
  const lab = rect(16.6, -14.6, 5.8, 5.4);
  kit.near("concrete").walls(rect(16.6, -14.6, 6, 5.6), { from: 0, to: 0.4 });
  kit.near("glassFront").walls(lab, { from: 0.4, to: 3.8, top: false, storey: 3.4, bay: 1.45 });
  kit.far("glassFront").walls(lab, { from: 0, to: 3.8, top: false });
  kit.both("wood").box([16.6, 3.95, -14.7], [6.4, 0.3, 6.2]);
  kit.both("grass").flat(rect(16.6, -14.7, 6, 5.8), 4.12);
  for (let i = 0; i < 6; i++) bush(kit, [14.6 + i * 0.8, 3.8, -13.2 + (i % 2) * 0.7], 0.4);
  for (const px of [13.9, 16.6, 19.3]) kit.near("wood").box([px, 2, -17.45], [0.18, 3.9, 0.18]);
}

/** A deckchair, a parasol, a side table with lemonade: somebody had a plan for the lunch break here. */
function rest(kit: Kit): void {
  const [x, z] = [-13.6, -0.3];
  kit.at([x, 0, z], -0.7, (k) => {
    for (const s of [-0.42, 0.42]) {
      k.near("wood").bar([s, 0.02, -0.8], [s, 1.2, 0.7], 0.08);
      k.near("wood").bar([s, 0.02, 0.6], [s, 0.55, -0.55], 0.08);
    }
    // The canvas in stripes, sagging.
    const curve: V3[] = [
      [0, 0.6, -0.6],
      [0, 0.34, -0.2],
      [0, 0.38, 0.1],
      [0, 0.75, 0.42],
      [0, 1.2, 0.7],
    ];
    for (let i = 0; i < 5; i++)
      for (let j = 1; j < curve.length; j++) {
        const [a, b] = [curve[j - 1]!, curve[j]!];
        const [l, r] = [-0.4 + i * 0.16, -0.24 + i * 0.16];
        k.near(i % 2 ? "white" : "orange").facing(
          [
            [l, a[1], a[2]],
            [r, a[1], a[2]],
            [r, b[1], b[2]],
            [l, b[1], b[2]],
          ],
          [0, 1, -0.3],
        );
      }
  });
  parasol(kit, [x + 1.4, 0, z + 0.5], 1.7, 2.6, "red", "white");
  kit.fine("steelWhite").box([x - 1.2, 0.3, z - 0.2], [0.05, 0.6, 0.05]);
  kit.fine("white").flat(circle(x - 1.2, z - 0.2, 0.32, 10), 0.62);
  kit.fine("yellow").box([x - 1.28, 0.76, z - 0.2], [0.1, 0.26, 0.1]);
  kit.fine("blue").box([x - 1.05, 0.66, z - 0.12], [0.24, 0.07, 0.32]);
}

function yard(kit: Kit): void {
  // Posts and two rails: two hundred metres of pickets nobody would count.
  railing(
    kit,
    [
      [9, 0, -19.5],
      [-31.6, 0, -19.5],
      [-31.6, 0, 19.6],
      [31.6, 0, 19.6],
      [31.6, 0, -19.5],
      [26, 0, -19.5],
    ],
    1.4,
    "lineDark",
    2.2,
  );
  // The front door of the old house opens onto the street.
  railing(
    kit,
    [
      [23, 0, -19.5],
      [14, 0, -19.5],
    ],
    1.4,
    "lineDark",
    2.2,
  );
  for (const x of [9, 14]) {
    kit.near("brick").box([x, 1.1, -19.4], [0.7, 2.2, 0.7], false);
    kit.near("teal").box([x, 2.3, -19.4], [0.9, 0.22, 0.9]);
  }
  hedge(kit, [-30.8, -18.8], [-19, -18.8], 0.9);
  hedge(kit, [-14.5, -18.8], [-5, -18.8], 0.9);
  for (const [x, z] of [
    [8, -17.5],
    [15, -10.5],
    [1, 8],
    [24, 7.5],
  ] as const)
    lampPost(kit, [x, 0, z]);
  vehicle(kit, { at: [4.5, 0, -15], yaw: Math.PI / 2 }, "steelBlue", "truck");
  vehicle(kit, { at: [30, 0, -8], yaw: 0 }, "white", "van");
  bench(kit, { at: [1.6, 0, 7.4], yaw: Math.PI / 2 });
  figure(kit, { at: [19, 1.67, LONG[1]], yaw: 0.2 }, "yellow", "blue");
  flowers(
    kit,
    [
      [15, -18.5],
      [22, -18.8],
      [30, -18.5],
    ],
    1,
  );
  for (const [x, z] of [
    [3, 6.5],
    [31, 1.5],
    [-31, -10],
    [-31, 9],
  ] as const)
    bush(kit, [x === 31 ? 30.8 : x === -31 ? -30.9 : x, 0, z], 0.6);
}
