/** The lobby, where all traffic enters: revolving door, oak slats, a cloud of lamps, parcels and turnstiles. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { chair, mover, piece, plant, sofa, sprinklers, table } from "../furnish";
import type { RoomKit } from "../kit";
import { downlight, shine } from "../lamps";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";
import { toaster, wordmark } from "./signs";

const WARM: V3 = [1, 0.76, 0.5];
const DRUM = { x: 0, z: 21.3, radius: 0.9, height: 2.45 };
const GATES = [3.9, 5.15, 6.4, 7.75, 9];
const GATE_X = 5.8;
const SHELVES = [
  { x: 8, face: -1, from: 15.2, to: 19.2 },
  { x: -8, face: 1, from: 9.8, to: 12.8 },
] as const;
const PLANTERS = [-3.2, -1.9, 2.4, 7.2];

const solids = [
  solid(-0.95, 0, 20.4, 0.95, 2.7, 22.2),
  ...GATES.map((z) => solid(GATE_X - 0.14, 0, z - 0.09, GATE_X + 0.14, 1.05, z + 0.09)),
  ...SHELVES.map(({ x, face, from, to }) =>
    solid(Math.min(x, x + face * 0.4), 0, from, Math.max(x, x + face * 0.4), 2.15, to),
  ),
  // Lounge: two sofas, the table between them, the floor lamp.
  solid(-7.95, 0, 18.3, -7.05, 0.85, 20.5),
  solid(-6.4, 0, 17.75, -4.4, 0.85, 18.65),
  solid(-6.15, 0, 19.45, -5.05, 0.42, 20.15),
  solid(-7.8, 0, 21.3, -7.4, 1.6, 21.7),
  ...PLANTERS.map((x) => solid(x - 0.34, 0, 20.8, x + 0.34, 0.6, 21.45)),
  solid(1.15, 0, 21.6, 1.55, 0.6, 22),
  // Benches against the slats, a tree in each far corner.
  ...[-6.5, 6.5].map((x) => solid(x - 0.9, 0, 2.36, x + 0.9, 0.46, 2.86)),
  ...[-7.65, 7.65].map((x) => solid(x - 0.25, 0, 3, x + 0.25, 0.4, 3.45)),
];

/** Benches that nobody waits on for long, and the trees beside them. */
function northSide(r: RoomKit): void {
  for (const x of [-6.5, 6.5]) {
    r.slab(r.m.oak, [x - 0.9, 0.4, 2.36], [x + 0.9, 0.46, 2.86], 0.012);
    for (const u of [-0.7, 0.66])
      r.slab(r.m.darkSteel, [x + u, 0, 2.4], [x + u + 0.04, 0.398, 2.82], 0.006);
    r.slab(r.m.fabricGreen, [x - 0.75, 0.462, 2.4], [x - 0.1, 0.52, 2.82], 0.025);
  }
  plant(r, [-7.6, 0, 3.22], 2.1, 51, r.m.concreteDark);
  plant(r, [7.6, 0, 3.22], 1.7, 52, r.m.concreteDark);
}

/** Brass lines in the floor show the way of a request: door, desk, and on into the house. */
function inlay(r: RoomKit): void {
  const line = (x0: number, z0: number, x1: number, z1: number): void =>
    r.slab(r.m.brass, [x0, 0.001, z0], [x1, 0.004, z1], 0, false);
  for (const x of [-1.62, 1.58]) {
    line(x, 12.3, x + 0.04, 20.3);
    line(x, 2.4, x + 0.04, 10.7);
  }
  for (const z of [3.2, 10.66, 12.3, 20.26]) line(-1.58, z, 1.58, z + 0.04);
  r.slab(r.m.polishedDark, [-1.3, 0.001, 3.3], [1.3, 0.003, 10.5], 0, false);
}

const along = (a: number, k: number, y: number): V3 => [Math.cos(a) * k, y, -Math.sin(a) * k];

