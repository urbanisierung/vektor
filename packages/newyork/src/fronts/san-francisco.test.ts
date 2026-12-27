import { readFile } from "node:fs/promises";
import { CityWall } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock } from "../block";
import { HALF, MARKED, readTile, TILE, unpack } from "../tile";
import { dress } from "./san-francisco";

const at = (v: number): number => Math.floor((v + HALF) / TILE);
const load = async (x: number, z: number) => {
  const [column, row] = [at(x), at(z)];
  const file = new URL(
    `../../../cities/data/san-francisco/tiles/${column}_${row}.bin`,
    import.meta.url,
  );
  const tile = readTile(await unpack(new Uint8Array(await readFile(file))));
  return { tile, column, row };
};

describe("houses of San Francisco", async () => {
  // Nob Hill, west of its top.
  const { tile, column, row } = await load(200, -200);
  const before = tile.buildings.rings.length;
  const { buildings } = dress(tile, column, row);

  it("have bays that hang over the pavement", () => {
    const hanging = buildings.hangs!.reduce((n, h) => n + h, 0);
    expect(buildings.rings.length).toBe(before + hanging);
    expect(hanging).toBeGreaterThan(300);
    expect(hanging).toBeLessThan(4000);
  });
  it("still come tallest first, with bits for every wall", () => {
    for (let b = 1; b < buildings.top.length; b++)
      expect(buildings.top[b]!).toBeLessThanOrEqual(buildings.top[b - 1]!);
    expect(buildings.edges!.length).toBe(buildings.points.length / 2);
    expect(buildings.sizes.reduce((n, s) => n + s, 0)).toBe(buildings.points.length / 2);
  });
  it("have doors, and look the same after every load", async () => {
    expect(buildings.edges!.some((e) => e & CityWall.front)).toBe(true);
    const again = await load(200, -200);
    expect(dress(again.tile, column, row).buildings).toEqual(buildings);
  });
  it("fit into a block at every distance", async () => {
    for (const level of [0, 1, 2, 3] as const) {
      const fresh = await load(200, -200);
      const block = buildBlock(dress(fresh.tile, column, row), column, row, level, MARKED);
      expect(block === null).toBe(false);
    }
  });
});
