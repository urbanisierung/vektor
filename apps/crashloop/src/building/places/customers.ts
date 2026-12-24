/** The Customers' Wing: a lounge for waiting, and three glass suites that are three different worlds. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { chair, mover, officeChair, piece, plant, sofa, sprinklers, table } from "../furnish";
import type { RoomKit } from "../kit";
import { pendant, shine } from "../lamps";
import { random } from "../outside";
import { GLASS_ROOMS } from "../plan";
import { type Design, type Part, solid } from "./design";

const [GRANDMA, MEGACORP, ORBIT] = [
  GLASS_ROOMS["loaf-grandma"],
  GLASS_ROOMS["loaf-megacorp"],
  GLASS_ROOMS["loaf-orbit"],
];
/** Inner faces: behind the front panes, the front wall and the ceiling. */
const [Z0, Z1, TOP] = [11, 22.2, 3.7];
const WARM: V3 = [1, 0.74, 0.46];
const COLD: V3 = [0.72, 0.86, 1];

const solids = [
  // Lounge.
  solid(-29.65, 0, 8.2, -28.75, 0.85, 10.2),
  solid(-27.95, 0, 8.5, -27.25, 0.42, 9.5),
  solid(-23, 0, 9.75, -21, 0.85, 10.65),
  solid(-22.6, 0, 2.3, -19.2, 0.46, 2.76),
  solid(-17, 0, 2.3, -16.2, 0.46, 2.76),
  solid(-14.6, 0, 2.3, -11.6, 0.46, 2.76),
  solid(-10.48, 0, 4.82, -10.12, 1.3, 5.18),
  solid(-16.4, 0, 9.75, -14.4, 0.85, 10.65),
  // Grandma: armchair, floor lamp, sideboard, tea table, clock.
  solid(-29.2, 0, 20.3, -28.1, 1.2, 21.4),
  solid(-29.55, 0, 18.9, -29.05, 1.6, 19.45),
  solid(-29.7, 0, 14, -29.25, 0.86, 16.4),
  solid(-28.85, 0, 11.6, -27.95, 0.73, 12.5),
  solid(-23.45, 0, 21.55, -22.85, 2.2, 22.15),
  solid(-28.02, 0, 19.9, -27.52, 0.34, 20.4),
  solid(-27.75, 0, 21, -27.35, 0.3, 21.4),
  // Megacorp: waterfall, desk, chairs.
  solid(-22.6, 0, 13.3, -22.25, 3.1, 18.2),
  solid(-21.3, 0, 19.4, -16.7, 0.78, 20.45),
  solid(-16.05, 0, 11.3, -15.4, 1.1, 19),
  // Orbit: equipment racks.
  solid(-8.7, 0, 18.8, -8.3, 2.3, 21.2),
  solid(-15.3, 0, 18.8, -14.9, 2.3, 21.2),
];

/** A skin on the wall with the window, with the hole left open. */
function south(r: RoomKit, material: MaterialId, [from, to]: readonly [number, number]): void {
  const [a, b] = [from + 0.8, to - 0.8];
  const z = Z1 - 0.01;
  r.slab(material, [from, 0, z], [a, TOP, Z1], 0.001, false);
  r.slab(material, [b, 0, z], [to, TOP, Z1], 0.001, false);
  r.slab(material, [a, 0, z], [b, 0.9, Z1], 0.001, false);
  r.slab(material, [a, 3.1, z], [b, TOP, Z1], 0.001, false);
}

/** Skins on the two side walls and on floor and ceiling of a suite. */
function skins(
  r: RoomKit,
  room: readonly [number, number],
  floor: MaterialId,
  wall: MaterialId,
  ceiling: MaterialId,
): void {
  const [from, to] = room;
  r.slab(floor, [from, 0, Z0], [to, 0.008, Z1], 0.001, false);
  r.slab(wall, [from, 0, Z0], [from + 0.01, TOP, Z1 - 0.01], 0.001, false);
  r.slab(wall, [to - 0.01, 0, Z0], [to, TOP, Z1 - 0.01], 0.001, false);
  south(r, wall, room);
  r.slab(ceiling, [from + 0.01, TOP - 0.01, Z0], [to - 0.01, TOP - 0.002, Z1 - 0.01], 0.001, false);
}

/** Frames on the front panes: posts at the door, a rail at the top. */
function fronts(r: RoomKit): void {
  const looks = [r.m.walnut, r.m.brass, r.m.paintWhite];
  for (const [i, [from, to]] of Object.values(GLASS_ROOMS).entries()) {
    const middle = (from + to) / 2;
    const skin = looks[i]!;
    for (const x of [from + 0.04, middle - 0.83, middle + 0.83, to - 0.04])
      r.slab(skin, [x - 0.035, 0, Z0 - 0.14], [x + 0.035, TOP, Z0 + 0.04], 0.008);
    r.slab(skin, [from + 0.075, 2.62, Z0 - 0.13], [to - 0.075, 2.74, Z0 + 0.03], 0.008);
    for (const [a, b] of [
      [from + 0.075, middle - 0.865],
      [middle + 0.865, to - 0.075],
    ] as const)
      r.slab(skin, [a, 0, Z0 - 0.125], [b, 0.12, Z0 + 0.025], 0.008);
  }
}

