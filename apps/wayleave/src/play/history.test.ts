import { describe, expect, it } from "vite-plus/test";
import { shape } from "./history";

describe("history", () => {
  it("lays a curve from left to right, zero always in view", () => {
    const { points, zero, low, high } = shape([0, 50, 100], 100, 50);
    expect(points).toEqual([
      [0, 50],
      [50, 25],
      [100, 0],
    ]);
    expect([zero, low, high]).toEqual([50, 0, 100]);
  });
  it("lays debts under the zero line, and a flat nothing on it", () => {
    expect(shape([-10, 10], 10, 20).zero).toBe(10);
    expect(shape([0, 0], 10, 20).points).toEqual([
      [0, 20],
      [10, 20],
    ]);
    expect(shape([5], 10, 20).points).toEqual([[10, 0]]);
  });
});
