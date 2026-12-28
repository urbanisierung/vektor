import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vite-plus/test";
import { buildBlock } from "../block";
import { cornerOf, HALF, MARKED, readTile, TILE, UNIT, unpack } from "../tile";
import { dress } from "./hong-kong";
import { RAISED } from "./hong-kong-raised";

const at = (v: number): number => Math.floor((v + HALF) / TILE);
const load = async (x: number, z: number) => {
  const [column, row] = [at(x), at(z)];
  const file = new URL(
    `../../../cities/data/hong-kong/tiles/${column}_${row}.bin`,
    import.meta.url,
  );
  const tile = readTile(await unpack(new Uint8Array(await readFile(file))));
  return { tile, column, row };
};
/** Neon signs of Wan Chai hang here. */
const [X, Z] = [-1100, 455];

describe("houses of Hong Kong", async () => {
  const { tile, column, row } = await load(X, Z);
  const { buildings } = dress(tile, column, row);

  it("are high, and of its own two kinds", () => {
    const high = [...buildings.top].filter((top) => top > 380).length;
    expect(high).toBeGreaterThan(20);
    expect(buildings.kind.some((kind) => kind === 84)).toBe(true);
    expect(buildings.kind.some((kind) => kind === 85)).toBe(true);
  });
  it("have windows above the lower ones at their feet", () => {
    expect(buildings.hangs!.filter(Boolean).length).toBeGreaterThan(10);
  });
  it("look the same after every load", async () => {
    const again = await load(X, Z);
    expect(dress(again.tile, column, row).buildings).toEqual(buildings);
  });
  it("fit into a block at every distance", async () => {
    for (const level of [0, 1, 2, 3] as const) {
      const fresh = await load(X, Z);
      expect(buildBlock(dress(fresh.tile, column, row), column, row, level, MARKED)).not.toBeNull();
    }
  });
  it("have no raised road of the map in the course", async () => {
    const [kind, x, z] = RAISED[0]!;
    const { tile: other, column: c, row: r } = await load(x, z);
    const { roads } = dress(other, c, r);
    const [x0, z0] = cornerOf(c, r);
    let first = 0;
    const found = [...roads.sizes].flatMap((size, i) => {
      const here = [
        roads.kind[i]!,
        x0 + roads.points[first * 2]! / UNIT,
        z0 + roads.points[first * 2 + 1]! / UNIT,
      ];
      first += size;
      return here[0] === kind && here[1] === x && here[2] === z ? [roads.bridge[i]] : [];
    });
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((bridge) => bridge === 255)).toBe(true);
  });
});