/** A curtain that hangs in folds, seen from both sides. */
function curtain(r: RoomKit, x0: number, x1: number, z: number, y1: number): void {
  const n = 28;
  const row = (y: number, gather: number): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = i / n;
      const x = x0 + (x1 - x0) * (0.5 + (t - 0.5) * gather);
      return [x, y, z + Math.sin(t * Math.PI * 9) * 0.045];
    });
  const rows = [row(0.03, 1), row(0.95, 0.55), row(1.6, 0.8), row(y1, 1)];
  const m = r.mesh(r.m.fabricRed);
  m.grid(rows);
  m.grid(rows.map((q) => q.toReversed()));
  r.slab(
    r.m.fabricCream,
    [x0 + (x1 - x0) * 0.2, 0.93, z - 0.06],
    [x1 - (x1 - x0) * 0.2, 1, z + 0.06],
    0.02,
  );
}

/** Crochet: rings and spokes, flat on top of something. */
function doily(m: Mesher, [x, y, z]: V3, radius: number): void {
  const at = (a: number, k: number): V3 => [x + Math.cos(a) * k, y, z + Math.sin(a) * k];
  for (const k of [0.3, 0.62, 0.85])
    m.pipe(
      Array.from({ length: 15 }, (_, i) => at((i / 14) * Math.PI * 2, radius * k)),
      0.004,
      4,
    );
  for (let i = 0; i < 12; i++)
    m.pipe([at((i / 12) * Math.PI * 2, 0.01), at((i / 12) * Math.PI * 2, radius * 0.86)], 0.003, 3);
  for (let i = 0; i < 18; i++) {
    const [cx, , cz] = at((i / 18) * Math.PI * 2, radius);
    m.box([cx, y, cz], [0.018, 0.003, 0.018], 0, (i / 18) * Math.PI * 2);
  }
}

/** A wing chair with a cloth where the heads go. */
function armchair(r: RoomKit, at: V3, yaw: number): void {
  const f = piece(r, at, yaw);
  const { fabricGreen, walnut, fabricCream } = r.m;
  for (const s of [-1, 1])
    for (const e of [-1, 1]) f.box(walnut, [s * 0.34, 0.08, e * 0.3], [0.03, 0.08, 0.03], 0.012);
  f.box(fabricGreen, [0, 0.27, 0], [0.42, 0.11, 0.39], 0.05);
  f.box(fabricGreen, [0, 0.43, 0.05], [0.28, 0.07, 0.34], 0.05);
  f.box(fabricGreen, [0, 0.82, -0.31], [0.34, 0.44, 0.09], 0.07);
  for (const s of [-1, 1]) {
    f.box(fabricGreen, [s * 0.36, 0.48, 0.03], [0.085, 0.14, 0.36], 0.07);
    f.box(fabricGreen, [s * 0.35, 0.96, -0.2], [0.05, 0.24, 0.12], 0.045, s * 0.25);
    f.box(fabricCream, [s * 0.36, 0.624, 0.22], [0.07, 0.005, 0.13], 0.003);
  }
  f.box(fabricCream, [0, 1.263, -0.31], [0.19, 0.008, 0.095], 0.006);
  f.box(fabricCream, [0, 1.14, -0.212], [0.19, 0.12, 0.006], 0.004);
  for (let i = 0; i < 7; i++)
    f.box(fabricCream, [-0.165 + i * 0.055, 1.0, -0.212], [0.018, 0.022, 0.005], 0.004);
}

function clock(r: RoomKit): Part {
  const [x, z] = [-23.15, 21.85];
  const { walnut, brass, ceramic, plasticBlack } = r.m;
  r.slab(walnut, [x - 0.28, 0, z - 0.19], [x + 0.28, 0.45, z + 0.2], 0.012);
  r.slab(walnut, [x - 0.23, 0.45, z - 0.01], [x + 0.23, 1.55, z + 0.18], 0.006);
  for (const s of [-1, 1])
    r.slab(
      walnut,
      [x + s * 0.2 - 0.03, 0.45, z - 0.14],
      [x + s * 0.2 + 0.03, 1.55, z - 0.01],
      0.012,
    );
  r.slab(walnut, [x - 0.27, 1.55, z - 0.19], [x + 0.27, 2.1, z + 0.2], 0.015);
  r.slab(walnut, [x - 0.3, 2.1, z - 0.22], [x + 0.3, 2.16, z + 0.22], 0.02);
  for (const s of [-1, 0, 1])
    r.slab(
      brass,
      [x + s * 0.24 - 0.02, 2.16, z - 0.02],
      [x + s * 0.24 + 0.02, 2.22, z + 0.02],
      0.016,
    );
  const dial = (radius: number, depth: number): V3[] =>
    Array.from({ length: 29 }, (_, i): V3 => {
      const a = (i / 28) * Math.PI * 2;
      return [x + Math.cos(a) * radius, 1.83 + Math.sin(a) * radius, z - depth];
    });
  r.mesh(ceramic).face(dial(0.17, 0.195).slice(0, 28), [0, 0, -1]);
  r.mesh(brass).pipe(dial(0.18, 0.198), 0.014, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    r.mesh(plasticBlack, false).box(
      [x + Math.cos(a) * 0.14, 1.83 + Math.sin(a) * 0.14, z - 0.199],
      [0.006, 0.012, 0.002],
    );
  }
  // Five to twelve.
  r.mesh(plasticBlack, false).pipe(
    [
      [x, 1.83, z - 0.205],
      [x + 0.064, 1.94, z - 0.205],
    ],
    0.005,
    4,
  );
  r.mesh(plasticBlack, false).pipe(
    [
      [x, 1.83, z - 0.208],
      [x, 1.93, z - 0.208],
    ],
    0.008,
    4,
  );
  const pendulum = mover(r, brass, (m) => {
    m.box([0, -0.34, 0], [0.008, 0.34, 0.004]);
    m.pipe(
      [
        [0, -0.72, -0.014],
        [0, -0.72, 0.014],
      ],
      0.085,
      20,
    );
  });
  const { matrix } = pendulum;
  matrix[12] = x;
  matrix[13] = 1.47;
  matrix[14] = z - 0.07;
  return {
    update(_dt, time) {
      const a = Math.sin(time * Math.PI) * 0.09;
      matrix[0] = matrix[5] = Math.cos(a);
      matrix[1] = Math.sin(a);
      matrix[4] = -matrix[1]!;
      pendulum.write();
    },
  };
}

