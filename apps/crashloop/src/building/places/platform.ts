/** The platform: pipes, a pump skid, the bench where things get fixed properly (later). */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { extinguisher, piece } from "../furnish";
import type { RoomKit } from "../kit";
import { Duty } from "../kit";
import { pendant } from "../lamps";
import { random } from "../outside";
import { type Design, solid } from "./design";
import { neon } from "./signs";

const Z = -14;
const COLUMNS = [
  [-3.3, -4.6],
  [1.9, -12.5],
  [6.3, -4.6],
] as const;

/** A circle in the plane of two axes. */
const ring = (at: V3, radius: number, a: 0 | 1 | 2, b: 0 | 1 | 2): V3[] =>
  Array.from({ length: 19 }, (_, i) => {
    const p: [number, number, number] = [...at];
    p[a] += Math.cos((i / 18) * Math.PI * 2) * radius;
    p[b] += Math.sin((i / 18) * Math.PI * 2) * radius;
    return p;
  });

/** A run of pipe with a flange at every end and every so often. */
function run(r: RoomKit, material: MaterialId, path: V3[], radius: number): void {
  r.mesh(material).pipe(path, radius, 12);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let d = 0.12; d < l; d += 1.7) {
      const at = (e: number): V3 => [
        a[0] + ((b[0] - a[0]) * e) / l,
        a[1] + ((b[1] - a[1]) * e) / l,
        a[2] + ((b[2] - a[2]) * e) / l,
      ];
      r.mesh(r.m.steel).pipe([at(d), at(d + 0.045)], radius * 1.25, 12);
    }
  }
}

/** A hand wheel on a valve body; the wheel faces `axis`. */
function valve(r: RoomKit, at: V3, axis: 1 | 2, pipe: number): void {
  const wheel = r.mesh(r.m.paintRed);
  const [a, b]: [0 | 1 | 2, 0 | 1 | 2] = axis === 1 ? [0, 2] : [0, 1];
  const off = pipe + 0.09;
  const c: V3 = [at[0], at[1] + (axis === 1 ? off : 0), at[2] + (axis === 2 ? off : 0)];
  r.mesh(r.m.darkSteel).box(at, [pipe * 1.3, pipe * 1.3, pipe * 1.3], pipe * 0.5);
  r.mesh(r.m.steel).pipe([at, c], 0.016, 8);
  wheel.pipe(ring(c, 0.1, a, b), 0.012, 6);
  for (const k of [a, b]) {
    const from: [number, number, number] = [...c];
    const to: [number, number, number] = [...c];
    from[k] -= 0.1;
    to[k] += 0.1;
    wheel.pipe([from, to], 0.007, 5);
  }
}

/** A round gauge facing +z, its needle where it should not be. */
function gauge(r: RoomKit, at: V3, angle: number): void {
  const [x, y, z] = at;
  r.mesh(r.m.brass).pipe(
    [
      [x, y - 0.12, z - 0.02],
      [x, y - 0.06, z],
    ],
    0.012,
    8,
  );
  r.mesh(r.m.brass, false).pipe(
    [
      [x, y, z - 0.025],
      [x, y, z + 0.02],
    ],
    0.078,
    20,
  );
  r.mesh(r.m.paper, false).pipe(
    [
      [x, y, z + 0.02],
      [x, y, z + 0.023],
    ],
    0.064,
    20,
  );
  r.mesh(r.m.paintRed, false).pipe(
    [
      [x, y, z + 0.027],
      [x + Math.cos(angle) * 0.052, y + Math.sin(angle) * 0.052, z + 0.027],
    ],
    0.004,
    4,
  );
}

