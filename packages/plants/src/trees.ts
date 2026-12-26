/**
 * Trees grown by rule. At scale 1 the trunk and the crown are what `plants::size` in the sim says,
 * because the crown's sphere is what throws shade there.
 */
import type { MeshData } from "@vektor/engine";
import { add, scale, sub, type V3 } from "@vektor/shell";
import {
  along,
  blend,
  type Branch,
  curve,
  DETAIL,
  GOLDEN,
  jitter,
  length,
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
import { CELLS, type Cell, type Sprig, sprig, spread } from "./leaves";

export type TreeKind = 0 | 1 | 2 | 3;

/** Metres for a scale of 1: radius of the trunk, radius of the crown, height of its middle. */
export const TREE_SIZE = {
  beech: { trunk: 0.45, radius: 4.2, middle: 9.5 },
  pine: { trunk: 0.35, radius: 2.4, middle: 9 },
  bare: { trunk: 0.3, radius: 0, middle: 0 },
  orchard: { trunk: 0.2, radius: 1.9, middle: 2.9 },
} as const;

export interface Level {
  wood: MeshData | null;
  leaves: MeshData | null;
}

/** Nearest first. */
export interface Tree {
  levels: readonly Level[];
}

export interface Skeleton {
  branches: Branch[];
  /** Leaves near by, and the few large cards that stand for them from 60 m on. */
  sprigs: Sprig[];
  boughs: Sprig[];
  cell: Cell;
  bough: Cell;
  /** The point of the crown that a sprig at `p` turns its back to. */
  heart: (p: V3) => V3;
}

export const clamp = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

/** Crown radius of a grown pine at height y. */
export function pineCone(y: number): number {
  const at = [
    [2.5, 1.6],
    [4, 3],
    [6, 3.4],
    [9, 2.9],
    [12, 2.1],
    [15, 1.2],
    [17, 0.45],
  ] as const;
  if (y < 2.5 || y > 17.4) return 0;
  const i = at.findIndex(([h]) => y <= h);
  if (i < 0) return 0.45;
  if (i === 0) return 1.6;
  const [[a, p], [b, q]] = [at[i - 1]!, at[i]!];
  return p + ((q - p) * (y - a)) / (b - a);
}

/** Flare and root ridges at the foot of a trunk. */
export const foot =
  (lobes: number, amount: number, height: number, turn: number) =>
  (y: number, angle: number): number => {
    const t = clamp(1 - y / height, 0, 1.3) ** 2;
    return 1 + t * amount * (0.45 + Math.max(0, Math.cos(lobes * angle + turn)) ** 3);
  };

/** Roots that leave the foot and go into the ground. */
export function roots(r: Rng, n: number, radius: number): Branch[] {
  return Array.from({ length: n }, (_, i) => {
    const d = round((i / n) * TAU + r(-0.3, 0.3));
    const reach = radius * r(1.8, 2.4);
    const path = curve(
      blend([d, radius * 0.4], [UP, radius * 0.8]),
      blend([d, reach * 0.55], [UP, -radius * 0.2]),
      blend([d, reach], [UP, -radius * 1.2]),
      3,
      r,
      radius * 0.1,
    );
    return { path, radii: taper(path, radius * 0.6, radius * 0.1), order: 1.5 };
  });
}

/** A trunk through given heights that wanders off the plumb line above the foot. */
export function trunkPath(r: Rng, heights: readonly number[], wander: number): V3[] {
  const [a, b, p, q] = [r(0.35, 0.6), r(0.35, 0.6), r(0, TAU), r(0, TAU)];
  return heights.map((y) => {
    const w = wander * clamp((y - 1.3) / 3, 0, 1);
    return [Math.sin(y * a + p) * w, y, Math.sin(y * b + q) * w];
  });
}

export const radiusAt = (y: number, table: readonly (readonly [number, number])[]): number => {
  const i = table.findIndex(([h]) => y <= h);
  if (i <= 0) return table[i === 0 ? 0 : table.length - 1]![1];
  const [[a, p], [b, q]] = [table[i - 1]!, table[i]!];
  return p + ((q - p) * (y - a)) / (b - a);
};

/** The point of the wood nearest to p, a little towards the foot of each path. */
function nearest(branches: readonly Branch[], p: V3): { at: V3; radius: number; far: number } {
  let [at, radius, best] = [p, 0, Infinity];
  for (let b = 0; b < branches.length; b++) {
    const { path, radii } = branches[b] as Branch;
    for (let i = 1; i < path.length; i++) {
      const q = path[i] as V3;
      const [x, y, z] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      // A twig comes from below, not down from above.
      const far = Math.sqrt(x * x + y * y + z * z) + (y > 0 ? y * 0.7 : 0);
      if (far < best) [at, radius, best] = [q, radii[i] as number, far];
    }
  }
  return { at, radius, far: best };
}

/** A thin branch from the nearest wood up to each point that has some within `reach`. */
function twigs(
  r: Rng,
  hosts: readonly Branch[],
  ends: readonly V3[],
  reach: number,
  radius: number,
  order: number,
  steps: number,
): Branch[] {
  return ends.flatMap((end) => {
    const from = nearest(hosts, end);
    // At the end of a limb there is wood already.
    if (from.far > reach || from.far < 0.1) return [];
    const bow = blend([from.at, 0.5], [end, 0.5], [UP, length(sub(end, from.at)) * 0.1]);
    const path = curve(from.at, bow, end, steps, r, radius * 1.5);
    return [{ path, radii: taper(path, Math.min(radius, from.radius), radius * 0.35), order }];
  });
}

/** How deep in the crown a point lies, as a shade step. `deep`: 0 in the middle, 1 at the rim. */
export const shadeStep = (deep: number, low: number, r: Rng): number =>
  clamp(Math.round((0.95 - deep) * 7 + Math.max(0, low) * 1.2 + r(-0.6, 0.6)), 0, 6);

/** Direction i of n that cover the sphere evenly. */
const fibonacci = (i: number, n: number, turn: number): V3 => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const s = Math.sqrt(1 - y * y);
  return [Math.cos(i * GOLDEN + turn) * s, y, Math.sin(i * GOLDEN + turn) * s];
};

