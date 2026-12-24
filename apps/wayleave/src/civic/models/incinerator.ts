/** Waste into watts, and the roof into a ski slope: green and white from 40 m down to the ground, with a lift up the back. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving } from "../kit/model";
import {
  bench,
  bush,
  circle,
  door,
  fence,
  figure,
  hedge,
  lampPost,
  railing,
  rect,
  vehicle,
} from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { ball, chance, flowers, parasol, table } from "./leisure";
import { gallery } from "./power-parts";

/** The slope: from the summit at `TOP` down to `FOOT`, along x. Front and back walls along z. */
const [BACK_END, TOP, FOOT] = [-26, -18, 21];
const [FRONT, BACK] = [-5, 13];
const HIGH = 39;
const LIP = 1;
const LIFT_Z = 10.8;
const STACK: P2 = [-23, 16.6];
const SNOWMAN: V3 = [24, 0, -9];

/** Height of the roof at x: steep on top, gentle at the foot. */
const roofAt = (x: number): number => {
  const u = Math.min(1, Math.max(0, (x - TOP) / (FOOT - TOP)));
  return LIP + (HIGH - LIP) * (1 - u) ** 1.6;
};
const steps = (n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => TOP + ((FOOT - TOP) * i) / n);

export const incinerator: Model = {
  item: "incinerator",
  high: 56,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(0, -13.2, 55, 13) },
    { kind: "parking", ring: rect(-19, -13.5, 14, 9) },
    { kind: "paved", ring: rect(24.5, 3, 7, 20) },
    { kind: "paved", ring: rect(-8, 16.6, 38, 6) },
  ],
  trees: [
    [-12, 17.5],
    [-3, 17.5],
    [7, 17],
    [17, 16.5],
    [25.5, 17],
    [-26, -18],
    [25.5, -17],
  ],
  build(kit) {
    piste(kit);
    walls(kit);
    summit(kit);
    finish(kit);
    lift(kit);
    stack(kit);
    works(kit);
    snowman(kit);
    yard(kit);
  },
  moving: [...[0, 1, 2, 3, 4, 5].map(skier), ...[0, 1, 2, 3, 4].map(towed)],
  smoke: [{ at: [STACK[0], 55, STACK[1]], kind: "steam", rate: 4, up: 3.2 }],
  lamps: [
    { at: [-7, 5, -9], range: 18, color: [34, 26, 16] },
    { at: [23, 5, -3], range: 16, color: [34, 24, 13] },
  ],
};

/** Strips of the piste across z: from, to, stuff. */
const STRIPS: readonly (readonly [number, number, StuffName])[] = [
  [FRONT, -2.6, "grass"],
  [-2.6, 1.4, "foam"],
  [1.4, 2.4, "turf"],
  [2.4, 6.4, "foam"],
  [6.4, 7.4, "turf"],
  [7.4, 9.4, "foam"],
  [9.4, BACK, "grass"],
];

