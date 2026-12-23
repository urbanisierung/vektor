import { PartKind } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import type { Level, Piece, Site } from "./index";
import { drawProp } from "./props";
import { Stock } from "./stock";

type Kind = keyof typeof PartKind;
type Three = [number, number, number];
/** Kind, size, style, most triangles, lowest and highest corner that "near" may reach. */
type Case = [Kind, Three, number, number, Three, Three];

const LEVEL = 8000;

/** A box of `size` on its spot, with `over` metres of overhang. */
function on(kind: Kind, size: Three, most: number, over = 0.05, style = 0): Case {
  const [w, h, d] = size;
  return [
    kind,
    size,
    style,
    most,
    [-w / 2 - over, -over, -d / 2 - over],
    [w / 2 + over, h + over, d / 2 + over],
  ];
}

const CASES: Case[] = [
  ["wall", [7, 1.1, 0.55], LEVEL, 700, [-3.55, -0.35, -0.55], [3.55, 1.15, 0.55]],
  ["fence", [7, 1.1, 0.14], LEVEL, 300, [-3.6, -0.25, -0.15], [3.6, 1.2, 0.15]],
  on("bench", [1.8, 0.46, 0.4], 900),
  on("table", [2, 0.76, 0.85], 900),
  on("stool", [0.36, 0.45, 0.36], 900),
  on("barrel", [0.62, 0.86, 0.62], 900),
  on("barrel", [0.62, 0.86, 0.62], 900, 0.05, 1),
  on("cart", [1.6, 1.4, 3.2], 2500, 0.1),
  on("wood", [1.6, 1.1, 0.5], 900, 0.15),
  on("sheets", [3, 2, 0], 900, 0.25),
  on("sign", [0.9, 2.2, 0.12], 900, 0.1),
  ["sign", [0.6, 0.6, 0.8], 1, 900, [-0.05, -0.65, -0.85], [0.05, 0.05, 0.05]],
  on("well", [1.6, 2.4, 1.6], 1500, 0.15),
  ["steps", [1.6, 1.2, 1.5], 0, 900, [-0.81, -0.21, -1.55], [0.81, 1.22, 0.05]],
  ["steps", [1.2, 1.2, 1.5], 1, 900, [-0.61, -0.2, -1.55], [0.61, 1.22, 0.05]],
  ["deck", [6, 1.5, 2.4], 0, 900, [-3.05, -1.55, -1.25], [3.05, 0.05, 1.25]],
  on("boat", [1.5, 0.7, 5], 2500),
  on("boat", [5, 0.7, 1.5], 2500),
  ["ladder", [0.5, 3, 0.8], 0, 900, [-0.3, -0.05, -0.85], [0.3, 3.05, 0.05]],
  on("post", [0.14, 2.6, 0.14], 900, 0.05),
  ["post", [0.14, 2.6, 0.14], 1, 900, [-0.15, -0.05, -0.6], [0.15, 2.65, 0.15]],
  on("heliograph", [1.4, 1.3, 1.4], 900),
  on("bell", [0.9, 0.9, 0.9], 1500, 0.25),
  on("beam", [3, 0.25, 0.25], 900),
  on("block", [2, 2, 1.5], 900),
  on("basket", [0.45, 0.36, 0.45], 900, 0.02),
  on("pot", [0.3, 0.36, 0.3], 900, 0.02),
  on("awning", [3, 2.2, 2], 900, 0.55),
];

function draw(piece: Piece): Map<string, Stock> {
  const stocks = new Map<string, Stock>();
  const site = {
    stock(name: string, level: Level = "near") {
      const key = `${name} ${level}`;
      let stock = stocks.get(key);
      if (!stock) stocks.set(key, (stock = new Stock()));
      return stock;
    },
  } as unknown as Site;
  expect(drawProp(site, piece)).toBe(true);
  return stocks;
}

const FAR: Kind[] = ["wall", "fence", "deck", "block", "awning", "boat", "heliograph"];

test.each(CASES)("%s %j style %i", (kind, size, style, most, low, high) => {
  const piece = { kind: PartKind[kind], at: [0, 0, 0] as Three, yaw: 0, size, style };
  const stocks = draw(piece);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let near = 0;
  let far = 0;
  for (const [key, stock] of stocks) {
    const { vertices: v } = stock.build();
    for (let i = 0; i < v.length; i += 8) {
      expect(v.subarray(i, i + 8).every(Number.isFinite)).toBe(true);
      expect(Math.hypot(v[i + 3]!, v[i + 4]!, v[i + 5]!)).toBeCloseTo(1, 3);
    }
    if (key.endsWith("far")) {
      far += stock.triangles;
      continue;
    }
    near += stock.triangles;
    for (let i = 0; i < v.length; i++) {
      if (i % 8 > 2) continue;
      min[i % 8] = Math.min(min[i % 8]!, v[i]!);
      max[i % 8] = Math.max(max[i % 8]!, v[i]!);
    }
  }
  expect(near).toBeGreaterThan(0);
  expect(near).toBeLessThanOrEqual(most);
  expect(far > 0).toBe(FAR.includes(kind));
  expect(far).toBeLessThan(near / 2);
  for (let i = 0; i < 3; i++) {
    expect(min[i]).toBeGreaterThanOrEqual(low[i]! - 1e-6);
    expect(max[i]).toBeLessThanOrEqual(high[i]! + 1e-6);
    // And it is not much smaller either.
    if (size[i]! > 0.2 && kind !== "sign" && kind !== "post")
      expect(max[i]! - min[i]!).toBeGreaterThan(size[i]! * 0.85);
  }
  // The same piece is drawn the same way again.
  expect([...draw(piece).values()].map((s) => s.build())).toEqual(
    [...stocks.values()].map((s) => s.build()),
  );
});

test("a house is no prop", () => {
  const piece = { kind: PartKind.house, at: [0, 0, 0] as Three, yaw: 0, size: [5, 3, 4] as Three };
  expect(drawProp({} as Site, { ...piece, style: 0 })).toBe(false);
});

test("a wall follows its slope", () => {
  const slope = 0.3;
  const stocks = draw({
    kind: PartKind.wall,
    at: [0, 0, 0],
    yaw: 0,
    size: [7, 1.1, 0.55],
    style: LEVEL + slope * 1000,
  });
  const { vertices: v } = stocks.get("rubble near")!.build();
  for (let i = 0; i < v.length; i += 8) {
    expect(v[i + 1]! - v[i]! * Math.tan(slope)).toBeLessThan(1.15);
  }
});