/** How far from `p` along `way` the sphere of `radius` around `c` ends. */
function exit(p: V3, way: V3, c: V3, radius: number): number {
  const d = sub(p, c);
  const b = d[0] * way[0] + d[1] * way[1] + d[2] * way[2];
  const k = b * b - (length(d) ** 2 - radius * radius);
  return k > 0 ? Math.max(0, Math.sqrt(k) - b) : 0;
}

/** Leaves grow in heaps at the ends of boughs, with sky and dark hollows between. */
interface Heap {
  at: V3;
  size: number;
}

/** Heaps around n points spread over the crown, between two distances from its middle. */
function heaps(
  r: Rng,
  n: number,
  centre: V3,
  out: readonly [number, number],
  size: readonly [number, number],
): Heap[] {
  const spin = r(0, TAU);
  return Array.from({ length: n }, (_, i) => {
    const d = unit(add(fibonacci(i, n, spin), jitter(r, 0.2)));
    return { at: blend([centre, 1], [d, r(out[0], out[1])]), size: r(size[0], size[1]) };
  });
}

/** Fills each heap: many small cards near by, few large ones for the distance. */
function leaf(
  r: Rng,
  all: readonly Heap[],
  counts: readonly [near: number, far: number],
  long: number,
  centre: V3,
  R: number,
  limit: number,
): Pick<Skeleton, "sprigs" | "boughs"> {
  const mean = all.reduce((sum, h) => sum + h.size ** 2, 0) / all.length;
  const fill = (count: number, make: (h: Heap, e: V3) => Omit<Sprig, "shade" | "heart">): Sprig[] =>
    all.flatMap((h, i) => {
      const n = Math.max(2, Math.round((count / all.length) * (h.size ** 2 / mean)));
      return Array.from({ length: n }, (_, k) => {
        const e = unit(add(fibonacci(k, n, i), jitter(r, 0.25)));
        const s = make(h, e);
        const from = sub(s.at, centre);
        const far = length(from);
        if (far > limit) s.at = add(centre, scale(from, (limit / far) * r(0.92, 1)));
        const [deep, low] = [Math.min(far, limit) / R, -from[1] / R - 0.4 * e[1]];
        return { ...s, heart: add(h.at, [0, -0.35 * h.size, 0]), shade: shadeStep(deep, low, r) };
      });
    });
  const outward = (at: V3): V3 => unit([at[0] - centre[0], 0.15, at[2] - centre[2]]);
  return {
    sprigs: fill(counts[0], (h, e) => {
      // Most fill the heap, some shoots stand out of it.
      const s = h.size * (r() < 0.12 ? r(1.05, 1.4) : r(0.35, 1.05) ** 0.7);
      const at = add(h.at, [e[0] * s, e[1] * s * 0.5, e[2] * s]);
      // Twigs reach out of the heap and hang a little; their leaves look at the light.
      const axis = unit(
        blend([e, 0.7], [outward(at), 0.5], [UP, r(-0.45, 0.15)], [jitter(r, 0.4), 1]),
      );
      const l = long * r(0.8, 1.2);
      const face = blend([UP, 0.7], [e, 0.6], [jitter(r, 0.9), 1]);
      return { at, axis, face, length: l, width: l * 0.95 };
    }),
    boughs: fill(counts[1], (h, e) => {
      const at = add(h.at, [e[0] * h.size * 0.3, e[1] * h.size * 0.25, e[2] * h.size * 0.3]);
      const axis = unit(blend([outward(at), 1], [UP, r(-0.2, 0.9)], [jitter(r, 0.7), 1]));
      const l = h.size * r(1.75, 2.1);
      return { at, axis, face: blend([e, 1], [UP, 0.3]), length: l, width: l * 0.95 };
    }),
  };
}