function piste(kit: Kit): void {
  const put = (
    level: "near" | "far",
    n: number,
    z0: number,
    z1: number,
    stuff: StuffName,
  ): void => {
    const s = kit[level](stuff);
    const xs = steps(n);
    for (let i = 1; i < xs.length; i++) {
      const [a, b] = [xs[i - 1]!, xs[i]!];
      s.facing(
        [
          [a, roofAt(a) + 0.25, z0],
          [b, roofAt(b) + 0.25, z0],
          [b, roofAt(b) + 0.25, z1],
          [a, roofAt(a) + 0.25, z1],
        ],
        [0, 1, 0],
      );
    }
  };
  for (const [z0, z1, stuff] of STRIPS) put("near", 26, z0, z1, stuff);
  put("far", 7, FRONT, -2.6, "grass");
  put("far", 7, -2.6, 9.4, "foam");
  put("far", 7, 9.4, BACK, "grass");
  // Netting along both edges, gates for the slalom, small firs on the verge.
  for (const z of [FRONT + 0.3, BACK - 0.3])
    railing(
      kit,
      steps(20).map((x): V3 => [x, roofAt(x) + 0.25, z]),
      1.1,
      "lineDark",
      2.4,
    );
  steps(9)
    .slice(1, -1)
    .forEach((x, i) => {
      const z = i % 2 ? 0 : 5.4;
      const stuff: StuffName = i % 2 ? "red" : "blue";
      for (const dz of [-0.45, 0.45])
        kit.near("lineDark").line(
          [
            [x, roofAt(x) + 0.2, z + dz],
            [x, roofAt(x) + 1.5, z + dz],
          ],
          0.03,
        );
      kit.near(stuff).box([x, roofAt(x) + 1.25, z], [0.08, 0.5, 0.9]);
    });
  for (let i = 0; i < 11; i++) {
    const x = TOP + 3 + i * 3.1 + chance(i) * 1.2;
    const z = i % 3 === 2 ? 12 : FRONT + 1.2 + chance(i, 2) * 0.5;
    const y = roofAt(x) + 0.1;
    const h = 1.6 + chance(i, 3);
    for (const [from, r] of [
      [0.2, 0.62],
      [0.2 + h * 0.3, 0.48],
      [0.2 + h * 0.6, 0.34],
    ] as const)
      kit.near("hedge").lathe(
        [x, y, z],
        [
          [from, r],
          [from + h * 0.45, 0.02],
        ],
        7,
      );
  }
}

/** Front and back under the curve: dark glass, and on it boxes of aluminium and glass stacked like crates. */
function walls(kit: Kit): void {
  const sides: readonly (readonly [number, number])[] = [
    [FRONT, -1],
    [BACK, 1],
  ];
  const xs = steps(26);
  const far = steps(7);
  for (const [z, out] of sides) {
    const under = (level: "near" | "far", stuff: StuffName, list: number[], drop: number): void => {
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1]!, list[i]!];
        kit[level](stuff).facing(
          [
            [a, 0, z],
            [b, 0, z],
            [b, roofAt(b) + 0.25 - drop, z],
            [a, roofAt(a) + 0.25 - drop, z],
          ],
          [0, 0, out],
        );
      }
    };
    under("near", "glassFront", xs, 0);
    under("far", "sheet", far, 0);
    // The teal edge of the roof.
    for (const [level, list] of [
      ["near", xs],
      ["far", far],
    ] as const)
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1]!, list[i]!];
        const zz = z + out * (level === "near" ? 0.95 : 0.1);
        kit[level]("teal").facing(
          [
            [a, roofAt(a) - 0.9, zz],
            [b, roofAt(b) - 0.9, zz],
            [b, roofAt(b) + 0.4, zz],
            [a, roofAt(a) + 0.4, zz],
          ],
          [0, 0, out],
        );
        if (level === "near")
          kit.near("zinc").facing(
            [
              [a, roofAt(a) + 0.4, z],
              [b, roofAt(b) + 0.4, z],
              [b, roofAt(b) + 0.4, zz],
              [a, roofAt(a) + 0.4, zz],
            ],
            [0, 1, 0],
          );
      }
    boxes(kit, TOP, FOOT - 4, z, out);
  }
}

