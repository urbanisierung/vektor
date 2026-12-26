/** Weather and stars. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, turned } from "../kit/model";
import {
  bench,
  circle,
  column,
  fence,
  figure,
  hedge,
  pitched,
  railing,
  rect,
  ring,
  stairs,
} from "../kit/parts";
import { picture, sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { pane } from "./care-parts";
import { ball } from "./leisure";
import { archWindow, lattice } from "./power-parts";

/** A lamp on a short post; nothing of it from far. */
function post(kit: Kit, [x, y, z]: V3, high = 2.8): void {
  kit.near("lineDark").line(
    [
      [x, y, z],
      [x, y + high, z],
    ],
    0.06,
    0,
    5,
  );
  kit.near("lampWarm").box([x, y + high + 0.15, z], [0.34, 0.3, 0.34]);
}
/** A sphere, seen from outside, from `low` (-1 the whole) up. */
const sphere = (r: number, y: number, rows: number, low = -1): P2[] =>
  Array.from({ length: rows + 1 }, (_, i): P2 => {
    const up = ((low + ((1 - low) * i) / rows) * Math.PI) / 2;
    return [y + Math.sin(up) * r, Math.max(0.02, Math.cos(up) * r)];
  });

// ---- The weather station ----

const RADAR: V3 = [5, 0, 4];
const WIND: V3 = [-7.5, 0, -2];
const WINCH: V3 = [-7.5, 0, 6.5];

function radar(kit: Kit): void {
  const [x, , z] = RADAR;
  kit.near("concrete").box([x, 0.2, z], [6, 0.4, 6], false);
  lattice(kit, [x, 0.4, z], 4.8, 12);
  for (let i = 0; i < 4; i++) {
    const [sx, sz] = [i < 2 ? -1 : 1, i % 2 ? -1 : 1];
    kit.far("lineGrey").line(
      [
        [x + sx * 2.4, 0.4, z + sz * 2.4],
        [x + sx * 1.2, 12.4, z + sz * 1.2],
      ],
      0.12,
    );
  }
  // Ladder up one side, a gallery under the ball.
  for (let y = 0.8; y < 12; y += 0.45) {
    const w = 2.4 - 1.2 * (y / 12);
    kit.fine("lineGrey").line(
      [
        [x - 0.3, y, z - w - 0.05],
        [x + 0.3, y, z - w - 0.05],
      ],
      0.02,
    );
  }
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 24 : 8;
    kit[level]("steelDark").box([x, 12.5, z], [4.4, 0.3, 4.4]);
    kit[level]("steelWhite").lathe(RADAR, sphere(3.3, 15.6, level === "near" ? 12 : 3, -0.75), n);
  }
  railing(kit, ring(rect(x, z, 4.3, 4.3), 12.65), 1.05, "lineGrey", 1.1);
  kit.near("teal").lathe(
    RADAR,
    [
      [14.9, 3.3],
      [15.35, 3.33],
    ],
    24,
  );
  kit.far("teal").lathe(
    RADAR,
    [
      [14.9, 3.36],
      [15.5, 3.38],
    ],
    8,
  );
  // The seams between the ball's panels.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    kit.fine("lineGrey").line(
      sphere(3.31, 15.6, 10, -0.75).map(([y, r]): V3 => [
        x + Math.cos(a) * r,
        y,
        z + Math.sin(a) * r,
      ]),
      0.025,
    );
  }
  kit.near("lineDark").line(
    [
      [x, 18.8, z],
      [x, 20.4, z],
    ],
    0.04,
  );
  kit.near("lineLampRed").lamp([x, 20.45, z], 0.18);
}

