import { expect, test } from "vite-plus/test";
import { streamMeshes } from "./water";

// Ten points along x, 2 m apart, with a fall of 8 m in the middle, then a second stream.
const point = (i: number, level: number, first = 0) => [i * 2, 0, level, 3, 1, first];
const streams = new Float32Array(
  [
    ...Array.from({ length: 10 }, (_, i) => point(i, i < 5 ? 20 : 12, i === 0 ? 1 : 0)),
    ...Array.from({ length: 4 }, (_, i) => point(i + 30, 5, i === 0 ? 1 : 0)),
  ].flat(),
);

test("streams are cut at falls and at their ends", () => {
  const { rivers, falls } = streamMeshes(streams);
  expect(rivers.length).toBe(3);
  expect(falls.length).toBe(1);
});

test("water faces up and flows along", () => {
  const { vertices, indices } = streamMeshes(streams).rivers[0]!;
  const p = (i: number) => [...vertices.subarray(indices[i]! * 8, indices[i]! * 8 + 3)];
  const [a, b, c] = [p(0), p(1), p(2)] as [number[], number[], number[]];
  const up = (b[2]! - a[2]!) * (c[0]! - a[0]!) - (b[0]! - a[0]!) * (c[2]! - a[2]!);
  expect(up).toBeGreaterThan(0);
  expect(vertices[8 + 6]).toBeGreaterThan(0);
  expect(vertices[8 + 7]).toBeCloseTo(0);
});

test("a fall begins at the lip and ends in the pool", () => {
  const { vertices } = streamMeshes(streams).falls[0]!;
  expect(vertices[1]).toBe(20);
  expect(vertices[vertices.length - 7]).toBe(12);
});
