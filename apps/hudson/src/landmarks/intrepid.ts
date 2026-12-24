/**
 * The Intrepid at Pier 86, an aircraft carrier of 1943 that is now a museum: 266 m of grey hull with a flared bow, the flight deck
 * wider than the hull and angled to port, the island to starboard, old aircraft on deck and a white pavilion at the stern. The bow is
 * the front and points at the city.
 */
import { type Kit, type Model, STAND } from "./kit/model";
import { area, type P2, rect, type Shape, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

const DECK = 17.2;
/** The flight deck as the map has the ship, starboard +x, bow -z. */
const EDGE: readonly P2[] = [
  [-9, 138],
  [-20, 80],
  [-28, 25],
  [-30, 4],
  [-29, -21],
  [-17, -25],
  [-16, -62],
  [-17, -127],
  [-10, -137],
  [9, -137],
  [16, -127],
  [15, -97],
  [20, -91],
  [17, -74],
  [18, -20],
  [21, 15],
  [21, 41],
  [24, 63],
  [31, 63],
  [31, 80],
  [23, 80],
  [19, 101],
  [22, 117],
  [20, 138],
];
/** Stations from the stern to the bow: z, then half the width at the keel, the water, the knuckle and the deck. */
const HULL: readonly (readonly [number, number, number, number, number])[] = [
  [136, 7, 9, 12, 13],
  [115, 10, 13.5, 15, 16],
  [70, 13, 15.5, 16.5, 16.5],
  [0, 13.5, 16, 16.5, 16.5],
  [-60, 12, 14.5, 15.5, 15.5],
  [-90, 8, 11, 13, 14.5],
  [-112, 4, 6.5, 10, 13],
  [-122, 0.3, 2.6, 7, 11],
  [-129, 0.2, 0.3, 3.5, 8],
  [-135, 0.1, 0.1, 0.2, 3],
];
const LEVELS = [-3, 1.6, 9, 15.6] as const;

function hull(kit: Kit): void {
  for (const side of [-1, 1]) {
    const rows = LEVELS.map((y, i) =>
      HULL.map((s): V3 => [
        side * (s[i + 1] as number),
        y,
        s[0] - (s[0] < -100 ? (3 - i) * -1.2 : 0),
      ]),
    );
    const turned = (r: V3[]): V3[] => (side > 0 ? r : r.toReversed());
    kit.both("steelDark").grid(rows.slice(0, 2).map(turned));
    kit.both("steelGrey").grid(rows.slice(1).map(turned));
  }
  const stern = LEVELS.map((y, i) => [HULL[0]![i + 1] as number, y] as const);
  kit
    .both("steelGrey")
    .facing(
      [
        ...stern.map(([x, y]): V3 => [x, y, 136]),
        ...stern.toReversed().map(([x, y]): V3 => [-x, y, 136]),
      ],
      [0, 0, 1],
    );
}

function deck(kit: Kit): void {
  kit.both("steelGrey").walls(EDGE, { from: 15.4, to: DECK - 0.1, top: false, bottom: true });
  kit.both("asphalt").flat(EDGE, DECK - 0.1);
  // Lines: along the deck and along the angled one.
  for (const [a, b, stuff] of [
    [[0, -132], [0, 90], "white"],
    [[-4, 88], [-22, -20], "white"],
    [[-14, 92], [-28, 8], "steelTan"],
    [[10, -130], [10, -40], "steelTan"],
  ] as const)
    kit.near(stuff).bar([a[0], DECK - 0.07, a[1]], [b[0], DECK - 0.07, b[1]], 0.5, 0.06);
  // Catwalk, rail and lamps around the deck.
  const turn = Math.sign(area(EDGE));
  EDGE.forEach((p, i) => {
    const q = EDGE[(i + 1) % EDGE.length]!;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ox, oz] = [((q[1] - p[1]) / long) * turn, (-(q[0] - p[0]) / long) * turn];
    const at = (k: number, y: number, out: number): V3 => [
      p[0] + (q[0] - p[0]) * k + ox * out,
      y,
      p[1] + (q[1] - p[1]) * k + oz * out,
    ];
    kit.near("steelDark").bar(at(0, 14.9, 0.5), at(1, 14.9, 0.5), 1, 0.3);
    kit.near("lineGrey").line([at(0, 16, 1), at(1, 16, 1)], 0.05);
    const n = Math.max(1, Math.round(long / 6));
    for (let j = 0; j < n; j++) {
      kit.near("lineGrey").line([at(j / n, 14.9, 1), at(j / n, 16, 1)], 0.05, 6);
      if (j % 2 === 0) kit.near("lineLampWarm").lamp(at(j / n, 15.6, 0.3), 0.2, 12);
    }
  });
  // The elevator's opening and the doors of the hangar.
  for (const [x, z, w] of [
    [16.4, 71, 17],
    [16.4, -8, 12],
    [-16.4, 8, 17],
    [-16.2, -44, 9],
    [16.3, 34, 7],
  ] as const)
    kit.near("black").box([x, 11.6, z], [0.4, 5, w]);
  for (const z of [-80, -66, -30, 22, 50, 96, 108])
    for (const s of [-1, 1])
      kit.near("black").box([s * (z < -70 ? 13.4 : z > 90 ? 15.4 : 16.45), 12, z], [0.3, 1.4, 2.6]);
}

