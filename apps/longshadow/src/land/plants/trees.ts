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
import { CELLS, type Cell, type Clump, foliage, spread } from "./leaves";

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

interface Skeleton {
  branches: Branch[];
  clumps: Clump[];
  cell: Cell;
  /** The point of the crown that a clump at `p` turns its back to. */
  heart: (p: V3) => V3;
}

const clamp = (x: number, a: number, b: number): number => Math.min(Math.max(x, a), b);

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
const foot =
  (lobes: number, amount: number, height: number, turn: number) =>
  (y: number, angle: number): number => {
    const t = clamp(1 - y / height, 0, 1.3) ** 2;
    return 1 + t * amount * (0.45 + Math.max(0, Math.cos(lobes * angle + turn)) ** 3);
  };

/** Roots that leave the foot and go into the ground. */
function roots(r: Rng, n: number, radius: number): Branch[] {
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
function trunkPath(r: Rng, heights: readonly number[], wander: number): V3[] {
  const [a, b, p, q] = [r(0.35, 0.6), r(0.35, 0.6), r(0, TAU), r(0, TAU)];
  return heights.map((y) => {
    const w = wander * clamp((y - 1.3) / 3, 0, 1);
    return [Math.sin(y * a + p) * w, y, Math.sin(y * b + q) * w];
  });
}

const radiusAt = (y: number, table: readonly (readonly [number, number])[]): number => {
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

/** A thin branch from the nearest wood up to each clump that has some within `reach`. */
function twigs(
  r: Rng,
  hosts: readonly Branch[],
  clumps: readonly Clump[],
  reach: number,
  radius: number,
): Branch[] {
  return clumps.flatMap((c) => {
    const from = nearest(hosts, c.at);
    const above = c.at[1] > from.at[1] + 1.2;
    if (from.far > reach || above) return [];
    const end = blend([c.at, 1], [c.axis, -c.length * 0.45]);
    const bow = blend([from.at, 0.5], [end, 0.5], [UP, length(sub(end, from.at)) * 0.07]);
    const path = curve(from.at, bow, end, 2, r, radius * 2);
    return [{ path, radii: taper(path, Math.min(radius, from.radius), radius * 0.4), order: 3 }];
  });
}

/** How deep in the crown a point lies, as a shade step. `deep`: 0 in the middle, 1 at the rim. */
const shadeStep = (deep: number, low: number, r: Rng): number =>
  clamp(Math.round((0.95 - deep) * 10 + Math.max(0, low) * 1.6 + r(-0.6, 0.6)), 0, 7);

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

/**
 * Foliage grows in heaps at the ends of boughs, with dark hollows between: the places of `per` clumps
 * around each of n points spread over the crown. `squat` flattens a heap into a tier.
 */
function heaps(
  r: Rng,
  n: number,
  per: number,
  centre: V3,
  out: readonly [number, number],
  size: number,
  squat: number,
  limit: number,
): V3[] {
  const spin = r(0, TAU);
  return Array.from({ length: n }, (_, i) => {
    const d = unit(add(fibonacci(i, n, spin), jitter(r, 0.22)));
    const heart = blend([centre, 1], [d, r(out[0], out[1])]);
    return Array.from({ length: per }, (__, k) => {
      const e = fibonacci(k, per, i);
      const s = size * r(0.45, 1);
      const at = add(heart, [e[0] * s, e[1] * s * squat, e[2] * s]);
      const from = sub(at, centre);
      const far = length(from);
      return far > limit ? add(centre, scale(from, (limit / far) * r(0.93, 1))) : at;
    });
  }).flat();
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
    const limb = curve(from.at, bend, target, 8, r, 0.09);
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
    for (let k = 0; k < 5; k++) {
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

  const clumps: Clump[] = [];
  // The dead one wants the wood only.
  if (!leafy) return { branches, clumps, cell: CELLS.beech, heart: () => centre };
  const clump = (at: V3): void => {
    const d = sub(at, centre);
    // Sprays lie flat and reach outwards, their ends hanging a little.
    const out = unit([at[0] + r(-1.5, 1.5), 0, at[2] + r(-1.5, 1.5)]);
    const axis = unit(blend([out, 1], [UP, r(-0.45, 0.25)]));
    const long = r(1.1, 1.4);
    const shade = shadeStep(length(d) / R, -d[1] / R, r);
    clumps.push({ at, axis, length: long, width: long * 0.96, shade });
  };
  heaps(r, 44, 11, centre, [R * 0.55, R * 0.87], 1.22, 0.52, R * 0.97).forEach(clump);
  heaps(r, 18, 9, centre, [R * 0.15, R * 0.55], 1.3, 0.65, R * 0.8).forEach(clump);
  // Low boughs hang out under the dome.
  const under = r(0, TAU);
  for (let i = 0; i < 5; i++) {
    const at = blend([round(under + i * GOLDEN), r(2.3, 2.9)], [UP, middle - r(3.5, 3.9)]);
    for (let k = 0; k < 8; k++) clump(add(at, [r(-0.8, 0.8), r(-0.3, 0.3), r(-0.8, 0.8)]));
  }
  // Every third clump shows its twig; more than that no budget holds.
  branches.push(
    ...twigs(
      r,
      thick,
      clumps.filter((_, i) => i % 3 === 0),
      1.8,
      0.028,
    ),
  );
  return { branches, clumps, cell: CELLS.beech, heart: () => centre };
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
  const clumps: Clump[] = [];
  const plate = (at: V3, axis: V3, long: number): void => {
    const rim = pineCone(at[1]) || 1;
    const deep = Math.hypot(at[0], at[2]) / rim;
    const shade = shadeStep(0.25 + 0.7 * deep, (8 - at[1]) / 8, r);
    clumps.push({ at, axis: unit(axis), length: long, width: long * 0.85, shade });
  };
  let turn = r(0, TAU);
  // Tiers close together where the shade falls, further apart above, so that the red trunk shows.
  for (const tier of [4.7, 5.9, 6.9, 7.7, 8.5, 9.3, 10.1, 11, 12.2, 13.4, 14.5, 15.5]) {
    const y = tier + r(-0.2, 0.2);
    turn += GOLDEN;
    const n = tier < 5 ? 3 : tier > 14 ? 4 : 5;
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * TAU + r(-0.25, 0.25);
      const out = round(a);
      const at = trunkAt(y + r(-0.18, 0.18));
      const ragged = tier > 11 || tier < 6 ? r(0.65, 1.12) : r(0.84, 1.05);
      const long = Math.max(0.35, pineCone(at[1]) * ragged - 0.4);
      // Low branches hang and turn their ends up; high ones point upwards.
      const lift = clamp((at[1] - 8) / 8, -0.3, 0.7);
      const end = blend([at, 1], [out, long], [UP, long * lift]);
      const bend = blend([at, 0.4], [end, 0.6], [UP, -long * 0.22]);
      const limb = curve(at, bend, end, 4, r, 0.05);
      const rad = clamp(long * 0.026, 0.025, 0.09);
      branches.push({ path: limb, radii: taper(limb, rad, 0.015), order: 1 });
      const side: V3 = [-out[2], 0, out[0]];
      const tufts = Math.max(2, Math.round(long * 4));
      for (let i = 0; i < tufts; i++) {
        const t = 0.34 + (0.68 * (i + 0.5)) / tufts;
        const { at: p, way } = along(limb, t);
        const lean = (i % 2 === 0 ? 1 : -1) * r(0.3, 1) * Math.min(1, long * 0.4);
        const q = blend([p, 1], [side, lean * 0.6], [UP, r(0, 0.2)]);
        plate(q, blend([way, 1], [side, lean * 0.7], [UP, r(0, 0.18)]), r(0.85, 1.15));
      }
      plate(end, blend([out, 1], [UP, 0.3]), r(0.8, 1));
    }
  }
  const top = path[path.length - 1] as V3;
  for (let i = 0; i < 16; i++) {
    const d = round(i * GOLDEN);
    const s = 0.15 + 0.7 * Math.sqrt((i + 0.5) / 16);
    const at = add(top, [d[0] * s, 0.35 - s * 0.6 + r(-0.15, 0.15), d[2] * s]);
    plate(at, blend([d, 1], [UP, 0.35]), r(0.75, 0.95));
  }
  return { branches, clumps, cell: CELLS.pine, heart: (p) => [0, p[1] - 0.6, 0] };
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
  const clumps: Clump[] = [];
  const clump = (at: V3): void => {
    const d = scale(sub(at, centre), 1 / R);
    // The middle of the bowl stays open to the sky.
    if (d[1] > 0.3 && Math.hypot(d[0], d[2]) < 0.3) return;
    const axis = unit(add(unit(d), add(jitter(r, 0.7), [0, 0.15, 0])));
    const long = r(0.48, 0.66);
    const shade = shadeStep(length(d), -d[1], r);
    clumps.push({ at, axis, length: long, width: long * 0.9, shade });
  };
  heaps(r, 30, 14, centre, [R * 0.62, R * 0.95], 0.55, 0.55, R * 0.99).forEach(clump);
  heaps(r, 8, 12, centre, [R * 0.2, R * 0.55], 0.6, 0.7, R * 0.8).forEach(clump);
  branches.push(
    ...twigs(
      r,
      thick,
      clumps.filter((_, i) => i % 3 === 0),
      0.9,
      0.014,
    ),
  );
  return { branches, clumps, cell: CELLS.orchard, heart: () => centre };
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
  return { ...living, branches, clumps: [] };
}

/** Triangles of each level, and how many of them the wood may take. */
const TOTAL = [8200, 4100, 424] as const;
const WOOD = [3000, 1200, 130] as const;

function meshes(s: Skeleton): Tree {
  const order = spread(s.clumps);
  let full = 0;
  return {
    levels: DETAIL.map((detail, l) => {
      const bareWood = order.length === 0;
      const stem = wood(s.branches, (bareWood ? TOTAL : WOOD)[l]!, detail);
      if (bareWood) return { wood: stem.build(), leaves: null };
      // Near: two folded cards of 4 triangles each; far: one flat card of 2.
      const far = l === 2;
      const n = Math.min(order.length, Math.floor((TOTAL[l]! - stem.triangles) / (far ? 2 : 8)));
      const cards = far ? n : n * 2;
      if (l === 0) full = cards;
      // A little less than the lost area: fewer cards overlap less.
      const grow = l === 0 ? 1 : (full / cards) ** (far ? 0.33 : 0.42);
      const leaves = new Soup();
      for (let i = 0; i < n; i++) {
        const c = order[i] as Clump;
        foliage(leaves, c, s.cell, s.heart(c.at), grow, far, i);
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
