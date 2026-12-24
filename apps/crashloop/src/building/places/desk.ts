/** The open office with your own corner at the window. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import {
  duct,
  lockers,
  officeChair,
  piece,
  plant,
  sprinklers,
  table,
  tipped,
  vent,
} from "../furnish";
import { local, type RoomKit } from "../kit";
import { shine } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";
import { neon } from "./signs";

const Y = 4;
/** Middle of the two islands of four desks. */
const ISLANDS = [
  [20.9, 10.3],
  [26.6, 4.9],
] as const;
/** Chairs: x, z, which way they face. */
const CHAIRS: readonly (readonly [number, number, number])[] = [
  [20.2, 9.2, 0.25],
  [21.4, 9.1, -0.4],
  [20.3, 11.4, Math.PI + 0.1],
  [25.9, 3.85, -0.1],
  [27.2, 3.8, 0.7],
  [25.9, 6.0, Math.PI - 0.3],
  [27.1, 6.1, Math.PI],
  [25.0, 9.75, -1.0],
];
/** The one that lost a castor. */
const BROKEN = [21.6, 11.45] as const;

function island(r: RoomKit, x: number, z: number, seed: number): void {
  const rand = random(seed);
  for (const u of [-0.6, 0.6])
    for (const v of [-0.35, 0.35]) table(r, [x + u, Y, z + v], 0, [1.19, 0.74, 0.695]);
  for (const u of [-0.6, 0.6]) {
    r.slab(
      r.m.fabricBlue,
      [x + u - 0.57, Y + 0.78, z - 0.018],
      [x + u + 0.57, Y + 1.16, z + 0.018],
      0.012,
    );
    r.slab(r.m.steel, [x + u - 0.45, Y + 0.735, z - 0.012], [x + u - 0.41, Y + 0.8, z + 0.012]);
    r.slab(r.m.steel, [x + u + 0.41, Y + 0.735, z - 0.012], [x + u + 0.45, Y + 0.8, z + 0.012]);
  }
  // A drawer unit under two of the four, and the cable spine under all.
  for (const [u, v] of [
    [-0.9, 0.35],
    [0.9, -0.35],
  ] as const)
    lockers(r, [x + u, Y, z + v - 0.25], 0, [0.4, 0.6, 0.5], 1, 3, r.m.paintWhite);
  r.slab(r.m.plasticBlack, [x - 1.05, Y + 0.56, z - 0.07], [x + 1.05, Y + 0.6, z + 0.07]);
  for (let i = 0; i < 4; i++) {
    const u = -0.8 + i * 0.52;
    r.mesh(r.m.cableBlack, false).pipe(
      [
        [x + u, Y + 0.58, z],
        [x + u + (rand() - 0.5) * 0.2, Y + 0.2, z + (rand() - 0.5) * 0.2],
        [x + u + (rand() - 0.5) * 0.3, Y + 0.012, z + (rand() - 0.5) * 0.3],
      ],
      0.006,
      5,
    );
  }
}

/** Five castors less one: it leans to where the fifth was. */
function brokenChair(r: RoomKit): void {
  const [x, z] = BROKEN;
  const yaw = Math.PI - 0.35;
  const at = (i: number): V3 => {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    return local([x, Y, z], yaw, Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31);
  };
  const [gone, a, b] = [at(0), at(1), at(4)];
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const axis: V3 = [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l];
  const sign = axis[2] * (gone[0] - a[0]) - axis[0] * (gone[2] - a[2]) > 0 ? -1 : 1;
  const drop = (m: MaterialId, p: V3): boolean =>
    m === r.m.rubber && Math.hypot(p[0] - gone[0], p[2] - gone[2]) < 0.06;
  officeChair(tipped(r, a, axis, sign * 0.21, drop), [x, Y, z], yaw, r.m.fabricOrange);
}

/** A roller blind down to `drop` below its box. `skew` is how far its right end hangs lower. */
function blind(r: RoomKit, at: V3, yaw: number, w: number, drop: number, skew = 0): void {
  const f = piece(r, at, yaw);
  f.box(r.m.paintWhite, [0, 0.045, 0.02], [w / 2, 0.045, 0.035], 0.012);
  const h = w / 2 - 0.035;
  const cloth = r.mesh(r.m.fabricCream);
  const corners = [
    f.p(-h, 0, 0.012),
    f.p(h, 0, 0.012),
    f.p(h, -drop - skew, 0.012),
    f.p(-h, -drop, 0.012),
  ];
  const out: V3 = [Math.sin(yaw), 0, Math.cos(yaw)];
  cloth.face(corners, out);
  cloth.face(corners, [-out[0], 0, -out[2]]);
  f.pipe(
    r.m.steel,
    [
      [-h, -drop, 0.012],
      [h, -drop - skew, 0.012],
    ],
    0.012,
    8,
  );
  const cord = skew
    ? ([
        [h, 0, 0.04],
        [h + 0.02, -0.5, 0.06],
        [h - 0.09, -0.78, 0.07],
        [h - 0.04, -0.62, 0.075],
      ] as const)
    : ([
        [h, 0, 0.04],
        [h, -1.3, 0.05],
      ] as const);
  f.pipe(r.m.plasticWhite, cord, 0.004, 5);
  if (!skew) f.box(r.m.plasticWhite, [h, -1.33, 0.05], [0.01, 0.03, 0.01], 0.008);
}