const SKINS = ["sheet", "zinc", "sheet", "sheetWhite", "sheet"] as const;
/** Boxes of the façade between x `from` and `to`, up to the roof, staggered from storey to storey. */
function boxes(kit: Kit, from: number, to: number, z: number, out: number): void {
  const [wide, storey] = [4.4, 3.5];
  for (let row = 0; row < 11; row++) {
    const y = 3.9 + row * storey;
    for (let x = from + (row % 2 ? wide / 2 : 0), i = 0; x + wide <= to + 0.1; x += wide, i++) {
      // Under the roof: the right upper corner is the lowest.
      const room = roofAt(x + wide * 0.75) - 0.7 - y;
      if (room < 1.4) continue;
      const high = Math.min(storey - 0.35, room);
      const k = Math.floor(chance(i, row + out * 7) * 8);
      const deep = 0.45 + chance(row, i + out) * 0.45;
      const lit = k >= 6;
      kit
        .near(lit ? "glassWarm" : SKINS[k % 5]!)
        .box([x + wide / 2, y + high / 2, z + (out * deep) / 2], [wide - 0.55, high, deep]);
      if (lit) {
        for (const dx of [-1, 0, 1])
          kit
            .fine("steelWhite")
            .box([x + wide / 2 + dx, y + high / 2, z + out * (deep + 0.02)], [0.08, high, 0.05]);
        kit
          .near("steelWhite")
          .box(
            [x + wide / 2, y + high + 0.08, z + (out * deep) / 2],
            [wide - 0.3, 0.16, deep + 0.2],
          );
      } else if (k % 2 === 0 && high > 2)
        kit
          .fine("glass")
          .box(
            [x + wide / 2 - 0.6, y + high / 2, z + out * (deep + 0.01)],
            [1.1, high * 0.55, 0.04],
          );
      // Far: every third one stays as a dark window.
      if ((i + row) % 3 === 0 && row % 2 === 0)
        kit.far("glass").facing(
          [
            [x + 0.4, y, z + out * 0.12],
            [x + wide - 0.4, y, z + out * 0.12],
            [x + wide - 0.4, y + high, z + out * 0.12],
            [x + 0.4, y + high, z + out * 0.12],
          ],
          [0, 0, out],
        );
    }
  }
}

