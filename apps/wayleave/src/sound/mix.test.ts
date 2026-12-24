import { describe, expect, test } from "vite-plus/test";
import { createMix, mix, type Scene } from "./mix";

const scene = (over: Partial<Scene> = {}): Scene => ({
  height: 100,
  people: 500,
  industry: 0,
  green: 0.5,
  water: 0,
  traffic: 0.5,
  night: 0,
  rain: 0,
  ...over,
});
const at = (over: Partial<Scene> = {}) => ({ ...mix(scene(over), createMix()) });

describe("mix", () => {
  test("the city falls away with height and the wind rises", () => {
    const low = at({ height: 28, industry: 1, water: 1 });
    const high = at({ height: 3200, industry: 1, water: 1 });
    for (const k of ["birds", "traffic", "voices", "industry", "water"] as const)
      expect(high[k]).toBeLessThan(low[k] * 0.35);
    expect(high.wind).toBeGreaterThan(low.wind + 0.4);
  });

  test("an empty field has birds, no voices or traffic", () => {
    const m = at({ people: 0, traffic: 0, green: 1 });
    expect(m.voices).toBe(0);
    expect(m.traffic).toBe(0);
    expect(m.birds).toBeGreaterThan(0.5);
  });

  test("more people are louder voices", () => {
    expect(at({ people: 5000 }).voices).toBeGreaterThan(at({ people: 100 }).voices);
  });

  test("night swaps birds for crickets and quiets the town", () => {
    const day = at();
    const night = at({ night: 1 });
    expect(night.birds).toBe(0);
    expect(day.crickets).toBe(0);
    expect(night.crickets).toBeGreaterThan(0.2);
    expect(night.voices).toBeLessThan(day.voices);
    expect(night.industry).toBeLessThanOrEqual(day.industry);
  });

  test("rain is heard at every height and silences birds and crickets", () => {
    expect(at({ rain: 1, height: 3200 }).rain).toBeGreaterThan(0.2);
    expect(at({ rain: 1 }).birds).toBeLessThan(0.1);
    expect(at({ rain: 1, night: 1 }).crickets).toBeLessThan(0.05);
  });

  test("any input gives levels in 0..1", () => {
    for (const v of [Number.NaN, Infinity, -Infinity, -5, 1e9]) {
      const m = at({
        height: v,
        people: v,
        industry: v,
        green: v,
        water: v,
        traffic: v,
        night: v,
        rain: v,
      });
      for (const level of Object.values(m)) {
        expect(level).toBeGreaterThanOrEqual(0);
        expect(level).toBeLessThanOrEqual(1);
      }
    }
  });
});