/** The observers' hut: white boards, a slate roof, and the door with what it takes to go out. */
function hut(kit: Kit): void {
  const [x, z, w, d] = [-1, 6.5, 6.4, 5] as const;
  const house = rect(x, z, w, d);
  kit.near("brick").walls(rect(x, z, w + 0.2, d + 0.2), { from: 0, to: 0.6 });
  kit.near("plasterWhite").walls(house, { from: 0.6, to: 3.5, top: false });
  kit.far("plasterWhite").walls(house, { from: 0, to: 3.5, top: false });
  for (const level of ["near", "far"] as const)
    kit[level]("teal").walls(rect(x, z, w + 0.1, d + 0.1), { from: 3, to: 3.35, top: false });
  pitched(kit, [x, z, w, d], { from: 3.5, high: 2, over: 0.45, roof: "slate", wall: "wood" });
  const f = z - d / 2;
  pane(kit, { at: [x + 1.6, 1.3, f] }, 1.3, 1.4);
  pane(kit, { at: [x + w / 2, 1.3, z], yaw: -Math.PI / 2 }, 1.6, 1.4);
  pane(kit, { at: [x, 1.3, z + d / 2], yaw: Math.PI }, 1.4, 1.4);
  kit.near("teal").box([x - 1.2, 1.25, f - 0.06], [1.2, 2.5, 0.1]);
  kit.near("stone").box([x - 1.2, 2.65, f - 0.2], [1.8, 0.16, 0.5]);
  kit.near("stoneGrey").box([x - 1.2, 0.1, f - 0.6], [2, 0.2, 1.1], false);
  kit.fine("bronze").box([x - 0.75, 1.2, f - 0.14], [0.08, 0.08, 0.08]);
  sign(kit.fine("sign"), "tomorrow", [x - 1.2, 2.05, f - 0.14], 1.1, 0.28);
  sign(kit.near("sign"), "weather", [x + 1.6, 3.05, f - 0.12], 2.4, 0.6);
  for (const s of [-1, 1])
    picture(kit.near("picture"), "solar", [
      [x + s * 0.2 + 1.1, 5.1, z - 0.9],
      [x + s * 0.2 + 1.1, 4.15, z - 2.1],
      [x + s * 0.2 - 0.1, 4.15, z - 2.1],
      [x + s * 0.2 - 0.1, 5.1, z - 0.9],
    ]);
  // A dish that listens to a satellite.
  kit.near("steelDark").box([x - 2, 5, z + 1], [0.12, 1.4, 0.12]);
  kit.near("white").lathe(
    [x - 2, 5.6, z + 1],
    [
      [0, 0.05],
      [0.15, 0.55],
      [0.4, 0.85],
      [0.38, 0.8],
      [0.14, 0.02],
    ],
    12,
  );
}

/** The umbrella by the door, open and drying. It was forecast to stay dry. */
function umbrella(kit: Kit): void {
  const [x, z] = [-3.6, 3.4];
  for (let i = 0; i < 8; i++) {
    const arc: P2 = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    const stuff: StuffName = i % 2 ? "red" : "yellow";
    kit.near(stuff).lathe(
      [x, 0, z],
      [
        [0.55, 0.75],
        [0.88, 0.45],
        [1.02, 0.02],
      ],
      1,
      arc,
    );
  }
  kit.fine("lineDark").line(
    [
      [x, 1.15, z],
      [x + 0.12, 0.2, z - 0.1],
      [x + 0.25, 0.14, z - 0.1],
      [x + 0.3, 0.26, z - 0.1],
    ],
    0.03,
  );
}

/** The other forecaster: a frog on its ladder in a preserving jar, on a stool by the door. */
function frog(kit: Kit): void {
  const [x, z] = [0.1, 3.2];
  kit.near("wood").box([x, 0.8, z], [0.9, 0.1, 0.9]);
  for (const [dx, dz] of [
    [-0.35, -0.35],
    [0.35, -0.35],
    [-0.35, 0.35],
    [0.35, 0.35],
  ] as const)
    kit.fine("wood").box([x + dx, 0.38, z + dz], [0.08, 0.76, 0.08], false);
  kit.near("clear").lathe(
    [x, 0.85, z],
    [
      [0, 0.38],
      [0.95, 0.4],
      [1.1, 0.3],
    ],
    12,
  );
  kit.near("zinc").lathe(
    [x, 1.95, z],
    [
      [0, 0.33],
      [0.14, 0.33],
      [0.15, 0.02],
    ],
    12,
  );
  kit.fine("water").flat(circle(x, z, 0.36, 10), 0.98);
  for (const dx of [-0.16, 0.16])
    kit.fine("wood").box([x + dx, 1.35, z + 0.08], [0.04, 0.95, 0.04], false);
  for (let y = 1.05; y < 1.8; y += 0.17)
    kit.fine("wood").box([x, y, z + 0.08], [0.32, 0.035, 0.035]);
  const g = kit.fine("green");
  ball(g, [x, 1.48, z - 0.02], [0.14, 0.12, 0.13], 8, 4);
  ball(g, [x, 1.62, z - 0.04], [0.13, 0.09, 0.1], 8, 4);
  for (const s of [-1, 1]) {
    ball(kit.fine("white"), [x + s * 0.07, 1.7, z - 0.1], [0.045, 0.045, 0.04], 6, 3);
    kit.fine("black").box([x + s * 0.07, 1.7, z - 0.142], [0.03, 0.03, 0.01]);
    g.bars(
      [
        [x + s * 0.1, 1.44, z],
        [x + s * 0.23, 1.5, z - 0.05],
        [x + s * 0.16, 1.34, z],
      ],
      0.05,
    );
  }
}

