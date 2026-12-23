import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "../renderer/cull";
import { inside, shades } from "./city";

describe("blocks of buildings", () => {
  it("are left out where the camera does not look", () => {
    const view = lookAt(mat4(), [0, 100, 0], [0, 100, -10], 0);
    const matrix = multiply(mat4(), perspective(mat4(), 1, 1.6, 0.1), view);
    const planes = new Float32Array(24);
    frustumPlanes(planes, 0, matrix);
    expect(inside(planes, [-50, 0, -900, 50, 80, -800])).toBe(true);
    expect(inside(planes, [-50, 0, 800, 50, 80, 900])).toBe(false);
    expect(inside(planes, [5000, 0, -900, 5100, 80, -800])).toBe(false);
  });

  it("cast shadows only where they touch the sun's map", () => {
    const rows = [0.01, 0, 0, 0, 0, 0, 0.01, 0, 0, 1, 0, 0];
    expect(shades(rows, [90, 0, 0, 200, 10, 50])).toBe(true);
    expect(shades(rows, [110, 0, 0, 200, 10, 50])).toBe(false);
  });
});
