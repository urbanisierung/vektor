import { expect, test } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { halton, jitterProjection, jitterSamples, jitterUv } from "./jitter";

test("halton follows the radical inverse", () => {
  expect([1, 2, 3, 4].map((i) => halton(i, 2))).toEqual([0.5, 0.25, 0.75, 0.125]);
  expect(halton(1, 3)).toBeCloseTo(1 / 3);
  expect(halton(5, 3)).toBeCloseTo(7 / 9);
});

test("jitter stays within half a pixel and repeats after 8 frames", () => {
  const out = new Float32Array(2);
  const seen = new Set<string>();
  for (let i = 0; i < 16; i++) {
    jitterUv(out, i, 200, 100);
    expect(Math.abs(out[0]! * 200)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(out[1]! * 100)).toBeLessThanOrEqual(0.5);
    seen.add(out.join());
  }
  expect(seen.size).toBe(8);
});

test("a jittered projection moves every point by the jitter in UV", () => {
  const view = lookAt(mat4(), [3, 4, 5], [1, 1, 1]);
  const proj = perspective(mat4(), 1, 1.5, 0.1);
  const uv = (p: number[]): number[] => {
    const m = multiply(mat4(), proj, view);
    const [x, y, , w] = [0, 1, 2, 3].map(
      (r) => m[r]! * p[0]! + m[r + 4]! * p[1]! + m[r + 8]! * p[2]! + m[r + 12]!,
    );
    return [0.5 + (0.5 * x!) / w!, 0.5 - (0.5 * y!) / w!];
  };
  const points = [
    [1, 1, 1],
    [-2, 0, -7],
  ];
  const before = points.map(uv);
  jitterProjection(proj, [0.01, -0.02]);
  points.forEach((p, i) => {
    const [x, y] = uv(p);
    expect(x! - before[i]![0]!).toBeCloseTo(0.01);
    expect(y! - before[i]![1]!).toBeCloseTo(-0.02);
  });
});

test("an enlarged picture gets samples in every quarter of a drawn pixel, several times", () => {
  expect(jitterSamples(1)).toBe(8);
  const samples = jitterSamples(2);
  expect(samples).toBe(32);
  const quarters = [0, 0, 0, 0];
  const out = new Float32Array(2);
  for (let i = 0; i < samples; i++) {
    jitterUv(out, i, 1, 1, samples);
    quarters[(out[0]! < 0 ? 0 : 1) + (out[1]! < 0 ? 0 : 2)]!++;
  }
  expect(Math.min(...quarters)).toBeGreaterThanOrEqual(6);
});
