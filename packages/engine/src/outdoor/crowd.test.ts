import { expect, test } from "vite-plus/test";
import { LANE_WORDS, packCrowd, SHAPE_WORDS, THING_WORDS } from "./crowd";

const shape = (capacity: number) => ({
  vertices: new Float32Array(8 * 3),
  indices: new Uint32Array([0, 1, 2]),
  capacity,
});
const tables = packCrowd({
  shapes: [shape(10), shape(5)],
  things: [{ levels: [{ shape: 0, to: 100 }], lamp: { shape: 1, to: 900 }, tints: [[1, 0.5, 0]] }],
  lanes: [{ speed: 8, gap: 20, density: 0.5, stop: 0.75, things: [{ thing: 0, share: 1 }] }],
});

test("shapes take their places in the instance buffer one after another", () => {
  expect(tables.instances).toBe(15);
  expect([...tables.shapes]).toEqual([0, 10, 10, 5]);
  expect(SHAPE_WORDS).toBe(2);
});

test("a thing carries its levels, its lamp and its tints", () => {
  const words = new Uint32Array(tables.things);
  const floats = new Float32Array(tables.things);
  expect(words.length).toBe(THING_WORDS);
  expect([...words.subarray(0, 4)]).toEqual([0, 0xffffffff, 0xffffffff, 1]);
  expect([...floats.subarray(4, 8)]).toEqual([100, 0, 0, 900]);
  expect(words[8]).toBe(1);
  expect(words[9]).toBe(0x0080ff);
});

test("a lane's shares are running totals, ending at one", () => {
  const floats = new Float32Array(tables.lanes);
  expect(floats.length).toBe(LANE_WORDS);
  expect([...floats.subarray(0, 4)]).toEqual([8, 20, 0.5, 0.75]);
  expect(floats[8]).toBeGreaterThanOrEqual(1);
});
