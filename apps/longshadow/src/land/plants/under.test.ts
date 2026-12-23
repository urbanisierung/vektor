import { Cover, PlantKind } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { groundHeight, Under, undergrowth } from "./under";

const side = 65;
const spacing = 2;
const land = (cover: number, plants: number[] = []) => ({
  side,
  spacing,
  heights: Float32Array.from({ length: side * side }, (_, i) => (i % side) * 0.5),
  cover: new Uint8Array(side * side).fill(cover),
  plants: new Float32Array(plants),
});

test("the height is that of the drawn triangles", () => {
  const l = land(Cover.meadow);
  l.heights.fill(0);
  l.heights[32 * side + 33] = 1; // the corner of a cell that only one triangle has
  expect(groundHeight(l, 2, 0)).toBeCloseTo(1);
  expect(groundHeight(l, 1, 1)).toBeCloseTo(0);
  expect(groundHeight(l, 1.5, 0.5)).toBeCloseTo(0.5);
});

test("ferns and bushes keep to the trees and off the paths, and stand on the ground", () => {
  const trees = Array.from({ length: 40 }, (_, i) => [
    PlantKind.beech,
    (i % 8) * 10 - 35,
    0,
    Math.floor(i / 8) * 10 - 20,
    0,
    1,
  ]).flat();
  const wood = land(Cover.forest, trees);
  const spots = undergrowth(wood);
  expect(new Set(spots.map((s) => s.kind))).toEqual(
    new Set([Under.fern, Under.bush, Under.branch]),
  );
  for (const s of spots) expect(Math.abs(groundHeight(wood, s.x, s.z) - s.y)).toBeLessThan(0.05);
  expect(undergrowth(wood)).toEqual(spots);
  expect(undergrowth(land(Cover.path, trees))).toEqual([]);
});

test("stones lie where rock breaks", () => {
  const scree = undergrowth(land(Cover.scree)).length;
  expect(scree).toBeGreaterThan(5 * undergrowth(land(Cover.meadow)).length);
});
