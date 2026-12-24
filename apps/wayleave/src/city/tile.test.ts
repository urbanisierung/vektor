import { Area, UNIT } from "@vektor/newyork";
import { Building, CHUNK, CHUNKS, ITEMS, WORLD } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { GRID, type Order } from "./order";
import { makeTile } from "./tile";

/** The chunk whose corner is (0, 0). */
const ID = (WORLD / CHUNK) * CHUNKS + WORLD / CHUNK;
/** An order of buildings at x, z with their backs to the north; `size` and `look` as in `Building`. */
function order(
  list: readonly (readonly [x: number, z: number, size: number, look: number])[],
): Order {
  const buildings = new Uint32Array(Building.words * list.length);
  const floats = new Float32Array(buildings.buffer);
  list.forEach(([x, z, size, look], i) => {
    const at = i * Building.words;
    buildings[at + Building.id] = i;
    floats.set([x, 3, z, 0, -1], at + Building.xF);
    buildings[at + Building.size] = size;
    buildings[at + Building.look] = look;
    floats[at + Building.builtF] = 1;
  });
  const heights = new Float32Array(GRID * GRID).fill(3);
  return {
    id: ID,
    roads: new Uint32Array(0),
    nodes: new Uint32Array(0),
    buildings,
    own: list.length,
    heights,
  };
}
const size = (wide: number, deep: number, zone: number) => wide | (deep << 8) | (zone << 24);
const look = (level: number, floors: number, seed: number) => level | (floors << 8) | (seed << 16);

test("whatever grows stays on its plot, runs clockwise from above and stands on its ground", () => {
  for (const [zone, wide, deep, floors] of [
    [1, 2, 4, 2],
    [1, 3, 3, 1],
    [2, 4, 5, 6],
    [2, 2, 3, 4],
    [3, 1, 2, 2],
    [3, 4, 5, 4],
    [4, 3, 3, 9],
    [4, 5, 5, 30],
    [5, 3, 3, 1],
    [5, 7, 5, 2],
  ] as const)
    for (let level = 1; level <= 5; level++)
      for (let seed = 0; seed < 40; seed++) {
        const { tile, places } = makeTile(
          order([[128, 128, size(wide, deep, zone), look(level, floors, seed * 1601)]]),
        );
        const { points, sizes, ground, top } = tile.buildings;
        const name = `zone ${zone}, level ${level}, seed ${seed}`;
        expect(sizes.length, name).toBeGreaterThan(0);
        expect(Math.max(...top), name).toBeLessThan(3000);
        for (let b = 0, at = 0; b < sizes.length; at += sizes[b++]!) {
          let area = 0;
          for (let i = 0; i < sizes[b]!; i++) {
            const k = (at + i) * 2;
            const n = (at + ((i + 1) % sizes[b]!)) * 2;
            area += points[k]! * points[n + 1]! - points[n]! * points[k + 1]!;
            expect(Math.abs(points[k]! / UNIT - 128), name).toBeLessThanOrEqual(wide * 4 + 0.2);
            expect(Math.abs(points[k + 1]! / UNIT - 128), name).toBeLessThanOrEqual(deep * 4 + 0.2);
          }
          expect(area, name).toBeGreaterThan(0);
          expect(ground[b]).toBe(30);
        }
        for (const thing of tile.things!) {
          expect(thing.high, name).toBeGreaterThan(thing.low);
          expect(Number.isFinite(thing.mid[0]), name).toBe(true);
        }
        expect(places.trees.every(Number.isFinite)).toBe(true);
      }
});

test("the same order gives the same tile", () => {
  const one = order([[100, 60, size(3, 4, 1), look(3, 2, 77)]]);
  expect(makeTile(one)).toEqual(makeTile(one));
});

test("water is painted in one piece, between what lies under and on it", () => {
  const list = ITEMS.map(
    (_, i) =>
      [20 + (i % 8) * 28, 30 + Math.floor(i / 8) * 45, 3 | (3 << 8) | ((i + 1) << 16), 1] as const,
  );
  const { kind } = makeTile(order(list)).tile.areas;
  const wet = [...kind].map((k) => k === Area.water);
  expect(wet.lastIndexOf(true) - wet.indexOf(true) + 1).toBe(wet.filter(Boolean).length);
  expect(wet.filter(Boolean).length).toBeGreaterThan(2);
});
