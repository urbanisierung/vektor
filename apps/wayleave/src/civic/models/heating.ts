/** Warmth for the streets: a glass front with the boilers behind it, three chimneys, a tall flask of hot water, and a cat. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, turned } from "../kit/model";
import {
  bench,
  bush,
  circle,
  door,
  fence,
  figure,
  hedge,
  lampPost,
  pitched,
  railing,
  rect,
  ring,
} from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { archWindow, gallery } from "./power-parts";

/** The boiler hall: ends along x, front and back, eaves. */
const [X0, X1, Z0, Z1, EAVE] = [-21, 5, -7, 8, 11];
const MID = (X0 + X1) / 2;
const BOILERS = [-16.8, -10.6, -4.4];
const WHEEL: V3 = [1.6, 3.5, -4.9];
const STORE: V3 = [14.5, 0, 6];
const [STORE_R, STORE_HIGH] = [5, 21];
/** The three chimneys behind the hall: x, height. */
const CHIMNEYS = [
  [-16, 24],
  [-9, 29],
  [-2, 22],
] as const;
const CHIMNEY_Z = 14;

export const heatingPlant: Model = {
  item: "heating-plant",
  high: 31,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-6, -13, 34, 12) },
    { kind: "paved", ring: rect(17, -12, 13, 14) },
    { kind: "rail", ring: rect(12.5, 6, 20, 20) },
    { kind: "sand", ring: rect(-8, 14, 30, 11) },
  ],
  trees: [
    [-21, -16],
    [6, -17],
    [22, 17],
    [8, 17.5],
    [22.5, -3],
  ],
  build(kit) {
    hall(kit);
    machines(kit);
    chimneys(kit);
    store(kit);
    mains(kit);
    office(kit);
    cat(kit, [9.3, 1.62, -7.6]);
    yard(kit);
  },
  moving: [flywheel(), piston(), cowl()],
  smoke: [
    { at: [CHIMNEYS[0][0], CHIMNEYS[0][1] + 2.4, CHIMNEY_Z], kind: "steam", rate: 2, up: 2 },
    { at: [CHIMNEYS[1][0], CHIMNEYS[1][1] + 1, CHIMNEY_Z], kind: "steam", rate: 4, up: 3 },
    { at: [CHIMNEYS[2][0], CHIMNEYS[2][1] + 2, CHIMNEY_Z], kind: "steam", rate: 2, up: 2 },
  ],
  lamps: [
    { at: [-13, 8, -4], range: 16, color: [36, 22, 11] },
    { at: [-3, 8, -4], range: 16, color: [36, 22, 11] },
    { at: [12, 4, -13], range: 14, color: [28, 22, 14] },
  ],
};

/** A wall of four corners from the ground up, facing `out`. */
function wall(kit: Kit, stuff: StuffName, a: P2, b: P2, high: number, out: V3): void {
  for (const level of ["near", "far"] as const)
    kit[level](stuff).facing(
      [
        [a[0], 0, a[1]],
        [b[0], 0, b[1]],
        [b[0], high, b[1]],
        [a[0], high, a[1]],
      ],
      out,
    );
}