/** The tower at the upper end: its west wall with a climbing wall, the station on top, coffee. */
function summit(kit: Kit): void {
  const [x, z] = [(BACK_END + TOP) / 2, (FRONT + BACK) / 2];
  const [w, d] = [TOP - BACK_END, BACK - FRONT];
  kit.near("glassFront").walls(rect(x, z, w, d), { from: 0, to: HIGH, top: false });
  kit.far("sheet").walls(rect(x, z, w, d), { from: 0, to: HIGH, top: false });
  kit.both("wood").flat(rect(x, z, w, d), HIGH + 0.25);
  kit.both("teal").walls(rect(x, z, w + 0.3, d + 0.3), {
    from: HIGH - 0.9,
    to: HIGH + 0.4,
    top: false,
  });
  boxes(kit, BACK_END, TOP, FRONT, -1);
  boxes(kit, BACK_END, TOP, BACK, 1);
  // West end: boxes on both sides, the climbing wall in the middle.
  for (let row = 0; row < 10; row++)
    for (const [i, bz] of [-2.4, 10.4].entries()) {
      const y = 3.9 + row * 3.5;
      const deep = 0.45 + chance(row, i) * 0.4;
      kit
        .near((row + i) % 4 === 0 ? "glassWarm" : SKINS[(row * 2 + i) % 5]!)
        .box([BACK_END - deep / 2, y + 1.55, bz], [deep, 3.1, 4.4]);
    }
  kit.near("concrete").box([BACK_END - 0.3, HIGH / 2, 4], [0.6, HIGH, 6.4], false);
  for (let i = 0; i < 90; i++) {
    const colour = (["red", "yellow", "blue", "orange", "green"] as const)[i % 5]!;
    kit
      .near(colour)
      .box(
        [BACK_END - 0.68, 1 + i * 0.41, 4 + Math.sin(i * 0.37) * 1.8 + (chance(i) - 0.5) * 1.6],
        [0.16, 0.22, 0.32],
      );
  }
  figure(kit, { at: [BACK_END - 0.95, 17.6, 4.4], yaw: -Math.PI / 2 }, "orange", "blue");
  kit.fine("lineRed").line(
    [
      [BACK_END - 1.1, 19, 4.4],
      [BACK_END - 0.7, HIGH, 4],
    ],
    0.02,
  );
  // The station: a timber house with a wide dark mouth to the slope, a planted roof that leans.
  const house = rect(x - 0.6, 6.2, 5.6, 12);
  kit.near("wood").walls(house, { from: HIGH + 0.2, to: HIGH + 4.6, top: false });
  kit.far("wood").walls(house, { from: HIGH, to: HIGH + 4.6, top: false });
  kit.both("teal").box([x - 0.4, HIGH + 4.85, 6.2], [7, 0.5, 13]);
  kit.both("grass").flat(rect(x - 0.4, 6.2, 6.4, 12.4), HIGH + 5.12);
  for (const level of ["near", "far"] as const)
    kit[level]("black").facing(
      [
        [x + 2.23, HIGH + 0.3, 0.8],
        [x + 2.23, HIGH + 0.3, 11.6],
        [x + 2.23, HIGH + 3.6, 11.6],
        [x + 2.23, HIGH + 3.6, 0.8],
      ],
      [1, 0, 0],
    );
  // Posts in the mouth, and lamps under its lintel.
  for (const pz of [0.9, 8.8, 11.5])
    kit.near("wood").box([x + 2.3, HIGH + 1.9, pz], [0.24, 3.4, 0.24]);
  for (const pz of [3, 6.2, 9.8])
    kit.near("lampWarm").box([x + 2.35, HIGH + 3.45, pz], [0.2, 0.16, 0.7]);
  sign(kit.near("sign"), "ski-lift", [x + 2.3, HIGH + 4.1, 6.2], 4.4, 0.8, -Math.PI / 2);
  for (const pz of [2, 5, 8, 10.5])
    kit.fine("glass").box([x - 3.4, HIGH + 2.4, pz], [0.06, 1.6, 1.6]);
  // The terrace in front, for those who only came to look.
  railing(
    kit,
    [
      [TOP, HIGH + 0.25, -0.1],
      [TOP, HIGH + 0.25, FRONT + 0.2],
      [BACK_END + 0.2, HIGH + 0.25, FRONT + 0.2],
      [BACK_END + 0.2, HIGH + 0.25, BACK - 0.2],
      [TOP, HIGH + 0.25, BACK - 0.2],
    ],
    1.1,
    "lineWhite",
  );
  for (const [px, turn] of [
    [-23.4, 0.4],
    [-20.4, 2],
  ] as const) {
    table(kit, [px, HIGH + 0.25, -2.4], 3, turn);
    parasol(kit, [px, HIGH + 0.25, -2.4], 1.3, 2.3, "red", "white");
  }
  sign(kit.fine("sign"), "coffee", [-23.4, HIGH + 1.5, 0.15], 2.2, 0.55);
  for (const pz of [FRONT + 0.4, BACK - 0.4])
    kit.near("lineLampRed").lamp([BACK_END + 0.3, HIGH + 1.6, pz], 0.2);
}

/** The bottom station: the slope runs into it, and the lift comes out. */
function finish(kit: Kit): void {
  const [x0, x1, z0, z1] = [FOOT, 26.4, -3.2, 12.6];
  const out = rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0);
  kit.near("wood").walls(out, { from: 0, to: 4.4, top: false });
  kit.far("wood").walls(out, { from: 0, to: 4.4, top: false });
  kit.both("teal").box([(x0 + x1) / 2, 4.65, (z0 + z1) / 2], [6.2, 0.5, 16.6]);
  kit.both("grass").flat(rect((x0 + x1) / 2, (z0 + z1) / 2, 5.6, 16), 4.92);
  kit.near("black").facing(
    [
      [x0 - 0.03, 0.1, -2.4],
      [x0 - 0.03, 0.1, 11.9],
      [x0 - 0.03, 3.9, 11.9],
      [x0 - 0.03, 3.9, -2.4],
    ],
    [-1, 0, 0],
  );
  sign(kit.near("sign"), "ski-lift", [23.7, 3.6, z0 - 0.08], 4, 0.8);
  for (const pz of [-2.3, 8.8, 11.8]) kit.near("wood").box([x0 - 0.1, 2, pz], [0.24, 4, 0.24]);
  for (const pz of [0, 4, 9.8]) kit.near("lampWarm").box([x0 - 0.1, 3.75, pz], [0.2, 0.16, 0.8]);
  door(kit, { at: [23.7, 0, z0 - 0.05] }, { wide: 1.6, high: 2.5, steps: 1, trim: "steelWhite" });
  // Skis against the wall.
  for (let i = 0; i < 7; i++) {
    const colour = (["red", "yellow", "blue", "teal"] as const)[i % 4]!;
    for (const dz of [0, 0.22])
      kit
        .fine(colour)
        .bar([26.85, 0, 1 + i * 0.7 + dz], [26.45, 1.9, 1 + i * 0.7 + dz], 0.12, 0.05);
  }
}