/** Smooth, sinuous trunk; limbs from 3 m that climb steeply and arch out into a wide dome. */
function beech(r: Rng, leafy = true): Skeleton {
  const { radius: R, middle } = TREE_SIZE.beech;
  const centre: V3 = [0, middle, 0];
  const heights = [-0.5, -0.1, 0.2, 0.55, 0.9, 1.3, 2, 2.8, 3.6, 4.6, 5.6, 6.8, 8, 9.2, 10.4, 11.6];
  const path = trunkPath(r, heights, 0.32);
  const radii = heights.map((y) =>
    radiusAt(y, [
      [0.55, 0.48],
      [1.3, 0.45],
      [3, 0.39],
      [4.6, 0.3],
      [8, 0.17],
      [11.6, 0.035],
    ]),
  );
  const trunk: Branch = {
    path,
    radii,
    order: 0,
    girth: 0.45,
    swell: foot(5, 0.45, 1.1, r(0, TAU)),
  };
  const branches: Branch[] = [trunk, ...roots(r, 5, 0.45)];
  const limbs = 12;
  const turn = r(0, TAU);
  const thick: Branch[] = [];
  for (let i = 0; i < limbs; i++) {
    const t = i / (limbs - 1);
    const a = turn + i * GOLDEN + r(-0.25, 0.25);
    const rise = -0.85 + 2.15 * t + r(-0.12, 0.12);
    const from = along(path, (3 + 3 + 9 * t ** 1.1) / (heights.length - 1));
    const out = round(a);
    const target = blend(
      [centre, 1],
      [out, Math.cos(rise) * R * 0.84],
      [UP, Math.sin(rise) * R * 0.6],
    );
    const reach = length(sub(target, from.at));
    const bend = blend([from.at, 1], [out, reach * 0.18], [UP, reach * 0.55]);
    const limb = curve(from.at, bend, target, leafy ? 6 : 8, r, 0.09);
    const base = Math.min(
      0.19 - 0.08 * t,
      radiusAt(from.at[1], [
        [3, 0.3],
        [11, 0.1],
      ]),
    );
    const branch = { path: limb, radii: taper(limb, base, 0.035, 0.8), order: 1 };
    branches.push(branch);
    thick.push(branch);
    // The living one has a bough to each heap of leaves instead.
    for (let k = 0; k < (leafy ? 0 : 5); k++) {
      const share = 0.3 + 0.14 * k + r(-0.05, 0.05);
      const { at, way } = along(limb, share);
      const outward = unit(sub(at, [0, middle - 1.5, 0]));
      const side = unit(add(unit([-way[2], 0.15, way[0]]), jitter(r, 0.3)));
      const dir = unit(blend([outward, 0.6], [side, k % 2 === 0 ? 0.9 : -0.9], [way, 0.5]));
      const long = Math.min(exit(at, dir, centre, R * 0.72), r(1.3, 2.4));
      if (long < 0.4) continue;
      const end = blend([at, 1], [dir, long], [UP, r(-0.15, 0.35)]);
      const second = curve(at, blend([at, 0.5], [end, 0.5], [UP, long * 0.22]), end, 4, r, 0.09);
      const rad = (branch.radii[Math.round(share * 8)] as number) * 0.6;
      branches.push({ path: second, radii: taper(second, rad, 0.016), order: 2 });
    }
  }

  const crown = { cell: CELLS.beech, bough: CELLS.beechBough, heart: () => centre };
  if (!leafy) return { branches, sprigs: [], boughs: [], ...crown };
  const all = [
    ...thick.map((b): Heap => ({ at: b.path.at(-1)!, size: r(0.75, 1.05) })),
    ...heaps(r, 27, centre, [R * 0.45, R * 0.9], [0.5, 1.1]),
    ...heaps(r, 5, centre, [R * 0.1, R * 0.35], [0.8, 1.1]),
    // Low boughs hang out under the dome.
    ...Array.from({ length: 5 }, (_, i): Heap => {
      const out = scale(round(turn + 1 + i * GOLDEN), r(1.8, 2.6));
      return { at: add(out, [0, middle - r(2.6, 3.3), 0]), size: r(0.55, 0.85) };
    }),
  ];
  const leaves = leaf(r, all, [2900, 150], 0.56, centre, R, R * 0.99);
  const boughs = twigs(
    r,
    thick,
    all.map((h) => h.at),
    4,
    0.05,
    2,
    3,
  );
  branches.push(...boughs);
  const ends = leaves.sprigs.filter((_, i) => i % 9 === 0).map((c) => c.at);
  branches.push(...twigs(r, boughs, ends, 1.6, 0.016, 3, 1));
  return { branches, ...leaves, ...crown };
}