function grandma(r: RoomKit): Part {
  const { walnut, brass, fabricCream, fabricRed, carpetCream, wallpaper, paintWhite, ceramic } =
    r.m;
  const [from, to] = GRANDMA;
  skins(r, GRANDMA, carpetCream, wallpaper, paintWhite);
  // Wainscot and picture rail.
  for (const x of [from + 0.01, to - 0.022]) {
    r.slab(paintWhite, [x, 0.008, Z0], [x + 0.012, 0.95, Z1 - 0.022], 0.002, false);
    r.slab(walnut, [x - 0.004, 0.95, Z0], [x + 0.016, 1, Z1 - 0.028], 0.006, false);
    r.slab(walnut, [x, 2.7, Z0], [x + 0.012, 2.74, Z1 - 0.028], 0, false);
  }
  const mid = (from + to) / 2;
  // A rug with a border, on the carpet.
  const rug: [MaterialId, number, number, number][] = [
    [fabricRed, 1.9, 2.4, 0.012],
    [fabricCream, 1.65, 2.15, 0.014],
    [r.m.fabricGreen, 1.45, 1.95, 0.016],
    [fabricRed, 0.6, 0.9, 0.018],
  ];
  for (const [skin, w, d, y] of rug)
    r.slab(skin, [mid - w, 0.008, 15.8 - d], [mid + w, y, 15.8 + d], 0.001, false);

  curtain(r, from + 0.25, from + 1.35, Z1 - 0.13, 3.18);
  curtain(r, to - 1.35, to - 0.25, Z1 - 0.13, 3.18);
  r.mesh(brass).pipe(
    [
      [from + 0.2, 3.22, Z1 - 0.12],
      [to - 0.2, 3.22, Z1 - 0.12],
    ],
    0.018,
    8,
  );
  for (let i = 0; i < 12; i++) {
    const x = from + 1.55 + i * 0.36;
    r.slab(
      fabricRed,
      [x - 0.18, 2.95 - (i % 2) * 0.06, Z1 - 0.1],
      [x + 0.18, 3.2, Z1 - 0.06],
      0.018,
    );
  }

  armchair(r, [-28.65, 0, 20.85], 2.35);
  // Footstool, wool, a half-finished sock.
  r.slab(fabricRed, [-28.02, 0.14, 19.9], [-27.52, 0.34, 20.4], 0.08);
  for (const x of [-27.97, -27.6])
    for (const z of [19.95, 20.32])
      r.slab(walnut, [x, 0.008, z], [x + 0.03, 0.15, z + 0.03], 0.008);
  r.mesh(walnut).lathe(
    [
      [0.008, 0.001],
      [0.01, 0.16],
      [0.22, 0.2],
      [0.24, 0.185],
      [0.05, 0.15],
    ],
    20,
    [-27.55, 0, 21.2],
    "y",
  );
  for (const [dx, dz, skin] of [
    [-0.06, -0.03, fabricRed],
    [0.07, 0.02, r.m.fabricBlue],
    [0, 0.08, fabricCream],
  ] as const)
    r.mesh(skin).box([-27.55 + dx, 0.22, 21.2 + dz], [0.07, 0.07, 0.07], 0.05, dx * 9);
  r.mesh(r.m.chrome, false).pipe(
    [
      [-27.68, 0.2, 21.12],
      [-27.42, 0.42, 21.3],
    ],
    0.004,
    4,
  );
  // A radiator with ribs under the window.
  for (let i = 0; i < 16; i++)
    r.slab(
      paintWhite,
      [mid - 0.9 + i * 0.115, 0.16, Z1 - 0.13],
      [mid - 0.83 + i * 0.115, 0.76, Z1 - 0.04],
      0.025,
    );
  // Side table and floor lamp with a fabric shade and fringe.
  const lamp: V3 = [-29.3, 0, 19.18];
  r.mesh(brass).lathe(
    [
      [0, 0.001],
      [0, 0.17],
      [0.03, 0.15],
      [0.08, 0.03],
      [0.55, 0.018],
      [0.58, 0.2],
      [0.6, 0.2],
      [0.61, 0.02],
      [1.45, 0.015],
      [1.46, 0.001],
    ],
    20,
    lamp,
    "y",
  );
  r.glow([1.7, 1.05, 0.55], [0.55, 0.42, 0.25]).lathe(
    [
      [1.33, 0.27],
      [1.62, 0.15],
      [1.63, 0.001],
    ],
    24,
    lamp,
    "y",
  );
  r.mesh(fabricCream, false).lathe(
    [
      [1.33, 0.26],
      [1.61, 0.14],
    ].toReversed() as [number, number][],
    24,
    lamp,
    "y",
  );
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    r.slab(
      fabricRed,
      [lamp[0] + Math.cos(a) * 0.268 - 0.006, 1.27, lamp[2] + Math.sin(a) * 0.268 - 0.006],
      [lamp[0] + Math.cos(a) * 0.268 + 0.006, 1.33, lamp[2] + Math.sin(a) * 0.268 + 0.006],
      0,
      false,
    );
  }
  doily(r.mesh(fabricCream, false), [lamp[0], 0.615, lamp[2]], 0.16);
  shine(r, [lamp[0], 1.3, lamp[2]], { tint: WARM, strength: 0.4, range: 4, outer: 1.2 });

  // Sideboard with plate rail above.
  r.slab(walnut, [from + 0.012, 0.14, 14], [from + 0.45, 0.83, 16.4], 0.01);
  r.slab(walnut, [from + 0.012, 0.83, 13.96], [from + 0.48, 0.86, 16.44], 0.008);
  for (const z of [14.05, 16.33])
    for (const x of [from + 0.05, from + 0.4])
      r.slab(walnut, [x - 0.02, 0.008, z - 0.02], [x + 0.02, 0.14, z + 0.02], 0.012);
  for (let i = 0; i < 4; i++) {
    const z = 14.05 + i * 0.58;
    r.slab(walnut, [from + 0.452, 0.19, z + 0.02], [from + 0.466, 0.66, z + 0.55], 0.008);
    r.slab(walnut, [from + 0.452, 0.69, z + 0.02], [from + 0.466, 0.8, z + 0.55], 0.008);
    for (const y of [0.45, 0.745])
      r.slab(brass, [from + 0.468, y - 0.014, z + 0.27], [from + 0.49, y + 0.014, z + 0.3], 0.009);
  }
  doily(r.mesh(fabricCream, false), [from + 0.26, 0.864, 14.5], 0.2);
  r.slab(walnut, [from + 0.012, 1.55, 14.1], [from + 0.16, 1.575, 16.3], 0.006);
  r.slab(walnut, [from + 0.14, 1.6, 14.1], [from + 0.155, 1.615, 16.3], 0.004);
  for (const z of [14.45, 15.2, 15.95]) {
    r.mesh(ceramic).lathe(
      [
        [0, 0.001],
        [0, 0.11],
        [0.02, 0.17],
        [0.03, 0.17],
        [0.02, 0.001],
      ],
      24,
      [from + 0.05, 1.75, z],
      "x",
    );
    r.mesh(r.m.paintBlue, false).lathe(
      [
        [0.022, 0.001],
        [0.022, 0.06],
        [0.001, 0.07],
      ],
      16,
      [from + 0.052, 1.75, z],
      "x",
    );
  }

  // Tea table under a cloth, with two chairs.
  r.mesh(fabricCream).lathe(
    [
      [0.28, 0.5],
      [0.7, 0.45],
      [0.728, 0.43],
      [0.73, 0.001],
    ],
    32,
    [-28.4, 0, 12.05],
    "y",
  );
  r.mesh(walnut).lathe(
    [
      [0, 0.001],
      [0, 0.24],
      [0.04, 0.2],
      [0.1, 0.045],
      [0.72, 0.045],
    ],
    16,
    [-28.4, 0, 12.05],
    "y",
  );
  doily(r.mesh(paintWhite, false), [-28.4, 0.735, 12.05], 0.3);
  chair(r, [-29.15, 0, 12.3], 1.9, walnut, walnut);
  chair(r, [-28.5, 0, 12.95], 3.3, walnut, walnut);
  plant(r, [-23.3, 0, 11.7], 1.3, 61, ceramic);

  pendant(r, [mid, 2.62, 16], TOP - 0.01, 0.42, fabricCream, {
    tint: WARM,
    strength: 0.7,
    range: 6,
    outer: 1.35,
  });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const [x, z] = [mid + Math.cos(a) * 0.39, 16 + Math.sin(a) * 0.39];
    r.slab(fabricRed, [x - 0.008, 2.56, z - 0.008], [x + 0.008, 2.63, z + 0.008], 0, false);
  }
  r.mesh(paintWhite, false).lathe(
    [
      [-0.06, 0.001],
      [-0.045, 0.2],
      [-0.02, 0.28],
      [-0.012, 0.42],
      [0, 0.45],
    ],
    32,
    [mid, TOP - 0.011, 16],
    "y",
  );
  // A wall light on the other side.
  r.slab(brass, [to - 0.03, 1.85, 16.9], [to - 0.01, 2.05, 17.05], 0.006);
  r.mesh(brass).pipe(
    [
      [to - 0.03, 1.95, 16.975],
      [to - 0.16, 1.96, 16.975],
      [to - 0.17, 2.04, 16.975],
    ],
    0.012,
    6,
  );
  r.glow([2, 1.3, 0.7], [0.6, 0.45, 0.3]).lathe(
    [
      [2.04, 0.11],
      [2.2, 0.065],
      [2.21, 0.001],
    ],
    20,
    [to - 0.17, 0, 16.975],
    "y",
  );
  shine(r, [to - 0.2, 2.02, 16.975], { tint: WARM, strength: 0.3, range: 3.5, outer: 1.3 });
  return clock(r);
}