/** The drum of the revolving door and its wings, which never quite stop. */
function revolvingDoor(r: RoomKit): Part {
  const { x, z, radius: R, height: h } = DRUM;
  const { brass, glass, darkSteel, rubber, chrome } = r.m;
  const at = (a: number, y: number, k = R): V3 => [x + Math.cos(a) * k, y, z + Math.sin(a) * k];
  for (const side of [0, Math.PI]) {
    const arc = Array.from({ length: 13 }, (_, i) => side - 0.95 + (i / 12) * 1.9);
    const pane = r.mesh(glass, false);
    pane.grid([arc.map((a) => at(a, 0.14)), arc.map((a) => at(a, h - 0.12))]);
    pane.grid([arc.map((a) => at(a, h - 0.12, R - 0.008)), arc.map((a) => at(a, 0.14, R - 0.008))]);
    for (const y of [0.1, 1.02, h - 0.08])
      r.mesh(brass).pipe(
        arc.map((a) => at(a, y)),
        y === 1.02 ? 0.018 : 0.035,
        8,
      );
    for (const a of [arc[0]!, arc[6]!, arc[12]!])
      r.mesh(brass).pipe([at(a, 0), at(a, h)], 0.028, 10);
  }
  const disc = (material: MaterialId, profile: [number, number][]): void =>
    r.mesh(material).lathe(profile, 40, [x, 0, z], "y");
  disc(rubber, [
    [0.004, R - 0.04],
    [0.012, R - 0.08],
    [0.012, 0.001],
  ]);
  disc(darkSteel, [
    [h, 0.001],
    [h, R + 0.03],
    [h + 0.2, R + 0.03],
    [h + 0.22, 0.001],
  ]);
  for (const y of [h + 0.01, h + 0.19])
    r.mesh(brass).pipe(
      Array.from({ length: 41 }, (_, i) => at((i / 40) * Math.PI * 2, y, R + 0.035)),
      0.014,
      6,
    );
  r.mesh(chrome).pipe(
    [
      [x, 0.01, z],
      [x, h, z],
    ],
    0.035,
    12,
  );

  const wings = Array.from({ length: 3 }, (_, i) => (i / 3) * Math.PI * 2);
  const reach = R - 0.07;
  const frame = mover(r, brass, (m) => {
    for (const a of wings) {
      for (const y of [0.09, 1.05, h - 0.1])
        m.box(along(a, reach / 2 + 0.02, y), [reach / 2, y === 1.05 ? 0.018 : 0.035, 0.018], 0, a);
      m.box(along(a, reach, h / 2 - 0.01), [0.022, h / 2 - 0.07, 0.02], 0.005, a);
    }
  });
  const panes = mover(r, glass, (m) => {
    for (const a of wings)
      m.box(along(a, reach / 2 + 0.02, h / 2), [reach / 2 - 0.02, h / 2 - 0.13, 0.004], 0, a);
  });
  return {
    update(_dt, time) {
      const a = time * 0.22;
      for (const { matrix, write } of [frame, panes]) {
        matrix[0] = matrix[10] = Math.cos(a);
        matrix[8] = Math.sin(a);
        matrix[2] = -matrix[8]!;
        matrix[12] = x;
        matrix[14] = z;
        write();
      }
    },
  };
}

/** Oak slats on the north wall, with niches where notes hang and a gap over the door. */
function slats(r: RoomKit): void {
  const rand = random(11);
  const niches = [-4.5, 2.6, 4.5];
  const part = (u: number, y0: number, y1: number, material: MaterialId, out: number): void => {
    if (y1 - y0 > 0.02)
      r.slab(material, [u - 0.032, y0, 2.301], [u + 0.032, y1, 2.3 + out], 0.006, false);
  };
  for (let i = 0; i < 113; i++) {
    const u = -7.87 + i * 0.1405;
    const wood = rand() < 0.14 ? r.m.walnut : r.m.oak;
    const out = 0.035 + (i % 3 === 0 ? 0.012 : 0);
    const top = Math.abs(u) > 6.65 ? 7.66 : 4.72;
    if (Math.abs(u) < 1.66) part(u, 3.46, top, wood, out);
    else if (niches.some((n) => Math.abs(u - n) < 0.48)) {
      part(u, 0.09, 0.92, wood, out);
      part(u, 2.18, top, wood, out);
    } else part(u, 0.09, top, wood, out);
  }
  for (const n of niches)
    for (const y of [0.93, 2.17])
      r.slab(r.m.brass, [n - 0.49, y - 0.012, 2.301], [n + 0.49, y + 0.012, 2.36], 0.004, false);
}

