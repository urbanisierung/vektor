import { expect, test } from "vite-plus/test";
import { createShot, ease, look, project } from "./shot";

test("a place shows where it stands", () => {
  const shot = createShot();
  const out = new Float32Array(3);
  look(shot, 0, 10, 50, 0, 0, 0, 0.4);
  project(shot, 2, 0, 0, 0, out);
  expect(out[0]).toBeCloseTo(0);
  expect(out[1]).toBeCloseTo(0);
  expect(out[2]).toBeCloseTo(Math.hypot(10, 50), 3);
  project(shot, 2, 5, 0, 0, out);
  expect(out[0]).toBeCloseTo(5 / (Math.hypot(10, 50) * Math.tan(0.2) * 2), 4);
  project(shot, 2, 0, 3, 0, out);
  expect(out[1]).toBeGreaterThan(0.2);
  project(shot, 2, 0, 0, 5, out);
  expect(out[1]).toBeLessThan(0);
});

test("the spring arrives and never passes, at any frame rate", () => {
  for (const hz of [30, 60, 144]) {
    const [p, v] = [new Float32Array(1), new Float32Array(1)];
    for (let i = 0; i < hz * 3; i++) {
      ease(p, v, 0, 10, 0.4, 1 / hz);
      expect(p[0]).toBeLessThanOrEqual(10.0001);
    }
    expect(p[0]).toBeCloseTo(10, 2);
  }
});
