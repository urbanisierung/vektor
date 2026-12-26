/** Conifers of the mountains, grown up at scale 1. A bough is one drooping card, so that a wood of them stays cheap. */
import type { MeshData } from "@vektor/engine";
import { add, sub, type V3 } from "@vektor/shell";
import {
  along,
  blend,
  type Branch,
  curve,
  DETAIL,
  GOLDEN,
  jitter,
  rng,
  type Rng,
  round,
  Soup,
  taper,
  TAU,
  unit,
  UP,
  wood,
} from "./grow";
import { CELLS, type Sprig, sprig } from "./leaves";
import { clamp, foot, growTree, radiusAt, roots, shadeStep, type Tree, trunkPath } from "./trees";

export type Conifer = "spruce" | "larch";

interface Habit {
  height: number;
  trunk: number;
  /** Where the green begins, metres. */
  skirt: number;
  /** Radius of the crown by share of the height. */
  crown: readonly (readonly [number, number])[];
  /** Metres between whorls, and boughs in one. */
  gap: number;
  boughs: number;
  /** Rise of a bough over its length at the skirt and at the top. */
  lift: readonly [number, number];
}

const HABITS: Record<Conifer, Habit> = {
  spruce: {
    height: 27,
    trunk: 0.27,
    skirt: 1.4,
    crown: [
      [0.05, 2.7],
      [0.16, 3.5],
      [0.4, 2.9],
      [0.65, 1.95],
      [0.85, 0.95],
      [1, 0.1],
    ],
    gap: 0.62,
    boughs: 6,
    lift: [-0.42, 0.35],
  },
  larch: {
    height: 25,
    trunk: 0.25,
    skirt: 4.5,
    crown: [
      [0.18, 2.3],
      [0.35, 3.3],
      [0.6, 2.5],
      [0.85, 1.2],
      [1, 0.15],
    ],
    gap: 0.95,
    boughs: 5,
    lift: [-0.1, 0.45],
  },
};

/** Triangles of each level: beside the road, across the run-off, at the edge of the wood. */
const LEVELS = [
  { boughs: 1, side: true, wood: 700, detail: 1 },
  { boughs: 1, side: false, wood: 150, detail: 2 },
  { boughs: 0.42, side: false, wood: 36, detail: 2 },
] as const;

function grow(r: Rng, { height, trunk, skirt, crown, gap, boughs, lift }: Habit): Tree {
  const heights = [-0.5, -0.1, 0.3, 0.8, 1.4, 3, 5, 8, 11, 14, 17, 20, 23, 26].filter(
    (h) => h < height - 0.8,
  );
  heights.push(height - 0.3);
  const path = trunkPath(r, heights, 0.1);
  const radii = heights.map((y) =>
    radiusAt(y / height, [
      [0.03, trunk * 1.1],
      [0.3, trunk * 0.8],
      [0.7, trunk * 0.4],
      [1, 0.03],
    ]),
  );
  const branches: Branch[] = [
    { path, radii, order: 0, girth: trunk, swell: foot(4, 0.35, 0.8, r(0, TAU)) },
    ...roots(r, 4, trunk),
  ];
  const trunkAt = (y: number): V3 => {
    const i = Math.max(
      1,
      heights.findIndex((h) => h >= y),
    );
    const [a, b] = [heights[i - 1]!, heights[i]!];
    return along(path, (i - 1 + (y - a) / (b - a)) / (heights.length - 1)).at;
  };
  // One card a bough, two smaller ones that hang from it, and the few that stand for them far away.
  const [main, side, far]: [Sprig[], Sprig[], Sprig[]] = [[], [], []];
  const card = (list: Sprig[], at: V3, axis: V3, face: V3, long: number, wide: number): void => {
    const reach = radiusAt(at[1] / height, crown) || 1;
    const deep = Math.hypot(at[0], at[2]) / reach;
    const shade = shadeStep(0.34 + 0.66 * deep, 0.7 - (1.5 * at[1]) / height, r);
    const heart: V3 = [at[0] * 0.7, at[1] - 0.9, at[2] * 0.7];
    list.push({ at, axis: unit(axis), face, length: long, width: wide, heart, shade });
  };
  let turn = r(0, TAU);
  for (let y = skirt; y < height - 0.9; y += gap * (1.12 - (0.45 * y) / height)) {
    turn += GOLDEN;
    const share = y / height;
    const n = share > 0.85 ? 4 : boughs;
    // Some years grew little, and storms took a bough here and there.
    const year = r(0.86, 1.1);
    for (let k = 0; k < n; k++) {
      if (r() < 0.05) continue;
      const out = round(turn + (k / n) * TAU + r(-0.32, 0.32));
      const at = trunkAt(clamp(y + r(-0.25, 0.25), 0.5, height - 0.6));
      const long = Math.max(0.35, radiusAt(at[1] / height, crown) * year * r(0.8, 1.12));
      const rise = lift[0] + (lift[1] - lift[0]) * share ** 1.2 + r(-0.07, 0.07);
      const end = blend([at, 1], [out, long], [UP, long * rise]);
      if (long > 1.2) {
        const limb = curve(at, blend([at, 0.5], [end, 0.5], [UP, -long * 0.08]), end, 2, r, 0.03);
        branches.push({ path: limb, radii: taper(limb, 0.018 * long, 0.01), order: 1 });
      }
      const across: V3 = [-out[2], 0, out[0]];
      const tilt = (k % 2 ? 1 : -1) * r(0.35, 0.85);
      const middle = blend([at, 0.46], [end, 0.54]);
      const wide = clamp(long * 0.62, 0.5, 1.9);
      card(main, middle, sub(end, at), blend([UP, 1], [across, tilt]), long * 1.12, wide);
      if (k % 2 === 0)
        card(
          far,
          middle,
          sub(end, at),
          blend([UP, 1], [across, tilt * 1.5]),
          long * 1.2,
          wide * 1.6,
        );
      if (long < 0.9) continue;
      for (const s of [-1, 1]) {
        const { at: from } = along([at, end], r(0.35, 0.75));
        const axis = blend([out, 0.7], [across, s * r(0.5, 0.9)], [UP, rise - r(0.25, 0.6)]);
        const reach = long * r(0.42, 0.6);
        const hang = blend([from, 1], [unit(axis), reach * 0.42]);
        card(
          side,
          hang,
          axis,
          blend([UP, 0.8], [across, -s], [jitter(r, 0.3), 1]),
          reach,
          reach * 0.7,
        );
      }
    }
  }
  const top = path[path.length - 1] as V3;
  for (let i = 0; i < 9; i++) {
    const d = round(i * GOLDEN);
    const t = i / 8;
    const at = add(top, [d[0] * 0.18 * (1 - t), -1 + 1.25 * t, d[2] * 0.18 * (1 - t)]);
    card(main, at, blend([d, 0.6 * (1 - t)], [UP, 1]), d, 0.95, 0.42);
    if (i % 3 === 0) card(far, at, UP, d, 1.4, 0.6);
  }
  const levels = LEVELS.map((level, l) => {
    const stem = wood(branches, level.wood, DETAIL[level.detail]!);
    const leaves = new Soup();
    const cards = l === 2 ? far : level.side ? [...main, ...side] : main;
    // Without the hanging ones the others fill in for them.
    const wider = l === 1 ? 1.22 : 1;
    for (const c of cards) sprig(leaves, c, CELLS.pineBough, c.heart, wider);
    return { wood: stem.build(), leaves: leaves.build() };
  });
  return { levels };
}