function hall(kit: Kit): void {
  const [w, d] = [X1 - X0, Z1 - Z0];
  const z = (Z0 + Z1) / 2;
  wall(kit, "brickPale", [X0, Z1], [X1, Z1], EAVE, [0, 0, 1]);
  wall(kit, "brickPale", [X0, Z0], [X0, Z1], EAVE, [-1, 0, 0]);
  wall(kit, "brickPale", [X1, Z0], [X1, Z1], EAVE, [1, 0, 0]);
  // Inside: white tiles, a floor, a ceiling.
  const inner = (points: readonly V3[], out: V3): void =>
    kit.near("plasterWhite").facing(points, out);
  inner(
    [
      [X0, 0, Z1 - 0.3],
      [X1, 0, Z1 - 0.3],
      [X1, EAVE, Z1 - 0.3],
      [X0, EAVE, Z1 - 0.3],
    ],
    [0, 0, -1],
  );
  for (const [x, s] of [
    [X0 + 0.3, 1],
    [X1 - 0.3, -1],
  ] as const)
    inner(
      [
        [x, 0, Z0],
        [x, 0, Z1],
        [x, EAVE, Z1],
        [x, EAVE, Z0],
      ],
      [s, 0, 0],
    );
  inner(
    [
      [X0, EAVE - 0.1, Z0],
      [X1, EAVE - 0.1, Z0],
      [X1, EAVE - 0.1, Z1],
      [X0, EAVE - 0.1, Z1],
    ],
    [0, -1, 0],
  );
  kit.near("concrete").flat(rect(MID, z, w, d), 0.12);
  kit.near("teal").box([MID, 0.7, Z1 - 0.34], [w - 0.6, 0.5, 0.06]);
  pitched(kit, [MID, z, w, d], {
    from: EAVE,
    high: 3.6,
    roof: "slate",
    wall: "brickPale",
    over: 0.5,
  });
  kit
    .both("teal")
    .walls(rect(MID, z, w + 0.2, d + 0.2), { from: EAVE - 0.9, to: EAVE - 0.3, top: false });
  kit.near("stone").walls(rect(MID, z, w + 0.5, d + 0.5), {
    from: EAVE - 0.3,
    to: EAVE,
    top: false,
    bottom: true,
  });
  // A lantern on the ridge.
  kit.near("copper").box([MID, EAVE + 3.7, z], [12, 1.1, 1.8]);
  kit.near("zinc").box([MID, EAVE + 4.35, z], [12.6, 0.2, 2.4]);
  for (let i = 0; i < 9; i++)
    kit.fine("glass").box([MID - 5.2 + i * 1.3, EAVE + 3.75, z - 0.92], [0.9, 0.6, 0.06]);
  // The front: brick piers with stone shoes, between them steel and clear glass.
  const bay = w / 6;
  for (let i = 0; i <= 6; i++) {
    const x = X0 + i * bay + (i === 0 ? 0.45 : i === 6 ? -0.45 : 0);
    kit.near("brickPale").box([x, EAVE / 2, Z0], [0.9, EAVE, 0.9], false);
    kit.far("brickPale").facing(
      [
        [x - 0.45, 0, Z0 - 0.2],
        [x + 0.45, 0, Z0 - 0.2],
        [x + 0.45, EAVE, Z0 - 0.2],
        [x - 0.45, EAVE, Z0 - 0.2],
      ],
      [0, 0, -1],
    );
    kit.near("stone").box([x, 0.6, Z0], [1.15, 1.2, 1.15], false);
    kit.near("teal").box([x, EAVE - 1.5, Z0 - 0.48], [0.7, 0.7, 0.1]);
    kit.near("stone").box([x, EAVE - 2.2, Z0], [1.1, 0.3, 1.1]);
  }
  kit.near("clear").facing(
    [
      [X0, 0.6, Z0],
      [X1, 0.6, Z0],
      [X1, EAVE - 0.9, Z0],
      [X0, EAVE - 0.9, Z0],
    ],
    [0, 0, -1],
  );
  kit.far("glassWarm").facing(
    [
      [X0, 0.6, Z0 - 0.1],
      [X1, 0.6, Z0 - 0.1],
      [X1, EAVE - 0.9, Z0 - 0.1],
      [X0, EAVE - 0.9, Z0 - 0.1],
    ],
    [0, 0, -1],
  );
  kit.near("stoneGrey").box([MID, 0.3, Z0], [w, 0.6, 0.5]);
  for (const y of [4.4, 7.6]) kit.near("steelDark").box([MID, y, Z0 - 0.04], [w, 0.14, 0.14]);
  for (let i = 0; i < 6; i++)
    for (const k of [1, 2])
      kit
        .near("steelDark")
        .box([X0 + (i + k / 3) * bay, EAVE / 2 - 0.2, Z0 - 0.02], [0.08, EAVE - 1.2, 0.1]);
  // Side windows of the old works, and back ones.
  for (const at of [-3.5, 0.5, 4.5]) {
    archWindow(kit, [X0, 2.4, at], 2.4, 6, Math.PI / 2, false);
    archWindow(kit, [X1, 4.6, at], 2.4, 4.4, -Math.PI / 2, false);
  }
  for (const at of [-19, -12.5, -5.5, 2]) archWindow(kit, [at, 2.6, Z1], 2.2, 5.6, Math.PI, false);
  // The way in, under a small roof.
  const x = X0 + 2.5 * bay;
  kit.near("zinc").box([x, 3.5, Z0 - 0.9], [3.4, 0.16, 1.8]);
  door(
    kit,
    { at: [x, 0, Z0 - 0.3] },
    { wide: 1.8, high: 2.6, steps: 2, trim: "steelDark", leaf: "teal" },
  );
  // Gutters' downpipes at the corners.
  for (const at of [X0 - 0.2, X1 + 0.2])
    kit.near("zinc").pipe(
      [
        [at, EAVE - 0.4, Z0 + 0.6],
        [at, 0.1, Z0 + 0.6],
      ],
      0.11,
      6,
    );
}

