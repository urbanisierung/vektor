/** The war room: one long table, ten chairs, and the night shift's sofa. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import {
  duct,
  lockers,
  officeChair,
  piece,
  plant,
  sofa,
  sprinklers,
  table,
  tipped,
  vent,
} from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, linear, shine } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";
import { neon } from "./signs";

const Y = 4;
const N = 14.3;
/** Nine chairs that still stand: x, z, which way they face. */
const CHAIRS: readonly (readonly [number, number, number])[] = [
  [-21.8, 17.0, 0.15],
  [-20.2, 16.6, -0.9],
  [-18.4, 17.05, 0],
  [-16.5, 16.9, 0.4],
  [-21.6, 19.45, Math.PI - 0.2],
  [-19.8, 19.9, Math.PI + 0.9],
  [-16.1, 19.35, Math.PI],
  [-23.15, 18.25, Math.PI / 2 + 0.2],
  [-14.85, 18.0, -Math.PI / 2 - 0.5],
];
/** Cartons of swag: middle x, z, bottom, width, height, depth, turn. */
const CARTONS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [-29.3, 14.75, 0, 0.65, 0.5, 0.55, 0.05],
  [-29.28, 14.78, 0.502, 0.6, 0.45, 0.5, -0.12],
  [-29.33, 14.74, 0.954, 0.5, 0.4, 0.45, 0.2],
  [-28.6, 14.72, 0, 0.6, 0.55, 0.5, -0.04],
  [-28.62, 14.74, 0.552, 0.55, 0.4, 0.45, 0.16],
  [-29.2, 15.45, 0, 0.75, 0.45, 0.6, -0.1],
  [-28.85, 15.55, 0.452, 0.0, 0.0, 0.0, 0],
  [-28.55, 15.45, 0, 0.55, 0.8, 0.55, 0.08],
];

function carton(r: RoomKit, [x, z, y, w, h, d, turn]: (typeof CARTONS)[number]): void {
  if (!w) return;
  const f = piece(r, [x, Y + y, z], turn);
  f.box(r.m.cardboard, [0, h / 2, 0], [w / 2, h / 2, d / 2], 0.008);
  f.box(r.m.fabricCream, [0, h + 0.001, 0], [0.035, 0.001, d / 2 - 0.004], 0, 0, false);
  f.box(r.m.fabricCream, [0, h - 0.07, d / 2 + 0.001], [0.035, 0.07, 0.001], 0, 0, false);
  f.box(r.m.paper, [w * 0.18, h * 0.45, d / 2 + 0.002], [0.08, 0.055, 0.001], 0, 0, false);
}

/** An empty frame on the wall with a ledge for the markers. */
function whiteboard(r: RoomKit, at: V3, yaw: number, w: number): void {
  const f = piece(r, at, yaw);
  const { paintWhite, steel } = r.m;
  f.box(paintWhite, [0, 0, -0.005], [w / 2, 0.7, 0.007], 0, 0, false);
  for (const s of [-1, 1]) {
    f.box(steel, [s * (w / 2 + 0.02), 0, 0.012], [0.02, 0.74, 0.012], 0.005);
    f.box(steel, [0, s * 0.72, 0.012], [w / 2, 0.02, 0.012], 0.005);
  }
  f.box(steel, [0, -0.76, 0.045], [w / 2 - 0.3, 0.008, 0.045], 0.003);
}

function rollingBoard(r: RoomKit, at: V3, yaw: number): void {
  const f = piece(r, at, yaw);
  const { paintWhite, steel, rubber } = r.m;
  f.box(paintWhite, [0, 1.35, 0], [0.85, 0.55, 0.012], 0.004);
  for (const s of [-1, 1]) {
    f.pipe(
      steel,
      [
        [s * 0.89, 0.1, 0],
        [s * 0.89, 1.93, 0],
      ],
      0.02,
      10,
    );
    f.pipe(
      steel,
      [
        [s * 0.89, 0.1, -0.28],
        [s * 0.89, 0.1, 0.28],
      ],
      0.018,
      8,
    );
    for (const e of [-0.28, 0.28]) f.box(rubber, [s * 0.89, 0.04, e], [0.02, 0.04, 0.035], 0.015);
  }
  for (const y of [0.3, 0.78, 1.92])
    f.pipe(
      steel,
      [
        [-0.89, y, 0],
        [0.89, y, 0],
      ],
      0.014,
      8,
    );
}

function longTable(r: RoomKit): void {
  const { m } = r;
  r.slab(m.walnut, [-22.5, Y + 0.7, 17.4], [-15.5, Y + 0.75, 19], 0.018);
  r.slab(m.darkSteel, [-22.2, Y + 0.65, 17.7], [-15.8, Y + 0.695, 18.7], 0.006);
  for (const x of [-21.6, -19, -16.4]) {
    r.slab(m.darkSteel, [x - 0.07, Y + 0.04, 17.95], [x + 0.07, Y + 0.65, 18.45], 0.012);
    r.slab(m.darkSteel, [x - 0.3, Y, 17.75], [x + 0.3, Y + 0.035, 18.65], 0.012);
  }
  for (const x of [-20.3, -17.7]) {
    r.slab(m.brass, [x - 0.18, Y + 0.751, 18.14], [x + 0.18, Y + 0.756, 18.26], 0.002);
    r.mesh(m.cableBlack, false).pipe(
      [
        [x, Y + 0.757, 18.2],
        [x + 0.3, Y + 0.758, 18.35],
        [x + 0.55, Y + 0.757, 18.15],
        [x + 0.8, Y + 0.757, 18.5],
      ],
      0.005,
      5,
    );
  }
}

