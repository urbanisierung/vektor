import { Cover, PART_STRIDE, PartKind } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { clearFloors, mown } from "./meadow";

test("grass is short round houses and along paths, and tall elsewhere", () => {
  const side = 65;
  const cover = new Uint8Array(side * side).fill(Cover.meadow);
  for (let j = 0; j < side; j++) cover[j * side + 60] = Cover.path;
  const parts = new Float32Array(2 * PART_STRIDE);
  parts.set([PartKind.house, 0, -40, 0, 0]);
  parts.set([PartKind.barrel, 0, 20, 0, 0], PART_STRIDE);
  const height = mown({ side, spacing: 2, cover, parts });
  const at = (x: number, z: number): number => height[(z / 2 + 32) * side + x / 2 + 32]!;
  expect(at(-40, 8)).toBeLessThan(110);
  expect(at(-40, 40)).toBe(255);
  expect(at(20, 0)).toBe(255);
  expect(at(54, 40)).toBeLessThan(150);
  expect(at(54, 40)).toBeLessThan(at(50, 40));
  expect(at(44, 40)).toBe(255);
});

test("nothing grows through the floor of a house", () => {
  const side = 65;
  const parts = new Float32Array(PART_STRIDE);
  // Ten metres wide, four deep, turned by a quarter.
  parts.set([PartKind.house, 0, 0, 0, 0, Math.PI / 2, 10, 3, 4]);
  const density = new Uint8Array(side * side).fill(255);
  clearFloors({ side, spacing: 2, cover: density, parts }, density);
  const at = (x: number, z: number): number => density[(z / 2 + 32) * side + x / 2 + 32]!;
  expect(at(0, 0)).toBe(0);
  expect(at(0, 4)).toBe(0);
  expect(at(4, 0)).toBe(255);
  expect(at(0, 8)).toBe(255);
});
