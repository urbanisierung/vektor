/** The hall that keeps some of the noon for the evening: saw roof, white cabinets with fans, a very large cell at the door. */
import type { P2, V3 } from "@vektor/shell/shape";
import type { Kit, Model, Moving } from "../kit/model";
import {
  bench,
  bicycles,
  bush,
  circle,
  door,
  fence,
  figure,
  hedge,
  lampPost,
  rect,
} from "../kit/parts";
import { picture, sign } from "../kit/signs";
import { fanBlades, lattice, shroud, transformer, wire } from "./power-parts";

/** The hall: its ends along x, front and back, eaves, the rise of a tooth, how many. */
const [X0, X1, Z0, Z1, EAVE, RISE, TEETH] = [-18, 8, -4, 13, 6.4, 3.2, 4];
const TOOTH = (X1 - X0) / TEETH;
const DOOR_X = -5;
/** Cabinets outside, two rows of them; the first row's front ones have fans that one sees turn. */
const CABINETS: readonly (readonly [number, number])[] = [11.6, 16.6].flatMap((x) =>
  [-7, -2.6, 1.8, 6.2, 10.6].map((z) => [x, z] as const),
);
const TURNING = [0, 1, 5, 6];
const CABINET_TOP = 3.2;
/** The bar that tells the charge: left end, height, length. */
const BAR: V3 = [1.3, 3.4, Z0 - 0.3];
const LONG = 5.6;

export const batteryHall: Model = {
  item: "battery-hall",
  high: 14,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-2, -10, 18, 12) },
    { kind: "sand", ring: rect(-5, 4.5, 29, 19.6) },
    { kind: "rail", ring: rect(14.2, 2, 10.6, 24) },
    { kind: "rail", ring: rect(-15, -10.5, 8, 9.5) },
  ],
  trees: [
    [-17.5, 14.6],
    [-9, 14.5],
    [0, 14.6],
    [8, 14.5],
    [6.5, -13.5],
  ],
  build(kit) {
    hall(kit);
    for (const [i, [x, z]] of CABINETS.entries()) cabinet(kit, x, z, !TURNING.includes(i));
    cables(kit);
    yard(kit);
    cell(kit, [-10.4, 0, -8.6]);
    chargeBar(kit);
  },
  moving: [
    cover(),
    ...TURNING.map((i): Moving =>
      fanBlades([CABINETS[i]![0], CABINET_TOP, CABINETS[i]![1]], 1.05, 7, i),
    ),
  ],
  lamps: [
    { at: [-3, 4, -8], range: 16, color: [30, 22, 14] },
    { at: [14, 5, 1], range: 18, color: [20, 24, 28] },
  ],
};