/** Water that runs down black stone, all day, on the customer's bill. */
function waterfall(r: RoomKit): Part {
  const x = MEGACORP[0];
  const { marbleDark, brass, glassFrosted, ceramic } = r.m;
  r.slab(marbleDark, [x + 0.012, 0, 13.4], [x + 0.08, 3.05, 18.1], 0.008);
  r.slab(brass, [x + 0.012, 3.05, 13.34], [x + 0.2, 3.12, 18.16], 0.01);
  r.slab(brass, [x + 0.08, 0, 13.34], [x + 0.34, 0.26, 18.16], 0.012);
  r.slab(marbleDark, [x + 0.11, 0.262, 13.4], [x + 0.31, 0.266, 18.1], 0.001, false);
  r.slab(glassFrosted, [x + 0.1, 0.27, 13.5], [x + 0.105, 3.04, 18], 0.001, false);
  const rand = random(91);
  const water = r.kit.shared({ baseColor: [0.8, 0.9, 0.95], roughness: 0.05, opacity: 0.55 });
  const PERIOD = 0.55;
  const streaks = mover(r, water, (m) => {
    for (let i = 0; i < 46; i++) {
      const z = 13.56 + i * 0.096 + rand() * 0.04;
      const phase = rand() * PERIOD;
      for (let y = 0.3 + phase; y < 2.3; y += PERIOD)
        m.box([0, y + 0.09, z], [0.002, 0.07 + rand() * 0.05, 0.006 + rand() * 0.008]);
    }
  });
  streaks.matrix[12] = x + 0.11;
  r.glow([1.2, 1.9, 2.4]).box([x + 0.14, 0.275, 15.75], [0.015, 0.004, 2.3]);
  shine(
    r,
    [x + 0.3, 0.35, 15.75],
    { tint: COLD, strength: 0.35, range: 4, outer: 1.4 },
    [-0.3, 0.95, 0],
  );
  r.slab(ceramic, [x + 0.012, 3.12, 13.34], [x + 0.03, 3.14, 18.16], 0.001, false);
  return {
    update(_dt, time) {
      streaks.matrix[13] = PERIOD - ((time * 0.9) % PERIOD);
      streaks.write();
    },
  };
}

