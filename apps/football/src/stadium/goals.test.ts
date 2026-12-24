import { expect, test } from "vite-plus/test";
import { GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH } from "../pitch";
import { netShape } from "./goals";

/** `NET_DEPTH` of crates/football/src/pitch.rs. */
const NET_DEPTH = 2;
const at = (shape: ReturnType<typeof netShape>, sheet: number, i: number, j: number) => {
  const { columns, index } = shape.sheets[sheet]!;
  const p = index[j * columns + i]!;
  return { p, x: shape.home[p * 3]!, y: shape.home[p * 3 + 1]!, z: shape.home[p * 3 + 2]! };
};

test.each([-1, 1])("the net of goal %i is as deep and wide as the sim's box", (end) => {
  const shape = netShape(end, 0.25);
  for (const { columns, rows, index } of shape.sheets) expect(index.length).toBe(columns * rows);
  let deepest = 0;
  for (let p = 0; p < shape.home.length / 3; p++) {
    const deep = shape.home[p * 3]! * end - HALF_LENGTH;
    deepest = Math.max(deepest, deep);
    expect(deep).toBeGreaterThan(0);
    expect(Math.abs(shape.home[p * 3 + 2]!)).toBeLessThan(GOAL_HALF + 0.2);
    expect(shape.home[p * 3 + 1]!).toBeLessThan(GOAL_HEIGHT + 0.2);
  }
  expect(deepest).toBeGreaterThanOrEqual(NET_DEPTH);
  expect(deepest).toBeLessThan(NET_DEPTH + 0.4);
});

test("the side sheets hang on the very points of roof and back", () => {
  const shape = netShape(1, 0.25);
  const [main, ...sides] = shape.sheets;
  for (const [k, side] of sides.entries()) {
    const edge = k === 0 ? 0 : main!.columns - 1;
    for (let i = 0; i < side.columns; i++)
      expect(at(shape, k + 1, i, 0).p).toBe(at(shape, 0, edge, i).p);
    for (let j = 0; j < side.rows; j++)
      expect(at(shape, k + 1, side.columns - 1, j).p).toBe(
        at(shape, 0, edge, side.columns - 1 + j).p,
      );
  }
});

test("front, top corners and pegs are held", () => {
  const shape = netShape(1, 0.4);
  const main = shape.sheets[0]!;
  const back = shape.sheets[1]!.columns - 1;
  for (let i = 0; i < main.columns; i++) expect(shape.pins[at(shape, 0, i, 0).p]).toBe(1);
  for (const i of [0, main.columns - 1]) expect(shape.pins[at(shape, 0, i, back).p]).toBe(1);
  for (let j = 0; j < shape.sheets[1]!.rows; j++) expect(shape.pins[at(shape, 1, 0, j).p]).toBe(1);
  expect(shape.pins[at(shape, 0, 0, main.rows - 1).p]).toBe(1);
});
