import { expect, test } from "vite-plus/test";
import type { V3 } from "../building/plan";
import { gazeAt } from "./gaze";
import type { Placed } from "./placed";

const at = (id: string, [x, y, z]: V3, half: V3, prop = true): Placed => ({
  id,
  ...(prop && { prop: { id, kind: "postit", place: "desk", where: "shelf" } }),
  area: "spine",
  matrix: [],
  min: [x - half[0], y - half[1], z - half[2]],
  max: [x + half[0], y + half[1], z + half[2]],
});
const eye = [0, 1.6, 0];
const ahead = [0, 0, -1];
const board = at("board", [0, 1.6, -1.02], [0.8, 0.5, 0.02]);
const note = at("note", [0, 1.6, -0.999], [0.04, 0.04, 0.001]);

test("the nearest hit wins, and a note on a board beats the board", () => {
  expect(gazeAt([board, note], eye, ahead)?.id).toBe("note");
  expect(gazeAt([board, note], eye, [0.4, 0, -1])?.id).toBe("board");
  const front = at("front", [0, 1.6, -0.5], [0.1, 0.1, 0.1]);
  expect(gazeAt([board, note, front], eye, ahead)?.id).toBe("front");
});

test("a near miss counts within a few degrees, from within reach", () => {
  expect(gazeAt([note], eye, [0.1, 0, -1])?.id).toBe("note");
  expect(gazeAt([note], eye, [0.25, 0, -1])).toBeNull();
  expect(gazeAt([note], eye, [0, 0, 1])).toBeNull();
  expect(gazeAt([at("far", [0, 1.6, -4], [0.3, 0.3, 0.01])], eye, ahead)).toBeNull();
});

test("furniture is nothing to read", () => {
  const desk = at("desk", [0, 1.6, -0.5], [0.3, 0.3, 0.3], false);
  expect(gazeAt([desk, note], eye, ahead)?.id).toBe("note");
});