/** A boiler: a drum lying along z, its domed end with a door to the front. */
function boiler(kit: Kit, x: number): void {
  const [y, r] = [3.2, 2.1];
  const rows = (
    [
      [6, r],
      [-2.6, r],
      [-3.3, r * 0.85],
      [-3.7, r * 0.5],
      [-3.85, 0.02],
    ] as const
  ).map(([z, q]) =>
    Array.from({ length: 17 }, (_, i): V3 => {
      const a = (i / 16) * Math.PI * 2;
      return [x + Math.cos(a) * q, y - Math.sin(a) * q, z];
    }),
  );
  kit.near("steelRed").grid(rows);
  for (const z of [-2.4, 0.4, 3.2])
    kit.near("steelWhite").pipe(
      Array.from({ length: 13 }, (_, i): V3 => {
        const a = (i / 12) * Math.PI * 2;
        return [x + Math.cos(a) * (r + 0.04), y + Math.sin(a) * (r + 0.04), z];
      }),
      0.09,
      5,
    );
  // The fire door with its eye, two gauges, legs.
  const disc = (dx: number, dy: number, q: number, z: number, stuff: StuffName): void =>
    kit.near(stuff).facing(
      circle(x + dx, y + dy, q, 10).map(([a, b]): V3 => [a, b, z]),
      [0, 0, -1],
    );
  disc(0, -0.3, 0.85, -3.9, "steelDark");
  disc(0, -0.3, 0.36, -3.93, "fire");
  for (const dx of [-0.55, 0.55]) {
    disc(dx, 0.95, 0.34, -3.66, "chrome");
    disc(dx, 0.95, 0.26, -3.68, "white");
    kit.fine("black").bar([x + dx, y + 0.95, -3.7], [x + dx + 0.14, y + 1.1, -3.7], 0.04);
  }
  for (const dx of [-1.3, 1.3])
    kit.near("steelDark").box([x + dx, 0.75, -1], [0.5, 1.5, 3.6], false);
  // Up through the roof go its pipes: flow red, return blue.
  kit.near("red").pipe(
    [
      [x, y + r - 0.1, -1.6],
      [x, 8.4, -1.6],
      [x + 1.6, 9.4, -1.6],
      [x + 2.4, 9.4, -1.6],
    ],
    0.42,
    8,
  );
  kit.near("blue").pipe(
    [
      [x + 3.1, 0.1, -3.4],
      [x + 3.1, 6.6, -3.4],
      [x + 2.2, 7.4, -2.4],
      [x + 0.9, 5, -1],
    ],
    0.3,
    8,
  );
  kit.fine("yellow").pipe(
    Array.from({ length: 11 }, (_, i): V3 => {
      const a = (i / 10) * Math.PI * 2;
      return [x + 3.1 + Math.cos(a) * 0.42, 2.2 + Math.sin(a) * 0.42, -3.85];
    }),
    0.05,
    5,
  );
}
function machines(kit: Kit): void {
  for (const x of BOILERS) boiler(kit, x);
  // The mains overhead, along the hall.
  kit.near("red").pipe(
    [
      [X0 + 1, 9.4, -1.6],
      [X1 - 0.4, 9.4, -1.6],
    ],
    0.42,
    8,
  );
  kit.near("blue").pipe(
    [
      [X0 + 1, 8.2, -4.6],
      [X1 - 0.4, 8.2, -4.6],
    ],
    0.34,
    8,
  );
  for (const x of BOILERS) kit.near("lampWarm").box([x + 3, 10.2, -4], [1.4, 0.2, 0.5]);
  // The pump's bed and the bearing of the wheel.
  const [x, y, z] = WHEEL;
  kit.near("concreteDark").box([x - 0.6, 0.45, z + 0.5], [4.8, 0.9, 1.6], false);
  for (const dz of [0.55])
    kit.near("steelGreen").bar([x, 0.8, z + dz], [x, y, z + dz], 0.5, 0.4, true);
  kit.near("steelGreen").pipe(
    [
      [x, y, z + 0.8],
      [x, y, z - 0.1],
    ],
    0.2,
    8,
  );
  kit.near("steelGreen").pipe(
    [
      [x - 3.1, 2, z - 0.05],
      [x - 1.7, 2, z - 0.05],
    ],
    0.5,
    10,
  );
  figure(kit, { at: [-13.6, 0.1, -5.2], yaw: 0.4 }, "blue", "blue");
  kit.fine("woodGrey").box([-7.4, 0.8, -5.6], [0.8, 1.4, 0.5]);
  kit.fine("white").box([-7.4, 1.6, -5.6], [0.3, 0.2, 0.3]);
}

