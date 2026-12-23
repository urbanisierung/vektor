import { expect, test } from "vite-plus/test";
import type { MaterialId, Terrain } from "../api";
import { tileMesh } from "./terrain";

const side = 65;
const terrain: Terrain = {
  side,
  spacing: 2,
  min: [-64, -64],
  heights: Float32Array.from({ length: side * side }, (_, i) => (i % side) * 0.5),
  cover: Uint8Array.from({ length: side * side }, (_, i) => (i % side < 32 ? 0 : 1)),
  layers: [0 as MaterialId, 1 as MaterialId],
};

test("the layers share the cells of a tile, facing up", () => {
  const parts = [0, 1].map((layer) => tileMesh(terrain, 0, 0, layer)!);
  expect(parts[0]!.indices.length + parts[1]!.indices.length).toBe(32 * 32 * 6);
  const { vertices, indices } = parts[0]!;
  const p = (i: number) => [...vertices.subarray(indices[i]! * 8, indices[i]! * 8 + 3)];
  const [a, b, c] = [p(0), p(1), p(2)] as [number[], number[], number[]];
  const up = (b[2]! - a[2]!) * (c[0]! - a[0]!) - (b[0]! - a[0]!) * (c[2]! - a[2]!);
  expect(up).toBeGreaterThan(0);
  expect(vertices[8]).toBe(-60); // the second vertex, two samples on
  expect(vertices[9]).toBe(1);
  expect(tileMesh(terrain, 0, 0, 2)).toBeNull();
});
