import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock } from "../block";
import { cornerOf, HALF, MARKED, readTile, TILE, UNIT, unpack } from "../tile";
import { dress, isModelled } from "./chicago";

const at = (v: number): number => Math.floor((v + HALF) / TILE);
const load = async (x: number, z: number) => {
  const [column, row] = [at(x), at(z)];
  const file = new URL(`../../../cities/data/chicago/tiles/${column}_${row}.bin`, import.meta.url);
  const tile = readTile(await unpack(new Uint8Array(await readFile(file))));
  return { tile, column, row };
};

describe("houses of Chicago", async () => {
  // Wabash Avenue in the Loop.
  const { tile, column, row } = await load(70, 900);
  const { buildings, roads } = dress(tile, column, row);

  it("have shops on their streets, and look the same after every load", async () => {
    expect(buildings.edges!.some((e) => e > 0)).toBe(true);
    const again = await load(70, 900);
    expect(dress(again.tile, column, row).buildings).toEqual(buildings);
  });
  it("leave the tracks over the streets to the model", () => {
    const [x0, z0] = cornerOf(column, row);
    let [from, hidden] = [0, 0];
    roads.sizes.forEach((size, r) => {
      for (let k = from; k < from + size; k++) {
        const [x, z] = [x0 + roads.points[k * 2]! / UNIT, z0 + roads.points[k * 2 + 1]! / UNIT];
        if (!isModelled(roads.kind[r]!, roads.height[k]!, x, z)) continue;
        expect(roads.bridge[r]).toBe(255);
        hidden++;
      }
      from += size;
    });
    expect(hidden).toBeGreaterThan(0);
  });
  it("fit into a block at every distance", async () => {
    for (const level of [0, 1, 2, 3] as const) {
      const fresh = await load(70, 900);
      const block = buildBlock(dress(fresh.tile, column, row), column, row, level, MARKED);
      expect(block === null).toBe(false);
    }
  });
});