function flywheel(): Moving {
  const [x, y, z] = WHEEL;
  const r = 2.2;
  return {
    build(kit) {
      const at = (i: number, n: number, q: number): V3 => {
        const a = (i / n) * Math.PI * 2;
        return [x + Math.cos(a) * q, y + Math.sin(a) * q, z];
      };
      kit.near("steelDark").pipe(
        Array.from({ length: 25 }, (_, i) => at(i, 24, r)),
        0.22,
        8,
      );
      kit.near("chrome").pipe(
        Array.from({ length: 25 }, (_, i) => at(i, 24, r - 0.28)),
        0.06,
        5,
      );
      for (let i = 0; i < 6; i++)
        kit.near("steelGreen").bar(at(i, 6, 0.2), at(i, 6, r - 0.1), 0.18, 0.18);
      kit.near("gold").pipe(
        [
          [x, y, z - 0.25],
          [x, y, z + 0.1],
        ],
        0.38,
        10,
      );
      kit.near("chrome").pipe([at(0, 6, 1), [x + 1, y, z - 0.4]], 0.1, 6);
    },
    move(m, now) {
      turned(m, "z", now.time * 1.8 + now.seed * 6.28, [x, y, z]);
    },
  };
}
/** The rod that the crank pushes to and fro. */
function piston(): Moving {
  const [x, y, z] = WHEEL;
  return {
    build(kit) {
      kit.near("chrome").pipe(
        [
          [x - 2.3, 2, z - 0.05],
          [x - 0.6, 2, z - 0.05],
        ],
        0.14,
        8,
      );
      kit.near("bronze").box([x - 0.6, 2, z - 0.05], [0.4, 0.5, 0.4]);
      kit.near("chrome").bar([x - 0.6, 2, z - 0.3], [x + 0.6, y - 0.4, z - 0.3], 0.12, 0.12, true);
    },
    move(m, now) {
      turned(m, "y", 0, WHEEL);
      m[12] = Math.cos(now.time * 1.8 + now.seed * 6.28) * 0.6;
    },
  };
}

