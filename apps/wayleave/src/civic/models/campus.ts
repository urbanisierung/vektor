/** Learning, the grown-up kind and the other: the university round its green, the library's drum, the high school of 1970. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, moved, turned } from "../kit/model";
import {
  bench,
  bicycles,
  bush,
  circle,
  clutter,
  column,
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
import { sign } from "../kit/signs";
import {
  balustrade,
  bays,
  body,
  cornice,
  dentils,
  dial,
  dormer,
  faces,
  hands,
  on,
  pediment,
  pilaster,
  urn,
  window,
} from "./classic";
import { ball, chance, sitter } from "./leisure";

const TRIM = "plasterWhite";

// The university: the middle of its clock tower, and its dials.
const TOWER: V3 = [0, 0, 9.5];
const DIAL = 25;
const R = 1.8;
const DIALS = [
  [[0, DIAL, TOWER[2] - 3.5], 0],
  [[0, DIAL, TOWER[2] + 3.5], Math.PI],
  [[-3.5, DIAL, TOWER[2]], Math.PI / 2],
  [[3.5, DIAL, TOWER[2]], -Math.PI / 2],
] as const satisfies readonly (readonly [V3, number])[];
/** Where the frisbee's two players stand. */
const [THROW, CATCH]: [P2, P2] = [
  [-20, -10],
  [-9, -4.5],
];

export const university: Model = {
  item: "university",
  high: 41,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(0, -18, 95, 3.4) },
    { kind: "paved", ring: rect(0, -7.5, 3.2, 20) },
    { kind: "paved", ring: rect(0, 1, 66, 3.6) },
    { kind: "sand", ring: circle(0, -8, 4.5, 20) },
    { kind: "paved", ring: rect(0, 18.8, 90, 2) },
  ],
  trees: [
    [-26, -12],
    [-25, -3],
    [23, -12],
    [25, -3],
    [13, -14],
  ],
  build(kit) {
    mainRange(kit);
    cloister(kit);
    for (const s of [-1, 1]) sideRange(kit, s);
    rotunda(kit);
    lectureHall(kit);
    clockTower(kit);
    green(kit);
  },
  moving: [
    ...DIALS.flatMap(([at, yaw]) => hands(at as V3, yaw, R)),
    // Out and back, caught both times.
    {
      build(kit) {
        const [x, z] = THROW;
        kit.near("orange").lathe(
          [x + 0.5, 1.3, z + 0.25],
          [
            [0, 0.01],
            [0.02, 0.26],
            [0.09, 0.2],
            [0.1, 0.01],
          ],
          10,
        );
      },
      move(m, now) {
        const phase = now.time * 1.1 + now.seed * 9;
        const t = 0.5 - 0.5 * Math.cos(phase);
        const [dx, dz] = [CATCH[0] - THROW[0] - 1, CATCH[1] - THROW[1] - 0.5];
        turned(m, "y", 0, [0, 0, 0]);
        moved(m, dx * t, Math.abs(Math.sin(phase)) * 1.6, dz * t + Math.sin(phase) * 0.9);
      },
    },
  ],
  lamps: [
    { at: [0, 4, 1], range: 20, color: [36, 26, 15] },
    { at: [-22, 4, 1], range: 18, color: [30, 22, 13] },
    { at: [22, 4, 1], range: 18, color: [30, 22, 13] },
    { at: [38, 4, -18], range: 14, color: [28, 26, 22] },
  ],
};

/** The long house at the back: a tall floor of arched windows over the cloister, dormers, chimneys. */
function mainRange(kit: Kit): void {
  const all = rect(0, 12, 88, 10);
  kit.near("stone").walls(rect(0, 12, 88.3, 10.3), { from: 0, to: 0.8 });
  body(kit, all, 0.8, 11, "brick", "brickFront");
  const [front, back] = faces(0, 12, 88, 10);
  on(kit, front, (k) => {
    for (const s of [-1, 1]) {
      for (const x of bays(28, 8)) {
        const u = s * 18.5 + x;
        window(k, u, 5.9, 1.6, 3.6, "arch", TRIM);
      }
      for (let i = 0; i <= 4; i++) pilaster(k, s * (4.5 + i * 7), 5, 10.2, 0.6, "stone");
    }
  });
  // The other side is plainer: the texture's windows, and buttresses of stone.
  kit.near("brickFront").walls(rect(0, 17.02, 87.6, 0.06), { from: 0.8, to: 10.2, top: false });
  on(kit, back, (k) => {
    for (let i = 0; i <= 8; i++) pilaster(k, (i / 8 - 0.5) * 86.4, 0.8, 10.2, 0.9, "stone");
  });
  door(
    kit,
    { at: [-22, 0, 17.05], yaw: Math.PI },
    { wide: 2.4, steps: 3, trim: TRIM, leaf: "teal" },
  );
  door(
    kit,
    { at: [22, 0, 17.05], yaw: Math.PI },
    { wide: 2.4, steps: 3, trim: TRIM, leaf: "teal" },
  );
  cornice(kit, all, 4.8, 0.2, 0.35, "stone");
  kit.near("teal").walls(rect(0, 12, 88.14, 10.14), { from: 10.1, to: 10.7, top: false });
  cornice(kit, all, 10.7, 0.45, 0.55, "stone");
  pitched(kit, [0, 12, 88, 10.2], {
    from: 11.25,
    high: 5,
    roof: "slate",
    over: 0.4,
    wall: "brick",
  });
  for (const x of [-30, -23, -16, -9, 9, 16, 23, 30]) {
    kit.at([0, 0, 7.6], 0, (k) => dormer(k, x, 12, 1.3, 1.5, TRIM, "copper"));
  }
  for (const x of [-37, -19.5, -12.5, 12.5, 19.5, 37]) {
    kit.near("brick").box([x, 16.3, 12], [1.5, 3, 0.9]);
    kit.near("stone").box([x, 17.9, 12], [1.8, 0.25, 1.2]);
  }
}

/** The walk of arches along the green, a terrace on top. */
function cloister(kit: Kit): void {
  const z = 3.6;
  for (const s of [-1, 1]) {
    const middle = s * 18.5;
    const holes = bays(29, 9).map((x) => arch(middle + x, 0, 2.5, 2.7, 3.95, 5));
    const outline: P2[] = [[middle - 14.5, 0], ...holes.flatMap((h) => h.toReversed())];
    outline.push([middle + 14.5, 0], [middle + 14.5, 4.5], [middle - 14.5, 4.5]);
    kit.near("stone").plate(outline, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 0.6);
    kit.far("stone").walls(rect(middle, z, 29, 0.6), { from: 3.2, to: 4.5, top: false });
    for (const x of bays(29, 9))
      kit.near("teal").box([middle + x, 4.15, z - 0.31], [0.35, 0.35, 0.06]);
    for (let i = 0; i <= 9; i++)
      kit.near(TRIM).box([middle + (i / 9 - 0.5) * 29, 2.7, z - 0.02], [0.85, 0.2, 0.8]);
    kit.both("stoneGrey").box([middle, 4.65, 5.1], [29.2, 0.3, 3.6]);
    cornice(kit, rect(middle, 5.1, 29, 3.4), 4.45, 0.2, 0.3, TRIM);
    balustrade(
      kit,
      [
        [middle - 14.5, 3.4],
        [middle + 14.5, 3.4],
      ],
      4.8,
      TRIM,
      1.1,
    );
    for (const x of bays(29, 4)) kit.near("lampWarm").box([middle + x, 4.3, 5], [0.4, 0.25, 0.4]);
  }
}