/** A leather chair on a chrome sled, its back to the east wall. */
function lawyerChair(r: RoomKit, at: V3): void {
  const f = piece(r, at, -Math.PI / 2);
  const { leather, chrome } = r.m;
  for (const u of [-0.25, 0.25])
    f.pipe(
      chrome,
      [
        [u, 0.44, -0.2],
        [u, 0.02, -0.24],
        [u, 0.02, 0.24],
        [u, 0.62, 0.22],
        [u, 0.64, -0.2],
      ],
      0.015,
      6,
    );
  f.box(leather, [0, 0.45, 0.02], [0.23, 0.05, 0.23], 0.035);
  f.box(leather, [0, 0.8, -0.22], [0.225, 0.29, 0.045], 0.035);
  for (const y of [0.72, 0.9]) f.box(chrome, [0, y, -0.172], [0.215, 0.004, 0.003], 0);
}

function megacorp(r: RoomKit): Part {
  const { marble, marbleDark, brass, leather, walnut, chrome } = r.m;
  const [from, to] = MEGACORP;
  const mid = (from + to) / 2;
  skins(r, MEGACORP, marble, marble, marbleDark);
  for (let z = 12.4; z < 21.5; z += 1.5)
    r.slab(brass, [from + 0.012, 0.008, z], [to - 0.012, 0.0105, z + 0.012], 0, false);
  r.slab(marbleDark, [mid - 1.7, 0.011, 13], [mid + 1.7, 0.014, 18.6], 0.001, false);
  for (const x of [from + 0.012, to - 0.02])
    for (const y of [1.15, 2.75])
      r.slab(brass, [x, y, Z0 + 0.1], [x + 0.008, y + 0.025, Z1 - 0.012], 0.002, false);
  // Columns at the back.
  for (const x of [from + 0.45, to - 0.45]) {
    r.mesh(marbleDark).lathe(
      [
        [0.14, 0.22],
        [3.45, 0.19],
      ],
      28,
      [x, 0, 21.6],
      "y",
    );
    for (const [y0, y1] of [
      [0.008, 0.14],
      [3.45, 3.69],
    ] as const)
      r.slab(brass, [x - 0.26, y0, 21.34], [x + 0.26, y1, 21.86], 0.025);
  }

  // The desk, far too large.
  r.slab(marbleDark, [from + 1.3, 0.72, 19.4], [to - 1.3, 0.78, 20.45], 0.012);
  r.slab(walnut, [from + 1.5, 0.09, 19.5], [to - 1.5, 0.72, 19.56], 0.006);
  for (const x of [from + 1.5, to - 2]) {
    r.slab(walnut, [x, 0.09, 19.562], [x + 0.5, 0.718, 20.35], 0.01);
    r.slab(brass, [x - 0.01, 0.008, 19.55], [x + 0.51, 0.09, 20.36], 0.006);
  }
  for (const y of [0.24, 0.56])
    r.slab(brass, [from + 1.55, y, 19.484], [to - 1.55, y + 0.012, 19.5], 0.002, false);
  officeChair(r, [-17.1, 0, 21.1], Math.PI + 0.5, leather);

  // Eleven chairs for eleven lawyers.
  for (let i = 0; i < 11; i++) lawyerChair(r, [to - 0.36, 0, 11.65 + i * 0.7]);

  plant(r, [from + 0.55, 0, 11.7], 1.7, 71, brass);
  plant(r, [from + 0.55, 0, 19.2], 1.7, 72, brass);
  // A brass ring with a line of light.
  const ring = (y: number, radius: number): V3[] =>
    Array.from({ length: 41 }, (_, i): V3 => {
      const a = (i / 40) * Math.PI * 2;
      return [mid + Math.cos(a) * radius, y, 16 + Math.sin(a) * radius];
    });
  r.mesh(brass).pipe(ring(2.9, 1.15), 0.05, 8);
  r.glow([4, 3, 1.8]).pipe(ring(2.845, 1.15), 0.012, 5);
  for (const i of [0, 13, 27])
    r.mesh(chrome, false).pipe([ring(2.9, 1.15)[i]!, ring(TOP - 0.01, 1.15)[i]!], 0.005, 5);
  for (const z of [14.85, 17.15])
    shine(r, [mid, 2.8, z], { tint: [1, 0.86, 0.66], strength: 0.8, range: 7, outer: 1.3 });
  return waterfall(r);
}

