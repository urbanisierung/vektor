import { expect, test } from "vite-plus/test";
import { areaOf, type V3 } from "../building/plan";
import { gazeAt } from "./gaze";
import { placeProps } from "./place";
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

test("a note in an open box can be read from everywhere, the box beside it, too", () => {
  const box = at("box", [0, 0.9, -0.7], [0.16, 0.14, 0.15]);
  const inside = at("inside", [0.05, 0.77, -0.65], [0.04, 0.004, 0.04]);
  for (const from of [
    [0, 1.6, 0],
    [0.7, 1.6, -0.7],
    [0, 1.6, -1.5],
  ]) {
    const to = (p: Placed) => p.min.map((v, k) => (v + p.max[k]!) / 2 - from[k]!);
    expect(gazeAt([box, inside], from, to(inside))?.id).toBe("inside");
    expect(
      gazeAt([box, inside], from, [-0.12 - from[0]!, 0.85 - from[1]!, -0.8 - from[2]!])?.id,
    ).toBe("box");
  }
  // On the far side of a cabinet nobody sees it.
  const far = at("far", [0, 0.9, -0.86], [0.04, 0.04, 0.001]);
  expect(gazeAt([box, far], eye, [0, -0.7, -0.86])?.id).toBe("box");
});

test("every prop of the building can be read by somebody who walks round it", () => {
  const all = placeProps();
  const always = all.filter((p) => !p.from);
  const hidden = all.filter((p) => {
    if (!p.prop) return false;
    const middle = p.min.map((v, k) => (v + p.max[k]!) / 2);
    const list = p.from ? [...always, p] : always;
    for (let i = 0; i < 24; i++) {
      const far = i % 2 ? 0.9 : 1.6;
      const angle = (i * Math.PI) / 12;
      const from = [
        middle[0]! + Math.sin(angle) * far,
        areaOf(p.area).min[1] + 1.65,
        middle[2]! + Math.cos(angle) * far,
      ];
      const look = middle.map((v, k) => v - from[k]!);
      if (gazeAt(list, from, look) === p) return false;
    }
    return true;
  });
  expect(hidden.map((p) => p.id)).toEqual([]);
}, 30_000);