/** The two ranges that come forward to the road; `s` -1 left, 1 right. */
function sideRange(kit: Kit, s: number): void {
  // The right one stops short: the new lecture hall has its front.
  const z0 = s < 0 ? -9 : -3;
  const [x, z, deep] = [s * 38.5, (z0 + 7) / 2, 7 - z0];
  const out = rect(x, z, 11, deep);
  kit.near("stone").walls(rect(x, z, 11.3, deep + 0.3), { from: 0, to: 0.8 });
  body(kit, out, 0.8, 9.4, "brick", "brickFront");
  const [front, , left, right] = faces(x, z, 11, deep);
  const inner = s < 0 ? right : left;
  const outer = s < 0 ? left : right;
  const n = Math.round(deep / 3.6);
  on(kit, inner, (k) => {
    for (const u of bays(deep, n)) {
      window(k, u, 1.5, 1.5, 2.6, "arch", TRIM);
      window(k, u, 5.4, 1.5, 2.8, "flat", TRIM);
    }
    for (let i = 0; i <= n; i++) pilaster(k, (i / n - 0.5) * (deep - 0.6), 0.8, 8.6, 0.55, "stone");
  });
  kit.near("brickFront").walls(rect(outer.at[0] + s * 0.02, z, 0.06, deep - 0.2), {
    from: 0.8,
    to: 8.6,
    top: false,
  });
  on(kit, outer, (k) => {
    for (let i = 0; i <= n; i++) pilaster(k, (i / n - 0.5) * (deep - 0.7), 0.8, 8.6, 0.7, "stone");
  });
  if (s < 0) on(kit, front, (k) => window(k, 0, 5.4, 2, 2.8, "bow", TRIM));
  kit.near("teal").walls(rect(x, z, 11.14, deep + 0.14), { from: 8.5, to: 9.1, top: false });
  cornice(kit, out, 9.1, 0.45, 0.55, "stone");
  pitched(kit, [x, z, 11, deep], {
    from: 9.65,
    high: 4.4,
    roof: "slate",
    over: 0.4,
    wall: "brick",
  });
}

/** The library's own dome at the end of the left range. */
function rotunda(kit: Kit): void {
  const [x, z] = [-38.5, -10.5];
  const at: V3 = [x, 0, z];
  const sixteen = circle(x, z, 6, 16, Math.PI / 16);
  kit.near("stone").walls(circle(x, z, 6.3, 16, Math.PI / 16), { from: 0, to: 1.2 });
  kit.near("brick").walls(sixteen, { from: 1.2, to: 10.6, top: false });
  kit.far("brickFront").walls(circle(x, z, 6, 8), { from: 0, to: 10.6, top: false });
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2 + Math.PI / 16;
    const [sx, sz] = [Math.cos(a), Math.sin(a)];
    // Not where the range joins it.
    if (sz > 0.75) continue;
    kit.at([x + sx * 5.9, 0, z + sz * 5.9], Math.atan2(-sx, -sz), (k) => {
      if (i % 2) window(k, 0, 2.2, 1.3, 6.6, "arch", TRIM);
      else pilaster(k, 0, 1.2, 9.9, 0.7, "stone");
    });
  }
  kit.near("teal").walls(circle(x, z, 6.08, 16, Math.PI / 16), { from: 9.8, to: 10.4, top: false });
  cornice(kit, sixteen, 10.4, 0.38, 0.6, "stone");
  kit.both("zinc").flat(circle(x, z, 6, 12), 11.05);
  balustrade(kit, [...circle(x, z, 6, 16), [x + 6, z]], 11, TRIM, 1.2);
  kit.both("stone").walls(circle(x, z, 4.6, 12), { from: 11, to: 12.4, top: false });
  kit.near("copper").lathe(
    at,
    [
      [12.4, 4.9],
      [12.6, 4.6],
      [14.2, 4.1],
      [15.7, 2.9],
      [16.6, 1.4],
      [16.8, 1],
    ],
    20,
  );
  kit.far("copper").lathe(
    at,
    [
      [12.4, 4.8],
      [15.4, 3.2],
      [18, 0.1],
    ],
    8,
  );
  kit.near("glassWarm").lathe(
    at,
    [
      [16.8, 0.9],
      [18, 0.9],
    ],
    8,
  );
  kit.near("copper").lathe(
    at,
    [
      [18, 1.1],
      [18.4, 0.8],
      [19, 0.05],
    ],
    8,
  );
  urn(kit, [x, 18.9, z], 1.2, "gold");
}

/** The lecture hall of the good years: glass between timber under one long curve. */
function lectureHall(kit: Kit): void {
  const [x0, x1, z0, z1] = [31, 46.5, -16, -3];
  const out = rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
  kit.near("concrete").walls(rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.3, z1 - z0 + 0.3), {
    from: 0,
    to: 0.4,
  });
  body(kit, out, 0.4, 6, "glassFront", "glassFront");
  kit.near("teal").walls(rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.14, z1 - z0 + 0.14), {
    from: 5.4,
    to: 6,
    top: false,
  });
  const curve = Array.from({ length: 11 }, (_, i): P2 => {
    const t = i / 10;
    return [x0 - 0.7 + t * (x1 - x0 + 1.4), 6.1 + Math.sin(t * Math.PI) * 2.6];
  });
  for (let i = 1; i < curve.length; i++) {
    const [[a, b], [c, d]] = [curve[i - 1]!, curve[i]!];
    const points: V3[] = [
      [a, b, z0 - 1.1],
      [c, d, z0 - 1.1],
      [c, d, z1],
      [a, b, z1],
    ];
    kit.near("copper").facing(points, [0, 1, 0]);
    kit.near("wood").facing(
      points.map(([u, v, w]): V3 => [u, v - 0.2, w]),
      [0, -1, 0],
    );
    if (i % 2 === 0)
      kit.far("copper").facing(
        [
          [curve[i - 2]![0], curve[i - 2]![1], z0 - 1.1],
          [c, d, z0 - 1.1],
          [c, d, z1],
          [curve[i - 2]![0], curve[i - 2]![1], z1],
        ],
        [0, 1, 0],
      );
  }
  for (const z of [z0, z1])
    kit.near("glassFront").facing(
      curve.map(([a, b]): V3 => [Math.max(x0, Math.min(x1, a)), b - 0.2, z]),
      [0, 0, z === z0 ? -1 : 1],
    );
  for (const z of [z0, z1])
    kit.far("glass").facing(
      [0, 3, 5, 7, 10].map((i): V3 => {
        const [a, b] = curve[i]!;
        return [Math.max(x0, Math.min(x1, a)), b - 0.2, z];
      }),
      [0, 0, z === z0 ? -1 : 1],
    );
  kit.near("wood").bars(
    curve.map(([a, b]): V3 => [a, b - 0.15, z0 - 1.05]),
    0.3,
    0.4,
  );
  for (let x = x0; x <= x1; x += (x1 - x0) / 6) {
    kit.near("wood").box([x, 3.2, z0 - 0.15], [0.24, 5.6, 0.34], false);
  }
  door(kit, { at: [38.75, 0, z0] }, { wide: 2.6, steps: 2, trim: "wood" });
}

