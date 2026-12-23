/** The service mesh: the long ground corridor, with coloured ways on the floor and a lift that is nearly fixed. */
import type { MaterialId, Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import {
  cableTray,
  chair,
  duct,
  extinguisher,
  liftPortal,
  mover,
  piece,
  sprinklers,
} from "../furnish";
import { Duty, type RoomKit } from "../kit";
import { shine } from "../lamps";
import { type Design, type Part, solid } from "./design";

const WARM: Rgb = [1, 0.76, 0.5];
const NEUTRAL: Rgb = [1, 0.9, 0.78];
const LIFT = 20;
/** Where a door is, on which side (-1 north, 1 south), how wide and high, and its colour. */
const DOORS = [
  { x: -24, side: 1, w: 1.6, h: 2.4, colour: "terracotta", lane: -0.95 },
  { x: -20, side: -1, w: 2.4, h: 2.4, colour: "paintBlue", lane: -0.75 },
  { x: -9.85, side: -1, w: 1.8, h: 2.4, colour: "paintWhite", lane: -0.55 },
  { x: 0, side: 1, w: 3, h: 3, colour: "brass", lane: 0 },
  { x: 1, side: -1, w: 2, h: 2.4, colour: "paintYellow", lane: -0.35 },
  { x: 14, side: -1, w: 1.6, h: 2.4, colour: "paintGreen", lane: 0.35 },
  { x: 21.3, side: -1, w: 1.4, h: 2.4, colour: "rubber", lane: 0.95 },
  { x: 24, side: 1, w: 1.6, h: 2.4, colour: "plum", lane: 0.55 },
  { x: 26, side: -1, w: 1.6, h: 2.4, colour: "paintRed", lane: 0.75 },
] as const;
const NICHES = [
  { x: -23.4, side: -1, back: "fabricBlue" },
  { x: -13.4, side: 1, back: "fabricOrange" },
  { x: 4.3, side: -1, back: "fabricGreen" },
  { x: 5.4, side: 1, back: "fabricRed" },
  { x: 13.6, side: 1, back: "fabricBlue" },
] as const;
/** Groups of oak fins. */
const FINS = [
  [-27.8, -17, -13.4, -0.9, 9.2, 18.6],
  [-25.8, -20.8, -10.7, 2.7, 17.4],
] as const;
/** Frames that go up both walls and over the ceiling: they cut the length into bays. */
const RIBS = [-28.9, -21.95, -12.2, -3.2, 11.65, 15.7, 28.7];
/** Grooves of light high on the walls, side by side in turn. */
const GROOVES = Array.from({ length: 12 }, (_, i) => ({
  x: -27.2 + i * 4.92,
  side: i % 2 ? 1 : -1,
}));

/** From a wall's face out into the corridor. */
const off = (side: number, d: number): number => side * (2 - d);
/** A box on a wall: along it, up, and how far it stands out. */
function on(
  r: RoomKit,
  material: MaterialId,
  side: number,
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  [d0, d1]: readonly [number, number],
  bevel = 0.004,
  shadow = true,
): void {
  const [a, b] = [off(side, d0), off(side, d1)];
  r.slab(material, [x0, y0, Math.min(a, b)], [x1, y1, Math.max(a, b)], bevel, shadow);
}

/** A field of colour around every door. */
function fields(r: RoomKit): void {
  for (const { x, side, w, h, colour } of DOORS) {
    const inner = w / 2 + 0.085;
    for (const s of [-1, 1]) {
      const [a, b] = [x + s * inner, x + s * (inner + 0.34)];
      on(
        r,
        r.m[colour],
        side,
        [Math.min(a, b), Math.max(a, b)],
        [0.1, h + 0.42],
        [0, 0.006],
        0.002,
        false,
      );
    }
    on(
      r,
      r.m[colour],
      side,
      [x - inner, x + inner],
      [h + 0.09, h + 0.42],
      [0, 0.006],
      0.002,
      false,
    );
  }
}

const start = (lane: number): number => lane * 1.1;

/** Thin ways in the floor from the lobby to each door. A branch is broken where it crosses a lane. */
function ways(r: RoomKit): void {
  const W = 0.028;
  const line = (m: MaterialId, x0: number, z0: number, x1: number, z1: number): void =>
    r.slab(m, [x0, 0.0005, z0], [x1, 0.0025, z1], 0, false);
  const lanes = DOORS.filter((d) => d.lane);
  const span = (d: (typeof lanes)[number]): [number, number] => {
    const from = start(d.lane);
    return [Math.min(from, d.x) - W, Math.max(from, d.x) + W];
  };
  /** A stretch across the corridor, with gaps where lanes run through. */
  const across = (
    m: MaterialId,
    x: number,
    z0: number,
    z1: number,
    own: (typeof lanes)[number],
  ) => {
    const [lo, hi] = [Math.min(z0, z1), Math.max(z0, z1)];
    const cuts = lanes
      .filter((d) => d !== own && d.lane > lo - W && d.lane < hi + W)
      .filter((d) => x + W > span(d)[0] && x - W < span(d)[1])
      .map((d) => d.lane)
      .toSorted((a, b) => a - b);
    let from = lo;
    for (const z of cuts) {
      if (z - W - 0.01 > from) line(m, x - W, from, x + W, z - W - 0.01);
      from = z + W + 0.01;
    }
    if (hi > from) line(m, x - W, from, x + W, hi);
  };
  for (const d of lanes) {
    const m = r.m[d.colour];
    const from = start(d.lane);
    across(m, from, 1.92, d.lane + W, d);
    line(m, Math.min(from, d.x) - W, d.lane - W, Math.max(from, d.x) + W, d.lane + W);
    const wall = d.side * 1.84;
    across(m, d.x, d.lane + Math.sign(wall - d.lane) * W, wall, d);
    // A dot where the way ends.
    line(m, d.x - 0.07, wall - 0.07 + d.side * 0.08, d.x + 0.07, wall + 0.07 + d.side * 0.08);
  }
}

/** Two fins that reach out, a padded back, a bench with a shelf under it. */
function niche(r: RoomKit, { x, side, back }: (typeof NICHES)[number]): void {
  const { oak, walnut, darkSteel } = r.m;
  for (const s of [-1, 1])
    on(r, oak, side, [x + s * 1 - 0.035, x + s * 1 + 0.035], [0, 2.7], [0, 0.46], 0.012);
  on(r, oak, side, [x - 0.96, x + 0.96], [2.66, 2.72], [0, 0.44], 0.01);
  on(r, r.m[back], side, [x - 0.96, x + 0.96], [0.5, 1.45], [0, 0.05], 0.022);
  for (let u = -0.93; u < 0.93; u += 0.12)
    on(r, walnut, side, [x + u, x + u + 0.05], [1.5, 2.66], [0, 0.03], 0.006, false);
  on(r, oak, side, [x - 0.96, x + 0.96], [0.4, 0.45], [0.02, 0.45], 0.008);
  on(r, r.m[back], side, [x - 0.93, x - 0.02], [0.45, 0.52], [0.06, 0.44], 0.028);
  on(r, r.m[back], side, [x + 0.02, x + 0.93], [0.45, 0.515], [0.06, 0.44], 0.028);
  for (const u of [-0.7, 0.66])
    on(r, darkSteel, side, [x + u, x + u + 0.04], [0, 0.4], [0.08, 0.4], 0.004);
}

/** Oak fins and the wall protection rail, broken where something else is. */
function walls(r: RoomKit): void {
  const { oak, walnut, rubber, steel } = r.m;
  for (const [k, side] of [-1, 1].entries()) {
    for (const [i, x] of FINS[k]!.entries())
      for (let n = 0; n < 4; n++) {
        const u = x - 0.27 + n * 0.16 + (i % 3) * 0.008;
        on(
          r,
          (n + i) % 5 ? oak : walnut,
          side,
          [u, u + 0.055],
          [0.12, 2.98],
          [0, 0.035 + (n % 2) * 0.02],
          0.008,
          false,
        );
      }
    // The rail runs between doors, niches and the lift.
    const holes = [
      ...DOORS.filter((d) => d.side === side).map((d) => [d.x, d.w / 2 + 0.45] as const),
      ...NICHES.filter((d) => d.side === side).map((d) => [d.x, 1.05] as const),
      ...FINS[k]!.map((x) => [x, 0.36] as const),
      ...RIBS.map((x) => [x, 0.1] as const),
      ...(side === 1 ? [[LIFT, 0.78] as const] : []),
    ].toSorted((a, b) => a[0] - b[0]);
    let from = -29.69;
    for (const [x, half] of [...holes, [29.69, 0] as const]) {
      if (x - half - from > 0.2) {
        // Below the rail the wall takes the knocks of the trolleys.
        on(r, r.m.grey, side, [from, x - half], [0.095, 0.82], [0, 0.008], 0.002, false);
        on(r, rubber, side, [from, x - half], [0.82, 0.93], [0.022, 0.05], 0.012);
        on(
          r,
          steel,
          side,
          [from + 0.02, x - half - 0.02],
          [0.855, 0.895],
          [0, 0.022],
          0.002,
          false,
        );
      }
      from = x + half;
    }
  }
}

function ribs(r: RoomKit): void {
  for (const x of RIBS) {
    for (const side of [-1, 1])
      on(r, r.m.oak, side, [x - 0.08, x + 0.08], [0, 3.62], [0, 0.075], 0.016);
    r.slab(r.m.oak, [x - 0.08, 3.622, -1.995], [x + 0.08, 3.697, 1.995], 0.012, false);
  }
  // A mat of the door's colour in front of each door, under the ways.
  for (const { x, side, w, colour } of DOORS)
    r.slab(
      r.m[colour],
      [x - w / 2, 0.0001, Math.min(side * 1.9, side * 1.99)],
      [x + w / 2, 0.006, Math.max(side * 1.9, side * 1.99)],
      0.002,
      false,
    );
}

/** Light grooves: an oak box with a lit slot underneath. */
function grooves(r: RoomKit): void {
  for (const [i, { x, side }] of GROOVES.entries()) {
    const group = r.kit.group(Duty.normal);
    on(r, r.m.darkSteel, side, [x - 0.85, x + 0.85], [3.02, 3.09], [0, 0.11], 0.012, false);
    r.glow([8, 6.6, 4.8], [0.7, 0.7, 0.7], group).box(
      [x, 3.016, off(side, 0.065)],
      [0.8, 0.004, 0.022],
    );
    shine(
      r,
      [x, 2.95, off(side, 0.2)],
      { tint: i % 3 ? NEUTRAL : WARM, strength: 0.9, range: 7.5, outer: 1.4, group },
      [0, -0.86, -side * 0.5],
    );
  }
}

function services(r: RoomKit): void {
  cableTray(r, [-29.6, 3.48, -1.36], [29.6, 3.48, -1.36], 3.7, 5, 0.3);
  cableTray(r, [-29.6, 3.48, 1.36], [29.4, 3.48, 1.36], 3.7, 9, 0.3);
  duct(
    r,
    [
      [-29.7, 3.49, -0.75],
      [29.7, 3.49, -0.75],
    ],
    0.17,
    3.7,
  );
  sprinklers(r, [-29.7, 3.54, 0.68], [29.7, 3.54, 0.68]);
  for (let x = -27; x < 29; x += 6.1)
    r.slab(r.m.darkSteel, [x, 3.64, -1.9], [x + 0.06, 3.69, 1.9], 0.004, false);
}

function cabinet(r: RoomKit): void {
  const { paintRed, paintWhite, chrome, glassFrosted, plasticBlack } = r.m;
  const f = piece(r, [-5, 0, 2], Math.PI + 0);
  // The hydrant, with a hose behind a frosted door.
  f.box(paintRed, [1.6, 1.05, 0.06], [0.36, 0.42, 0.06], 0.014);
  f.box(plasticBlack, [1.6, 1.05, 0.123], [0.3, 0.36, 0.002], 0);
  f.pipe(
    r.m.fabricCream,
    Array.from({ length: 25 }, (_, i): V3 => {
      const a = i * 0.8;
      const k = 0.24 - i * 0.006;
      return [1.6 + Math.cos(a) * k, 1.05 + Math.sin(a) * k, 0.132];
    }),
    0.016,
    6,
  );
  f.box(glassFrosted, [1.6, 1.05, 0.155], [0.31, 0.37, 0.003], 0, 0, false);
  f.box(chrome, [1.33, 1.05, 0.165], [0.008, 0.06, 0.008], 0.003);
  f.box(paintWhite, [1.6, 1.53, 0.008], [0.07, 0.04, 0.008], 0.003);
}

function trolley(r: RoomKit): void {
  const { plasticGrey, paintYellow, paintBlue, rubber, chrome, steel, fabricGrey } = r.m;
  const f = piece(r, [-27.6, 0, 1.68], Math.PI - 0.06);
  for (const u of [-0.45, 0.45])
    for (const out of [-0.2, 0.2]) {
      f.box(rubber, [u, 0.06, out], [0.03, 0.06, 0.045], 0.02);
      f.pipe(
        chrome,
        [
          [u, 0.1, out],
          [u, 0.95, out],
        ],
        0.014,
      );
    }
  for (const y of [0.18, 0.55, 0.92]) f.box(plasticGrey, [0, y, 0], [0.48, 0.018, 0.23], 0.008);
  for (const [u, colour] of [
    [-0.22, paintYellow],
    [0.18, paintBlue],
  ] as const) {
    f.box(colour, [u, 1.02, 0.02], [0.15, 0.085, 0.14], 0.03);
    f.box(colour, [u, 0.67, -0.02], [0.16, 0.1, 0.16], 0.02);
  }
  f.box(fabricGrey, [0.55, 0.62, 0], [0.06, 0.28, 0.17], 0.05);
  f.pipe(
    steel,
    [
      [-0.35, 0.2, 0.2],
      [-0.58, 1.5, 0.12],
    ],
    0.012,
  );
  f.box(fabricGrey, [-0.33, 0.1, 0.22], [0.12, 0.05, 0.06], 0.03);
}

/** Leaning since the all-hands. */
function scooter(r: RoomKit): void {
  const { paintBlack, rubber, chrome, paintGreen } = r.m;
  const f = piece(r, [10.6, 0, -1.83], 0);
  for (const u of [-0.42, 0.42]) {
    f.pipe(
      rubber,
      Array.from({ length: 17 }, (_, i): V3 => {
        const a = (i / 16) * Math.PI * 2;
        return [u + Math.cos(a) * 0.1, 0.125 + Math.sin(a) * 0.1, 0];
      }),
      0.025,
      8,
    );
    f.pipe(
      chrome,
      [
        [u, 0.125, -0.04],
        [u, 0.125, 0.04],
      ],
      0.028,
    );
  }
  f.box(paintGreen, [-0.02, 0.15, 0], [0.31, 0.018, 0.07], 0.01);
  f.box(rubber, [-0.02, 0.17, 0], [0.27, 0.003, 0.055], 0.001);
  f.pipe(
    paintBlack,
    [
      [0.3, 0.16, 0],
      [0.42, 0.26, 0],
      [0.36, 1.03, -0.1],
    ],
    0.022,
  );
  f.pipe(
    chrome,
    [
      [0.36, 1.03, -0.1],
      [0.36, 1.03, -0.14],
    ],
    0.018,
  );
  f.pipe(
    paintBlack,
    [
      [0.14, 1.04, -0.12],
      [0.58, 1.04, -0.12],
    ],
    0.014,
  );
  for (const u of [0.16, 0.56])
    f.pipe(
      rubber,
      [
        [u - 0.05, 1.04, -0.12],
        [u + 0.05, 1.04, -0.12],
      ],
      0.02,
    );
}

/** The lift, its work light, and the place of a technician who never came. */
function lift(r: RoomKit): Part {
  const { paintRed, paintWhite, paintYellow, darkSteel, duct: alu, chrome, rubber } = r.m;
  liftPortal(r, [LIFT, 0, 2], 0.12);
  r.glow([9, 6, 2.6]).box([LIFT + 0.015, 1.25, 1.979], [0.012, 0.3, 0.003]);
  r.mesh(r.m.paintBlack, false).box([LIFT - 0.02, 0.4, 1.975], [0.004, 0.4, 0.002]);
  shine(
    r,
    [LIFT, 1.5, 1.82],
    { tint: [1, 0.66, 0.32], strength: 0.2, range: 4, outer: 1.2, duty: Duty.always },
    [0, -0.8, -0.6],
  );
  // The barrier, a board in red and white on two feet.
  const b = piece(r, [LIFT, 0, 1.36], 0.05);
  for (const u of [-0.55, 0.55]) {
    b.box(darkSteel, [u, 0.02, 0], [0.035, 0.02, 0.2], 0.008);
    b.box(darkSteel, [u, 0.5, 0], [0.018, 0.48, 0.018], 0.004);
  }
  for (let i = 0; i < 8; i++)
    b.box(i % 2 ? paintWhite : paintRed, [-0.525 + i * 0.15, 0.88, 0], [0.075, 0.08, 0.02], 0.003);
  b.box(darkSteel, [0, 0.42, 0], [0.55, 0.025, 0.012], 0.003);
  b.box(r.m.plasticBlack, [0.55, 1.015, 0], [0.045, 0.035, 0.045], 0.01);
  const amber = mover(r, r.kit.glow([7, 3.2, 0.1]), (m) =>
    m.box([0, 0, 0], [0.038, 0.035, 0.038], 0.018),
  );
  const lamp = b.p(0.55, 1.085, 0);
  amber.matrix.set(lamp, 12);
  amber.write();
  // The ladder leans on the wall.
  const rail = (u: number, t: number): V3 => [LIFT - 1.22 + u, t * 2.4, 1.42 + t * 0.55];
  for (const u of [-0.2, 0.2]) {
    r.mesh(alu).pipe([rail(u, 0.008), rail(u, 1)], 0.022, 8);
    const foot = rail(u, 0);
    r.slab(rubber, [foot[0] - 0.03, 0, 1.39], [foot[0] + 0.03, 0.03, 1.46], 0.008);
  }
  for (let i = 1; i < 9; i++) r.mesh(alu).pipe([rail(-0.2, i / 9), rail(0.2, i / 9)], 0.016, 6);
  // Tool box, open, and a chair turned towards the door.
  const t = piece(r, [LIFT + 0.15, 0, 1.68], 0.35);
  t.box(paintRed, [0, 0.09, 0], [0.24, 0.09, 0.11], 0.018);
  t.box(paintRed, [0, 0.2, -0.13], [0.24, 0.012, 0.1], 0.006);
  t.box(darkSteel, [0, 0.182, 0], [0.22, 0.003, 0.095], 0);
  for (const [u, material] of [
    [-0.12, chrome],
    [-0.02, paintYellow],
    [0.09, chrome],
  ] as const)
    t.pipe(
      material,
      [
        [u, 0.2, -0.07],
        [u + 0.05, 0.21, 0.08],
      ],
      0.011,
    );
  chair(r, [LIFT + 1.12, 0, 1.6], Math.PI + 0.5, r.m.paintBlue);
  const glow = amber.matrix;
  return {
    update(_dt, time) {
      const k = time % 1.4 < 0.7 ? 1 : 0.001;
      if (glow[0] === k) return;
      glow[0] = glow[5] = glow[10] = k;
      amber.write();
    },
  };
}

export const spine: Design = {
  solids: [
    ...NICHES.map(({ x, side }) =>
      solid(
        x - 1.04,
        0,
        Math.min(side * 1.54, side * 2),
        x + 1.04,
        2.7,
        Math.max(side * 1.54, side * 2),
      ),
    ),
    solid(-28.3, 0, 1.45, -26.95, 1.1, 2),
    solid(10.05, 0, -2, 11.25, 1.05, -1.66),
    solid(-6.97, 0, 1.82, -6.23, 1.47, 2),
    solid(LIFT - 1.48, 0, 1.3, LIFT + 0.62, 1.1, 2),
    solid(LIFT + 0.9, 0, 1.45, LIFT + 1.34, 0.9, 1.9),
  ],
  build(r) {
    fields(r);
    ways(r);
    walls(r);
    ribs(r);
    for (const n of NICHES) niche(r, n);
    grooves(r);
    services(r);
    cabinet(r);
    trolley(r);
    scooter(r);
    extinguisher(r, [-6.2, 0, -2], 0);
    extinguisher(r, [17.9 + 10.3, 0, 2], Math.PI);
    return [lift(r)];
  },
};
