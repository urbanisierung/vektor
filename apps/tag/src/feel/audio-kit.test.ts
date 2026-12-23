import { SOLID_STRIDE, Solid } from "@vektor/shell";
import { Kind } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { surfaceAt, wallAt } from "./audio-kit";

function level(...boxes: [number[], number[], number[], number][]) {
  const solids = new Float32Array(boxes.length * SOLID_STRIDE);
  boxes.forEach(([center, half, rot, kind], i) => {
    const at = i * SOLID_STRIDE;
    solids.set(center, at + Solid.center);
    solids.set(half, at + Solid.half);
    solids.set(rot, at + Solid.rot);
    solids[at + Solid.kind] = kind;
  });
  return { solids, solidCount: boxes.length };
}

const flat = [0, 0, 0, 1];

test("the solid under the feet, the higher of two", () => {
  const sim = level(
    [[0, -0.5, 0], [20, 0.5, 20], flat, Kind.plaza],
    [[5, 1, 0], [2, 1, 2], flat, Kind.steel],
    [[-5, 0.01, 0], [2, 0.01, 2], flat, Kind.glass],
  );
  expect(surfaceAt(sim, 0, 0, 0)).toBe(Kind.plaza);
  expect(surfaceAt(sim, 5, 2, 0)).toBe(Kind.steel);
  expect(surfaceAt(sim, -5, 0.02, 0)).toBe(Kind.glass);
  expect(surfaceAt(sim, 0, 8, 0)).toBe(Kind.concrete);
});

test("turned boxes", () => {
  // A long plank turned 90 degrees about Y lies along Z.
  const h = Math.SQRT1_2;
  const sim = level([[0, 1, 0], [6, 0.1, 0.5], [0, h, 0, h], Kind.steel]);
  expect(surfaceAt(sim, 0, 1.1, 5)).toBe(Kind.steel);
  expect(surfaceAt(sim, 5, 1.1, 0)).toBe(Kind.concrete);
  // A ramp turned about Z: its top is higher towards +x.
  const a = 0.25;
  const ramp = level([
    [0, 0, 0],
    [4, 0.1, 2],
    [0, 0, Math.sin(a / 2), Math.cos(a / 2)],
    Kind.glass,
  ]);
  expect(surfaceAt(ramp, 3 * Math.cos(a), 3 * Math.sin(a) + 0.1, 0)).toBe(Kind.glass);
});

test("the wall beside", () => {
  const sim = level([[1, 2, 0], [0.4, 2, 5], flat, Kind.steel]);
  expect(wallAt(sim, 0.35, 1, 0)).toBe(Kind.steel);
  expect(wallAt(sim, -1, 1, 0)).toBe(Kind.concrete);
});
