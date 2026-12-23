import { describe, expect, it } from "vite-plus/test";
import { coverage, expected, fieldOf, KIND_FLOATS, keepAt, packKinds, reachOf } from "./grassplan";

const tiers = ["low", "medium", "high", "ultra"] as const;
const round = (v: number) => Math.round(v * 1000) / 1000;
/** Blades a square metre of ground holds, at `d` metres. */
const density = (tier: (typeof tiers)[number], ring: number, d: number) => {
  const r = fieldOf(tier).rings[ring]!;
  return (r.side / 4) ** 2 * keepAt(r, d);
};

describe("grass rings", () => {
  it("grow as many blades as a meadow needs, fewer and fewer", () => {
    expect(density("high", 0, 2)).toBeGreaterThanOrEqual(300);
    expect(density("high", 0, 2)).toBeLessThanOrEqual(400);
    expect(density("high", 1, 16)).toBeGreaterThanOrEqual(55);
    expect(density("high", 1, 16)).toBeLessThanOrEqual(70);
    expect(density("high", 2, 46)).toBeGreaterThanOrEqual(6);
    expect(density("high", 2, 46)).toBeLessThanOrEqual(10);
  });
  it("cover the same area however far, until they shrink away", () => {
    for (const tier of tiers) {
      const near = coverage(fieldOf(tier), 2);
      for (let d = 3; d < reachOf(fieldOf(tier)) - 14; d += 1) {
        expect(coverage(fieldOf(tier), d) / near).toBeGreaterThan(0.8);
        expect(coverage(fieldOf(tier), d) / near).toBeLessThan(1.25);
      }
      expect(coverage(fieldOf(tier), reachOf(fieldOf(tier)))).toBe(0);
    }
  });
  it("end at 90 m on high", () => expect(reachOf(fieldOf("high"))).toBe(90));
  it("stay within the budget of each tier, in each ring's part of the buffer", () => {
    const budget = { low: 60_000, medium: 60_000, high: 150_000, ultra: 250_000 };
    for (const tier of tiers) {
      const { rings } = fieldOf(tier);
      expect(rings.reduce((sum, r) => sum + r.cap, 0)).toBeLessThanOrEqual(budget[tier]);
      // A wide view, 110 degrees across with the tiles cut by its sides.
      for (const r of rings) expect(expected(r, 1.9)).toBeLessThan(r.cap);
    }
  });
  it("keep each ring's part of the buffer on a binding's alignment", () => {
    for (const tier of tiers)
      for (const r of fieldOf(tier).rings) expect((r.cap * 16) % 256).toBe(0);
  });
});

describe("packKinds", () => {
  it("writes one row per layer, and nothing grows where there is none", () => {
    const out = packKinds([
      null,
      {
        height: 0.4,
        color: [0.1, 0.2, 0.05],
        flowers: [0.9, 0.8, 0.1],
        dry: 0.25,
        still: true,
        reeds: 1.6,
      },
      { height: 0.2, color: [0.3, 0.3, 0.1] },
    ]);
    expect(out.length).toBe(16 * KIND_FLOATS);
    expect([...out.subarray(0, KIND_FLOATS)]).toEqual(Array.from({ length: KIND_FLOATS }, () => 0));
    const row = (i: number) => [...out.subarray(i * KIND_FLOATS, (i + 1) * KIND_FLOATS)];
    expect(row(1).map(round)).toEqual([0.1, 0.2, 0.05, 0.4, 0.9, 0.8, 0.1, 1, 0.25, 1, 1.6, 1]);
    expect(row(2).map(round)).toEqual([0.3, 0.3, 0.1, 0.2, 0, 0, 0, 0, 0, 0, 0, 1]);
  });
});