/** Three of them, each with its own hat. */
function chimneys(kit: Kit): void {
  for (const [i, [x, high]] of CHIMNEYS.entries()) {
    const at: V3 = [x, 0, CHIMNEY_Z];
    kit.near("brick").lathe(
      at,
      [
        [0, 1.9],
        [3, 1.9],
        [3.4, 1.45],
        [high, 1.1],
        [high, 0.8],
        [high - 2, 0.8],
      ],
      24,
    );
    kit.far("brick").lathe(
      at,
      [
        [0, 1.9],
        [3.4, 1.45],
        [high, 1.1],
        [high, 0.01],
      ],
      6,
    );
    for (const [y, q] of [
      [3, 1.82],
      [high - 3.5, 1.3],
    ] as const)
      kit.near("stone").lathe(
        at,
        [
          [y, q - 0.3],
          [y, q],
          [y + 0.45, q - 0.04],
          [y + 0.5, q - 0.36],
        ],
        24,
      );
    kit.near("teal").lathe(
      at,
      [
        [high - 2.8, 1.21],
        [high - 1.6, 1.18],
      ],
      24,
    );
    kit.far("teal").lathe(
      at,
      [
        [high - 2.8, 1.3],
        [high - 1.6, 1.27],
      ],
      6,
    );
    kit.near("black").flat(circle(x, CHIMNEY_Z, 0.8, 12), high - 1.6);
    // Its flue from the hall.
    kit.near("steel").box([x, 6, (Z1 + CHIMNEY_Z) / 2], [1.4, 1.4, CHIMNEY_Z - Z1 - 1]);
    kit.near("lineLampRed").lamp([x, high - 0.4, CHIMNEY_Z - 1.25], 0.18);
    if (i === 0) {
      // A pointed copper hat on four stilts.
      for (const [a, b] of circle(x, CHIMNEY_Z, 0.95, 4))
        kit.near("steelDark").box([a, high + 0.6, b], [0.12, 1.2, 0.12], false);
      kit.near("copper").lathe(
        at,
        [
          [high + 1.1, 1.65],
          [high + 1.35, 1.5],
          [high + 2.6, 0.12],
          [high + 3, 0.01],
        ],
        16,
      );
      kit.far("copper").lathe(
        at,
        [
          [high + 0.2, 1.3],
          [high + 2.6, 0.01],
        ],
        6,
      );
    }
    if (i === 1) {
      // A crown of corbels.
      kit.near("brick").lathe(
        at,
        [
          [high - 1.2, 1.12],
          [high - 0.4, 1.6],
          [high + 0.5, 1.6],
          [high + 0.5, 0.85],
          [high, 0.8],
        ],
        24,
      );
      kit.far("brick").lathe(
        at,
        [
          [high - 1.2, 1.1],
          [high + 0.5, 1.6],
          [high + 0.5, 0.01],
        ],
        6,
      );
      kit.near("stone").lathe(
        at,
        [
          [high + 0.5, 1.72],
          [high + 0.85, 1.72],
          [high + 0.85, 0.85],
        ],
        24,
      );
      for (const [a, b] of circle(x, CHIMNEY_Z, 1.55, 8))
        kit.near("stone").box([a, high + 1.15, b], [0.3, 0.6, 0.3]);
    }
  }
}
/** The third chimney's hat: a cowl that turns its back to the wind. */
function cowl(): Moving {
  const [x, high] = CHIMNEYS[2];
  const z = CHIMNEY_Z;
  return {
    build(kit) {
      kit.near("zinc").lathe(
        [x, high, z],
        [
          [0, 0.75],
          [0.8, 0.75],
        ],
        12,
      );
      kit.far("teal").box([x, high + 1.2, z], [1.4, 2, 1.4], false);
      kit.near("teal").pipe(
        [
          [x, high + 0.6, z],
          [x, high + 1.5, z],
          [x, high + 2, z + 0.4],
          [x, high + 2.1, z + 1.5],
        ],
        0.8,
        10,
      );
      kit.near("black").facing(
        circle(x, high + 2.1, 0.74, 10).map(([a, b]): V3 => [a, b, z + 1.48]),
        [0, 0, 1],
      );
      kit.near("teal").box([x, high + 2.3, z - 1.1], [0.08, 0.9, 1.3]);
      kit.near("steelDark").box([x, high + 2, z - 0.4], [0.08, 0.08, 1.2]);
    },
    move(m, now) {
      turned(m, "y", now.windTurn, [x, high, z]);
    },
  };
}

