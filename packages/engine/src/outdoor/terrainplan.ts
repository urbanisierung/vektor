/**
 * Levels of detail of the ground: a quadtree of patches with PATCH x PATCH cells, each level twice as coarse.
 * A node is drawn when its parent is near enough to be split and it is not itself. Before that happens its
 * vertices sink onto the next coarser surface, by their own distance, and then join its corners, so neither a
 * crack nor a jump can appear. The GPU does this in terrain_cull.wgsl and terrain.wgsl; here is the same for tests and counts.
 */
import { type Terrain } from "../api";

export const PATCH = 16;
/** Part of a level's range after which its vertices begin to sink. */
export const MORPH = 0.7;

type Grid = Pick<Terrain, "side" | "spacing" | "min" | "heights">;

export interface Nodes {
  levels: number;
  count: number;
  /** Index of each level's first node; within a level x grows first, then z. */
  first: number[];
  /** Least and greatest height per node. */
  bounds: Float32Array<ArrayBuffer>;
}
export interface Node {
  level: number;
  i: number;
  j: number;
}

/** Nodes along a side of a level. */
const across = (side: number, level: number): number => (side - 1) / PATCH / 2 ** level;

export function createNodes({ side, heights }: Pick<Terrain, "side" | "heights">): Nodes {
  const levels = Math.log2((side - 1) / PATCH) + 1;
  if (!Number.isInteger(levels) || levels < 1)
    throw new RangeError("terrain side: a power of two plus one, at least 17");
  const first: number[] = [];
  let count = 0;
  for (let level = 0; level < levels; level++) {
    first.push(count);
    count += across(side, level) ** 2;
  }
  const nodes = { levels, count, first, bounds: new Float32Array(count * 2) };
  measureNodes(nodes, { side, heights }, 0, 0, side - 1, side - 1);
  return nodes;
}

/** The first node of a level that holds a sample: neighbours share those on their border. */
const from = (v: number, level: number): number => Math.max(Math.ceil(v / PATCH) - 1, 0) >> level;

/** Bounds of the nodes that hold samples from column i0, row j0 to i1, j1, after heights there have changed. */
export function measureNodes(
  { levels, first, bounds }: Nodes,
  { side, heights }: Pick<Terrain, "side" | "heights">,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
): void {
  const to = (v: number, level: number) =>
    Math.min(Math.floor(v / PATCH), across(side, 0) - 1) >> level;
  const n0 = across(side, 0);
  for (let j = from(j0, 0); j <= to(j1, 0); j++) {
    for (let i = from(i0, 0); i <= to(i1, 0); i++) {
      let low = Infinity;
      let high = -Infinity;
      for (let z = j * PATCH; z <= (j + 1) * PATCH; z++) {
        const row = z * side;
        for (let x = row + i * PATCH; x <= row + (i + 1) * PATCH; x++) {
          const h = heights[x]!;
          if (h < low) low = h;
          if (h > high) high = h;
        }
      }
      bounds[(j * n0 + i) * 2] = low;
      bounds[(j * n0 + i) * 2 + 1] = high;
    }
  }
  for (let level = 1; level < levels; level++) {
    const n = across(side, level);
    for (let j = from(j0, level); j <= to(j1, level); j++) {
      for (let i = from(i0, level); i <= to(i1, level); i++) {
        const child = first[level - 1]! + j * 2 * n * 2 + i * 2;
        const at = (first[level]! + j * n + i) * 2;
        const four = [child, child + 1, child + n * 2, child + n * 2 + 1];
        bounds[at] = Math.min(...four.map((c) => bounds[c * 2]!));
        bounds[at + 1] = Math.max(...four.map((c) => bounds[c * 2 + 1]!));
      }
    }
  }
}

/** Up to which distance each level is drawn; the last has no end. */
export const rangesFor = (finest: number, levels: number): number[] =>
  Array.from({ length: levels }, (_, level) =>
    level === levels - 1 ? Infinity : finest * 2 ** level,
  );

/** Counter-clockwise seen from above, each cell split from its first corner to its last. */
export function patchIndices(): Uint16Array<ArrayBuffer> {
  const n = PATCH + 1;
  const out = new Uint16Array(PATCH * PATCH * 6);
  let o = 0;
  for (let j = 0; j < PATCH; j++) {
    for (let i = 0; i < PATCH; i++) {
      const a = j * n + i;
      out.set([a, a + n + 1, a + 1, a, a + n, a + n + 1], o);
      o += 6;
    }
  }
  return out;
}

/** How far v lies outside low..high. */
const beyond = (low: number, high: number, v: number): number => Math.max(low - v, v - high, 0);

/** The nodes that cover the ground around `eye`, before culling. */
export function drawn(
  nodes: Nodes,
  { side, spacing, min }: Omit<Grid, "heights">,
  ranges: readonly number[],
  eye: ArrayLike<number>,
): Node[] {
  const splits = (level: number, i: number, j: number): boolean => {
    if (level === 0) return false;
    const size = PATCH * spacing * 2 ** level;
    const at = (nodes.first[level]! + j * across(side, level) + i) * 2;
    const d = Math.hypot(
      beyond(min[0] + i * size, min[0] + (i + 1) * size, eye[0]!),
      beyond(nodes.bounds[at]!, nodes.bounds[at + 1]!, eye[1]!),
      beyond(min[1] + j * size, min[1] + (j + 1) * size, eye[2]!),
    );
    return d < ranges[level - 1]!;
  };
  const out: Node[] = [];
  for (let level = 0; level < nodes.levels; level++) {
    const n = across(side, level);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const reached = level === nodes.levels - 1 || splits(level + 1, i >> 1, j >> 1);
        if (reached && !splits(level, i, j)) out.push({ level, i, j });
      }
    }
  }
  return out;
}

/** Where vertex `v` of a node's patch stands. */
export function groundVertex(
  { side, spacing, min, heights }: Grid,
  levels: number,
  ranges: readonly number[],
  eye: ArrayLike<number>,
  node: Node,
  v: number,
): [number, number, number] {
  const load = (i: number, j: number): [number, number, number] => [
    min[0] + i * spacing,
    heights[j * side + i]!,
    min[1] + j * spacing,
  ];
  let i = (node.i * PATCH + (v % (PATCH + 1))) << node.level;
  let j = (node.j * PATCH + Math.floor(v / (PATCH + 1))) << node.level;
  let p = load(i, j);
  for (let level = node.level; level + 1 < levels; level++) {
    const range = ranges[level]!;
    const d = Math.hypot(p[0] - eye[0]!, p[1] - eye[1]!, p[2] - eye[2]!);
    const sink = Math.min(Math.max((d / range - MORPH) / (1 - MORPH), 0), 1);
    const mask = -(2 << level);
    if (sink < 1) {
      // Onto the coarser edge that it lies on, halfway between two of its ends.
      const [a, b] = [i & mask, j & mask];
      const [c, e] = [a + 2 * (i - a), b + 2 * (j - b)];
      const coarse = 0.5 * (load(a, b)[1] + load(c, e)[1]);
      return [p[0], p[1] + (coarse - p[1]) * sink, p[2]];
    }
    i &= mask;
    j &= mask;
    p = load(i, j);
  }
  return p;
}
