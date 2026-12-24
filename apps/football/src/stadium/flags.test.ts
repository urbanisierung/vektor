import { expect, test } from "vite-plus/test";
import { BONES, flagMeshes, poseFlag } from "./flags";

test("four flags bend with fewer bones than a skin may have, with four weights each", () => {
  const meshes = flagMeshes();
  expect(BONES * 4).toBeLessThanOrEqual(256);
  for (const { mesh, joints, weights, bones } of meshes) {
    expect(bones).toBe(BONES * 4);
    expect(joints.length).toBe((mesh.vertices.length / 8) * 4);
    for (let i = 0; i < weights.length; i += 4)
      expect(weights[i]! + weights[i + 1]! + weights[i + 2]! + weights[i + 3]!).toBe(255);
  }
});

/** Where the matrix of bone `b` takes a point. */
const moved = (m: Float32Array, b: number, x: number, y: number, z: number): number[] =>
  [0, 1, 2].map(
    (c) =>
      m[b * 16 + c]! * x + m[b * 16 + 4 + c]! * y + m[b * 16 + 8 + c]! * z + m[b * 16 + 12 + c]!,
  );

test("the cloth stays on its post, streams with the wind and ripples", () => {
  const matrices = new Float32Array(BONES * 4 * 16);
  poseFlag(matrices, 0, [10, 0, 20], [3, 0], 1);
  // The hoist, at the top of the post, moves only as far as the post bends.
  const hoist = moved(matrices, 3, 0, 1.33, 0);
  expect(hoist[0]).toBeCloseTo(10, 0);
  expect(hoist[1]).toBeCloseTo(1.33, 1);
  // The fly end lies downwind.
  const fly = moved(matrices, BONES - 1, 0.45, 1.33, 0);
  expect(fly[0]! - hoist[0]!).toBeGreaterThan(0.3);
  expect(Math.abs(fly[2]! - hoist[2]!)).toBeLessThan(0.2);
  const later = new Float32Array(matrices.length);
  poseFlag(later, 0, [10, 0, 20], [3, 0], 1.35);
  expect(moved(later, BONES - 1, 0.45, 1.33, 0)[2]).not.toBeCloseTo(fly[2]!, 2);
});

test("in still air it hangs", () => {
  const matrices = new Float32Array(BONES * 4 * 16);
  poseFlag(matrices, 0, [0, 0, 0], [0, 0], 0);
  const fly = moved(matrices, BONES - 1, 0.45, 1.33, 0);
  expect(fly[1]).toBeLessThan(1.1);
});