/** Instruments on the lawn: louvred box, rain gauge, sunshine ball, and a stone on a rope. */
function instruments(kit: Kit): void {
  // The louvred box: slats all round, on four legs, with a double lid.
  const [x, z] = [-5, -5.5];
  for (const [dx, dz] of [
    [-0.7, -0.5],
    [0.7, -0.5],
    [-0.7, 0.5],
    [0.7, 0.5],
  ] as const)
    kit.near("white").box([x + dx, 0.6, z + dz], [0.1, 1.2, 0.1], false);
  kit.near("black").box([x, 1.75, z], [1.4, 1, 1]);
  for (let i = 0; i < 6; i++) kit.near("white").box([x, 1.3 + i * 0.18, z], [1.6, 0.09, 1.2]);
  for (const dx of [-0.77, 0.77])
    for (const dz of [-0.57, 0.57]) kit.near("white").box([x + dx, 1.75, z + dz], [0.1, 1.1, 0.1]);
  kit.near("white").box([x, 2.45, z], [1.9, 0.14, 1.5]);
  kit.far("white").box([x, 1.9, z], [1.7, 1.3, 1.3]);
  // Rain gauge of copper with its brass rim.
  kit.near("copper").lathe(
    [1.3, 0, -4.5],
    [
      [0, 0.22],
      [0.7, 0.22],
      [0.95, 0.45],
      [1.15, 0.45],
      [1.05, 0.38],
    ],
    14,
  );
  kit.fine("gold").lathe(
    [1.3, 1.12, -4.5],
    [
      [0, 0.46],
      [0.05, 0.44],
    ],
    14,
  );
  // A glass ball that burns the sunshine into a card.
  kit.near("stoneGrey").box([4, 0.5, -5], [0.5, 1, 0.5], false);
  ball(kit.near("clear"), [4, 1.28, -5], [0.27, 0.27, 0.27], 12, 6);
  kit.fine("gold").box([4, 1.02, -5], [0.6, 0.08, 0.3]);
  // The weather stone: if it is wet, it rains.
  const [sx, sz] = [7.6, -5];
  for (const dx of [-0.8, 0.8]) kit.near("wood").bar([sx + dx, 0, sz], [sx, 2.1, sz], 0.12);
  kit.fine("lineDark").line(
    [
      [sx, 2.05, sz],
      [sx, 1.15, sz],
    ],
    0.025,
  );
  ball(kit.near("stoneGrey"), [sx, 0.95, sz], [0.3, 0.24, 0.26], 8, 4);
}

function weatherGrounds(kit: Kit): void {
  fence(
    kit,
    [
      [-2.6, 0, -11.4],
      [-11.4, 0, -11.4],
      [-11.4, 0, 11.4],
      [11.4, 0, 11.4],
      [11.4, 0, -11.4],
      [0.2, 0, -11.4],
    ],
    1.1,
    "lineGreen",
  );
  for (const x of [-2.6, 0.2]) {
    kit.near("brick").box([x, 0.75, -11.4], [0.5, 1.5, 0.5], false);
    kit.near("teal").box([x, 1.58, -11.4], [0.65, 0.16, 0.65]);
  }
  hedge(kit, [2, -10.6], [10.6, -10.6], 0.8);
  hedge(kit, [-10.6, -10.6], [-4.4, -10.6], 0.8);
  // The wind mast, guyed; cups and vane are its moving parts.
  const [x, , z] = WIND;
  kit.near("steelWhite").box([x, 4.5, z], [0.18, 9, 0.18], false);
  kit.far("steelWhite").box([x, 4.5, z], [0.25, 9, 0.25], false);
  kit.near("steelWhite").box([x, 7.6, z], [1.7, 0.1, 0.1]);
  kit.near("steelDark").box([x + 0.8, 7.85, z], [0.1, 0.5, 0.1]);
  for (const [dx, dz] of [
    [-2.5, -2],
    [2.5, -2],
    [0, 3],
  ] as const)
    kit.fine("lineGrey").line(
      [
        [x, 6.8, z],
        [x + dx, 0, z + dz],
      ],
      0.015,
    );
  // Winch of the balloon, a gas bottle, a bench for watching clouds.
  const [wx, , wz] = WINCH;
  kit.near("steelRed").box([wx, 0.35, wz], [1.1, 0.7, 0.8], false);
  kit.near("zinc").pipe(
    [
      [wx - 0.45, 0.85, wz],
      [wx + 0.45, 0.85, wz],
    ],
    0.3,
    10,
  );
  for (const dx of [1.1, 1.55])
    kit.near("steelOrange").lathe(
      [wx + dx, 0, wz + 0.3],
      [
        [0, 0.17],
        [1.3, 0.17],
        [1.5, 0.05],
      ],
      8,
    );
  bench(kit, { at: [8.2, 0, -0.5], yaw: Math.PI / 2 });
  figure(kit, { at: [-6.8, 0, -4], yaw: 2.4 }, "orange", "blue");
  post(kit, [-3, 0, -10]);
  post(kit, [0.6, 0, -10]);
}

