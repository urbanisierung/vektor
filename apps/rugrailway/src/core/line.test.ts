import { describe, expect, it } from "vite-plus/test";
import { drawn } from "./hand";
import { lay, RADIUS } from "./line";
import { BLOCKS, CLEAR, DESK, groundAt, pick, SHELF } from "./room";

const tightest = (p: Float32Array): number => {
  let least = Infinity;
  for (let i = 6; i < p.length - 6; i += 3) {
    const u = [p[i]! - p[i - 3]!, p[i + 2]! - p[i - 1]!];
    const v = [p[i + 3]! - p[i]!, p[i + 5]! - p[i + 2]!];
    const turn = Math.abs(Math.atan2(u[0]! * v[1]! - u[1]! * v[0]!, u[0]! * v[0]! + u[1]! * v[1]!));
    least = Math.min(least, Math.hypot(...v) / (turn || 1e-9));
  }
  return least;
};
const steepest = (p: Float32Array): number => {
  let most = 0;
  for (let i = 3; i < p.length; i += 3)
    most = Math.max(
      most,
      Math.abs(p[i + 1]! - p[i - 2]!) / Math.hypot(p[i]! - p[i - 3]!, p[i + 2]! - p[i - 1]!),
    );
  return most;
};
const Y = 0.16;

describe("a line becomes track", () => {
  it("is nothing when it is only a tap", () => {
    expect(lay([0, Y, 0, 0.2, Y, 0.1], null, null)).toBeNull();
  });

  it("turns a corner of a trembling hand into a curve", () => {
    const { points } = lay(
      drawn([
        [-6, Y, 0],
        [0, Y, 0],
        [0, Y, 6],
      ]),
      null,
      null,
    )!;
    expect(tightest(points)).toBeGreaterThan(RADIUS * 0.9);
    expect(points[0]).toBeCloseTo(-6, 0);
    expect(points.at(-1)).toBeCloseTo(6, 0);
  });

  it("climbs over a book", () => {
    const { points } = lay(
      drawn([
        [0, Y, 3],
        [4.5, 1, 3],
        [7, 1, 3],
        [10, Y, 3],
      ]),
      null,
      null,
    )!;
    for (let i = 0; i < points.length; i += 3)
      expect(points[i + 1]!).toBeGreaterThanOrEqual(groundAt(points[i]!, points[i + 2]!, 1) - 1e-3);
    expect(steepest(points)).toBeLessThan(0.45);
  });

  it("builds a way up to the desk and the shelf", () => {
    for (const [way, top] of [
      [
        [
          [-9, Y, 0],
          [11, Y, -4],
          [13.5, 5.5, -4.5],
          [15, 5.5, -4],
        ],
        DESK.max[1],
      ],
      [
        [
          [9, Y, 2],
          [0, Y, 2],
          [-5, 0, -9],
          [-6, 7.6, -14.6],
          [-7, 7.6, -14.6],
        ],
        SHELF.max[1],
      ],
    ] as const) {
      const { points } = lay(drawn(way), null, null)!;
      expect(points.at(-2)).toBeCloseTo(top, 1);
      expect(points[1]).toBeLessThan(1);
      expect(steepest(points)).toBeLessThan(0.8);
    }
  });

  it("goes around the leg of the bed", () => {
    const { points } = lay(
      drawn([
        [-8, 0, -5],
        [-14, 0, -5.1],
        [-14.2, 0, -9],
      ]),
      null,
      null,
    )!;
    const leg = BLOCKS[2]!;
    for (let i = 3; i < points.length - 3; i += 3) {
      const hit =
        points[i]! > leg.min[0] - 0.3 &&
        points[i]! < leg.max[0] + 0.3 &&
        points[i + 2]! > leg.min[1] - 0.3 &&
        points[i + 2]! < leg.max[1] + 0.3;
      expect(hit).toBe(false);
    }
  });

  it("bridges other track, and itself", () => {
    const { points: low } = lay(
      drawn([
        [-6, Y, -4],
        [-6, Y, 3],
      ]),
      null,
      null,
    )!;
    const { points } = lay(
      drawn([
        [-10, Y, -1],
        [3, Y, -1],
      ]),
      null,
      null,
      [{ points: low }],
    )!;
    const over = (p: Float32Array, x: number, z: number): number[] => {
      const found: number[] = [];
      for (let i = 0; i < p.length; i += 3)
        if (Math.hypot(p[i]! - x, p[i + 2]! - z) < 0.3) found.push(p[i + 1]!);
      return found;
    };
    expect(Math.min(...over(points, -6, -1))).toBeGreaterThan(Y + CLEAR - 0.1);
    const eight = lay(
      drawn([
        [-5, Y, -4],
        [5, Y, 0],
        [7, Y, -2],
        [5, Y, -4],
        [-5, Y, 0],
      ]),
      null,
      null,
    )!.points;
    const heights: number[] = [];
    for (let i = 0; i < eight.length; i += 3) heights.push(eight[i + 1]!);
    expect(Math.max(...heights)).toBeGreaterThan(Y + CLEAR - 0.1);
  });

  it("closes a ring without a kink", () => {
    const ring: [number, number, number][] = Array.from({ length: 25 }, (_, i) => [
      Math.cos((i / 24) * 6.2832) * 4,
      Y,
      Math.sin((i / 24) * 6.2832) * 3,
    ]);
    const { points, closed } = lay(drawn(ring), null, null, [], true)!;
    expect(closed).toBe(true);
    expect(Math.hypot(points[0]! - points.at(-3)!, points[2]! - points.at(-1)!)).toBeLessThan(1e-3);
    expect(points[1]).toBeCloseTo(points.at(-2)!, 5);
  });

  it("meets given ends in place and direction", () => {
    const { points } = lay(
      drawn([
        [0, Y, 0],
        [2, Y, 3],
        [6, Y, 5],
      ]),
      { at: [0, 0.6, 0], way: [1, 0] },
      null,
    )!;
    expect([...points.subarray(0, 3)]).toEqual([0, expect.closeTo(0.6), 0]);
    expect(Math.abs(points[5]! / points[3]!)).toBeLessThan(0.1);
  });
});

describe("where a finger points", () => {
  it("finds tops, and the floor under the bed", () => {
    expect(pick([5.5, 17, 16], [0, -16, -13])![1]).toBe(1);
    expect(pick([15, 17, 5], [0, -11.5, -10])![1]).toBe(5.5);
    // From low beside the bed.
    const under = pick([-4, 4.5, -5], [-10, -4.5, 0])!;
    expect(under[1]).toBe(0);
    expect(under[0]).toBeLessThan(-13);
  });
});
