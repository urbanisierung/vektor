/** The upper corridor: office carpet, a corner to sit, a gallery window, and the same lift, taped. */
import type { MaterialId, Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { extinguisher, liftPortal, lockers, piece, plant, shelves, sofa, table } from "../furnish";
import type { RoomKit } from "../kit";
import { panel, pendant, shine } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";
import { neon } from "./signs";

const Y = 4;
const TOP = 7.7;
const WARM: Rgb = [1, 0.76, 0.5];
const LOUNGE = -18.6;
const PLANTERS = [
  [-28.9, 1.6, 1.5],
  [-11.6, -1.62, 1.2],
  [-7.3, 1.62, 1.7],
  [1.6, -1.6, 1.4],
  [28.9, -1.55, 1.9],
] as const;

function lounge(r: RoomKit): void {
  const { walnut, brass, fabricCream, fabricGreen, fabricOrange, oak } = r.m;
  r.slab(fabricCream, [LOUNGE - 1.8, Y + 0.001, 0.3], [LOUNGE + 1.8, Y + 0.009, 1.9], 0.003, false);
  r.slab(fabricGreen, [LOUNGE - 1.62, Y + 0.009, 0.46], [LOUNGE + 1.62, Y + 0.012, 1.74], 0, false);
  sofa(r, [LOUNGE - 0.55, Y, 1.56], Math.PI, 2, fabricOrange);
  table(r, [LOUNGE, Y, 0.88 + 0.37], 0.02, [0.55, 0.44, 0.0 + 0.5], walnut, brass);
  sofa(r, [LOUNGE + 1.35, Y, 1.55], Math.PI, 1.1, fabricGreen);
  // Slats behind, and two lamps low over the seats.
  for (let u = -2.3; u < 2.3; u += 0.13)
    r.slab(oak, [LOUNGE + u, Y, 1.975], [LOUNGE + u + 0.06, Y + 2.6, 2], 0.006, false);
  for (const u of [-1.1, 0.9])
    pendant(r, [LOUNGE + u, Y + 2.2, 1.35], TOP, 0.2, r.m.paintYellow, {
      tint: WARM,
      strength: 0.35,
      range: 4.5,
    });
}

/** Where water comes from, if somebody has carried the bottle up. */
function cooler(r: RoomKit): void {
  const { plasticWhite, plasticBlack, glassGreen, chrome, paintBlue, paintRed, ceramic } = r.m;
  const f = piece(r, [-3, Y, -1.78], 0);
  f.box(plasticWhite, [0, 0.55, 0], [0.17, 0.55, 0.17], 0.025);
  f.box(plasticBlack, [0, 0.82, 0.165], [0.12, 0.14, 0.008], 0.004);
  f.box(chrome, [0, 0.69, 0.2], [0.13, 0.008, 0.05], 0.003);
  for (const [u, colour] of [
    [-0.05, paintBlue],
    [0.05, paintRed],
  ] as const)
    f.box(colour, [u, 0.92, 0.19], [0.018, 0.028, 0.022], 0.006);
  f.lathe(
    glassGreen,
    [0, 0, 0],
    [
      [1.1, 0.04],
      [1.15, 0.05],
      [1.2, 0.14],
      [1.5, 0.14],
      [1.56, 0.11],
      [1.57, 0.001],
    ],
    20,
  );
  // A spare bottle on the floor and a tube of cups.
  const s = piece(r, [-2.55, Y, -1.8], 0);
  s.lathe(
    glassGreen,
    [0, 0, 0],
    [
      [0.001, 0.13],
      [0.38, 0.14],
      [0.45, 0.05],
      [0.5, 0.045],
      [0.5, 0.001],
    ],
    18,
  );
  f.lathe(
    ceramic,
    [-0.23, 0, 0.02],
    [
      [0.62, 0.001],
      [0.62, 0.036],
      [0.96, 0.04],
      [0.96, 0.001],
    ],
    10,
  );
  f.box(chrome, [-0.18, 0.8, 0.02], [0.012, 0.012, 0.012], 0.003);
}

/** A long low shelf with its top left for what gets put down on the way. */
function longShelf(r: RoomKit): void {
  shelves(r, [7.6, Y, -2], 0, [2.8, 0.92, 0.38], 3, r.m.oak);
  const rand = random(3);
  const colours = [r.m.paintBlue, r.m.paintRed, r.m.cardboard, r.m.paintGreen, r.m.paintBeige];
  // Folders on the lower boards, never all upright.
  for (const y of [0.06, 0.485])
    for (let u = -1.3; u < 1.2;) {
      const w = 0.035 + rand() * 0.035;
      const h = 0.25 + rand() * 0.09;
      if (rand() < 0.75)
        r.slab(
          colours[Math.floor(rand() * colours.length)]!,
          [7.6 + u, Y + y, -1.95],
          [7.6 + u + w - 0.004, Y + y + h, -1.69],
          0.004,
          false,
        );
      u += w + (rand() < 0.1 ? 0.16 : 0);
    }
}

function teaTrolley(r: RoomKit): void {
  const { brass, walnut, rubber, ceramic, chrome } = r.m;
  const f = piece(r, [15.6, Y, -1.74], 0);
  for (const u of [-0.36, 0.36])
    for (const out of [-0.19, 0.19]) {
      f.pipe(
        brass,
        [
          [u, 0.07, out],
          [u, 0.84, out],
        ],
        0.012,
      );
      f.box(rubber, [u, 0.04, out], [0.018, 0.04, 0.038], 0.016);
    }
  for (const y of [0.3, 0.785]) f.box(walnut, [0, y, 0], [0.39, 0.015, 0.22], 0.006);
  f.pipe(
    brass,
    [
      [0.36, 0.84, -0.19],
      [0.48, 0.86, -0.19],
      [0.48, 0.86, 0.19],
      [0.36, 0.84, 0.19],
    ],
    0.012,
  );
  // An urn and a stack of saucers below.
  f.lathe(
    chrome,
    [-0.18, 0, 0],
    [
      [0.315, 0.001],
      [0.315, 0.11],
      [0.58, 0.11],
      [0.62, 0.05],
      [0.66, 0.02],
      [0.66, 0.001],
    ],
    20,
  );
  for (let i = 0; i < 5; i++)
    f.lathe(
      ceramic,
      [0.16 + (i % 2) * 0.008, 0, 0.03],
      [
        [0.32 + i * 0.014, 0.001],
        [0.323 + i * 0.014, 0.06],
        [0.331 + i * 0.014, 0.075],
      ],
      14,
    );
}

/** Glass and a rail before the gallery window to the lobby. */
function gallery(r: RoomKit): void {
  const { steel, oak, glass } = r.m;
  for (let x = -6.3; x < 6.31; x += 1.575) {
    r.slab(steel, [x - 0.018, Y, 1.8], [x + 0.018, Y + 1.04, 1.836], 0.004);
    r.slab(steel, [x - 0.05, Y, 1.77], [x + 0.05, Y + 0.012, 1.866], 0.003, false);
  }
  for (let x = -6.3; x < 6; x += 1.575)
    r.slab(glass, [x + 0.04, Y + 0.14, 1.813], [x + 1.535, Y + 0.94, 1.823], 0.002, false);
  r.mesh(oak).pipe(
    [
      [-6.42, Y + 1.07, 1.818],
      [6.42, Y + 1.07, 1.818],
    ],
    0.03,
    12,
  );
}

/** A frame with nothing in it yet: others hang pictures. `side` -1 north, 1 south. */
function frame(r: RoomKit, x: number, side: number, w: number, h: number, wood: MaterialId): void {
  const f = piece(r, [x, Y + 1.55, side * 2], side > 0 ? Math.PI : 0);
  for (const s of [-1, 1]) {
    f.box(wood, [s * (w / 2 - 0.018), 0, 0.016], [0.018, h / 2, 0.016], 0.006);
    f.box(wood, [0, s * (h / 2 - 0.018), 0.016], [w / 2 - 0.036, 0.018, 0.016], 0.006);
  }
  f.box(r.m.paper, [0, 0, 0.004], [w / 2 - 0.035, h / 2 - 0.035, 0.002], 0, 0, false);
}

function picture(r: RoomKit): void {
  const { oak, walnut, brass, paintBlack } = r.m;
  const hung: readonly [number, number, number, number, MaterialId][] = [
    [-12, -1, 0.7, 0.55, oak],
    [-5, -1, 0.55, 0.75, paintBlack],
    [4, -1, 0.9, 0.62, walnut],
    [10, -1, 0.45, 0.45, brass],
    [22, -1, 0.7, 0.9, oak],
    [-22, 1, 0.8, 0.6, brass],
    [-10, 1, 0.6, 0.6, walnut],
    [17, 1, 0.75, 0.55, paintBlack],
    [27, 1, 0.55, 0.7, oak],
  ];
  for (const [x, side, w, h, wood] of hung) frame(r, x, side, w, h, wood);
}

function handrail(r: RoomKit): void {
  const { oak, brass, fabricGrey } = r.m;
  // Pinboard strips of felt and a rail to lean on, between the doors of the west wing.
  for (const [x0, x1, side] of [
    [-29.6, -28.2, -1],
    [-27.8, -14.5, -1],
    [-8.4, -3.9, -1],
    [25.4, 28, -1],
  ] as const) {
    r.mesh(oak).pipe(
      [
        [x0, Y + 0.98, side * 1.92],
        [x1, Y + 0.98, side * 1.92],
      ],
      0.028,
      10,
    );
    for (let x = x0 + 0.15; x < x1; x += 1.3)
      r.slab(brass, [x, Y + 0.94, -2], [x + 0.025, Y + 0.965, -1.92], 0.003, false);
  }
  for (const x of [-27.3, -24.4])
    r.slab(fabricGrey, [x, Y + 1.15, -2], [x + 0.02, Y + 2.3, -1.98], 0.004, false);
}

/** Crossed barrier tape, in red and white, sagging a little. */
function tape(r: RoomKit): void {
  const { paintRed, paintWhite } = r.m;
  for (const [y0, y1, z] of [
    [0.55, 1.75, 1.832],
    [1.7, 0.6, 1.828],
  ] as const) {
    const at = (t: number, up: number): V3 => [
      20 + (t - 0.5) * 1.34,
      Y + y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * 0.07 + up,
      z,
    ];
    for (let i = 0; i < 16; i++) {
      const [a, b] = [i / 16, (i + 1) / 16];
      r.mesh(i % 2 ? paintWhite : paintRed, false).face(
        [at(a, -0.035), at(b, -0.035), at(b, 0.035), at(a, 0.035)],
        [0, 0, -1],
      );
    }
  }
}

/** Oak frames up both walls and over the ceiling, and a carpet tile border before each door. */
function bays(r: RoomKit): void {
  const { oak, fabricCream } = r.m;
  for (const x of [-28.8, -11.35, 9.3, 18.7, 28.3]) {
    for (const [z0, z1] of [
      [-2, -1.93],
      [1.93, 2],
    ] as const)
      r.slab(oak, [x - 0.08, Y, z0], [x + 0.08, TOP - 0.08, z1], 0.016);
    r.slab(oak, [x - 0.08, TOP - 0.078, -1.995], [x + 0.08, TOP - 0.003, 1.995], 0.012, false);
    r.slab(fabricCream, [x - 0.09, Y + 0.001, -1.92], [x + 0.09, Y + 0.008, 1.92], 0.002, false);
  }
  for (const [x, side, w] of [
    [-14, 1, 1.6],
    [12, 1, 1.6],
    [24, 1, 1.6],
    [-9.85, -1, 1.8],
    [14, -1, 1.6],
  ] as const)
    r.slab(
      r.m.rubber,
      [x - w / 2, Y + 0.001, Math.min(side * 1.35, side * 1.98)],
      [x + w / 2, Y + 0.01, Math.max(side * 1.35, side * 1.98)],
      0.004,
      false,
    );
}

function lights(r: RoomKit): void {
  for (const [i, x] of [-25.8, -13.6, -8.4, -2.6, 3.4, 9.4, 15.6, 21, 26.8].entries())
    panel(r, [x, TOP, i % 2 ? 0.9 : -0.9], { range: 8, strength: 0.8, outer: 1.4 });
  // Over the lift, a little colder, so that the tape is seen.
  r.slab(r.m.darkSteel, [19.7, Y + 2.72, 1.86], [20.3, Y + 2.8, 2], 0.01, false);
  r.glow([5, 5.5, 6]).box([20, Y + 2.716, 1.9], [0.24, 0.003, 0.03]);
  shine(r, [20, Y + 2.65, 1.7], { tint: [0.85, 0.92, 1], strength: 0.2, range: 4 });
}

export const upper: Design = {
  solids: [
    solid(LOUNGE - 1.55, Y, 1.14, LOUNGE + 0.45, Y + 0.85, 2),
    solid(LOUNGE - 0.29, Y, 0.99, LOUNGE + 0.29, Y + 0.44, 1.5),
    solid(LOUNGE + 0.8, Y, 1.13, LOUNGE + 1.9, Y + 0.85, 2),
    solid(-3.35, Y, -2, -2.4, Y + 1.55, -1.6),
    solid(6.2, Y, -2, 9, Y + 0.92, -1.62),
    solid(15.2, Y, -1.97, 16.08, Y + 0.8, -1.51),
    solid(-6.4, Y, 1.78, 6.4, Y + 1.1, 2),
    solid(-26.6, Y, 1.55, -24.2, Y + 1.95, 2),
    ...PLANTERS.map(([x, z]) => solid(x - 0.22, Y, z - 0.22, x + 0.22, Y + 0.45, z + 0.22)),
  ],
  build(r) {
    neon(r, "UPTIME IS A FEELING", [1.5, Y + 2.3, -1.97], "+z", 0.36, [0.2, 0.8, 1]);
    lounge(r);
    cooler(r);
    longShelf(r);
    teaTrolley(r);
    gallery(r);
    picture(r);
    handrail(r);
    lockers(r, [-25.4, Y, 2], Math.PI, [2.4, 1.9, 0.45], 6, 2, r.m.paintGrey, r.m.paintBlue);
    for (const [i, [x, z, h]] of PLANTERS.entries())
      plant(r, [x, Y, z], h, 70 + i, i % 2 ? r.m.concreteDark : r.m.ceramic);
    liftPortal(r, [20, Y, 2], 0);
    tape(r);
    extinguisher(r, [-13, Y, -2], 0);
    bays(r);
    lights(r);
  },
};
