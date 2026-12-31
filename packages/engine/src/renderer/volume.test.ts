import { beforeAll, expect, test, vi } from "vite-plus/test";
import type { EngineContext, Stats } from "../api";
import type { Daylight } from "./daylight";
import type { createScene } from "./scene";
import { createVolume } from "./volume";

/** Anything the graphics card may be asked for. */
const flags = new Proxy({}, { get: () => 1 });
beforeAll(() => {
  for (const name of ["GPUTextureUsage", "GPUShaderStage"]) vi.stubGlobal(name, flags);
});

test("without a box nothing goes on using the textures that are gone", () => {
  const gone = new Set<unknown>();
  const made = () => {
    const thing = { createView: () => thing, destroy: () => void gone.add(thing) };
    return thing;
  };
  const device = new Proxy({}, { get: () => made });
  let bound: unknown = null;
  const daylight = {
    data: new Float32Array(116),
    words: new Uint32Array(116),
    set: (_: string, view: unknown) => void (bound = view),
  };
  const volume = createVolume(
    { device, environment: { sky: 1 }, quality: { tier: "high" } } as unknown as EngineContext,
    daylight as unknown as Daylight,
    {} as ReturnType<typeof createScene>,
    {} as Stats,
  );
  volume.set({ min: [0, 0, 0], max: [4, 4, 4] });
  volume.prepare(1);
  expect(bound).toBeTruthy();
  volume.set(null);
  volume.prepare(1);
  expect(gone.size).toBeGreaterThan(0);
  expect(gone.has(bound)).toBe(false);
});
