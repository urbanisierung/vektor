import { expect, test } from "vite-plus/test";
import { BLOOM_LEVELS, bloomBase, outputSize } from "./sizes";

test("output size undoes the render scale", () => {
  expect(outputSize(1536, 864, 0.6)).toEqual([2560, 1440]);
  expect(outputSize(2560, 1440, 1)).toEqual([2560, 1440]);
});

test("the bloom pyramid starts at half output resolution", () => {
  expect(bloomBase(2560, 1440)).toEqual([1280, 720]);
  expect(bloomBase(961, 541)).toEqual([481, 271]);
});

test("tiny outputs still hold every bloom level", () => {
  const [width, height] = bloomBase(1, 1);
  expect(Math.min(width, height) >> (BLOOM_LEVELS - 1)).toBeGreaterThanOrEqual(1);
});
