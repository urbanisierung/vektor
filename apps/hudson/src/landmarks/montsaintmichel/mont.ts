/**
 * The Mont: a rock of granite with an abbey on its top, walls around its foot and houses in between. The height model has only the sea
 * there, so the rock is part of the model. The model's x runs along the church, from its front to its apse.
 */
import type { V3 } from "@vektor/shell";
import { gabled, tower, windows } from "../allgaeu/parts";
import { noise } from "../dolomites/rock";
import { ERASE, type Kit, type Level, type Model, STAND } from "../kit/model";
import { circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { VILLAGE } from "./village";

/** The middle of the islet on the map, and the crossing of the church from there. */
const MIDDLE: P2 = [2826, 13_768];
const CROSSING: P2 = [2, -2];
const BEARING = -18.2;
const TURN = (-BEARING * Math.PI) / 180;
const [S, C] = [Math.sin(TURN), Math.cos(TURN)];
/** From metres east and south of the islet's middle to the model's axes. */
const on = (x: number, z: number): P2 => {
  const [a, b] = [x - CROSSING[0], z - CROSSING[1]];
  return [C * a - S * b, S * a + C * b];
};
const at = (x: number, y: number, z: number): V3 => {
  const [a, b] = on(x, z);
  return [a, y, b];
};
const plan = (points: readonly P2[]): P2[] => points.map(([x, z]) => on(x, z));

const STONE: StuffName = "abbeyStone";
/** Metres above the sea: the church's floor. */
const FLOOR = 79;

// --- the rock ---
/** The shore, and the foot of the abbey's walls. */
const SHORE: readonly P2[] = [
  [-124, -44],
  [-113, -53],
  [-93, -62],
  [-85, -77],
  [-72, -91],
  [-55, -101],
  [-29, -103],
  [-1, -107],
  [19, -110],
  [44, -109],
  [62, -110],
  [78, -100],
  [94, -88],
  [104, -68],
  [116, -56],
  [140, -56],
  [142, -42],
  [138, -27],
  [139, 17],
  [146, 22],
  [137, 34],
  [131, 56],
  [123, 82],
  [113, 90],
  [72, 110],
  [58, 115],
  [20, 118],
  [-11, 112],
  [-38, 103],
  [-64, 103],
  [-79, 90],
  [-90, 76],
  [-98, 62],
  [-112, 58],
  [-116, 48],
  [-122, 32],
  [-131, 10],
  [-133, -10],
  [-131, -28],
];
const ABBEY: readonly P2[] = [
  [-30, -40],
  [40, -50],
  [48, -34],
  [54, -18],
  [52, -2],
  [38, 14],
  [0, 30],
  [-30, 38],
  [-60, 36],
  [-64, 14],
  [-58, -6],
];
/** From the middle to where the ray at this angle leaves the outline for good. */
function reach(outline: readonly P2[], angle: number): number {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  let far = 0;
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length]!;
    const [dx, dz] = [bx - ax, bz - az];
    const d = c * dz - s * dx;
    if (Math.abs(d) < 1e-9) return;
    const t = (ax * dz - az * dx) / d;
    const u = (ax * s - az * c) / d;
    if (t > far && u >= -1e-6 && u <= 1.000001) far = t;
  });
  return far;
}
const DEG = 180 / Math.PI;
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How much an angle belongs to the steep, wooded north, and to the village in the east: 0..1. */
const north = (a: number): number => smooth(28, 62, -a * DEG) * smooth(28, 62, 180 + a * DEG);
const east = (a: number): number => 1 - smooth(40, 95, Math.abs(a * DEG - 20));
/** Height of the rock: `t` 0 at the abbey's walls, 1 at the shore. */
function slope(a: number, t: number): number {
  const [n, e] = [north(a), east(a)];
  const top = 58 - 8 * n - 6 * e;
  const low = 4 + 3 * e;
  return low + (top - low) * (1 - t) ** (1.1 + 0.25 * e);
}
export function rockAt(x: number, z: number): number {
  const a = Math.atan2(z, x);
  const [r, h, s] = [Math.hypot(x, z), reach(ABBEY, a), reach(SHORE, a)];
  return slope(a, Math.min(1, Math.max(0, (r - h) / (s - h))));
}

