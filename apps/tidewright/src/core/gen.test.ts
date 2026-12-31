import { expect, test } from "vite-plus/test";
import { B, T } from "./blocks";
import { COURT, grow, RUINS } from "./gen";
import { around, cellOf, columnAt, COLUMNS, HIGH, outside, ring, SEA, xOf, zOf } from "./grid";

const land = (seed: number) => {
  const work = grow(seed);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
};
const sum = (a: Uint8Array): number => a.reduce((h, v) => (Math.imul(h, 31) + v) | 0, 7);
test("columns are found from places, and neighbours are one step away", () => {
  const out = { x: 0, z: 0 };
  for (let i = 0; i < 400; i++) {
    const c = 160 * (12 + (i % 90)) + 40 + ((i * 53) % 80);
    expect(columnAt(xOf(c) + 0.3, zOf(c) - 0.3)).toBe(c);
    expect(outside(c, xOf(c) + 0.3, zOf(c), out)).toBeCloseTo(-0.2);
    for (const o of around(c))
      expect(Math.hypot(xOf(c + o) - xOf(c), zOf(c + o) - zOf(c))).toBeCloseTo(1);
  }
  expect(new Set(ring(160 * 60 + 60, 3)).size).toBe(18);
}, 60_000);
test("every seed has its places, and the same seed is the same land", () => {
  for (const seed of [1, 2, 77, 20261231]) {
    const a = land(seed);
    expect(a.ruins.length).toBe(RUINS.length);
    expect(a.stones.length).toBe(6);
    a.ruins.forEach((c, i) => {
      expect(a.thing[c]).toBe(T.relic);
      expect(a.thingAt[c]).toBe(SEA - RUINS[i]!);
    });
    expect(a.blocks[cellOf(a.tower, COURT - 1)]).toBe(B.tower);
    let dry = 0;
    const kinds = new Map<number, number>();
    for (let c = 0; c < COLUMNS; c++) {
      kinds.set(a.thing[c]!, (kinds.get(a.thing[c]!) ?? 0) + 1);
      let y = HIGH - 1;
      while (y > 0 && !a.blocks[cellOf(c, y)]) y--;
      if (y >= SEA) dry++;
    }
    expect(dry).toBeGreaterThan(2500);
    expect(kinds.get(T.bottle)).toBe(12);
    for (const [kind, least] of [
      [T.pine, 20],
      [T.oak, 20],
      [T.reed, 25],
      [T.shell, 15],
      [T.amber, 6],
      [T.bush, 5],
    ] as const)
      // prettier-ignore
      expect(kinds.get(kind) ?? 0, `${kind} in ${seed}`).toBeGreaterThan(least);
    if (seed === 77) expect(sum(a.blocks)).toBe(sum(land(77).blocks));
  }
}, 60_000);
