/** The operator's workshop: a robot builds suites, one little glass wall at a time. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { duct, movable, officeChair, piece, table } from "../furnish";
import type { RoomKit } from "../kit";
import { Duty } from "../kit";
import { pendant, shine } from "../lamps";
import { Quick } from "../mesher";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";
import { neon } from "./signs";

/** Middle of the assembly table, and the height the rail hangs at. */
const [TX, TZ, TOP] = [17.9, -10.1, 0.85];
const RAIL = 3.45;

/** A half-finished glass suite, a dolls' house: `walls` of four are up. */
function suite(r: RoomKit, at: V3, yaw: number, walls: number, roof: boolean): void {
  const f = piece(r, at, yaw);
  const { oakFloor, chrome, glass, fabricRed, fabricBlue, oak, plasticWhite, paintBlack, leaf } =
    r.m;
  const [w, h, d] = [0.19, 0.24, 0.15];
  f.box(oakFloor, [0, 0.012, 0], [w + 0.015, 0.012, d + 0.015], 0.004);
  for (const s of [-1, 1])
    for (const e of [-1, 1]) f.box(chrome, [s * w, 0.024 + h / 2, e * d], [0.005, h / 2, 0.005], 0);
  const sides: [V3, V3][] = [
    [
      [0, 0, -d],
      [w - 0.006, h / 2, 0.002],
    ],
    [
      [-w, 0, 0],
      [0.002, h / 2, d - 0.006],
    ],
    [
      [w, 0, 0],
      [0.002, h / 2, d - 0.006],
    ],
    [
      [-w / 2, 0, d],
      [w / 2 - 0.006, h / 2, 0.002],
    ],
  ];
  for (const [[u, , out], half] of sides.slice(0, walls)) {
    f.box(glass, [u, 0.024 + h / 2, out], half, 0, 0, false);
    f.box(chrome, [u, 0.027 + h, out], [half[0] + 0.002, 0.004, half[2] + 0.002], 0);
  }
  if (roof) f.box(plasticWhite, [0.03, 0.04 + h, -0.02], [w, 0.008, d], 0.003, 0.12);
  // Bed, desk with a screen, a plant no taller than a thumb.
  f.box(plasticWhite, [-0.09, 0.045, -0.07], [0.07, 0.02, 0.05], 0.008);
  f.box(fabricRed, [-0.065, 0.07, -0.07], [0.05, 0.007, 0.052], 0.004);
  f.box(oak, [0.1, 0.085, -0.08], [0.055, 0.004, 0.03], 0.002);
  for (const u of [0.055, 0.145]) f.box(paintBlack, [u, 0.052, -0.08], [0.003, 0.028, 0.025], 0);
  f.box(paintBlack, [0.1, 0.115, -0.095], [0.03, 0.02, 0.003], 0);
  f.box(fabricBlue, [0.09, 0.05, -0.02], [0.022, 0.026, 0.022], 0.008);
  f.lathe(
    r.m.ceramic,
    [0.14, 0, 0.09],
    [
      [0.024, 0.001],
      [0.024, 0.014],
      [0.055, 0.019],
    ],
    10,
  );
  f.box(leaf, [0.14, 0.078, 0.09], [0.022, 0.026, 0.022], 0.018);
}