/** Metres from the middle to the wall that stands in the sea at this angle: the rock stays behind it. */
function wallAt(angle: number): number {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  let far = 0;
  for (const line of [WALLS[0]!.slice(0, 12), WALLS[1]!])
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i]!;
      const [dx, dz] = [bx - ax, bz - az];
      const d = c * dz - s * dx;
      const [t, u] = [(ax * dz - az * dx) / d, (ax * s - az * c) / d];
      if (t > far && u >= 0 && u <= 1) far = t;
    });
  return far || Infinity;
}

function rock(kit: Kit, level: Level, n: number, rings: number): void {
  const rows = Array.from({ length: rings + 2 }, (_, k) =>
    Array.from({ length: n + 1 }, (__, i): V3 => {
      const a = ((i % n) / n) * Math.PI * 2 - Math.PI;
      const wall = wallAt(a) - 2;
      const [h, s] = [reach(ABBEY, a) - 8, Math.min(wall, reach(SHORE, a))];
      const t = k / rings;
      const wild = (1 - east(a)) * (level === "near" ? 1 : 0.4);
      const [nx, nz] = [Math.cos(a), Math.sin(a)];
      // Ledges between steep steps, and blocks as granite breaks.
      const lump =
        noise(nx * 7 + t * 3, nz * 7, 5) +
        0.55 * noise(nx * 19, nz * 19 + t * 9, 8) +
        0.4 * noise(nx * 46 + t * 5, nz * 46 + t * 17, 12);
      if (k > rings) {
        const r = Math.min(wall, s - 2 + 5 * wild * (1 + lump));
        return at(Math.cos(a) * r, -8, Math.sin(a) * r);
      }
      const r = Math.min(wall, h + (s - h) * t + wild * 2.5 * lump * t);
      return at(
        Math.cos(a) * r,
        slope(a, t) + wild * 4.5 * lump * Math.min(1, t * 3),
        Math.sin(a) * r,
      );
    }),
  );
  for (let k = 0; k <= rings; k++)
    for (let i = 0; i < n; i++) {
      const [p, q, r, s] = [rows[k]![i]!, rows[k]![i + 1]!, rows[k + 1]![i + 1]!, rows[k + 1]![i]!];
      const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI;
      const t = (k + 0.5) / rings;
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      const patch = noise(cx * 9 + t * 5, cz * 9, 3) + 0.7 * noise(cx * 31, cz * 31 + t * 14, 6);
      const bare = k >= rings ? true : north(a) > 0.5 ? t > 0.86 : patch > 0.02 && east(a) < 0.5;
      const stuff: StuffName = bare
        ? "rockAbbey"
        : east(a) > 0.72 && t > 0.3
          ? "granite"
          : "bayGrass";
      const [ox, oz] = on(cx * 100, cz * 100);
      const shape = kit[level](stuff);
      shape.facing([p, q, r], [ox, 70, oz]);
      shape.facing([p, r, s], [ox, 70, oz]);
    }
}

/** The wood on the north side, and single pines between the gardens. */
function trees(kit: Kit): void {
  const green = (x: number, z: number, r: number, level: Level): void => {
    const y = rockAt(x, z);
    const [u, v] = on(x, z);
    kit[level]("foliageDark").lathe(
      [u, y - 0.5, v],
      [
        [0.5, r * 0.5],
        [r * 0.7, r],
        [r * 1.5, r * 0.75],
        [r * 2.1, 0.05],
      ],
      level === "near" ? 6 : 4,
    );
  };
  for (let i = 0; i < 430; i++) {
    const a = -Math.PI * ((i * 0.618_034) % 1);
    if (north(a) < 0.35) continue;
    const t = 0.08 + 0.78 * ((i * 0.754_878) % 1);
    const [h, s] = [reach(ABBEY, a), reach(SHORE, a)];
    const r = h + (s - h) * t;
    const size = 2.6 + 2.2 * (0.5 + 0.5 * noise(i * 1.7, 3.3, 9));
    green(Math.cos(a) * r, Math.sin(a) * r, size, "near");
    if (i % 7 === 0) green(Math.cos(a) * r, Math.sin(a) * r, 8, "far");
  }
  for (const [x, z] of [
    [11, 55],
    [-25, 54],
    [-16, 70],
    [-21, 68],
    [50, 61],
    [56, 42],
    [27, 67],
    [21, 84],
    [29, 80],
    [66, 70],
    [65, 74],
    [73, -24],
    [86, -47],
    [67, -54],
    [-75, -8],
    [-72, 15],
    [-85, 12],
    [-90, 20],
    [-100, 30],
  ] as const)
    green(x, z, 3.2, "near");
}