/** Thrown over the back of the sofa and never folded. */
function blanket(r: RoomKit): void {
  const rand = random(9);
  const path = [
    [22.03, 0.55],
    [21.99, 0.83],
    [21.86, 0.86],
    [21.74, 0.78],
    [21.68, 0.5],
    [21.45, 0.475],
    [21.12, 0.47],
    [21.04, 0.2],
  ] as const;
  const rows = path.map(([z, y]) =>
    Array.from({ length: 7 }, (_, i): V3 => [
      -27.5 + i * 0.17 + (z < 21.5 ? (21.5 - z) * 0.5 : 0),
      Y + y + (rand() - 0.3) * 0.03,
      z + (rand() - 0.5) * 0.03,
    ]),
  );
  const cloth = r.mesh(r.m.fabricGreen);
  cloth.grid(rows);
  cloth.grid(rows.map((row) => row.toReversed()));
}

function phoneTable(r: RoomKit): void {
  const { m } = r;
  table(r, [-10.2, Y, 14.65], 0, [0.6, 0.72, 0.6], m.walnut, m.brass);
  const f = piece(r, [-10.2, Y + 0.72, 14.65], 0.3);
  f.box(m.paintRed, [0, 0.035, 0], [0.12, 0.035, 0.1], 0.025);
  f.lathe(
    m.chrome,
    [0, 0.07, 0.01],
    [
      [0, 0.055],
      [0.006, 0.05],
      [0.006, 0.001],
    ],
    20,
  );
  for (const s of [-1, 1]) {
    f.box(m.paintRed, [s * 0.07, 0.085, -0.045], [0.014, 0.018, 0.02], 0.006);
    f.box(m.paintRed, [s * 0.11, 0.118, -0.045], [0.04, 0.022, 0.033], 0.018);
  }
  f.pipe(
    m.paintRed,
    [
      [-0.11, 0.125, -0.045],
      [-0.05, 0.145, -0.045],
      [0.05, 0.145, -0.045],
      [0.11, 0.125, -0.045],
    ],
    0.016,
    10,
  );
  f.pipe(
    m.cableBlack,
    [
      [-0.11, 0.1, -0.05],
      [-0.2, 0.012, -0.08],
      [-0.24, 0.008, 0.1],
      [-0.3, -0.3, 0.12],
      [-0.3, -0.71, 0],
    ],
    0.005,
    6,
  );
}

function projector(r: RoomKit): void {
  const { m } = r;
  r.mesh(m.paintWhite).pipe(
    [
      [-17, Y + 3.7, 17.6],
      [-17, Y + 3.35, 17.6],
    ],
    0.025,
    10,
  );
  r.slab(m.plasticWhite, [-17.22, Y + 3.2, 17.42], [-16.78, Y + 3.35, 17.78], 0.03);
  r.mesh(m.plasticBlack).lathe(
    [
      [-0.05, 0.001],
      [-0.05, 0.05],
      [0.01, 0.055],
    ],
    16,
    [-17.23, Y + 3.27, 17.52],
    "x",
  );
  r.mesh(m.screen).lathe(
    [
      [-0.052, 0.001],
      [-0.051, 0.038],
    ],
    16,
    [-17.23, Y + 3.27, 17.52],
    "x",
  );
}

/** A paper globe on a stick, on all night. */
function lamp(r: RoomKit, at: V3): void {
  const f = piece(r, at, 0);
  const group = r.kit.group();
  f.lathe(
    r.m.darkSteel,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.16],
      [0.02, 0.15],
      [0.03, 0.015],
    ],
    20,
  );
  f.pipe(
    r.m.darkSteel,
    [
      [0, 0.02, 0],
      [0, 1.25, 0],
    ],
    0.012,
    8,
  );
  r.glow([2.6, 1.8, 0.9], undefined, group).lathe(
    [
      [0, 0.03],
      [0.05, 0.14],
      [0.17, 0.19],
      [0.29, 0.14],
      [0.34, 0.001],
    ],
    20,
    f.p(0, 1.22, 0),
    "y",
  );
  shine(r, f.p(0, 1.2, 0), { group, tint: [1, 0.7, 0.4], strength: 0.3, range: 3.5 });
}

