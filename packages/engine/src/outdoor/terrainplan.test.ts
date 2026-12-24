import { expect, test } from "vite-plus/test";
import {
  createNodes,
  drawn,
  groundVertex,
  measureNodes,
  PATCH,
  patchIndices,
  rangesFor,
} from "./terrainplan";

/** Rough on purpose: a cliff of 300 m over 16 m. */
function rough(side: number): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: side * side }, (_, k) => {
    const [i, j] = [k % side, Math.floor(k / side)];
    const cliff = 300 * Math.min(Math.max((i + j * 0.4 - side * 0.6) / 8, 0), 1);
    return cliff + 25 * Math.sin(i * 0.31) * Math.cos(j * 0.23) + 6 * Math.sin(i * 2.1 + j * 1.7);
  });
}

const side = 257;
const terrain = { side, spacing: 2, min: [-256, -256] as const, heights: rough(side) };
const nodes = createNodes(terrain);

test("a node's heights are those of its samples", () => {
  expect(nodes.levels).toBe(5);
  expect(nodes.count).toBe(256 + 64 + 16 + 4 + 1);
  const root = nodes.count - 1;
  expect(nodes.bounds[root * 2]).toBe(Math.min(...terrain.heights));
  expect(nodes.bounds[root * 2 + 1]).toBe(Math.max(...terrain.heights));
  let low = Infinity;
  for (let j = 0; j <= PATCH; j++)
    for (let i = PATCH; i <= 2 * PATCH; i++) low = Math.min(low, terrain.heights[j * side + i]!);
  expect(nodes.bounds[2]).toBe(low);
});

test("after a change the nodes are as if made anew", () => {
  const heights = terrain.heights.slice();
  const own = createNodes({ side, heights });
  for (let j = 40; j <= 64; j++) for (let i = 95; i <= 96; i++) heights[j * side + i] = 900 + i;
  heights.fill(-700, 200 * side + 32, 200 * side + 33);
  measureNodes(own, { side, heights }, 95, 40, 96, 64);
  measureNodes(own, { side, heights }, 32, 200, 32, 200);
  expect(own.bounds).toEqual(createNodes({ side, heights }).bounds);
});

const onBorder = (edge: string): boolean => {
  const [a, b] = edge.split("|").map((q) => q.split(",").map(Number)) as [number[], number[]];
  return [0, 2].some((c) => a[c] === b[c] && Math.abs(a[c]!) === 256);
};

test("the drawn patches cover the ground once and close every edge, whatever the slope", () => {
  const ranges = rangesFor(50, nodes.levels);
  const indices = patchIndices();
  for (const eye of [
    [0, 40, 0],
    [-200, 320, 130],
    [255, 10, -255],
    [70, 700, 20],
  ]) {
    const edges = new Map<string, number>();
    let area = 0;
    const list = drawn(nodes, terrain, ranges, eye);
    for (const node of list) {
      const p = Array.from({ length: (PATCH + 1) ** 2 }, (_, v) =>
        groundVertex(terrain, nodes.levels, ranges, eye, node, v),
      );
      const key = p.map((q) => q.join());
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
        if (key[a] === key[b] || key[b] === key[c] || key[a] === key[c]) continue;
        const [A, B, C] = [p[a]!, p[b]!, p[c]!];
        const up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
        expect(up).toBeGreaterThan(-1e-6); // faces up
        area += up / 2;
        for (const [u, v] of [
          [a, b],
          [b, c],
          [c, a],
        ] as const) {
          const edge = key[u]! < key[v]! ? `${key[u]}|${key[v]}` : `${key[v]}|${key[u]}`;
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
    }
    expect(area).toBeCloseTo(512 * 512, 1);
    const open = [...edges].filter(([edge, n]) => n !== 2 && !(n === 1 && onBorder(edge)));
    expect(open).toEqual([]);
  }
});

test("near the camera the samples themselves are drawn", () => {
  const ranges = rangesFor(50, nodes.levels);
  const eye = [3, terrain.heights[128 * side + 129]! + 2, 1];
  let near = 0;
  for (const node of drawn(nodes, terrain, ranges, eye)) {
    for (let v = 0; v < (PATCH + 1) ** 2; v++) {
      const [x, y, z] = groundVertex(terrain, nodes.levels, ranges, eye, node, v);
      if (Math.hypot(x - eye[0]!, y - eye[1]!, z - eye[2]!) > 30) continue;
      near++;
      expect(node.level).toBe(0);
      expect(y).toBe(terrain.heights[((z + 256) / 2) * side + (x + 256) / 2]);
    }
  }
  expect(near).toBeGreaterThan(100);
});