// --- walls and village ---
/** From the gate of the town up to the tower in the north, then from the gate west to Gabriel's Tower: x, z, height of the top. */
const WALLS: readonly (readonly (readonly [number, number, number])[])[] = [
  [
    [18, 115, 14],
    [50, 114, 14],
    [67, 110, 15],
    [92, 99, 15],
    [119, 84, 16],
    [128, 66, 15],
    [135, 46, 15],
    [141, 24, 16],
    [138, 6, 15],
    [138, -22, 17],
    [140, -40, 18],
    [134, -52, 18],
    [116, -55, 22],
    [104, -66, 27],
    [92, -80, 30],
    [77, -87, 33],
    [66, -72, 38],
    [56, -50, 46],
    [50, -30, 54],
  ],
  [
    [18, 115, 14],
    [-11, 111, 13],
    [-38, 102, 13],
    [-64, 100, 12],
    [-80, 88, 12],
    [-92, 72, 12],
    [-107, 54, 13],
  ],
];
function ramparts(kit: Kit): void {
  for (const line of WALLS)
    line.slice(1).forEach(([bx, bz, bt], i) => {
      const [ax, az, top] = line[i]!;
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 12));
      for (let k = 0; k < n; k++) {
        const p = (t: number): [number, number, number] => [
          ax + (bx - ax) * t,
          az + (bz - az) * t,
          top + (bt - top) * t,
        ];
        const [u, v] = [p(k / n), p((k + 1) / n)];
        const foot = Math.min(rockAt(u[0], u[1]), rockAt(v[0], v[1])) - 12;
        const y = (Math.min(u[2], v[2]) + foot) / 2;
        kit
          .near(STONE)
          .bar(at(u[0], y, u[1]), at(v[0], y, v[1]), 2.6, Math.min(u[2], v[2]) - foot, true);
        // The parapet stands out on small corbels.
        kit
          .near("dryStone")
          .bar(
            at(u[0], Math.min(u[2], v[2]) - 1.3, u[1]),
            at(v[0], Math.min(u[2], v[2]) - 1.3, v[1]),
            3.5,
            0.5,
            true,
          );
        for (let m = 0; m < 4; m++) {
          const q = (w: number): V3 => {
            const s = (m + w) / 4;
            return at(
              u[0] + (v[0] - u[0]) * s,
              Math.min(u[2], v[2]) + 0.55,
              u[1] + (v[1] - u[1]) * s,
            );
          };
          kit.near(STONE).bar(q(0.15), q(0.75), 3.2, 1.3, true);
        }
      }
      const low = Math.min(rockAt(ax, az), rockAt(bx, bz)) - 14;
      const mid = (Math.min(top, bt) + low) / 2;
      kit.far(STONE).bar(at(ax, mid, az), at(bx, mid, bz), 3, Math.min(top, bt) - low, true);
      if (i % 2 === 0) kit.solid(at(ax, top / 2, az), at(bx, top / 2, bz), 4, top, STAND);
    });
  const round = (x: number, z: number, r: number, to: number, roof = 0): void => {
    const [u, v] = on(x, z);
    tower(kit, {
      x: u,
      z: v,
      r,
      from: -6,
      to,
      wall: STONE,
      trim: "dryStone",
      roof,
      cover: "slate",
      head: [0.7, 2.6],
      battlements: !roof,
      slits: [to * 0.45],
      around: 5,
    });
    kit.solid([u, 0, v], [u, to + roof * 0.5, v], r * 1.8, r * 1.8, STAND);
  };
  round(119, 84, 6.2, 19);
  round(68, 110, 4.6, 18, 7);
  round(141, 24, 7, 18);
  round(138, -22, 5.6, 21);
  round(77, -87, 6.4, 38);
  round(20, 114, 4.4, 19, 8);
  round(8, 113, 4, 16, 6);
  // Gabriel's Tower in the west; the hut on it was a windmill, then a beacon.
  round(-107, 54, 8, 15);
  const [u, v] = on(-107, 54);
  tower(kit, {
    x: u,
    z: v,
    r: 2,
    from: 14,
    to: 19.5,
    wall: STONE,
    trim: "dryStone",
    roof: 3,
    cover: "slate",
    sides: 10,
  });
  // The bastion looks at the tide like the bow of a ship.
  kit.both(STONE).walls(
    plan([
      [126, -58],
      [143, -57],
      [146, -44],
      [139, -32],
      [128, -38],
    ]),
    { from: -6, to: 17 },
  );
}

