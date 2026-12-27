import { expect, test } from "vite-plus/test";
import opaque from "./opaque.wgsl?raw";
import { ENTRY, shrinkToFit, SURFACE } from "./pictures";
import surface from "./surface.wgsl?raw";

const room = (most: number) => (w: number, h: number) => w <= most && h <= most;

test("a picture without room is halved until it fits, or left out", () => {
  expect(shrinkToFit(100, 50, room(100))).toBe(0);
  expect(shrinkToFit(100, 50, room(30))).toBe(2);
  expect(shrinkToFit(100, 50, room(1))).toBe(-1);
  expect(shrinkToFit(100, 50, room(100), 1)).toBe(1); // where memory is short
});

test("the shaders still have the names that the pictures' shader replaces", () => {
  expect(surface.split(SURFACE)).toHaveLength(2);
  expect(opaque.split(ENTRY)).toHaveLength(2);
});
