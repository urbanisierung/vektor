import { expect, test } from "vite-plus/test";
import { along, inBox, part, straight } from "./strokes";

test("box, part and steps", () => {
  expect(inBox([5, -5], [0, 0], [10, -10], 0)).toBe(true);
  expect(inBox([5, 5], [0, 0], [10, -10], 0)).toBe(false);
  expect(part(straight([0, 0], [100, 0]), 0.25)[2]).toEqual([25, 0]);
  expect(along([0, 0], [0, 25], 10)).toHaveLength(3);
});
