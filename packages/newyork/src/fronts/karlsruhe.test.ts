import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { cornerOf, readTile, type Tile } from "../tile";
import { dress } from "./karlsruhe";

const load = (column: number, row: number): Tile =>
  readTile(
    new Uint8Array(
      gunzipSync(
        readFileSync(
          new URL(`../../../cities/data/karlsruhe/tiles/${column}_${row}.bin`, import.meta.url),
        ),
      ),
    ),
  );
/** The tile of a place, metres. */
const over = (x: number, z: number): readonly [number, number] => [
  Math.floor((x + 20480) / 1024),
  Math.floor((z + 20480) / 1024),
];

it("puts tiled roofs on most houses, and the same ones on every load", () => {
  const at = over(9300, -1100); // Ettlingen
  expect(cornerOf(...at)[0]).toBeLessThan(9300);
  const [a, b] = [dress(load(...at), ...at), dress(load(...at), ...at)];
  expect(a.buildings.kind).toEqual(b.buildings.kind);
  expect(a.buildings.roof).toEqual(b.buildings.roof);
  const { kind, roof, roofHeight, top, colour, roofColour, mark } = a.buildings;
  const houses = [...kind.keys()].filter((i) => kind[i]! >= 64 && kind[i]! <= 70);
  expect(houses.length / kind.length).toBeGreaterThan(0.5);
  expect(houses.filter((i) => roof[i]).length / houses.length).toBeGreaterThan(0.6);
  for (const i of houses) {
    expect(roofHeight[i]).toBeLessThan(top[i]!);
    // Without a colour of its own a house of these kinds is black.
    if (!mark[i]) expect(colour[i]! * roofColour[i]!).not.toBe(0);
  }
  // Oak and plaster in the old town.
  expect(houses.filter((i) => a.buildings.material[i] === 2).length).toBeGreaterThan(20);
});
it("has closed rows with shops in the middle of the city", () => {
  const at = over(8300, -8500);
  const { kind, edges } = dress(load(...at), ...at).buildings;
  expect(kind.filter((k) => k === 68).length).toBeGreaterThan(150);
  expect(edges!.filter((e) => e & 2).length).toBeGreaterThan(20);
});