function hall(kit: Kit): void {
  const [x, z, w, d] = [(X0 + X1) / 2, (Z0 + Z1) / 2, X1 - X0, Z1 - Z0];
  const out = rect(x, z, w, d);
  kit.near("concreteDark").walls(rect(x, z, w + 0.24, d + 0.24), { from: 0, to: 0.7 });
  kit.near("sheetWhite").walls(out, { from: 0.7, to: EAVE, top: false });
  kit.far("sheetWhite").walls(out, { from: 0, to: EAVE, top: false });
  kit
    .both("teal")
    .walls(rect(x, z, w + 0.14, d + 0.14), { from: EAVE - 0.75, to: EAVE - 0.15, top: false });
  kit.near("zinc").walls(rect(x, z, w + 0.3, d + 0.3), {
    from: EAVE - 0.15,
    to: EAVE + 0.1,
    top: false,
    bottom: true,
  });
  // The saw: the glass looks east, the long slope falls to the west and carries panels.
  for (let i = 0; i < TEETH; i++) {
    const [a, b] = [X0 + i * TOOTH, X0 + (i + 1) * TOOTH];
    const top = EAVE + RISE;
    kit.both("zinc").facing(
      [
        [a, EAVE, Z0 - 0.3],
        [b, top, Z0 - 0.3],
        [b, top, Z1 + 0.3],
        [a, EAVE, Z1 + 0.3],
      ],
      [-1, 2, 0],
    );
    kit.both("glassWarm").facing(
      [
        [b, EAVE, Z0],
        [b, top, Z0],
        [b, top, Z1],
        [b, EAVE, Z1],
      ],
      [1, 0, 0],
    );
    for (const [at, s] of [
      [Z0, -1],
      [Z1, 1],
    ] as const) {
      kit.both("sheetWhite").facing(
        [
          [a, EAVE, at],
          [b, EAVE, at],
          [b, top, at],
        ],
        [0, 0, s],
      );
      kit
        .near("teal")
        .bar([a, EAVE + 0.1, at + s * 0.2], [b, top + 0.05, at + s * 0.2], 0.3, 0.3, true);
    }
    // Posts in the glass, the cap on the ridge of the tooth.
    for (let k = 0; k <= 8; k++)
      kit.near("steelDark").box([b + 0.04, EAVE + RISE / 2, Z0 + (k * d) / 8], [0.1, RISE, 0.14]);
    kit.near("steelWhite").box([b - 0.05, top + 0.08, z], [0.45, 0.2, d + 0.7]);
    // Two rows of panels up the slope.
    for (const [from, to] of [
      [0.08, 0.48],
      [0.54, 0.94],
    ] as const)
      for (let k = 0; k < 3; k++) {
        const [near, far] = [Z0 + 0.5 + k * 5.4, Z0 + 0.5 + k * 5.4 + 5];
        const on = (t: number, at: number): V3 => [a + t * TOOTH, EAVE + t * RISE + 0.14, at];
        picture(kit.near("picture"), "solars", [
          on(to, far),
          on(from, far),
          on(from, near),
          on(to, near),
        ]);
      }
  }
  // Timber fins along the front and the back, windows between them.
  for (let at = X0 + 0.15; at < X1; at += 1.3)
    for (const [wall, s] of [
      [Z0, -1],
      [Z1, 1],
    ] as const) {
      if (s < 0 && at > DOOR_X - 3.2 && at < X1 - 0.4) continue;
      kit.near("wood").box([at, 3.1, wall + s * 0.14], [0.22, 4.9, 0.28], false);
    }
  for (const at of [-16, -12.1, -8.3])
    kit.near("glassWarm").box([at, 4.6, Z0 - 0.02], [2.4, 1.1, 0.08]);
  for (const at of [-14, -7, 0]) kit.near("glassWarm").box([at, 3.6, Z1 + 0.02], [3.2, 2.2, 0.08]);
  for (let i = 0; i < 4; i++) {
    const at = Z0 + 2.1 + i * 4.25;
    for (const [wall, s] of [
      [X0, -1],
      [X1, 1],
    ] as const) {
      kit.near("steel").box([wall + s * 0.12, EAVE / 2, at - 2], [0.24, EAVE, 0.4], false);
      kit.near("glassWarm").box([wall + s * 0.02, 3.6, at], [0.08, 2.2, 2.4]);
    }
  }
  // The teal door in its porch of glazed tiles.
  kit.near("teal").box([DOOR_X, 2.55, Z0 - 0.25], [5, 5.1, 0.5], false);
  kit.far("teal").box([DOOR_X, 2.55, Z0 - 0.2], [5, 5.1, 0.4], false);
  kit.near("zinc").box([DOOR_X, 5.22, Z0 - 0.75], [5.6, 0.22, 1.7]);
  door(
    kit,
    { at: [DOOR_X, 0, Z0 - 0.55] },
    { wide: 2.4, high: 3.1, steps: 2, trim: "steelWhite", leaf: "teal" },
  );
  kit.fine("glassWarm").box([DOOR_X, 4.25, Z0 - 0.52], [2.4, 0.55, 0.06]);
  sign(kit.fine("picture"), "bolt", [DOOR_X - 2, 3, Z0 - 0.52], 0.7, 0.7);
  // Vents on the back.
  for (const at of [-10.5, 4]) {
    kit.near("steelDark").box([at, 1.9, Z1 + 0.06], [1.6, 1.2, 0.1]);
    for (let i = 0; i < 5; i++)
      kit.fine("steel").box([at, 1.45 + i * 0.22, Z1 + 0.14], [1.5, 0.06, 0.08]);
  }
}