/** A straight red trunk with whorls of branches that carry their needles in flat plates. */
function pine(r: Rng): Skeleton {
  const heights = [-0.5, -0.1, 0.2, 0.55, 0.9, 1.3, 2.5, 4, 5.5, 7, 8.5, 10, 11.5, 13, 14.5, 16.6];
  const path = trunkPath(r, heights, 0.09);
  const radii = heights.map((y) =>
    radiusAt(y, [
      [0.55, 0.37],
      [1.3, 0.35],
      [7, 0.24],
      [12, 0.14],
      [16.6, 0.035],
    ]),
  );
  const branches: Branch[] = [
    { path, radii, order: 0, girth: 0.35, swell: foot(4, 0.35, 0.9, r(0, TAU)) },
    ...roots(r, 4, 0.34),
  ];
  const trunkAt = (y: number): V3 => {
    const i = Math.max(
      1,
      heights.findIndex((h) => h >= y),
    );
    const [a, b] = [heights[i - 1]!, heights[i]!];
    return along(path, (i - 1 + (y - a) / (b - a)) / (heights.length - 1)).at;
  };
  // Dead stubs below the living crown, drooping.
  for (let i = 0; i < 11; i++) {
    const y = 1.8 + (i / 11) * 3 + r(-0.2, 0.2);
    const d = round(i * GOLDEN * 1.7 + r(-0.3, 0.3));
    const long = r(0.4, 1.4);
    const at = trunkAt(y);
    const end = blend([at, 1], [d, long], [UP, -long * r(0.25, 0.6)]);
    const stub = curve(at, blend([at, 0.5], [end, 0.5], [UP, 0.12]), end, 3, r, 0.04);
    branches.push({ path: stub, radii: taper(stub, 0.045, 0.016), order: 2, broken: true });
  }
  const [sprigs, boughs]: [Sprig[], Sprig[]] = [[], []];
  const spray = (list: Sprig[], at: V3, axis: V3, face: V3, long: number, wide: number): void => {
    const deep = list === boughs ? 0.85 : Math.hypot(at[0], at[2]) / (pineCone(at[1]) || 1);
    const shade = shadeStep(0.3 + 0.68 * deep, (7 - at[1]) / 9, r);
    // Lit like a layer of its own: bright above, dark below.
    const heart: V3 = [at[0] * 0.75, at[1] - 0.7, at[2] * 0.75];
    list.push({ at, axis: unit(axis), face, length: long, width: wide, heart, shade });
  };
  let turn = r(0, TAU);
  for (let y = 2.9; y < 16.2; y += 0.62 - 0.018 * y) {
    turn += GOLDEN;
    const n = y < 3.5 ? 4 : y > 14 ? 4 : y > 11 ? 5 : 6;
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * TAU + r(-0.3, 0.3);
      const out = round(a);
      const at = trunkAt(y + r(-0.2, 0.2));
      const long = Math.max(0.3, pineCone(at[1]) * (r(0, 1) < 0.15 ? r(0.55, 0.8) : r(0.82, 1.1)));
      // Low branches hang and turn their ends up; high ones point upwards.
      const lift = clamp((at[1] - 9.5) / 11, -0.3, 0.55);
      const end = blend([at, 1], [out, long], [UP, long * lift]);
      const bend = blend([at, 0.45], [end, 0.55], [UP, -long * (0.16 + 0.1 * lift)]);
      const limb = curve(at, bend, end, 3, r, 0.04);
      const rad = clamp(long * 0.02, 0.018, 0.06);
      branches.push({ path: limb, radii: taper(limb, rad, 0.012), order: 1 });
      const side: V3 = [-out[2], 0, out[0]];
      const pairs = Math.max(1, Math.round(long * 3.6));
      for (let i = 0; i < pairs * 2; i++) {
        const t = 0.16 + (0.8 * (i + 0.5)) / (pairs * 2);
        const { at: p, way } = along(limb, t);
        const s = i % 2 === 0 ? 1 : -1;
        // Combs to both sides that get shorter towards the tip and hang like a roof.
        const reach = clamp(0.3 + 0.36 * long * (1.05 - t), 0.3, 0.85) * r(0.85, 1.2);
        const axis = unit(blend([way, 0.75], [side, s * r(0.6, 1)], [UP, -r(0.1, 0.5)]));
        const face = blend([UP, 1], [side, s * 0.5], [jitter(r, 0.35), 1]);
        spray(sprigs, blend([p, 1], [axis, reach * 0.42]), axis, face, reach, reach * 0.8);
      }
      const tip = clamp(long * 0.4, 0.35, 0.6);
      const way = unit(blend([out, 1], [UP, lift + 0.15]));
      spray(sprigs, blend([end, 1], [way, tip * 0.1]), way, UP, tip, tip * 0.75);
      const whole = long + 0.25;
      const roll = blend([UP, 1], [side, (k % 2 === 0 ? 1 : -1) * r(0.5, 0.9)]);
      const middle = blend([at, 0.5], [end, 0.5], [UP, -long * 0.06]);
      spray(boughs, middle, sub(end, at), roll, whole, clamp(whole * 0.52, 0.5, 1.4));
    }
  }
  // The leader: one spire, with short shoots that stand close to it.
  const top = path[path.length - 1] as V3;
  for (let i = 0; i < 26; i++) {
    const d = round(i * GOLDEN);
    const t = i / 25;
    const at = add(top, [d[0] * 0.2 * (1 - t), -0.9 + 1.55 * t, d[2] * 0.2 * (1 - t)]);
    spray(sprigs, at, blend([d, 0.75 * (1 - t)], [UP, 0.8]), d, 0.5, 0.3);
    if (i % 6 === 0) spray(boughs, at, UP, d, 0.9, 0.5);
  }
  return {
    branches,
    sprigs,
    boughs,
    cell: CELLS.pine,
    bough: CELLS.pineBough,
    heart: (p) => [0, p[1] - 0.5, 0],
  };
}

