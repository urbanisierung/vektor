import { expect, test } from "vite-plus/test";
import type { Ground } from "../part";
import { bedBowls, BOWL_DEPTH, bowlRows, bowlsIn, piecesOfBowl, seatsOf, shellsOf } from "./bowl";
import { heightAt } from "./ground";
import { mouldOne } from "./mould";
import { ANAHUAC, GATE } from "./models/anahuac";

const ground = (): Ground => ({
  side: 129,
  spacing: 4,
  heights: Float32Array.from({ length: 129 * 129 }, (_, i) => (i % 129) * 0.02),
});
/** North, then west: a corner to the left, so the steps lie in the east and the north. */
const front = [
  [60, 80],
  [60, -60, 24],
  [-80, -60],
] as const;
const laid = () => {
  const land = ground();
  const n = land.heights.length;
  bedBowls([{ front, shells: true }], land, new Uint8Array(n), new Float32Array(n).fill(1));
  return { land, bowl: bowlsIn(land)[0]! };
};

test("the line turns its corner in even bays, steps to its right", () => {
  const { stations } = laid().bowl;
  expect(stations[0]!.out[0]).toBeCloseTo(1);
  expect(stations.at(-1)!.out[1]).toBeCloseTo(-1);
  for (let i = 1; i < stations.length; i++) {
    const [a, b] = [stations[i - 1]!, stations[i]!];
    expect(b.t - a.t).toBeLessThan(15);
    // Backs lie further apart than fronts in the corner, never closer.
    const back = Math.hypot(
      b.x + b.out[0] * 30 - a.x - a.out[0] * 30,
      b.z + b.out[1] * 30 - a.z - a.out[1] * 30,
    );
    expect(back).toBeGreaterThan(b.t - a.t - 0.2);
  }
});

test("the ground is level under it", () => {
  const { land, bowl } = laid();
  for (const s of bowl.stations)
    for (const w of [2, 16, BOWL_DEPTH - 2])
      expect(
        Math.abs(heightAt(land, s.x + s.out[0] * w, s.z + s.out[1] * w) - bowl.y),
      ).toBeLessThan(0.3);
});

test("people sit on its steps and look at the field", () => {
  const { bowl } = laid();
  let count = 0;
  seatsOf(bowl, (x, y, z, yaw, row) => {
    count++;
    expect(y).toBe(bowlRows[row]!.y);
    // A step ahead of them lies nearer to the field's middle.
    const [ax, az] = [x - Math.sin(yaw), z - Math.cos(yaw)];
    expect(Math.hypot(ax + 20, az - 20)).toBeLessThan(Math.hypot(x + 20, z - 20));
  });
  expect(count).toBeGreaterThan(8000);
});

test("steps look up or at the field, and stay within the budget", () => {
  for (const [lean, most] of [
    [false, 24000],
    [true, 13000],
  ] as const) {
    const pieces = piecesOfBowl(laid().bowl, lean);
    const triangles = pieces.reduce((n, p) => n + p.indices.length / 3, 0);
    expect(triangles).toBeLessThan(most);
    for (const { vertices } of pieces) expect(vertices.every(Number.isFinite)).toBe(true);
  }
});

test("umbrellas stand side by side, the gate leaves the road free", () => {
  const shells = shellsOf(laid().bowl);
  expect(shells.length).toBeGreaterThan(18);
  for (const { pieces } of mouldOne(ANAHUAC["stadium-gate"]!, false).levels)
    for (const { vertices } of pieces)
      for (let i = 0; i < vertices.length; i += 8)
        if (Math.abs(vertices[i]!) < GATE.span / 2 - 6)
          expect(vertices[i + 1]).toBeGreaterThan(5.5);
});
