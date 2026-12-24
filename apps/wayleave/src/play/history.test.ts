import { describe, expect, it } from "vite-plus/test";
import { MONTHS_KEPT, record, shape } from "./history";

describe("history", () => {
  it("keeps one point a month, and only the last ten years", () => {
    let h = record({ money: [], people: [] }, 100, 0);
    h = record(h, 90, 5);
    expect(h).toEqual({ money: [100, 90], people: [0, 5] });
    for (let i = 0; i < MONTHS_KEPT + 5; i++) h = record(h, i, i);
    expect(h.money).toHaveLength(MONTHS_KEPT);
    expect(h.money.at(-1)).toBe(MONTHS_KEPT + 4);
  });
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
