/** The archive: everything that might be needed one day, in boxes without labels. */
import type { Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { extinguisher, piece } from "../furnish";
import type { RoomKit } from "../kit";
import { shine } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";
import { neon } from "./signs";

const [N, W, E] = [-22.2, -12, 9];
const BOARDS = [0.14, 0.86, 1.58, 2.3];
const HEIGHT = 2.95;
/** Runs along the north wall, x from and to; the gaps are where things get hung. */
const RUNS = [
  [-11.15, -8.7],
  [-7.3, -4.65],
  [-3.35, 0.35],
  [1.65, 3.3],
] as const;
const WEST = [-16, -14.4] as const;

/** A carton or a crate on whatever is below; `at` is the middle of its underside. */
function box(
  r: RoomKit,
  rand: () => number,
  at: V3,
  yaw: number,
  w: number,
  h: number,
  d: number,
): void {
  const f = piece(r, at, yaw);
  const { cardboard, paper, oak, walnut, plasticGrey, paintBlue, rubber, darkSteel } = r.m;
  const kind = rand();
  if (kind < 0.62) {
    f.box(cardboard, [0, h / 2, 0], [w / 2, h / 2, d / 2], 0.012);
    f.box(walnut, [0, h + 0.001, 0], [0.028, 0.001, d / 2 - 0.012], 0, 0, false);
    if (rand() < 0.6)
      f.box(
        paper,
        [(rand() - 0.5) * w * 0.4, h * 0.55, d / 2 + 0.001],
        [0.07, 0.045, 0.001],
        0,
        0,
        false,
      );
  } else if (kind < 0.82) {
    f.box(oak, [0, h / 2, 0], [w / 2 - 0.012, h / 2 - 0.012, d / 2 - 0.012], 0.004);
    for (const y of [0.025, h - 0.025]) f.box(walnut, [0, y, 0], [w / 2, 0.025, d / 2], 0.005);
    for (const s of [-1, 1])
      f.box(
        walnut,
        [s * (w / 2 - 0.035), h / 2, d / 2 - 0.004],
        [0.025, h / 2 - 0.05, 0.008],
        0.003,
      );
  } else {
    // A plastic tub with a lid and hand holds.
    const colour = kind < 0.91 ? plasticGrey : paintBlue;
    f.box(colour, [0, h / 2 - 0.02, 0], [w / 2 - 0.015, h / 2 - 0.02, d / 2 - 0.015], 0.025);
    f.box(darkSteel, [0, h - 0.025, 0], [w / 2, 0.025, d / 2], 0.012);
    f.box(rubber, [0, h * 0.68, d / 2 - 0.013], [0.06, 0.018, 0.001], 0, 0, false);
  }
}

/** Steel shelving seen from +out, back at out 0; `skip` leaves a level bare for things that others lay there. */
function rack(r: RoomKit, at: V3, yaw: number, w: number, d: number, seed: number): void {
  const f = piece(r, at, yaw);
  const { paintBlue, paintYellow, duct, darkSteel } = r.m;
  const rand = random(seed);
  const posts = Math.max(2, Math.round(w / 1.3) + 1);
  for (let i = 0; i < posts; i++) {
    const u = -w / 2 + 0.025 + (i * (w - 0.05)) / (posts - 1);
    for (const out of [0.025, d - 0.025]) {
      f.box(paintBlue, [u, HEIGHT / 2, out], [0.022, HEIGHT / 2, 0.022], 0.004);
      f.box(darkSteel, [u, 0.006, out], [0.035, 0.006, 0.035], 0, 0, false);
    }
    for (const y of BOARDS) f.box(paintBlue, [u, y - 0.04, d / 2], [0.01, 0.014, d / 2 - 0.047], 0);
  }
  for (const y of BOARDS) {
    for (const out of [0.025, d - 0.025])
      f.box(
        paintYellow,
        [0, y - 0.04, out + (out > 0.1 ? 0.026 : -0.02)],
        [w / 2, 0.028, 0.004],
        0.002,
      );
    f.box(duct, [0, y - 0.008, d / 2], [w / 2 - 0.004, 0.008, d / 2 - 0.004], 0.002);
    let u = -w / 2 + 0.08 + rand() * 0.1;
    while (u < w / 2 - 0.3) {
      const bw = Math.min(0.24 + rand() * 0.34, w / 2 - 0.06 - u);
      const bh = 0.18 + rand() * 0.36;
      if (rand() > (y > 2 ? 0.45 : 0.24)) {
        const bd = d - 0.1 - rand() * 0.16;
        const yaw2 = yaw + (rand() - 0.5) * 0.12;
        box(r, rand, f.p(u + bw / 2, y, d / 2 + rand() * 0.02), yaw2, bw - 0.03, bh, bd);
        if (bh < 0.3 && rand() < 0.5)
          box(r, rand, f.p(u + bw / 2, y + bh + 0.002, d / 2), yaw2 + 0.1, bw * 0.7, 0.2, bd * 0.7);
      }
      u += bw + 0.02 + rand() * 0.08;
    }
  }
}

/** How far out the ladder is at height y. */
const ladderAt = (y: number): number => -20.6 - (y / 2.62) * 0.7;

function ladder(r: RoomKit): void {
  const { steel, oak, paintYellow, rubber, darkSteel } = r.m;
  r.mesh(steel).pipe(
    [
      [-7.2, 2.62, -21.31],
      [3.25, 2.62, -21.31],
    ],
    0.02,
    10,
  );
  for (const x of [-7.25, -3.3, 0.3, 3.28])
    r.slab(darkSteel, [x - 0.02, 2.59, -21.39], [x + 0.02, 2.65, -21.33]);
  const x = -2.3;
  for (const s of [-1, 1]) {
    r.mesh(paintYellow).pipe(
      [
        [x + s * 0.24, 0.08, ladderAt(0.08)],
        [x + s * 0.24, 2.62, -21.29],
        [x + s * 0.24, 2.66, -21.33],
      ],
      0.022,
      8,
    );
    r.mesh(rubber).pipe(
      [
        [x + s * 0.24 - 0.025, 0.05, ladderAt(0.05)],
        [x + s * 0.24 + 0.025, 0.05, ladderAt(0.05)],
      ],
      0.05,
      12,
    );
  }
  for (let y = 0.3; y < 2.4; y += 0.27)
    r.slab(
      oak,
      [x - 0.23, y - 0.014, ladderAt(y) - 0.055],
      [x + 0.23, y + 0.014, ladderAt(y) + 0.055],
    );
}

/** A pallet with a load under stretch film. */
function pallet(r: RoomKit, at: V3, yaw: number, seed: number, wrapped: boolean): void {
  const f = piece(r, at, yaw);
  const { oak } = r.m;
  for (const out of [-0.35, 0, 0.35]) {
    f.box(oak, [0, 0.01, out], [0.6, 0.01, 0.05], 0.003);
    for (const u of [-0.54, 0, 0.54]) f.box(oak, [u, 0.06, out], [0.06, 0.038, 0.05], 0.004);
  }
  for (let u = -0.55; u <= 0.56; u += 0.183) f.box(oak, [u, 0.111, 0], [0.07, 0.012, 0.4], 0.003);
  const rand = random(seed);
  let y = 0.125;
  for (let k = 0; k < (wrapped ? 3 : 1); k++) {
    for (const u of [-0.29, 0.29])
      for (const out of [-0.19, 0.19])
        if (k < 2 || rand() < 0.5)
          box(r, rand, f.p(u, y, out), yaw + (rand() - 0.5) * 0.08, 0.54, 0.34, 0.36);
    y += 0.345;
  }
  if (wrapped) {
    f.box(r.kit.shared(FILM), [0, 0.6, 0], [0.585, 0.47, 0.4], 0.06, 0, false);
    f.box(r.kit.shared(FILM), [0, 0.45, 0], [0.592, 0.2, 0.406], 0.04, 0.012, false);
  }
}
const FILM = { baseColor: [0.75, 0.82, 0.86] as Rgb, roughness: 0.14, opacity: 0.2 };

/** A corner of mesh panels for the things that must not walk off. The door stands ajar. */
function cage(r: RoomKit): void {
  const { darkSteel, paintGrey, brass, plasticBlack, plasticGrey, paintBeige } = r.m;
  const panel = (at: V3, yaw: number, w: number): void => {
    const f = piece(r, at, yaw);
    for (const u of [0.02, w - 0.02]) f.box(paintGrey, [u, 1.15, 0], [0.022, 1.15, 0.022], 0.004);
    for (const y of [0.16, 1.2, 2.28])
      f.box(paintGrey, [w / 2, y, 0], [w / 2 - 0.04, 0.022, 0.018], 0.003);
    for (let u = 0.12; u < w - 0.06; u += 0.09)
      f.box(darkSteel, [u, 1.22, 0], [0.005, 1.06, 0.004], 0, 0, false);
    for (let y = 0.29; y < 2.25; y += 0.13)
      f.box(darkSteel, [w / 2, y, 0.009], [w / 2 - 0.04, 0.005, 0.004], 0, 0, false);
  };
  panel([6.2, 0, -16.7], 0, 1.4);
  panel([7.6, 0, -16.7], 0, 1.4);
  panel([6.2, 0, -16.7], -Math.PI / 2, 1.1);
  // The door, swung in.
  panel([6.2, 0, -15.6], -0.9, 0.95);
  r.slab(brass, [6.16, 1.05, -15.66], [6.24, 1.14, -15.6], 0.012);
  // Old hardware nobody dares to throw away: a beige tower, a tube screen, a modem.
  const f = piece(r, [8.3, 0, -14.7], Math.PI);
  rack(r, [8, 0, -14.3], Math.PI, 1.8, 0.55, 41);
  const t = piece(r, [7.05, 0, -15.1], 2.7);
  t.box(paintBeige, [0, 0.23, 0], [0.1, 0.23, 0.22], 0.012);
  t.box(plasticBlack, [0, 0.36, 0.221], [0.07, 0.008, 0.002], 0);
  t.box(paintBeige, [0.01, 0.62, -0.02], [0.2, 0.16, 0.18], 0.04, 0.2);
  t.box(r.m.screen, [0.047, 0.63, 0.165], [0.16, 0.12, 0.004], 0.002, 0.2);
  f.pipe(
    plasticGrey,
    [
      [1.1, 0.02, 0.2],
      [0.8, 0.02, 0.7],
      [1.2, 0.02, 0.9],
      [0.6, 0.02, 1.1],
    ],
    0.012,
    6,
  );
}

/** A warm bulb in a wire cage on a bracket; `yaw` as for `piece`, out from the wall. */
function cageLamp(r: RoomKit, at: V3, yaw: number, reach: number): void {
  const f = piece(r, at, yaw);
  const { paintBlack, darkSteel } = r.m;
  f.box(paintBlack, [0, 0, 0.012], [0.06, 0.08, 0.012], 0.004);
  f.pipe(
    paintBlack,
    [
      [0, 0, 0.02],
      [0, 0.14, reach * 0.55],
      [0, 0.08, reach],
    ],
    0.012,
    6,
  );
  f.lathe(
    darkSteel,
    [0, 0, reach],
    [
      [-0.05, 0.001],
      [-0.045, 0.06],
      [0.05, 0.028],
      [0.08, 0.012],
    ],
    16,
  );
  r.glow([9, 5.6, 2.4]).box(f.p(0, -0.11, reach), [0.035, 0.055, 0.035], 0.028);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [c, s] = [Math.cos(a) * 0.075, Math.sin(a) * 0.075];
    f.pipe(
      darkSteel,
      [
        [c * 0.7, -0.045, reach + s * 0.7],
        [c, -0.12, reach + s],
        [0, -0.215, reach],
      ],
      0.0035,
      4,
    );
  }
  shine(r, f.p(0, -0.24, reach), {
    tint: [1, 0.68, 0.38],
    strength: 0.45,
    range: 5.5,
    outer: 1.25,
  });
}

