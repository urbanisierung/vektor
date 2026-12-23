/** The roof: the uplink, the air handling and the staff terrace that no floor plan admits to. */
import { LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { movable, piece, plant, tipped } from "../furnish";
import { Duty, type RoomKit, times } from "../kit";
import { shine } from "../lamps";
import { Quick } from "../mesher";
import { random } from "../outside";
import { type Design, type Part, solid } from "./design";

const Y = 8;
const WARM: Rgb = [1, 0.66, 0.36];
const MAST: V3 = [13.6, Y, -11.4];
const AHUS = [
  [-2.6, -9.8],
  [2.6, -9.8],
] as const;
const DECK = { x0: 11.2, x1: 18.4, z0: -6.4, z1: -2.5 };
const POLES = [
  [11.3, -6.3],
  [14.8, -6.3],
  [18.3, -6.3],
  [11.3, -2.55],
  [14.8, -2.55],
  [18.3, -2.55],
] as const;

/** Slabs, gravel between them, and grating where the pipes cross. */
function ground(r: RoomKit): void {
  const { concrete, concreteDark, paintGrey, plasticGrey, darkSteel, steel } = r.m;
  const rand = random(5);
  const fields = [
    [-5.4, -13.6, -0.2, -11.6],
    [-6.9, -7.3, -0.4, -4.7],
    [2, -7.4, 7.3, -4.4],
    [15.2, -10.2, 19.6, -9],
  ] as const;
  const stones = [concrete, concrete, plasticGrey, paintGrey];
  for (const [x0, z0, x1, z1] of fields) {
    r.slab(concreteDark, [x0, Y + 0.001, z0], [x1, Y + 0.008, z1], 0, false);
    for (const [a, b, c, d] of [
      [x0 - 0.07, z0 - 0.07, x1 + 0.07, z0],
      [x0 - 0.07, z1, x1 + 0.07, z1 + 0.07],
      [x0 - 0.07, z0, x0, z1],
      [x1, z0, x1 + 0.07, z1],
    ] as const)
      r.slab(concrete, [a, Y, b], [c, Y + 0.06, d], 0.012);
    const n = Math.round((x1 - x0) * (z1 - z0) * 42);
    for (let i = 0; i < n; i++) {
      const s = 0.02 + rand() * 0.022;
      r.mesh(stones[i % 4]!, false).box(
        [
          x0 + s + rand() * (x1 - x0 - 2 * s),
          Y + 0.008 + s * 0.3,
          z0 + s + rand() * (z1 - z0 - 2 * s),
        ],
        [s, s * 0.45, s * (0.6 + rand() * 0.5)],
        0,
        rand() * 3,
      );
    }
  }
  // Pavers from the door to the terrace, a little out of line.
  for (let x = -6.8; x < 11; x += 0.66)
    r.mesh(concrete).box(
      [x + 0.3, Y + 0.022, -3.7 + (rand() - 0.5) * 0.03],
      [0.3, 0.022, 0.42],
      0.008,
      (rand() - 0.5) * 0.05,
    );
  // Grating walkway to the mast.
  for (const s of [-1, 1])
    r.slab(
      darkSteel,
      [-0.4, Y + 0.03, -8.1 + s * 0.45 - 0.02],
      [13, Y + 0.09, -8.1 + s * 0.45 + 0.02],
    );
  for (let x = -0.36; x < 13; x += 0.09)
    r.slab(steel, [x, Y + 0.091, -8.52], [x + 0.022, Y + 0.105, -7.68], 0, false);
}

/** An air handling unit on feet: louvres, hatches, and two fans in cowls on top. */
function handlers(r: RoomKit): Part {
  const { paintWhite, paintGrey, darkSteel, chrome, duct: zinc, plasticBlack, paintYellow } = r.m;
  const fans: V3[] = [];
  for (const [n, [x, z]] of AHUS.entries()) {
    const f = piece(r, [x, Y, z], 0);
    for (const u of [-1.4, 0, 1.4]) f.box(darkSteel, [u, 0.09, 0], [0.06, 0.09, 0.75], 0.008);
    f.box(paintGrey, [0, 0.22, 0], [1.62, 0.04, 0.78], 0.008);
    f.box(paintWhite, [0, 0.82, 0], [1.58, 0.56, 0.74], 0.03);
    f.box(paintGrey, [0, 1.41, 0], [1.62, 0.03, 0.78], 0.01);
    for (let y = 0.42; y < 1.2; y += 0.085)
      f.box(paintGrey, [-0.85, y, 0.755], [0.55, 0.016, 0.022], 0.006, 0, false);
    for (const u of [0.15, 0.95]) {
      f.box(paintWhite, [u, 0.8, 0.752], [0.36, 0.46, 0.012], 0.006);
      f.box(chrome, [u + 0.28, 0.85, 0.776], [0.014, 0.08, 0.012], 0.005);
    }
    f.box(paintYellow, [1.35, 1.1, 0.77], [0.09, 0.09, 0.004], 0.002);
    for (const u of [-0.78, 0.78]) {
      fans.push([x + u, Y + 1.49, z]);
      f.lathe(
        paintGrey,
        [u, 0, 0],
        [
          [1.44, 0.6],
          [1.6, 0.56],
          [1.6, 0.53],
          [1.45, 0.55],
        ],
        24,
      );
      for (let a = 0; a < Math.PI; a += Math.PI / 6)
        f.pipe(
          darkSteel,
          [
            [u - Math.cos(a) * 0.54, 1.585, -Math.sin(a) * 0.54],
            [u + Math.cos(a) * 0.54, 1.585, Math.sin(a) * 0.54],
          ],
          0.007,
          4,
        );
      f.lathe(
        plasticBlack,
        [u, 0, 0],
        [
          [1.44, 0.09],
          [1.55, 0.08],
          [1.56, 0.001],
        ],
        12,
      );
    }
    // The duct leaves to the back, bends down and goes into the roof.
    const dx = n ? 0.4 : -0.4;
    f.box(zinc, [dx, 0.85, -1.05], [0.36, 0.28, 0.33], 0.04);
    f.box(zinc, [dx, 0.42, -1.6], [0.36, 0.71 - 0.29, 0.22], 0.04);
    f.box(zinc, [dx, 0.9, -1.38], [0.37, 0.3, 0.02], 0.004);
    f.box(darkSteel, [dx, 0.02, -1.6], [0.44, 0.02, 0.3], 0.004);
  }
  const blades = new Quick();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    blades.box([Math.cos(a) * 0.26, 0, -Math.sin(a) * 0.26], [0.2, 0.008, 0.09], 0.004, a);
  }
  const fan = movable(r, [[blades, r.m.steel]], fans.length);
  fans.forEach((p, i) => fan.matrices.set(p, i * 16 + 12));
  return {
    update(_dt, time) {
      const { matrices } = fan;
      for (let i = 0; i < fans.length; i++) {
        const a = time * (i === 2 ? 0.9 : 5 + i * 0.4) + i;
        const o = i * 16;
        matrices[o] = matrices[o + 10] = Math.cos(a);
        matrices[o + 8] = Math.sin(a);
        matrices[o + 2] = -matrices[o + 8]!;
      }
      fan.write();
    },
  };
}

