/** What is on the islands. Pim walks in front at z 0.9, things lie at z 0, what is built stands behind. */
import { growBush, growTree } from "@vektor/plants";
import type { MaterialId, MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { KNOT, RADIUS, VILLAGE, WICK } from "../core/level";
import { ball, blade, limb, turned } from "../look/forms";
import { Model, random } from "../look/kit";
import { grass, ground, lift, rig, trails, type Shape } from "./ground";
import { house, lantern, pane, placed } from "./houses";
import type { Stock } from "./stock";

const TAU = Math.PI * 2;
export type Built = [MaterialId, MeshData][];
/** A grown plant at its place. */
function plant(
  level: { wood: MeshData | null; leaves: MeshData | null },
  bark: MaterialId,
  leaves: MaterialId,
  [x, y, z]: V3,
  size: number,
  yaw: number,
): Built {
  const out: Built = [];
  for (const [data, material] of [
    [level.wood, bark],
    [level.leaves, leaves],
  ] as const) {
    if (!data) continue;
    const v = data.vertices.slice();
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    for (let i = 0; i < v.length; i += 8) {
      const [a, b] = [v[i]!, v[i + 2]!];
      v[i] = (a * c + b * s) * size + x;
      v[i + 1] = v[i + 1]! * size + y;
      v[i + 2] = (b * c - a * s) * size + z;
      const [p, q] = [v[i + 3]!, v[i + 5]!];
      v[i + 3] = p * c + q * s;
      v[i + 5] = q * c - p * s;
    }
    out.push([material, { vertices: v, indices: data.indices.slice() }]);
  }
  return out;
}
const base = (seed: number, hill = 0.4, deep = 2.3): Shape => ({
  radius: RADIUS,
  deep,
  seed,
  hill,
});

function cabbage(m: Model, s: Stock, at: V3, size: number, seed: number): void {
  const luck = random(seed);
  ball(m.round(s.cabbageLight), [at[0], at[1] + 0.13 * size, at[2]], [0.13 * size, 0.12 * size, 0.13 * size], 12); // prettier-ignore
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4 + luck();
    const out = (k < 5 ? 0.17 : 0.27) * size;
    blade(
      m.round(k < 5 ? s.cabbageLight : s.cabbage),
      [at[0] + Math.sin(a) * 0.05, at[1] + 0.02, at[2] + Math.cos(a) * 0.05],
      [at[0] + Math.sin(a) * out, at[1] + (k < 5 ? 0.25 : 0.13) * size, at[2] + Math.cos(a) * out],
      [-Math.sin(a), 1, -Math.cos(a)],
      0.1 * size,
      [0.4, 0.9, 1.1, 0.95, 0.4],
      0.05,
    );
  }
}

/** Beans that climb on poles. */
function beans(m: Model, s: Stock, x: number, z: number, y: number, seed: number): void {
  const luck = random(seed);
  const top: V3 = [x, y + 1.75, z];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    const foot: V3 = [x + Math.sin(a) * 0.32, y, z + Math.cos(a) * 0.32];
    const tip: V3 = [x - Math.sin(a) * 0.06, top[1] + 0.1, z - Math.cos(a) * 0.06];
    limb(m.round(s.wood), [foot, tip], [0.02, 0.014], 6);
    for (let i = 0; i < 22; i++) {
      const t = i / 22;
      const p: V3 = [
        foot[0] + (tip[0] - foot[0]) * t,
        foot[1] + (tip[1] - foot[1]) * t,
        foot[2] + (tip[2] - foot[2]) * t,
      ];
      const b = i * 2.1 + k;
      blade(
        m.round(luck() < 0.3 ? s.cabbageLight : s.vine),
        p,
        [p[0] + Math.sin(b) * 0.15, p[1] - 0.03, p[2] + Math.cos(b) * 0.15],
        [0, 1, 0.3],
        0.055,
      );
      if (luck() < 0.12)
        ball(m.round(s.poppy), [p[0] + Math.sin(b) * 0.09, p[1] + 0.05, p[2] + Math.cos(b) * 0.09], [0.03, 0.035, 0.03], 7); // prettier-ignore
    }
  }
}