/** The heat store: a flask of hot water, lagged in white, with a stair wound round it. */
function store(kit: Kit): void {
  const [x, , z] = STORE;
  const [r, h] = [STORE_R, STORE_HIGH];
  kit.near("concrete").lathe(
    STORE,
    [
      [0, r + 0.35],
      [0.6, r + 0.35],
      [0.6, r],
    ],
    32,
  );
  kit.near("sheetWhite").lathe(
    STORE,
    [
      [0.6, r],
      [h, r],
    ],
    32,
  );
  kit.far("sheetWhite").lathe(
    STORE,
    [
      [0, r],
      [h, r],
    ],
    8,
  );
  for (const y of [5.6, 11, 16.4])
    kit.near("zinc").lathe(
      STORE,
      [
        [y, r],
        [y, r + 0.07],
        [y + 0.2, r + 0.07],
        [y + 0.2, r],
      ],
      32,
    );
  kit.near("teal").lathe(
    STORE,
    [
      [h - 2.4, r + 0.05],
      [h - 0.9, r + 0.05],
    ],
    32,
  );
  kit.far("teal").lathe(
    STORE,
    [
      [h - 2.4, r + 0.12],
      [h - 0.9, r + 0.12],
    ],
    8,
  );
  const lid: P2[] = [
    [h, r + 0.2],
    [h + 0.3, r + 0.2],
    [h + 1.2, r * 0.7],
    [h + 1.8, r * 0.3],
    [h + 1.95, 0.01],
  ];
  kit.near("zinc").lathe(STORE, lid, 32);
  kit.far("zinc").lathe(
    STORE,
    [
      [h, r + 0.2],
      [h + 1.9, 0.01],
    ],
    8,
  );
  // The vent on top.
  kit.near("steel").lathe(
    [x, h + 1.8, z],
    [
      [0, 0.4],
      [0.8, 0.4],
      [0.8, 0.7],
      [1.2, 0.01],
    ],
    10,
  );
  // The stair: from the front, once and a half around.
  const steps = 72;
  const at = (i: number, q: number, up = 0): V3 => {
    const a = -Math.PI / 2 - (i / steps) * Math.PI * 3;
    return [x + Math.cos(a) * q, (i / steps) * (h - 0.2) + 0.2 + up, z + Math.sin(a) * q];
  };
  for (let i = 0; i < steps; i++)
    kit.near("steelDark").bar(at(i + 0.5, r), at(i + 0.5, r + 1.15), 0.55, 0.08, true);
  const rail = Array.from({ length: steps / 2 + 1 }, (_, i) => at(i * 2, r + 1.12, 1.05));
  kit.near("lineGrey").line(rail, 0.045);
  kit.near("lineGrey").line(
    rail.map(([a, b, c]): V3 => [a, b - 1.05, c]),
    0.07,
  );
  for (let i = 0; i <= steps; i += 3)
    kit.fine("lineGrey").line([at(i, r + 1.12), at(i, r + 1.12, 1.05)], 0.03);
  gallery(kit, [x, h - 0.1, z], r, 1.2, 24);
  railing(kit, ring(circle(x, z, 1.4, 8), h + 1.75), 0.8, "lineGrey", 1);
  kit.near("lineLampRed").lamp([x, h + 3.3, z], 0.22);
}