function assembly(r: RoomKit): void {
  const { oak, darkSteel, paintYellow, paintBlack, glass, chrome, plasticGrey, steel } = r.m;
  const f = piece(r, [TX, 0, TZ], 0);
  f.lathe(
    oak,
    [0, 0, 0],
    [
      [TOP - 0.06, 0.001],
      [TOP - 0.06, 0.81],
      [TOP - 0.045, 0.85],
      [TOP - 0.005, 0.85],
      [TOP, 0.84],
      [TOP, 0.001],
    ],
    40,
  );
  f.lathe(
    darkSteel,
    [0, 0, 0],
    [
      [0.001, 0.5],
      [0.04, 0.48],
      [0.09, 0.14],
      [TOP - 0.1, 0.11],
      [TOP - 0.06, 0.4],
    ],
    24,
  );
  suite(r, f.p(-0.42, TOP, 0.12), 0.5, 4, true);
  suite(r, f.p(0.15, TOP, -0.4), -0.25, 3, false);
  suite(r, f.p(0.43, TOP, 0.18), -0.8, 1, false);
  // Walls waiting their turn, tweezers, a tube of glue.
  for (let i = 0; i < 4; i++)
    r.mesh(glass, false).box(
      f.p(-0.1, TOP + 0.004 + i * 0.006, 0.5),
      [0.17, 0.0025, 0.11],
      0,
      i * 0.07,
    );
  f.pipe(
    chrome,
    [
      [0.2, TOP + 0.006, 0.55],
      [0.34, TOP + 0.006, 0.6],
    ],
    0.004,
    5,
  );
  f.pipe(
    paintYellow,
    [
      [-0.45, TOP + 0.016, 0.48],
      [-0.35, TOP + 0.016, 0.55],
    ],
    0.015,
    8,
  );
  // The gantry: two brackets from the slab, an I beam, a cable chain.
  for (const x of [11.2, 14.6, 19.6])
    r.slab(darkSteel, [x - 0.04, RAIL + 0.08, TZ - 0.05], [x + 0.04, 3.7, TZ + 0.05]);
  for (const y of [RAIL - 0.07, RAIL + 0.068])
    r.slab(paintYellow, [11, y, TZ - 0.07], [19.8, y + 0.014, TZ + 0.07]);
  r.slab(paintYellow, [11, RAIL - 0.056, TZ - 0.012], [19.8, RAIL + 0.068, TZ + 0.012]);
  for (const x of [11, 19.77])
    r.slab(paintBlack, [x, RAIL - 0.1, TZ - 0.1], [x + 0.03, RAIL + 0.1, TZ + 0.1]);
  for (let x = 13.2; x < TX - 0.2; x += 0.11)
    r.slab(plasticGrey, [x, RAIL + 0.088, TZ - 0.04], [x + 0.09, RAIL + 0.128, TZ + 0.04], 0.008);
  r.slab(darkSteel, [13.1, RAIL + 0.082, TZ - 0.06], [TX, RAIL + 0.087, TZ + 0.06]);
  // Carriage with rollers and the arm's base.
  for (const s of [-1, 1]) {
    r.slab(
      paintBlack,
      [TX - 0.2, RAIL - 0.13, TZ + s * 0.085 - 0.012],
      [TX + 0.2, RAIL + 0.03, TZ + s * 0.085 + 0.012],
    );
    for (const e of [-0.13, 0.13])
      r.mesh(steel).pipe(
        [
          [TX + e, RAIL - 0.02, TZ + s * 0.05],
          [TX + e, RAIL - 0.02, TZ + s * 0.11],
        ],
        0.035,
        10,
      );
  }
  r.slab(paintBlack, [TX - 0.2, RAIL - 0.17, TZ - 0.11], [TX + 0.2, RAIL - 0.11, TZ + 0.11], 0.015);
  r.mesh(paintYellow).pipe(
    [
      [TX, RAIL - 0.17, TZ],
      [TX, RAIL - 0.34, TZ],
    ],
    0.13,
    20,
  );
}