const cups: Moving = {
  build(kit) {
    const [x, , z] = WIND;
    kit.near("steelDark").box([x, 9.15, z], [0.14, 0.5, 0.14]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      kit.near("steelDark").bar([x, 9.35, z], [x + dx * 0.95, 9.35, z + dz * 0.95], 0.06);
      ball(kit.near("red"), [x + dx * 1.05, 9.35, z + dz * 1.05], [0.24, 0.24, 0.24], 8, 4);
    }
  },
  move(m, now) {
    turned(m, "y", (now.time * (1.5 + now.wind * 0.5) + now.seed * 6) % 6.2832, WIND);
  },
};
const VANE: V3 = [WIND[0] + 0.8, 8.3, WIND[2]];
const vane: Moving = {
  build(kit) {
    const [x, y, z] = VANE;
    kit.near("steelDark").box([x, y, z], [0.07, 0.07, 1.5]);
    kit.near("teal").box([x, y + 0.08, z + 0.65], [0.05, 0.55, 0.55]);
    kit.near("gold").lathe(
      [x, y - 0.12, z - 0.8],
      [
        [0, 0.03],
        [0.12, 0.14],
        [0.24, 0.02],
      ],
      6,
    );
  },
  move: (m, now) => turned(m, "y", now.windTurn + 0.12 * Math.sin(now.time * 1.7), VANE),
};
const balloon: Moving = {
  build(kit) {
    const [x, , z] = WINCH;
    kit.near("lineDark").line(
      [
        [x, 0.9, z],
        [x + 0.3, 6, z - 0.1],
        [x + 0.9, 11.4, z - 0.3],
      ],
      0.02,
    );
    const top: V3 = [x + 0.9, 13, z - 0.3];
    for (const level of ["near", "far"] as const)
      ball(
        kit[level]("white"),
        top,
        [1.45, 1.6, 1.45],
        ...(level === "near" ? ([16, 8] as const) : ([6, 3] as const)),
      );
    kit.near("white").lathe(
      [top[0], 11.2, top[2]],
      [
        [0, 0.06],
        [0.3, 0.4],
      ],
      10,
    );
    kit.near("steelOrange").box([x + 0.75, 10.2, z - 0.25], [0.4, 0.45, 0.3]);
  },
  move(m, now) {
    const t = now.time * 0.7 + now.seed * 9;
    turned(m, "z", 0.06 * Math.sin(t) + 0.02 * Math.sin(t * 2.3), WINCH);
  },
};

export const weatherStation: Model = {
  item: "weather-station",
  high: 20.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-1.2, -5, 1.8, 14) },
    { kind: "paved", ring: rect(-1, 2.6, 7.5, 3) },
    { kind: "sand", ring: rect(5, 4, 7.6, 7.6) },
  ],
  trees: [
    [10, 9.6],
    [10, -8],
    [-10, -8.5],
  ],
  build(kit) {
    radar(kit);
    hut(kit);
    umbrella(kit);
    frog(kit);
    instruments(kit);
    weatherGrounds(kit);
  },
  moving: [cups, vane, balloon],
  lamps: [{ at: [-2, 3, 1.5], range: 10, color: [24, 18, 11] }],
};

// ---- The observatory ----

/** The great drum: its middle and radius, the top of its wall. */
const HUB: V3 = [-3, 0, 4];
const [R, WALL] = [8, 9.2];
/** Half the width of the slit, and the elevations between which it opens. */
const [SLIT, LOW] = [1.35, 0.12];
const CENTRE: V3 = [HUB[0], WALL + 0.3, HUB[2]];
const TERRACE = 1.2;

/** A point of a sphere about the dome's middle: `a` around from +x towards +z, `e` up. */
const on = (r: number, a: number, e: number): V3 => [
  CENTRE[0] + Math.cos(a) * Math.cos(e) * r,
  CENTRE[1] + Math.sin(e) * r,
  CENTRE[2] + Math.sin(a) * Math.cos(e) * r,
];
/** The dome's shell with its slit towards -z; `inward`: seen from inside. */
function shell(r: number, rows: number, sides: number, inward: boolean): V3[][] {
  const top = Math.acos(SLIT / r);
  return Array.from({ length: rows + 1 }, (_, k): V3[] => {
    const e = LOW + ((top - LOW) * k) / rows;
    const h = Math.asin(Math.min(1, SLIT / (r * Math.cos(e))));
    const row = Array.from({ length: sides + 1 }, (_p, i) =>
      on(r, -Math.PI / 2 + h + ((Math.PI * 2 - 2 * h) * i) / sides, e),
    );
    return inward ? row : row.toReversed();
  });
}
/** The band below the slit and the cap above it: whole circles. */
function rim(kit: Kit, level: "near" | "far", stuff: StuffName, r: number, sides: number): void {
  const top = Math.acos(SLIT / r);
  const round = (from: number, to: number, rows: number): P2[] =>
    Array.from({ length: rows + 1 }, (_, i): P2 => {
      const e = from + ((to - from) * i) / rows;
      return [Math.sin(e) * r, Math.max(0.02, Math.cos(e) * r)];
    });
  kit[level](stuff).lathe(CENTRE, round(0, LOW, 1), sides);
  kit[level](stuff).lathe(CENTRE, round(top, Math.PI / 2, 2), sides);
}