/** A short gnarled trunk that splits into an open bowl of crooked limbs. */
function orchard(r: Rng): Skeleton {
  const { radius: R, middle } = TREE_SIZE.orchard;
  const centre: V3 = [0, middle, 0];
  const lean = round(r(0, TAU));
  const path: V3[] = [-0.5, -0.1, 0.2, 0.4, 0.6, 0.85, 1.1, 1.3].map((y) => {
    const w = clamp(y - 0.6, 0, 1);
    return [lean[0] * w * 0.2, y, lean[2] * w * 0.2];
  });
  const radii = [0.24, 0.23, 0.22, 0.21, 0.2, 0.19, 0.18, 0.11];
  const bark = r(0, TAU);
  const flare = foot(4, 0.32, 0.55, bark);
  const branches: Branch[] = [
    {
      path,
      radii,
      order: 0,
      girth: 0.2,
      // Old apple trunks are ribbed and twisted.
      swell: (y, a) =>
        flare(y, a) * (1 + 0.14 * Math.sin(3 * a + y * 5 + bark) * (y > 0.7 ? 1 : 0)),
    },
    ...roots(r, 4, 0.2),
  ];
  const limbs = 5;
  const turn = r(0, TAU);
  const thick: Branch[] = [];
  for (let i = 0; i < limbs; i++) {
    const out = round(turn + (i / limbs) * TAU + r(-0.3, 0.3));
    const at = along(path, 0.68 + 0.05 * i).at;
    const end = blend([centre, 1], [out, R * r(0.6, 0.75)], [UP, R * r(0, 0.5)]);
    const bend = blend([at, 1], [out, 1.25], [UP, r(0.2, 0.5)]);
    const limb = curve(at, bend, end, 7, r, 0.13);
    const branch = { path: limb, radii: taper(limb, 0.11, 0.028, 0.8), order: 1 };
    branches.push(branch);
    thick.push(branch);
    for (let k = 0; k < 6; k++) {
      const share = 0.22 + 0.13 * k + r(-0.05, 0.05);
      const { at: p, way } = along(limb, share);
      const side = unit([-way[2] + r(-0.3, 0.3), r(-0.1, 0.6), way[0] + r(-0.3, 0.3)]);
      const dir = unit(blend([side, k % 2 === 0 ? 1 : -1], [out, 0.5], [UP, 0.5]));
      const long = Math.min(exit(p, dir, centre, R * 0.95), r(0.6, 1.3));
      if (long < 0.25) continue;
      const tip = blend([p, 1], [dir, long]);
      const second = curve(p, blend([p, 0.5], [tip, 0.5], [UP, long * 0.3]), tip, 3, r, 0.08);
      const rad = (branch.radii[Math.round(share * 7)] as number) * 0.65;
      branches.push({ path: second, radii: taper(second, rad, 0.012), order: 2 });
    }
  }
  // The middle of the bowl stays open to the sky.
  const all = [
    ...heaps(r, 34, centre, [R * 0.55, R * 0.86], [0.36, 0.58]),
    ...heaps(r, 7, centre, [R * 0.15, R * 0.4], [0.4, 0.55]),
  ].filter(({ at }) => at[1] < middle + 0.3 * R || Math.hypot(at[0], at[2]) > 0.25 * R);
  const leaves = leaf(r, all, [2900, 150], 0.36, centre, R, R * 0.99);
  const boughs = twigs(
    r,
    branches.filter((b) => b.order > 0 && b.order < 3 && b.path[0]![1] > 0.5),
    all.map((h) => h.at),
    1.6,
    0.018,
    2.5,
    2,
  );
  branches.push(...boughs);
  const ends = leaves.sprigs.filter((_, i) => i % 9 === 0).map((c) => c.at);
  branches.push(...twigs(r, boughs, ends, 0.8, 0.008, 3, 1));
  return {
    branches,
    ...leaves,
    cell: CELLS.beech,
    bough: CELLS.beechBough,
    heart: () => centre,
  };
}

