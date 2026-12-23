import { expect, it } from "vite-plus/test";
import { ringOf } from "./stream";

it("keeps a tile's ring until it is well past the border", () => {
  expect(ringOf(4000, -1)).toBe(0);
  expect(ringOf(4600, -1)).toBe(1);
  expect(ringOf(4600, 0)).toBe(0);
  expect(ringOf(5100, 0)).toBe(1);
  expect(ringOf(4400, 1)).toBe(1);
  expect(ringOf(3900, 1)).toBe(0);
  expect(ringOf(40000, 2)).toBe(-1);
});