function coatStand(r: RoomKit, at: V3): void {
  const f = piece(r, at, 0.4);
  f.lathe(
    r.m.darkSteel,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.24],
      [0.02, 0.23],
      [0.035, 0.03],
    ],
    20,
  );
  f.pipe(
    r.m.walnut,
    [
      [0, 0.02, 0],
      [0, 1.78, 0],
    ],
    0.025,
    10,
  );
  f.lathe(
    r.m.brass,
    [0, 1.78, 0],
    [
      [0, 0.025],
      [0.02, 0.035],
      [0.055, 0.001],
    ],
    12,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = i % 2 ? 1.6 : 1.7;
    f.pipe(
      r.m.walnut,
      [
        [0, y - 0.05, 0],
        [c * 0.13, y, s * 0.13],
        [c * 0.15, y + 0.05, s * 0.15],
      ],
      0.012,
      6,
    );
  }
  // A jacket that was left behind in spring, and a scarf.
  f.box(r.m.fabricGreen, [0.13, 1.35, 0.02], [0.05, 0.3, 0.19], 0.045);
  f.box(r.m.fabricGreen, [0.14, 1.25, 0.21], [0.035, 0.24, 0.045], 0.03);
  f.box(r.m.fabricGreen, [0.14, 1.28, -0.17], [0.035, 0.24, 0.045], 0.03);
  f.box(r.m.fabricRed, [-0.13, 1.3, -0.03], [0.02, 0.36, 0.05], 0.015);
}

/** The printer everybody avoids, on its cabinet, with a ream and what it spat out. */
function printer(r: RoomKit, at: V3): void {
  const { m } = r;
  lockers(r, [at[0], at[1], at[2] - 0.3], 0, [1.1, 0.6, 0.6], 2, 1, m.paintWhite);
  const f = piece(r, [at[0], at[1] + 0.6, at[2]], 0);
  f.box(m.plasticGrey, [-0.12, 0.16, 0], [0.3, 0.16, 0.26], 0.025);
  f.box(m.plasticBlack, [-0.12, 0.17, 0.262], [0.22, 0.035, 0.004], 0.002);
  f.box(m.paper, [-0.12, 0.155, 0.32], [0.105, 0.002, 0.07], 0);
  f.box(m.plasticWhite, [-0.12, 0.35, -0.02], [0.29, 0.03, 0.24], 0.015);
  f.box(m.plasticBlack, [0.08, 0.325, 0.2], [0.08, 0.008, 0.05], 0.005, -0.1);
  r.glow([1.6, 0.5, 0.02]).box(f.p(0.1, 0.336, 0.2), [0.025, 0.002, 0.012]);
  f.box(m.paper, [0.34, 0.03, 0.02], [0.11, 0.03, 0.15], 0.004, 0.2);
  for (let i = 0; i < 5; i++)
    f.box(
      m.paper,
      [-0.5 + i * 0.13, -0.598 + i * 0.001, 0.55 + (i % 3) * 0.14],
      [0.105, 0.0008, 0.148],
      0,
      i * 1.3,
      false,
    );
}

function deadPlant(r: RoomKit, at: V3): void {
  const f = piece(r, at, 0);
  f.lathe(
    r.m.terracotta,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.12],
      [0.26, 0.18],
      [0.29, 0.18],
      [0.29, 0.16],
      [0.24, 0.155],
    ],
    20,
  );
  f.lathe(
    r.m.soil,
    [0, 0, 0],
    [
      [0.245, 0.158],
      [0.255, 0.001],
    ],
    16,
  );
  const rand = random(31);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = 0.1 + rand() * 0.2;
    const h = 0.45 + rand() * 0.45;
    f.pipe(
      r.m.cardboard,
      [
        [c * 0.03, 0.25, s * 0.03],
        [c * out * 0.5, h, s * out * 0.5],
        [c * out, h - rand() * 0.2, s * out],
      ],
      0.006,
      5,
    );
  }
  for (let i = 0; i < 9; i++) {
    const [u, v] = [(rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7];
    if (Math.hypot(u, v) > 0.2)
      f.box(r.m.cardboard, [u, 0.004, v], [0.035, 0.002, 0.015], 0, rand() * 3, false);
  }
}