const pose = (m: Float32Array, yaw: number, pitch: number, x: number, y: number, z: number) => {
  const [c, s, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  m[0] = c * cp;
  m[1] = sp;
  m[2] = -s * cp;
  m[4] = -c * sp;
  m[5] = cp;
  m[6] = s * sp;
  m[8] = s;
  m[9] = 0;
  m[10] = c;
  m[12] = x;
  m[13] = y;
  m[14] = z;
};

/** Shoulder, elbow and hand. The arm turns about the upright; the forearm nods at the elbow. */
function arm(r: RoomKit): Part {
  const { paintBlack, steel, glass, chrome } = r.m;
  const orange = r.m.cableOrange;
  const SHOULDER: V3 = [TX, RAIL - 0.45, TZ];
  const [EX, EY] = [-0.5, -0.65];
  const upper = [new Quick(), new Quick()] as const;
  upper[0].box([0, 0, 0], [0.11, 0.11, 0.11], 0.05);
  upper[0].pipe(
    [
      [0, 0, 0],
      [EX, EY, 0],
    ],
    0.075,
    14,
  );
  upper[0].pipe(
    [
      [EX * 0.15, EY * 0.15, 0],
      [EX * 0.45, EY * 0.45, 0],
    ],
    0.092,
    14,
  );
  upper[1].pipe(
    [
      [0, 0, -0.14],
      [0, 0, 0.14],
    ],
    0.07,
    16,
  );
  upper[1].pipe(
    [
      [EX, EY, -0.12],
      [EX, EY, 0.12],
    ],
    0.062,
    16,
  );
  upper[1].pipe(
    [
      [0, 0.12, 0.07],
      [EX * 0.5, EY * 0.5 + 0.17, 0.07],
      [EX, EY + 0.11, 0.07],
    ],
    0.016,
    6,
  );
  // Around the elbow.
  const fore = [new Quick(), new Quick(), new Quick()] as const;
  fore[0].pipe(
    [
      [0, 0, 0],
      [0.18, -0.7, 0],
    ],
    0.055,
    14,
  );
  fore[1].pipe(
    [
      [0.17, -0.66, 0],
      [0.195, -0.76, 0],
    ],
    0.066,
    14,
  );
  fore[1].box([0.2, -0.81, 0], [0.04, 0.025, 0.075], 0.008);
  for (const s of [-1, 1]) fore[1].box([0.2, -0.89, s * 0.064], [0.014, 0.065, 0.008], 0.004);
  fore[2].box([0.2, -0.95, 0], [0.11, 0.085, 0.003]);
  const above = movable(r, [
    [upper[0], orange],
    [upper[1], paintBlack],
  ]);
  const below = movable(r, [
    [fore[0], orange],
    [fore[1], steel],
    [fore[2], glass],
  ]);
  const update = (_dt: number, time: number): void => {
    // Looks at one suite, then the next, and hesitates over the third.
    const yaw = -0.35 + Math.sin(time * 0.31) * 0.85;
    const nod = Math.sin(time * 0.83) * 0.09 + Math.sin(time * 2.9) * 0.012;
    pose(above.matrices, yaw, 0, SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    above.write();
    pose(
      below.matrices,
      yaw,
      nod,
      SHOULDER[0] + Math.cos(yaw) * EX,
      SHOULDER[1] + EY,
      SHOULDER[2] - Math.sin(yaw) * EX,
    );
    below.write();
  };
  update(0, 0);
  r.mesh(chrome).pipe(
    [
      [TX, RAIL - 0.34, TZ],
      [TX, SHOULDER[1], TZ],
    ],
    0.07,
    16,
  );
  return { update };
}

/** Plan chests: wide shallow drawers, one not quite shut, rolls on top. */
function chest(r: RoomKit, at: V3, w: number, seed: number): void {
  const f = piece(r, at, 0);
  const { paintGrey, paintBlue, brass, paper, plasticBlack } = r.m;
  const rand = random(seed);
  f.box(plasticBlack, [0, 0.04, -0.02], [w / 2 - 0.04, 0.04, 0.3], 0);
  f.box(paintGrey, [0, 0.5, 0], [w / 2, 0.42, 0.34], 0.01);
  f.box(paintGrey, [0, 0.935, 0.005], [w / 2 + 0.012, 0.015, 0.355], 0.005);
  for (let i = 0; i < 7; i++) {
    const y = 0.14 + i * 0.118;
    const open = i === 4 && seed % 2 ? 0.13 : 0;
    f.box(paintGrey, [0, y, 0.349 + open], [w / 2 - 0.02, 0.054, 0.009], 0.004);
    if (open) {
      f.box(paintGrey, [0, y - 0.045, 0.41], [w / 2 - 0.04, 0.004, 0.07], 0);
      f.box(paper, [0.06, y - 0.036, 0.41], [w / 2 - 0.2, 0.003, 0.06], 0);
    }
    for (const u of [-w / 4, w / 4])
      f.box(brass, [u, y, 0.366 + open], [0.06, 0.012, 0.008], 0.004);
    f.box(paper, [0, y + 0.02, 0.359 + open], [0.04, 0.014, 0.001], 0);
  }
  for (let i = 0; i < 3; i++) {
    const u = -w / 2 + 0.2 + rand() * 0.2;
    const radius = 0.028 + rand() * 0.015;
    const out = -0.26 + i * 0.085;
    f.pipe(
      i === 1 ? paintBlue : paper,
      [
        [u, 0.95 + radius, out],
        [u + 0.55, 0.95 + radius, out + rand() * 0.02],
      ],
      radius,
      10,
    );
  }
}

/** A tilted drawing board on a steel stand, with a ruler and a half-drawn floor plan. */
function drafting(r: RoomKit, at: V3, yaw: number): void {
  const f = piece(r, at, yaw);
  const { oak, darkSteel, steel, paper, paintBlue, chrome, plasticBlack } = r.m;
  for (const u of [-0.62, 0.62]) {
    f.box(darkSteel, [u, 0.02, 0], [0.035, 0.02, 0.36], 0.006);
    f.box(darkSteel, [u, 0.45, 0], [0.028, 0.43, 0.028], 0.005);
  }
  f.pipe(
    steel,
    [
      [-0.62, 0.2, 0],
      [0.62, 0.2, 0],
    ],
    0.018,
    8,
  );
  const [rise, run] = [Math.sin(0.55), Math.cos(0.55)];
  /** A flat rectangle on the board: u, down the slope, lifted off it. */
  const lie = (
    material: MaterialId,
    u: number,
    v: number,
    hu: number,
    hv: number,
    lift: number,
  ): void => {
    const p = (a: number, b: number): V3 =>
      f.p(u + a, 0.99 - (v + b) * rise + lift * run, (v + b) * run + lift * rise);
    // Rows from the far edge down the slope, so that the face looks up.
    r.mesh(material, false).grid([
      [p(-hu, hv), p(hu, hv)],
      [p(-hu, -hv), p(hu, -hv)],
    ]);
  };
  lie(oak, 0, 0, 0.75, 0.46, 0);
  // The underside, seen from behind.
  const q = (a: number, b: number): V3 => f.p(a, 0.984 - b * rise, b * run);
  r.mesh(oak, false).grid([
    [q(-0.75, -0.46), q(0.75, -0.46)],
    [q(-0.75, 0.46), q(0.75, 0.46)],
  ]);
  for (const u of [-0.62, 0.62]) f.box(darkSteel, [u, 0.91, 0], [0.028, 0.035, 0.07], 0.005);
  // The edges of the board, so that it has a thickness.
  for (const v of [-0.45, 0.45])
    f.box(oak, [0, 0.972 - v * rise, v * run], [0.75, 0.012, 0.012], 0.003);
  lie(paper, -0.04, -0.03, 0.56, 0.36, 0.003);
  for (const v of [-0.3, -0.05, 0.24]) lie(paintBlue, -0.04, v, 0.48, 0.004, 0.005);
  for (const u of [-0.5, -0.14, 0.18, 0.44]) lie(paintBlue, u, -0.03, 0.004, 0.27, 0.0055);
  lie(chrome, 0, 0.14, 0.73, 0.025, 0.012);
  lie(plasticBlack, 0.3, 0.3, 0.09, 0.006, 0.02);
  for (const v of [-0.46, 0.46])
    f.pipe(
      darkSteel,
      [
        [-0.75, 0.975 - v * rise, v * run],
        [0.75, 0.975 - v * rise, v * run],
      ],
      0.018,
      8,
    );
}

/** Open racks of little tilted bins, each with its sort of part. */
function bins(r: RoomKit, at: V3, yaw: number, w: number, seed: number): void {
  const f = piece(r, at, yaw);
  const {
    darkSteel,
    paintRed,
    paintYellow,
    paintBlue,
    paintGreen,
    steel,
    brass,
    plasticWhite,
    paper,
  } = r.m;
  const rand = random(seed);
  for (const u of [-w / 2, w / 2]) f.box(darkSteel, [u, 0.85, 0.03], [0.02, 0.85, 0.025], 0.004);
  const n = Math.floor(w / 0.2);
  for (let row = 0; row < 6; row++) {
    const y = 0.45 + row * 0.22;
    f.box(darkSteel, [0, y - 0.012, 0.022], [w / 2 - 0.022, 0.012, 0.012], 0);
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + ((i + 0.5) * w) / n;
      const colour = [paintRed, paintYellow, paintBlue, paintGreen][(row + seed) % 4]!;
      f.box(colour, [u, y + 0.006, 0.14], [0.085, 0.006, 0.1], 0);
      for (const s of [-1, 1])
        f.box(colour, [u + s * 0.082, y + 0.055, 0.13], [0.004, 0.048, 0.095], 0);
      f.box(colour, [u, y + 0.035, 0.238], [0.085, 0.035, 0.004], 0.002);
      f.box(paper, [u, y + 0.035, 0.244], [0.035, 0.016, 0.001], 0, 0, false);
      const part = [steel, brass, plasticWhite][Math.floor(rand() * 3)]!;
      if (rand() < 0.8)
        for (let k = 0; k < 2; k++)
          f.box(
            part,
            [u + (rand() - 0.5) * 0.09, y + 0.03 + k * 0.018, 0.11 + rand() * 0.07],
            [0.028, 0.016, 0.022],
            0.006,
            rand() * 3,
          );
    }
  }
}

function workLamp(r: RoomKit, at: V3, reach: V3): void {
  const { darkSteel, paintGreen, chrome } = r.m;
  const [x, y, z] = at;
  const head: V3 = [x + reach[0], y + reach[1], z + reach[2]];
  r.mesh(darkSteel).lathe(
    [
      [0, 0.09],
      [0.02, 0.085],
      [0.03, 0.012],
    ],
    16,
    at,
    "y",
  );
  r.mesh(chrome).pipe(
    [
      [x, y + 0.02, z],
      [x + reach[0] * 0.1, y + reach[1] + 0.22, z + reach[2] * 0.1],
      [head[0], head[1] + 0.06, head[2]],
    ],
    0.01,
    6,
  );
  r.mesh(paintGreen).lathe(
    [
      [-0.05, 0.085],
      [0.045, 0.04],
      [0.07, 0.012],
      [0.07, 0.001],
    ],
    18,
    head,
    "y",
  );
  r.glow([8, 5.8, 3]).box([head[0], head[1] - 0.025, head[2]], [0.028, 0.014, 0.028], 0.01);
}

const circle = (radius: number): V3[] =>
  Array.from({ length: 33 }, (_, i): V3 => {
    const a = (i / 32) * Math.PI * 2;
    return [TX + Math.cos(a) * radius, 0.0015, TZ + Math.sin(a) * radius];
  });

/** Glass walls on an A frame, a tool trolley, boards for plans, paint on the floor where the arm swings. */
function supplies(r: RoomKit): void {
  const {
    darkSteel,
    glassGreen,
    paintRed,
    paintYellow,
    chrome,
    rubber,
    cardboard,
    oak,
    steel,
    perforated,
  } = r.m;
  const f = piece(r, [18.3, 0, -4.3], -Math.PI / 2 + 0.12);
  f.box(darkSteel, [0, 0.09, 0], [0.55, 0.03, 0.3], 0.008);
  for (const u of [-0.52, 0.52])
    for (const s of [-1, 1])
      f.pipe(
        darkSteel,
        [
          [u, 0.1, s * 0.26],
          [u, 1.2, s * 0.02],
        ],
        0.02,
        8,
      );
  f.pipe(
    darkSteel,
    [
      [-0.52, 1.2, 0],
      [0.52, 1.2, 0],
    ],
    0.022,
    8,
  );
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
      const [w, low, high] = [0.47 - i * 0.07, s * (0.2 + i * 0.035), s * (0.05 + i * 0.03)];
      const rows: V3[][] = [
        [f.p(-w, 0.125, low), f.p(w, 0.125, low)],
        [f.p(-w, 0.95, high), f.p(w, 0.95, high)],
      ];
      r.mesh(glassGreen, false).grid(rows);
      r.mesh(glassGreen, false).grid(rows.map((row) => row.toReversed()));
      f.pipe(
        chrome,
        [
          [-w, 0.95, high],
          [w, 0.95, high],
        ],
        0.006,
        5,
      );
    }
  const t = piece(r, [19.35, 0, -11.35], -0.35);
  for (const y of [0.25, 0.55, 0.85]) {
    t.box(paintRed, [0, y, 0], [0.34, 0.012, 0.22], 0.004);
    for (const s of [-1, 1])
      t.box(paintRed, [0, y + 0.035, s * 0.215], [0.34, 0.025, 0.006], 0.002);
  }
  for (const u of [-0.32, 0.32])
    for (const out of [-0.2, 0.2]) {
      t.box(paintRed, [u, 0.5, out], [0.014, 0.4, 0.014], 0.003);
      t.box(rubber, [u, 0.05, out], [0.02, 0.05, 0.05], 0.018);
    }
  t.pipe(
    chrome,
    [
      [-0.34, 0.9, -0.2],
      [-0.42, 0.97, -0.2],
      [-0.42, 0.97, 0.2],
      [-0.34, 0.9, 0.2],
    ],
    0.012,
    8,
  );
  t.box(darkSteel, [0.08, 0.9, 0], [0.12, 0.035, 0.09], 0.012);
  // Empty boards above the chests, a tool panel over the west bench.
  for (const x of [10.35, 13.75]) {
    r.slab(oak, [x - 0.85, 1.35, -12], [x + 0.85, 2.35, -11.975], 0.006);
    r.slab(cardboard, [x - 0.79, 1.41, -11.975], [x + 0.79, 2.29, -11.968], 0.002);
  }
  r.slab(perforated, [9.3, 1.45, -11], [9.325, 2.25, -9.3], 0.004);
  for (let i = 0; i < 6; i++) {
    const z = -10.8 + i * 0.27;
    r.mesh(steel).pipe(
      [
        [9.34, 2.1, z],
        [9.34, 1.75 - (i % 3) * 0.08, z],
      ],
      0.012,
      6,
    );
    r.slab(i % 2 ? paintRed : paintYellow, [9.326, 2.02, z - 0.025], [9.36, 2.14, z + 0.025], 0.01);
  }
  // The swing of the arm, and the floor where the suites' tenants wait.
  r.mesh(paintYellow, false).grid([circle(1.25), circle(1.33)]);
  for (const [x0, z0, x1, z1] of [
    [11.6, -9.45, 16.45, -9.38],
    [11.6, -5.6, 16.45, -5.53],
    [11.6, -9.38, 11.67, -5.6],
    [16.38, -9.38, 16.45, -5.6],
  ] as const)
    r.slab(paintYellow, [x0, 0.001, z0], [x1, 0.004, z1], 0, false);
  duct(
    r,
    [
      [9.3, 3.34, -4.6],
      [20, 3.34, -4.6],
    ],
    0.2,
    3.7,
  );
}