function island(kit: Kit): void {
  const block = (x: number, z: number, w: number, d: number, from: number, to: number): void => {
    kit.both("steelGrey").walls(rect(x, z, w, d), { from, to, bottom: from > DECK });
  };
  block(14.5, -10, 8, 40, DECK - 0.2, 23);
  block(14.5, -11, 7.4, 33, 23, 27);
  block(13.8, -19, 10, 11, 27, 29.6);
  block(14.5, -13, 6.6, 24, 29.6, 32.4);
  // Bands of windows.
  for (const [y, x, z, w, d] of [
    [28.4, 13.8, -19, 10.2, 11.2],
    [31.1, 14.5, -13, 6.8, 24.2],
    [21, 14.5, -10, 8.2, 36],
    [25.2, 14.5, -11, 7.6, 30],
  ] as const)
    kit.near("warmWindow").walls(rect(x, z, w, d), { from: y, to: y + 0.9, top: false });
  // The funnel, raked, with its black cap.
  kit.both("steelGrey").walls(rect(14.5, 1, 6, 15), {
    from: 27,
    to: 37,
    into: rect(14.5, 3, 5, 12),
    top: false,
  });
  kit.both("steelDark").walls(rect(14.5, 3, 5.3, 12.4), {
    from: 37,
    to: 39.6,
    into: rect(14.5, 3.8, 4.6, 11),
  });
  // The mast on three legs, its platforms, yards and the frame of the old radar.
  for (const [x, z] of [
    [12, -13],
    [17, -13],
    [14.5, -7],
  ] as const)
    kit.near("steelDark").bar([x, 32, z], [14.5, 46, -12], 0.5);
  kit.both("steelDark").bar([14.5, 32.4, -12], [14.5, 56, -12], 0.8);
  kit.near("steelDark").box([14.5, 46, -12], [5, 0.4, 5]);
  for (const [y, w] of [
    [49, 16],
    [52.5, 9],
  ] as const) {
    kit.near("steelDark").bar([14.5 - w / 2, y, -12], [14.5 + w / 2, y, -12], 0.25);
    for (const s of [-1, 1])
      kit.near("lineDark").line(
        [
          [14.5 + (s * w) / 2, y, -12],
          [14.5, 55.5, -12],
        ],
        0.06,
      );
  }
  for (let i = 0; i <= 4; i++) {
    const y = 40.5 + i * 1.1;
    kit.near("lineGrey").line(
      [
        [9.5, y, -23],
        [19.5, y, -23],
      ],
      0.1,
    );
    kit.near("lineGrey").line(
      [
        [9.5 + i * 2.5, 40.5, -23],
        [9.5 + i * 2.5, 44.9, -23],
      ],
      0.1,
    );
  }
  kit.near("steelDark").bar([14.5, 32, -23], [14.5, 42, -23], 0.6);
  kit.near("lineDark").line(
    [
      [14.5, 39, 8],
      [14.5, 48, 8],
    ],
    0.15,
  );
  kit.both("lineLampRed").lamp([14.5, 56.4, -12], 0.4);
  kit.solid([14.5, DECK, -10], [14.5, 32.4, -10], 9, 40);
  kit.solid([14.5, 32, 2], [14.5, 39.6, 2], 6, 14);
  kit.solid([14.5, 32, -12], [14.5, 56, -12], 1.5);
}

