import { FIRST_PANE, Kind } from "@vektor/heist-wasm";
import { expect, test } from "vite-plus/test";
import { createRay } from "./ray";

/** A box per entry: centre x, half x, kind, index in the list. */
function world(boxes: readonly [number, number, number, number][], turn = false) {
  const solidCount = FIRST_PANE + 60;
  const solids = new Float32Array(solidCount * 12);
  for (let i = 0; i < solidCount; i++) solids.set([1e6, 0, 0, 0, 0, 0, 0, 0, 0, 1], i * 12);
  for (const [x, half, kind, i] of boxes) {
    const q = turn ? [0, Math.SQRT1_2, 0, Math.SQRT1_2] : [0, 0, 0, 1];
    solids.set([x, 0, 0, half, 1, turn ? 0.5 : 1, ...q, kind], i * 12);
  }
  return { solids, solidCount, words: new Uint32Array(20) };
}
const LAST = FIRST_PANE + 59;

test("a ray stops at the nearest wall and passes beside it", () => {
  const ray = createRay(
    world([
      [5, 1, Kind.wall, LAST],
      [9, 1, Kind.wall, LAST - 1],
    ]),
  );
  expect(ray(0, 0, 0, 1, 0, 0, 20)).toBeCloseTo(4);
  expect(ray(0, 3, 0, 1, 0, 0, 20)).toBe(20);
  expect(ray(0, 0, 0, -1, 0, 0, 20)).toBe(20);
});

test("turned boxes are hit on their turned face", () => {
  expect(createRay(world([[5, 2, Kind.wall, LAST]], true))(0, 0, 0, 1, 0, 0, 20)).toBeCloseTo(4.5);
});

test("open doors and broken panes let it through, closed ones stop it", () => {
  const w = world([
    [3, 0.1, Kind.door, 1],
    [6, 0.1, Kind.pane, FIRST_PANE + 33],
  ]);
  const ray = createRay(w);
  expect(ray(0, 0, 0, 1, 0, 0, 20)).toBeCloseTo(5.9);
  w.words[4] = 1 << 2;
  expect(ray(0, 0, 0, 1, 0, 0, 20)).toBeCloseTo(2.9);
  w.words[4] = 0;
  w.words[7] = 2;
  expect(ray(0, 0, 0, 1, 0, 0, 20)).toBe(20);
});
