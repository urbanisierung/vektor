/** The kitchen: the long table where everything is decided, a counter and a bar to the lobby. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { chair, duct, lockers, piece, plant, sprinklers, table, tipped, vent } from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, pendant } from "../lamps";
import { type Design, solid } from "./design";
import { neon } from "./signs";

const Y = 4;
const STOOLS = [5, 6.3, 8.6, 10.1] as const;
/** Chairs around the table: x, z, which way they face. */
const CHAIRS: readonly (readonly [number, number, number])[] = [
  [13.0, 9.15, Math.PI - 0.15],
  [14.1, 9.3, Math.PI + 0.45],
  [11.15, 7.95, Math.PI / 2 + 0.2],
  [14.85, 7.15, -1.0],
];
const BINS: readonly (readonly [number, "paintBlue" | "paintYellow" | "paintGreen"])[] = [
  [10.25, "paintBlue"],
  [10.8, "paintYellow"],
  [11.35, "paintGreen"],
];

function fridge(r: RoomKit): void {
  const { m } = r;
  const f = piece(r, [10, Y, 14], Math.PI);
  f.box(m.steel, [0, 1.0, 0.3], [0.55, 0.94, 0.3], 0.012);
  f.box(m.plasticBlack, [0, 0.03, 0.29], [0.53, 0.03, 0.27], 0.003);
  for (let i = 0; i < 9; i++)
    f.box(m.darkSteel, [-0.4 + i * 0.1, 0.032, 0.565], [0.03, 0.014, 0.004], 0.002);
  for (const s of [-1, 1]) {
    f.box(m.steel, [s * 0.276, 1.02, 0.63], [0.272, 0.915, 0.022], 0.015);
    f.pipe(
      m.chrome,
      [
        [s * 0.05, 0.6, 0.65],
        [s * 0.05, 0.63, 0.7],
        [s * 0.05, 1.56, 0.7],
        [s * 0.05, 1.59, 0.65],
      ],
      0.013,
      10,
    );
  }
  f.box(m.plasticBlack, [-0.29, 1.28, 0.655], [0.1, 0.16, 0.003], 0.002);
  f.box(m.darkSteel, [-0.29, 1.16, 0.664], [0.08, 0.012, 0.012], 0.003);
  f.box(m.cardboard, [0.18, 2.04, 0.3], [0.24, 0.09, 0.2], 0.008, 0.2);
}

