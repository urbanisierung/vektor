import { expect, test } from "vite-plus/test";
import { MAX_CASTERS } from "../api";
import { createPuffs, PUFFS } from "./breath";

const live = (data: Float32Array): number[] =>
  Array.from({ length: PUFFS }, (_, i) => i * 8).filter((o) => data[o + 3]! < 1.5);

test("people breathe, a ball does not, and a run leaves its breath behind", () => {
  const puffs = createPuffs();
  const casters = new Float32Array(MAX_CASTERS * 4);
  casters.set([0, 0.95, 0, 1.2, 5, 0.1, 5, 0.2]);
  let most = 0;
  for (let i = 0; i < 600; i++) {
    casters[0]! += 7 / 60;
    casters[4]! += 7 / 60;
    puffs.advance(casters, 1 / 60);
    const now = live(puffs.data);
    most = Math.max(most, now.length);
    for (const o of now) {
      expect(puffs.data[o + 7]).toBe(0);
      expect(puffs.data[o + 1]).toBeCloseTo(1.6, 0);
      expect(puffs.data[o]).toBeLessThan(casters[0]! + 1);
    }
  }
  expect(most).toBeGreaterThanOrEqual(3);
  expect(most).toBeLessThan(12);
});

test("nobody breathes along a jump, and a halt keeps the air still", () => {
  const puffs = createPuffs();
  const casters = new Float32Array(MAX_CASTERS * 4).fill(1);
  for (let i = 0; i < 200; i++) puffs.advance(casters, 1 / 60);
  const before = puffs.data.slice();
  puffs.advance(casters, 0);
  expect(puffs.data).toEqual(before);
  casters.fill(50);
  casters.fill(1.2, 3, 4);
  puffs.advance(casters, 1 / 60);
  expect(puffs.data.every((v) => Number.isFinite(v) && Math.abs(v) < 40)).toBe(true);
});