function build(r: RoomKit): void {
  neon(r, "THIS IS FINE", [-29.67, Y + 2.75, 18.2], "+x", 0.42, [1, 0.22, 0.06]);
  const { m } = r;
  longTable(r);
  CHAIRS.forEach(([x, z, yaw], i) =>
    officeChair(r, [x, Y, z], yaw, i % 4 === 1 ? m.leather : m.fabricGrey),
  );
  // The tenth went down at about four in the morning.
  const fallen: V3 = [-17.8, Y + 0.33, 19.75];
  officeChair(tipped(r, fallen, [1, 0, 0], Math.PI / 2), [fallen[0], Y, fallen[2]], Math.PI);

  r.slab(m.fabricGrey, [-23, Y, 16.2], [-15, Y + 0.007, 20.3], 0.003);
  for (const x of [-25.5, -13.5]) whiteboard(r, [x, Y + 1.6, N + 0.007], 0, 3.4);
  whiteboard(r, [-29.693, Y + 1.6, 20.4], Math.PI / 2, 2.4);

  sofa(r, [-26.6, Y, 21.55], Math.PI, 2.6, m.fabricBlue);
  blanket(r);
  piece(r, [-25.75, Y + 0.45, 21.55], 0.4).box(
    m.fabricCream,
    [0, 0.14, 0],
    [0.22, 0.14, 0.07],
    0.06,
  );
  // The corner where the night shift lives.
  table(r, [-26.5, Y, 20.15], 0.06, [1.3, 0.42, 0.65], m.oak, m.paintBlack);
  sofa(r, [-23.9, Y, 20.7], -Math.PI / 2 - 0.35, 1.2, m.fabricOrange);
  lamp(r, [-28.6, Y, 21.6]);
  lockers(r, [-21.6, Y, N], 0, [2.4, 0.75, 0.45], 4, 1, m.paintWhite, m.walnut);
  rollingBoard(r, [-12.4, Y, 19.9], Math.PI - 0.45);
  phoneTable(r);
  CARTONS.forEach((c) => carton(r, c));
  projector(r);

  // Sound panels, one of them slipped.
  const felt: readonly MaterialId[] = [m.fabricGrey, m.fabricRed, m.fabricGrey];
  felt.forEach((f, i) => {
    const x = -22.4 + i * 1.15;
    piece(r, [x, Y + 2.35 - (i === 2 ? 0.07 : 0), N], 0).box(
      f,
      [0, 0, 0.025],
      [0.52, 0.55, 0.025],
      0.015,
    );
  });
  [19.6, 20.35, 21.1].forEach((z, i) =>
    r.slab(
      felt[i]!,
      [-8.35, Y + 1.0 + (i === 1 ? 0.3 : 0), z],
      [-8.3, Y + 2.5 + (i === 1 ? 0.3 : 0), z + 0.68],
      0.015,
    ),
  );

  for (const x of [-20.7, -17.3])
    for (const z of [17.65, 18.85])
      linear(r, [x, Y + 2.75, z], 2.2, Y + 3.7, true, { strength: 0.45, range: 5 });
  for (const at of [
    [-26, 16.5],
    [-26, 20.4],
    [-12, 16.5],
    [-12, 20.4],
    [-19, 21],
    [-23, 16],
  ] as const)
    downlight(r, [at[0], Y + 3.7, at[1]], { tint: [1, 0.86, 0.68], strength: 0.7, range: 6 });

  plant(r, [-9, Y, 21.6], 1.6, 23);
  duct(
    r,
    [
      [-29.7, Y + 3.58, 15.3],
      [-8.3, Y + 3.58, 15.3],
    ],
    0.11,
    Y + 3.7,
  );
  sprinklers(r, [-29.7, Y + 3.6, 20.9], [-8.3, Y + 3.6, 20.9]);
  vent(r, [-15, Y + 3.7, 16.5]);
  vent(r, [-24, Y + 3.7, 20.2]);
}

export const warroom: Design = {
  solids: [
    solid(-22.5, Y, 17.4, -15.5, Y + 0.75, 19),
    ...CHAIRS.map(([x, z]) => solid(x - 0.22, Y, z - 0.22, x + 0.22, Y + 0.9, z + 0.22)),
    solid(-18.12, Y, 19.45, -17.48, Y + 0.6, 20.5),
    solid(-27.15, Y, 19.8, -25.85, Y + 0.42, 20.5),
    solid(-24.3, Y, 20.1, -23.45, Y + 0.8, 21.3),
    solid(-28.8, Y, 21.45, -28.4, Y + 1.5, 21.75),
    solid(-22.8, Y, N, -20.4, Y + 0.75, 14.75),
    solid(-27.9, Y, 21.1, -25.3, Y + 0.8, 22.2),
    { ...solid(-13.33, Y, 19.6, -11.47, Y + 1.9, 20.2), yaw: -0.45 },
    solid(-10.5, Y, 14.35, -9.9, Y + 0.72, 14.95),
    solid(-29.65, Y, 14.45, -28.25, Y + 1.35, 15.1),
    solid(-29.6, Y, 15.15, -28.25, Y + 0.8, 15.8),
    solid(-9.25, Y, 21.35, -8.75, Y + 1.2, 21.85),
  ],
  build,
};