/** How the dome stands at this time. */
const turnOf = (time: number, seed: number): number => (time * 0.035 + seed * 6.28) % 6.2832;

const dome: Moving = {
  build(kit) {
    kit.near("copper").grid(shell(R, 10, 32, false));
    kit.near("black").grid(shell(R - 0.2, 6, 20, true));
    rim(kit, "near", "copper", R, 32);
    kit.far("copper").grid(shell(R, 3, 8, false));
    rim(kit, "far", "copper", R, 8);
    // The seams of the sheets, and the jambs of the slit.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.196;
      if (Math.abs(Math.sin(a) + 1) < 0.15) continue;
      kit.fine("lineTeal").line(
        Array.from({ length: 8 }, (_, k) => on(R + 0.04, a, (k / 7) * 1.3)),
        0.045,
      );
    }
    for (const s of [-1, 1])
      kit.near("zinc").bars(
        Array.from({ length: 9 }, (_, k): V3 => {
          const e = LOW + ((Math.acos(SLIT / R) - LOW) * k) / 8;
          const h = Math.asin(Math.min(1, SLIT / (R * Math.cos(e))));
          return on(R + 0.03, -Math.PI / 2 + s * h, e);
        }),
        0.24,
        0.3,
      );
    // The telescope on its fork, looking out of the slit.
    const pivot: V3 = [CENTRE[0], CENTRE[1] + 1.6, CENTRE[2]];
    const along = (l: number): V3 => [
      pivot[0],
      pivot[1] + Math.sin(0.82) * l,
      pivot[2] - Math.cos(0.82) * l,
    ];
    kit.near("steelDark").box([CENTRE[0], CENTRE[1] + 0.6, CENTRE[2]], [2.6, 1.2, 1.6]);
    for (const s of [-1.05, 1.05])
      kit.near("steelDark").box([CENTRE[0] + s, pivot[1], CENTRE[2]], [0.3, 1.8, 0.9]);
    kit.near("steelWhite").pipe([along(-2.6), along(6)], 0.72, 14);
    kit.near("bronze").pipe([along(5.6), along(6.3)], 0.85, 14);
    kit.near("bronze").pipe([along(1), along(1.5)], 0.82, 14);
    kit.near("black").pipe([along(-3.2), along(-2.6)], 0.3, 8);
  },
  move(m, now) {
    turned(m, "y", turnOf(now.time, now.seed), CENTRE);
  },
};

const SLIDE = new Float32Array(16);
const SPIN = new Float32Array(16);
/** The shutter rides up and over the top at dusk, and turns with the dome. */
const shutter: Moving = {
  build(kit) {
    const r = R + 0.14;
    const top = Math.acos(SLIT / R) + 0.03;
    for (const [level, n] of [
      ["near", 10],
      ["far", 3],
    ] as const) {
      const rows = Array.from({ length: n + 1 }, (_, k): V3[] => {
        const e = LOW + ((top - LOW) * k) / n;
        return [1, 0, -1].map((s): V3 => {
          const x = s * (SLIT + 0.2);
          const q = Math.sqrt(r * r - x * x);
          return [CENTRE[0] + x, CENTRE[1] + Math.sin(e) * q, CENTRE[2] - Math.cos(e) * q];
        });
      });
      kit[level]("zinc").grid(rows);
    }
    for (let k = 1; k < 8; k++) {
      const e = LOW + ((top - LOW) * k) / 8;
      kit.fine("lineDark").line(
        [1, 0, -1].map((s): V3 => {
          const x = s * (SLIT + 0.2);
          const q = Math.sqrt((r + 0.05) ** 2 - x * x);
          return [CENTRE[0] + x, CENTRE[1] + Math.sin(e) * q, CENTRE[2] - Math.cos(e) * q];
        }),
        0.04,
      );
    }
  },
  move(m, now) {
    turned(SLIDE, "x", now.lamps * 1.3, CENTRE);
    turned(SPIN, "y", turnOf(now.time, now.seed), CENTRE);
    for (let col = 0; col < 4; col++)
      for (let row = 0; row < 4; row++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) sum += SPIN[k * 4 + row]! * SLIDE[col * 4 + k]!;
        m[col * 4 + row] = sum;
      }
  },
};

/** Where on the drum: `yaw` 0 looks to the road, turned to the left. */
const wall = (yaw: number, y: number, more = 0): V3 => [
  HUB[0] - Math.sin(yaw) * (R + more),
  y,
  HUB[2] - Math.cos(yaw) * (R + more),
];