function village(kit: Kit): void {
  VILLAGE.forEach(([x, z, long, wide, turn], i) => {
    const a = turn / DEG;
    const [u, v] = [
      [Math.cos(a), Math.sin(a)],
      [-Math.sin(a), Math.cos(a)],
    ] as const;
    const corner = (p: number, q: number): P2 =>
      on(
        x + (u[0]! * p * long + v[0]! * q * wide) / 2,
        z + (u[1]! * p * long + v[1]! * q * wide) / 2,
      );
    const ground = rockAt(x, z);
    const big = long * wide;
    const high = wide < 3.5 ? 3.5 : big < 60 ? 7 : big > 220 ? 8 : 9.5 + ((i * 0.618) % 1) * 2.5;
    const low = Math.min(
      ...(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const
      ).map(([p, q]) =>
        rockAt(
          x + (u[0]! * p * long + v[0]! * q * wide) / 2,
          z + (u[1]! * p * long + v[1]! * q * wide) / 2,
        ),
      ),
    );
    const square: [P2, P2, P2, P2] = [corner(-1, -1), corner(-1, 1), corner(1, 1), corner(1, -1)];
    const wall: StuffName = i % 7 === 3 ? "ligCream" : i % 5 === 1 ? "dryStone" : "granite";
    gabled(kit, square, {
      from: low - 2,
      eaves: ground + high,
      rise: Math.min(6.5, wide * 0.62),
      wall,
      roof: "slate",
      trim: "dryStone",
    });
    windows(
      kit,
      square,
      [0, 1, 2]
        .filter((k) => k * 3 + 3 < high)
        .map((k) => ({
          y: ground + 1.2 + k * 3,
          w: 0.9,
          h: 1.4,
          bay: 3,
          flat: true,
          frame: "marble" as const,
        })),
      { least: 4, small: true },
    );
    // A chimney on one gable.
    const [px, pz] = corner(-0.86, 0);
    kit
      .near("granite")
      .box([px, ground + high + Math.min(6.5, wide * 0.62) + 0.6, pz], [1, 2.6, 1.3]);
    const [qx, qz] = corner(0.86, 0);
    if (i % 4 === 0) kit.solid([px, ground, pz], [qx, ground, qz], wide, high * 1.6, STAND);
  });
  // The parish church of Saint Peter, half in the rock.
  const a = on(99, -11);
  const g = rockAt(99, -11);
  const box = (x: number, z: number, w: number, d: number): [P2, P2, P2, P2] => [
    [a[0] + x - w / 2, a[1] + z - d / 2],
    [a[0] + x - w / 2, a[1] + z + d / 2],
    [a[0] + x + w / 2, a[1] + z + d / 2],
    [a[0] + x + w / 2, a[1] + z - d / 2],
  ];
  gabled(kit, box(0, 0, 20, 8), { from: g - 8, eaves: g + 8, rise: 6, wall: STONE, roof: "slate" });
  gabled(kit, box(2, 7, 15, 6), {
    from: g - 8,
    eaves: g + 6,
    rise: 4.5,
    wall: STONE,
    roof: "slate",
  });
  kit.both(STONE).walls(rect(a[0] - 6, a[1] - 5, 5, 5), { from: g - 8, to: g + 16, top: false });
  kit.both("slate").walls(rect(a[0] - 6, a[1] - 5, 5.8, 5.8), {
    from: g + 16,
    to: g + 21,
    into: rect(a[0] - 6, a[1] - 5, 0.3, 3),
  });
}

// --- the abbey ---
const buttress = (
  kit: Kit,
  x: number,
  z: number,
  from: number,
  to: number,
  out: P2,
  deep: number,
  wide = 1.5,
): void => {
  const c: V3 = [x + (out[0] * deep) / 2, (from + to) / 2, z + (out[1] * deep) / 2];
  kit.near(STONE).box(c, out[0] ? [deep, to - from, wide] : [wide, to - from, deep]);
  kit
    .near("slate")
    .box(
      [c[0], to + 0.2, c[2]],
      out[0] ? [deep + 0.2, 0.4, wide + 0.3] : [wide + 0.3, 0.4, deep + 0.2],
    );
};
const pinnacle = (kit: Kit, x: number, y: number, z: number, r: number, high: number): void => {
  kit
    .near(STONE)
    .walls(rect(x, z, r * 1.6, r * 1.6), { from: y - 2, to: y + high * 0.4, top: false });
  kit.near(STONE).walls(circle(x, z, r * 1.15, 4, Math.PI / 4), {
    from: y + high * 0.4,
    to: y + high,
    into: circle(x, z, 0.06, 4, Math.PI / 4),
  });
};