/** A steel ledge with a line of light under each gallery window. */
function ledges(r: RoomKit): void {
  const line = r.glow([3.4, 2.5, 1.5]);
  const steel = r.mesh(r.m.darkSteel);
  for (const s of [-1, 1]) {
    steel.box([s * 7.88, 4.83, 8], [0.12, 0.035, 4.65], 0.008);
    line.box([s * 7.82, 4.791, 8], [0.018, 0.004, 4.55]);
    for (let z = 3.8; z < 12.5; z += 1.4)
      steel.box([s * 7.93, 4.73, z], [0.07, 0.065, 0.012], 0.004);
  }
  steel.box([0, 4.83, 2.42], [6.62, 0.035, 0.12], 0.008);
  line.box([0, 4.791, 2.49], [6.55, 0.004, 0.018]);
}

/** The hero: two dozen opal globes and brass bells at different heights. */
function cloud(r: RoomKit): void {
  const rand = random(7);
  const opal = r.glow([3.2, 2.3, 1.35], [0.7, 0.66, 0.6]);
  const brass = r.mesh(r.m.brass, false);
  const cable = r.mesh(r.m.cableBlack, false);
  const top = r.max[1];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + 0.4;
    const d = 0.5 + 2.9 * Math.sqrt((i + 0.5) / n);
    let x = Math.cos(a) * d * 1.15;
    const z = 12.6 + Math.sin(a) * d;
    // Free sight of the toaster.
    if (Math.abs(x) < 1.6) x += x < 0 ? -1.6 : 1.6;
    const big = i % 9 === 4;
    const y = big ? 3.6 + rand() * 0.3 : 3.5 + ((i * 7) % n) * 0.105 + rand() * 0.15;
    const R = big ? 0.46 : i % 5 === 0 ? 0.28 : 0.09 + rand() * 0.11;
    const sphere = Array.from({ length: big ? 17 : 11 }, (_, k): [number, number] => {
      const t = (k / (big ? 16 : 10)) * Math.PI;
      return [-Math.cos(t) * R, Math.max(0.001, Math.sin(t) * R)];
    });
    opal.lathe(sphere, big ? 32 : 18, [x, y, z], "y");
    brass.lathe(
      [
        [R * 0.82, R * 0.6],
        [R * 0.98, R * 0.42],
        [R * 1.28, 0.022],
        [R * 1.3, 0.001],
      ],
      18,
      [x, y, z],
      "y",
    );
    cable.pipe(
      [
        [x, y + R * 1.28, z],
        [x, top - 0.02, z],
      ],
      0.004,
      5,
    );
    brass.box([x, top - 0.012, z], [0.04, 0.012, 0.04], 0.006);
    if (i % 3 === 1 || i === 0)
      shine(r, [x, y - R - 0.05, z], { tint: WARM, strength: 0.9, range: 8, outer: 1.35 });
  }
}

/** A brass cup on the wall that washes the concrete below it. */
function washer(r: RoomKit, side: -1 | 1, z: number): void {
  const x = side * 8;
  r.mesh(r.m.brass).box([x - side * 0.08, 3.2, z], [0.08, 0.09, 0.14], 0.03);
  r.glow([6, 4.4, 2.6]).box([x - side * 0.09, 3.107, z], [0.05, 0.003, 0.11]);
  shine(r, [x - side * 0.3, 3.05, z], { tint: WARM, strength: 0.45, range: 5, outer: 1.1 }, [
    side * 0.35,
    -0.94,
    0,
  ]);
}

