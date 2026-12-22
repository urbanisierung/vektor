import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { isCameraCut, pyramidSizes, pyramidTexels, screenBounds } from "./hiz";

describe("pyramidSizes", () => {
  it("starts at half resolution, rounded up, and halves down to one texel", () => {
    expect(pyramidSizes(13, 7)).toEqual([
      [7, 4],
      [3, 2],
      [1, 1],
    ]);
  });

  it("lets a pixel find its texel on every mip by shifting", () => {
    for (const [width, height] of [
      [961, 541],
      [5, 1],
      [640, 360],
    ] as const) {
      const sizes = pyramidSizes(width, height);
      for (let x = 0; x < width; x++) {
        // What the reduction does: each texel takes two of the finer mip, the last one the rest.
        let texel = x >> 1;
        sizes.forEach(([w], level) => {
          if (level > 0) texel = Math.min(texel >> 1, w - 1);
          expect(Math.min(x >> (level + 1), w - 1)).toBe(texel);
        });
      }
    }
  });
});

describe("pyramidTexels", () => {
  it("picks the finest mip on which the rectangle spans two texels at most", () => {
    const sizes = pyramidSizes(640, 360);
    expect(pyramidTexels(sizes, [10, 10], [13, 13]).level).toBe(0);
    expect(pyramidTexels(sizes, [0, 0], [639, 359]).level).toBe(8);
    const { level, first, last } = pyramidTexels(sizes, [100, 100], [131, 101]);
    expect(last[0] - first[0]).toBeLessThanOrEqual(1);
    expect((131 >> level) - (100 >> level)).toBeGreaterThan(1); // one finer would not do
  });
});

describe("screenBounds", () => {
  const view = lookAt(mat4(), [0, 0, 0], [0, 0, -1], 0);
  const viewProj = multiply(mat4(), perspective(mat4(), 1, 2, 0.1), view);
  const bounds = (centre: [number, number, number], radius: number) =>
    screenBounds(viewProj, centre, radius, 800, 400);

  it("holds every point of the sphere and its closest depth", () => {
    const b = bounds([1, -0.5, -6], 1)!;
    for (let i = 0; i < 200; i++) {
      const u = (i / 199) * 2 - 1;
      const s = Math.sqrt(1 - u * u);
      const p = [1 + s * Math.cos(i * 2.4), -0.5 + u, -6 + s * Math.sin(i * 2.4)];
      const w = -p[2]!;
      const f = 1 / Math.tan(0.5);
      const x = (((p[0]! * f) / 2 / w) * 0.5 + 0.5) * 800;
      const y = (((p[1]! * f) / w) * -0.5 + 0.5) * 400;
      expect(x).toBeGreaterThanOrEqual(b.min[0]);
      expect(x).toBeLessThanOrEqual(b.max[0]);
      expect(y).toBeGreaterThanOrEqual(b.min[1]);
      expect(y).toBeLessThanOrEqual(b.max[1]);
      expect(0.1 / w).toBeLessThanOrEqual(b.depth);
    }
  });

  it("gives up on anything that reaches the near plane", () => {
    expect(bounds([0, 0, -0.5], 0.45)).toBeNull();
    expect(bounds([0, 0, 3], 1)).toBeNull();
  });
});

describe("isCameraCut", () => {
  const at = [0, 2, 0];
  it("accepts fast driving and turning", () => {
    expect(isCameraCut(at, [1, 0, 0], [1.5, 2, 0], [0.98, 0, 0.2])).toBe(false);
  });
  it("sees a jump or a turn round", () => {
    expect(isCameraCut(at, [1, 0, 0], [20, 2, 0], [1, 0, 0])).toBe(true);
    expect(isCameraCut(at, [1, 0, 0], at, [0, 0, 1])).toBe(true);
  });
});