/** Posts and the rope up the back of the slope. */
function lift(kit: Kit): void {
  for (const x of steps(7).slice(1, -1)) {
    const y = roofAt(x) + 0.25;
    kit.near("steelWhite").box([x, y + 1.9, LIFT_Z + 1], [0.26, 3.8, 0.26], false);
    kit.near("steelRed").box([x, y + 3.85, LIFT_Z + 0.3], [0.3, 0.22, 1.7]);
  }
  for (const z of [LIFT_Z - 0.3, LIFT_Z + 0.9])
    kit.near("lineDark").line(
      steps(26).map((x): V3 => [x, roofAt(x) + 3.95, z]),
      0.035,
    );
}

/** Where on the slope something is that has come `t` of the way, 0 at the top; it starts and ends inside the stations. */
const along = (t: number): number => TOP - 2 + (FOOT - TOP + 4) * t;
/** Puts what was built at the origin, looking to -z, onto the slope at x and z, looking along (dx, dz), leaning with the ground. */
function stand(m: Float32Array, x: number, z: number, dx: number, dz: number): void {
  const slope = (roofAt(x + 0.4) - roofAt(x - 0.4)) / 0.8;
  const dy = slope * dx;
  const long = Math.hypot(dx, dy, dz);
  const [fx, fy, fz] = [dx / long, dy / long, dz / long];
  // Right: forward x up. Up: right x forward.
  const r = Math.hypot(fx, fz);
  const [rx, rz] = [-fz / r, fx / r];
  m[0] = rx;
  m[1] = 0;
  m[2] = rz;
  m[4] = -rz * fy;
  m[5] = rz * fx - rx * fz;
  m[6] = rx * fy;
  m[8] = -fx;
  m[9] = -fy;
  m[10] = -fz;
  m[12] = x;
  m[13] = roofAt(x) + 0.3;
  m[14] = z;
  m[15] = 1;
}

/** A person on skis at the origin. */
function person(kit: Kit, coat: StuffName, legs: StuffName): void {
  for (const s of [-0.18, 0.18]) {
    kit.near("steelDark").box([s, 0.05, -0.1], [0.14, 0.08, 1.9]);
    kit.near(legs).box([s, 0.45, 0], [0.18, 0.75, 0.22]);
  }
  kit.near(coat).bar([0, 0.8, 0.05], [0, 1.5, -0.2], 0.5, 0.34, true);
  ball(kit.near("plaster"), [0, 1.72, -0.26], [0.16, 0.17, 0.16], 7, 3);
  ball(kit.near(coat), [0, 1.83, -0.25], [0.18, 0.13, 0.18], 7, 2, 0);
}