/** The tower: an arch to walk through, two tall stages, four dials, and a copper spire. */
function clockTower(kit: Kit): void {
  const [x, , z] = TOWER;
  const base = rect(x, z, 8, 8);
  body(kit, base, 0, 18, "brick", "brickFront");
  const [front, back, left, right] = faces(x, z, 8, 8);
  for (const face of [front, back, left, right]) {
    on(kit, face, (k) => {
      if (face === front) {
        window(k, 0, 0.1, 3.4, 5.6, "arch", "stone");
        k.near("wood").box([0, 1.7, -0.08], [3.2, 3.2, 0.06], false);
        sign(k.near("sign"), "university", [0, 7, -0.12], 4.8, 1.1);
      }
      window(k, 0, 8.4, 2.2, 4.4, "arch", TRIM);
      for (const u of [-1.2, 1.2]) window(k, u, 14.1, 1.1, 2.8, "arch", TRIM);
      // Buttresses that step back as they climb.
      for (const u of [-3.6, 3.6]) {
        k.near("stone").box([u, 3.2, -0.3], [1.1, 6.4, 0.6], false);
        k.near("stone").box([u, 9.9, -0.2], [0.95, 7, 0.4], false);
        k.near("stone").box([u, 15.4, -0.1], [0.8, 4, 0.2]);
      }
    });
    dentils(kit, face, 17.6, 1.3, "stone");
  }
  cornice(kit, base, 6, 0.3, 0.45, "stone");
  cornice(kit, base, 13.4, 0.3, 0.4, "stone");
  kit.near("teal").walls(rect(x, z, 8.14, 8.14), { from: 16.9, to: 17.6, top: false });
  cornice(kit, base, 17.6, 0.6, 0.8, "stone");
  balustrade(kit, [...rect(x, z, 8.6, 8.6), [x - 4.3, z - 4.3]], 18.4, TRIM, 0.85);
  for (const [a, b] of rect(x, z, 8.6, 8.6)) {
    urn(kit, [a, 19.5, b], 1.9, TRIM);
  }
  const stage = rect(x, z, 7, 7);
  kit.both("stone").walls(stage, { from: 18, to: 28, top: false });
  for (const face of faces(x, z, 7, 7))
    on(kit, face, (k) => {
      for (const u of [-3.05, 3.05]) pilaster(k, u, 18.4, 27.6, 0.7, TRIM);
      for (const u of [-1.2, 0, 1.2]) window(k, u, 19.2, 0.7, 2.4, "arch", TRIM);
    });
  for (const [at, yaw] of DIALS) dial(kit, at as V3, yaw, R, TRIM);
  cornice(kit, stage, 27.6, 0.6, 0.8, TRIM);
  // The belfry, eight-sided and open, and the spire.
  const eight = circle(x, z, 2.8, 8, Math.PI / 8);
  for (const [a, b] of eight) kit.near(TRIM).box([a, 30.1, b], [0.5, 3.4, 0.5]);
  kit.near("black").walls(circle(x, z, 1.6, 8, Math.PI / 8), { from: 28.4, to: 31.8, top: false });
  kit.far(TRIM).walls(circle(x, z, 2.4, 4, Math.PI / 4), { from: 28, to: 32, top: false });
  for (const [a, b] of rect(x, z, 6.4, 6.4)) urn(kit, [a, 28.4, b], 2, TRIM);
  kit.near(TRIM).walls(circle(x, z, 3.2, 8, Math.PI / 8), { from: 31.5, to: 32.3, bottom: true });
  const spire: P2[] = [
    [32.3, 3.1],
    [33.2, 2.3],
    [34.4, 1.9],
    [35.2, 1.95],
    [36, 1.3],
    [39, 0.25],
    [39.6, 0.15],
  ];
  kit.near("copper").lathe([x, 0, z], spire, 8);
  kit.far("copper").lathe(
    [x, 0, z],
    [
      [32, 3.2],
      [35, 1.9],
      [40, 0.1],
    ],
    6,
  );
  kit.near("gold").lathe(
    [x, 0, z],
    [
      [39.5, 0.12],
      [39.9, 0.38],
      [40.3, 0.07],
      [41.2, 0.03],
    ],
    8,
  );
}