function drum(kit: Kit): void {
  const [x, , z] = HUB;
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 32 : 8;
    kit[level]("stone").walls(circle(x, z, R, n), { from: 0, to: WALL, top: false });
    kit[level]("teal").walls(circle(x, z, R + 0.12, n), { from: 7.5, to: 8.1, top: false });
  }
  kit.near("stoneGrey").walls(circle(x, z, R + 0.3, 32), { from: 0, to: 1.8 });
  for (const [from, to, r] of [
    [8.1, 8.3, R + 0.25],
    [WALL - 0.35, WALL, R + 0.75],
    [WALL - 0.7, WALL - 0.35, R + 0.4],
  ] as const)
    kit.near("stone").walls(circle(x, z, r, 32), { from, to, bottom: true });
  kit.far("stone").walls(circle(x, z, R + 0.7, 8), { from: WALL - 0.5, to: WALL, top: false });
  railing(kit, ring(circle(x, z, R + 0.6, 24), WALL), 0.9, "lineDark", 1.4);
  // The floor under the dome, dark as seen through the slit.
  kit.near("black").flat(circle(x, z, R - 0.2, 24), WALL + 0.05);
  // Pilasters with a window between each pair.
  for (let i = 0; i < 16; i++) {
    const yaw = ((i + 0.5) / 16) * Math.PI * 2;
    kit.at(wall(yaw, 0, 0.05), yaw, (k) => {
      k.near("stone").box([0, 4.6, -0.12], [0.6, 8, 0.3], false);
      k.near("stoneGrey").box([0, 7.3, -0.16], [0.8, 0.35, 0.42]);
    });
  }
  for (let i = 1; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2;
    if (i === 3 || i === 4) continue;
    archWindow(kit, wall(yaw, 2.6, -0.02), 1.5, 4.2, yaw, i % 2 === 0);
  }
  porch(kit);
}

/** Two columns and a pediment before the door, the name in the frieze. */
function porch(kit: Kit): void {
  const [x, f] = [HUB[0], HUB[2] - R];
  for (const level of ["near", "far"] as const)
    kit[level]("stone").box([x, 6.2, f - 0.8], [5.6, 1.2, 2.6]);
  for (const s of [-1, 1]) {
    column(kit, [x + s * 2.3, TERRACE, f - 1.6], 4.4, 0.34);
    kit.near("stone").box([x + s * 2.3, 3.4, f - 0.1], [0.7, 4.4, 0.5], false);
    kit.near("copper").facing(
      [
        [x + s * 3, 6.8, f - 2.2],
        [x, 8.3, f - 2.2],
        [x, 8.3, f + 0.3],
        [x + s * 3, 6.8, f + 0.3],
      ],
      [s, 2, 0],
    );
  }
  kit.near("stone").facing(
    [
      [x - 2.9, 6.8, f - 2.1],
      [x + 2.9, 6.8, f - 2.1],
      [x, 8.25, f - 2.1],
    ],
    [0, 0, -1],
  );
  ball(kit.near("gold"), [x, 7.3, f - 2.18], [0.34, 0.34, 0.1], 10, 5);
  sign(kit.near("sign"), "observatory", [x, 6.2, f - 2.14], 4.6, 1.05);
  const hole = arch(x, TERRACE, 2.4, 3.8, 5, 6);
  kit.near("glassWarm").facing(
    hole.map(([u, y]): V3 => [u, y, f - 0.3]),
    [0, 0, -1],
  );
  kit
    .near("teal")
    .plate(
      arch(x, TERRACE, 3, 3.8, 5.35, 6),
      [arch(x, TERRACE + 0.1, 2.3, 3.8, 4.95, 6)],
      [0, 0, f - 0.3],
      [1, 0, 0],
      [0, 1, 0],
      0.3,
    );
  kit.fine("steelDark").box([x, 2.5, f - 0.36], [0.09, 2.6, 0.06]);
}

/** The junior dome of white, on a drum of brick, and the low wing that joins the two. */
const SMALL: V3 = [15, 0, 8];
function annexe(kit: Kit): void {
  const [x, , z] = SMALL;
  for (const level of ["near", "far"] as const) {
    const n = level === "near" ? 24 : 6;
    kit[level]("brick").walls(circle(x, z, 4.4, n), { from: 0, to: 5.2, top: false });
    kit[level]("steelWhite").lathe(SMALL, sphere(4.5, 5.4, level === "near" ? 7 : 2, 0), n);
    kit[level]("teal").walls(circle(x, z, 4.65, n), { from: 4.9, to: 5.45, top: level === "near" });
    const link = rect(7.4, 8, 7.2, 5);
    kit[level]("brick").walls(link, { from: 0, to: 4.4, top: false });
    kit[level]("gravel").flat(link, 4.4);
  }
  kit.near("stone").walls(rect(7.4, 8, 7.4, 5.3), { from: 4.3, to: 4.7 });
  kit.near("stoneGrey").walls(circle(x, z, 4.55, 24), { from: 0, to: 0.8 });
  // Its closed slit.
  kit.near("zinc").bars(
    Array.from({ length: 8 }, (_, i): V3 => {
      const e = (i / 7) * 1.45;
      return [
        x - Math.sin(0.5) * Math.cos(e) * 4.52,
        5.4 + Math.sin(e) * 4.52,
        z - Math.cos(0.5) * Math.cos(e) * 4.52,
      ];
    }),
    0.9,
    0.14,
  );
  kit.near("gold").box([x, 10.1, z], [0.12, 0.7, 0.12]);
  for (const yaw of [-1.1, -0.35, 0.4, 1.15])
    pane(kit, { at: [x - Math.sin(yaw) * 4.38, 1.6, z - Math.cos(yaw) * 4.38], yaw }, 0.9, 1.9, {
      round: true,
    });
  for (const px of [5.6, 8.6]) {
    pane(kit, { at: [px, 1.2, 5.5] }, 1.4, 2, { round: true });
    pane(kit, { at: [px, 1.2, 10.5], yaw: Math.PI }, 1.4, 2, { round: true });
  }
}