function skier(k: number): Moving {
  const coat = (["red", "yellow", "blue", "orange", "teal", "black"] as const)[k]!;
  return {
    build(kit) {
      person(kit, coat, k % 2 ? "black" : "blue");
      for (const s of [-0.38, 0.38]) {
        kit.fine("lineDark").line(
          [
            [s * 0.8, 1.15, -0.25],
            [s * 1.2, 0.1, 0.5],
          ],
          0.015,
        );
        kit.fine(coat).bar([s * 0.55, 1.35, -0.12], [s * 0.8, 1.15, -0.25], 0.12);
      }
    },
    move(m, now) {
      const t = (now.time * (0.05 + k * 0.004) + k / 6 + now.seed) % 1;
      const x = along(t);
      const bend = t * 26 + k * 2.1;
      const wide = 2.2 + (k % 3) * 0.4;
      const z = 3.8 + (k % 2) + wide * Math.sin(bend);
      // The way down, and the slope of the curve of z over x.
      stand(m, x, z, 1, (wide * Math.cos(bend) * 26) / (FOOT - TOP + 4));
    },
  };
}
/** Hanging on the rope, on the way up. */
function towed(k: number): Moving {
  return {
    build(kit) {
      person(kit, (["green", "red", "yellow", "blue", "white"] as const)[k]!, "black");
      kit.near("steelDark").box([0, 1.02, 0.22], [1, 0.08, 0.1]);
      kit.near("lineDark").line(
        [
          [0, 1.02, 0.22],
          [0, 3.65, 0.1],
        ],
        0.03,
      );
    },
    move(m, now) {
      const t = 1 - ((now.time * 0.028 + k / 5 + now.seed) % 1);
      stand(m, along(t), LIFT_Z + 0.3, -1, 0);
    },
  };
}

/** One slim stack behind the summit, with the city's rings. */
function stack(kit: Kit): void {
  const [x, z] = STACK;
  const at: V3 = [x, 0, z];
  kit.near("concrete").lathe(
    at,
    [
      [0, 2.3],
      [3, 2.3],
      [3.4, 1.7],
    ],
    24,
  );
  kit.near("steelWhite").lathe(
    at,
    [
      [3.4, 1.55],
      [55, 1.2],
    ],
    24,
  );
  kit.far("steelWhite").lathe(
    at,
    [
      [0, 1.7],
      [55, 1.3],
      [55, 0.01],
    ],
    8,
  );
  for (const y of [44, 48, 52]) {
    const r = 1.55 - (0.35 * (y - 3.4)) / 51.6;
    kit.near("teal").lathe(
      at,
      [
        [y, r + 0.04],
        [y + 1.8, r + 0.03],
      ],
      24,
    );
    kit.far("teal").lathe(
      at,
      [
        [y, r + 0.14],
        [y + 1.8, r + 0.13],
      ],
      8,
    );
  }
  kit.near("black").flat(circle(x, z, 1.05, 16), 54.9);
  gallery(kit, [x, 41.5, z], 1.3, 0.8, 16);
  for (const y of [42.8, 55.3]) kit.near("lineLampRed").lamp([x, y, z - 1.7], 0.22);
  // The flue from the house.
  kit.near("steel").box([x, 6, (BACK + z) / 2], [1.8, 1.8, z - BACK], false);
  kit.near("lineDark").line(
    [
      [x, 3, z - 1.75],
      [x, 41.5, z - 1.4],
    ],
    0.05,
  );
}

/** Below: the doors where the lorries tip, the way in, the name. */
function works(kit: Kit): void {
  for (const x of [1, 7]) {
    kit.near("black").box([x, 1.9, FRONT - 0.1], [4.6, 3.8, 0.2], false);
    for (const s of [-2.45, 2.45])
      kit.near("concrete").box([x + s, 2, FRONT - 0.4], [0.4, 4, 0.8], false);
    for (let i = 0; i < 4; i++)
      kit.fine("steel").box([x, 3.5 - i * 0.22, FRONT - 0.24], [4.5, 0.18, 0.06]);
    sign(kit.near("picture"), "stop", [x - 2.45, 1, FRONT - 0.82], 0.4, 1.2);
  }
  kit.both("steelDark").box([4, 4.25, FRONT - 1.1], [12, 0.3, 2.4]);
  vehicle(kit, { at: [7, 0, -9.6], yaw: Math.PI }, "green", "truck", "yellow");
  // The entrance in glass under its own roof.
  kit.near("glassFront").walls(rect(-8, FRONT - 1, 9, 2), {
    from: 0,
    to: 3.6,
    top: false,
    storey: 3.6,
    bay: 1.5,
  });
  kit.far("glassFront").walls(rect(-8, FRONT - 1, 9, 2), { from: 0, to: 3.6, top: false });
  kit.both("wood").box([-8, 3.75, FRONT - 1.3], [10, 0.3, 3.2]);
  door(kit, { at: [-8, 0, FRONT - 2.05] }, { wide: 2, high: 2.6, steps: 1, trim: "wood" });
  kit.near("steelDark").box([-8, 4.8, FRONT - 1.5], [8.4, 1.8, 0.2]);
  sign(kit.near("sign"), "watts", [-8, 4.8, FRONT - 1.63], 8, 1.6);
}