/** Whether a branch that begins at p still has its wood under it. */
const held = (p: V3, under: readonly Branch[]): boolean =>
  under.some(({ path }) =>
    path.some((b, i) => {
      if (i === 0) return false;
      const a = path[i - 1]!;
      const way = sub(b, a);
      const from = sub(p, a);
      const t = clamp(
        (from[0] * way[0] + from[1] * way[1] + from[2] * way[2]) / length(way) ** 2,
        0,
        1,
      );
      return length(sub(from, scale(way, t))) < 0.05;
    }),
  );

/** A beech or a pine that the light has killed: broken limbs, bare fine twigs, bark in patches. */
function bare(r: Rng, shape: number): Skeleton {
  const piney = shape === 2;
  const living = piney ? pine(r) : beech(r, false);
  const thin = TREE_SIZE.bare.trunk / TREE_SIZE[piney ? "pine" : "beech"].trunk;
  const seed = r(0, TAU);
  const branches: Branch[] = [];
  for (const b of living.branches) {
    // Living twigs carried leaves; the dead ones below are finer and made anew.
    // What grew from a piece that has broken off went with it.
    if (b.order === 1 || b.order === 2) {
      if (!held(b.path[0]!, branches)) continue;
    }
    let { path, radii } = b;
    let broken = b.broken ?? false;
    const cut = r(0, 1);
    if (b.order === 0 && !piney) {
      const n = shape === 0 ? path.length - 2 : path.length - 4;
      [path, radii, broken] = [path.slice(0, n), radii.slice(0, n), true];
    } else if (b.order > 0 && b.path.length > 4 && cut < (b.order === 1 ? 0.4 : 0.3)) {
      const n = Math.max(3, Math.round(path.length * r(0.45, 0.75)));
      [path, radii, broken] = [path.slice(0, n), radii.slice(0, n), true];
    }
    const flare = b.swell;
    branches.push({
      ...b,
      path,
      radii: radii.map((x) => x * thin),
      girth: b.order === 0 ? TREE_SIZE.bare.trunk : undefined,
      broken,
      // Where the bark has come away the wood lies deeper.
      swell:
        b.order < 2
          ? (y, a) => {
              const gone = Math.sin(y * 1.7 + 2 * a + seed) * Math.sin(y * 0.9 - a + seed * 2);
              return (flare?.(y, a) ?? 1) * (y > 1.6 && gone > 0.3 ? 0.86 : 1);
            }
          : flare,
    });
  }
  const hosts = branches.filter((b) => b.order > 0 && b.order < 3 && b.path[0]![1] > 1);
  for (let i = 0; i < 620; i++) {
    const host = hosts[i % hosts.length] as Branch;
    const { at, way } = along(host.path, r(0.3, 1));
    const dir = unit(add(blend([way, 0.7], [UP, 0.3]), jitter(r, 0.9)));
    const long = r(0.3, piney ? 0.7 : 1.1);
    const end = blend([at, 1], [dir, long]);
    const mid = blend([at, 0.5], [end, 0.5], [UP, r(0, 0.25)]);
    const twig = curve(at, mid, end, 2, r, 0.07);
    branches.push({ path: twig, radii: taper(twig, 0.02, 0.006), order: 3 });
  }
  return { ...living, branches, sprigs: [], boughs: [] };
}