/** The terrace with its stairs, balustrade, and the small telescope that is not used for stars. */
function terrace(kit: Kit): void {
  const floor = rect(-3, -6, 24, 9);
  for (const level of ["near", "far"] as const) {
    kit[level]("stoneGrey").walls(floor, { from: 0, to: TERRACE, top: false });
    kit[level]("paving").flat(floor, TERRACE);
  }
  kit
    .near("stone")
    .walls(rect(-3, -6, 24.3, 9.3), { from: TERRACE - 0.2, to: TERRACE, top: false });
  stairs(kit, { at: [-3, 0, -10.5] }, 5, TERRACE);
  for (const [a, b] of [
    [-15, -5.8],
    [-0.2, 9],
  ] as const) {
    for (let x = a + 0.3; x < b; x += 0.7)
      kit.near("stone").box([x, TERRACE + 0.4, -10.3], [0.18, 0.8, 0.18], false);
    kit.near("stone").box([(a + b) / 2, TERRACE + 0.9, -10.3], [b - a, 0.2, 0.36]);
  }
  for (const x of [-15, 9]) {
    for (let z = -9.6; z < -2; z += 0.7)
      kit.near("stone").box([x, TERRACE + 0.4, z], [0.18, 0.8, 0.18], false);
    kit.near("stone").box([x, TERRACE + 0.9, -6], [0.36, 0.2, 8.8]);
  }
  for (const x of [-15, -5.8, -0.2, 9]) {
    kit.near("stone").box([x, TERRACE + 0.6, -10.3], [0.6, 1.2, 0.6], false);
    ball(kit.near("stone"), [x, TERRACE + 1.45, -10.3], [0.3, 0.3, 0.3], 8, 4);
  }
  snoop(kit, [-12.4, TERRACE, -7]);
  // A sundial of bronze, and a bench.
  kit.near("stone").lathe(
    [4, TERRACE, -7.5],
    [
      [0, 0.5],
      [0.15, 0.3],
      [0.9, 0.24],
      [1, 0.55],
      [1.1, 0.55],
      [1.1, 0.02],
    ],
    10,
  );
  kit.near("bronze").facing(
    [
      [4, TERRACE + 1.11, -7.9],
      [4, TERRACE + 1.11, -7.1],
      [4, TERRACE + 1.6, -7.1],
    ],
    [1, 0, 0],
  );
  kit.near("bronze").facing(
    [
      [4, TERRACE + 1.11, -7.9],
      [4, TERRACE + 1.11, -7.1],
      [4, TERRACE + 1.6, -7.1],
    ],
    [-1, 0, 0],
  );
  bench(kit, { at: [6.6, TERRACE, -3], yaw: 0 });
  post(kit, [-6, TERRACE, -9.6]);
  post(kit, [0, TERRACE, -9.6]);
}

/** A brass telescope, level, towards the neighbour; somebody stoops to it with great interest. */
function snoop(kit: Kit, [x, y, z]: V3): void {
  for (const [dx, dz] of [
    [-0.45, -0.35],
    [-0.45, 0.35],
    [0.5, 0],
  ] as const)
    kit.near("wood").bar([x + dx, y, z + dz], [x, y + 1.25, z], 0.09);
  kit.near("gold").pipe(
    [
      [x + 0.75, y + 1.28, z],
      [x - 1.15, y + 1.42, z],
    ],
    0.16,
    10,
  );
  kit.near("bronze").pipe(
    [
      [x - 1, y + 1.41, z],
      [x - 1.35, y + 1.44, z],
    ],
    0.23,
    10,
  );
  figure(kit, { at: [x + 1.05, y, z + 0.05], yaw: Math.PI / 2 }, "red", "black");
  // His cocoa and his notebook.
  kit.fine("white").box([x + 1.5, y + 0.45, z - 0.7], [0.6, 0.06, 0.5]);
  kit.fine("wood").box([x + 1.5, y + 0.22, z - 0.7], [0.1, 0.44, 0.1], false);
  kit.fine("teal").lathe(
    [x + 1.4, y + 0.48, z - 0.75],
    [
      [0, 0.08],
      [0.18, 0.09],
      [0.18, 0.02],
    ],
    8,
  );
  kit.fine("red").box([x + 1.65, y + 0.5, z - 0.62], [0.2, 0.04, 0.28]);
}

