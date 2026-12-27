import { readFile } from "node:fs/promises";
import { CityWall } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock } from "../block";
import { MARKED, readTile, type Tile, unpack } from "../tile";
import { dress } from "./london";

/** Around Trafalgar Square, and Southwark. */
const load = async (c: number, r: number): Promise<Tile> =>
  readTile(
    await unpack(
      new Uint8Array(
        await readFile(new URL(`../../../cities/data/london/tiles/${c}_${r}.bin`, import.meta.url)),
      ),
    ),
  );

describe("London's houses", () => {
  it("are the same in every load", async () => {
    const [a, b] = [dress(await load(18, 19), 18, 19), dress(await load(18, 19), 18, 19)];
    expect(a.buildings).toEqual(b.buildings);
    expect(a.things).toEqual(b.things);
  });

  it("have paint and walls of London, and leave what a model draws alone", async () => {
    const [plain, tile] = [await load(18, 20), dress(await load(18, 20), 18, 20)];
    const { kind, colour, roofColour, mark } = tile.buildings;
    for (let i = 0; i < kind.length; i++) {
      if (mark[i]) expect(kind[i]).toBe(plain.buildings.kind[i]);
      else if (kind[i]! >= 64) expect(colour[i]! * roofColour[i]!).toBeGreaterThan(0);
    }
    const share = (k: number): number => kind.filter((v) => v === k).length / kind.length;
    expect(share(82)).toBeGreaterThan(0.2);
    expect(share(83)).toBeGreaterThan(0.05);
  });

  it("have doors to the street and chimneys, and fit into a block", async () => {
    const tile = dress(await load(20, 20), 20, 20);
    const { edges, rings } = tile.buildings;
    const doors = edges!.filter((e) => e & CityWall.front).length;
    expect(doors).toBeGreaterThan(rings.length * 0.4);
    expect(tile.things!.length).toBeGreaterThan(500);
    expect(tile.things!.length + rings.length).toBeLessThan(30000);
    expect(buildBlock(tile, 20, 20, 0, MARKED)).not.toBeNull();
  });
});
