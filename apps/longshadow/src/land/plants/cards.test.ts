import { expect, test } from "vite-plus/test";
import { BINS, CARD_NAMES, type Card, cardData, cards, halfWidth, type Prim } from "./cards";

const RES = 128;

/** Part of a cell inside any outline, as the shader draws them. */
function coverage(card: Card): number {
  const hit = new Uint8Array(RES * RES);
  for (const p of card) {
    const [ax, ay] = p.a;
    const [ex, ey] = [p.b[0] - ax, p.b[1] - ay];
    const len = Math.hypot(ex, ey) || 1e-6;
    const reach = len + Math.max(p.w, p.w2) + 0.02;
    const lo = (v: number): number => Math.max(Math.floor((v - reach) * RES), 0);
    const hi = (v: number): number => Math.min(Math.ceil((v + reach) * RES), RES - 1);
    for (let j = lo(ay); j <= hi(ay); j++) {
      for (let i = lo(ax); i <= hi(ax); i++) {
        const [x, y] = [(i + 0.5) / RES - ax, (j + 0.5) / RES - ay];
        const u = (x * ex + y * ey) / (len * len);
        const h = Math.min(Math.max(u, 0), 1);
        let inside: boolean;
        if (p.kind === "leaf") {
          const r = (y * ex - x * ey) / len - p.w2 * len * h * h;
          inside = u > 0 && u < 1 && Math.abs(r) < halfWidth(p, u);
        } else {
          inside = Math.hypot(x - ex * h, y - ey * h) < p.w + (p.w2 - p.w) * h;
        }
        if (inside) hit[j * RES + i] = 1;
      }
    }
  }
  return hit.reduce((n, v) => n + v, 0) / (RES * RES);
}

const all = cards();
const leaves = (name: (typeof CARD_NAMES)[number]): Prim[] =>
  all[CARD_NAMES.indexOf(name)]!.filter((p) => p.kind === "leaf");
const length = (p: Prim): number => Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

test("cards show many small leaves", () => {
  // Metres of a card: a leaf of beech or bush is a finger long.
  for (const [name, card, least] of [
    ["beech", 0.56, 50],
    ["beechBough", 1.8, 400],
    ["bush", 0.6, 120],
  ] as const) {
    expect(leaves(name).length).toBeGreaterThan(least);
    const long = mean(leaves(name).map(length)) * card;
    expect(long, name).toBeGreaterThan(0.05);
    expect(long, name).toBeLessThan(0.11);
  }
  expect(leaves("bramble").length).toBeGreaterThanOrEqual(30);
});

/** The trees show sky between their twigs; needles get their width from the edge that the mips keep. */
const COVER: Partial<Record<(typeof CARD_NAMES)[number], readonly [number, number]>> = {
  dryTwig: [0.2, 0.45],
  beech: [0.28, 0.42],
  beechBough: [0.33, 0.48],
  pine: [0.17, 0.35],
  pineBough: [0.2, 0.35],
};

test("foliage covers about half of its cell, twigs of trees less", () => {
  for (const [i, name] of CARD_NAMES.entries()) {
    const c = coverage(all[i]!);
    const [lo, hi] = COVER[name] ?? [0.48, 0.66];
    expect.soft(c, name).toBeGreaterThan(lo);
    expect.soft(c, name).toBeLessThan(hi);
  }
});

test("nothing leaves its cell", () => {
  for (const p of all.flat()) {
    for (const v of [...p.a, ...p.b]) {
      expect(v).toBeGreaterThan(0.035);
      expect(v).toBeLessThan(0.965);
    }
  }
});

test("each bin lists, in painting order, what can reach it", () => {
  const data = cardData();
  const at = (i: number): number => data[i]!;
  let longest = 0;
  for (let bin = 0; bin < 8 * BINS * BINS; bin++) {
    const [start, n] = [at(bin * 4), at(bin * 4 + 1)];
    longest = Math.max(longest, n);
    for (let k = 1; k < n; k++) expect(at(start + k)).toBeGreaterThan(at(start + k - 1));
  }
  // What one texel has to look through.
  expect.soft(longest).toBeLessThan(400);
  expect(data.length % 4).toBe(0);
});