/** A dark pine: a trunk and tiers of needles. */
function pine(kit: Kit, [x, z]: P2, high: number): void {
  kit.near("wood").lathe(
    [x, 0, z],
    [
      [0, 0.25],
      [high * 0.3, 0.18],
    ],
    6,
  );
  const r = high * 0.24;
  for (let i = 0; i < 3; i++) {
    const foot = high * (0.2 + i * 0.22);
    kit.near("hedge").lathe(
      [x, foot, z],
      [
        [0.15, 0.02],
        [0, r * (1 - i * 0.22)],
        [high * (i === 2 ? 0.36 : 0.34), 0.02],
      ],
      9,
    );
  }
  kit.far("hedge").lathe(
    [x, high * 0.15, z],
    [
      [0, r],
      [high * 0.85, 0.05],
    ],
    3,
  );
}

/** The walk of the planets: balls on posts along the path, each further out than the last. */
function planets(kit: Kit): void {
  const row: readonly [number, number, StuffName][] = [
    [-18.4, 0.5, "gold"],
    [-15.8, 0.16, "rust"],
    [-13.8, 0.22, "steelBlue"],
    [-11.6, 0.19, "red"],
  ];
  for (const [z, r, stuff] of row) {
    kit.near("stone").box([-0.2, 0.5, z], [0.3, 1, 0.3], false);
    ball(kit.near(stuff), [-0.2, 1 + r, z], [r, r, r], 10, 5);
  }
  // Saturn waits by itself on the lawn.
  const [x, z] = [14, -10];
  kit.near("stone").box([x, 0.8, z], [0.5, 1.6, 0.5], false);
  ball(kit.near("steelYellow"), [x, 2.5, z], [0.9, 0.85, 0.9], 14, 7);
  const rings = (r: number, up: number): V3[] =>
    Array.from({ length: 21 }, (_, i): V3 => {
      const a = (i / 20) * Math.PI * 2;
      return [x + Math.cos(a) * r, 2.5 + Math.cos(a) * r * 0.3 + up, z + Math.sin(a) * r];
    });
  kit.near("bronze").grid([rings(1.6, 0), rings(1.15, 0)]);
  kit.near("bronze").grid([rings(1.15, -0.02), rings(1.6, -0.02)]);
}

function grounds(kit: Kit): void {
  fence(
    kit,
    [
      [-5.4, 0, -19.4],
      [-23.4, 0, -19.4],
      [-23.4, 0, 19.4],
      [23.4, 0, 19.4],
      [23.4, 0, -19.4],
      [-0.6, 0, -19.4],
    ],
    1.2,
    "lineDark",
  );
  for (const x of [-5.4, -0.6]) {
    kit.near("stone").box([x, 1, -19.4], [0.7, 2, 0.7], false);
    ball(kit.near("copper"), [x, 2.3, -19.4], [0.36, 0.36, 0.36], 10, 5);
  }
  hedge(kit, [-22.6, -18.5], [-7, -18.5], 0.9);
  hedge(kit, [2, -18.5], [22.6, -18.5], 0.9);
  for (const [x, z, h] of [
    [-20, -8, 9],
    [-19, 1, 11],
    [-20.5, 10, 8.5],
    [-15, 16, 10],
    [-7, 16.8, 8],
    [2, 16, 9.5],
    [21, 15, 11],
    [20.5, -2, 8],
    [20, -13, 6.5],
    [-18, -14, 6],
  ] as const)
    pine(kit, [x, z], h);
  bench(kit, { at: [10, 0, -14], yaw: 0 });
  post(kit, [-6.4, 0, -16], 3.4);
  post(kit, [9, 0, -4], 3.4);
}

export const observatory: Model = {
  item: "observatory",
  high: 18.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-3, -15, 3.6, 10) },
    { kind: "paved", ring: rect(7, -12.5, 20, 2.4) },
    { kind: "paved", ring: rect(15, -4, 2.4, 16) },
    { kind: "sand", ring: rect(14, -10, 6, 4) },
  ],
  trees: [
    [-12, 17],
    [12, 16.5],
  ],
  build(kit) {
    drum(kit);
    annexe(kit);
    terrace(kit);
    planets(kit);
    grounds(kit);
  },
  moving: [dome, shutter],
  lamps: [
    { at: [-3, 4.6, -6], range: 14, color: [32, 22, 12] },
    { at: [-6, 4, -15], range: 12, color: [24, 18, 11] },
  ],
};

export const scienceModels: readonly Model[] = [weatherStation, observatory];