/** The two mains from the store to the hall, lagged, and the low warm one along the yard that the cat knows. */
function mains(kit: Kit): void {
  for (const [y, z, stuff] of [
    [6.4, 4, "red"],
    [4.8, 2.4, "blue"],
  ] as const) {
    kit.near(stuff).pipe(
      [
        [X1, y, z],
        [STORE[0] - STORE_R + 0.3, y, z],
      ],
      0.55,
      10,
    );
    kit
      .far(stuff)
      .box([(X1 + STORE[0] - STORE_R) / 2, y, z], [STORE[0] - STORE_R - X1, 1, 1], false);
    for (const x of [6, 7.6, 9])
      kit.near("steelWhite").pipe(
        [
          [x, y, z],
          [x + 0.2, y, z],
        ],
        0.62,
        10,
      );
  }
  kit.near("steelDark").box([7.4, 3, 3.2], [0.3, 6, 0.3], false);
  for (const y of [4.1, 5.7]) kit.near("steelDark").box([7.4, y, 3.2], [0.3, 0.16, 2.6]);
  // Out of the hall, along the front, into the ground.
  kit.near("red").pipe(
    [
      [X1 - 0.2, 1.05, -5.6],
      [6.4, 1.05, -5.6],
      [7.2, 1.05, -7.6],
      [12, 1.05, -7.6],
      [12.7, 0.8, -7.6],
      [12.7, 0, -7.6],
    ],
    0.55,
    12,
  );
  for (const x of [8, 11]) kit.near("concrete").box([x, 0.3, -7.6], [0.5, 0.6, 1], false);
  for (const x of [7.7, 11.4])
    kit.near("steelWhite").pipe(
      [
        [x, 1.05, -7.6],
        [x + 0.22, 1.05, -7.6],
      ],
      0.61,
      12,
    );
}

/** Asleep, curled, where it is warmest. */
function cat(kit: Kit, [x, y, z]: V3): void {
  kit.near("orange").lathe(
    [x, y, z],
    [
      [0, 0.3],
      [0.12, 0.44],
      [0.3, 0.34],
      [0.4, 0.01],
    ],
    12,
  );
  kit.near("orange").lathe(
    [x + 0.38, y + 0.08, z - 0.16],
    [
      [0, 0.12],
      [0.1, 0.22],
      [0.26, 0.19],
      [0.36, 0.01],
    ],
    10,
  );
  for (const dx of [-0.1, 0.12])
    kit.fine("orange").facing(
      [
        [x + 0.38 + dx - 0.08, y + 0.39, z - 0.16],
        [x + 0.38 + dx + 0.08, y + 0.39, z - 0.16],
        [x + 0.38 + dx, y + 0.56, z - 0.16],
      ],
      [0, 0, -1],
    );
  for (const dx of [-0.08, 0.08])
    kit.fine("black").box([x + 0.38 + dx, y + 0.28, z - 0.38], [0.09, 0.02, 0.02]);
  kit.fine("white").box([x + 0.38, y + 0.18, z - 0.36], [0.14, 0.09, 0.04]);
  kit.near("orange").pipe(
    [
      [x - 0.34, y + 0.12, z],
      [x - 0.3, y + 0.08, z - 0.34],
      [x + 0.02, y + 0.07, z - 0.46],
      [x + 0.36, y + 0.06, z - 0.45],
    ],
    0.09,
    6,
  );
  // Stripes, and the poster of those who are still looking.
  for (const dx of [-0.16, 0.04]) kit.fine("rust").box([x + dx, y + 0.37, z], [0.08, 0.04, 0.4]);
  sign(kit.fine("sign"), "cat", [x + 0.6, 0.75, -10.2], 2, 0.5);
  kit.fine("woodGrey").box([x + 0.6, 0.35, -10.14], [0.1, 0.7, 0.08], false);
  kit.fine("woodGrey").box([x + 0.6, 0.75, -10.14], [2.1, 0.6, 0.05]);
}