function beanbag(r: RoomKit, at: V3): void {
  const f = piece(r, at, 0);
  f.lathe(
    r.m.fabricOrange,
    [0, 0, 0],
    [
      [0, 0.001],
      [0.01, 0.34],
      [0.09, 0.45],
      [0.22, 0.43],
      [0.33, 0.32],
      [0.36, 0.16],
      [0.3, 0.001],
    ],
    28,
  );
  f.lathe(
    r.m.fabricOrange,
    [-0.04, 0.24, -0.17],
    [
      [0, 0.27],
      [0.14, 0.29],
      [0.28, 0.2],
      [0.36, 0.001],
    ],
    24,
  );
}

function standingLamp(r: RoomKit, at: V3): void {
  const f = piece(r, at, 0);
  const group = r.kit.group();
  f.lathe(
    r.m.brass,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.18],
      [0.025, 0.17],
      [0.035, 0.02],
    ],
    24,
  );
  f.pipe(
    r.m.brass,
    [
      [0, 0.02, 0],
      [0, 1.62, 0],
    ],
    0.014,
    10,
  );
  f.lathe(
    r.m.fabricCream,
    [0, 1.42, 0],
    [
      [0, 0.22],
      [0.3, 0.15],
      [0.3, 0.14],
      [0.001, 0.21],
    ],
    28,
  );
  r.glow([5, 3.6, 2.2], undefined, group).box(f.p(0, 1.52, 0), [0.04, 0.06, 0.04], 0.03);
  shine(r, f.p(0, 1.42, 0), {
    group,
    tint: [1, 0.74, 0.46],
    strength: 0.3,
    outer: 1.2,
    range: 3.5,
  });
}

