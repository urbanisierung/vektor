import { expect, test } from "vite-plus/test";
import { askTilt, lean, tiltSteer } from "./tilt";

test("leaning is measured along the screen as it is turned", () => {
  expect(lean(0, 20, 0).roll).toBeCloseTo(20);
  // Held landscape, turned left: the phone's own length lies across.
  expect(lean(20, -60, 90).roll).toBeCloseTo(20 * 1, 0);
  expect(lean(0, 0, 0).roll).toBeCloseTo(0);
});

test("tilt steering: still in the middle, fine near it, full at the end", () => {
  expect(tiltSteer(1.5)).toBe(0);
  expect(tiltSteer(28)).toBe(1);
  expect(tiltSteer(-40)).toBe(-1);
  expect(tiltSteer(14.75)).toBeLessThan(0.5);
  expect(tiltSteer(14.75)).toBeGreaterThan(0.25);
});

test("without a sensor there is no tilt", async () => {
  expect(await askTilt()).toBe(false);
});
