/** The helicopter's pad and the light twin that films from above. */
import type { P2, V3 } from "@vektor/shell/shape";
import {
  DARK,
  DARK_CAST,
  type Kit,
  type Model,
  ORANGE,
  paint,
  PANE,
  RED,
  STEEL,
  WARM_LIGHT,
  WHITE,
} from "../kit";
import { block, panel } from "./paddock-parts";

const NAVY = paint([0.008, 0.022, 0.095], 0.22, 0.25);

const PAD = 11;

/** A flat ring at height y, middle at (0, 0). */
function ring(kit: Kit, inner: number, outer: number, y: number, n: number): void {
  const white = kit.of(WHITE);
  for (let i = 0; i < n; i++) {
    const p = (k: number, r: number): V3 => {
      const a = (k / n) * Math.PI * 2;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    white.face([p(i, inner), p(i + 1, inner), p(i + 1, outer), p(i, outer)]);
  }
}

/** Its origin is the middle of the pad. */
function pad(kit: Kit, n: number): void {
  kit.of(DARK_CAST).lathe(
    [0, 0, 0],
    [
      [-0.5, PAD],
      [0.02, PAD],
      [0.02, 0],
    ],
    n,
  );
  ring(kit, 8.2, 8.75, 0.042, n);
  const white = kit.of(WHITE);
  for (const x of [-2.1, 2.1])
    white.flat(
      [
        [x - 0.45, -3.2],
        [x + 0.45, -3.2],
        [x + 0.45, 3.2],
        [x - 0.45, 3.2],
      ],
      0.042,
    );
  white.flat(
    [
      [-1.65, -0.45],
      [1.65, -0.45],
      [1.65, 0.45],
      [-1.65, 0.45],
    ],
    0.042,
  );
}

function helipadNear(kit: Kit): void {
  const { lean } = kit;
  pad(kit, lean ? 24 : 56);
  const lamp = kit.of(WARM_LIGHT);
  const dark = kit.of(DARK);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * 10.4, Math.sin(a) * 10.4];
    block(dark, x - 0.11, x + 0.11, 0.02, 0.1, z - 0.11, z + 0.11);
    block(lamp, x - 0.06, x + 0.06, 0.1, 0.17, z - 0.06, z + 0.06);
  }
  // Windsock: mast, hoop and a sock in red and white rings.
  const steel = kit.of(STEEL);
  const foot: V3 = [-9.2, 0, 4.4];
  steel.bar([foot[0], -0.3, foot[2]], [foot[0], 3.6, foot[2]], 0.09);
  const stuff = [kit.of(ORANGE), kit.of(WHITE)];
  const n = lean ? 6 : 10;
  for (let k = 0; k < 4; k++) {
    const at = (j: number, i: number): V3 => {
      const a = (i / n) * Math.PI * 2;
      const r = 0.32 - j * 0.052;
      return [
        foot[0] + 0.08 + j * 0.38,
        3.45 - j * j * 0.035 + Math.sin(a) * r,
        foot[2] + Math.cos(a) * r,
      ];
    };
    for (let i = 0; i < n; i++) {
      const quad = [at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1)];
      const out: V3 = [
        0,
        Math.sin(((i + 0.5) / n) * Math.PI * 2),
        Math.cos(((i + 0.5) / n) * Math.PI * 2),
      ];
      stuff[k % 2]!.facing(quad, out);
    }
  }
  // Extinguisher trolley: two bottles on wheels with a handle and hose.
  const red = kit.of(RED);
  for (const x of [8.6, 9.0]) {
    red.lathe(
      [x, 0.18, 5.4],
      [
        [0, 0.17],
        [0.9, 0.17],
        [1.02, 0.06],
        [1.08, 0],
      ],
      lean ? 6 : 10,
    );
    block(dark, x - 0.05, x + 0.05, 1.24, 1.34, 5.35, 5.45);
  }
  block(dark, 8.35, 9.25, 0.12, 0.18, 5.15, 5.65);
  for (const x of [8.4, 9.2]) block(dark, x - 0.05, x + 0.05, 0.02, 0.32, 5.55, 5.85);
  steel.bars(
    [
      [8.4, 0.2, 5.62],
      [8.4, 1.45, 5.75],
      [9.2, 1.45, 5.75],
      [9.2, 0.2, 5.62],
    ],
    0.04,
  );
}