function church(kit: Kit): void {
  const F = FLOOR;
  // What carries it on the top of the rock: crypts under the choir, the arms and the front.
  kit.both(STONE).walls(
    [
      [-30, -10.5],
      [-8, -10.5],
      [-8, -21],
      [8, -21],
      [8, -12],
      [30, -12],
      [37, -5],
      [37, 5],
      [30, 12],
      [8, 12],
      [8, 21],
      [-8, 21],
      [-8, 10.5],
      [-30, 10.5],
    ],
    { from: 42, to: F },
  );
  // Nave with aisles, 11th century; the front of 1780.
  const box = (x0: number, x1: number, z0: number, z1: number): [P2, P2, P2, P2] => [
    [x0, z0],
    [x0, z1],
    [x1, z1],
    [x1, z0],
  ];
  kit.both(STONE).walls(rect(-18, 0, 24, 19), { from: F - 1, to: F + 8, top: false });
  for (const k of [-1, 1])
    kit.both("slate").facing(
      [
        [-30.3, F + 7.8, k * 9.9],
        [-6, F + 7.8, k * 9.9],
        [-6, F + 11, k * 5.4],
        [-30.3, F + 11, k * 5.4],
      ],
      [0, 1, k],
    );
  gabled(kit, box(-29.6, -5, -5.5, 5.5), {
    from: F + 6,
    eaves: F + 17,
    rise: 6.5,
    wall: STONE,
    roof: "slate",
  });
  windows(kit, box(-29.6, -5, -5.5, 5.5), [{ y: F + 12, w: 1.3, h: 3.2, bay: 3.6 }], {
    only: [1, 3],
  });
  windows(kit, rect(-18, 0, 24, 19), [{ y: F + 2.5, w: 1.3, h: 3, bay: 3.6 }]);
  windows(
    kit,
    box(-29.9, -5, -5.5, 5.5),
    [
      { y: F + 1, w: 2, h: 4.4, bay: 3.4 },
      { y: F + 10, w: 1.5, h: 4, bay: 3.2 },
    ],
    { only: [0] },
  );
  // The arms.
  gabled(
    kit,
    [
      [-5.5, -20.5],
      [5.5, -20.5],
      [5.5, 20.5],
      [-5.5, 20.5],
    ],
    { from: F - 1, eaves: F + 17, rise: 6.5, wall: STONE, roof: "slate" },
  );
  windows(
    kit,
    [
      [-5.5, -20.5],
      [5.5, -20.5],
      [5.5, 20.5],
      [-5.5, 20.5],
    ],
    [{ y: F + 8, w: 1.7, h: 5, bay: 3.8 }],
  );
  // The choir of about 1500: higher, all windows and stone lace.
  const apse = (r: number, x = 24): P2[] => [
    [5, -r],
    [x, -r],
    ...Array.from({ length: 6 }, (_, i): P2 => [
      x + Math.sin(((i + 0.5) / 6) * Math.PI) * r,
      -Math.cos(((i + 0.5) / 6) * Math.PI) * r,
    ]),
    [x, r],
    [5, r],
  ];
  kit.both(STONE).walls(apse(12), { from: F - 2, to: F + 8.5, top: false });
  kit.both("slate").walls(apse(12.3), { from: F + 8.5, to: F + 10.5, into: apse(6.6) });
  kit.both(STONE).walls(apse(6.4), { from: F + 8, to: F + 24, top: false });
  kit.both("slate").walls(apse(6.9), {
    from: F + 24,
    to: F + 33,
    into: [
      [5, -0.2],
      [23, -0.2],
      ...Array.from({ length: 6 }, (): P2 => [24, 0]),
      [23, 0.2],
      [5, 0.2],
    ],
  });
  windows(kit, apse(12), [{ y: F + 2, w: 2.2, h: 5, bay: 4.2, pane: "warmWindow" }], { least: 4 });
  windows(kit, apse(6.4), [{ y: F + 12, w: 2.3, h: 9.6, bay: 3.3, pane: "warmWindow" }], {
    least: 2.5,
  });
  kit.near(STONE).walls(apse(6.8), { from: F + 23.6, to: F + 25.2, top: false });
  const ribs: [number, number, number, number][] = [];
  for (const x of [8.5, 13.5, 18.5, 24])
    for (const k of [-1, 1]) ribs.push([x, k * 12.2, x, k * 6.6]);
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    ribs.push([
      24 + Math.sin(a) * 12.4,
      -Math.cos(a) * 12.4,
      24 + Math.sin(a) * 6.5,
      -Math.cos(a) * 6.5,
    ]);
  }
  for (const [x, z, ix, iz] of ribs) {
    kit.near(STONE).walls(rect(x, z, 1.5, 1.5), { from: F - 6, to: F + 16, top: false });
    pinnacle(kit, x, F + 16, z, 0.9, 7);
    pinnacle(kit, ix, F + 25, iz, 0.6, 5);
    for (const y of [0, 5]) {
      kit.near(STONE).bar([x, F + 11 + y, z], [(x + ix) / 2, F + 15.4 + y, (z + iz) / 2], 0.6, 0.9);
      kit
        .near(STONE)
        .bar([(x + ix) / 2, F + 15.4 + y, (z + iz) / 2], [ix, F + 17.4 + y, iz], 0.6, 0.9);
    }
  }
  // The tower and its spire of 1897, and on it the Archangel, gilded.
  kit.both(STONE).walls(rect(0, 0, 12.4, 12.4), { from: F + 8, to: F + 38, top: false });
  windows(kit, rect(0, 0, 12.4, 12.4), [
    { y: F + 25, w: 1.5, h: 5, bay: 2.9, pane: "black" },
    { y: F + 32, w: 1.1, h: 3.4, bay: 2.2, pane: "black" },
  ]);
  for (const y of [F + 24, F + 31, F + 37.6])
    kit.near(STONE).walls(rect(0, 0, 13.3, 13.3), { from: y, to: y + 0.7, bottom: true });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      buttress(kit, x * 6.2, z * 5.2, F + 16, F + 37, [x, 0], 1);
      buttress(kit, x * 5.2, z * 6.2, F + 16, F + 37, [0, z], 1);
      pinnacle(kit, x * 6, F + 38, z * 6, 1, 8);
    }
  const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);
  kit
    .both("leadGrey")
    .walls(eight(5.4), { from: F + 38, to: F + 42, into: eight(3.7), top: false });
  kit.both("leadGrey").walls(eight(3.7), { from: F + 42, to: F + 73, into: eight(0.28) });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pinnacle(kit, Math.cos(a) * 4.9, F + 41, Math.sin(a) * 4.9, 0.5, 6);
    // Crockets up the edges.
    for (let k = 1; k < 9; k++) {
      const r = 3.9 * (1 - k / 9.5);
      kit
        .near("leadGrey")
        .box(
          [Math.cos(a + Math.PI / 8) * r, F + 42 + k * 3.2, Math.sin(a + Math.PI / 8) * r],
          [0.4, 0.5, 0.4],
        );
    }
  }
  const gold = kit.both("gold");
  gold.lathe(
    [0, F + 72.6, 0],
    [
      [0, 0.35],
      [0.6, 0.75],
      [2.4, 0.5],
      [3, 0.2],
      [3.4, 0.35],
      [3.9, 0.05],
    ],
    7,
  );
  for (const k of [-1, 1])
    gold.facing(
      [
        [0, F + 74.6, k * 0.3],
        [-0.3, F + 77.3, k * 1.7],
        [-0.2, F + 73.6, k * 1.2],
      ],
      [1, 0, 0],
    );
  gold.bar([0.3, F + 75.4, 0.5], [0.6, F + 78, 0.7], 0.14);
}