function floor(r: RoomKit): void {
  const { rubber, paintYellow, paintRed, darkSteel, plasticBlack, steel } = r.m;
  // Where the pallet truck has been turning, again and again.
  for (const [cx, cz, radius, from, to] of [
    [3.2, -16.4, 1.6, 2.2, 4.2],
    [2.6, -16.2, 2.2, 2.6, 3.9],
    [-6, -16.9, 0.9, 0.3, 2.6],
  ] as const)
    for (const w of [0, 0.42]) {
      const path = Array.from({ length: 15 }, (_, i): V3 => {
        const a = from + ((to - from) * i) / 14;
        return [cx + Math.cos(a) * (radius + w), 0.001, cz + Math.sin(a) * (radius + w) * 0.6];
      });
      r.mesh(rubber, false).grid([path, path.map(([x, , z]): V3 => [x + 0.02, 0.0012, z - 0.045])]);
    }
  for (const x of [-11.2, 2.7])
    r.slab(paintYellow, [x, 0.001, -20.95], [x + 0.08, 0.004, -20.2], 0, false);
  r.slab(paintYellow, [3.55, 0.001, -17.1], [6.1, 0.004, -17.02], 0, false);
  // The pallet truck, parked across its own box.
  const f = piece(r, [3.9, 0, -16.55], -0.35);
  for (const u of [-0.2, 0.2]) f.box(paintRed, [u, 0.075, 0.25], [0.08, 0.022, 0.55], 0.008);
  f.box(paintRed, [0, 0.16, -0.36], [0.29, 0.11, 0.07], 0.02);
  for (const u of [-0.2, 0.2])
    f.pipe(
      darkSteel,
      [
        [u - 0.03, 0.04, 0.7],
        [u + 0.03, 0.04, 0.7],
      ],
      0.04,
      10,
    );
  f.pipe(
    darkSteel,
    [
      [-0.1, 0.09, -0.48],
      [0.1, 0.09, -0.48],
    ],
    0.09,
    14,
  );
  f.pipe(
    steel,
    [
      [0, 0.22, -0.42],
      [0, 0.95, -0.62],
    ],
    0.022,
    8,
  );
  f.pipe(
    plasticBlack,
    [
      [-0.16, 1.1, -0.66],
      [-0.14, 0.95, -0.62],
      [0.14, 0.95, -0.62],
      [0.16, 1.1, -0.66],
      [-0.16, 1.1, -0.66],
    ],
    0.016,
    8,
  );
}

