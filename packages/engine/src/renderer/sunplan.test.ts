import { expect, test } from "vite-plus/test";
import { growBox } from "./geometry";
import { extent, sliceSphere, snap, sunBasis } from "./sunplan";

test("the slice sphere holds the slice's corners", () => {
  for (const [near, far, k2] of [
    [0.1, 7, 1.4],
    [0.1, 7, 0.3],
    [7, 26, 0.9],
  ] as const) {
    const { distance, radius } = sliceSphere(near, far, k2);
    const k = Math.sqrt(k2);
    expect(Math.hypot(far - distance, far * k)).toBeLessThanOrEqual(radius);
    expect(Math.hypot(near - distance, near * k)).toBeLessThanOrEqual(radius);
  }
});

test("the basis is orthonormal and right-handed, straight up too", () => {
  for (const d of [
    [0.45, 0.72, 0.35],
    [0, 1, 0],
    [1, 0, 0],
  ]) {
    const b = new Float32Array(9);
    sunBasis(b, d);
    const row = (i: number) => [...b.subarray(i * 3, i * 3 + 3)] as [number, number, number];
    const [r, u, f] = [row(0), row(1), row(2)];
    const cross = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
    expect(Math.hypot(...r)).toBeCloseTo(1, 5);
    expect(Math.hypot(...u)).toBeCloseTo(1, 5);
    cross.forEach((c, i) => expect(c).toBeCloseTo(f[i]!, 5));
  }
});

test("extents and boxes follow the transform", () => {
  const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  // A quarter turn about y and a shift.
  const m = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 10, 0, 0, 1];
  growBox(box, m, 0, [-1, 0, -2], [1, 3, 2]);
  expect([...box]).toEqual([8, 0, -1, 12, 3, 1]);
  const out = new Float32Array(2);
  extent(out, 0, box, [0, 0, 0, 0, 0, 0, 0, -1, 0], 2);
  expect([...out]).toEqual([-3, 0]);
});

test("snapping moves by whole texels", () => {
  expect(snap(1.26, 0.25)).toBe(1.25);
  expect(snap(-0.4, 0.25)).toBe(-0.5);
});
