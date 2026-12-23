import { expect, test } from "vite-plus/test";
import { flood, footOf, neighbours, rims, surfaceAt } from "./waterplan";

const DRY = -100;
const sheet = (x0: number, z0: number, x1: number, z1: number, y: number) => ({
  vertices: new Float32Array(
    [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ].flatMap(([x, z]) => [x!, y, z!, 0, 1, 0, 0, 0]),
  ),
  indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});

test("the ground knows how deep it lies under water, a little beyond the shore too", () => {
  // Rises to the east, one metre per sample; 2 m apart from (-16, -16).
  const side = 17;
  const grid = {
    side,
    spacing: 2,
    min: [-16, -16] as const,
    heights: Float32Array.from({ length: side * side }, (_, k) => k % side),
  };
  const depth = flood(grid, [sheet(-1000, -7, 1000, 7, 5)], DRY);
  const at = (i: number, j: number) => depth[j * side + i];
  expect(at(0, 8)).toBe(5);
  expect(at(5, 8)).toBe(0);
  expect(at(6, 8)).toBe(-1); // on the shore
  expect(at(12, 8)).toBe(DRY); // high above it
  expect(at(0, 5)).toBe(5); // z = -6, inside
  expect(at(0, 4)).toBe(5); // z = -8: one sample further, so that the edge is wet
  expect(at(0, 3)).toBe(DRY);
  expect(surfaceAt(grid, depth, -10, 0)).toBe(5);
  expect(surfaceAt(grid, depth, 14, 0)).toBeNull();
  expect(surfaceAt(grid, depth, 500, 0)).toBeNull();
});

test("a fall knows its sides and its foot", () => {
  // Three across, three rows, falling towards +z.
  const vertices: number[] = [];
  for (let r = 0; r < 3; r++)
    for (const x of [-2, 0, 2]) vertices.push(x, 10 - r * 5, r, 0, 0, 1, 0, 1);
  const indices: number[] = [];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 2; c++) {
      const i = r * 3 + c;
      indices.push(i, i + 1, i + 3, i + 1, i + 4, i + 3);
    }
  const mesh = { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
  expect([...rims(mesh)]).toEqual([0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const foot = footOf(mesh);
  expect(foot.at).toEqual([0, 0, 2]);
  expect(foot.half).toBe(2);
  expect(foot.drop).toBe(10);
});

test("sheets that share an edge know each other there", () => {
  const all = neighbours([sheet(0, 0, 2, 1, 5), sheet(2, 0, 4, 1, 5), sheet(2, 0, 4, 1, 9)]);
  expect(all.map((a) => [...a])).toEqual([
    [0, 0, 1, 1],
    [0, 0, 1, 1],
    [2, 2, 2, 2],
  ]);
});
