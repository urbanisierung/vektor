import { describe, expect, test } from "vite-plus/test";
import type { Sky } from "../fixture";
import { hourAt, hourOf, sunHeight } from "./hours";

const SKIES: readonly Sky[] = ["clear", "clouds", "rain", "snow", "fog"];

describe("hours", () => {
  test("every hour under every sky gives sound numbers and enough light to play", () => {
    for (const sky of SKIES)
      for (let hour = 12; hour <= 23.9; hour += 0.1) {
        const look = hourOf(hour, sky);
        const { direction, color } = look.sun;
        expect(Math.hypot(...direction)).toBeCloseTo(1);
        expect(direction[1]).toBeGreaterThan(0);
        for (const v of [...color, look.lamps, look.haze, look.glare, look.glow, look.snow])
          expect(Number.isFinite(v) && v >= 0).toBe(true);
        for (const v of [look.lamps, look.haze, look.glare, look.glow])
          expect(v).toBeLessThanOrEqual(1);
        // Sun, a bright sky or lamps.
        expect(look.lamps > 0.5 || sunHeight(hour) > 0.05).toBe(true);
      }
  });
  test("lamps come on once and stay on", () => {
    for (const sky of SKIES) {
      let before = 0;
      for (let hour = 12; hour <= 23.9; hour += 0.1) {
        const { lamps } = hourOf(hour, sky);
        expect(lamps).toBeGreaterThanOrEqual(before);
        before = lamps;
      }
      expect(before).toBe(1);
      expect(hourOf(13, sky).lamps).toBe(0);
    }
  });
  test("a match that begins at 18:30 ends under lamps", () => {
    expect(hourOf(hourAt(18.5, 0, 0), "clear").lamps).toBe(0);
    expect(hourOf(hourAt(18.5, 1, 5400), "clear").lamps).toBeGreaterThan(0.7);
    expect(hourAt(23.5, 1, 5400)).toBeLessThan(24);
  });
});