/** Security turnstiles. All flaps stand open, and so does the gate beside them. */
function turnstiles(r: RoomKit): void {
  for (const [i, z] of GATES.entries()) {
    r.slab(r.m.steel, [GATE_X - 0.14, 0.02, z - 0.08], [GATE_X + 0.14, 0.98, z + 0.08], 0.025);
    r.slab(
      r.m.plasticBlack,
      [GATE_X - 0.15, 0.98, z - 0.09],
      [GATE_X + 0.15, 1.03, z + 0.09],
      0.015,
    );
    r.glow(i === 2 ? [6, 3, 0.1] : [0.2, 4, 0.9]).box(
      [GATE_X - 0.08, 1.033, z],
      [0.03, 0.003, 0.03],
    );
    const end = i === 0 || i === GATES.length - 1;
    if (end && i !== 0) continue;
    r.slab(
      r.m.glassGreen,
      [GATE_X + 0.15, 0.3, z + 0.02],
      [GATE_X + 0.6, 0.92, z + 0.032],
      0.004,
      false,
    );
    r.slab(r.m.chrome, [GATE_X + 0.142, 0.922, z + 0.012], [GATE_X + 0.62, 0.95, z + 0.04], 0.008);
  }
  const f = piece(r, [GATE_X, 0, 10.6], -0.9);
  f.box(r.m.glass, [0.45, 0.62, 0], [0.42, 0.34, 0.005], 0, 0, false);
  f.pipe(
    r.m.chrome,
    [
      [0, 0, 0],
      [0, 1.02, 0],
      [0.9, 1.02, 0],
      [0.9, 0.24, 0],
      [0, 0.24, 0],
    ],
    0.022,
  );
  chair(r, [6.65, 0, 10.45], -2.2, r.m.paintRed);
}

/** Pigeonholes for requests. Nearly all of them wait for one. */
function parcelShelves(r: RoomKit, { x, face, from, to }: (typeof SHELVES)[number]): void {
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
      0.004,
    );
  const columns = Math.round((to - from) / 0.5);
  const each = (to - from) / columns;
  box(r.m.walnut, 0.001, 0.1, from, 0.02, 2.1, to);
  box(r.m.plasticBlack, 0.02, 0, from + 0.03, 0.33, 0.1, to - 0.03);
  for (let i = 0; i <= columns; i++) {
    const z = Math.min(to - 0.016, from + i * each);
    box(r.m.oak, 0.02, 0.1, z, 0.38, 2.1, z + 0.016);
  }
  const heights = [0.1, 0.62, 1.04, 1.44, 1.8, 2.1];
  for (const y of heights) box(r.m.oak, 0.02, y - 0.009, from, 0.4, y + 0.009, to);
  const rand = random(Math.round(from * 10));
  for (let i = 0; i < columns; i++)
    for (let k = 0; k < heights.length - 1; k++) {
      const z = from + i * each;
      const [y0, y1] = [heights[k]!, heights[k + 1]!];
      box(r.m.brass, 0.4, y0 - 0.008, z + each / 2 - 0.05, 0.404, y0 + 0.008, z + each / 2 + 0.05);
      const dice = rand();
      if (dice < 0.24)
        box(r.m.cardboard, 0.06, y0 + 0.01, z + 0.06, 0.34, y0 + 0.1 + dice, z + each - 0.07);
      else if (dice > 0.88)
        box(r.m.paintGrey, 0.375, y0 + 0.012, z + 0.02, 0.39, y1 - 0.012, z + each - 0.004);
    }
}

