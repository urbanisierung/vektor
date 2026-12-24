import { expect, test } from "vite-plus/test";
import {
  climbText,
  createFader,
  createHints,
  distanceText,
  heightIn,
  HINTS,
  speedIn,
  toGoal,
  Warning,
  warnings,
  wrap,
} from "./display";

test("speed, height and distance in both units", () => {
  expect(speedIn(50, "aviation")).toBe(97);
  expect(speedIn(50, "metric")).toBe(180);
  expect(heightIn(100, "aviation")).toBe(328);
  expect(heightIn(100, "metric")).toBe(100);
  expect(distanceText(3704, "aviation")).toBe("2.0 NM");
  expect(distanceText(12_345, "metric")).toBe("12.3 km");
});

test("distance and bearing to a goal: north is -z, east is +x", () => {
  const out = { distance: 0, bearing: 0 };
  expect(toGoal(out, 0, 0, 0, -100)).toEqual({ distance: 100, bearing: 0 });
  expect(toGoal(out, 0, 0, 100, 0).bearing).toBe(90);
  expect(toGoal(out, 0, 0, -100, 0).bearing).toBe(270);
});

test("warnings for stall, strong wind and low flight", () => {
  expect(warnings(0.05, 3, 300, 0)).toBe(0);
  expect(warnings(0.24, 3, 300, 0)).toBe(Warning.stall);
  expect(warnings(0.05, 12, 300, 0)).toBe(Warning.wind);
  expect(warnings(0.05, 3, 50, -4)).toBe(Warning.low);
  expect(warnings(0.05, 3, 50, 2)).toBe(0);
  expect(warnings(0.05, 3, 20, 0)).toBe(Warning.low);
});

test("a value shows while it changes and fades when it rests", () => {
  const fader = createFader(5, 4);
  expect(fader(100, 0.1)).toBe(true);
  expect(fader(102, 3)).toBe(true);
  expect(fader(102, 2)).toBe(false);
  expect(fader(110, 0.1)).toBe(true);
});

test("each hint goes once its thing has been done", () => {
  const hints = createHints();
  expect(hints.open).toBe(HINTS.keys.length === 3 ? 7 : 0);
  hints.flown(0.5, 0, 0.65);
  expect(hints.open).toBe(6);
  hints.flown(0, 0, 0.8);
  expect(hints.open).toBe(4);
  hints.menu();
  expect(hints.open).toBe(0);
  expect(HINTS.touch).toHaveLength(3);
});

test("focus goes round", () => {
  expect(wrap(0, -1, 3)).toBe(2);
  expect(wrap(2, 1, 3)).toBe(0);
  expect(wrap(-1, 1, 3)).toBe(0);
  expect(wrap(-1, -1, 3)).toBe(2);
});

test("climb and sink, in the units flown", () => {
  expect(climbText(0.04, "metric")).toBe("level");
  expect(climbText(2.34, "metric")).toBe("▲ 2.3 m/s");
  expect(climbText(-3, "metric")).toBe("▼ 3.0 m/s");
  expect(climbText(2.54, "aviation")).toBe("▲ 500 ft/min");
  expect(climbText(-1, "aviation")).toBe("▼ 200 ft/min");
});