function piping(r: RoomKit): void {
  const { duct, copper, paintGreen, paintYellow, darkSteel, rubber } = r.m;
  // Along the back wall, three deep.
  run(
    r,
    duct,
    [
      [-7.4, 3.2, Z + 0.3],
      [8.8, 3.2, Z + 0.3],
    ],
    0.17,
  );
  run(
    r,
    copper,
    [
      [-7.4, 2.78, Z + 0.14],
      [8.8, 2.78, Z + 0.14],
    ],
    0.055,
  );
  run(
    r,
    paintGreen,
    [
      [-7.4, 2.55, Z + 0.18],
      [1.2, 2.55, Z + 0.18],
      [1.2, 0, Z + 0.18],
    ],
    0.08,
  );
  run(
    r,
    copper,
    [
      [-6.4, 2.78, Z + 0.14],
      [-6.4, 1.5, Z + 0.14],
      [-6.4, 1.5, Z + 0.8],
    ],
    0.04,
  );
  run(
    r,
    copper,
    [
      [-1.7, 2.78, Z + 0.14],
      [-1.7, 0, Z + 0.14],
    ],
    0.055,
  );
  run(
    r,
    duct,
    [
      [2.4, 3.2, Z + 0.3],
      [2.4, 0, Z + 0.3],
    ],
    0.13,
  );
  for (let x = -6.9; x < 8.8; x += 2.1) r.slab(darkSteel, [x, 2.46, Z], [x + 0.05, 2.5, Z + 0.36]);
  for (const [x, y, p] of [
    [-5, 2.55, 0.08],
    [-0.4, 2.55, 0.08],
    [2.4, 1.35, 0.13],
    [-1.7, 1.15, 0.055],
  ] as const)
    valve(r, [x, y, Z + (x === 2.4 ? 0.3 : x === -1.7 ? 0.14 : 0.18)], 2, p);
  for (const [x, y, a] of [
    [-3.1, 2.82, 2.4],
    [-1.4, 1.75, 0.5],
    [2.75, 1.7, 1.9],
  ] as const) {
    run(
      r,
      r.m.steel,
      [
        [x, y - 0.12, Z + 0.02],
        [x, y - 0.12, Z + 0.34],
      ],
      0.014,
    );
    gauge(r, [x, y, Z + 0.36], a);
  }
  // Up the west wall and across the ceiling, on both sides of the middle.
  for (const [i, z] of [-12.9, -12.35, -5.4, -4.7, -4.15].entries()) {
    const material = [duct, copper, paintGreen, copper, rubber][i]!;
    const radius = [0.12, 0.05, 0.07, 0.035, 0.05][i]!;
    const y = 3.45 - (i % 2) * 0.06;
    run(
      r,
      material,
      [
        [-7.4 + radius + 0.04, 0, z],
        [-7.4 + radius + 0.04, y, z],
        [9, y, z],
      ],
      radius,
    );
    if (i < 3) valve(r, [-7.4 + radius + 0.04, 1.3 + i * 0.2, z], 2, radius);
  }
  for (let x = -5.6; x < 9; x += 2.9)
    for (const [z0, z1] of [
      [-13.05, -12.2],
      [-5.55, -4.05],
    ] as const) {
      r.slab(darkSteel, [x, 3.53, z0], [x + 0.05, 3.56, z1]);
      for (const z of [z0 + 0.03, z1 - 0.03])
        r.slab(darkSteel, [x + 0.018, 3.56, z - 0.006], [x + 0.032, 3.7, z + 0.006], 0, false);
    }
  // Lagging that came off and was taped back, badly.
  r.mesh(paintYellow).pipe(
    [
      [3.9, 3.2, Z + 0.3],
      [4.08, 3.2, Z + 0.3],
    ],
    0.178,
    12,
  );
}

