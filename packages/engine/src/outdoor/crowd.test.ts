import { expect, test } from "vite-plus/test";
import {
  LANE_WORDS,
  markShapes,
  packCrowd,
  reachOf,
  SHAPE_WORDS,
  shadowReach,
  THING_WORDS,
} from "./crowd";

const shape = (capacity: number) => ({
  vertices: new Float32Array(8 * 3),
  indices: new Uint32Array([0, 1, 2]),
  capacity,
});
const tables = packCrowd({
  shapes: [shape(10), shape(5)],
  things: [{ levels: [{ shape: 0, to: 100 }], lamp: { shape: 1, to: 900 }, tints: [[1, 0.5, 0]] }],
  lanes: [
    { speed: 8, gap: 20, density: 0.5, stop: 0.75, things: [{ thing: 0, share: 1 }], row: 8 },
  ],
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
  expect(floats[11]).toBe(8);
});

test("a patch is as far seen as its farthest thing, and its lamps at night", () => {
  const records = new Float32Array(16);
  const bits = new Uint32Array(records.buffer);
  bits[7] = 0; // lane 0
  bits[15] = 1 << 24; // thing 0, standing
  const lanes = [{ speed: 8, gap: 20, density: 1, stop: 0, things: [{ thing: 0, share: 1 }] }];
  const things = [{ levels: [{ shape: 0, to: 100 }], lamp: { shape: 1, to: 900 }, tints: [] }];
  expect(reachOf(things, lanes, records)).toEqual({ day: 100, night: 900 });
  expect(reachOf(things, lanes, new Float32Array(0))).toEqual({ day: 0, night: 0 });
});

test("only shapes that a patch may show at its distance are drawn", () => {
  const thing = {
    levels: [
      { shape: 0, to: 100 },
      { shape: 1, to: 500 },
    ],
    lamp: { shape: 2, to: 2000 },
    tints: [],
  };
  const marks = (near: number, far: number, night: boolean, brakes = false) => {
    const nearest = new Float32Array(3).fill(Infinity);
    markShapes(nearest, thing, near, far, night, brakes);
    return [...nearest];
  };
  const no = Infinity;
  expect(marks(0, 80, false)).toEqual([0, no, no]);
  expect(marks(20, 300, false)).toEqual([20, 100, no]);
  expect(marks(150, 300, false)).toEqual([no, 150, no]);
  expect(marks(600, 900, false)).toEqual([no, no, no]);
  expect(marks(600, 900, true)).toEqual([no, no, 600]);
  expect(marks(150, 300, false, true)).toEqual([no, 150, 150]);
  // Of several patches the nearest counts.
  const nearest = new Float32Array(3).fill(Infinity);
  markShapes(nearest, thing, 40, 90, false, false);
  markShapes(nearest, thing, 10, 90, false, false);
  markShapes(nearest, thing, 30, 90, false, false);
  expect(nearest[0]).toBe(10);
});

const map = (half: number) => new Float32Array([0, 0.6 / half, 0.8 / half, 3]);
test("a shadow map near the camera leaves out what is far away", () => {
  expect(shadowReach(map(30))).toBeGreaterThan(90);
  expect(shadowReach(map(30))).toBeLessThan(150);
  expect(shadowReach(map(260))).toBeGreaterThan(500);
});