export const HELIPAD: Model = {
  levels: [
    { to: 130, build: helipadNear },
    { to: 500, build: (kit) => pad(kit, 20) },
    { to: 3000, build: (kit) => pad(kit, 10) },
  ],
  castsShadow: false,
};

/** Where the lead turns the blades: height of the mast head over the skids, and their radius. Around x = z = 0. */
export const ROTOR = { y: 3.42, radius: 5.2 } as const;

/** A section of a body: z, height of its middle, half width, half height. */
type Station = readonly [number, number, number, number];
const CABIN: readonly Station[] = [
  [-4, 1.42, 0.05, 0.05],
  [-3.75, 1.44, 0.46, 0.38],
  [-3.2, 1.52, 0.72, 0.6],
  [-2.4, 1.64, 0.86, 0.8],
  [-1.3, 1.7, 0.9, 0.88],
  [0, 1.7, 0.9, 0.88],
  [1.1, 1.72, 0.82, 0.82],
  [2.0, 1.85, 0.56, 0.58],
  [2.8, 2.0, 0.3, 0.32],
];
const BOOM: readonly Station[] = [
  [2.8, 2.0, 0.3, 0.32],
  [4.2, 2.08, 0.22, 0.23],
  [6.1, 2.15, 0.14, 0.15],
];
const COWL: readonly Station[] = [
  [-1.5, 2.45, 0.05, 0.05],
  [-1.0, 2.55, 0.5, 0.3],
  [0.2, 2.62, 0.62, 0.42],
  [1.3, 2.55, 0.5, 0.34],
  [2.4, 2.25, 0.12, 0.1],
];

const soft = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 0.82);
/** Sections are rounder than a box and fuller than an ellipse. */
const at = ([z, y, w, h]: Station, a: number, proud = 0): V3 => {
  return [soft(Math.cos(a)) * (w + proud), y + soft(Math.sin(a)) * (h + proud), z];
};
const DEG = Math.PI / 180;

/** The skin between two angles (degrees from the right side, up) over the stations from..to. */
function skin(
  shape: ReturnType<Kit["of"]>,
  stations: readonly Station[],
  from: number,
  to: number,
  steps: number,
  proud = 0,
): void {
  shape.grid(
    stations.map((s) =>
      Array.from({ length: steps + 1 }, (_, i) =>
        at(s, (from + ((to - from) * i) / steps) * DEG, proud),
      ),
    ),
  );
}

/** A body in its colours: blue above, an orange stripe, white below. `fine`: points around per 45 degrees. */
function body(kit: Kit, stations: readonly Station[], fine: number): void {
  const navy = kit.of(NAVY);
  skin(navy, stations, 0, 180, fine * 4);
  skin(kit.of(ORANGE), stations, -18, 0, 1);
  skin(kit.of(ORANGE), stations, 180, 198, 1);
  skin(kit.of(WHITE), stations, 198, 342, fine * 3);
}

/** The fin with the hole that the small rotor turns in. */
function fin(kit: Kit, sides: number): void {
  const outline: P2[] = [
    [5.7, 1.85],
    [6.25, 1.1],
    [6.6, 1.15],
    [6.75, 1.75],
    [7.0, 2.3],
    [6.95, 3.35],
    [6.35, 3.4],
    [5.65, 2.45],
  ];
  const hole = Array.from({ length: sides }, (_, i): P2 => {
    const a = (i / sides) * Math.PI * 2;
    return [6.28 + Math.cos(a) * 0.48, 2.15 + Math.sin(a) * 0.48];
  });
  kit.of(NAVY).plate(outline, [hole], [0, 0, 0], [0, 0, 1], [0, 1, 0], 0.24);
}

