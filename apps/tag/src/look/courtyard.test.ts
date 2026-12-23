// @ts-expect-error the client has no Node types, the test runs in Node
import { readFile } from "node:fs/promises";
import { loadSim } from "@vektor/shell";
import { Kind, LAYOUT } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { courtyardMeshes } from "./courtyard";
import { type Block, Bucket, layConcrete } from "./sheets";

const lay = (blocks: Block[]) => {
  const made = new Map<string, Bucket>();
  layConcrete(blocks, (name) => {
    if (!made.has(name)) made.set(name, new Bucket());
    return made.get(name)!;
  });
  return [...made.values()];
};
/** Area of all triangles that face along `axis` (0..2) towards `side`. */
function area(buckets: Bucket[], axis: number, side: number): number {
  let sum = 0;
  for (const { vertices: v, indices } of buckets) {
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) =>
        v.slice(indices[t + k]! * 8, indices[t + k]! * 8 + 3),
      ) as [number[], number[], number[]];
      const e = a.map((x, k) => b[k]! - x);
      const f = a.map((x, k) => c[k]! - x);
      const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
      const twice = e[i]! * f[j]! - e[j]! * f[i]!;
      if (twice * side > 0) sum += (twice * side) / 2;
    }
  }
  return sum;
}
const box = (min: Block["min"], max: Block["max"]): Block => ({ min, max, kind: Kind.concrete });

test("a lone box is closed and faces outwards", () => {
  const made = lay([box([0, 1, 0], [3, 2, 5])]);
  for (const side of [-1, 1]) {
    expect(area(made, 0, side)).toBeCloseTo(5);
    expect(area(made, 1, side)).toBeCloseTo(15);
    expect(area(made, 2, side)).toBeCloseTo(3);
  }
});

test("buried faces are left out and shared planes drawn once", () => {
  // Side by side, then one inside the other's outline with a common top.
  const beside = lay([box([0, 1, 0], [2, 2, 2]), box([2, 1, 0], [4, 2, 2])]);
  expect(area(beside, 0, 1)).toBeCloseTo(2);
  expect(area(beside, 1, 1)).toBeCloseTo(8);
  const nested = lay([box([0, 1, 0], [4, 2, 4]), box([1, 1, 1], [2, 2, 2])]);
  expect(area(nested, 1, 1)).toBeCloseTo(16);
});

test("the courtyard has a mesh for every material and stays small", async () => {
  const file = new URL("../../../../packages/tag-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(file), LAYOUT);
  const meshes = courtyardMeshes(sim.solids);
  const names = [...meshes.keys()].map((n) => n.replace(/^far |\d$/g, ""));
  expect(new Set(names)).toEqual(
    new Set(
      "smooth board paving deck tread steel glass glassEdge clamp window lit frame door lamp leaves white yellow black plate grate zinc litter".split(
        " ",
      ),
    ),
  );
  let triangles = 0;
  for (const { vertices, indices } of meshes.values()) {
    triangles += indices.length / 3;
    expect(vertices.every(Number.isFinite)).toBe(true);
  }
  expect(triangles).toBeLessThan(250_000);
}, 30_000);
