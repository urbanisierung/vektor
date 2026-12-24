import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "../renderer/cull";
import { createRanges, fadeOf, inside } from "./cityplan";

describe("ranges of a buffer", () => {
  it("are handed out without overlap and used again", () => {
    const ranges = createRanges(100);
    expect(ranges.take(40)).toBe(0);
    expect(ranges.take(40)).toBe(40);
    expect(ranges.take(40)).toBe(-1);
    ranges.give(0, 40);
    expect(ranges.take(10)).toBe(0);
    expect(ranges.take(30)).toBe(10);
    expect(ranges.take(20)).toBe(80);
  });

  it("grow together again when neighbours come back, in any order", () => {
    const ranges = createRanges(90);
    for (let i = 0; i < 3; i++) ranges.take(30);
    ranges.give(0, 30);
    ranges.give(60, 30);
    ranges.give(30, 30);
    expect(ranges.take(90)).toBe(0);
  });

  it("reach only as far as the last one in use", () => {
    const ranges = createRanges(100);
    ranges.take(10);
    ranges.take(20);
    expect(ranges.end).toBe(30);
    ranges.give(10, 20);
    expect(ranges.end).toBe(10);
  });

  it("find room after growing, joined with what was free at the end", () => {
    const ranges = createRanges(100);
    ranges.take(60);
    ranges.grow(200);
    expect(ranges.take(140)).toBe(60);
  });
});

it("two shapes of a building share every pixel where one takes over from the other", () => {
  for (let d = 1900; d < 2300; d += 7)
    for (const noise of [0, 0.3, 0.7, 0.999]) {
      const whole = fadeOf(d, 0, 2200, noise);
      const simple = fadeOf(d, 2200, 6200, noise);
      expect(+whole + +simple).toBe(1);
    }
  expect(fadeOf(6300, 2200, 6200, 0.999)).toBe(false);
});

describe("boxes", () => {
  it("are left out where the camera does not look", () => {
    const view = lookAt(mat4(), [0, 100, 0], [0, 100, -10], 0);
    const matrix = multiply(mat4(), perspective(mat4(), 1, 1.6, 0.1), view);
    const planes = new Float32Array(24);
    frustumPlanes(planes, 0, matrix);
    expect(inside(planes, [-50, 0, -900, 50, 80, -800])).toBe(true);
    expect(inside(planes, [-50, 0, 800, 50, 80, 900])).toBe(false);
    expect(inside(planes, [5000, 0, -900, 5100, 80, -800])).toBe(false);
  });
});