function fence(m: Model, s: Stock, R: number, from: number, to: number, shape: Shape): void {
  const n = Math.round((to - from) * R * 3.4);
  const at = (i: number): V3 => {
    const a = from + ((to - from) * i) / n;
    const [x, z] = [Math.sin(a) * R, Math.cos(a) * R];
    return [x, lift(x, z, shape), z];
  };
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = at(i);
    const a = from + ((to - from) * i) / n;
    m.flat(s.white).box([x, y + 0.2 + 0.015 * Math.sin(i * 7), z], [0.045, 0.22, 0.014], 0.01, a);
  }
  for (const h of [0.12, 0.3])
    m.round(s.white).pipe(
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const [x, y, z] = at(i);
        return [x * 0.99, y + h, z * 0.99];
      }),
      0.016,
      5,
    );
}

function garden(s: Stock, many: number): Built {
  const m = new Model();
  const shape = base(3);
  ground(m, s, shape);
  rig(m, s, RADIUS);
  trails(m, s, shape);
  // Beds with rows of cabbages.
  const y = (x: number, z: number): number => lift(x, z, shape);
  for (const [z, from, to] of [
    [-1.55, -0.5, 2.6],
    [-2.2, -0.4, 2.3],
  ] as const) {
    m.round(s.path).pipe(
      Array.from({ length: 9 }, (_, i): V3 => {
        const x = from - 0.25 + ((to - from + 0.5) * i) / 8;
        return [x, y(x, z) - 0.06, z];
      }),
      0.19,
      10,
    );
    for (let x = from; x <= to; x += 0.56) cabbage(m, s, [x, y(x, z) + 0.08, z], 0.95, x * 31 + 4);
  }
  beans(m, s, 0.25, -2.85, y(0.25, -2.85), 5);
  beans(m, s, 1.25, -2.8, y(1.25, -2.8), 8);
  house(m, s, [-1.75, 0.05, -2.0], 0.42, {
    w: 0.82,
    h: 1.15,
    d: 0.62,
    peak: 0.72,
    wall: s.wood,
    roof: s.slate,
    chimney: true,
  });
  // A watering can and a spade by the shed.
  turned(
    m.round(s.brassPlain),
    [-0.62, 0, -1.25],
    [
      [0, 0],
      [0, 0.15],
      [0.24, 0.13],
      [0.24, 0.11],
      [0.05, 0.1],
    ],
    16,
  );
  limb(m.round(s.brassPlain), [[-0.5, 0.06, -1.25], [-0.32, 0.17, -1.22], [-0.24, 0.29, -1.2]], [0.03, 0.022, 0.03], 8); // prettier-ignore
  fence(m, s, RADIUS - 0.18, Math.PI * 0.62, Math.PI * 1.38, shape);
  grass(m, s, shape, many, (x, z) => z > -1.1 || Math.hypot(x, z) > 3.2, [
    s.poppy,
    s.corn,
    s.white,
  ]);
  lantern(m, s, [-1.05, 1.22, -1.05], 0.9);
  limb(m.round(s.dark), [[-1.12, 1.1, -1.42], [-1.08, 1.24, -1.25], [-1.05, 1.22, -1.05]], [0.02, 0.018, 0.014], 6); // prettier-ignore
  return m.meshes(50);
}