/** Half the width of the mast at height `t`, 0 to 1. */
const half = (t: number): number => 0.55 - 0.37 * t;

/** A lattice mast with dishes and antennas, and a red light that blinks on top. */
function mast(r: RoomKit): Part {
  const { duct: zinc, paintRed, paintWhite, paintGrey, darkSteel, cableBlack, concrete } = r.m;
  const [x, y, z] = MAST;
  const H = 6.6;
  const corner = (i: number, t: number): V3 => [
    x + (i === 1 || i === 2 ? 1 : -1) * half(t),
    y + 0.16 + t * H,
    z + (i > 1 ? 1 : -1) * half(t),
  ];
  r.slab(concrete, [x - 0.75, y, z - 0.75], [x + 0.75, y + 0.16, z + 0.75], 0.02);
  for (let i = 0; i < 4; i++) {
    r.mesh(zinc).pipe([corner(i, 0), corner(i, 1)], 0.032, 8);
    for (let k = 0; k < 8; k++) {
      const [a, b] = [k / 8, (k + 1) / 8];
      const j = (i + 1) % 4;
      r.mesh(k % 4 > 1 ? paintRed : zinc, false).pipe([corner(i, b), corner(j, b)], 0.016, 5);
      r.mesh(zinc, false).pipe([corner(k % 2 ? i : j, a), corner(k % 2 ? j : i, b)], 0.012, 4);
    }
  }
  // Dishes, each looking its own way.
  for (const [h, radius, yaw] of [
    [2.3, 0.95, -0.9],
    [3.9, 0.62, -2],
    [5, 0.36, 2.4],
  ] as const) {
    const at: V3 = [
      x + Math.sin(yaw) * (half(h / H) + 0.2),
      y + h,
      z + Math.cos(yaw) * (half(h / H) + 0.2),
    ];
    const axis: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const t = tipped(r, at, axis, Math.PI / 2 - 0.15);
    t.mesh(paintWhite).lathe(
      [
        [0, 0.001],
        [0.015, radius * 0.45],
        [radius * 0.14, radius * 0.82],
        [radius * 0.28, radius],
        [radius * 0.3, radius * 0.99],
        [radius * 0.15, radius * 0.78],
        [0.035, radius * 0.4],
        [0.025, 0.001],
      ],
      24,
      at,
      "y",
    );
    t.mesh(darkSteel, false).pipe(
      [
        [at[0] + radius * 0.9, at[1] + radius * 0.27, at[2]],
        [at[0], at[1] + radius * 0.75, at[2]],
      ],
      0.009,
      5,
    );
    t.mesh(darkSteel, false).box([at[0], at[1] + radius * 0.75, at[2]], [0.035, 0.05, 0.035], 0.01);
    r.mesh(darkSteel).pipe([at, [x, y + h, z]], 0.035, 8);
  }
  // Panel antennas at the head, cables down one leg.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.2;
    const [u, v] = [Math.sin(a) * 0.45, Math.cos(a) * 0.45];
    r.mesh(paintGrey).box([x + u, y + 5.95, z + v], [0.11, 0.5, 0.035], 0.02, a);
    r.mesh(darkSteel, false).pipe(
      [
        [x, y + 5.7, z],
        [x + u * 0.92, y + 5.7, z + v * 0.92],
      ],
      0.016,
      5,
    );
  }
  for (let k = 0; k < 3; k++)
    r.mesh(cableBlack, false).pipe(
      [
        [x - 0.5 + k * 0.04, y + 0.17, z - 0.56],
        [x - 0.28 + k * 0.03, y + 3.6, z - 0.34],
        [x - 0.19 + k * 0.02, y + 6.5, z - 0.2],
      ],
      0.009,
      5,
    );
  const top = y + 0.16 + H;
  r.mesh(darkSteel).pipe(
    [
      [x, top - 0.3, z],
      [x, top + 0.9, z],
    ],
    0.016,
    6,
  );
  r.mesh(zinc, false).box([x, top, z], [0.2, 0.012, 0.2], 0.004);
  const group = r.kit.group(Duty.always);
  const lamp = r.kit.lamp(
    {
      kind: LightKind.spot,
      position: [x, top + 1.05, z],
      direction: [0, -1, 0],
      color: times([1, 0.06, 0.03], 18),
      range: 7,
      outer: 1.4,
      inner: 0.5,
      castsShadow: false,
    },
    group,
  );
  const dot = new Quick();
  dot.box([0, 0, 0], [0.07, 0.085, 0.07], 0.04);
  const red = movable(r, [[dot, r.kit.glow([12, 0.4, 0.2])]]);
  red.matrices.set([x, top + 0.98, z], 12);
  red.write();
  return {
    update(_dt, time) {
      const on = time % 1.6 < 0.5;
      r.kit.dim(lamp, on ? 1 : 0);
      const k = on ? 1 : 0.4;
      if (red.matrices[0] === k) return;
      red.matrices[0] = red.matrices[5] = red.matrices[10] = k;
      red.write();
    },
  };
}

