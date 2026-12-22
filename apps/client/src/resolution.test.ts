import { expect, test } from "vite-plus/test";
import { createResolution, median } from "./resolution";

const DT = 1 / 60; // budget 0.9 * 16.67 = 15 ms

function setup(start = 1, interval = DT) {
  const scales: number[] = [];
  const resolution = createResolution(start, (s) => scales.push(s), interval);
  const gpu = new Map<string, number>();
  let clock = 0;
  const changed: number[] = []; // when, in seconds
  /** Frames of `dt` for `seconds` with this much GPU time, split over two passes. */
  const run = (seconds: number, ms: number | null, dt = DT): void => {
    gpu.clear();
    if (ms !== null) gpu.set("a", ms / 2).set("b", ms / 2);
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      const before = scales.length;
      clock += dt;
      resolution.update(dt, gpu);
      if (scales.length > before) changed.push(clock);
    }
  };
  return { scales, changed, run };
}

test("nothing happens in the first 2 s and in the window after them", () => {
  const h = setup();
  h.run(2.9, 60);
  expect(h.scales).toEqual([]);
});

test("over budget lowers by the square root, to a multiple of 0.05", () => {
  const h = setup();
  h.run(3.2, 20); // sqrt(15 / 20) = 0.866
  expect(h.scales).toEqual([0.85]);
});

test("never below 0.5", () => {
  const h = setup();
  h.run(6, 500);
  expect(h.scales).toEqual([0.5]);
});

test("within the budget nothing changes", () => {
  const h = setup();
  h.run(10, 14);
  expect(h.scales).toEqual([]);
});

test("the budget follows the display, held between 8.3 and 16.7 ms", () => {
  const fast = setup(1, 1 / 240);
  fast.run(3.2, 10); // 0.9 * 8.3 = 7.5 ms, though frames come at 60 Hz
  expect(fast.scales).toEqual([0.85]);
  const slow = setup(1, 1 / 20);
  slow.run(5, 14); // still 0.9 * 16.7 = 15 ms
  expect(slow.scales).toEqual([]);
});

test("the display's interval is the median, whatever single frames do", () => {
  expect(median([16, 8, 17, 16, 90])).toBe(16);
});

test("a long frame now and then is a hidden tab, several in a row are a slow machine", () => {
  const h = setup();
  h.run(2.1, 5);
  for (let i = 0; i < 20; i++) {
    h.run(0.1, 100, 0.1);
    h.run(0.2, 5);
  }
  expect(h.scales).toEqual([]);
  h.run(3, 100, 0.1);
  expect(h.scales[0]).toBe(0.5);
});

test("three calm windows give one step up, never above the start", () => {
  const h = setup(0.75);
  h.run(3.2, 20); // 0.75 * 0.866 -> 0.6
  h.run(2.8, 5);
  expect(h.scales).toEqual([0.6]);
  h.run(1, 5);
  expect(h.scales).toEqual([0.6, 0.65]);
  h.run(20, 5);
  expect(h.scales).toEqual([0.6, 0.65, 0.7, 0.75]);
});

test("a window that is not calm starts the count again", () => {
  const h = setup();
  h.run(3.2, 20);
  h.run(0.3, 5);
  for (let i = 0; i < 5; i++) {
    h.run(2, 5);
    h.run(1, 13);
  }
  expect(h.scales).toEqual([0.85]);
});

test("a step up that had to be taken back waits 30 s", () => {
  const h = setup();
  h.run(3.2, 20);
  h.run(3.6, 5);
  expect(h.scales).toEqual([0.85, 0.9]);
  h.run(1.6, 20); // 0.9 * 0.866 -> 0.75
  expect(h.scales).toEqual([0.85, 0.9, 0.75]);
  h.run(40, 5);
  expect(h.scales[3]).toBe(0.8);
  const waited = h.changed[3]! - h.changed[2]!;
  expect(waited).toBeGreaterThanOrEqual(30);
  expect(waited).toBeLessThan(32);
});

test("without GPU timing slow frames lower it, against 20 ms, and nothing raises it", () => {
  const h = setup();
  h.run(5, null, 1 / 51);
  expect(h.scales).toEqual([]);
  h.run(0.8, null, 1 / 30); // one slow second is a hitch
  h.run(3, null, 1 / 60);
  expect(h.scales).toEqual([]);
  h.run(2.5, null, 1 / 30); // sqrt(20 / 33.3) = 0.77
  expect(h.scales).toEqual([0.75]);
  h.run(20, null, 1 / 144);
  expect(h.scales).toEqual([0.75]);
});