function orchard(s: Stock, many: number): Built {
  const m = new Model();
  const shape = base(7, 0.55, 2.7);
  ground(m, s, shape);
  rig(m, s, RADIUS);
  trails(m, s, shape);
  const luck = random(12);
  const trees: [V3, number, number][] = [
    [[-1.3, 0.1, -1.95], 0.98, 0.7],
    [[1.75, 0.1, -2.15], 0.8, 2.6],
  ];
  const out: Built = [];
  for (const [at, size, yaw] of trees) {
    out.push(...plant(growTree(3, yaw > 1 ? 1 : 0).levels[0]!, s.bark, s.crown, at, size, yaw));
    for (let i = 0; i < 26; i++) {
      const a = luck() * TAU;
      const r = (1.15 + 0.65 * luck()) * size;
      const h = (2.2 + 1.5 * luck()) * size;
      const p: V3 = [at[0] + Math.sin(a) * r, h, at[2] + Math.cos(a) * r * 0.9];
      ball(m.round(s.apple), p, [0.085, 0.08, 0.085], 10);
      limb(m.round(s.bark), [p, [p[0], p[1] + 0.13, p[2]]], [0.008, 0.006], 4);
    }
  }
  for (const [x, z] of [
    [-2.3, 1.75],
    [-0.6, -1.2],
    [0.7, 1.85],
    [2.4, -1.1],
    [0.2, -1.6],
  ] as const)
    // prettier-ignore
    ball(m.round(s.apple), [x, lift(x, z, shape) + 0.07, z], [0.085, 0.08, 0.085], 10);
  // A skep for the bees, on a bench.
  m.flat(s.wood).box([0.42, 0.42, -2.35], [0.42, 0.03, 0.24], 0.01);
  for (const k of [-1, 1])
    m.flat(s.wood).box([0.42 + k * 0.33, 0.22, -2.35], [0.03, 0.2, 0.2], 0.01);
  for (let i = 0; i < 7; i++) {
    const r = 0.27 * Math.sqrt(Math.max(0.03, 1 - (i / 7) ** 2.2));
    const hoop = Array.from({ length: 25 }, (_, k): V3 => {
      const a = (k / 24) * TAU;
      return [0.42 + Math.sin(a) * r, 0.5 + i * 0.075, -2.35 + Math.cos(a) * r];
    });
    m.round(s.straw).pipe(hoop, 0.045, 8);
  }
  ball(m.round(s.cap), [0.42, 0.55, -2.06], [0.07, 0.05, 0.03], 10);
  // A ladder against the tree.
  for (const k of [-1, 1]) limb(m.round(s.wood), [[-0.75 + k * 0.14, 0, -1.2], [-1.0 + k * 0.1, 2.0, -1.75]], [0.024, 0.02], 6); // prettier-ignore
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const w = 0.14 - 0.04 * t;
    const mid = -0.75 - 0.25 * t;
    m.round(s.wood).pipe([[mid - w, 2 * t, -1.2 - 0.55 * t], [mid + w, 2 * t, -1.2 - 0.55 * t]], 0.016, 6); // prettier-ignore
  }
  grass(m, s, shape, many * 1.3, () => true, [s.yellow, s.white]);
  lantern(m, s, [2.6, 1.5, -1.0], 0.9);
  limb(m.round(s.dark), [[2.95, 0, -1.2], [2.93, 1.45, -1.2], [2.8, 1.62, -1.1], [2.6, 1.5, -1]], [0.035, 0.028, 0.02, 0.014], 7); // prettier-ignore
  return [...m.meshes(50), ...out];
}