/** The green with its founder, its students and its gate. */
function green(kit: Kit): void {
  const [x, z] = [0, -8];
  kit.near("stone").box([x, 1.1, z], [1.8, 2.2, 1.8], false);
  kit.near(TRIM).box([x, 2.3, z], [2.2, 0.2, 2.2]);
  kit.near("teal").box([x, 1.4, z - 0.93], [1.2, 0.5, 0.06]);
  // The founder, in a long coat, one hand on a book.
  const s = kit.near("copper");
  for (const u of [-0.2, 0.2]) s.box([x + u, 2.85, z], [0.3, 0.9, 0.34], false);
  s.lathe(
    [x, 3, z],
    [
      [0, 0.62],
      [0.9, 0.42],
      [1.6, 0.5],
      [1.85, 0.16],
    ],
    9,
  );
  ball(s, [x, 5.15, z], [0.32, 0.36, 0.32], 10, 5);
  s.bar([x + 0.4, 4.5, z], [x + 0.75, 3.8, z - 0.4], 0.18, 0.18);
  s.bar([x - 0.4, 4.5, z], [x - 1, 4.9, z - 0.5], 0.18, 0.18, true);
  s.box([x + 0.75, 3.85, z - 0.5], [0.6, 0.12, 0.45]);
  // And what was put on him on Friday.
  kit.near("orange").box([x + 0.02, 5.44, z], [0.72, 0.07, 0.72]);
  kit.near("orange").lathe(
    [x, 5.45, z],
    [
      [0, 0.3],
      [0.95, 0.04],
    ],
    10,
  );
  kit.near("white").lathe(
    [x, 5.45, z],
    [
      [0.3, 0.23],
      [0.55, 0.17],
    ],
    10,
  );
  for (const [u, v, yaw, coat] of [
    [THROW[0], THROW[1], -2, "red"],
    [CATCH[0], CATCH[1], 1.1, "blue"],
    [3, -10.5, -0.8, "yellow"],
    [12, -1, 2, "green"],
    [-1.4, -16, 3.1, "black"],
  ] as const)
    figure(kit, { at: [u, 0, v], yaw }, coat, "blue");
  for (const [u, v, yaw, coat] of [
    [9, -9, 0.4, "red"],
    [10.2, -8.4, -0.7, "teal"],
    [17, -7, 2.4, "yellow"],
    [-6, -13, 3, "green"],
  ] as const) {
    sitter(kit, [u, 0.12, v], yaw, coat);
    kit
      .fine("white")
      .box([u - Math.sin(yaw) * 0.4, 0.42, v - Math.cos(yaw) * 0.4], [0.35, 0.04, 0.25]);
  }
  for (const u of [-6.5, 6.5]) {
    bench(kit, { at: [u, 0, -3], yaw: 0 });
    lampPost(kit, [u * 0.45, 0, -13.5], 4);
  }
  bicycles(kit, { at: [-28, 0, -15.3] }, 9);
  // The gate in the middle of the fence, under its lamps.
  for (const u of [-3, 3]) {
    kit.near("brick").box([u, 1.6, -19.2], [1.1, 3.2, 1.1], false);
    kit.far("brick").walls(rect(u, -19.2, 1.1, 1.1), { from: 0, to: 3.4, top: false });
    kit.near("stone").box([u, 3.35, -19.2], [1.4, 0.3, 1.4]);
    urn(kit, [u, 3.5, -19.2], 1.5, "stone");
  }
  for (const u of [-1, 1]) {
    fence(
      kit,
      [
        [u * 3.6, 0, -19.3],
        [u * 31, 0, -19.3],
      ],
      1.3,
      "lineDark",
    );
    hedge(kit, [u * 5, -18.4], [u * 12, -18.4], 0.9);
    hedge(kit, [u * 47.4, -18], [u * 47.4, 18], 1.2);
  }
  for (const u of [-15, 15]) bush(kit, [u, 0, -16.5], 0.9);
}

// The library.
const [LX, LZ] = [0, 2.5];
const DRUM = 10;
/** The spine of the bronze book. */
const BOOK: V3 = [11, 1.55, -10.5];

export const library: Model = {
  item: "library",
  high: 23,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(0, -11.5, 12, 9) },
    { kind: "paved", ring: circle(BOOK[0], BOOK[2], 3, 16) },
    { kind: "paved", ring: rect(0, 14.5, 36, 2.4) },
  ],
  trees: [
    [-16, -11],
    [-16, -4],
    [16, -4],
    [-13, 13.5],
    [13, 13.5],
  ],
  build(kit) {
    drum(kit);
    lantern(kit);
    for (const s of [-1, 1]) readingWing(kit, s);
    entrance(kit);
    garden(kit);
  },
  moving: [
    // A page of the big book turns, thinks, and turns back.
    {
      build(kit) {
        const [x, y, z] = BOOK;
        const page: V3[] = [
          [x, y, z - 0.75],
          [x + 1.15, y + 0.12, z - 0.75],
          [x + 1.15, y + 0.12, z + 0.75],
          [x, y, z + 0.75],
        ];
        kit.near("gold").face(page);
        kit.near("gold").face(page.toReversed());
      },
      move(m, now) {
        const t = Math.max(-1, Math.min(1, 1.7 * Math.sin(now.time * 0.45 + now.seed * 7)));
        turned(m, "z", (0.5 + 0.5 * t) * (Math.PI - 0.24) + 0.02, BOOK);
      },
    },
    flag([-13.5, 12.6, 6], "teal", "white", 0.8),
  ],
  lamps: [
    { at: [-4, 4, -12], range: 16, color: [34, 24, 13] },
    { at: [4, 4, -12], range: 16, color: [34, 24, 13] },
    { at: [BOOK[0], 3, BOOK[2]], range: 8, color: [20, 15, 9] },
  ],
};

/** Sixteen tall windows round the house, and behind them floor upon floor of books. */
function drum(kit: Kit): void {
  const n = 16;
  const turn = Math.PI / 16;
  const ringOf = (r: number, sides = n): P2[] => circle(LX, LZ, r, sides, turn);
  kit.near("stoneGrey").walls(ringOf(DRUM + 0.8), { from: 0, to: 0.5 });
  kit.near("stone").walls(ringOf(DRUM + 0.2), { from: 0.5, to: 1.7 });
  kit.near("black").walls(ringOf(DRUM - 1.1), { from: 1.7, to: 10.2, top: false });
  kit.far("stone").walls(ringOf(DRUM, 10), { from: 0, to: 1.7, top: false });
  kit.far("brickFrontPale").walls(ringOf(DRUM - 0.2, 10), { from: 1.7, to: 9.6, top: false });
  const spines = ["red", "teal", "yellow", "green", "white", "blue", "orange"] as const;
  for (let i = 0; i < n; i++) {
    // A bay's middle and the pier at its left.
    const a = (i / n) * Math.PI * 2 + Math.PI / 2 + turn * 2;
    const [sx, sz] = [Math.cos(a), Math.sin(a)];
    const yaw = Math.atan2(-sx, -sz);
    const apothem = DRUM * Math.cos(turn);
    kit.at([LX + sx * apothem, 0, LZ + sz * apothem], yaw, (k) => {
      for (const y of [1.75, 4.45, 7.15]) {
        k.near("wood").box([0, y, 0.75], [3.3, 0.16, 0.5]);
        for (let b = 0, x = -1.45; b < 7 && x < 1.3; b++) {
          const wide = 0.3 + chance(i * 9 + b, y) * 0.22;
          const high = 1.2 + chance(b * 5 + i, y + 1) * 0.9;
          const stuff = spines[Math.floor(chance(i + b * 3, y + 2) * spines.length)]!;
          k.near(stuff).facing(
            [
              [x, y + 0.08, 0.6],
              [x + wide, y + 0.08, 0.6],
              [x + wide, y + high, 0.6],
              [x, y + high, 0.6],
            ],
            [0, 0, -1],
          );
          x += wide + 0.06;
        }
      }
      // The arched head of the window, cut in stone.
      const hole = arch(0, 8.2, 2.75, 8.2, 9.55, 5);
      const head: P2[] = [[-1.6, 8.2], ...hole.toReversed(), [1.6, 8.2], [1.6, 10.3], [-1.6, 10.3]];
      k.near("stone").plate(head, [], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.5);
      k.near("teal").bars(
        hole.slice(1, -1).map(([x, y]): V3 => [x, y, -0.28]),
        0.14,
        0.08,
      );
      for (const x of [-0.5, 0.5]) k.fine("steelDark").box([x, 5.6, -0.05], [0.06, 7.8, 0.06]);
      for (const y of [4.3, 7]) k.fine("steelDark").box([0, y, -0.05], [2.9, 0.06, 0.06]);
    });
    const b = a + turn;
    const [px, pz] = [Math.cos(b), Math.sin(b)];
    kit.at([LX + px * DRUM, 0, LZ + pz * DRUM], Math.atan2(-px, -pz), (k) => {
      k.near("stone").box([0, 5.95, 0.15], [1, 8.6, 0.8], false);
      pilaster(k, 0, 1.7, 10.3, 0.55, TRIM);
    });
  }
  kit.near("stone").walls(ringOf(DRUM + 0.15), { from: 10.2, to: 11.5, top: false });
  kit.far("stone").walls(ringOf(DRUM + 0.15, 10), { from: 9.6, to: 12.25, top: false });
  kit.near("teal").walls(ringOf(DRUM + 0.22), { from: 10.55, to: 11.15, top: false });
  cornice(kit, ringOf(DRUM + 0.15), 11.5, 0.38, 0.75, TRIM);
  kit.near("zinc").flat(ringOf(DRUM + 0.15), 12.25);
  kit.far("zinc").flat(ringOf(DRUM + 0.15, 10), 12.25);
  balustrade(kit, [...ringOf(DRUM + 0.1), ringOf(DRUM + 0.1)[0]!], 12.25, TRIM, 0.75);
  for (const [x, z] of circle(LX, LZ, DRUM + 0.1, 8, turn)) urn(kit, [x, 13.4, z], 1.3, TRIM);
}