/** A hatch frame with cut corners around a door. */
function hatch(r: RoomKit, x: number, z: number): void {
  const { paintWhite, paintYellow, darkSteel } = r.m;
  const outline = (w: number, h: number, c: number, depth: number): V3[] =>
    [
      [-w, 0.01],
      [-w, h - c],
      [-w + c, h],
      [w - c, h],
      [w, h - c],
      [w, 0.01],
    ].map(([u, y]): V3 => [x + u!, y!, z + depth]);
  r.mesh(paintWhite).pipe(outline(0.95, 2.55, 0.45, -0.16), 0.11, 10);
  r.mesh(darkSteel).pipe(outline(0.84, 2.44, 0.4, -0.2), 0.028, 8);
  r.mesh(paintYellow).pipe(outline(1.08, 2.68, 0.5, -0.13), 0.022, 6);
}

/** A round window that looks at home. It is a screen: the budget had no room for orbit. */
function porthole(r: RoomKit): void {
  const [x, y, z] = [ORBIT[1] - 0.012, 1.75, 15.6];
  const circle = (radius: number, depth: number, cy = y, cz = z): V3[] =>
    Array.from({ length: 32 }, (_, i): V3 => {
      const a = (i / 32) * Math.PI * 2;
      return [x - depth, cy + Math.sin(a) * radius, cz + Math.cos(a) * radius];
    });
  r.glow([0.004, 0.008, 0.03]).face(circle(0.8, 0.002), [-1, 0, 0]);
  r.glow([0.05, 0.3, 0.9]).face(circle(0.34, 0.004, y - 0.2, z + 0.2), [-1, 0, 0]);
  r.glow([0.08, 0.5, 0.18]).face(circle(0.12, 0.006, y - 0.13, z + 0.28), [-1, 0, 0]);
  r.glow([0.08, 0.5, 0.18]).face(circle(0.07, 0.006, y - 0.34, z + 0.12), [-1, 0, 0]);
  const rand = random(33);
  const stars = r.glow([2, 2.2, 2.6]);
  for (let i = 0; i < 40; i++) {
    const [a, d] = [rand() * 6.283, Math.sqrt(rand()) * 0.74];
    stars.box([x - 0.003, y + Math.sin(a) * d, z + Math.cos(a) * d], [0.001, 0.006, 0.006]);
  }
  for (const [radius, depth, tube, skin] of [
    [0.88, 0.04, 0.1, r.m.paintWhite],
    [0.79, 0.07, 0.025, r.m.darkSteel],
  ] as const) {
    const ring = circle(radius, depth);
    r.mesh(skin).pipe([...ring, ring[0]!, ring[1]!], tube, 8);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    r.slab(
      r.m.steel,
      [x - 0.16, y + Math.sin(a) * 0.9 - 0.025, z + Math.cos(a) * 0.9 - 0.025],
      [x - 0.13, y + Math.sin(a) * 0.9 + 0.025, z + Math.cos(a) * 0.9 + 0.025],
      0.012,
    );
  }
}

