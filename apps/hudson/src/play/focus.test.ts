import { expect, test } from "vite-plus/test";
import { type Box, nextBox } from "./focus";

const box = (left: number, top: number, wide = 100, tall = 40): Box => ({
  left,
  top,
  right: left + wide,
  bottom: top + tall,
});
// Two rows of two, and one wide thing below.
const all = [box(0, 0), box(110, 0), box(0, 50), box(110, 50), box(0, 100, 210)];

test("arrows go to what lies there", () => {
  expect(nextBox(all[0]!, all, 1, 0)).toBe(1);
  expect(nextBox(all[1]!, all, 0, 1)).toBe(3);
  expect(nextBox(all[3]!, all, -1, 0)).toBe(2);
  expect(nextBox(all[3]!, all, 0, 1)).toBe(4);
  expect(nextBox(all[4]!, all, 0, -1)).toBeGreaterThan(1);
});

test("at the edge there is nothing more", () => {
  expect(nextBox(all[1]!, all, 1, 0)).toBe(-1);
  expect(nextBox(all[0]!, all, 0, -1)).toBe(-1);
  expect(nextBox(all[4]!, all, 1, 0)).toBe(-1);
});