/** The company's little house of 1897, in red brick. */
function office(kit: Kit): void {
  const [x, z, w, d] = [18.2, -13, 9, 7];
  kit.near("stone").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 0.8 });
  kit.near("brick").walls(rect(x, z, w, d), { from: 0.8, to: 6.4, top: false });
  kit.far("brick").walls(rect(x, z, w, d), { from: 0, to: 6.4, top: false });
  kit.near("stone").walls(rect(x, z, w + 0.35, d + 0.35), { from: 6, to: 6.4 });
  kit.near("teal").walls(rect(x, z, w + 0.14, d + 0.14), { from: 4, to: 4.45, top: false });
  pitched(kit, [x, z, w, d], { from: 6.4, high: 3, roof: "tiles", over: 0.4 });
  const front = z - d / 2;
  for (const dx of [-3, 3]) archWindow(kit, [x + dx, 1.3, front], 1.4, 2.4);
  for (const dx of [-3, 0, 3]) archWindow(kit, [x + dx, 4.75, front], 1, 1.2, 0, false);
  for (const dz of [-1.6, 1.6])
    for (const s of [-1, 1])
      archWindow(kit, [x + (s * w) / 2, 1.3, z + dz], 1.3, 2.4, (s * -Math.PI) / 2, false);
  for (const dx of [-2, 2]) archWindow(kit, [x + dx, 1.3, z + d / 2], 1.3, 2.4, Math.PI, false);
  door(kit, { at: [x, 0, front - 0.1] }, { wide: 1.4, high: 2.5, steps: 2, leaf: "teal" });
  sign(kit.near("sign"), "heat", [x, 3.62, front - 0.45], 3.6, 0.9);
  kit.near("brick").box([x + 3, 9, z], [0.8, 2.4, 0.8]);
  kit.near("stone").box([x + 3, 10.3, z], [1.05, 0.2, 1.05]);
}

function yard(kit: Kit): void {
  fence(
    kit,
    [
      [-12, 0, -19.4],
      [-23.4, 0, -19.4],
      [-23.4, 0, 19.4],
      [23.4, 0, 19.4],
      [23.4, 0, -19.4],
      [-5, 0, -19.4],
    ],
    1.5,
    "lineDark",
  );
  hedge(kit, [-22.5, -18.3], [-12.5, -18.3], 0.9);
  hedge(kit, [-4.5, -18.3], [4, -18.3], 0.9);
  for (const x of [-12, -5]) lampPost(kit, [x, 0, -16.5]);
  lampPost(kit, [13, 0, -17]);
  bench(kit, { at: [-15, 0, -12] });
  bench(kit, { at: [-1, 0, -12] });
  for (const x of [-18.5, 1.5]) bush(kit, [x, 0, -10.2], 0.8);
  // Logs for the hard winter, stacked in the back corner.
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 9 - row; i++) {
      const z = 10.6 + row * 0.3 + i * 0.62;
      const y = 0.32 + row * 0.53;
      kit.near("wood").pipe(
        [
          [-22.6, y, z],
          [-20, y, z],
        ],
        0.3,
        6,
      );
      for (const [x, s] of [
        [-20, 1],
        [-22.6, -1],
      ] as const)
        kit.fine("woodGrey").facing(
          circle(y, z, 0.28, 6).map(([a, b]): V3 => [x, a, b]),
          [s, 0, 0],
        );
    }
}
