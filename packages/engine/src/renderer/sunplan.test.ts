import { describe, expect, it, test } from "vite-plus/test";
import { growBox } from "./geometry";
import { createStrips, createTurns, extent, sliceSphere, snap, STRIPS, sunBasis } from "./sunplan";

test("the slice sphere holds the slice's corners", () => {
  for (const [near, far, k2] of [
    [0.1, 7, 1.4],
    [0.1, 7, 0.3],
    [7, 26, 0.9],
  ] as const) {
    const { distance, radius } = sliceSphere(near, far, k2);
    const k = Math.sqrt(k2);
    expect(Math.hypot(far - distance, far * k)).toBeLessThanOrEqual(radius);
    expect(Math.hypot(near - distance, near * k)).toBeLessThanOrEqual(radius);
  }
});

test("the basis is orthonormal and right-handed, straight up too", () => {
  for (const d of [
    [0.45, 0.72, 0.35],
    [0, 1, 0],
    [1, 0, 0],
  ]) {
    const b = new Float32Array(9);
    sunBasis(b, d);
    const row = (i: number) => [...b.subarray(i * 3, i * 3 + 3)] as [number, number, number];
    const [r, u, f] = [row(0), row(1), row(2)];
    const cross = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
    expect(Math.hypot(...r)).toBeCloseTo(1, 5);
    expect(Math.hypot(...u)).toBeCloseTo(1, 5);
    cross.forEach((c, i) => expect(c).toBeCloseTo(f[i]!, 5));
  }
});

test("extents and boxes follow the transform", () => {
  const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  // A quarter turn about y and a shift.
  const m = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 10, 0, 0, 1];
  growBox(box, m, 0, [-1, 0, -2], [1, 3, 2]);
  expect([...box]).toEqual([8, 0, -1, 12, 3, 1]);
  const out = new Float32Array(2);
  extent(out, 0, box, [0, 0, 0, 0, 0, 0, 0, -1, 0], 2);
  expect([...out]).toEqual([-3, 0]);
});

test("snapping moves by whole texels", () => {
  expect(snap(1.26, 0.25)).toBe(1.25);
  expect(snap(-0.4, 0.25)).toBe(-0.5);
});

describe("turns of the maps around the camera", () => {
  const eye = [0, 0, 0];
  const reach = [100, 300];
  const run = (frames: number, moved: boolean, turns = createTurns([4, 12])) => {
    const drawn = [0, 0];
    let most = 0;
    let sweeps = 0;
    for (let f = 0; f < frames; f++) {
      turns.next(eye, moved, reach);
      const due = turns.due[0]! + turns.due[1]!;
      most = Math.max(most, due);
      for (let i = 0; i < 2; i++) drawn[i]! += turns.due[i]!;
      sweeps += Number(turns.sweep);
    }
    return { drawn, most, sweeps, turns };
  };

  it("draws all at first, then one at a time, the far one more rarely", () => {
    const { turns, most } = run(1, true);
    expect(most).toBe(2);
    const later = run(48, false, turns);
    expect(later.most).toBe(1);
    expect(later.drawn[0]).toBeGreaterThanOrEqual(11);
    expect(later.drawn[1]).toBe(4);
    expect(later.sweeps).toBeLessThanOrEqual(1);
  });

  it("takes turns while the sun moves, and ends with maps of where it stopped", () => {
    const { turns } = run(1, true);
    const turning = run(20, true, turns);
    expect(turning.most).toBe(1);
    expect(turning.drawn).toEqual([10, 10]);
    expect(turning.sweeps).toBe(10);
    const after = run(3, false, turns);
    expect(after.drawn[0]! + after.drawn[1]!).toBeGreaterThanOrEqual(1);
    expect(after.sweeps).toBeLessThanOrEqual(1);
  });

  it("keeps up with what races: the near map in every frame, the far one in every second", () => {
    const { turns } = run(1, false);
    const drawn = [0, 0];
    for (let f = 0; f < 12; f++) {
      turns.next(eye, false, reach, true);
      for (let i = 0; i < 2; i++) drawn[i]! += turns.due[i]!;
    }
    expect(drawn).toEqual([12, 6]);
  });

  it("draws all at once when the camera jumps", () => {
    const { turns } = run(1, true);
    turns.next([500, 0, 0], false, reach);
    expect([...turns.due]).toEqual([1, 1]);
  });
});

describe("strips", () => {
  it("draws all at once at first and after a jump, else a strip per frame", () => {
    const strips = createStrips(100, 0);
    strips.next(0, 0, 1);
    expect([strips.count, strips.finished, strips.after]).toEqual([STRIPS, true, STRIPS]);
    strips.next(50, 0, 1);
    expect([strips.count, strips.after]).toEqual([0, -1]);
    for (let i = 0; i < STRIPS; i++) {
      strips.next(120 + i, 0, 1);
      expect([strips.from, strips.count, strips.x]).toEqual([i, 1, 120]);
      expect(strips.finished).toBe(i === STRIPS - 1);
    }
    for (let i = 1; i < STRIPS; i++) {
      strips.next(120, 0, 2);
      expect([strips.count, strips.after]).toEqual([0, i]);
    }
    strips.next(120, 0, 2);
    expect([strips.from, strips.count, strips.after]).toEqual([0, 1, -1]);
    strips.next(900, 0, 2);
    expect([strips.count, strips.x]).toEqual([STRIPS, 900]);
  });
});