/** Triangles of each level, and how many of them the wood may take. */
const TOTAL = [8200, 4100, 424] as const;
const WOOD = [2600, 1200, 130] as const;

function meshes(s: Skeleton): Tree {
  const near = spread(s.sprigs);
  const far = spread(s.boughs);
  let full = 0;
  return {
    levels: DETAIL.map((detail, l) => {
      const bareWood = near.length === 0;
      const stem = wood(s.branches, (bareWood ? TOTAL : WOOD)[l]!, detail);
      if (bareWood) return { wood: stem.build(), leaves: null };
      const order = l === 2 ? far : near;
      const n = Math.min(order.length, Math.floor((TOTAL[l]! - stem.triangles) / 2));
      if (l === 0) full = n;
      // A little less than the lost area: fewer cards overlap less.
      const grow = l === 1 ? (full / n) ** 0.45 : 1;
      const leaves = new Soup();
      for (let i = 0; i < n; i++) {
        const c = order[i] as Sprig;
        sprig(leaves, c, l === 2 ? s.bough : s.cell, s.heart(c.at), grow);
      }
      return { wood: stem.build(), leaves: leaves.build() };
    }),
  };
}

/** Kind: beech 0, pine 1, bare 2, orchard 3, as `Kind` in the sim. Shapes 0..2. */
export function growTree(kind: TreeKind, shape: number): Tree {
  const r = rng(kind * 101 + shape * 7 + 3);
  return meshes([beech, pine, (x: Rng) => bare(x, shape), orchard][kind]!(r));
}
