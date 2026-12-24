import { describe, expect, it } from "vite-plus/test";
import { advance, BOXES, velocityOf, stretchCubes } from "./fall";

const still = [0, 0, 0] as const;

/** Where a drop with the hashed place 0 is, seen from the camera, along x, y or z in the first cube. */
const rel = (out: Float32Array, c: number): number => (out[8 + c]! - 0.5) * BOXES[0];

describe("rain and snow", () => {
  it("keeps a drop in the world while the camera moves, far from the origin", () => {
    const out = new Float32Array(32);
    const drift = new Float64Array(18);
    advance(out, drift, 0, [20_000, 100, -20_000], still, [0, 0], 0);
    const before = rel(out, 0);
    advance(out, drift, 0, [20_000.25, 100, -20_000], still, [0, 0], 0);
    expect(rel(out, 0)).toBeCloseTo(before - 0.25, 4);
  });

  it("falls, and keeps its drift within the cube after hours", () => {
    const out = new Float32Array(32);
    const drift = new Float64Array(18);
    for (let i = 0; i < 10_000; i++) advance(out, drift, 0, still, still, [2, 1], 1);
    for (const d of drift) expect(d).toBeLessThan(130);
    const before = rel(out, 1);
    advance(out, drift, 0, still, still, [2, 1], 0.125);
    expect((rel(out, 1) - before + 12) % 12).toBeCloseTo(11, 4);
  });

  it("smears against the camera's flight", () => {
    const out = new Float32Array(32);
    advance(out, new Float64Array(18), 0, still, [60, 0, 0], [0, 0], 0);
    expect(out[0]).toBeCloseTo(-1);
    expect(out[1]).toBeCloseTo(-8 / 60);
  });

  it("takes a jump of the camera as standing", () => {
    const out = new Float64Array(3);
    const last = new Float64Array(3).fill(Number.NaN);
    velocityOf(out, last, [0, 0, 0], 0.1);
    expect([...out]).toEqual([0, 0, 0]);
    velocityOf(out, last, [1, 0, 0], 0.1);
    expect(out[0]).toBeCloseTo(10);
    velocityOf(out, last, [500, 0, 0], 0.1);
    expect(out[0]).toBe(0);
  });
});

it("a stadium's drops stand in the view of a long lens, in steps that a slow zoom does not cross", () => {
  const cubes = new Float32Array(12);
  const radii = new Float32Array(8);
  const camera = { position: [0, 24, 82], target: [0, 0, 0], fov: 0.3 };
  stretchCubes(cubes, radii, camera, 16 / 9);
  for (let b = 0; b < 3; b++) {
    const away = Math.hypot(cubes[b * 4]!, cubes[b * 4 + 1]!, cubes[b * 4 + 2]!);
    expect(cubes[b * 4 + 2]).toBeLessThan(0);
    // As wide as the picture there.
    expect(cubes[b * 4 + 3]).toBeGreaterThan((2 * Math.tan(0.15) * away * 16) / 9);
  }
  const before = cubes.slice();
  stretchCubes(cubes, radii, { ...camera, fov: 0.301 }, 16 / 9);
  expect(cubes[11]).toBe(before[11]);
});
