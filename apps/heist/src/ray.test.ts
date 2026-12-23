import { FIRST_PANE, Kind, Match, PANE_COUNT } from "@vektor/heist-wasm";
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
/** Every door shut. */
const SHUT = new Uint32Array(20);
SHUT[Match.doors] = 0xffffffff;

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

test("the quick test by bounds never changes the answer", () => {
  const solidCount = FIRST_PANE + PANE_COUNT + 40;
  const solids = new Float32Array(solidCount * 12);
  const quick = { solids, solidCount, words: new Uint32Array(20) };
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < solidCount; i++) {
    const q = [random() - 0.5, random() - 0.5, random() - 0.5, random()];
    const n = Math.hypot(...q);
    const at = [0, 0, 0].map(() => random() * 20 - 10);
    const half = [0, 0, 0].map(() => 0.1 + random());
    solids.set([...at, ...half, ...q.map((v) => v / n), Kind.wall], i * 12);
  }
  const all = createRay(quick);
  const single = Array.from({ length: solidCount }, (_, i) =>
    createRay({ ...quick, solids: solids.slice(i * 12, i * 12 + 12), solidCount: 1, words: SHUT }),
  );
  const { words } = quick;
  words.set(SHUT);
  for (let n = 0; n < 200; n++) {
    const d = [random() - 0.5, random() - 0.5, random() - 0.5];
    const l = Math.hypot(...d);
    const from = [0, 0, 0].map(() => random() * 16 - 8);
    const args = [...from, ...d.map((v) => v / l), 30] as unknown as Parameters<typeof all>;
    expect(all(...args)).toBeCloseTo(Math.min(...single.map((r) => r(...args))), 4);
  }
});