interface Craft {
  stuff: StuffName;
  long: number;
  span: number;
  /** Metres the wing tips lie behind the roots. */
  sweep: number;
  chord: number;
  rotor?: boolean;
}
const JET: Craft = { stuff: "steelPale", long: 15, span: 11, sweep: 4, chord: 3.6 };
const PROP: Craft = { stuff: "steelBlue", long: 10, span: 13, sweep: 0.4, chord: 2.4 };
const DELTA: Craft = { stuff: "white", long: 18, span: 10, sweep: 9, chord: 9.6 };
const LINER: Craft = { stuff: "white", long: 17, span: 17, sweep: 2.4, chord: 2.6 };
const TRAINER: Craft = { stuff: "red", long: 9, span: 10, sweep: 0, chord: 2 };
const COPTER: Craft = { stuff: "steelTan", long: 11, span: 14, sweep: 0, chord: 0.5, rotor: true };

/** A body round its axis along z: rows of [z, radius, height of the middle]. */
function body(shape: Shape, rows: readonly (readonly [number, number, number])[]): void {
  shape.grid(
    rows.map(([z, r, y]) =>
      Array.from({ length: 9 }, (_, i): V3 => {
        const a = (i / 8) * Math.PI * 2;
        return [Math.cos(a) * r, y + Math.sin(a) * r, z];
      }),
    ),
  );
}

/** Stands on the deck at (x, z), nose turned `yaw` radians from the bow. */
function aircraft(kit: Kit, c: Craft, x: number, z: number, yaw: number): void {
  const h = c.long / 2;
  const r = c.rotor ? 1.3 : c.long / 16;
  const y = DECK + r + 0.9;
  const near = kit.near(c.stuff).place([x, 0, z], yaw);
  const dark = kit.near("steelDark").place([x, 0, z], yaw);
  const glass = kit.near("glass").place([x, 0, z], yaw);
  body(near, [
    [-h, 0.05, y],
    [-h * 0.75, r * 0.75, y],
    [-h * 0.35, r, y],
    [h * 0.25, r * 0.95, y],
    [h * 0.95, r * (c.rotor ? 0.2 : 0.35), y + r * 0.5],
    [h, 0.02, y + r * 0.5],
  ]);
  body(glass, [
    [-h * 0.62, 0.02, y + r * 0.6],
    [-h * 0.42, r * 0.55, y + r * 0.72],
    [-h * 0.18, 0.02, y + r * 0.85],
  ]);
  const wing = (at: number, span: number, sweep: number, chord: number, high: number): void => {
    const s = span / 2;
    near.walls(
      [
        [0, at - chord / 2],
        [s, at - chord / 2 + sweep],
        [s, at - chord / 2 + sweep + chord * 0.3],
        [0, at + chord / 2],
        [-s, at - chord / 2 + sweep + chord * 0.3],
        [-s, at - chord / 2 + sweep],
      ],
      { from: high, to: high + 0.22, bottom: true },
    );
  };
  if (c.rotor) {
    dark.bar([0, y + r, -1], [0, y + r + 0.9, -1], 0.5);
    for (const [dx, dz] of [
      [1, 0.4],
      [-0.4, 1],
    ] as const) {
      const k = c.span / 2 / Math.hypot(dx, dz);
      dark.bar(
        [-dx * k, y + r + 0.95, -1 - dz * k],
        [dx * k, y + r + 0.95, -1 + dz * k],
        0.45,
        0.08,
      );
    }
    dark.bar([0.5, y - 0.6, h], [0.5, y + 2.4, h], 0.1, 0.3);
  } else {
    wing(-c.long * 0.04 + (c === DELTA ? 2 : 0), c.span, c.sweep, c.chord, y - r * 0.4);
    if (c !== DELTA) wing(h * 0.82, c.span * 0.4, c.sweep * 0.45, c.chord * 0.5, y + r * 0.45);
    near.plate(
      [
        [h * 0.45, y + r * 0.5],
        [h * 0.98, y + r * 0.5],
        [h * 1.04, y + r + c.long * 0.17],
        [h * 0.82, y + r + c.long * 0.17],
      ],
      [],
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      0.18,
    );
    if (c === PROP || c === TRAINER) {
      dark.bar([-1.5, y, -h - 0.1], [1.5, y, -h - 0.1], 0.1, 0.22);
    }
  }
  for (const [dx, dz] of [
    [0, -h * 0.6],
    [-1.6, h * 0.05],
    [1.6, h * 0.05],
  ] as const) {
    dark.bar([dx * 0.4, y - r * 0.6, dz], [dx, DECK + 0.3, dz], 0.18);
    dark.box([dx, DECK + 0.3, dz], [0.3, 0.6, 0.6]);
  }
  for (const s of [near, dark, glass]) s.place();
  const far = kit.far(c.stuff);
  far.bar(
    [x + Math.sin(yaw) * h, y, z + Math.cos(yaw) * h],
    [x - Math.sin(yaw) * h, y, z - Math.cos(yaw) * h],
    r * 2,
    r * 2,
  );
  far.bar(
    [x - (Math.cos(yaw) * c.span) / 2, y, z + (Math.sin(yaw) * c.span) / 2],
    [x + (Math.cos(yaw) * c.span) / 2, y, z - (Math.sin(yaw) * c.span) / 2],
    c.chord * 0.6,
    0.2,
  );
}