/** The middle of the sails. */
export const SAILS: V3 = [-0.75, 3.05, -1.18];
function windmill(s: Stock, many: number): Built {
  const m = new Model();
  const shape = base(11, 0.35, 2.4);
  ground(m, s, shape);
  rig(m, s, RADIUS);
  trails(m, s, shape);
  const at: V3 = [-0.75, 0.05, -2.2];
  turned(
    m.round(s.plaster),
    at,
    [
      [-0.1, 1.02],
      [0.0, 1.02],
      [0.9, 0.86],
      [1.9, 0.7],
      [2.6, 0.62],
    ],
    28,
  );
  turned(
    m.round(s.rock),
    at,
    [
      [-0.1, 1.1],
      [0.22, 1.08],
      [0.26, 1.0],
    ],
    28,
  );
  turned(
    m.round(s.wood),
    at,
    [
      [2.52, 0.6],
      [2.52, 0.78],
      [2.6, 0.78],
      [2.62, 0.7],
    ],
    28,
  );
  turned(
    m.round(s.tile),
    at,
    [
      [2.6, 0.76],
      [2.8, 0.73],
      [3.15, 0.55],
      [3.4, 0.28],
      [3.5, 0.06],
      [3.62, 0.03],
      [3.62, 0],
    ],
    24,
  );
  ball(m.round(s.brassPlain), [at[0], 3.72, at[2]], [0.06, 0.06, 0.06], 12);
  m.round(s.dark).pipe([[at[0], SAILS[1], at[2]], [...SAILS]], 0.07, 10);
  m.flat(s.blue).box([at[0] - 0.1, 0.5, at[2] + 0.98], [0.24, 0.45, 0.05], 0.02);
  m.flat(s.dark).box([at[0] - 0.1, 0.98, at[2] + 0.94], [0.3, 0.04, 0.06], 0.01);
  ball(m.round(s.brassPlain), [at[0] + 0.08, 0.48, at[2] + 1.05], [0.025, 0.025, 0.025], 8);
  pane(m, s, [at[0] + 0.05, 1.55, at[2] + 0.755], 0.15, 0.19);
  // Wheat, and sheaves of it.
  const luck = random(40);
  for (let i = 0; i < many * 0.9; i++) {
    const [x, z] = [0.35 + luck() * 2.7, -1.25 - luck() * 1.75];
    if (Math.hypot(x, z) > 3.4) continue;
    const tall = 0.55 + 0.2 * luck();
    const y = lift(x, z, shape);
    const lean = 0.12 * Math.sin(x * 2) + 0.05;
    const tip: V3 = [x + lean, y + tall, z + 0.03];
    limb(m.round(s.wheat), [[x, y, z], tip], [0.008, 0.006], 3);
    limb(m.round(s.wheat), [tip, [tip[0] + 0.03, tip[1] + 0.07, z], [tip[0] + 0.07, tip[1] + 0.12, z]], [0.012, 0.025, 0.004], 5); // prettier-ignore
  }
  for (const [x, z] of [
    [-2.3, -1.3],
    [-2.65, -1.75],
  ] as const)
    placed(m, [x, 0, z], x, (p) => {
      for (let k = 0; k < 30; k++) {
        const [a, r] = [k * 2.4, 0.03 * Math.sqrt(k)];
        limb(p.round(s.wheat), [[Math.sin(a) * r * 1.4, 0, Math.cos(a) * r * 1.4], [Math.sin(a) * r * 0.6, 0.36, Math.cos(a) * r * 0.6], [Math.sin(a) * r * 1.9, 0.72, Math.cos(a) * r * 1.9]], [0.018, 0.016, 0.03], 5); // prettier-ignore
      }
      turned(p.round(s.rope), [0, 0.33, 0], [[0, 0.11], [0.03, 0.125], [0.06, 0.11]], 14); // prettier-ignore
    });
  grass(m, s, shape, many, (x, z) => z > -1.1 || x < 0.2, [s.poppy, s.corn]);
  lantern(m, s, [at[0] - 0.62, 1.35, at[2] + 1.05], 0.8);
  limb(m.round(s.dark), [[at[0] - 0.55, 1.3, at[2] + 0.55], [at[0] - 0.6, 1.42, at[2] + 0.85], [at[0] - 0.62, 1.35, at[2] + 1.05]], [0.02, 0.018, 0.014], 6); // prettier-ignore
  return m.meshes(50);
}
export function sails(s: Stock): Built {
  const m = new Model();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const at = (along: number, side: number, z = 0): V3 => [
      Math.sin(a) * along + Math.cos(a) * side,
      Math.cos(a) * along - Math.sin(a) * side,
      z,
    ];
    m.round(s.dark).pipe([at(0, 0), at(1.85, 0)], 0.032, 6);
    m.round(s.wood).pipe([at(0.4, 0.36, 0.05), at(1.8, 0.36, 0.05)], 0.014, 5);
    for (let i = 0; i <= 8; i++)
      m.round(s.wood).pipe([at(0.4 + i * 0.175, -0.05), at(0.4 + i * 0.175, 0.37, 0.05)], 0.012, 5);
    const cloth = Array.from({ length: 9 }, (_, i) =>
      Array.from({ length: 5 }, (__, j) =>
        at(
          0.42 + i * 0.17,
          0.02 + j * 0.083,
          0.035 + 0.05 * Math.sin((j / 4) * Math.PI) + j * 0.008,
        ),
      ),
    );
    m.round(s.linen).grid(cloth);
    m.round(s.linen).grid(cloth.toReversed());
  }
  ball(m.round(s.brassPlain), [0, 0, 0.05], [0.11, 0.11, 0.09], 14);
  return m.meshes(50);
}