/** Chimney, skylight and solar panels. */
function roofThings(r: RoomKit): void {
  const { brick, concrete, darkSteel, paintBlack, duct: zinc, glassFrosted, steel, screen } = r.m;
  r.slab(brick, [16.6, Y, -13.2], [18.4, Y + 2.5, -12], 0.01);
  r.slab(concrete, [16.5, Y + 2.5, -13.3], [18.5, Y + 2.64, -11.9], 0.02);
  for (const x of [17.05, 17.95])
    r.mesh(zinc).lathe(
      [
        [0, 0.17],
        [0.5, 0.16],
        [0.5, 0.2],
        [0.56, 0.2],
        [0.6, 0.001],
      ],
      16,
      [x, Y + 2.64, -12.6],
      "y",
    );
  // The skylight over the stairs' neighbour: a kerb, two slopes of glass, a ridge.
  r.slab(concrete, [8, Y, -10.2], [10.6, Y + 0.34, -9], 0.02);
  r.glow([0.9, 0.66, 0.35]).box([9.3, Y + 0.343, -9.6], [1.12, 0.002, 0.46]);
  const pane = r.mesh(glassFrosted, false);
  for (const s of [-1, 1]) {
    pane.face(
      [
        [8.08, Y + 0.38, -9.6 + s * 0.55],
        [10.52, Y + 0.38, -9.6 + s * 0.55],
        [10.52, Y + 0.72, -9.6],
        [8.08, Y + 0.72, -9.6],
      ],
      [0, 1, s],
    );
    for (let x = 8.08; x < 10.6; x += 0.61)
      r.mesh(darkSteel).pipe(
        [
          [x, Y + 0.34, -9.6 + s * 0.57],
          [x, Y + 0.73, -9.6],
        ],
        0.02,
        6,
      );
  }
  r.mesh(darkSteel).pipe(
    [
      [8.05, Y + 0.74, -9.6],
      [10.55, Y + 0.74, -9.6],
    ],
    0.03,
    8,
  );
  // Solar panels on their racks, one of them newer than the others.
  for (let i = 0; i < 6; i++) {
    const x = 2.6 + i * 1.12;
    const t = tipped(r, [x, Y + 0.55, -12.8], [1, 0, 0], 0.42);
    t.slab(steel, [x - 0.53, Y + 0.52, -13.55], [x + 0.53, Y + 0.56, -12.05], 0.006);
    const cell = i === 4 ? paintBlack : screen;
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 5; b++) {
        const [u, v] = [x - 0.5 + a * 0.336, -13.52 + b * 0.29];
        t.slab(cell, [u, Y + 0.558, v], [u + 0.322, Y + 0.566, v + 0.275], 0.002, false);
      }
    for (const u of [-0.45, 0.45]) {
      r.slab(darkSteel, [x + u - 0.02, Y, -13.3], [x + u + 0.02, Y + 0.76, -13.26], 0.003);
      r.slab(darkSteel, [x + u - 0.02, Y, -12.4], [x + u + 0.02, Y + 0.36, -12.36], 0.003);
    }
  }
}

