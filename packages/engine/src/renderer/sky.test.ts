import { describe, expect, test } from "vite-plus/test";
import type { EngineContext } from "../api";
import { Day, type Daylight } from "./daylight";
import { filteredMips } from "./prefilter";
import { BAKE_FRAMES, bakedFaces, bakeSteps, createSky, skySizes } from "./sky";

describe("sky", () => {
  test("the shaders are told how much it is night", () => {
    const mist = { density: 0.01, height: 30, depth: 12 };
    const environment = { sky: 0, night: 1, fogDensity: 0.001, mist };
    const ctx = { quality: { tier: "high" }, environment } as unknown as EngineContext;
    const data = new Float32Array(100);
    const sky = createSky(ctx, { data, glow: () => 0 } as unknown as Daylight, {
      position: [0, 0, 0],
    });
    sky.prepare();
    expect(data[Day.night]).toBe(1);
    expect(data.slice(Day.mist, Day.mist + 3)).toEqual(new Float32Array([0.01, 30, 12]));
    environment.night = 0;
    sky.prepare();
    expect(data[Day.night]).toBe(0);
  });

  test("the city's light gathers in a dome only where a game asks for it", () => {
    const air = { glow: 0.5, lying: 0, hazeDepth: 1200, fog: 0, fogTop: 60, cover: 0 };
    const mist = { density: 0, height: 0, depth: 0 };
    const environment = { sky: 0, night: 1, fogDensity: 0, mist, air: { ...air, dome: 0.75 } };
    const ctx = { quality: { tier: "low" }, environment } as unknown as EngineContext;
    const data = new Float32Array(116);
    const sky = createSky(ctx, { data, glow: () => 0 } as unknown as Daylight, {
      position: [0, 0, 0],
    });
    sky.prepare();
    expect(data[Day.dome]).toBe(0.75);
    environment.air = air as typeof environment.air;
    sky.prepare();
    expect(data[Day.dome]).toBe(0);
    expect(data[Day.glow]).toBe(0.5);
  });

  test("the wide view of a flight is there only where a game asks for it", () => {
    const air = { glow: 0, lying: 0, hazeDepth: 1200, fog: 0, fogTop: 60, cover: 0 };
    const mist = { density: 0, height: 0, depth: 0 };
    const environment = { sky: 0, night: 0, fogDensity: 0, mist, air: { ...air, vista: true } };
    const ctx = { quality: { tier: "low" }, environment } as unknown as EngineContext;
    const data = new Float32Array(116);
    const sky = createSky(ctx, { data, glow: () => 0 } as unknown as Daylight, {
      position: [0, 0, 0],
    });
    sky.prepare();
    expect(data[Day.vista]).toBe(1);
    environment.air = air as typeof environment.air;
    sky.prepare();
    expect(data[Day.vista]).toBe(0);
  });

  test("a cut shows the new sky at once, a day that goes on bakes it over some frames", () => {
    expect(bakeSteps(false, false)).toBe(1);
    expect(bakeSteps(true, false)).toBe(BAKE_FRAMES);
    expect(bakeSteps(true, true)).toBe(1);
  });

  test("a later bake covers every face once", () => {
    for (const steps of [1, BAKE_FRAMES]) {
      const faces: number[] = [];
      for (let step = 0; step < steps; step++) {
        const [from, to] = bakedFaces(step, steps);
        for (let face = from; face < to; face++) faces.push(face);
      }
      expect(faces).toEqual([0, 1, 2, 3, 4, 5]);
    }
  });

  test("the filtered cube is a mip of the visible one, down to 4 texels", () => {
    for (const tier of ["low", "medium", "high", "ultra"] as const) {
      const { face, filtered } = skySizes(tier);
      expect(Number.isInteger(Math.log2(face / filtered))).toBe(true);
      expect(filtered >> (filteredMips(filtered) - 1)).toBe(4);
    }
  });
});