function washhouse(s: Stock, many: number): Built {
  const m = new Model();
  const shape = base(17, 0.3, 1.5);
  ground(m, s, shape);
  rig(m, s, RADIUS);
  trails(m, s, shape);
  house(m, s, [-1.45, 0.05, -2.15], 0.16, {
    w: 1.05,
    h: 1.2,
    d: 0.65,
    peak: 0.75,
    wall: s.plaster,
    roof: s.tile,
    chimney: true,
  });
  // A basin of stone with water in it.
  turned(
    m.round(s.rock),
    [0.95, 0, -2.3],
    [
      [0, 0.74],
      [0.3, 0.72],
      [0.34, 0.66],
      [0.32, 0.56],
      [0.1, 0.54],
    ],
    30,
  );
  turned(m.round(s.pool), [0.95, 0.24, -2.3], [[0, 0.57], [0, 0.001]], 30); // prettier-ignore
  // The line, and what hangs on it.
  const posts = [-0.35, 2.9].map((x): V3 => [x, 1.7, -1.35]);
  for (const [x, y, z] of posts) {
    limb(
      m.round(s.dark),
      [
        [x, 0, z],
        [x, y + 0.1, z],
      ],
      [0.045, 0.032],
      8,
    );
    ball(m.round(s.brassPlain), [x, y + 0.14, z], [0.05, 0.05, 0.05], 10);
  }
  const line = (t: number): V3 => [
    posts[0]![0] + (posts[1]![0] - posts[0]![0]) * t,
    1.68 - 0.17 * Math.sin(t * Math.PI),
    -1.35,
  ];
  m.round(s.silk).pipe(
    Array.from({ length: 13 }, (_, i) => line(i / 12)),
    0.01,
    5,
  );
  for (const [t, wide, long, cloth] of [
    [0.1, 0.18, 0.78, s.linen],
    [0.33, 0.1, 0.5, s.pink],
    [0.48, 0.15, 0.66, s.sky],
    [0.7, 0.17, 0.82, s.linen],
  ] as const) {
    const rows = Array.from({ length: 9 }, (_, i) =>
      Array.from({ length: 11 }, (__, j): V3 => {
        const [x, y, z] = line(t + (wide * j) / 10);
        const down = (i / 8) * long;
        return [
          x + 0.05 * Math.sin(down * 3),
          y - down + 0.02 * Math.sin(j * 1.3),
          z + 0.06 * Math.sin(j * 1.1 + down * 2) * (0.3 + down) + 0.12 * down * down,
        ];
      }),
    ).toReversed();
    m.round(cloth).grid(rows);
    m.round(cloth).grid(rows.toReversed());
    for (const j of [0.08, 0.92]) {
      const [x, y, z] = line(t + wide * j);
      m.flat(s.wood).box([x, y - 0.02, z], [0.014, 0.05, 0.022], 0.005);
    }
  }
  // The cleat that the village is tied to: a post of brass with a wheel, a hoop in the ground around the thread.
  turned(
    m.round(s.brass),
    [KNOT, 0, 0.05],
    [
      [0, 0.3],
      [0.05, 0.3],
      [0.09, 0.22],
      [0.12, 0.09],
      [0.62, 0.075],
      [0.66, 0.13],
      [0.72, 0.13],
      [0.78, 0.06],
      [0.8, 0],
    ],
    20,
  );
  for (const k of [-1, 1])
    limb(m.round(s.brassPlain), [[KNOT, 0.45, 0.05], [KNOT + k * 0.24, 0.47, 0.05], [KNOT + k * 0.34, 0.56, 0.05]], [0.045, 0.04, 0.03], 9); // prettier-ignore
  grass(m, s, shape, many, (x, z) => Math.hypot(x - KNOT, z) > 0.45, [s.white, s.corn]);
  lantern(m, s, [-2.62, 1.32, -1.1], 0.9);
  limb(m.round(s.dark), [[-2.95, 0, -1.25], [-2.93, 1.3, -1.25], [-2.8, 1.44, -1.15], [-2.62, 1.32, -1.1]], [0.035, 0.028, 0.02, 0.014], 7); // prettier-ignore
  const bush = growBush(1).levels[0]!;
  return [...m.meshes(50), ...plant(bush, s.bark, s.brush, [2.55, 0, -2.0], 0.55, 1)];
}
/** The knot around the cleat, as long as nobody has undone it. */
export function knot(s: Stock): Built {
  const m = new Model();
  const turns = Array.from({ length: 60 }, (_, i): V3 => {
    const t = i / 59;
    const a = t * TAU * 5;
    const r = 0.115 + 0.02 * Math.sin(a * 2);
    return [KNOT + Math.sin(a) * r * 1.5, 0.3 + t * 0.26, 0.05 + Math.cos(a) * r];
  });
  m.round(s.rope).pipe(turns, 0.034, 7);
  m.round(s.rope).pipe([[KNOT + 0.12, 0.32, 0.1], [KNOT + 0.2, 0.16, 0.22], [KNOT + 0.12, 0.02, 0.3], [KNOT - 0.05, -0.1, 0.25]], 0.034, 7); // prettier-ignore
  return m.meshes(50);
}