function build(r: RoomKit): void {
  neon(r, "IT WORKED YESTERDAY", [18.33, Y + 2.7, 8.2], "+x", 0.34, [0.75, 0.9, 1]);
  const { m } = r;
  ISLANDS.forEach(([x, z], i) => island(r, x, z, 5 + i));
  CHAIRS.forEach(([x, z, yaw], i) =>
    officeChair(r, [x, Y, z], yaw, [m.fabricGrey, m.fabricBlue, m.fabricGrey][i % 3]),
  );
  brokenChair(r);

  // Your corner: a rug, a side desk and a cable that goes where it wants.
  r.slab(m.fabricRed, [22.3, Y, 8.9], [25.7, Y + 0.008, 12.3], 0.003);
  r.slab(m.fabricCream, [22.45, Y + 0.003, 9.05], [25.55, Y + 0.011, 12.15], 0.002);
  r.slab(m.fabricRed, [22.6, Y + 0.006, 9.2], [25.4, Y + 0.014, 12.0], 0.002);
  table(r, [22.65, Y, 10.95], 0, [1.3, 0.75, 0.7], m.walnut);
  lockers(r, [22.25, Y, 10.65], 0, [0.42, 0.6, 0.55], 1, 3, m.paintWhite);
  r.mesh(m.cableYellow, false).pipe(
    [
      [23.6, Y + 0.93, 11.2],
      [23.4, Y + 0.3, 11.35],
      [23.0, Y + 0.02, 11.55],
      [22.4, Y + 0.02, 11.4],
      [21.9, Y + 0.02, 11.75],
    ],
    0.007,
    5,
  );
  standingLamp(r, [25.3, Y, 11.55]);

  lockers(r, [20.1, Y, 2.3], 0, [3, 1.8, 0.5], 6, 1, m.paintGrey, m.paintBlue);
  for (let i = 0; i < 6; i++) {
    const x = 18.85 + i * 0.5;
    r.slab(m.plasticBlack, [x - 0.245, Y + 0.07, 2.799], [x - 0.238, Y + 1.79, 2.821], 0, false);
    if (i === 5) continue;
    for (let k = 0; k < 4; k++)
      r.slab(
        m.plasticBlack,
        [x - 0.11, Y + 1.5 + k * 0.045, 2.8],
        [x + 0.11, Y + 1.515 + k * 0.045, 2.821],
        0.002,
        false,
      );
    r.slab(m.paper, [x - 0.06, Y + 1.36, 2.8], [x + 0.06, Y + 1.42, 2.822], 0.002, false);
  }
  printer(r, [27.55, Y, 8.6]);
  // A low cabinet with a plant parts the walkway from the desks.
  lockers(r, [22.4, Y, 6.4], Math.PI, [1.4, 0.82, 0.42], 3, 1, m.paintWhite);
  r.slab(m.walnut, [21.68, Y + 0.82, 5.96], [23.12, Y + 0.85, 6.42], 0.006);
  plant(r, [21.98, Y + 0.85, 6.19], 0.55, 27, m.plasticWhite);
  for (const [x, z] of [
    [22.4, 11.35],
    [25.2, 4.3],
    [19.45, 10.2],
  ] as const)
    piece(r, [x, Y, z], 0).lathe(
      m.perforated,
      [0, 0, 0],
      [
        [0, 0.001],
        [0, 0.12],
        [0.32, 0.15],
        [0.33, 0.142],
        [0.02, 0.112],
      ],
      18,
    );
  // One door does not shut.
  const door = piece(r, [21.1, Y, 2.8], -0.5);
  door.box(m.paintBlue, [0.24, 0.93, 0.012], [0.23, 0.84, 0.009], 0.003);
  coatStand(r, [25.75, Y, 2.68]);

  for (const [from, to] of [
    [19.2, 22.9],
    [25.1, 27.5],
  ] as const) {
    const w = to - from;
    lockers(
      r,
      [(from + to) / 2, Y, 14],
      Math.PI,
      [w, 0.63, 0.45],
      Math.round(w / 0.6),
      1,
      m.paintWhite,
    );
    r.slab(m.oak, [from - 0.02, Y + 0.63, 13.53], [to + 0.02, Y + 0.66, 14], 0.006);
  }
  lockers(r, [29.7, Y, 10.3], -Math.PI / 2, [4.2, 0.63, 0.42], 7, 1, m.paintWhite);
  r.slab(m.oak, [29.25, Y + 0.63, 8.18], [29.7, Y + 0.66, 12.42], 0.006);
  plant(r, [29.45, Y + 0.66, 11.9], 0.55, 3, m.terracotta);
  plant(r, [19.5, Y + 0.66, 13.75], 0.4, 8);
  plant(r, [29.2, Y, 13.45], 1.7, 12);
  deadPlant(r, [18.65, Y, 6.55]);
  beanbag(r, [28.35, Y, 12.45]);

  const drops = [1.15, 0.45, 0.45, 1.7, 0.25, 0.9];
  drops.forEach((drop, i) =>
    blind(
      r,
      [19 + (i + 0.5) * (10 / 6), Y + 3.2, 14],
      Math.PI,
      10 / 6 - 0.03,
      drop,
      i === 3 ? 0.32 : 0,
    ),
  );
  [0.7, 0.7, 1.5, 0.35].forEach((drop, i) =>
    blind(r, [29.7, Y + 3.2, 6.1 + (i + 0.5) * 1.75], -Math.PI / 2, 1.72, drop),
  );

  vent(r, [22.5, Y + 3.7, 6.3]);
  vent(r, [27.9, Y + 3.7, 10.2]);
  duct(
    r,
    [
      [19.4, Y + 3.58, 2.3],
      [19.4, Y + 3.58, 14],
    ],
    0.11,
    Y + 3.7,
  );
  sprinklers(r, [28.7, Y + 3.6, 2.3], [28.7, Y + 3.6, 14]);
}

export const desk: Design = {
  solids: [
    ...ISLANDS.map(([x, z]) => solid(x - 1.2, Y, z - 0.7, x + 1.2, Y + 0.74, z + 0.7)),
    ...[...CHAIRS, [...BROKEN, 0] as const].map(([x, z]) =>
      solid(x - 0.2, Y, z - 0.2, x + 0.2, Y + 0.9, z + 0.2),
    ),
    solid(22.0, Y, 10.6, 23.3, Y + 0.75, 11.3),
    solid(18.6, Y, 2.3, 21.6, Y + 1.8, 2.8),
    solid(25.5, Y, 2.4, 26.0, Y + 1.8, 2.95),
    solid(19.2, Y, 13.53, 22.9, Y + 0.66, 14),
    solid(25.1, Y, 13.53, 27.5, Y + 0.66, 14),
    solid(29.25, Y, 8.18, 29.7, Y + 0.66, 12.42),
    solid(25.1, Y, 11.35, 25.5, Y + 1.7, 11.75),
    solid(28.95, Y, 13.2, 29.45, Y + 1.2, 13.7),
    solid(27.0, Y, 8.3, 28.1, Y + 0.97, 8.9),
    solid(21.68, Y, 5.96, 23.12, Y + 0.85, 6.42),
    solid(18.45, Y, 6.35, 18.85, Y + 0.6, 6.75),
    solid(27.95, Y, 12.05, 28.75, Y + 0.45, 12.85),
  ],
  build,
};