/** The Marvel: two houses of three floors each against the north side; on the western one lies the cloister. */
function marvel(kit: Kit): void {
  const west = plan([
    [-36, -32],
    [-34, -38],
    [-3, -43],
    [3, -22],
    [-28, -14],
    [-30, -24],
  ]);
  const north = plan([
    [-3, -43],
    [37, -49],
    [41, -28],
    [3, -21],
  ]) as [P2, P2, P2, P2];
  kit.both(STONE).walls(west, { from: 34, to: FLOOR, top: false });
  kit.both(STONE).walls(west, { from: FLOOR, to: FLOOR + 4.4, top: false });
  const roofOut = plan([
    [-34, -37.4],
    [-3, -42.6],
    [1.6, -22.6],
    [-28.6, -16],
  ]);
  const roofIn = plan([
    [-28.4, -33],
    [-7, -36.6],
    [-3.6, -27],
    [-24.4, -22],
  ]);
  roofOut.forEach((p, i) => {
    const [q, r, s] = [roofOut[(i + 1) % 4]!, roofIn[(i + 1) % 4]!, roofIn[i]!];
    kit.both("slate").facing(
      [
        [p[0], FLOOR + 6.6, p[1]],
        [q[0], FLOOR + 6.6, q[1]],
        [r[0], FLOOR + 3.4, r[1]],
        [s[0], FLOOR + 3.4, s[1]],
      ],
      [0, 1, 0],
    );
    // Slim columns two by two around the garden.
    for (let k = 0; k < 9; k++) {
      const t = k / 9;
      kit
        .near("marble")
        .box([s[0] + (r[0] - s[0]) * t, FLOOR + 1.7, s[1] + (r[1] - s[1]) * t], [0.3, 3.4, 0.3]);
    }
  });
  kit.both("lawn").flat(roofIn, FLOOR + 0.3);
  // The eastern house: almonry, hall of the guests, and the refectory with its row of narrow windows.
  gabled(kit, [north[1], north[2], north[3], north[0]], {
    from: 34,
    eaves: FLOOR + 12,
    rise: 9,
    wall: STONE,
    roof: "slate",
  });
  windows(
    kit,
    north,
    [
      { y: FLOOR + 3, w: 0.9, h: 6, bay: 2.1 },
      { y: FLOOR - 13, w: 1.5, h: 6.5, bay: 5.4 },
      { y: FLOOR - 24, w: 1, h: 3, bay: 5.4 },
    ],
    { only: [0] },
  );
  windows(
    kit,
    west,
    [
      { y: FLOOR - 13, w: 1.8, h: 5, bay: 5.8 },
      { y: FLOOR - 25, w: 1, h: 3, bay: 5.8 },
      { y: FLOOR - 1, w: 1.1, h: 2, bay: 4 },
    ],
    { only: [0, 1] },
  );
  for (const [a, b, n, top] of [
    [[-34, -38], [-3, -43], 6, FLOOR - 4],
    [[-3, -43], [37, -49], 7, FLOOR + 6],
  ] as const)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [x, z] = on(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      const d = on(a[0] + (b[0] - a[0]) * t + 0.16 * 10, a[1] + (b[1] - a[1]) * t - 10);
      const l = Math.hypot(d[0] - x, d[1] - z);
      const [ux, uz] = [(d[0] - x) / l, (d[1] - z) / l];
      kit.both(STONE).bar([x + ux, 34, z + uz], [x + ux, top, z + uz], 1.7, 2.6, true);
      kit
        .near(STONE)
        .bar([x + ux * 2, 30, z + uz * 2], [x + ux * 2, top - 20, z + uz * 2], 1.9, 3, true);
    }
  const [cx, cz] = on(43, -35);
  tower(kit, {
    x: cx,
    z: cz,
    r: 2.3,
    from: 40,
    to: FLOOR + 14,
    wall: STONE,
    trim: "dryStone",
    roof: 7,
    cover: "slate",
    sides: 8,
    slits: [60, 72, 84],
  });
}

