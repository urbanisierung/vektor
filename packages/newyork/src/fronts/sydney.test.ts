import { readFile } from "node:fs/promises";
import { CityThing, CityWall } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock } from "../block";
import { HALF, MARKED, readTile, TILE, unpack } from "../tile";
import { dress } from "./sydney";

const at = (v: number): number => Math.floor((v + HALF) / TILE);
const load = async (x: number, z: number) => {
  const [column, row] = [at(x), at(z)];
  const file = new URL(`../../../cities/data/sydney/tiles/${column}_${row}.bin`, import.meta.url);
  const tile = readTile(await unpack(new Uint8Array(await readFile(file))));
  return { tile, column, row };
};

describe("houses of Sydney", async () => {
  // Town Hall and Hyde Park.
  const { tile, column, row } = await load(-150, 1150);
  const dressed = dress(tile, column, row);
  const { buildings } = dressed;

  it("have awnings over the pavement, but not everywhere", () => {
    const awnings = dressed.things!.filter((t) => t.kind === CityThing.sign);
    expect(awnings.length).toBeGreaterThan(20);
    expect(awnings.length).toBeLessThan(600);
  });
  it("leave to the models what has a mark", () => {
    buildings.mark.forEach((mark, b) => {
      if (mark) expect(buildings.kind[b]).toBeLessThan(64);
    });
  });
  it("have doors, and look the same after every load", async () => {
    expect(buildings.edges!.some((e) => e & CityWall.front)).toBe(true);
    const again = await load(-150, 1150);
    expect(dress(again.tile, column, row).buildings).toEqual(buildings);
  });
  it("let a tower have windows above the lower houses at its foot", () => {
    const high = (b: number): number => buildings.top[b]!;
    const low = [...buildings.hangs!.keys()].filter((b) => buildings.hangs![b]);
    expect(low.length).toBeGreaterThan(10);
    const highest = Math.max(...buildings.top);
    for (const b of low) expect(high(b)).toBeLessThan(highest * 0.8);
  });
  it("fit into a block at every distance", async () => {
    for (const level of [0, 1, 2, 3] as const) {
      const fresh = await load(-150, 1150);
      expect(buildBlock(dress(fresh.tile, column, row), column, row, level, MARKED)).not.toBeNull();
    }
  });
});