/** An attic with round eyes, a copper roof, and a glass lantern that burns at night. */
function lantern(kit: Kit): void {
  const at: V3 = [LX, 0, LZ];
  kit.near("stone").walls(circle(LX, LZ, 7, 12), { from: 12.25, to: 14.8, top: false });
  kit.far("stone").walls(circle(LX, LZ, 7, 8), { from: 12.25, to: 15.2, top: false });
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const [sx, sz] = [Math.cos(a), Math.sin(a)];
    kit.at([LX + sx * 6.77, 13.7, LZ + sz * 6.77], Math.atan2(-sx, -sz), (k) => {
      k.near("glassWarm").facing(
        circle(0, 0, 0.6, 10).map(([x, y]): V3 => [x, y, -0.04]),
        [0, 0, -1],
      );
      k.near(TRIM).plate(
        circle(0, 0, 0.85, 10),
        [circle(0, 0, 0.6, 10)],
        [0, 0, -0.1],
        [1, 0, 0],
        [0, 1, 0],
        0.2,
      );
    });
  }
  cornice(kit, circle(LX, LZ, 7, 12), 14.8, 0.38, 0.45, TRIM);
  kit.far("copper").lathe(
    at,
    [
      [15.2, 7.2],
      [17, 4.4],
    ],
    8,
  );
  kit.near("copper").lathe(
    at,
    [
      [15.2, 7.2],
      [16.2, 6.2],
      [16.9, 4.8],
      [17, 4.4],
    ],
    24,
  );
  kit.near("glassWarm").walls(circle(LX, LZ, 4.2, 12), { from: 17, to: 19.6, top: false });
  kit.far("glassWarm").walls(circle(LX, LZ, 4.3, 6), { from: 17, to: 19.6, top: false });
  for (const [x, z] of circle(LX, LZ, 4.3, 12)) kit.near(TRIM).box([x, 18.3, z], [0.28, 2.6, 0.28]);
  kit.near(TRIM).lathe(
    at,
    [
      [19.5, 4.2],
      [19.5, 4.7],
      [19.9, 4.7],
      [19.95, 4.2],
    ],
    24,
  );
  const cap: P2[] = [
    [19.9, 4.4],
    [20.7, 3.6],
    [21.4, 2.2],
    [21.8, 0.8],
  ];
  kit.near("copper").lathe(at, cap, 24);
  kit.far("copper").lathe(
    at,
    [
      [19.6, 4.6],
      [21.2, 2.8],
      [22.2, 0.1],
    ],
    8,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.near("gold").bars(
      cap.map(([y, r]): V3 => [LX + Math.cos(a) * r, y + 0.04, LZ + Math.sin(a) * r]),
      0.12,
      0.08,
    );
  }
  kit.near("gold").lathe(
    at,
    [
      [21.7, 0.8],
      [22.1, 0.35],
      [22.5, 0.5],
      [23, 0.04],
    ],
    10,
  );
}

function readingWing(kit: Kit, s: number): void {
  const [x, z] = [s * 13.5, 6];
  const out = rect(x, z, 9, 10);
  body(kit, out, 0, 7.4, "stone", "brickFrontPale");
  const [front, back, left, right] = faces(x, z, 9, 10);
  const outer = s < 0 ? left : right;
  for (const face of [front, back, outer])
    on(kit, face, (k) => {
      const long = face === front ? 7 : face.long;
      const shift = face === front ? (s < 0 ? -0.8 : 0.8) : 0;
      for (const u of bays(long, 2)) window(k, u + shift, 1.5, 2, 4.2, "arch", TRIM);
      for (const u of [-face.long / 2 + 0.45, face.long / 2 - 0.45])
        pilaster(k, u, 0.5, 6.6, 0.7, TRIM);
    });
  kit.near("stoneGrey").walls(rect(x, z, 9.3, 10.3), { from: 0, to: 0.5 });
  kit.near("teal").walls(rect(x, z, 9.14, 10.14), { from: 6.5, to: 7.1, top: false });
  cornice(kit, out, 7.1, 0.45, 0.55, TRIM);
  kit.both("zinc").flat(out, 7.7);
  balustrade(
    kit,
    s < 0
      ? [
          [x + 4, 1],
          [x - 4.5, 1],
          [x - 4.5, 11],
          [x + 4, 11],
        ]
      : [
          [x - 4, 1],
          [x + 4.5, 1],
          [x + 4.5, 11],
          [x - 4, 11],
        ],
    7.65,
    TRIM,
  );
  mast(kit, [-13.5, 7.7, 6], 5);
}