function skid(r: RoomKit): void {
  const { darkSteel, paintBlue, paintGreen, paintYellow, paintBlack, steel, chrome, copper } = r.m;
  const f = piece(r, [-5.9, 0, -13.05], 0);
  for (const out of [-0.55, 0.55]) f.box(paintYellow, [0, 0.07, out], [1.3, 0.07, 0.06], 0.01);
  for (let u = -1.2; u <= 1.2; u += 0.6) f.box(darkSteel, [u, 0.1, 0], [0.05, 0.04, 0.5]);
  f.box(r.m.perforated, [0, 0.146, 0], [1.28, 0.006, 0.6], 0.002);
  // Two pumps: motor with cooling fins, coupling guard, volute.
  for (const u of [-0.85, -0.2]) {
    f.box(darkSteel, [u, 0.21, 0], [0.19, 0.06, 0.45], 0.01);
    f.pipe(
      paintBlue,
      [
        [u, 0.45, -0.4],
        [u, 0.45, 0.05],
      ],
      0.17,
      16,
    );
    for (let out = -0.34; out < 0; out += 0.055)
      f.pipe(
        paintBlue,
        [
          [u, 0.45, out],
          [u, 0.45, out + 0.014],
        ],
        0.19,
        16,
      );
    f.box(paintBlue, [u, 0.65, -0.16], [0.08, 0.05, 0.09], 0.012);
    f.pipe(
      paintYellow,
      [
        [u, 0.45, 0.06],
        [u, 0.45, 0.2],
      ],
      0.07,
      10,
    );
    f.pipe(
      paintGreen,
      [
        [u, 0.45, 0.22],
        [u, 0.45, 0.4],
      ],
      0.2,
      18,
    );
    f.pipe(
      steel,
      [
        [u, 0.45, 0.4],
        [u, 0.45, 0.47],
      ],
      0.09,
      12,
    );
    f.pipe(
      copper,
      [
        [u, 0.6, 0.31],
        [u, 1.05, 0.31],
        [u, 1.05, -0.35],
      ],
      0.055,
      12,
    );
    valve(r, f.p(u, 0.82, 0.31), 2, 0.055);
  }
  f.pipe(
    copper,
    [
      [-0.85, 1.05, -0.35],
      [-0.2, 1.05, -0.35],
      [-0.2, 1.5, -0.35],
      [-0.5, 1.5, -0.6],
    ],
    0.055,
    12,
  );
  // A pressure vessel standing on the same skid.
  f.lathe(
    paintGreen,
    [0.75, 0, -0.05],
    [
      [0.32, 0.001],
      [0.36, 0.25],
      [0.48, 0.4],
      [1.55, 0.4],
      [1.68, 0.3],
      [1.74, 0.001],
    ],
    28,
  );
  for (const y of [0.62, 1.42])
    f.lathe(
      steel,
      [0.75, 0, -0.05],
      [
        [y, 0.405],
        [y + 0.04, 0.405],
      ],
      28,
    );
  for (const s of [-1, 1])
    f.box(darkSteel, [0.75 + s * 0.26, 0.28, -0.05], [0.04, 0.14, 0.2], 0.008);
  gauge(r, f.p(0.75, 1.25, 0.39), 1.1);
  f.pipe(
    chrome,
    [
      [0.75, 1.72, -0.05],
      [0.75, 1.95, -0.05],
      [0.1, 1.95, -0.6],
    ],
    0.03,
    10,
  );
  f.box(paintBlack, [1.18, 0.9, 0.5], [0.02, 0.76, 0.02]);
  f.box(r.m.paintGrey, [1.18, 1.25, 0.53], [0.13, 0.19, 0.06], 0.012);
  r.glow([0.2, 2.5, 0.5]).box(f.p(1.13, 1.34, 0.592), [0.014, 0.014, 0.001]);
  f.lathe(
    r.m.paintRed,
    [1.23, 1.19, 0.6],
    [
      [-0.035, 0.035],
      [0.035, 0.035],
    ],
    12,
  );
  // The drip that has had its bucket since spring.
  const b = piece(r, [-4.45, 0, -12.2], 0);
  b.lathe(
    r.m.paintRed,
    [0, 0, 0],
    [
      [0, 0.001],
      [0, 0.12],
      [0.3, 0.16],
      [0.3, 0.148],
      [0.02, 0.11],
    ],
    20,
  );
  b.pipe(steel, ring([0, 0.34, 0], 0.15, 0, 1).slice(0, 10), 0.005);
}

