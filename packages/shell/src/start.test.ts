import { expect, test } from "vite-plus/test";
import { addressWith, along } from "./start";
import { createWatch } from "./guard";

test("stopping and starting again keep what the address says of the game", () => {
  expect(addressWith("?track=3&less=2", "stopped")).toBe("?track=3&stopped");
  expect(addressWith("?track=3&stopped")).toBe("?track=3");
  expect(addressWith("?stopped", "less")).toBe("?less");
  expect(addressWith("")).toBe("?");
});

test("the bar moves on with the work, and work still to come keeps it from the end", () => {
  expect(along(0.5, 0.9, { asked: 0, done: 0 })).toBe(0.5);
  expect(along(0.5, 0.9, { asked: 4, done: 2 })).toBeCloseTo(0.7);
  expect(along(0, 1, { asked: 8, done: 8 }, 8)).toBe(0.5);
});

test("the guard steps in when the GPU is late, or slow for seconds, and not for one slow frame", () => {
  const engine = { late: 0, took: Infinity };
  const watch = createWatch(engine);
  expect(watch(0, false)).toBe(false);
  engine.late = 4000;
  expect([watch(0, true), watch(0, false)]).toEqual([false, true]);
  engine.late = 0;
  engine.took = 900;
  expect(watch(1000, false)).toBe(false);
  engine.took = 20;
  expect(watch(2000, false)).toBe(false);
  engine.took = 900;
  expect([watch(3000, false), watch(6000, false), watch(7100, false)]).toEqual([
    false,
    false,
    true,
  ]);
  expect(createWatch(engine)(0, true)).toBe(false);
});