function parapet(r: RoomKit): void {
  const { darkSteel, steel } = r.m;
  const H = Y + 1.1;
  for (const [a, b] of [
    [
      [-7.3, -2.225],
      [20.075, -2.225],
    ],
    [
      [20.075, -2.225],
      [20.075, -14.075],
    ],
    [
      [20.075, -14.075],
      [-7.3, -14.075],
    ],
  ] as const) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.round(l / 1.5);
    for (let i = 0; i <= n; i++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      r.mesh(darkSteel, false).pipe(
        [
          [x, H, z],
          [x, H + 0.34, z],
        ],
        0.016,
        6,
      );
    }
    r.mesh(steel).pipe(
      [
        [a[0], H + 0.34, a[1]],
        [b[0], H + 0.34, b[1]],
      ],
      0.028,
      8,
    );
  }
}

/** A deck chair: a frame of ash and a sling of striped cloth. Faces +out. */
function deckChair(r: RoomKit, at: V3, yaw: number, cloth: "fabricRed" | "fabricBlue"): void {
  const f = piece(r, at, yaw);
  for (const u of [-0.29, 0.29]) {
    for (const path of [
      [
        [u, 0, 0.45],
        [u, 0.98, -0.5],
      ],
      [
        [u, 0, -0.45],
        [u, 0.42, 0.42],
      ],
    ] as V3[][])
      f.pipe(r.m.oak, path, 0.022, 6);
  }
  const sling: [number, number][] = [
    [0.4, 0.42],
    [0.26, 0.17],
    [0.25, -0.08],
    [0.5, -0.24],
    [0.94, -0.47],
  ];
  for (let s = 0; s < 6; s++) {
    const [u0, u1] = [-0.27 + s * 0.09, -0.27 + (s + 1) * 0.09];
    const m = r.mesh(r.m[s % 2 ? "fabricCream" : cloth]);
    const rows = [sling.map(([y, o]) => f.p(u0, y, o)), sling.map(([y, o]) => f.p(u1, y, o))];
    m.grid(rows);
    m.grid(rows.map((row) => row.toReversed()));
  }
}