/** A white cabinet of cells, 3.6 by 2.8, with a fan on its roof. */
function cabinet(kit: Kit, x: number, z: number, still: boolean): void {
  kit.near("concrete").box([x, 0.15, z], [3.9, 0.3, 3.3], false);
  kit.near("sheetWhite").box([x, 1.7, z], [3.6, 2.8, 2.9], false);
  kit.far("sheetWhite").box([x, 1.6, z], [3.6, 3.2, 2.9], false);
  kit.near("white").box([x, 3.14, z], [3.75, 0.12, 3.05]);
  kit.near("teal").walls(rect(x, z, 3.66, 2.96), { from: 0.45, to: 0.75, top: false });
  // Doors to the road, with grilles and little lamps.
  for (const dx of [-0.9, 0.9]) {
    kit.near("white").box([x + dx, 1.85, z - 1.47], [1.6, 2.1, 0.06]);
    for (let i = 0; i < 4; i++)
      kit.fine("steelDark").box([x + dx, 1.05 + i * 0.16, z - 1.52], [1.1, 0.06, 0.04]);
    kit.fine("black").box([x + dx * 0.2, 1.9, z - 1.53], [0.07, 0.35, 0.05]);
  }
  kit.fine("lineLampGreen").lamp([x + 1.3, 2.65, z - 1.54], 0.07);
  shroud(kit, [x, CABINET_TOP, z], 1.1);
  if (!still) return;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + x;
    kit.fine("zinc").facing(
      [
        [x, CABINET_TOP + 0.25, z],
        [x + Math.cos(a) * 1, CABINET_TOP + 0.25, z + Math.sin(a) * 1],
        [x + Math.cos(a + 0.55) * 1, CABINET_TOP + 0.3, z + Math.sin(a + 0.55) * 1],
      ],
      [0, 1, 0],
    );
  }
}

/** Cable trays from the cabinets to the hall, on little legs. */
function cables(kit: Kit): void {
  for (const z of [-4.8, 4, 8.4]) {
    kit.near("steelDark").box([11.6, 2.4, z], [7.2, 0.18, 0.5]);
    kit.near("steelDark").box([9.1, 2.4, z], [2.3, 0.18, 0.5]);
    kit.fine("steelDark").box([8.9, 1.2, z], [0.14, 2.4, 0.14], false);
    for (const [dz, stuff] of [
      [-0.12, "black"],
      [0.12, "orange"],
    ] as const)
      kit.fine(stuff).box([11.6, 2.53, z + dz], [7.2, 0.09, 0.09]);
  }
}

/** The cell at the door: 6.5 m of a battery, plus up. */
function cell(kit: Kit, at: V3): void {
  const [x, , z] = at;
  kit.near("stone").lathe(
    at,
    [
      [0, 2],
      [0.5, 2],
      [0.55, 1.75],
      [0.9, 1.7],
      [0.92, 0.01],
    ],
    24,
  );
  kit.far("stone").lathe(
    at,
    [
      [0, 2],
      [0.9, 1.7],
      [0.9, 0.01],
    ],
    8,
  );
  const part = (
    stuff: "steelDark" | "rust" | "chrome" | "teal",
    profile: P2[],
    far = true,
  ): void => {
    kit.near(stuff).lathe(at, profile, 24);
    if (far) kit.far(stuff).lathe(at, profile, 6);
  };
  part(
    "chrome",
    [
      [0.9, 1.2],
      [1, 1.36],
      [1.2, 1.36],
    ],
    false,
  );
  part("teal", [
    [1.2, 1.36],
    [4.6, 1.36],
  ]);
  part("rust", [
    [4.6, 1.37],
    [6.6, 1.37],
  ]);
  part("chrome", [
    [6.6, 1.37],
    [6.8, 1.3],
    [6.85, 0.45],
    [7.3, 0.45],
    [7.38, 0.35],
    [7.38, 0.01],
  ]);
  // Its lettering: two great A, a plus and a minus, built of bars on the side to the road.
  const front = z - 1.4;
  const s = kit.near("white");
  for (const dx of [-0.42, 0.42]) {
    s.bar([x + dx - 0.34, 2.2, front], [x + dx, 3.8, front], 0.13, 0.13, true);
    s.bar([x + dx + 0.34, 2.2, front], [x + dx, 3.8, front], 0.13, 0.13, true);
    s.box([x + dx, 2.75, front], [0.36, 0.13, 0.1]);
  }
  kit.near("black").box([x, 5.6, front], [0.75, 0.2, 0.1]);
  kit.near("black").box([x, 5.6, front], [0.2, 0.75, 0.1]);
  kit.near("white").box([x, 1.6, front], [0.6, 0.14, 0.1]);
  // Somebody looks up at it, and a little rail keeps the curious off.
  figure(kit, { at: [x + 2.8, 0, z - 2], yaw: 0.9 }, "yellow", "blue");
  figure(kit, { at: [x + 3.4, 0, z - 1.6], yaw: 1 }, "red", "black");
  kit.fine("wood").box([x, 0.6, z - 2.15], [1.3, 0.5, 0.08]);
  kit.fine("gold").box([x, 0.6, z - 2.2], [1, 0.28, 0.04]);
}

