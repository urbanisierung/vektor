import { expect, test } from "vite-plus/test";
import { createDrift } from "./drift";

type Drift = ReturnType<typeof createDrift>;
const run = (d: Drift, seconds: number, angle: number, speed: number, crash = false): void => {
  for (let i = 0; i < seconds * 60; i++) d.update(1 / 60, angle, speed, crash);
};

test("no points while driving straight or crawling", () => {
  const d = createDrift();
  run(d, 2, 0.05, 30);
  run(d, 2, 0.6, 4);
  expect([d.pending, d.total]).toEqual([0, 0]);
});

test("points grow with angle and speed", () => {
  const a = createDrift();
  const b = createDrift();
  const c = createDrift();
  run(a, 1, 0.3, 20);
  run(b, 1, 0.6, 20);
  run(c, 1, 0.3, 40);
  expect(a.pending).toBeGreaterThan(0);
  expect(b.pending).toBeCloseTo(a.pending * 2);
  expect(c.pending).toBeCloseTo(a.pending * 2);
});

test("banks with the multiplier after straightening", () => {
  const d = createDrift();
  run(d, 1, 0.5, 20);
  run(d, 0.5, 0, 20);
  run(d, 1, -0.5, 20);
  expect(d.multiplier).toBe(2);
  const pending = d.pending;
  run(d, 2, 0, 20);
  expect(d.total).toBe(Math.round(pending * 2));
  expect([d.pending, d.multiplier]).toEqual([0, 1]);
});

test("a long slide raises the multiplier, capped", () => {
  const d = createDrift();
  run(d, 4.1, 0.5, 20);
  expect(d.multiplier).toBe(3);
  run(d, 40, 0.5, 20);
  expect(d.multiplier).toBe(5);
});

test("a crash loses what is not banked", () => {
  const d = createDrift();
  run(d, 1, 0.5, 20);
  run(d, 2, 0, 20);
  const banked = d.total;
  run(d, 1, 0.5, 20);
  d.update(1 / 60, 0.5, 20, true);
  expect([d.total, d.pending, d.multiplier]).toEqual([banked, 0, 1]);
});

test("spinning backwards scores nothing", () => {
  const d = createDrift();
  run(d, 1, 2.5, 20);
  expect(d.pending).toBe(0);
});