function counter(r: RoomKit): void {
  const { m } = r;
  for (const [from, to] of [
    [10.65, 15.35],
    [15.95, 17.7],
  ] as const)
    lockers(
      r,
      [(from + to) / 2, Y, 14],
      Math.PI,
      [to - from, 0.75, 0.6],
      Math.round((to - from) / 0.59),
      1,
      m.paintGreen,
    );
  // Drawer fronts under the worktop.
  for (let x = 10.65; x < 17.6; x += 0.5875) {
    r.slab(m.paintGreen, [x + 0.004, Y + 0.752, 13.38], [x + 0.5835, Y + 0.868, 13.4], 0.003);
    r.slab(m.brass, [x + 0.2, Y + 0.806, 13.362], [x + 0.39, Y + 0.818, 13.375], 0.004);
  }
  // The worktop with a hole for the sink.
  const top = (x0: number, x1: number, z0: number, z1: number): void =>
    r.slab(m.marble, [x0, Y + 0.87, z0], [x1, Y + 0.91, z1], 0.005);
  top(10.65, 14.3, 13.33, 14);
  top(14.9, 17.7, 13.33, 14);
  top(14.3, 14.9, 13.33, 13.45);
  top(14.3, 14.9, 13.84, 14);
  r.slab(m.steel, [14.3, Y + 0.755, 13.45], [14.9, Y + 0.765, 13.84], 0.002);
  for (const x of [14.3, 14.892])
    r.slab(m.steel, [x, Y + 0.765, 13.45], [x + 0.008, Y + 0.912, 13.84], 0.002);
  for (const z of [13.45, 13.832])
    r.slab(m.steel, [14.308, Y + 0.765, z], [14.892, Y + 0.912, z + 0.008], 0.002);
  r.mesh(m.chrome).pipe(
    [
      [14.6, Y + 0.91, 13.91],
      [14.6, Y + 1.18, 13.91],
      [14.6, Y + 1.25, 13.84],
      [14.6, Y + 1.24, 13.72],
      [14.6, Y + 1.19, 13.68],
    ],
    0.016,
    10,
  );
  r.slab(m.chrome, [14.67, Y + 0.91, 13.88], [14.71, Y + 0.99, 13.92], 0.01);
  r.slab(m.tilesGreen, [10.65, Y + 0.91, 13.982], [17.16, Y + 1.11, 14], 0.002);
  r.slab(m.tilesGreen, [17.162, Y + 0.91, 13.982], [18, Y + 1.49, 14], 0.002);
  r.slab(m.tilesGreen, [17.982, Y + 0.91, 13.35], [18, Y + 1.49, 13.98], 0.002);
  lockers(r, [17.6, Y + 1.5, 14], Math.PI, [0.79, 1.0, 0.34], 2, 1, m.paintGreen);
  lockers(r, [8.72, Y + 1.5, 14], Math.PI, [0.79, 1.0, 0.34], 1, 1, m.paintGreen);

  // The dishwasher, a hand's width open.
  r.slab(m.darkSteel, [15.35, Y, 13.45], [15.95, Y + 0.75, 14], 0.002);
  for (const y of [0.3, 0.6])
    for (let i = 0; i < 6; i++)
      r.slab(
        m.chrome,
        [15.4 + i * 0.095, Y + y, 13.4],
        [15.406 + i * 0.095, Y + y + 0.006, 13.46],
        0,
      );
  const open = tipped(r, [15.65, Y + 0.09, 13.37], [1, 0, 0], -0.35);
  open.slab(m.steel, [15.355, Y + 0.09, 13.36], [15.945, Y + 0.75, 13.4], 0.008);
  open.slab(m.chrome, [15.45, Y + 0.69, 13.33], [15.85, Y + 0.715, 13.355], 0.008);

  // Drying rack with a tray under it.
  r.slab(m.plasticGrey, [16.55, Y + 0.911, 13.45], [17.35, Y + 0.93, 13.9], 0.008);
  for (let i = 0; i < 9; i++) {
    const x = 16.6 + i * 0.087;
    r.mesh(m.chrome, false).pipe(
      [
        [x, Y + 0.93, 13.5],
        [x, Y + 1.06, 13.55],
        [x, Y + 0.95, 13.67],
        [x, Y + 1.06, 13.8],
        [x, Y + 0.93, 13.85],
      ],
      0.004,
      5,
    );
  }
}

function stool(r: RoomKit, z: number, turn: number): void {
  const f = piece(r, [9.15, Y, z], turn);
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      f.pipe(
        r.m.paintBlack,
        [
          [s * 0.17, 0, e * 0.17],
          [s * 0.1, 0.73, e * 0.1],
        ],
        0.014,
        8,
      );
  const y = 0.27;
  const k = 0.145;
  f.pipe(
    r.m.brass,
    [
      [-k, y, -k],
      [k, y, -k],
      [k, y, k],
      [-k, y, k],
      [-k, y, -k],
    ],
    0.01,
    6,
  );
  f.lathe(
    r.m.oak,
    [0, 0.73, 0],
    [
      [0, 0.001],
      [0, 0.16],
      [0.012, 0.172],
      [0.035, 0.165],
      [0.042, 0.001],
    ],
    24,
  );
}

function bin(r: RoomKit, z: number, lid: MaterialId): void {
  const { m } = r;
  r.slab(m.paintGrey, [17.55, Y, z - 0.25], [17.98, Y + 0.72, z + 0.25], 0.025);
  r.slab(lid, [17.52, Y + 0.722, z - 0.255], [17.99, Y + 0.8, z + 0.255], 0.02);
  r.slab(m.plasticBlack, [17.62, Y + 0.802, z - 0.12], [17.86, Y + 0.808, z + 0.12], 0.002);
  r.slab(lid, [17.54, Y + 0.45, z - 0.14], [17.548, Y + 0.6, z + 0.14], 0.002);
}

