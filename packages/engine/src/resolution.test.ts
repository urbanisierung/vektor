import { expect, test } from "vite-plus/test";
import { createFrameCap, createResolution, median } from "./resolution";

const DT = 1 / 60; // budget 0.9 * 16.67 = 15 ms

function setup(start = 1, interval = DT, from = start) {
  const scales: number[] = [];
  const resolution = createResolution(start, (s) => scales.push(s), interval, true, from);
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

test("a start below the most rises when there is time, up to the most", () => {
  const h = setup(0.75, DT, 0.6);
  h.run(60, 5);
  expect(h.scales).toEqual([0.65, 0.7, 0.75]);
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

test("a step up that had to be taken back waits 30 s, then twice as long", () => {
  const h = setup();
  h.run(3.2, 20);
  h.run(3.6, 5);
  expect(h.scales).toEqual([0.85, 0.9]);
  h.run(1.6, 20); // only the step up is taken back
  expect(h.scales).toEqual([0.85, 0.9, 0.85]);
  h.run(32, 5);
  expect(h.scales[3]).toBe(0.9);
  expect(h.changed[3]! - h.changed[2]!).toBeGreaterThanOrEqual(30);
  h.run(1.6, 20);
  h.run(58, 5);
  expect(h.scales).toEqual([0.85, 0.9, 0.85, 0.9, 0.85]);
  h.run(5, 5);
  expect(h.scales).toHaveLength(6);
});

test("a phone that gets warm goes down in small steps", () => {
  const h = setup();
  h.run(25, 12);
  h.run(1.6, 30); // at the start this would be 0.7
  expect(h.scales).toEqual([0.9]);
  h.run(1.6, 30);
  expect(h.scales).toEqual([0.9, 0.8]);
});

test("passes that overlap count once", () => {
  const scales: number[] = [];
  const resolution = createResolution(1, (s) => scales.push(s), DT, true);
  for (let i = 0; i < 600; i++)
    resolution.update(
      DT,
      new Map([
        ["a", 10],
        ["b", 10],
      ]),
      12,
    );
  expect(scales).toEqual([]);
});

test("without GPU timing one slow second is a hitch, more lower it, against 20 ms", () => {
  const h = setup();
  h.run(5, null, 1 / 51);
  expect(h.scales).toEqual([]);
  h.run(0.8, null, 1 / 30);
  h.run(3, null, 1 / 60);
  expect(h.scales).toEqual([]);
  h.run(2.5, null, 1 / 30); // sqrt(20 / 33.3) = 0.77
  expect(h.scales).toEqual([0.75]);
});

test("GPU times that are all zero are none", () => {
  const h = setup();
  h.run(6, 0, 1 / 30);
  expect(h.scales[0]).toBe(0.75);
});

test("without GPU timing it goes up again after eight calm seconds", () => {
  const h = setup();
  h.run(5.2, null, 1 / 30);
  expect(h.scales).toEqual([0.75]);
  h.run(7, null, 1 / 60);
  expect(h.scales).toEqual([0.75]);
  h.run(3, null, 1 / 60);
  expect(h.scales).toEqual([0.75, 0.8]);
});

test("a phone that saves power keeps its pixels: 30 a second from the start", () => {
  const h = setup(1, 1 / 30);
  h.run(30, null, 1 / 30);
  expect(h.scales).toEqual([]);
});

test("saving power begins while playing: fewer pixels do not help, so they come back and stay", () => {
  const h = setup(0.8);
  h.run(6, null, 1 / 60);
  h.run(60, null, 1 / 30);
  expect(h.scales.at(-1)).toBe(0.8);
  expect(h.scales.length).toBeLessThan(5);
  expect(h.changed.at(-1)! - h.changed[0]!).toBeLessThan(9);
  // It ends, and the GPU is too slow for 60: noticed again.
  h.run(5, null, 1 / 60);
  const before = h.scales.length;
  h.run(4, null, 1 / 40);
  expect(h.scales.length).toBeGreaterThan(before);
});

/** Frames drawn of 600 calls, `ms` apart. */
const drawn = (phone: boolean, ms: number): number => {
  const draws = createFrameCap(phone, 0);
  let count = 0;
  for (let i = 1; i <= 600; i++) if (draws(i * ms)) count++;
  return count;
};

test("a phone on a fast display draws every other frame, other displays draw all", () => {
  expect(drawn(true, 1000 / 120)).toBeLessThan(330);
  expect(drawn(true, 1000 / 120)).toBeGreaterThan(290);
  expect(drawn(true, 1000 / 60)).toBe(600);
  expect(drawn(false, 1000 / 120)).toBe(600);
});

/** A computer whose GPU takes `full` milliseconds at full resolution, 40 % of it whatever the resolution. */
function computer(full: number, from: number, interval = DT) {
  const scales = [from];
  const resolution = createResolution(1, (s) => scales.push(s), interval, false, from);
  const gpu = new Map<string, number>();
  return (seconds: number, timed = true): number[] => {
    for (let t = 0; t < seconds;) {
      const ms = full * (0.4 + 0.6 * scales.at(-1)! ** 2);
      // Frames wait for the display.
      const dt = Math.ceil(ms / 1000 / interval - 1e-6) * interval;
      if (timed) gpu.set("a", ms);
      resolution.update(dt, gpu);
      t += dt;
    }
    return scales;
  };
}

test("a computer with time to spare has a sharp picture within seconds", () => {
  const run = computer(6, 0.5);
  expect(run(8).at(-1)).toBe(1);
  expect(run(60).length).toBeLessThanOrEqual(3);
});

test("a computer gets as many pixels as fit, and then stays there", () => {
  const run = computer(17, 0.5);
  const scale = run(60).at(-1)!;
  expect(scale).toBeGreaterThanOrEqual(0.8);
  expect(17 * (0.4 + 0.6 * scale ** 2)).toBeLessThan(15.1);
  const before = run(0).length;
  expect(run(120).length - before).toBeLessThanOrEqual(6);
});

test("a fast display does not make the picture coarse: 60 frames a second come first, then pixels", () => {
  const run = computer(14, 1, 1 / 144);
  expect(Math.min(...run(120))).toBe(0.85);
  expect(computer(14, 0.5, 1 / 144)(30).at(-1)).toBe(0.85);
});

test("without GPU times a computer tries its way up, and tries less often what failed", () => {
  expect(computer(8, 0.5)(40, false).at(-1)).toBe(1);
  const run = computer(20, 0.7); // beyond 0.85 every other picture of the display is missed
  expect(run(20, false)).toEqual([0.7, 0.8, 0.9, 0.8]);
  expect(run(400, false).length).toBeLessThanOrEqual(12);
});