/** Steps, four columns, and two lions; one of them has got to the age of glasses. */
function entrance(kit: Kit): void {
  const face = LZ - DRUM;
  kit.near("stoneGrey").box([0, 0.85, face - 1], [9.6, 1.7, 3], false);
  kit.far("stoneGrey").walls(rect(0, face - 1, 9.6, 3), { from: 0, to: 1.7 });
  const steps = 9;
  for (let i = 0; i < steps; i++)
    kit
      .near("stoneGrey")
      .box(
        [0, ((i + 0.5) * 1.7) / steps, face - 2.5 - (steps - i - 0.5) * 0.34],
        [7.4, 1.7 / steps, 0.34],
        false,
      );
  for (const x of [-4, -1.6, 1.6, 4]) column(kit, [x, 1.7, face - 1.7], 7.4, 0.46, TRIM);
  kit.both("stone").box([0, 9.65, face - 0.9], [9.6, 1.1, 2.4]);
  kit.near("teal").box([0, 9.2, face - 2.12], [9.6, 0.16, 0.06]);
  pediment(kit, [0, 10.2, face - 1.9], 9.6, 2.4, 2.8, { trim: TRIM });
  sign(kit.near("sign"), "library", [0, 9.7, face - 2.13], 3.8, 0.9);
  sign(kit.near("sign"), "book", [0, 11.15, face - 1.72], 1.1, 1.1);
  urn(kit, [0, 12.8, face - 1.9], 1.1, "gold");
  door(
    kit,
    { at: [0, 1.7, face + 0.2] },
    { wide: 2.6, high: 4.2, steps: 0, trim: TRIM, leaf: "wood" },
  );
  for (const x of [-5.3, 5.3]) lion(kit, [x, 0, face - 4], x > 0);
}

function lion(kit: Kit, [x, , z]: V3, reads: boolean): void {
  kit.near("stone").box([x, 0.65, z], [1.6, 1.3, 2.6], false);
  kit.near(TRIM).box([x, 1.38, z], [1.85, 0.16, 2.85]);
  const s = kit.near("stoneGrey");
  // Couchant: haunches behind, paws out in front, the mane held high.
  ball(s, [x, 1.82, z + 0.45], [0.55, 0.45, 0.85], 10, 5);
  for (const u of [-0.32, 0.32]) s.box([x + u, 1.62, z - 0.75], [0.26, 0.3, 1]);
  s.bar([x, 1.8, z - 0.2], [x, 2.35, z - 0.5], 0.6, 0.5);
  ball(s, [x, 2.5, z - 0.5], [0.56, 0.58, 0.42], 12, 5);
  ball(s, [x, 2.48, z - 0.82], [0.32, 0.34, 0.26], 10, 4);
  s.box([x, 2.36, z - 1.06], [0.3, 0.22, 0.18]);
  kit.fine("black").box([x, 2.46, z - 1.16], [0.14, 0.08, 0.04]);
  for (const u of [-0.3, 0.3]) s.box([x + u, 3.02, z - 0.55], [0.18, 0.2, 0.1]);
  for (const u of [-0.13, 0.13]) kit.fine("black").box([x + u, 2.6, z - 1.08], [0.08, 0.06, 0.04]);
  if (!reads) return;
  for (const u of [-0.17, 0.17])
    kit.near("lineDark").line(
      circle(x + u, 2.58, 0.15, 10)
        .concat([[x + u + 0.15, 2.58]])
        .map(([a, b]): V3 => [a, b, z - 1.16]),
      0.028,
    );
  kit.near("lineDark").line(
    [
      [x - 0.03, 2.62, z - 1.16],
      [x + 0.03, 2.62, z - 1.16],
    ],
    0.028,
  );
}

/** The reading garden: the bronze book, benches, people who are somewhere else, and a plea. */
function garden(kit: Kit): void {
  const [x, y, z] = BOOK;
  kit.near("stone").box([x, 0.7, z], [1.6, 1.4, 1.4], false);
  kit.near("bronze").box([x, y - 0.1, z], [2.6, 0.12, 1.75]);
  for (const side of [-1, 1])
    kit.near("plasterWhite").facing(
      [
        [x, y - 0.02, z - 0.75],
        [x + side * 1.18, y + 0.08, z - 0.75],
        [x + side * 1.18, y + 0.08, z + 0.75],
        [x, y - 0.02, z + 0.75],
      ],
      [0, 1, 0],
    );
  for (let i = 0; i < 6; i++)
    for (const side of [-0.6, 0.6])
      kit.fine("black").box([x + side, y + 0.07, z - 0.5 + i * 0.2], [0.8, 0.02, 0.03]);
  for (const [u, v, yaw, coat] of [
    [-10, -9, -Math.PI / 2, "red"],
    [-10, -12.5, -Math.PI / 2, "teal"],
    [14.5, -10.5, Math.PI / 2, "blue"],
  ] as const) {
    bench(kit, { at: [u, 0, v], yaw });
    sitter(kit, [u, 0.5, v], yaw, coat);
    kit
      .fine("white")
      .box([u - Math.sin(yaw) * 0.35, 0.85, v - Math.cos(yaw) * 0.35], [0.08, 0.24, 0.32]);
  }
  sitter(kit, [-13, 0.1, -13], 0.6, "yellow");
  kit.near("steelDark").bar([-6.8, 0, -13.5], [-6.8, 1.4, -13.5], 0.08);
  sign(kit.near("sign"), "quiet", [-6.8, 1.65, -13.56], 1.9, 0.5);
  for (const s of [-1, 1]) {
    hedge(kit, [s * 19.3, -15], [s * 19.3, 14], 1.1);
    hedge(kit, [s * 19, -15.2], [s * 8, -15.2], 0.8);
    lampPost(kit, [s * 6.5, 0, -15], 3.8);
  }
  hedge(kit, [-18.5, 15.3], [18.5, 15.3], 1.1);
}

// The high school.
/** Its clock, and where the ball leaves a hand and where it drops in. */
const CLOCK: V3 = [7, 15.2, -0.2];
const HAND: V3 = [21, 2, -11];
const HOOP: V3 = [21, 3.05, -17.2];