/** The abbot's houses along the south side, the gate in the east, the terrace and the old guest houses in the west. */
function aroundIt(kit: Kit): void {
  const house = (
    p: [P2, P2, P2, P2],
    from: number,
    eaves: number,
    rise: number,
    rows: readonly number[],
  ): void => {
    const q = plan(p) as [P2, P2, P2, P2];
    gabled(kit, q, { from, eaves, rise, wall: STONE, roof: "slate" });
    windows(
      kit,
      q,
      rows.map((y) => ({ y, w: 1.1, h: 2.2, bay: 4, flat: true })),
      { least: 7 },
    );
  };
  house(
    [
      [-4, 26],
      [-2, 35],
      [14, 31],
      [12, 20],
    ],
    34,
    68,
    7,
    [48, 56, 62],
  );
  house(
    [
      [12, 21],
      [14, 31],
      [28, 26],
      [25, 15],
    ],
    34,
    73,
    8,
    [46, 54, 61, 67],
  );
  house(
    [
      [25, 15],
      [28, 26],
      [41, 17],
      [36, 9],
    ],
    36,
    70,
    7.5,
    [48, 56, 63],
  );
  house(
    [
      [32, 8],
      [41, 15],
      [47, -3],
      [37, -6],
    ],
    38,
    69,
    7,
    [50, 58, 63],
  );
  house(
    [
      [33, -17],
      [34, -5],
      [53, -4],
      [54, -16],
    ],
    40,
    69,
    8,
    [52, 59, 64],
  );
  for (const [x, z] of [
    [14, 31],
    [28, 26],
    [2, 34],
    [21, 28.5],
    [35, 21.5],
  ] as const) {
    const [u, v] = on(x, z);
    kit.near(STONE).walls(rect(u, v, 2, 2), { from: 32, to: 62, into: rect(u, v, 1.5, 1.5) });
  }
  // The little castle before the gate: two round turrets like cannons on end.
  for (const [x, z] of [
    [53, -24],
    [51.5, -17.5],
  ] as const) {
    const [u, v] = on(x, z);
    tower(kit, {
      x: u,
      z: v,
      r: 2.3,
      from: 36,
      to: 64,
      wall: STONE,
      trim: "dryStone",
      head: [0.5, 2],
      battlements: true,
    });
  }
  kit.both(STONE).walls(
    plan([
      [45, -26],
      [53, -25],
      [52, -17],
      [45, -17],
    ]),
    { from: 38, to: 62 },
  );
  // The terrace before the church, open to the west; under it walls as high as houses.
  const terrace = plan([
    [-29, -2],
    [-34, -12],
    [-54, -5],
    [-61, 12],
    [-58, 21],
    [-40, 21],
    [-23, 16],
  ]);
  kit.both(STONE).walls(terrace, { from: 40, to: FLOOR });
  kit.near(STONE).walls(terrace, { from: FLOOR, to: FLOOR + 1.1, top: false });
  kit.near("dryStone").flat(terrace, FLOOR + 0.06);
  terrace.slice(1, 5).forEach((a, i) => {
    const b = terrace[i + 2]!;
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5.5);
    for (let k = 0; k <= n; k++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      kit.near(STONE).walls(rect(x, z, 2.6, 2.6), {
        from: 32,
        to: FLOOR - 5 - (k % 2) * 6,
        into: rect(x, z, 1.8, 1.8),
      });
    }
  });
  windows(kit, terrace, [
    { y: 50, w: 1, h: 2.2, bay: 5.5 },
    { y: 62, w: 1.2, h: 3, bay: 5.5 },
  ]);
  house(
    [
      [-61, 20],
      [-61, 35],
      [-32, 38],
      [-30, 22],
    ],
    34,
    63,
    6,
    [46, 54],
  );
  for (let i = 0; i < 6; i++) {
    const [u, v] = on(-58 + i * 5.4, 36.4 + i * 0.4);
    kit.near(STONE).walls(rect(u, v, 1.8, 3.4), { from: 30, to: 58, into: rect(u, v, 1.5, 1.6) });
  }
  // The great ramp on which goods were hauled up by a wheel that prisoners trod.
  kit.near("granite").bar(at(6, 58, 34), at(14, 22, 62), 2.4, 1.2, true);
}

export const mont: Model = {
  id: "mont",
  marks: [1],
  at: [MIDDLE[0] + CROSSING[0], 0, MIDDLE[1] + CROSSING[1]],
  bearing: BEARING,
  far: 2600,
  build(kit) {
    rock(kit, "near", 200, 18);
    rock(kit, "far", 22, 3);
    trees(kit);
    ramparts(kit);
    village(kit);
    church(kit);
    marvel(kit);
    aroundIt(kit);
    // To fly into: the rock in steps, the abbey, the tower.
    kit.solid(at(-110, 8, 8), at(120, 8, 8), 150, 18, ERASE | STAND);
    kit.solid(at(-80, 20, 2), at(80, 20, 2), 120, 24, ERASE | STAND);
    kit.solid([-34, 55, -2], [42, 55, -2], 74, 48, ERASE | STAND);
    kit.solid([-30, 88, 0], [34, 88, 0], 20, 26, STAND);
    kit.solid([0, 84, -22], [0, 84, 22], 12, 32, STAND);
    kit.solid([0, 90, 0], [0, 122, 0], 13, 13, STAND);
    kit.solid([0, 122, 0], [0, 156, 0], 4, 4);
  },
};