export const operator: Design = {
  solids: [
    solid(TX - 0.8, 0, TZ - 0.8, TX + 0.8, 1.2, TZ + 0.8),
    solid(9.4, 0, -12, 11.3, 0.95, -11.28),
    solid(12.8, 0, -12, 14.7, 0.95, -11.28),
    solid(18, 0, -4.9, 18.65, 1.2, -3.7),
    solid(18.95, 0, -11.65, 19.75, 0.95, -11.05),
    // Drafting table and its chair.
    solid(10.2, 0, -5, 11.8, 1.3, -4.05),
    solid(10.7, 0, -3.85, 11.25, 1.1, -3.3),
    // Parts bins on the south and east walls, the small bench on the west.
    solid(15.9, 0, -2.56, 17.1, 1.75, -2.3),
    solid(19.74, 0, -5.4, 20, 1.75, -3),
    solid(9.3, 0, -11, 9.85, 0.9, -9.3),
  ],
  build(r) {
    neon(r, "DO NOT FEED THE ROBOT", [14.6, 2.9, -11.97], "+z", 0.33, [1, 0.12, 0.08]);
    assembly(r);
    supplies(r);
    const robot = arm(r);
    chest(r, [10.35, 0, -11.64], 1.9, 3);
    chest(r, [13.75, 0, -11.64], 1.9, 8);
    drafting(r, [11, 0, -4.5], 0);
    officeChair(r, [10.97, 0, -3.6], Math.PI - 0.35, r.m.fabricGreen);
    bins(r, [16.5, 0, -2.3], Math.PI, 1.2, 1);
    bins(r, [20, 0, -4.8], -Math.PI / 2, 1.1, 2);
    bins(r, [20, 0, -3.6], -Math.PI / 2, 1.1, 3);
    // A narrow bench with the 3D printer that has been on 87 per cent since Tuesday.
    table(r, [9.57, 0, -10.15], Math.PI / 2, [1.6, 0.9, 0.52], r.m.walnut);
    const p = piece(r, [9.57, 0.9, -10.4], Math.PI / 2);
    p.box(r.m.paintBlack, [0, 0.04, 0], [0.2, 0.04, 0.2], 0.01);
    for (const u of [-0.18, 0.18])
      p.box(r.m.darkSteel, [u, 0.27, -0.1], [0.014, 0.2, 0.014], 0.003);
    p.box(r.m.darkSteel, [0, 0.47, -0.1], [0.2, 0.016, 0.018], 0.004);
    p.box(r.m.paintRed, [0.04, 0.3, -0.06], [0.04, 0.035, 0.035], 0.008);
    p.box(r.m.steel, [0, 0.09, 0.02], [0.15, 0.006, 0.15], 0.002);
    p.box(r.m.plasticWhite, [0.03, 0.14, 0.02], [0.05, 0.045, 0.05], 0.012);
    r.glow([0.2, 2.2, 0.6]).box(p.p(0.12, 0.04, 0.202), [0.03, 0.012, 0.001], 0, Math.PI / 2);
    // Work lamps: over the table, on the chest, on the drafting table.
    pendant(r, [TX - 0.85, 2.3, TZ + 0.75], 3.7, 0.2, r.m.paintGreen, {
      tint: [1, 0.76, 0.5],
      strength: 0.75,
      duty: Duty.always,
    });
    workLamp(r, [14.45, 0.95, -11.75], [-0.3, 0.42, 0.22]);
    shine(r, [14.15, 1.3, -11.5], { tint: [1, 0.72, 0.45], strength: 0.12, range: 3, outer: 1.2 });
    workLamp(r, [10.3, 0.9, -9.55], [0.0, 0.45, -0.3]);
    shine(r, [10.3, 1.28, -9.85], { tint: [1, 0.72, 0.45], strength: 0.12, range: 3, outer: 1.2 });
    return [robot];
  },
};