function skids(kit: Kit, sides: number): void {
  const steel = kit.of(STEEL);
  for (const x of [-1.15, 1.15]) {
    steel.pipe(
      [
        [x, 0.42, -2.55],
        [x, 0.13, -2.15],
        [x, 0.065, -1.8],
        [x, 0.065, 1.7],
      ],
      0.065,
      sides,
    );
    for (const z of [-1.15, 0.85])
      steel.pipe(
        [
          [x, 0.07, z],
          [x * 0.82, 0.68, z],
          [x * 0.35, 0.98, z],
        ],
        0.055,
        sides,
      );
  }
}

/** Profile of a ball of radius r. */
const ball = (r: number): P2[] =>
  [-1, -0.8, -0.45, 0, 0.45, 0.8, 1].map((v): P2 => [v * r, Math.sqrt(1 - v * v) * r]);

function helicopterNear(kit: Kit): void {
  const { lean } = kit;
  const fine = lean ? 2 : 4;
  const dark = kit.of(DARK);
  const glass = kit.of(PANE);
  const steel = kit.of(STEEL);
  body(kit, CABIN, fine);
  body(kit, BOOM, lean ? 1 : 2);
  skin(kit.of(NAVY), COWL, -40, 220, lean ? 6 : 12);
  // Glazed nose: over the skin, above the stripe and, at the chin, below it.
  skin(glass, CABIN.slice(1, 4), 14, 166, fine * 4, 0.012);
  skin(glass, CABIN.slice(1, 3), 205, 245, fine, 0.012);
  skin(glass, CABIN.slice(1, 3), 295, 335, fine, 0.012);
  // Cabin windows on both sides, between them the door posts.
  for (const [from, to] of [
    [12, 46],
    [134, 168],
  ] as const) {
    skin(glass, [CABIN[3]!, CABIN[4]!], from, to, 2, 0.014);
    skin(
      glass,
      [
        [-1.05, 1.7, 0.9, 0.88],
        [0.05, 1.7, 0.9, 0.88],
      ],
      from,
      to,
      2,
      0.014,
    );
    skin(glass, [[0.25, 1.7, 0.89, 0.87], CABIN[6]!], from, to, 2, 0.014);
  }
  if (!lean) {
    // Windscreen posts and door seams with handles.
    for (const a of [60, 90, 120])
      dark.bars(
        CABIN.slice(1, 4).map((s) => at(s, a * DEG, 0.028)),
        0.04,
      );
    for (const a of [-12, 192]) {
      for (const s of [CABIN[3]!, CABIN[4]!, CABIN[5]!, [0.15, 1.7, 0.9, 0.88] as Station])
        dark.bars(
          [a, a < 90 ? 20 : 160, a < 90 ? 50 : 130].map((d) => at(s, d * DEG, 0.02)),
          0.022,
        );
      const h = at([-0.95, 1.7, 0.9, 0.88], (a < 90 ? 4 : 176) * DEG, 0.035);
      block(steel, h[0] - 0.02, h[0] + 0.02, h[1] - 0.03, h[1] + 0.03, h[2] - 0.1, h[2] + 0.1);
    }
  }
  // Engine intakes and exhausts.
  for (const x of [-0.36, 0.36]) {
    panel(dark, [x, 2.62, -0.93], [0, 0, -1], 0.24, 0.2);
    steel.pipe(
      [
        [x, 2.68, 1.2],
        [x * 1.25, 2.74, 1.85],
      ],
      0.13,
      lean ? 6 : 10,
    );
  }
  // Mast, head and the hubs for four blades.
  const n = lean ? 8 : 14;
  dark.lathe(
    [0, 2.9, 0],
    [
      [0, 0.24],
      [0.14, 0.11],
      [0.42, 0.09],
      [0.44, 0.24],
      [0.58, 0.22],
      [0.66, 0],
    ],
    n,
  );
  for (const [x, z] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)
    steel.bar([x * 0.15, ROTOR.y, z * 0.15], [x * 0.55, ROTOR.y, z * 0.55], 0.1, 0.07, true);
  // Tail: fin with fan, stabiliser with end plates.
  fin(kit, lean ? 10 : 24);
  for (let i = 0; i < (lean ? 4 : 10); i++) {
    const a = (i / (lean ? 4 : 10)) * Math.PI * 2;
    steel.bar(
      [0, 2.15 + Math.sin(a) * 0.08, 6.28 + Math.cos(a) * 0.08],
      [0, 2.15 + Math.sin(a) * 0.47, 6.28 + Math.cos(a) * 0.47],
      0.03,
      0.11,
    );
  }
  block(dark, -0.07, 0.07, 2.08, 2.22, 6.21, 6.35);
  const navy = kit.of(NAVY);
  block(navy, -1.35, 1.35, 2.1, 2.17, 4.5, 4.95);
  for (const x of [-1.38, 1.38]) {
    navy.plate(
      [
        [4.45, 1.8],
        [4.9, 1.8],
        [5.2, 2.6],
        [4.8, 2.6],
      ],
      [],
      [x, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.06,
    );
    panel(kit.of(ORANGE), [x + Math.sign(x) * 0.042, 2.2, 4.82], [Math.sign(x), 0, 0], 0.4, 0.12);
  }
  // Camera ball under the nose on its mount.
  block(dark, -0.14, 0.14, 0.86, 1.14, -3.14, -2.86);
  dark.lathe([0, 0.66, -3.0], ball(0.27), n);
  glass.lathe([0, 0.66, -3.27], ball(0.1), lean ? 6 : 10);
  steel.lathe(
    [0, 0.88, -3.0],
    [
      [0, 0.18],
      [0.05, 0.18],
    ],
    n,
  );
  skids(kit, lean ? 4 : 8);
  block(kit.of(RED), -0.05, 0.05, 3.36, 3.46, 6.55, 6.7);
}

function helicopterMiddle(kit: Kit): void {
  body(kit, [CABIN[0]!, CABIN[2]!, CABIN[4]!, CABIN[6]!, CABIN[8]!], 1);
  body(kit, [BOOM[0]!, BOOM[2]!], 1);
  skin(kit.of(NAVY), [COWL[0]!, COWL[2]!, COWL[4]!], -40, 220, 5);
  skin(kit.of(PANE), [CABIN[2]!, CABIN[3]!], 14, 166, 4, 0.05);
  fin(kit, 8);
  kit.of(DARK).bar([0, 2.9, 0], [0, ROTOR.y + 0.08, 0], 0.2);
  kit.of(NAVY).box([0, 2.13, 4.72], [2.7, 0.07, 0.45]);
  const steel = kit.of(STEEL);
  for (const x of [-1.15, 1.15]) {
    steel.bar([x, 0.07, -2.2], [x, 0.07, 1.7], 0.13);
    for (const z of [-1.15, 0.85]) steel.bar([x, 0.07, z], [x * 0.4, 1, z], 0.1);
  }
  kit.of(DARK).box([0, 0.75, -3], [0.45, 0.5, 0.45]);
}

function helicopterFar(kit: Kit): void {
  const navy = kit.of(NAVY);
  navy.box([0, 1.85, -0.7], [1.6, 1.7, 4.6]);
  navy.bar([0, 2.05, 1.6], [0, 2.15, 6.3], 0.3);
  navy.box([0, 2.3, 6.35], [0.24, 2.1, 0.9]);
  kit.of(WHITE).box([0, 1.0, -0.8], [1.5, 0.3, 4]);
  kit.of(DARK).box([0, 0.1, -0.2], [2.4, 0.2, 3.9]);
}

export const HELICOPTER: Model = {
  levels: [
    { to: 150, build: helicopterNear },
    { to: 500, build: helicopterMiddle },
    { to: 3000, build: helicopterFar },
  ],
};
