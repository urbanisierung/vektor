import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vite-plus/test";
import { Shape } from "../pitch";
import { cornerOf, readTile, type Tile, UNIT } from "../tile";
import { CHURCHES, dress } from "./rome";

const load = (column: number, row: number): Tile =>
  readTile(
    new Uint8Array(
      gunzipSync(
        readFileSync(
          new URL(`../../../cities/data/rome/tiles/${column}_${row}.bin`, import.meta.url),
        ),
      ),
    ),
  );
/** The middle of each building's outline, in metres from the origin. */
function middles({ buildings: { rings, sizes, points } }: Tile, column: number, row: number) {
  const [x0, z0] = cornerOf(column, row);
  let [ring, at] = [0, 0];
  return Array.from(rings, (count) => {
    const size = sizes[ring]!;
    let [x, z] = [x0, z0];
    for (let k = 0; k < size; k++) {
      x += points[(at + k) * 2]! / UNIT / size;
      z += points[(at + k) * 2 + 1]! / UNIT / size;
    }
    for (let r = 0; r < count; r++) at += sizes[ring++]!;
    return [x, z] as const;
  });
}
const near = (p: readonly [number, number], x: number, z: number, r: number) =>
  Math.hypot(p[0] - x, p[1] - z) < r;

const [column, row] = [19, 19];
const before = load(column, row);
const at = middles(before, column, row);
const tile = dress(load(column, row), column, row);
const { kind, roof, roofHeight, top, colour, roofColour } = tile.buildings;

it("gives most houses a Roman front, and the same one on every load", () => {
  const again = dress(load(column, row), column, row);
  expect(again.buildings.kind).toEqual(kind);
  expect(again.things).toEqual(tile.things);
  const own = kind.filter((k) => k >= 80 && k < 92);
  expect(own.length / kind.length).toBeGreaterThan(0.7);
  // Without a colour of its own a house of these kinds is black.
  kind.forEach((k, i) => k >= 64 && expect(colour[i]).not.toBe(0));
  expect(new Set(colour).size).toBeGreaterThan(6);
});
it("covers most old houses with a low roof of tiles, and leaves some flat", () => {
  const houses = [...kind.keys()].filter((i) => kind[i]! >= 80 && kind[i]! < 84);
  const pitched = houses.filter((i) => roof[i] === Shape.gabled || roof[i] === Shape.hipped);
  expect(pitched.length / houses.length).toBeGreaterThan(0.5);
  expect(pitched.length / houses.length).toBeLessThan(0.95);
  for (const i of pitched) {
    expect(roofHeight[i]).toBeLessThanOrEqual(30);
    expect(kind[i]! & 1).toBe(1);
    const c = roofColour[i]!;
    // Terracotta: much more red than blue.
    expect(c >> 11).toBeGreaterThan((c & 31) * 1.6);
  }
});
it("raises low houses in the streets and keeps them below the churches", () => {
  const raised = [...kind.keys()].filter((i) => top[i]! > before.buildings.top[i]!);
  expect(raised.length).toBeGreaterThan(20);
  for (const i of raised) expect(top[i]).toBeLessThanOrEqual(300);
});
it("spends few things on the roofs", () => {
  expect(tile.things!.length).toBeLessThan(kind.length);
});
it("lights the palace of justice", () => {
  const found = at.flatMap((p, i) => (near(p, -729, -888, 110) && top[i]! > 150 ? [i] : []));
  expect(found.length).toBeGreaterThan(4);
  for (const i of found) {
    expect(kind[i]! & 0xfe).toBe(86);
    expect(tile.buildings.material[i]! & 8).toBe(8);
  }
});
it("leaves the Forum in ruins, without roofs", () => {
  const forum = dress(load(20, 20), 20, 20);
  const where = middles(forum, 20, 20);
  const there = where.flatMap((p, i) => (near(p, 600, 650, 150) ? [i] : []));
  const ruins = there.filter((i) => forum.buildings.kind[i] === 88);
  expect(ruins.length).toBeGreaterThan(there.length * 0.8);
  for (const i of ruins) expect(forum.buildings.roof[i]).toBe(0);
});
it("has a building under every dome, up to where the drum begins", () => {
  const tiles = [19, 20].flatMap((c) =>
    [18, 19, 20].map((r) => {
      const t = dress(load(c, r), c, r);
      return { ...t.buildings, where: middles(t, c, r) };
    }),
  );
  for (const church of CHURCHES)
    for (const [x, z] of church.under) {
      const found = tiles.flatMap((t) =>
        t.where.flatMap((p, i) => (near(p, x, z, 4) ? [[t.top[i]!, t.ground[i]! / 10]] : [])),
      );
      expect(found.length, `${church.name} ${x},${z}`).toBeGreaterThan(0);
      for (const [high, ground] of found) {
        expect(high, church.name).toBe(church.top * 10);
        expect(Math.abs(ground! - church.ground), church.name).toBeLessThan(1.5);
      }
    }
});