/** He has been there since the opening, and no weather has had any effect on him. */
function snowman(kit: Kit): void {
  const [x, , z] = SNOWMAN;
  ball(kit.near("foam"), [x, 0.8, z], [0.95, 0.9, 0.95], 14, 7);
  ball(kit.near("foam"), [x, 2.05, z], [0.65, 0.62, 0.65], 12, 6);
  ball(kit.near("foam"), [x, 2.98, z], [0.45, 0.45, 0.45], 12, 6);
  kit.near("orange").bar([x, 2.95, z - 0.4], [x, 2.9, z - 1], 0.14, 0.14, true);
  for (const s of [-0.16, 0.16]) kit.near("black").box([x + s, 3.13, z - 0.42], [0.11, 0.11, 0.08]);
  for (const y of [1.85, 2.15, 2.42])
    kit.fine("black").box([x, y, z - (y > 2.3 ? 0.55 : 0.68)], [0.12, 0.12, 0.08]);
  kit.near("teal").lathe(
    [x, 2.5, z],
    [
      [0, 0.44],
      [0.14, 0.5],
      [0.28, 0.36],
    ],
    12,
  );
  kit.near("teal").box([x + 0.3, 2.2, z - 0.55], [0.2, 0.75, 0.08]);
  kit.near("black").lathe(
    [x, 3.33, z],
    [
      [0, 0.55],
      [0.07, 0.55],
      [0.09, 0.32],
      [0.62, 0.34],
      [0.64, 0.01],
    ],
    12,
  );
  for (const s of [-1, 1])
    kit.near("woodGrey").bar([x + s * 0.55, 2.2, z], [x + s * 1.35, 2.75, z - 0.2], 0.08);
  // A parasol against the sun, to be fair to him, and the puddle he denies.
  parasol(kit, [x + 1.4, 0, z + 0.5], 1.7, 4.3, "yellow", "white");
  kit.near("water").flat(circle(x + 0.2, z - 0.1, 1.5, 14), 0.06);
}

function yard(kit: Kit): void {
  fence(
    kit,
    [
      [-27.6, 0, -3],
      [-27.6, 0, 19.6],
      [27.6, 0, 19.6],
      [27.6, 0, -3],
    ],
    1.4,
    "lineDark",
  );
  for (const [x, stuff] of [
    [-23, "white"],
    [-19.5, "red"],
    [-16, "steelBlue"],
  ] as const)
    vehicle(kit, { at: [x, 0, -13.4] }, stuff);
  hedge(kit, [-27, -19], [-14, -19], 0.9);
  hedge(kit, [10, -19], [20, -19], 0.9);
  for (const x of [-13, -3, 13]) lampPost(kit, [x, 0, -15]);
  bench(kit, { at: [-12.5, 0, -9] });
  bench(kit, { at: [17, 0, -9] });
  figure(kit, { at: [21.3, 0, -10], yaw: -Math.PI / 2 }, "red", "blue");
  figure(kit, { at: [-10, 0, -9.5], yaw: 0.6 }, "yellow", "black");
  flowers(
    kit,
    [
      [-12, -18.7],
      [-2, -18.7],
      [8, -18.7],
    ],
    1,
  );
  for (const x of [13, 16, 19]) bush(kit, [x, 0, -6.6], 0.7);
}
