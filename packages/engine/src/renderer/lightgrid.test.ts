import { describe, expect, it } from "vite-plus/test";
import { LightKind } from "../api";
import { addLight, createLights } from "../lights";
import { GRID, gridBounds } from "./lightgrid";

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
  it("covers position ± range of every lit light", () => {
    const lights = createLights();
    addLight(lights, lamp);
    addLight(lights, { ...lamp, position: [-10, 0, 0], range: 2 });
    expect(bounds(lights)).toEqual({ min: [-12, -2, -2], max: [5, 6, 7] });
  });

  it("reaches beyond both ends of a tube", () => {
    const lights = createLights();
    addLight(lights, { ...lamp, kind: LightKind.tube, halfLength: 2 });
    expect(bounds(lights)).toEqual({ min: [-5, -2, -1], max: [7, 6, 7] });
  });

  it("skips lights that cannot light anything", () => {
    const lights = createLights();
    addLight(lights, lamp);
    addLight(lights, { ...lamp, position: [100, 0, 0], color: [0, 0, 0] });
    addLight(lights, { ...lamp, position: [-100, 0, 0], range: 0 });
    expect(bounds(lights)).toEqual({ min: [-3, -2, -1], max: [5, 6, 7] });
  });

  it("stays a valid box without any light", () => {
    expect(bounds(createLights())).toEqual({ min: [0, 0, 0], max: [1, 1, 1] });
  });
});
