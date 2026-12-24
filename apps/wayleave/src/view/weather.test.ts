import { expect, test } from "vite-plus/test";
import { calendar, spellAt, sunAt, YEAR } from "./weather";

test("the calendar starts in spring and winter lies white", () => {
  expect(calendar(0).season).toBe("spring");
  expect(calendar(YEAR / 4).season).toBe("summer");
  expect(calendar(YEAR / 2).season).toBe("autumn");
  expect(calendar((3 * YEAR) / 4).season).toBe("winter");
  expect(calendar((3 * YEAR) / 4 + 20).lying).toBeGreaterThan(0.5);
  expect(calendar(YEAR / 4).lying).toBe(0);
});

const spells = (seed: number) => Array.from({ length: 40 }, (_, i) => spellAt(seed, i * 45)).join();

test("weather is a function of seed and day", () => {
  for (let day = 0; day < 2 * YEAR; day += 17) expect(spellAt(7, day)).toBe(spellAt(7, day));
  expect(spells(1)).not.toBe(spells(2));
});

test("the sun at 50 north: high at noon in summer, below the ground at midnight", () => {
  const out: [number, number, number] = [0, 0, 0];
  const summer = sunAt(out, 12, 172)[1];
  const winter = sunAt(out, 12, 355)[1];
  expect(summer).toBeGreaterThan(winter);
  expect(sunAt(out, 0, 172)[1]).toBeLessThan(0);
  // Morning sun stands in the east, evening sun in the west.
  expect(sunAt(out, 8, 172)[0]).toBeGreaterThan(0);
  expect(sunAt(out, 18, 172)[0]).toBeLessThan(0);
});