/** Equipment racks with drawers, and lamps that blink about something. */
function racks(r: RoomKit): Part {
  const rand = random(55);
  const led = [r.kit.glow([0.2, 5, 1]), r.kit.glow([6, 3, 0.2])];
  const spots: [number, number, number][] = [];
  for (const [x, face] of [
    [ORBIT[1] - 0.01, -1],
    [ORBIT[0] + 0.01, 1],
  ] as const) {
    const box = (
      material: MaterialId,
      d0: number,
      y0: number,
      z0: number,
      d1: number,
      y1: number,
      z1: number,
    ) =>
      r.slab(
        material,
        [Math.min(x + face * d0, x + face * d1), y0, z0],
        [Math.max(x + face * d0, x + face * d1), y1, z1],
        0.006,
      );
    box(r.m.paintGrey, 0, 0.008, 18.8, 0.33, 2.3, 21.2);
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 5; k++) {
        const z = 18.84 + i * 0.58;
        const y = 0.12 + k * 0.43;
        box(rand() < 0.25 ? r.m.paintBeige : r.m.paintWhite, 0.33, y, z, 0.37, y + 0.4, z + 0.55);
        box(r.m.darkSteel, 0.371, y + 0.3, z + 0.16, 0.385, y + 0.325, z + 0.39);
        if (rand() < 0.6) box(r.m.fabricBlue, 0.371, y + 0.06, z + 0.04, 0.378, y + 0.1, z + 0.2);
        if (rand() < 0.7) spots.push([x + face * 0.374, y + 0.34, z + 0.48]);
      }
  }
  const banks = led.map((material, k) =>
    mover(r, material, (m) => {
      for (let i = k; i < spots.length; i += 2) m.box(spots[i]!, [0.004, 0.012, 0.012]);
    }),
  );
  return {
    update(_dt, time) {
      for (let k = 0; k < banks.length; k++) {
        // Off is sunk into the drawer.
        banks[k]!.matrix[12] = Math.sin(time * (2.1 + k * 1.3)) > -0.3 ? 0 : 100;
        banks[k]!.write();
      }
    },
  };
}

/** A slice that got loose. Nobody can catch it. */
function spaceToast(r: RoomKit): Part {
  const slice = (material: MaterialId, k: number, half: number) =>
    mover(r, material, (m) => {
      const outline: [number, number][] = [
        [-0.13, -0.15],
        [0.13, -0.15],
        [0.13, 0.06],
        [0.165, 0.1],
        [0.13, 0.155],
        [0, 0.175],
        [-0.13, 0.155],
        [-0.165, 0.1],
        [-0.13, 0.06],
      ];
      m.prism(
        outline.map(([u, v]) => [u * k, v * k]),
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        half,
      );
    });
  const parts = [slice(r.m.paintBeige, 0.86, 0.024), slice(r.m.cardboard, 1, 0.018)];
  return {
    update(_dt, time) {
      const [c, s] = [Math.cos(time * 0.35), Math.sin(time * 0.35)];
      for (let i = 0; i < parts.length; i++) {
        const { matrix, write } = parts[i]!;
        matrix[0] = matrix[5] = c;
        matrix[1] = s;
        matrix[4] = -s;
        matrix[12] = -10.3 + Math.sin(time * 0.11) * 0.5;
        matrix[13] = 2.75 + Math.sin(time * 0.5) * 0.12;
        matrix[14] = 14.5 + Math.sin(time * 0.07) * 1.4;
        write();
      }
    },
  };
}

function orbit(r: RoomKit): Part[] {
  const { padding, raised, paintYellow, fabricBlue, steel, plasticWhite, darkSteel } = r.m;
  const [from, to] = ORBIT;
  skins(r, ORBIT, raised, padding, plasticWhite);
  // Panels stand out from the walls with grooves between them.
  for (const [x, face] of [
    [from + 0.01, 1],
    [to - 0.01, -1],
  ] as const) {
    for (let z = Z0 + 0.15; z < 18.4; z += 1.23)
      for (const y of [0.12, 1.32, 2.52]) {
        if (face < 0 && z > 13.8 && z < 16.8 && y < 2.5) continue;
        r.slab(
          padding,
          [Math.min(x, x + face * 0.04), y, z],
          [Math.max(x, x + face * 0.04), y + 1.12, z + 1.15],
          0.018,
          false,
        );
      }
    for (const y of [1.14, 2.44]) {
      const rail = x + face * 0.14;
      const [z0, z1] = face < 0 && y < 2 ? [16.9, 18.6] : [11.4, 18.6];
      r.mesh(paintYellow).pipe(
        [
          [x + face * 0.04, y, z0],
          [rail, y, z0 + 0.1],
          [rail, y, z1 - 0.1],
          [x + face * 0.04, y, z1],
        ],
        0.022,
        8,
      );
      for (let z = z0 + 1.8; z < z1 - 0.5; z += 1.8)
        r.mesh(steel).pipe(
          [
            [x, y, z],
            [rail, y, z],
          ],
          0.012,
          6,
        );
    }
    for (const z of [12.45, 17.4])
      r.slab(
        fabricBlue,
        [Math.min(x, x + face * 0.052), 0.2, z],
        [Math.max(x, x + face * 0.052), 3.4, z + 0.07],
        0.004,
        false,
      );
  }
  for (let x = from + 0.12; x < to - 1; x += 1.36)
    for (let z = Z0 + 0.15; z < Z1 - 1; z += 1.38)
      r.slab(padding, [x, TOP - 0.05, z], [x + 1.28, TOP - 0.01, z + 1.3], 0, false);
  // Cold strips where walls meet ceiling and floor.
  const strip = r.glow([2.2, 3.6, 5]);
  for (const x of [from + 0.07, to - 0.07]) {
    strip.box([x, 3.58, 15], [0.012, 0.012, 3.6]);
    strip.box([x, 0.04, 15], [0.008, 0.008, 3.6]);
  }
  for (const z of [13, 16.6, 20]) {
    const mid = (from + to) / 2;
    r.slab(
      darkSteel,
      [mid - 0.75, TOP - 0.085, z - 0.09],
      [mid + 0.75, TOP - 0.05, z + 0.09],
      0.01,
    );
    r.glow([5, 6.5, 8]).box([mid, TOP - 0.09, z], [0.7, 0.004, 0.06]);
    shine(r, [mid, TOP - 0.18, z], { tint: COLD, strength: 0.65, range: 7, outer: 1.35 });
  }
  hatch(r, (from + to) / 2, Z0);
  porthole(r);
  return [racks(r), spaceToast(r)];
}