function terrace(r: RoomKit): void {
  const { oak, walnut, darkSteel, paintBlack, chrome, steel, soil, leaf, paintRed, cableBlack } =
    r.m;
  // Decking.
  for (let z = DECK.z0; z < DECK.z1 - 0.05; z += 0.15)
    r.slab(oak, [DECK.x0, Y + 0.02, z], [DECK.x1, Y + 0.045, z + 0.138], 0.004);
  deckChair(r, [12.4, Y + 0.045, -4.3], 0.12, "fabricRed");
  deckChair(r, [15.3, Y + 0.045, -4.2], -0.25, "fabricBlue");
  // A cable drum is the table.
  const d = piece(r, [13.8, Y, -4.05], 0.3);
  d.lathe(
    walnut,
    [0, 0, 0],
    [
      [0.045, 0.001],
      [0.045, 0.34],
      [0.09, 0.34],
      [0.09, 0.001],
    ],
    24,
  );
  d.lathe(
    walnut,
    [0, 0, 0],
    [
      [0.09, 0.14],
      [0.45, 0.14],
    ],
    16,
  );
  d.lathe(
    oak,
    [0, 0, 0],
    [
      [0.45, 0.001],
      [0.45, 0.37],
      [0.5, 0.37],
      [0.5, 0.001],
    ],
    28,
  );
  // Barbecue: a drum on legs with its lid propped open, and a side table.
  const b = piece(r, [17.55, Y + 0.045, -5.6], -Math.PI / 2);
  for (const u of [-0.3, 0.3])
    for (const o of [-0.18, 0.18])
      b.pipe(
        darkSteel,
        [
          [u * 1.1, 0, o],
          [u, 0.66, o],
        ],
        0.016,
        6,
      );
  b.pipe(
    paintBlack,
    [
      [-0.38, 0.8, 0],
      [0.38, 0.8, 0],
    ],
    0.2,
    18,
  );
  b.pipe(
    paintBlack,
    [
      [-0.38, 1.1, -0.22],
      [0.38, 1.1, -0.22],
    ],
    0.13,
    14,
  );
  b.box(darkSteel, [0, 0.995, 0.02], [0.37, 0.006, 0.19], 0.002);
  for (let u = -0.33; u < 0.35; u += 0.055)
    b.pipe(
      steel,
      [
        [u, 1.008, -0.15],
        [u, 1.008, 0.19],
      ],
      0.005,
      4,
    );
  r.glow([3, 0.7, 0.1]).box(b.p(0, 1.0025, 0.03), [0.28, 0.0015, 0.1], 0, -Math.PI / 2);
  b.pipe(
    chrome,
    [
      [-0.2, 1.13, -0.08],
      [0.2, 1.13, -0.08],
    ],
    0.012,
    6,
  );
  r.slab(oak, [16.85, Y + 0.86, -5.95], [17.25, Y + 0.9, -5.25], 0.006);
  for (const z of [-5.9, -5.3])
    r.slab(darkSteel, [16.9, Y + 0.045, z - 0.015], [16.93, Y + 0.86, z + 0.015], 0.003);
  // Herb bed of old boards.
  r.slab(walnut, [9.4, Y, -2.95], [11, Y + 0.44, -2.45], 0.02);
  r.slab(soil, [9.45, Y + 0.44, -2.9], [10.95, Y + 0.46, -2.5], 0, false);
  const rand = random(9);
  for (let i = 0; i < 150; i++) {
    const clump = i % 5;
    const x = 9.58 + clump * 0.31 + (rand() - 0.5) * 0.2;
    const z = -2.7 + (rand() - 0.5) * 0.28;
    const h = 0.05 + rand() * (0.08 + (clump % 3) * 0.08);
    r.mesh(leaf, false).box([x, Y + 0.46 + h, z], [0.025, 0.004, 0.016], 0, rand() * 3);
    r.mesh(leaf, false).box([x, Y + 0.46 + h / 2, z], [0.003, h / 2, 0.003]);
  }
  // A crate to put things on, by the skylight.
  r.slab(oak, [8.85, Y + 0.7, -7.55], [9.55, Y + 0.75, -6.95], 0.006);
  for (let y = 0.02; y < 0.66; y += 0.17)
    r.slab(walnut, [8.9, Y + y, -7.5], [9.5, Y + y + 0.14, -7], 0.008);
  // The umbrella, closed for the season, tilted anyway.
  const u = tipped(r, [11.9, Y, -5.7], [0, 0, 1], 0.07);
  u.mesh(darkSteel).pipe(
    [
      [11.9, Y, -5.7],
      [11.9, Y + 2.4, -5.7],
    ],
    0.022,
    8,
  );
  u.mesh(paintRed).lathe(
    [
      [1.25, 0.05],
      [1.35, 0.14],
      [1.7, 0.11],
      [2.3, 0.035],
      [2.34, 0.001],
    ],
    12,
    [11.9, Y, -5.7],
    "y",
  );
  r.mesh(r.m.concreteDark).lathe(
    [
      [0, 0.001],
      [0, 0.24],
      [0.1, 0.2],
      [0.11, 0.001],
    ],
    16,
    [11.9, Y + 0.045, -5.7],
    "y",
  );
  plant(r, [18.1, Y + 0.045, -3], 0.9, 21, r.m.paintBlue);
  // Festoon lights: poles, sagging wire, bulbs.
  for (const [x, z] of POLES)
    r.mesh(darkSteel).pipe(
      [
        [x, Y, z],
        [x, Y + 2.55, z],
      ],
      0.02,
      8,
    );
  const group = r.kit.group(Duty.night);
  const bulb = r.glow([9, 6, 2.4], [0.7, 0.6, 0.4], group);
  const dull = r.mesh(r.m.glassFrosted, false);
  for (const [a, c] of [
    [0, 1],
    [1, 2],
    [3, 4],
    [4, 5],
    [0, 4],
    [4, 2],
  ] as const) {
    const [p, q] = [POLES[a]!, POLES[c]!];
    const at = (t: number): V3 => [
      p[0] + (q[0] - p[0]) * t,
      Y + 2.52 - Math.sin(Math.PI * t) * 0.24,
      p[1] + (q[1] - p[1]) * t,
    ];
    r.mesh(cableBlack, false).pipe(
      Array.from({ length: 13 }, (_, i) => at(i / 12)),
      0.005,
      4,
    );
    for (let i = 1; i < 9; i++) {
      const [x, y, z] = at(i / 9);
      bulb.box([x, y - 0.06, z], [0.022, 0.03, 0.022], 0.014);
      dull.box([x, y - 0.06, z], [0.017, 0.025, 0.017], 0.01);
    }
  }
  for (const x of [13.1, 16.6])
    shine(r, [x, Y + 2.15, -4.4], { tint: WARM, strength: 0.5, range: 5.5, outer: 1.45, group });
}