export const growConifer = (kind: Conifer, shape: number): Tree =>
  grow(rng((kind === "larch" ? 500 : 300) + shape * 17), HABITS[kind]);

/** Copies of meshes moved, turned and scaled into one. */
function gather(parts: readonly { mesh: MeshData; at: V3; yaw: number; size: number }[]): MeshData {
  const vertices = new Float32Array(parts.reduce((n, p) => n + p.mesh.vertices.length, 0));
  const indices = new Uint32Array(parts.reduce((n, p) => n + p.mesh.indices.length, 0));
  let [v, i] = [0, 0];
  for (const { mesh, at, yaw, size } of parts) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const from = v / 8;
    for (let k = 0; k < mesh.vertices.length; k += 8, v += 8) {
      const [x, y, z, a, b, d, u, w] = mesh.vertices.subarray(k, k + 8) as unknown as number[];
      vertices.set(
        [
          at[0] + (c! * x! + s! * z!) * size,
          at[1] + y! * size,
          at[2] + (c! * z! - s! * x!) * size,
          c! * a! + s! * d!,
          b!,
          c! * d! - s! * a!,
          u!,
          w!,
        ],
        v,
      );
    }
    for (const n of mesh.indices) indices[i++] = from + n;
  }
  return { vertices, indices };
}

/** Which trees stand in a group, and how tall each is at most. */
const GROUPS = {
  spruces: [[() => growConifer("spruce", 0), 1.05]],
  mixed: [
    [() => growConifer("spruce", 1), 1.05],
    [() => growConifer("larch", 0), 1],
  ],
  beeches: [
    [() => growTree(0, 1), 1.5],
    [() => growConifer("spruce", 0), 0.9],
    [() => growTree(0, 2), 1.35],
  ],
} as const satisfies Record<string, readonly (readonly [() => Tree, number])[]>;
export type Group = keyof typeof GROUPS;

/** Six trees on 14 by 14 metres, for one picture: only for places that nobody gets near. */
export function growGroup(kind: Group): { wood: MeshData; leaves: MeshData } {
  const r = rng(900 + kind.length);
  const trees = GROUPS[kind].map(([make, size]) => ({ level: make().levels[1]!, size }));
  const spots = Array.from({ length: 6 }, (_, i) => {
    const [a, b] = [(i % 3) - 1, Math.floor(i / 3) - 0.5];
    const { level, size } = trees[i % trees.length]!;
    return {
      level,
      at: [a * 4.7 + r(-1.3, 1.3), 0, b * 7 + r(-1.6, 1.6)] as V3,
      yaw: r(0, TAU),
      size: size * r(0.8, 1),
    };
  });
  const all = (part: "wood" | "leaves"): MeshData =>
    gather(spots.map(({ level, ...where }) => ({ ...where, mesh: level[part]! })));
  return { wood: all("wood"), leaves: all("leaves") };
}
