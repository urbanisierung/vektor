import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { readTile, type Tile } from "../tile";
import { dress } from "./vienna";

const load = (column: number, row: number): Tile =>
  readTile(
    new Uint8Array(
      gunzipSync(
        readFileSync(
          new URL(`../../../cities/data/vienna/tiles/${column}_${row}.bin`, import.meta.url),
        ),
      ),
    ),
  );

it("gives most houses a front of stucco, and the same one on every load", () => {
  const [a, b] = [dress(load(20, 20), 20, 20), dress(load(20, 20), 20, 20)];
  expect(a.buildings.kind).toEqual(b.buildings.kind);
  expect(a.things).toEqual(b.things);
  const own = a.buildings.kind.filter((k) => k >= 80 && k < 90);
  expect(own.length / a.buildings.kind.length).toBeGreaterThan(0.5);
  a.buildings.kind.forEach((k, i) => {
    // Without a colour of its own a house of these kinds is black.
    if (k >= 64 && !a.buildings.mark[i]) expect(a.buildings.colour[i]).not.toBe(0);
  });
});
it("has the market's stalls and both houses of Otto Wagner", () => {
  const { kind, material } = dress(load(20, 20), 20, 20).buildings;
  expect(kind.filter((k) => k === 89).length).toBeGreaterThan(20);
  const styles = Array.from(material).filter((_, i) => (kind[i]! & 0xfe) === 84);
  expect(styles).toContain(1);
  expect(styles).toContain(2);
});