/** Oak slats, a long bench and the ticket machine. The number called is 3. */
function waiting(r: RoomKit): void {
  const { oak, walnut, darkSteel, fabricOrange, paintRed, paper, chrome } = r.m;
  for (const [from, to] of [
    [-22.6, -19.2],
    [-17, -16.2],
    [-14.6, -11.6],
  ] as const) {
    for (let x = from; x < to - 0.05; x += 0.14)
      r.slab(oak, [x, 0.09, 2.3], [x + 0.065, 2.7, 2.335], 0, false);
    r.slab(walnut, [from - 0.02, 2.7, 2.3], [to, 2.76, 2.37], 0.008, false);
    r.slab(walnut, [from + 0.1, 0.4, 2.34], [to - 0.1, 0.46, 2.76], 0.012);
    for (let x = from + 0.25; x < to - 0.2; x += 1.2)
      r.slab(darkSteel, [x, 0, 2.38], [x + 0.05, 0.398, 2.72], 0.006);
    r.slab(fabricOrange, [from + 0.2, 0.462, 2.38], [from + 0.75, 0.52, 2.72], 0.025);
  }
  r.mesh(chrome).lathe(
    [
      [0, 0.001],
      [0, 0.18],
      [0.02, 0.16],
      [0.04, 0.025],
      [1.05, 0.025],
    ],
    20,
    [-10.3, 0, 5],
    "y",
  );
  r.slab(paintRed, [-10.42, 1.05, 4.9], [-10.18, 1.3, 5.1], 0.05);
  r.slab(paper, [-10.17, 1.1, 4.97], [-10.1, 1.102, 5.03], 0, false);
}

/** Where customers wait, between the lobby and their suites. */
function lounge(r: RoomKit): void {
  const { fabricBlue, fabricOrange, fabricGrey, fabricCream, walnut, brass, marble } = r.m;
  r.slab(fabricBlue, [-29.6, 0.001, 7.7], [-26.2, 0.012, 10.6], 0.003, false);
  sofa(r, [-29.2, 0, 9.2], Math.PI / 2, 2, fabricOrange);
  table(r, [-27.6, 0, 9], Math.PI / 2, [1, 0.42, 0.7], walnut, brass);
  sofa(r, [-22, 0, 10.2], Math.PI, 2, fabricGrey);
  sofa(r, [-15.4, 0, 10.2], Math.PI, 2, fabricGrey);
  // A runner from the lobby to the far end.
  r.slab(fabricCream, [-28.6, 0.001, 6.2], [-8.5, 0.008, 7.6], 0.003, false);
  for (const z of [6.28, 7.52])
    r.slab(walnut, [-28.6, 0.008, z - 0.03], [-8.5, 0.01, z + 0.03], 0, false);
  for (const [x, z, h, seed] of [
    [-29.2, 2.9, 2.2, 11],
    [-29.2, 10.4, 1.4, 12],
    [-13.7, 10.3, 1.8, 13],
    [-9, 10.3, 2.4, 14],
  ] as const)
    plant(r, [x, 0, z], h, seed, marble);
  sprinklers(r, [-29.6, 3.6, 4.3], [-8.4, 3.6, 4.3]);
  for (const x of [-27, -22, -17, -11.5])
    pendant(r, [x, 2.75, 6.9], TOP, 0.34, r.m.paintYellow, {
      tint: WARM,
      strength: 1.5,
      range: 8,
      outer: 1.3,
    });
  waiting(r);
}

export const customers: Design = {
  solids,
  build(r) {
    lounge(r);
    fronts(r);
    return [grandma(r), megacorp(r), ...orbit(r)];
  },
};