function bench(r: RoomKit): void {
  const {
    oak,
    darkSteel,
    paintGrey,
    steel,
    chrome,
    paintRed,
    paintYellow,
    paintBlue,
    rubber,
    plasticBlack,
  } = r.m;
  const f = piece(r, [7.2, 0, -13.55], 0);
  f.box(oak, [0, 0.89, 0], [1.4, 0.03, 0.36], 0.006);
  for (const u of [-1.33, 0, 1.33])
    for (const out of [-0.3, 0.3]) f.box(darkSteel, [u, 0.43, out], [0.03, 0.43, 0.03], 0.004);
  f.box(darkSteel, [0, 0.22, 0], [1.34, 0.012, 0.3], 0.003);
  f.box(paintGrey, [-0.67, 0.64, 0.02], [0.58, 0.21, 0.32], 0.006);
  for (let i = 0; i < 3; i++) {
    f.box(paintRed, [-0.67, 0.5 + i * 0.14, 0.346], [0.56, 0.064, 0.006], 0.003);
    f.box(chrome, [-0.67, 0.52 + i * 0.14, 0.366], [0.22, 0.008, 0.01], 0.003);
  }
  // Vice at the right end.
  f.box(paintBlue, [1.15, 0.95, 0.22], [0.09, 0.03, 0.12], 0.01);
  for (const out of [0.26, 0.37]) f.box(paintBlue, [1.15, 1.03, out], [0.09, 0.055, 0.028], 0.008);
  f.pipe(
    chrome,
    [
      [1.15, 1, 0.38],
      [1.15, 1, 0.47],
    ],
    0.018,
  );
  f.pipe(
    chrome,
    [
      [1.08, 1, 0.47],
      [1.22, 1, 0.47],
    ],
    0.008,
  );
  // Tool wall: a board, pegs, tools, and two outlines where tools used to be.
  const w = piece(r, [7.2, 0, -13.98], 0);
  w.box(r.m.perforated, [0, 1.65, 0.02], [1.35, 0.6, 0.012], 0.004);
  const rand = random(12);
  for (let i = 0; i < 11; i++) {
    const u = -1.2 + i * 0.235;
    if (i === 3 || i === 8) {
      for (const [du, dy, hu, hy] of [
        [0, 0.2, 0.06, 0.004],
        [-0.02, -0.02, 0.004, 0.2],
        [0.02, -0.02, 0.004, 0.2],
      ] as const)
        w.box(plasticBlack, [u + du, 1.75 + dy, 0.035], [hu, hy, 0.001], 0);
      continue;
    }
    const long = 0.14 + rand() * 0.2;
    const y = 2.05 - rand() * 0.1;
    w.pipe(
      steel,
      [
        [u, y + 0.03, 0.03],
        [u, y + 0.03, 0.08],
      ],
      0.007,
      5,
    );
    const grip = [rubber, paintRed, paintYellow, paintBlue][i % 4]!;
    w.box(grip, [u, y - 0.06, 0.06], [0.019, 0.07, 0.015], 0.008);
    w.box(steel, [u, y - 0.13 - long / 2, 0.06], [0.009, long / 2, 0.008], 0.003);
    if (i % 3 === 0) w.box(steel, [u, y - 0.13 - long, 0.06], [0.05, 0.028, 0.012], 0.006);
    if (i % 3 === 1) w.pipe(chrome, ring([u, y - 0.15 - long, 0.06], 0.028, 0, 1), 0.008, 5);
  }
  for (const [u, radius] of [
    [-0.95, 0.15],
    [-0.5, 0.11],
  ] as const)
    for (let k = 0; k < 3; k++)
      w.pipe(
        k ? rubber : paintYellow,
        ring([u + k * 0.008, 1.3, 0.06 + k * 0.012], radius, 0, 1),
        0.01,
        5,
      );
  // Toolbox and a stool, pushed back crooked.
  f.box(paintRed, [-0.1, 0.34, 0.05], [0.26, 0.1, 0.13], 0.02);
  f.pipe(
    steel,
    [
      [-0.25, 0.44, 0.05],
      [-0.22, 0.5, 0.05],
      [0.02, 0.5, 0.05],
      [0.05, 0.44, 0.05],
    ],
    0.01,
  );
  const s = piece(r, [6.6, 0, -12.45], 0.4);
  for (const u of [-0.14, 0.14])
    for (const out of [-0.14, 0.14])
      s.pipe(
        darkSteel,
        [
          [u * 1.25, 0, out * 1.25],
          [u * 0.7, 0.62, out * 0.7],
        ],
        0.014,
      );
  s.lathe(
    oak,
    [0, 0, 0],
    [
      [0.62, 0.001],
      [0.62, 0.16],
      [0.66, 0.17],
      [0.668, 0.001],
    ],
    20,
  );
}