/** From its own origin up to the island: threads and a basket's hoop. */
export function hawser(s: Stock): Built {
  const m = new Model();
  const top = VILLAGE.deep - 1.6;
  for (let k = 0; k < 4; k++) {
    const a = TAU / 8 + (k / 4) * TAU;
    m.round(s.silk).pipe(
      [
        [Math.sin(a) * 2.2, -0.1, Math.cos(a) * 2.2],
        [0, 3, 0],
      ],
      0.02,
      5,
    );
  }
  const twist = (phase: number): V3[] =>
    Array.from({ length: 80 }, (_, i): V3 => {
      const t = i / 79;
      const a = t * 60 + phase;
      return [Math.sin(a) * 0.03, 2.95 + (top - 2.9) * t, Math.cos(a) * 0.03];
    });
  m.round(s.rope).pipe(twist(0), 0.032, 5);
  m.round(s.rope).pipe(twist(Math.PI), 0.032, 5);
  ball(m.round(s.brassPlain), [0, 2.95, 0], [0.13, 0.17, 0.13], 14);
  return m.meshes(50);
}
export function village(s: Stock, many: number): Built {
  const m = new Model();
  const shape: Shape = { radius: 2.2, deep: 1.7, seed: 23, hill: 0.15 };
  ground(m, s, shape, s.path, 48);
  const hoop = Array.from({ length: 49 }, (_, k): V3 => {
    const a = (k / 48) * TAU;
    return [Math.sin(a) * 2.27, -0.18, Math.cos(a) * 2.27];
  });
  m.round(s.brass).pipe(hoop, 0.06, 8);
  const roofs = [s.tile, s.slate, s.red, s.tile, s.slate, s.tile];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5;
    const r = 1.35;
    house(m, s, [Math.sin(a) * r, 0, Math.cos(a) * r], a, {
      w: 0.42 + 0.06 * (k % 3),
      h: 0.62 + 0.12 * ((k * 2) % 3),
      d: 0.34,
      peak: 0.4,
      wall: k % 2 ? s.plaster : s.wood,
      roof: roofs[k]!,
      chimney: k % 2 === 0,
    });
  }
  // The bell tower in the middle.
  m.flat(s.plaster).box([0, 0.85, 0], [0.3, 0.85, 0.3], 0.02);
  pane(m, s, [0, 1.35, 0.305], 0.1, 0.16);
  turned(m.round(s.slate), [0, 1.7, 0], [[-0.02, 0.44], [0.05, 0.42], [0.5, 0.14], [0.95, 0.015], [0.95, 0]], 16); // prettier-ignore
  ball(m.round(s.brassPlain), [0, 2.7, 0], [0.05, 0.05, 0.05], 10);
  grass(m, s, shape, many * 0.4, (x, z) => Math.hypot(x, z) > 1.8, [s.poppy, s.white]);
  return m.meshes(50);
}
/** The sail that lets the village down gently. Its foot is the village's ground. */
export function canopy(s: Stock): Built {
  const m = new Model();
  const [n, R, y] = [32, 3.1, 4.4];
  for (let g = 0; g < 8; g++) {
    const rows = Array.from({ length: 9 }, (_, i) => {
      const e = (i / 8) * Math.PI * 0.47;
      return Array.from({ length: n / 8 + 1 }, (__, k): V3 => {
        const a = ((g * (n / 8) + k) / n) * TAU;
        const puff = 1 + 0.07 * Math.sin((k / (n / 8)) * Math.PI);
        return [
          Math.sin(a) * Math.cos(e) * R * puff,
          y + Math.sin(e) * 1.9 * puff,
          Math.cos(a) * Math.cos(e) * R * puff,
        ];
      });
    });
    const cloth = m.round(g % 2 ? s.linen : s.pink);
    cloth.grid(rows);
    cloth.grid(rows.toReversed());
    const a = (g / 8) * TAU;
    m.round(s.silk).pipe([[Math.sin(a) * R, y, Math.cos(a) * R], [Math.sin(a) * 2.2, -0.1, Math.cos(a) * 2.2]], 0.014, 5); // prettier-ignore
  }
  return m.meshes(60);
}

