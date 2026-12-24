import { describe, expect, it } from "vite-plus/test";
import { LightKind } from "../api";
import { addLight, createLights } from "../lights";
import { createStickyBounds, GRID, gridBounds } from "./lightgrid";

const lamp = {
  kind: LightKind.point,
  position: [1, 2, 3],
  direction: [1, 0, 0],
  color: [1, 1, 1],
  range: 4,
} as const;

function bounds(lights: ReturnType<typeof createLights>): { min: number[]; max: number[] } {
  const out = new Float32Array(8);
  gridBounds(out, 0, lights);
  const min = [...out.subarray(0, 3)];
  return { min, max: min.map((v, i) => v + out[4 + i]! * GRID[i]!) };
}

describe("gridBounds", () => {
  it("covers position ± range of every lit light, snapped outwards", () => {
    const lights = createLights();
    addLight(lights, lamp);
    addLight(lights, { ...lamp, position: [-10, 0, 0], range: 2 });
    expect(bounds(lights)).toEqual({ min: [-12, -4, -4], max: [8, 8, 8] });
  });

  it("reaches beyond both ends of a tube", () => {
    const lights = createLights();
    addLight(lights, { ...lamp, kind: LightKind.tube, halfLength: 2 });
    expect(bounds(lights)).toEqual({ min: [-8, -4, -4], max: [8, 8, 8] });
  });

  it("skips lights that cannot light anything", () => {
    const lights = createLights();
    addLight(lights, lamp);
    addLight(lights, { ...lamp, position: [100, 0, 0], color: [0, 0, 0] });
    addLight(lights, { ...lamp, position: [-100, 0, 0], range: 0 });
    expect(bounds(lights)).toEqual({ min: [-4, -4, -4], max: [8, 8, 8] });
  });

  it("stays a valid box without any light", () => {
    expect(bounds(createLights())).toEqual({ min: [0, 0, 0], max: [1, 1, 1] });
  });
});

describe("gridBounds of spots", () => {
  // A fixed generator, so that a failure repeats.
  let seed = 1;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const unit = (): [number, number, number] => {
    const y = 2 * random() - 1;
    const a = 2 * Math.PI * random();
    const r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const spot = { ...lamp, kind: LightKind.spot, position: [0, 0, 0], range: 40 } as const;

  it("holds every point inside the cone", () => {
    for (let n = 0; n < 200; n++) {
      const direction = unit();
      const outer = 0.05 + 3 * random();
      const lights = createLights();
      addLight(lights, { ...spot, direction, outer });
      const { min, max } = bounds(lights);
      // One expect per lamp: one per point is slow enough to time out on a busy machine.
      let outside = 0;
      for (let p = 0; p < 500; p++) {
        const v = unit();
        const dot = v[0] * direction[0] + v[1] * direction[1] + v[2] * direction[2];
        if (dot < Math.cos(outer)) continue;
        const distance = 40 * (p % 2 ? 1 : random());
        for (let i = 0; i < 3; i++) {
          const x = v[i]! * distance;
          outside = Math.max(outside, min[i]! - x, x - max[i]!);
        }
      }
      expect(outside).toBeLessThanOrEqual(1e-3);
    }
  }, 30_000);

  it("does not reach behind a downward lamp", () => {
    const lights = createLights();
    addLight(lights, { ...spot, position: [0, 6, 0], direction: [0, -1, 0], range: 10 });
    expect(bounds(lights)).toEqual({ min: [-8, -4, -8], max: [8, 8, 8] });
  });
});

describe("createStickyBounds", () => {
  it("keeps the box while the lights stay inside and near its sides", () => {
    const lights = createLights();
    addLight(lights, lamp);
    const update = createStickyBounds();
    const first = [...update(lights)];
    lights.data[0] = -2;
    lights.data[3] = 2;
    expect([...update(lights)]).toEqual(first);
    lights.data[0] = 40;
    expect(update(lights)[0]).toBe(36);
  });
});