function structure(r: RoomKit): void {
  const { paintGrey, paintYellow, paintBlack, darkSteel, perforated, steel } = r.m;
  for (const [x, z] of COLUMNS) {
    for (const s of [-1, 1])
      r.slab(paintGrey, [x - 0.11, 0, z + s * 0.11 - 0.012], [x + 0.11, 3.7, z + s * 0.11 + 0.012]);
    r.slab(paintGrey, [x - 0.008, 0, z - 0.097], [x + 0.008, 3.7, z + 0.097], 0);
    r.slab(darkSteel, [x - 0.17, 0, z - 0.17], [x + 0.17, 0.02, z + 0.17]);
    for (const s of [-1, 1])
      for (const e of [-1, 1])
        r.slab(
          steel,
          [x + s * 0.13 - 0.015, 0.02, z + e * 0.14 - 0.015],
          [x + s * 0.13 + 0.015, 0.045, z + e * 0.14 + 0.015],
        );
    for (let i = 0; i < 6; i++)
      r.slab(
        i % 2 ? paintBlack : paintYellow,
        [x - 0.115, 0.05 + i * 0.16, z - 0.125],
        [x + 0.115, 0.21 + i * 0.16, z + 0.125],
        0.002,
      );
  }
  // Grated cable and drain trenches with hazard edges.
  for (const z of [-11.95, -4.95]) {
    r.slab(paintBlack, [-3, 0.001, z - 0.22], [5.8, 0.004, z + 0.22], 0, false);
    for (let x = -2.96; x < 5.8; x += 0.07)
      r.slab(darkSteel, [x, 0.005, z - 0.22], [x + 0.018, 0.016, z + 0.22], 0, false);
    for (const s of [-1, 1])
      for (let x = -3; x < 5.7; x += 0.4) {
        r.slab(
          paintYellow,
          [x, 0.001, z + s * 0.27 - 0.03],
          [x + 0.2, 0.006, z + s * 0.27 + 0.03],
          0,
          false,
        );
        r.slab(
          paintBlack,
          [x + 0.2, 0.001, z + s * 0.27 - 0.03],
          [x + 0.4, 0.006, z + s * 0.27 + 0.03],
          0,
          false,
        );
      }
  }
  // Marking round the machines' floor and in front of the skid.
  for (const [x0, z0, x1, z1] of [
    [-3.15, -11.2, -3.08, -5.85],
    [-3.15, -5.92, 6.15, -5.85],
    [6.08, -8.9, 6.15, -5.85],
    [-7.35, -12.2, -4.5, -12.13],
    [-4.57, -13.9, -4.5, -12.13],
  ] as const)
    r.slab(paintYellow, [x0, 0.001, z0], [x1, 0.005, z1], 0, false);
  // A grating step left over from the old mezzanine.
  r.slab(perforated, [-7.35, 0.1, -11.3], [-6.7, 0.13, -9.9], 0.004);
  r.slab(paintYellow, [-6.7, 0.075, -11.3], [-6.66, 0.135, -9.9], 0.003);
  for (const z of [-11.25, -10.6, -9.95])
    r.slab(darkSteel, [-7.35, 0, z - 0.03], [-6.72, 0.1, z + 0.03]);
}