/** Where the light of the great lamp is, from the middle of its island. */
export const LIGHT: V3 = [WICK + 0.35, 2.95, -0.85];
function lamp(s: Stock, many: number): Built {
  const m = new Model();
  const shape = base(29, 0.7, 3.2);
  ground(m, s, shape);
  rig(m, s, RADIUS, 11);
  trails(m, s, shape);
  const [x, y, z] = LIGHT;
  // Steps of stone around a post like a fern that has not opened yet.
  for (const [r, h] of [[1.05, 0.1], [0.78, 0.22], [0.52, 0.36]] as const) // prettier-ignore
    turned(m.round(s.rock), [x, 0, z], [[-0.1, r], [h - 0.03, r], [h, r - 0.04], [h, 0]], 32); // prettier-ignore
  const post = Array.from({ length: 30 }, (_, i): V3 => {
    const t = i / 29;
    return [
      x + 0.16 * Math.sin(t * 9) * (1 - t),
      0.3 + t * 1.85,
      z + 0.1 * Math.cos(t * 9) * (1 - t),
    ];
  });
  limb(m.round(s.brass), post, (t) => 0.13 - 0.07 * t, 14);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const curl = Array.from({ length: 22 }, (_, i): V3 => {
      const t = i / 21;
      const b = -Math.PI / 2 + t * 5.2;
      const r = 0.5 * (1 - 0.72 * t);
      const out = 0.12 + 0.36 + Math.cos(b) * r;
      return [x + Math.sin(a) * out, y - 0.35 + Math.sin(b) * r * 0.9, z + Math.cos(a) * out];
    });
    limb(m.round(s.brassPlain), curl, (t) => 0.036 - 0.018 * t, 8);
    ball(m.round(s.brassPlain), curl.at(-1)!, [0.045, 0.045, 0.045], 10);
  }
  turned(m.round(s.brass), [x, y - 0.62, z], [[-0.22, 0.07], [-0.1, 0.12], [0, 0.34], [0.05, 0.36], [0.08, 0.3], [0.08, 0]], 24); // prettier-ignore
  turned(m.round(s.brass), [x, y + 0.42, z], [[0, 0], [0, 0.36], [0.05, 0.38], [0.16, 0.26], [0.34, 0.1], [0.48, 0.05], [0.62, 0.02], [0.62, 0]], 24); // prettier-ignore
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) / 6) * TAU;
    m.round(s.brassPlain).pipe([[x + Math.sin(a) * 0.31, y - 0.55, z + Math.cos(a) * 0.31], [x + Math.sin(a) * 0.34, y + 0.44, z + Math.cos(a) * 0.34]], 0.017, 6); // prettier-ignore
  }
  grass(m, s, shape, many * 1.2, (a, b) => Math.hypot(a - x, b - z) > 1.08, [s.yellow, s.white, s.corn]); // prettier-ignore
  const bush = growBush(2).levels[0]!;
  return [
    ...m.meshes(50),
    ...plant(bush, s.bark, s.brush, [-1.9, 0.2, -1.9], 0.7, 2),
    ...plant(growTree(3, 2).levels[0]!, s.bark, s.crown, [-1.1, 0.2, -2.5], 0.62, 4),
  ];
}
/** The glass of the lamp, and its flame around its own middle. */
export function bulb(s: Stock): Built {
  const m = new Model();
  turned(m.round(s.glass), [0, 0, 0], [[-0.54, 0.26], [-0.2, 0.31], [0.2, 0.31], [0.42, 0.27]], 28); // prettier-ignore
  return m.meshes(60);
}
export function flame(s: Stock): Built {
  const m = new Model();
  limb(m.round(s.flame), [[0, -0.3, 0], [0, -0.18, 0], [0, 0, 0], [0.01, 0.17, 0], [0, 0.32, 0]], [0.03, 0.12, 0.13, 0.07, 0.004], 14); // prettier-ignore
  return m.meshes(180);
}

export const ISLES = [garden, orchard, windmill, washhouse, lamp] as const;