/** The drinks fridge with a glass door, and a little round table away from the big one. */
function corner(r: RoomKit): void {
  const { m } = r;
  const f = piece(r, [14.25, Y, 2.3], 0);
  f.box(m.paintBlack, [0, 0.95, 0.02], [0.4, 0.95, 0.02], 0.004);
  for (const s of [-1, 1]) f.box(m.paintBlack, [s * 0.38, 0.95, 0.33], [0.022, 0.95, 0.29], 0.006);
  f.box(m.paintBlack, [0, 0.13, 0.33], [0.357, 0.13, 0.29], 0.004);
  f.box(m.paintRed, [0, 1.78, 0.33], [0.357, 0.12, 0.29], 0.006);
  for (const y of [0.62, 1.0, 1.38]) f.box(m.chrome, [0, y, 0.3], [0.357, 0.006, 0.25], 0);
  r.glow([1.6, 2, 2.4]).box(f.p(0, 1.645, 0.45), [0.32, 0.008, 0.02]);
  // Three shelves of mate, mostly gone.
  for (const [y, n] of [
    [0.27, 7],
    [0.627, 3],
    [1.007, 5],
  ] as const)
    for (let i = 0; i < n; i++)
      f.lathe(
        i % 3 ? m.fabricOrange : m.paintGreen,
        [-0.29 + i * 0.09 + (i > 4 ? 0.02 : 0), y, 0.42],
        [
          [0, 0.001],
          [0, 0.033],
          [0.17, 0.033],
          [0.22, 0.013],
          [0.26, 0.013],
          [0.262, 0.001],
        ],
        10,
      );
  r.mesh(m.glass, false).box(f.p(0, 0.96, 0.6), [0.355, 0.69, 0.005]);
  f.pipe(
    m.chrome,
    [
      [0.3, 0.7, 0.61],
      [0.3, 0.72, 0.65],
      [0.3, 1.3, 0.65],
      [0.3, 1.32, 0.61],
    ],
    0.011,
    8,
  );

  const t = piece(r, [15.1, Y, 4.9], 0);
  t.lathe(
    m.paintBlack,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.26],
      [0.02, 0.25],
      [0.04, 0.035],
      [0.72, 0.03],
    ],
    20,
  );
  t.lathe(
    m.marble,
    [0, 0.72, 0],
    [
      [0, 0.001],
      [0, 0.38],
      [0.012, 0.39],
      [0.028, 0.385],
      [0.03, 0.001],
    ],
    32,
  );
  chair(r, [14.55, Y, 4.95], Math.PI / 2 + 0.2, m.plasticWhite, m.oak);
  chair(r, [15.55, Y, 5.35], -2.3, m.paintGreen, m.paintBlack);
}

