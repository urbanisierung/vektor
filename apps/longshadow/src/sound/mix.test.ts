import { describe, expect, test } from "vite-plus/test";
import { Cover } from "@vektor/longshadow-wasm";
import {
  BELL_PARTIALS,
  PHRASES,
  PLACE_SPOTS,
  TUNE,
  attenuation,
  breathing,
  cutoff,
  nearestPlace,
  nearestWater,
  newBells,
  pan,
  pluck,
  sample,
  shadeAfter,
  stepSound,
  stride,
  treeGrid,
  treesAt,
  windLevel,
  worldLevel,
} from "./mix";

describe("tune", () => {
  test("the eight places are consecutive parts of the one tune", () => {
    expect(PHRASES).toHaveLength(8);
    expect(PHRASES.flat()).toEqual([...TUNE]);
    for (const phrase of PHRASES) expect(phrase.length).toBeGreaterThanOrEqual(3);
  });
  test("nearest place", () => {
    PLACE_SPOTS.forEach(([x, z], i) => expect(nearestPlace(x + 5, z - 5)).toBe(i));
  });
});

test("a bell has hum, prime, tierce, quint and nominal; the hum rings longest", () => {
  expect(BELL_PARTIALS.map((p) => p.ratio)).toEqual([0.5, 1, 1.2, 1.5, 2]);
  expect(BELL_PARTIALS[0]!.seconds).toBeGreaterThan(8);
  expect(Math.max(...BELL_PARTIALS.map((p) => p.seconds))).toBe(BELL_PARTIALS[0]!.seconds);
});

test("only one newly set bell rings; several at once are a load", () => {
  expect(newBells(0b000, 0b010)).toBe(1);
  expect(newBells(0b010, 0b010)).toBe(-1);
  expect(newBells(0b000, 0b110)).toBe(-1);
  expect(newBells(0b110, 0b000)).toBe(-1);
});

test("shade builds up slowly and light returns fast", () => {
  const dark = shadeAfter(0, false, 1);
  expect(dark).toBeGreaterThan(0);
  expect(dark).toBeLessThan(0.5);
  expect(shadeAfter(0, false, 20)).toBe(1);
  expect(shadeAfter(1, true, 1)).toBeLessThan(1 - dark);
  expect(cutoff(0)).toBeGreaterThan(15_000);
  expect(cutoff(1)).toBeLessThan(400);
  expect(cutoff(0.5)).toBeLessThan(cutoff(0.25));
  expect(worldLevel(0)).toBe(1);
  expect(worldLevel(1)).toBe(0);
});

test("steps differ by ground and quicken with speed", () => {
  expect(stepSound(Cover.snow)).not.toEqual(stepSound(Cover.rock));
  for (const kind of Object.values(Cover)) expect(stepSound(kind).hz).toBeGreaterThan(0);
  expect(stride(6) / 6).toBeLessThan(stride(1.5) / 1.5);
});

test("wind rises with height and falls among trees", () => {
  expect(windLevel(250, 0)).toBeGreaterThan(windLevel(30, 0));
  expect(windLevel(100, 1)).toBeLessThan(windLevel(100, 0));
});

test("distance and side", () => {
  expect(attenuation(2)).toBeGreaterThan(attenuation(40));
  expect(pan(10, 0, 0, -1)).toBeGreaterThan(0.9);
  expect(pan(-10, 0, 0, -1)).toBeLessThan(-0.9);
});

test("terrain lookups", () => {
  const map = { side: 3, spacing: 10, heights: Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8]) };
  expect(sample(map, map.heights, 0, 0)).toBe(4);
  expect(sample(map, map.heights, 10, -10)).toBe(2);
  expect(sample(map, map.heights, 900, 900)).toBe(8);
});

test("trees are counted by cell, boulders are not trees", () => {
  const plants = new Float32Array(6 * 20);
  for (let i = 0; i < 20; i++)
    plants.set([i < 10 ? 0 : 4, i < 10 ? 100 : -300, 0, 100, 0, 1], i * 6);
  const grid = treeGrid(plants);
  expect(treesAt(grid, 100, 100)).toBeGreaterThan(0);
  expect(treesAt(grid, -300, 100)).toBe(0);
});

test("nearest water and nearest fall", () => {
  // x, z, level, half width, depth, first, stretch
  const streams = Float32Array.from([
    0, 0, 50, 1, 1, 1, 0, 2, 0, 40, 1, 1, 0, 1, 100, 0, 40, 1, 1, 1, 2, 102, 0, 40, 1, 1, 0, 2,
  ]);
  const out = { water: 0, fall: 0 };
  nearestWater(streams, 100, 0, out);
  expect(out.water).toBeCloseTo(0);
  expect(out.fall).toBeCloseTo(100);
  nearestWater(streams, 100, 0, out, (stretch) => stretch > 0);
  expect(out).toEqual({ water: 100, fall: Infinity });
});

test("a plucked string starts loud and dies", () => {
  const data = pluck(8000, 220, 1);
  const power = (from: number): number =>
    data.slice(from, from + 800).reduce((s, v) => s + v * v, 0);
  expect(data).toHaveLength(8000);
  expect(power(7200)).toBeLessThan(power(0) * 0.3);
  expect(data.every((v) => Math.abs(v) <= 1)).toBe(true);
});

test("breath is heard as it runs low, louder and faster", () => {
  expect(breathing(1, false)).toBeNull();
  expect(breathing(0.6, false)).toBeNull();
  const low = breathing(0.4, false)!;
  const lower = breathing(0.1, false)!;
  expect(lower.peak).toBeGreaterThan(low.peak);
  expect(lower.every).toBeLessThan(low.every);
  expect(breathing(0.5, true)!.every).toBeLessThanOrEqual(lower.every);
});