/** Against the south wall, flat: rolled carpets, spare boards, a folding table from the last party. */
function leftovers(r: RoomKit): void {
  const { fabricRed, fabricBlue, cardboard, oak, paintGrey, darkSteel, plasticWhite, rubber } = r.m;
  for (const [i, m] of [fabricRed, cardboard, fabricBlue, cardboard].entries()) {
    const x = -10.2 + i * 0.27;
    const radius = i % 2 ? 0.055 : 0.1;
    const top = 2.1 - (i % 3) * 0.25;
    r.mesh(m).pipe(
      [
        [x, radius * 0.5, -14.52],
        [x + 0.05, top, -14.3 - radius - 0.004],
      ],
      radius,
      12,
    );
  }
  for (let i = 0; i < 4; i++) {
    const f = piece(r, [-7.2 + i * 0.09, 0, -14.34 - i * 0.045], 0);
    f.box(
      i === 2 ? plasticWhite : oak,
      [0, 0.62 - i * 0.07, 0],
      [0.7 - i * 0.04, 0.62 - i * 0.07, 0.018],
      0.004,
      (i % 2) * 0.012,
    );
  }
  r.slab(paintGrey, [-4.9, 0.08, -14.36], [-3.1, 1.3, -14.31], 0.012);
  // Its legs, folded flat.
  for (const [from, to] of [
    [-4.75, -3.9],
    [-3.25, -4.1],
  ] as const)
    r.mesh(darkSteel).pipe(
      [
        [from, 0.18, -14.385],
        [from, 1.18, -14.385],
        [to, 1.18, -14.385],
      ],
      0.018,
      8,
    );
  // A hose on its hook.
  for (let k = 0; k < 3; k++)
    r.mesh(rubber).pipe(
      Array.from({ length: 19 }, (_, i): V3 => {
        const a = (i / 18) * Math.PI * 2;
        return [
          -1.4 + Math.cos(a) * (0.26 + k * 0.008),
          1.4 + Math.sin(a) * 0.3,
          -14.34 - k * 0.028,
        ];
      }),
      0.016,
      6,
    );
  r.slab(darkSteel, [-1.46, 1.68, -14.45], [-1.34, 1.72, -14.3]);
}