function build(r: RoomKit): void {
  neon(r, "TOAST", [17.97, Y + 2.45, 9.6], "-x", 0.62, [1, 0.32, 0.1]);
  const { m } = r;
  corner(r);
  fridge(r);
  counter(r);

  r.slab(m.fabricBlue, [10.9, Y, 6.3], [15.1, Y + 0.008, 9.7], 0.003);
  r.slab(m.fabricCream, [11.05, Y + 0.003, 6.45], [14.95, Y + 0.011, 9.55], 0.002);
  r.slab(m.fabricBlue, [11.12, Y + 0.006, 6.52], [14.88, Y + 0.014, 9.48], 0.002);
  table(r, [13, Y, 8], 0, [3, 0.76, 1.6], m.oak, m.walnut);
  // Board joints and a thick edge.
  for (const z of [7.6, 8.0, 8.4])
    r.slab(m.walnut, [11.502, Y + 0.755, z - 0.002], [14.498, Y + 0.762, z + 0.002], 0);
  for (const x of [11.47, 14.5])
    r.slab(m.walnut, [x, Y + 0.715, 7.2], [x + 0.03, Y + 0.758, 8.8], 0.006);
  table(r, [12.7, Y, 6.8], 0, [2, 0.46, 0.34], m.oak, m.walnut);
  const shells = [m.paintRed, m.plasticWhite, m.paintYellow, m.paintBlue];
  CHAIRS.forEach(([x, z, yaw], i) =>
    chair(r, [x, Y, z], yaw, shells[i], i % 2 ? m.oak : m.paintBlack),
  );

  const shades = [m.paintGreen, m.paintRed, m.paintYellow];
  [11.9, 12.75, 13.95].forEach((x, i) =>
    pendant(r, [x, Y + 1.72 + (i === 1 ? 0.07 : 0), 8], Y + 3.7, 0.23, shades[i]!, {
      tint: [1, 0.76, 0.5],
      strength: 0.55,
      range: 4.5,
    }),
  );
  for (const at of [
    [11, 13],
    [14.6, 13],
    [16.8, 13],
    [10.2, 4.6],
    [16, 4.6],
    [9.9, 10],
  ] as const)
    downlight(r, [at[0], Y + 3.7, at[1]], { tint: [1, 0.86, 0.68], strength: 0.7, range: 6 });

  // The bar along the window to the lobby.
  r.slab(m.walnut, [8.37, Y + 1.01, 4], [8.82, Y + 1.06, 11.5], 0.012);
  for (let z = 4.3; z < 11.4; z += 1.4) {
    r.mesh(m.paintBlack).pipe(
      [
        [8.31, Y + 0.7, z],
        [8.68, Y + 0.995, z],
      ],
      0.016,
      8,
    );
    r.slab(m.paintBlack, [8.3, Y + 0.985, z - 0.02], [8.75, Y + 1.008, z + 0.02], 0.003);
  }
  STOOLS.forEach((z, i) => stool(r, z, i * 0.4));

  // Open shelves on the mustard wall.
  for (const [up, from, to] of [
    [1.45, 3.4, 6],
    [1.92, 3.7, 5.6],
  ] as const) {
    r.slab(m.oak, [17.72, Y + up - 0.04, from], [18, Y + up, to], 0.006);
    for (const z of [from + 0.2, to - 0.2]) {
      const bracket: V3[] = [
        [17.995, Y + up - 0.26, z],
        [17.995, Y + up - 0.05, z],
        [17.76, Y + up - 0.05, z],
        [17.995, Y + up - 0.26, z],
      ];
      r.mesh(m.paintBlack, false).pipe(bracket, 0.008, 6);
    }
  }
  for (const [z, lid] of BINS) bin(r, z, m[lid]);

  plant(r, [17.5, Y, 2.8], 1.6, 17, m.terracotta);
  plant(r, [17.84, Y + 1.92, 5.2], 0.35, 4);
  duct(
    r,
    [
      [9, Y + 3.58, 2.3],
      [9, Y + 3.58, 14],
    ],
    0.11,
    Y + 3.7,
  );
  sprinklers(r, [15.4, Y + 3.6, 2.3], [15.4, Y + 3.6, 14]);
  vent(r, [11, Y + 3.7, 6.3]);
}

export const kitchen: Design = {
  solids: [
    solid(13.85, Y, 2.3, 14.65, Y + 1.9, 2.95),
    solid(14.72, Y, 4.52, 15.48, Y + 0.75, 5.28),
    solid(14.35, Y, 4.75, 14.75, Y + 0.85, 5.15),
    solid(15.35, Y, 5.15, 15.75, Y + 0.85, 5.55),
    solid(9.45, Y, 13.33, 10.55, Y + 1.95, 14),
    solid(10.65, Y, 13.33, 17.7, Y + 0.91, 14),
    solid(11.5, Y, 7.2, 14.5, Y + 0.76, 8.8),
    solid(11.7, Y, 6.63, 13.7, Y + 0.46, 6.97),
    ...CHAIRS.map(([x, z]) => solid(x - 0.2, Y, z - 0.2, x + 0.2, Y + 0.85, z + 0.2)),
    solid(8.3, Y, 4, 8.82, Y + 1.06, 11.5),
    ...STOOLS.map((z) => solid(8.98, Y, z - 0.17, 9.32, Y + 0.77, z + 0.17)),
    solid(17.72, Y + 1.41, 3.4, 18, Y + 1.45, 6),
    solid(17.52, Y, 9.99, 18, Y + 0.8, 11.61),
    solid(17.3, Y, 2.6, 17.7, Y + 1.2, 3.0),
  ],
  build,
};
