/** The stairwell: steel on concrete, a riser, a hose reel and a bicycle that lives under the landing. */
import type { MaterialId, Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { extinguisher, piece } from "../furnish";
import { Duty, type RoomKit } from "../kit";
import { shine } from "../lamps";
import { type Design, solid } from "./design";

const COOL: Rgb = [0.82, 0.92, 1];
const WARM: Rgb = [1, 0.76, 0.5];
/** Front and back end of the flights, their treads and rises. */
const [FRONT, BACK, TREAD, RISE] = [-5.3, -8.8, 0.35, 0.2];
/** Inner faces: the outer walls and the block between the flights. */
const [WEST, MID_W, MID_E, EAST] = [-12, -9.95, -9.75, -7.7];

/** Height of the line through the noses of a flight that starts at `from` with its foot at `base`. */
const nose = (base: number, from: number, z: number): number =>
  base + (Math.abs(z - from) / TREAD) * RISE + RISE;

function nosings(r: RoomKit): void {
  const { steel, rubber } = r.m;
  for (const base of [0, 4])
    for (let i = 0; i < 10; i++) {
      const up = base + (i + 1) * RISE;
      const west = FRONT - i * TREAD;
      r.slab(
        steel,
        [WEST + 0.05, up - 0.03, west - 0.045],
        [MID_W - 0.05, up + 0.006, west + 0.007],
      );
      r.slab(
        rubber,
        [WEST + 0.08, up, west - 0.036],
        [MID_W - 0.08, up + 0.009, west - 0.016],
        0,
        false,
      );
      const east = BACK + i * TREAD;
      r.slab(
        steel,
        [MID_E + 0.05, up + 2 - 0.03, east - 0.007],
        [EAST - 0.05, up + 2.006, east + 0.045],
      );
      r.slab(
        rubber,
        [MID_E + 0.08, up + 2, east + 0.016],
        [EAST - 0.08, up + 2.009, east + 0.036],
        0,
        false,
      );
    }
}

/** A rail that follows one flight, on brackets, 0.07 m off its wall. */
function rail(
  r: RoomKit,
  wall: number,
  into: number,
  base: number,
  from: number,
  to: number,
): void {
  const x = wall + into * 0.07;
  const dir = Math.sign(to - from);
  const at = (z: number, y: number): V3 => [x, y, z];
  const foot = nose(base, from, from) + 0.9;
  const head = nose(base, from, to - dir * TREAD) + 0.9;
  r.mesh(r.m.steel).pipe(
    [
      at(from - dir * 0.3, foot),
      at(from, foot),
      at(to - dir * TREAD, head),
      at(to + dir * 0.25, head),
    ],
    0.022,
    10,
  );
  for (let i = 0; i < 4; i++) {
    const t = 0.06 + i * 0.29;
    const z = from + (to - dir * TREAD - from) * t;
    const y = foot + (head - foot) * t;
    r.mesh(r.m.darkSteel, false).pipe(
      [
        [wall, y - 0.08, z],
        [x, y - 0.06, z],
        [x, y - 0.015, z],
      ],
      0.008,
      6,
    );
  }
}

/** A band of paint on the outer wall, under the rail. */
function stripe(
  r: RoomKit,
  material: MaterialId,
  x: number,
  out: number,
  base: number,
  from: number,
  to: number,
): void {
  const at = (z: number, y: number): V3 => [x + out * 0.003, y, z];
  const [y0, y1] = [nose(base, from, from), nose(base, from, to)];
  r.mesh(material, false).face(
    [at(from, y0 + 0.3), at(to, y1 + 0.3), at(to, y1 + 0.46), at(from, y0 + 0.46)],
    [out, 0, 0],
  );
}

function flights(r: RoomKit): void {
  const colours = [r.m.paintBlue, r.m.paintYellow];
  for (const [k, base] of [0, 4].entries()) {
    rail(r, WEST, 1, base, FRONT, BACK);
    rail(r, MID_W, -1, base, FRONT, BACK);
    rail(r, MID_E, 1, base + 2, BACK, FRONT);
    rail(r, EAST, -1, base + 2, BACK, FRONT);
    stripe(r, colours[k]!, WEST, 1, base, FRONT, BACK);
    stripe(r, colours[k]!, EAST, -1, base + 2, BACK, FRONT);
  }
  // Guard at the head of the first lane, where nobody may fall.
  const rail8 = r.mesh(r.m.steel);
  for (const y of [8.55, 9.08])
    rail8.pipe(
      [
        [WEST, y, FRONT + 0.05],
        [MID_W, y, FRONT + 0.05],
      ],
      0.024,
      10,
    );
  for (let x = WEST + 0.12; x < MID_W; x += 0.3)
    rail8.pipe(
      [
        [x, 8, FRONT + 0.05],
        [x, 9.08, FRONT + 0.05],
      ],
      0.012,
      8,
    );
}

/** Bars on the floor of each landing: one for the ground, two above, three at the roof. No text needed. */
function markings(r: RoomKit): void {
  const colours = [r.m.paintBlue, r.m.paintYellow, r.m.paintGreen];
  for (const [k, y] of [0, 4, 8].entries()) {
    const m = colours[k]!;
    for (let n = 0; n <= k; n++)
      r.slab(
        m,
        [-11.5 + n * 0.22, y + 0.001, -3.35],
        [-11.38 + n * 0.22, y + 0.004, -2.75],
        0,
        false,
      );
    r.slab(
      m,
      [WEST + 0.08, y + 0.001, FRONT + 0.06],
      [MID_W - 0.08, y + 0.004, FRONT + 0.16],
      0,
      false,
    );
    // The same count high on the west wall.
    for (let n = 0; n <= k; n++)
      r.slab(
        m,
        [WEST, y + 2.0, -4.9 + n * 0.2],
        [WEST + 0.006, y + 2.45, -4.78 + n * 0.2],
        0.002,
        false,
      );
  }
  for (const y of [2, 6])
    r.slab(
      r.m.paintYellow,
      [MID_E + 0.08, y + 0.001, BACK - 0.16],
      [EAST - 0.08, y + 0.004, BACK - 0.06],
      0,
      false,
    );
}

/** A wall lamp: a round back plate with an opal drum. `yaw` as for `piece`. */
function wallLamp(r: RoomKit, at: V3, yaw: number, tint = COOL, duty = Duty.always): void {
  const f = piece(r, at, yaw);
  const group = r.kit.group(duty);
  f.box(r.m.darkSteel, [0, 0, 0.015], [0.19, 0.09, 0.015], 0.008);
  r.glow([6, 6.2, 6.4], [0.7, 0.7, 0.7], group).box(
    f.p(0, 0, 0.055),
    [0.15, 0.055, 0.03],
    0.02,
    yaw,
  );
  for (const u of [-0.162, 0.162]) f.box(r.m.steel, [u, 0, 0.055], [0.012, 0.065, 0.038], 0.006);
  shine(r, f.p(0, -0.05, 0.22), { tint, strength: 1.9, range: 8, outer: 1.45, group }, [
    Math.sin(yaw) * 0.45,
    -0.89,
    Math.cos(yaw) * 0.45,
  ]);
}

function riser(r: RoomKit): void {
  const { paintRed, duct: zinc, copper, darkSteel, paintWhite } = r.m;
  for (const [x, z, radius, m] of [
    [WEST + 0.09, -13.86, 0.07, paintRed],
    [WEST + 0.26, -13.89, 0.055, zinc],
    [WEST + 0.09, -13.66, 0.03, copper],
  ] as const) {
    r.mesh(m).pipe(
      [
        [x, 0, z],
        [x, 11.7, z],
      ],
      radius,
      12,
    );
    for (let y = 0.7; y < 11.5; y += 1.6)
      r.mesh(darkSteel, false).pipe(
        [
          [x, y, z],
          [x, y + 0.05, z],
        ],
        radius + 0.012,
        12,
      );
  }
  for (const y of [1.1, 5.1])
    r.slab(paintWhite, [WEST + 0.06, y, -13.805], [WEST + 0.12, y + 0.18, -13.77], 0.004, false);
}

const ring = (radius: number, out: number): V3[] =>
  Array.from({ length: 25 }, (_, i): V3 => {
    const a = (i / 24) * Math.PI * 2;
    return [Math.cos(a) * radius, 1.15 + Math.sin(a) * radius, out];
  });

function hoseReel(r: RoomKit): void {
  const { paintRed, fabricCream, chrome, brass } = r.m;
  const f = piece(r, [EAST, 0, -3.1], -Math.PI / 2);
  f.box(paintRed, [0, 1.15, 0.012], [0.3, 0.3, 0.012], 0.006);
  for (const out of [0.035, 0.14]) f.pipe(paintRed, ring(0.27, out), 0.014, 8);
  for (let i = 0; i < 4; i++)
    f.pipe(fabricCream, ring(0.23 - i * 0.035, 0.06 + (i % 2) * 0.04), 0.02, 6);
  f.pipe(
    chrome,
    [
      [0, 1.15, 0.02],
      [0, 1.15, 0.16],
    ],
    0.035,
  );
  f.pipe(
    fabricCream,
    [
      [0.22, 1.1, 0.09],
      [0.28, 0.85, 0.11],
      [0.26, 0.7, 0.09],
    ],
    0.02,
  );
  f.pipe(
    brass,
    [
      [0.26, 0.7, 0.09],
      [0.24, 0.56, 0.09],
    ],
    0.018,
  );
}

function bicycle(r: RoomKit): void {
  const { rubber, chrome, paintGreen, leather, paintBlack } = r.m;
  const f = piece(r, [-10.95, 0, -9.45], 0.04);
  const wheel = (u: number): void => {
    const at = (a: number, k: number): V3 => [u + Math.cos(a) * k, 0.335 + Math.sin(a) * k, 0];
    const round = (k: number): V3[] =>
      Array.from({ length: 25 }, (_, i) => at((i / 24) * Math.PI * 2, k));
    f.pipe(rubber, round(0.315), 0.02, 8);
    f.pipe(chrome, round(0.29), 0.008, 6);
    for (let i = 0; i < 10; i++)
      f.pipe(chrome, [at((i / 10) * Math.PI * 2, 0.29), [u, 0.335, 0]], 0.002, 3);
    f.pipe(
      chrome,
      [
        [u, 0.335, -0.05],
        [u, 0.335, 0.05],
      ],
      0.02,
    );
  };
  wheel(-0.54);
  wheel(0.54);
  const tube = (path: V3[], radius = 0.017): void => f.pipe(paintGreen, path, radius, 8);
  const [bb, seat, head, neck]: V3[] = [
    [-0.08, 0.3, 0],
    [-0.19, 0.78, 0],
    [0.38, 0.74, 0],
    [0.34, 0.9, 0],
  ];
  tube([bb!, seat!]);
  tube([seat!, neck!]);
  tube([bb!, head!], 0.02);
  tube([head!, neck!], 0.022);
  tube([[-0.54, 0.335, 0.035], bb!], 0.011);
  tube([[-0.54, 0.335, 0.035], seat!], 0.01);
  tube([head!, [0.54, 0.335, 0.03]], 0.013);
  f.pipe(chrome, [seat!, [-0.22, 0.89, 0]], 0.012);
  f.box(leather, [-0.22, 0.915, 0], [0.13, 0.022, 0.06], 0.02);
  f.pipe(chrome, [neck!, [0.33, 1.0, 0], [0.43, 1.01, 0]], 0.012);
  f.pipe(
    chrome,
    [
      [0.43, 1.01, -0.25],
      [0.45, 1.01, 0.25],
    ],
    0.011,
  );
  for (const out of [-0.23, 0.23])
    f.pipe(
      rubber,
      [
        [0.44, 1.01, out - 0.05],
        [0.44, 1.01, out + 0.05],
      ],
      0.018,
    );
  f.pipe(
    paintBlack,
    [
      [-0.08, 0.3, -0.09],
      [-0.08, 0.3, 0.07],
      [-0.02, 0.17, 0.07],
      [-0.02, 0.17, 0.14],
    ],
    0.011,
  );
  // A basket that holds somebody's spare cable.
  f.box(paintBlack, [0.62, 0.78, 0], [0.13, 0.008, 0.14], 0.003);
  for (const out of [-0.135, 0.135])
    f.box(paintBlack, [0.62, 0.85, out], [0.13, 0.07, 0.005], 0.002);
  for (const u of [0.495, 0.745]) f.box(paintBlack, [u, 0.85, 0], [0.005, 0.07, 0.14], 0.002);
  f.pipe(
    r.m.cableBlue,
    Array.from({ length: 20 }, (_, i): V3 => [
      0.62 + Math.cos(i) * 0.08,
      0.8 + i * 0.005,
      Math.sin(i) * 0.09,
    ]),
    0.008,
    5,
  );
}

export const stairs: Design = {
  solids: [
    solid(WEST, 0, -14, WEST + 0.34, 11.7, -13.6),
    solid(EAST - 0.18, 0, -3.42, EAST, 1.45, -2.8),
  ],
  build(r) {
    nosings(r);
    flights(r);
    markings(r);
    riser(r);
    hoseReel(r);
    bicycle(r);
    extinguisher(r, [EAST, 4, -2.9], -Math.PI / 2);
    // One lamp per landing, one under the first for the bicycle, one over each head of a flight.
    wallLamp(r, [-8.3, 2.65, -2.3], Math.PI);
    wallLamp(r, [-9.85, 4.35, -14], 0);
    wallLamp(r, [-8.3, 6.65, -2.3], Math.PI);
    wallLamp(r, [-9.85, 8.35, -14], 0);
    wallLamp(r, [-8.3, 10.65, -2.3], Math.PI);
    wallLamp(r, [-11, 1.35, -14], 0, WARM);
    wallLamp(r, [WEST, 4.3, -7.1], Math.PI / 2);
    wallLamp(r, [EAST, 8.0, -7.1], -Math.PI / 2);
  },
};
