import { expect, test } from "vite-plus/test";
import type { Engine } from "@vektor/engine";
import { createSky, lowSun } from "./sky";
import { createWeather } from "./weather";

const at = (...of: Parameters<typeof lowSun>) => ({ ...lowSun(...of) });

test("mist lies on the water at dawn, and is gone before noon", () => {
  expect(at(0.05, true, 0, 0.3).fog).toBeGreaterThan(0.1);
  expect(at(0.05, false, 0, 0.3).fog).toBe(0);
  expect(at(0.6, true, 0, 0.3)).toEqual({ haze: 1, fog: 0 });
  // No calm night: no mist.
  expect(at(0.05, true, 0.75, 0.96).fog).toBe(0);
  expect(at(-0.6, true, 0, 0.1).fog).toBe(0);
});

test("a low sun shows the air", () => {
  expect(at(0.08, false, 0, 0.3).haze).toBeGreaterThan(2);
  expect(at(0.9, false, 0, 0.3).haze).toBe(1);
  expect(at(-0.5, false, 0, 0.3).haze).toBe(1);
});

/** What the game's sky asks the engine for. */
const made = (vista?: boolean) => {
  const environment = {
    sun: { direction: [0, 1, 0], color: [0, 0, 0] },
    wind: [0, 0],
    drift: [0, 0],
    fogColor: [0, 0, 0],
    air: undefined as { vista?: boolean } | undefined,
  };
  const engine = { environment, context: { quality: { tier: "medium" } } } as unknown as Engine;
  const params = new URLSearchParams();
  createSky(engine, createWeather(params), params, vista);
  return environment.air?.vista;
};
test("the vista is Hudson's own: who takes this sky for another game keeps the old picture", () => {
  expect(made()).toBe(false);
  expect(made(true)).toBe(true);
});