export const highSchool: Model = {
  item: "high-school",
  high: 19,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-11, -8, 40, 22) },
    { kind: "basketball", ring: rect(21, -11.5, 15, 14) },
    { kind: "paved", ring: rect(21, -2.5, 18, 3) },
  ],
  trees: [
    [-28, 16.5],
    [-19, 16.5],
    [-10, 16.5],
    [-1, 16.5],
    [8, 14],
  ],
  build(kit) {
    slab(kit);
    stairTower(kit);
    gym(kit);
    schoolYard(kit);
  },
  moving: [
    // Five minutes late, since 1970.
    ...hands(CLOCK, 0, 1.2, 5 / 60),
    // In it goes, every time.
    {
      build(kit) {
        ball(kit.near("orange"), HAND, [0.26, 0.26, 0.26], 8, 4);
        kit.fine("black").box(HAND, [0.54, 0.03, 0.03]);
      },
      move(m, now) {
        const p = (now.time * 0.33 + now.seed) % 1;
        let [y, z] = [HAND[1], HAND[2]];
        if (p < 0.4) {
          const t = p / 0.4;
          z = HAND[2] + (HOOP[2] - HAND[2]) * t;
          y = HAND[1] + (HOOP[1] + 0.2 - HAND[1]) * t + 9 * t * (1 - t);
        } else if (p < 0.55) {
          // Through the net, to the ground.
          const t = (p - 0.4) / 0.15;
          z = HOOP[2];
          y = HOOP[1] + 0.2 - (HOOP[1] + 0.2 - 0.3) * t * t;
        } else {
          // Three bounces home.
          const t = (p - 0.55) / 0.45;
          z = HOOP[2] + (HAND[2] - HOOP[2]) * t;
          y = 0.3 + (HAND[1] - 0.3) * t + Math.abs(Math.sin(t * Math.PI * 3)) * 1.3 * (1 - t);
        }
        turned(m, "y", 0, [0, 0, 0]);
        moved(m, 0, y - HAND[1], z - HAND[2]);
      },
    },
    flag([-31, 9, -16], "teal", "white"),
  ],
  lamps: [
    { at: [-10, 3, -1], range: 20, color: [30, 28, 24] },
    { at: [21, 6, -11], range: 16, color: [28, 24, 18] },
  ],
};

/** Three floors of the poor years on thin legs, with the honesty of concrete. */
function slab(kit: Kit): void {
  const [x, z, w, d] = [-12, 6.5, 32, 11];
  const all = rect(x, z, w, d);
  kit.near("slabFront").walls(all, { from: 3.6, to: 13.8, top: false });
  kit.far("slabFront").walls(all, { from: 3.6, to: 13.8, top: false });
  kit.both("concrete").box([x, 3.4, z], [w + 0.6, 0.45, d + 0.6]);
  kit.near("teal").walls(rect(x, z, w + 0.7, d + 0.7), { from: 3.3, to: 3.65, top: false });
  // Slabs that keep the sun off, and fins at the ends.
  for (const y of [7, 10.4]) kit.both("concrete").box([x, y, z - d / 2 - 0.35], [w, 0.18, 0.7]);
  for (let i = 0; i <= 10; i++)
    kit.near("concrete").box([x - w / 2 + (i * w) / 10, 8.7, z - d / 2 - 0.2], [0.18, 10.1, 0.4]);
  for (const e of [-w / 2 - 0.2, w / 2 + 0.2])
    kit.both("concrete").box([x + e, 8.85, z], [0.4, 10.9, d + 0.8], false);
  kit.both("gravel").flat(all, 13.8);
  kit.both("concrete").walls(rect(x, z, w + 0.5, d + 0.5), { from: 13.6, to: 14.4, top: false });
  kit
    .near("concrete")
    .flat(rect(x, z, w + 0.5, d + 0.5), 14.4, true, [rect(x, z, w - 0.3, d - 0.3)]);
  clutter(kit, [x, z, w, d], 13.8, 9, 5);
  for (let i = 0; i <= 6; i++) {
    const u = x - w / 2 + 1 + (i * (w - 2)) / 6;
    for (const v of [z - d / 2 + 0.6, z + d / 2 - 0.6])
      kit.near("concrete").lathe(
        [u, 0, v],
        [
          [0, 0.22],
          [3.2, 0.34],
        ],
        8,
      );
    if (i % 2 === 0)
      kit
        .far("concrete")
        .walls(rect(u, z - d / 2 + 0.6, 0.5, 0.5), { from: 0, to: 3.2, top: false });
  }
  // The way in, between the legs.
  body(kit, rect(x, z + 2, 18, 6), 0, 3.2, "glassFront", "glassFront");
  door(kit, { at: [x, 0, z - 1] }, { wide: 3, high: 2.7, steps: 1, trim: "concrete" });
  sign(kit.near("sign"), "high-school", [x, 3.95, z - d / 2 - 0.75], 6, 1.2);
  // Somebody's way out: ties, knotted.
  const ties = ["red", "blue", "teal", "yellow", "green", "red", "blue", "black"] as const;
  const [rx, rz] = [-24.3, z - d / 2 - 0.78];
  ties.forEach((stuff, i) => {
    const [top, sway] = [11.6 - i * 1.02, Math.sin(i * 2.1) * 0.14];
    kit.near(stuff).bar([rx - sway, top, rz], [rx + sway, top - 1, rz], 0.2, 0.06);
    kit.near(stuff).box([rx + sway, top - 1.02, rz], [0.34, 0.2, 0.14]);
  });
  kit.near("black").box([rx, 12, z - d / 2 - 0.04], [1.6, 1.2, 0.1]);
  kit.near("white").box([rx - 1.1, 12, z - d / 2 - 0.3], [0.08, 1.3, 0.8]);
}

/** The new stair, in timber, taller than what it serves, and with the clock. */
function stairTower(kit: Kit): void {
  const out = rect(7, 4.5, 6, 9);
  kit.near("wood").walls(out, { from: 0, to: 17.2, top: false });
  kit.far("wood").walls(out, { from: 0, to: 17.2, top: false });
  kit.both("grass").flat(out, 17.25);
  kit.both("teal").walls(rect(7, 4.5, 6.3, 9.3), { from: 17, to: 17.6, top: false });
  kit.near("glassFront").walls(rect(7, -0.06, 2.6, 0.1), { from: 0.3, to: 13.4, top: false });
  for (const x of [5.6, 8.4]) kit.near("wood").box([x, 7, -0.2], [0.25, 13.6, 0.4]);
  for (let y = 0.6; y < 13; y += 0.62)
    for (const [a, b] of [
      [4.15, 5.35],
      [8.65, 9.85],
    ] as const)
      kit.fine("woodGrey").box([(a + b) / 2, y, -0.06], [b - a, 0.14, 0.1]);
  dial(kit, CLOCK, 0, 1.2, "wood");
  door(kit, { at: [7, 0, -0.2] }, { wide: 2, high: 2.6, steps: 1, trim: "wood" });
}