/** What hangs on the blind wall of the stair head: conduits, a louvre, a fuse box. */
function stairHead(r: RoomKit): void {
  const { duct: zinc, paintGrey, darkSteel, cableBlack } = r.m;
  for (const [y, radius] of [
    [2.85, 0.04],
    [2.98, 0.025],
  ] as const)
    r.mesh(zinc).pipe(
      [
        [-7.33, Y + y, -4.3],
        [-7.33, Y + y, -13.9],
      ],
      radius,
      8,
    );
  r.slab(paintGrey, [-7.4, Y + 2.35, -8.6], [-7.36, Y + 2.75, -7.4], 0.01);
  for (let y = 2.4; y < 2.72; y += 0.07)
    r.slab(darkSteel, [-7.36, Y + y, -8.55], [-7.34, Y + y + 0.03, -7.45], 0.004, false);
  r.slab(paintGrey, [-7.4, Y + 2.25, -10.9], [-7.3, Y + 2.7, -10.45], 0.012);
  r.mesh(cableBlack, false).pipe(
    [
      [-7.35, Y + 2.25, -10.7],
      [-7.37, Y + 1.8, -11],
      [-7.37, Y + 0.02, -11],
    ],
    0.014,
    6,
  );
}

/** A bulkhead lamp beside the door from the stairs. */
function doorLamp(r: RoomKit): void {
  r.slab(r.m.darkSteel, [-7.4, Y + 2.55, -4.0], [-7.34, Y + 2.75, -3.6], 0.012);
  r.glow([6, 4.6, 2.6]).box([-7.325, Y + 2.65, -3.8], [0.016, 0.065, 0.16], 0.012);
  shine(
    r,
    [-7.1, Y + 2.55, -3.8],
    { tint: WARM, strength: 0.4, range: 5, duty: Duty.night },
    [0.4, -0.9, 0],
  );
}

