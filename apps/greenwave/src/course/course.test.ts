import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import type { Way } from "../cities/city";
import { type Packed, placeAt, readCourse, SPACING } from "./course";

const CITIES = [
  "new-york",
  "san-francisco",
  "paris",
  "london",
  "tokyo",
  "chicago",
  "hong-kong",
  "rome",
  "sydney",
  "vienna",
];

describe.each(CITIES)("the course of %s", async (city) => {
  const file = new URL(`../../data/${city}.json`, import.meta.url);
  const course = readCourse(JSON.parse(readFileSync(file, "utf8")) as Packed);
  const { points, signals, length } = course;
  const { WAY } = (await import(`../cities/${city}/way.ts`)) as { WAY: Way };

  it("comes by its places", () => {
    expect(length).toBeGreaterThan(8000);
    expect(length).toBeLessThan(11_200);
    for (const [x, z] of WAY.waypoints)
      expect(
        Math.min(...points.map((p) => Math.hypot(p.x - x, p.z - z))),
        `${x}, ${z}`,
      ).toBeLessThan(130);
  });

  it("has no steps, and no bend that a car cannot take", () => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(SPACING * 0.9);
      // San Francisco's streets climb by a quarter.
      expect(Math.abs(b.y - a.y), `step at ${i * SPACING} m`).toBeLessThan(1.05);
    }
    const [p, q] = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ] as [number, number, number, number][];
    for (let s = SPACING; s < length - 2 * SPACING; s += SPACING) {
      placeAt(course, s, p!);
      placeAt(course, s + SPACING, q!);
      const turn = Math.abs(((q![3] - p![3] + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      expect(SPACING / Math.max(turn, 1e-6), `bend at ${s} m`).toBeGreaterThan(7);
    }
  });

  it("leaves room for two cars everywhere", () => {
    // On the ramps of the Manhattan Bridge roads at the same height stand close on both sides.
    points.forEach(({ half, deck }, i) =>
      expect(half, `room at ${i * SPACING} m`).toBeGreaterThan(deck ? 3 : 3.5),
    );
  });

  it("has signals in order and not too close", () => {
    expect(signals.length).toBeGreaterThan(30);
    for (let i = 1; i < signals.length; i++)
      expect(signals[i]!.s - signals[i - 1]!.s).toBeGreaterThanOrEqual(60);
  });
});