/** The gymnasium: pale brick below, a vault of zinc above, a great window in each end. */
function gym(kit: Kit): void {
  const [x0, x1, z0, z1] = [13, 30, -1, 18];
  const [mid, half] = [(x0 + x1) / 2, (x1 - x0) / 2];
  const out = rect(mid, (z0 + z1) / 2, x1 - x0, z1 - z0);
  kit.near("brickPale").walls(out, { from: 0, to: 6.4, top: false });
  kit.far("brickPale").walls(out, { from: 0, to: 6.4, top: false });
  const curve = Array.from({ length: 13 }, (_, i): P2 => {
    const a = Math.PI * (1 - i / 12);
    return [mid + Math.cos(a) * half, 6.4 + Math.sin(a) * 4];
  });
  const sheet = (stuff: "near" | "far", a: P2, b: P2): void => {
    kit[stuff]("zinc").facing(
      [
        [a[0], a[1], z0 - 0.4],
        [b[0], b[1], z0 - 0.4],
        [b[0], b[1], z1 + 0.4],
        [a[0], a[1], z1 + 0.4],
      ],
      [a[0] + b[0] - 2 * mid, a[1] + b[1] - 12.8, 0],
    );
  };
  for (let i = 1; i < 13; i++) sheet("near", curve[i - 1]!, curve[i]!);
  for (let i = 3; i < 13; i += 3) sheet("far", curve[i - 3]!, curve[i]!);
  for (const [z, look] of [
    [z0, -1],
    [z1, 1],
  ] as const) {
    kit.both("brickPale").facing(
      curve.filter((_, i) => i % 2 === 0).map(([a, b]): V3 => [a, b, z]),
      [0, 0, look],
    );
    kit.near("glassWarm").facing(
      curve.map(([a, b]): V3 => [
        mid + (a - mid) * 0.72,
        4 + (b - 6.4) * 0.82 + 2.4,
        z + look * 0.05,
      ]),
      [0, 0, look],
    );
    for (let u = -4; u <= 4; u += 2)
      kit.near("teal").box([mid + u, 7.6, z + look * 0.09], [0.14, 2.6 - Math.abs(u) * 0.2, 0.06]);
    kit.near("teal").bars(
      curve.map(([a, b]): V3 => [a, b + 0.06, z + look * 0.4]),
      0.25,
      0.22,
    );
  }
  for (const [x, look] of [
    [x0, -1],
    [x1, 1],
  ] as const)
    for (let i = 0; i < 6; i++) {
      const z = z0 + 2 + i * 3;
      kit.near("glassWarm").box([x + look * 0.03, 4.6, z], [0.06, 2, 1.6]);
      kit.near("concrete").box([x + look * 0.15, 3.2, z + 1.5], [0.3, 6.4, 0.45], false);
    }
  kit.near("teal").walls(rect(mid, (z0 + z1) / 2, x1 - x0 + 0.14, z1 - z0 + 0.14), {
    from: 5.7,
    to: 6.3,
    top: false,
  });
  door(
    kit,
    { at: [mid, 0, z0] },
    { wide: 2.6, high: 2.7, steps: 1, trim: "concrete", leaf: "teal" },
  );
}

function hoop(kit: Kit, z: number, to: number): void {
  const x = HOOP[0];
  kit.near("steelDark").bar([x, 0, z - to * 0.9], [x, 3.4, z - to * 0.9], 0.16);
  kit.near("steelDark").bar([x, 3.3, z - to * 0.9], [x, 3.3, z - to * 0.4], 0.1);
  kit.near("white").box([x, 3.4, z - to * 0.38], [1.8, 1.05, 0.08]);
  kit.fine("red").box([x, 3.3, z - to * 0.33], [0.6, 0.45, 0.02]);
  const rim = circle(x, z, 0.36, 10).concat([[x + 0.36, z]]);
  kit.near("lineYellow").line(
    rim.map(([a, b]): V3 => [a, HOOP[1], b]),
    0.035,
  );
  for (let i = 0; i < 10; i += 2)
    kit.fine("lineWhite").line(
      [
        [rim[i]![0], HOOP[1], rim[i]![1]],
        [x + (rim[i]![0] - x) * 0.6, HOOP[1] - 0.45, z + (rim[i]![1] - z) * 0.6],
      ],
      0.012,
    );
}

function schoolYard(kit: Kit): void {
  hoop(kit, HOOP[2], 1);
  hoop(kit, -5.4, -1);
  figure(kit, { at: [21, 0, -10.5] }, "red", "white");
  figure(kit, { at: [17.5, 0, -12], yaw: -1.9 }, "blue", "white");
  figure(kit, { at: [24.5, 0, -13.5], yaw: 1.2 }, "green", "white");
  // The bicycles' roof.
  for (const x of [-28, -23, -18]) {
    kit.near("steelDark").box([x, 1.2, -14.6], [0.14, 2.4, 0.14], false);
    kit.near("steelDark").bar([x, 2.35, -14.6], [x, 2.6, -16.4], 0.1);
  }
  kit.both("zinc").facing(
    [
      [-29, 2.75, -16.8],
      [-17, 2.75, -16.8],
      [-17, 2.4, -14],
      [-29, 2.4, -14],
    ],
    [0, 1, 0],
  );
  kit.near("teal").facing(
    [
      [-29, 2.7, -16.8],
      [-17, 2.7, -16.8],
      [-17, 2.35, -14],
      [-29, 2.35, -14],
    ],
    [0, -1, 0],
  );
  bicycles(kit, { at: [-23, 0, -15.6] }, 15);
  // Two lamps, a cable, and on it a pair of shoes that will never come down.
  const [a, b]: [V3, V3] = [
    [-10, 5.4, -13],
    [2, 5.4, -13],
  ];
  for (const [x] of [a, b]) lampPost(kit, [x, 0, -13], 5.2);
  const sag: V3 = [-4, 4.7, -13];
  kit.near("lineDark").line([a, sag, b], 0.025);
  for (const [dx, drop, stuff] of [
    [-0.25, 0.75, "red"],
    [0.3, 0.55, "red"],
  ] as const) {
    kit.near("lineWhite").line(
      [
        [sag[0] + dx * 0.2, sag[1], -13],
        [sag[0] + dx, sag[1] - drop, -13],
      ],
      0.018,
    );
    kit.near(stuff).box([sag[0] + dx, sag[1] - drop - 0.12, -13.05], [0.24, 0.22, 0.5]);
    kit.near("white").box([sag[0] + dx, sag[1] - drop - 0.24, -13.05], [0.27, 0.07, 0.54]);
  }
  for (const x of [-18, -13, 0]) {
    bench(kit, { at: [x, 0, -7], yaw: Math.PI });
    kit.near("concrete").box([x + 2.4, 0.3, -7], [1.2, 0.6, 1.2], false);
    bush(kit, [x + 2.4, 0.5, -7], 0.6);
  }
  for (const [x, z, coat] of [
    [-8, -4, "black"],
    [-7.2, -4.6, "yellow"],
    [-15, -10, "teal"],
    [4, -9, "red"],
  ] as const)
    figure(kit, { at: [x, 0, z], yaw: chance(x, z) * 6 }, coat, "blue");
  mast(kit, [-31, 0, -16], 9.2);
  fence(
    kit,
    [
      [-16, 0, -19.4],
      [-31.4, 0, -19.4],
      [-31.4, 0, 19.4],
      [31.4, 0, 19.4],
      [31.4, 0, -19.4],
      [-6, 0, -19.4],
    ],
    1.4,
    "lineGreen",
  );
  hedge(kit, [-30.4, -9], [-30.4, 13], 1);
}

export const campusModels: readonly Model[] = [university, library, highSchool];