/** What accumulates: a cable drum, gas bottles, offcuts of pipe, a control cabinet left open. */
function stores(r: RoomKit): void {
  const {
    oak,
    darkSteel,
    cableBlack,
    paintBlue,
    paintRed,
    paintGrey,
    paintYellow,
    steel,
    copper,
    duct,
    chrome,
  } = r.m;
  // The drum lies on its flanges, a loose end wandering off.
  const d = piece(r, [-4.7, 0, -5.7], 0.3);
  for (const u of [-0.3, 0.3])
    d.pipe(
      oak,
      [
        [u - 0.03, 0.52, 0],
        [u + 0.03, 0.52, 0],
      ],
      0.52,
      24,
    );
  for (const u of [-0.335, 0.335])
    d.pipe(
      darkSteel,
      [
        [u - 0.004, 0.52, 0],
        [u + 0.004, 0.52, 0],
      ],
      0.09,
      12,
    );
  d.pipe(
    cableBlack,
    [
      [-0.27, 0.52, 0],
      [0.27, 0.52, 0],
    ],
    0.33,
    24,
  );
  for (let u = -0.24; u < 0.26; u += 0.048)
    d.pipe(cableBlack, ring([u, 0.52, 0], 0.332, 2, 1), 0.022, 5);
  d.pipe(
    cableBlack,
    [
      [0.1, 0.22, 0.2],
      [0.2, 0.03, 0.55],
      [0.7, 0.022, 0.6],
      [1.1, 0.022, 0.2],
    ],
    0.022,
    6,
  );
  // Gas bottles, chained.
  for (const [i, colour] of [paintBlue, paintRed, paintGrey].entries()) {
    const g = piece(r, [8.75, 0, -10.95 - i * 0.27], 0);
    g.lathe(
      colour,
      [0, 0, 0],
      [
        [0, 0.001],
        [0.005, 0.115],
        [1.15, 0.115],
        [1.24, 0.08],
        [1.28, 0.03],
      ],
      18,
    );
    g.lathe(
      chrome,
      [0, 0, 0],
      [
        [1.28, 0.03],
        [1.36, 0.03],
        [1.36, 0.001],
      ],
      10,
    );
  }
  r.mesh(darkSteel).pipe(
    [
      [9, 0.85, -10.72],
      [8.61, 0.85, -10.82],
      [8.61, 0.83, -11.62],
      [9, 0.85, -11.72],
    ],
    0.008,
    5,
  );
  // Offcuts on a rack on the west wall.
  for (const y of [0.55, 1.05, 1.55]) {
    for (const z of [-11.2, -9.9])
      r.slab(darkSteel, [-7.4, y - 0.04, z - 0.025], [-7.02, y, z + 0.025]);
    for (let i = 0; i < 4; i++) {
      const [material, radius] = [
        [copper, 0.025],
        [duct, 0.05],
        [steel, 0.018],
        [copper, 0.035],
      ][(i + Math.round(y * 2)) % 4] as [MaterialId, number];
      r.mesh(material).pipe(
        [
          [-7.33 + i * 0.085, y + radius, -11.5 + i * 0.09],
          [-7.33 + i * 0.085, y + radius, -9.6 - i * 0.13],
        ],
        radius,
        10,
      );
    }
  }
  // Control cabinet on the back wall, its door open.
  const c = piece(r, [0.1, 0, -14], 0);
  c.box(paintGrey, [0, 1.35, 0.07], [0.42, 0.55, 0.07], 0.012);
  c.box(darkSteel, [0, 1.35, 0.143], [0.38, 0.51, 0.003], 0);
  for (const y of [1.6, 1.35, 1.1]) {
    c.box(steel, [0, y, 0.15], [0.36, 0.018, 0.005], 0.002);
    for (let u = -0.3; u < 0.31; u += 0.075)
      c.box(
        u > 0.1 && y < 1.2 ? paintYellow : r.m.plasticWhite,
        [u, y, 0.17],
        [0.031, 0.06, 0.016],
        0.006,
      );
  }
  for (const [i, colour] of [
    r.m.cableBlue,
    r.m.cableYellow,
    r.m.cableOrange,
    cableBlack,
    r.m.cableBlue,
  ].entries())
    c.pipe(
      colour,
      [
        [-0.28 + i * 0.12, 1.54, 0.19],
        [-0.2 + i * 0.1, 1.45, 0.25 + i * 0.01],
        [-0.1 + i * 0.07, 1.17, 0.19],
      ],
      0.007,
      5,
    );
  c.box(paintGrey, [-0.47, 1.35, 0.52], [0.012, 0.55, 0.38], 0.008);
  r.glow([3.5, 1.4, 0.05]).box(c.p(0.3, 1.8, 0.147), [0.016, 0.016, 0.003]);
  c.pipe(
    duct,
    [
      [0, 1.9, 0.08],
      [0, 2.55, 0.08],
    ],
    0.035,
    10,
  );
}

export const platform: Design = {
  solids: [
    solid(-7.3, 0, -13.75, -4.55, 1.9, -12.35),
    solid(-4.65, 0, -12.4, -4.25, 0.35, -12),
    solid(5.75, 0, -14, 8.65, 0.95, -13.15),
    solid(6.4, 0, -12.65, 6.8, 0.65, -12.25),
    solid(2.2, 0, -14, 2.6, 3.2, -13.55),
    solid(-7.4, 0, -13.05, -7.05, 3.45, -12.2),
    solid(-7.4, 0, -5.55, -7.05, 3.45, -4.05),
    solid(-5.35, 0, -6.25, -4.05, 1.05, -5.15),
    solid(8.6, 0, -11.65, 9, 1.4, -10.8),
    solid(-7.4, 0, -11.55, -7.02, 1.65, -9.55),
    solid(-0.4, 0, -14, 0.55, 1.9, -13.6),
    ...COLUMNS.map(([x, z]) => solid(x - 0.14, 0, z - 0.14, x + 0.14, 3.7, z + 0.14)),
  ],
  build(r) {
    neon(r, "IT IS ALWAYS DNS", [-7.37, 2.72, -8.2], "+x", 0.5, [0.15, 0.75, 1]);
    piping(r);
    skid(r);
    bench(r);
    structure(r);
    stores(r);
    extinguisher(r, [-2, 0, -2.3], Math.PI);
    extinguisher(r, [9, 0, -10.2], -Math.PI / 2);
    pendant(r, [7.2, 2.15, -13.3], 3.7, 0.19, r.m.paintGreen, {
      tint: [1, 0.72, 0.45],
      strength: 0.6,
      duty: Duty.always,
    });
    pendant(r, [-5.6, 2.45, -12.5], 3.7, 0.19, r.m.paintYellow, {
      tint: [1, 0.72, 0.45],
      strength: 0.5,
    });
  },
};