/** The hall over the old space glider: a long white vault with flat ends. */
function pavilion(kit: Kit): void {
  const [x, z0, z1] = [0, 90, 131];
  const profile: P2[] = [
    [-13.5, DECK - 0.1],
    [-13.5, DECK + 5],
    [-11, DECK + 8.6],
    [-6, DECK + 11],
    [0, DECK + 11.8],
    [6, DECK + 11],
    [11, DECK + 8.6],
    [13.5, DECK + 5],
    [13.5, DECK - 0.1],
  ];
  for (const level of ["near", "far"] as const) {
    const white = kit[level]("floodWhite");
    const p = level === "near" ? profile : [0, 1, 3, 5, 7, 8].map((i) => profile[i]!);
    white.grid([z1, z0].map((z) => p.map(([a, y]): V3 => [x + a, y, z])));
    white.facing(
      p.map(([a, y]): V3 => [x + a, y, z0]),
      [0, 0, -1],
    );
    white.facing(
      p.map(([a, y]): V3 => [x + a, y, z1]),
      [0, 0, 1],
    );
  }
  for (let z = z0 + 5.1; z < z1 - 2; z += 7.7)
    kit.near("lineGrey").line(
      profile.map(([a, y]): V3 => [a * 1.01, y + 0.12, z]),
      0.12,
    );
  kit.near("warmWindow").box([0, DECK + 2, z0 - 0.15], [9, 3.8, 0.2]);
}

export const intrepid: Model = {
  id: "intrepid",
  marks: [47],
  at: [-2600, 0, -3858],
  bearing: 119.6,
  build(kit) {
    hull(kit);
    deck(kit);
    island(kit);
    pavilion(kit);
    for (const [c, x, z, yaw] of [
      [JET, -5, -112, 0.5],
      [JET, 6, -90, -0.7],
      [PROP, -8, -72, 0.9],
      [PROP, 8, -55, -1.1],
      [COPTER, -7, -46, 0.3],
      [DELTA, -18, -6, 1.2],
      [TRAINER, -4, -20, -0.4],
      [JET, -16, 26, 0.8],
      [LINER, 7, 34, -1.3],
      [PROP, -10, 52, 1.5],
      [TRAINER, 11, 56, -0.9],
      [COPTER, 13, 78, 0.2],
    ] as const)
      aircraft(kit, c, x, z, yaw);
    kit.solid([0, DECK - 1.1, -132], [0, DECK - 1.1, 136], 34, 2, STAND);
  },
};