function lounge(r: RoomKit): void {
  r.slab(r.m.fabricRed, [-7.7, 0.001, 17.7], [-4.2, 0.009, 21.2], 0.003, false);
  r.slab(r.m.fabricCream, [-7.45, 0.009, 17.95], [-4.45, 0.012, 20.95], 0.001, false);
  r.slab(r.m.fabricRed, [-7.3, 0.012, 18.1], [-4.6, 0.015, 20.8], 0.001, false);
  sofa(r, [-7.5, 0, 19.4], Math.PI / 2, 2.2, r.m.fabricGreen);
  sofa(r, [-5.4, 0, 18.2], 0, 2, r.m.fabricOrange);
  table(r, [-5.6, 0, 19.8], 0.05, [1.1, 0.42, 0.7], r.m.walnut, r.m.brass);
  // An arc lamp that leans over the table.
  const brass = r.mesh(r.m.brass);
  brass.lathe(
    [
      [0, 0.001],
      [0, 0.19],
      [0.04, 0.17],
      [0.05, 0.001],
    ],
    20,
    [-7.6, 0, 21.5],
    "y",
  );
  brass.pipe(
    [
      [-7.6, 0.04, 21.5],
      [-7.6, 1.45, 21.5],
      [-7.3, 1.95, 21.2],
      [-6.7, 2.05, 20.7],
      [-6.3, 1.88, 20.35],
    ],
    0.014,
  );
  brass.lathe(
    [
      [-0.12, 0.2],
      [-0.03, 0.17],
      [0.04, 0.06],
      [0.05, 0.001],
    ],
    20,
    [-6.3, 1.86, 20.35],
    "y",
  );
  r.glow([5, 3.6, 2.1]).box([-6.3, 1.76, 20.35], [0.07, 0.008, 0.07], 0.004);
  shine(r, [-6.3, 1.7, 20.35], { tint: WARM, strength: 0.25, range: 4, outer: 1.1 });
}

function glassFront(r: RoomKit): void {
  for (const [i, x] of PLANTERS.entries()) {
    r.slab(r.m.concreteDark, [x - 0.34, 0.03, 20.8], [x + 0.34, 0.6, 21.45], 0.025);
    r.slab(r.m.soil, [x - 0.29, 0.6, 20.85], [x + 0.29, 0.615, 21.4], 0.002, false);
    plant(r, [x, 0.34, 21.12], [2.6, 2.2, 2.7, 2.4][i]!, 40 + i, r.m.soil);
  }
  r.mesh(r.m.copper).lathe(
    [
      [0, 0.001],
      [0, 0.14],
      [0.55, 0.17],
      [0.57, 0.155],
      [0.1, 0.13],
    ],
    24,
    [1.35, 0, 21.8],
    "y",
  );
  const skins = [r.m.paintRed, r.m.paintBlue, r.m.paintBlack, r.m.paintYellow];
  for (const [i, skin] of skins.entries()) {
    const a = i * 1.7;
    const foot: V3 = [1.35 - Math.cos(a) * 0.05, 0.08, 21.8 - Math.sin(a) * 0.05];
    const tip: V3 = [1.35 + Math.cos(a) * 0.12, 0.92, 21.8 + Math.sin(a) * 0.1];
    const mid = (t: number): V3 =>
      [0, 1, 2].map((k) => foot[k]! + (tip[k]! - foot[k]!) * t) as unknown as V3;
    r.mesh(r.m.chrome).pipe([foot, tip], 0.007, 6);
    r.mesh(skin).pipe([mid(0.15), mid(0.75)], 0.028, 8);
    r.mesh(r.m.walnut).pipe(
      [tip, [tip[0] + 0.05, tip[1] + 0.07, tip[2]], [tip[0] + 0.09, tip[1] + 0.02, tip[2]]],
      0.012,
      6,
    );
  }
  r.slab(r.m.rubber, [-1.3, 0.001, 19.45], [1.3, 0.012, 20.35], 0.004, false);
}

export const lobby: Design = {
  solids,
  build(r) {
    slats(r);
    ledges(r);
    cloud(r);
    for (const side of [-1, 1] as const) for (const z of [5, 14.2, 20.4]) washer(r, side, z);
    for (const x of [-5, 5])
      for (const z of [6.5, 18])
        downlight(r, [x, r.max[1], z], { tint: WARM, strength: 1.3, range: 11 });
    turnstiles(r);
    northSide(r);
    inlay(r);
    for (const shelf of SHELVES) parcelShelves(r, shelf);
    lounge(r);
    glassFront(r);
    for (const x of [-4.5, 4.5]) sprinklers(r, [x, 7.6, 2.4], [x, 7.6, 22.1]);
    return [
      revolvingDoor(r),
      wordmark(r, "HYPERLOAF", [0, 3.62, 2.36], 0.8),
      toaster(r, [0.2, 5.75, 6.6], 0.5, 0.3),
    ];
  },
};