export const rooftop: Design = {
  solids: [
    ...AHUS.map(([x, z]) => solid(x - 1.62, Y, z - 1.85, x + 1.62, Y + 1.65, z + 0.8)),
    solid(MAST[0] - 0.75, Y, MAST[2] - 0.75, MAST[0] + 0.75, Y + 3, MAST[2] + 0.75),
    solid(16.6, Y, -13.2, 18.4, Y + 2.6, -12),
    solid(8, Y, -10.2, 10.6, Y + 0.8, -9),
    solid(2.05, Y, -13.6, 8.75, Y + 0.9, -12.2),
    solid(12.1, Y, -4.7, 12.7, Y + 0.9, -3.8),
    solid(15, Y, -4.6, 15.6, Y + 0.9, -3.7),
    solid(13.45, Y, -4.4, 14.15, Y + 0.5, -3.7),
    solid(17.3, Y, -6.05, 17.8, Y + 1.15, -5.15),
    solid(16.85, Y, -5.95, 17.25, Y + 0.9, -5.25),
    solid(9.4, Y, -2.95, 11, Y + 0.44, -2.3),
    solid(8.85, Y, -7.55, 9.55, Y + 0.75, -6.95),
    solid(11.75, Y, -5.85, 12.05, Y + 2.4, -5.55),
  ],
  build(r) {
    ground(r);
    roofThings(r);
    parapet(r);
    terrace(r);
    doorLamp(r);
    stairHead(r);
    return [handlers(r), mast(r)];
  },
};