/** Eight lamps in a dark frame beside the door; the moving cover hides those that are empty. */
function chargeBar(kit: Kit): void {
  const [x, y, z] = BAR;
  kit.near("steelDark").box([x + LONG / 2, y, z + 0.2], [LONG + 0.6, 1.5, 0.2]);
  kit.far("steelDark").box([x + LONG / 2, y, z + 0.2], [LONG + 0.6, 1.5, 0.2]);
  for (let i = 0; i < 8; i++) {
    const at = x + ((i + 0.5) * LONG) / 8;
    kit
      .near(i > 6 ? "red" : i > 4 ? "yellow" : "green")
      .box([at, y, z + 0.05], [LONG / 8 - 0.14, 0.85, 0.1]);
    kit.near("lineLampGreen").lamp([at, y - 0.55, z + 0.05], 0.09);
  }
  // The knob of a battery at its end.
  kit.near("steelDark").box([x - 0.45, y, z + 0.2], [0.3, 0.6, 0.2]);
  sign(kit.fine("sign"), "volts", [x + LONG / 2, y + 1.2, z + 0.24], 3, 0.75);
}
/** A dark shutter from the empty end: what it leaves open is the charge, in eighths. */
function cover(): Moving {
  const [x, y, z] = BAR;
  return {
    build(kit) {
      kit.near("black").box([x + LONG / 2, y, z - 0.03], [LONG, 0.95, 0.04]);
    },
    move(m, now) {
      const charge = Math.round((0.6 + 0.4 * Math.sin(now.time * 0.25 + now.seed * 6.28)) * 8) / 8;
      const s = Math.max(0.001, 1 - charge);
      m[0] = s;
      // Anchored at the low end: the road sees the charge grow from the left, red first.
      m[12] = x * (1 - s);
    },
  };
}

function yard(kit: Kit): void {
  // The transformer of the front corner in its cage, with a mast that takes the wires away.
  fence(
    kit,
    [
      [-19, 0, -15],
      [-13, 0, -15],
      [-13, 0, -6.6],
      [-19, 0, -6.6],
      [-19, 0, -15],
    ],
    2,
  );
  transformer(kit, [-16, 0, -12.2]);
  lattice(kit, [-16, 0, -8.2], 1.6, 13);
  kit.near("steelDark").box([-16, 12.6, -8.2], [3.2, 0.2, 0.2]);
  kit.far("steelDark").box([-16, 12.6, -8.2], [3.2, 0.3, 0.3]);
  for (const dx of [-1, 0, 1]) {
    wire(kit, [-16 + dx, 4.6, -12.5], [-16 + dx * 1.4, 12.6, -8.2], 0.2);
    wire(kit, [-16 + dx * 1.4, 12.6, -8.2], [-19.8, 11, -8 + dx], 0.3);
    wire(kit, [-16 + dx * 1.4, 12.6, -8.2], [-12 + dx * 0.6, 7, -4.2], 0.4);
  }
  sign(kit.fine("sign"), "volts", [-14.3, 1.3, -15.05], 2.2, 0.55);
  fence(
    kit,
    [
      [8, 0, -10.5],
      [19.4, 0, -10.5],
      [19.4, 0, 15.4],
      [-19.4, 0, 15.4],
      [-19.4, 0, -4],
    ],
    1.6,
    "lineGreen",
  );
  hedge(kit, [-11.5, -15], [-7, -15], 0.8);
  hedge(kit, [9, -12], [19, -12], 0.9);
  for (const x of [-7.6, -1]) lampPost(kit, [x, 0, -13.5]);
  bench(kit, { at: [1.5, 0, -12.5] });
  bicycles(kit, { at: [4.5, 0, -7.5] }, 5);
  for (const [x, z] of [
    [10.5, -14],
    [13.5, -14.2],
    [17, -14],
  ] as const)
    bush(kit, [x, 0, z], 0.95);
  // Bollards in front of the door.
  for (const [x, z] of circle(DOOR_X, -6.5, 4, 7, 0.45).filter(([, south]) => south < -7.5))
    kit.fine("teal").lathe(
      [x, 0, z],
      [
        [0, 0.13],
        [0.75, 0.11],
        [0.85, 0.01],
      ],
      8,
    );
}