export const storage: Design = {
  solids: [
    ...RUNS.map(([a, b]) => solid(a, 0, N, b, HEIGHT, -21.42)),
    solid(-10.35, 0, -14.6, -9.2, 2.1, -14.3),
    solid(-7.95, 0, -14.56, -3.1, 1.3, -14.3),
    solid(W, 0, WEST[0], -11.45, HEIGHT, WEST[1]),
    // Pallets, packing table, truck, cage.
    solid(5.2, 0, -21.9, 6.5, 1.2, -20.9),
    solid(6.6, 0, -21.9, 7.8, 0.5, -20.9),
    solid(3.55, 0, -21.15, 4.75, 0.9, -20.45),
    solid(3.45, 0, -17.15, 4.4, 0.3, -16.0),
    solid(6.18, 0, -16.73, 9, 2.3, -16.67),
    solid(6.17, 0, -16.7, 6.23, 2.3, -15.6),
    solid(6.2, 0, -15.65, 6.85, 2.3, -14.9),
    solid(6.85, 0, -15.4, 7.3, 0.8, -14.85),
    solid(7.1, 0, -14.85, 9, HEIGHT, -14.3),
  ],
  build(r) {
    neon(r, "NO SPACE LEFT ON DEVICE", [-3.4, 2.6, -14.33], "-z", 0.44, [1, 0.5, 0.08]);
    RUNS.forEach(([a, b], i) => rack(r, [(a + b) / 2, 0, N], 0, b - a, 0.76, 3 + i));
    rack(r, [W, 0, (WEST[0] + WEST[1]) / 2], Math.PI / 2, WEST[1] - WEST[0], 0.52, 19);
    ladder(r);
    pallet(r, [5.85, 0, -21.4], 0.06, 8, true);
    pallet(r, [7.2, 0, -21.4], -0.11, 9, false);
    cage(r);
    floor(r);
    leftovers(r);
    // Packing table with a tape roll, everything else is somebody's.
    const t = piece(r, [4.15, 0, -20.8], 0);
    t.box(r.m.oak, [0, 0.86, 0], [0.6, 0.02, 0.34], 0.005);
    for (const u of [-0.55, 0.55])
      for (const out of [-0.29, 0.29])
        t.box(r.m.darkSteel, [u, 0.42, out], [0.022, 0.42, 0.022], 0.004);
    t.box(r.m.darkSteel, [0, 0.25, 0], [0.55, 0.01, 0.28], 0.003);
    box(r, random(2), t.p(-0.2, 0.261, 0), 0.1, 0.45, 0.28, 0.4);
    t.lathe(
      r.m.paintRed,
      [0.43, 0, 0.18],
      [
        [0.881, 0.03],
        [0.881, 0.06],
        [0.93, 0.06],
        [0.93, 0.03],
        [0.881, 0.03],
      ],
      18,
    );
    // Strays that did not fit anywhere.
    const rand = random(77);
    for (const [x, z, yaw, w, h] of [
      [-9.3, -21, 0.2, 0.55, 0.4],
      [-9.25, -20.95, -0.15, 0.4, 0.3],
    ] as const)
      box(r, rand, [x, w < 0.5 ? 0.4 : 0, z], yaw, w, h, 0.45);
    extinguisher(r, [2.6, 0, -14.3], Math.PI);
    cageLamp(r, [-8, 2.75, N], 0, 1.25);
    cageLamp(r, [-1.5, 2.95, N], 0, 1.25);
    cageLamp(r, [5, 2.75, N], 0, 1.0);
    cageLamp(r, [E, 2.6, -15.4], -Math.PI / 2, 0.6);
  },
};
