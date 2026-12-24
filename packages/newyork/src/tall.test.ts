import { readFile } from "node:fs/promises";
import { expect, it } from "vite-plus/test";
import { cutTile, pack, TALL, unpackTall } from "./tall";
import { readTile, unpack } from "./tile";

const file = async (path: string) =>
  unpack(new Uint8Array(await readFile(new URL(`../data/${path}`, import.meta.url))));

it("holds the same tall buildings as the tile", async () => {
  const bytes = await file("tiles/18_18.bin");
  const all = readTile(bytes).buildings;
  const tall = readTile(cutTile(bytes)!).buildings;
  const n = tall.top.length;
  expect(n).toBeGreaterThan(50);
  expect(tall.top.at(-1)).toBeGreaterThanOrEqual(TALL);
  expect(all.top[n]).toBeLessThan(TALL);
  for (const name of [
    "rings",
    "top",
    "base",
    "ground",
    "kind",
    "roof",
    "roofHeight",
    "mark",
    "colour",
    "floors",
  ] as const)
    expect([...tall[name]]).toEqual([...all[name].subarray(0, n)]);
  expect([...tall.points]).toEqual([...all.points.subarray(0, tall.points.length)]);
  expect(tall.sizes.reduce((a, b) => a + b, 0) * 2).toBe(tall.points.length);
  expect(cutTile(bytes, 60000)).toBeNull();
});

it("is in data/ and up to date", async () => {
  const tiles = new Map(unpackTall(await file("tall.bin")));
  expect(tiles.size).toBeGreaterThan(300);
  expect(tiles.get(18 * 40 + 18)).toEqual(cutTile(await file("tiles/18_18.bin")));
  expect([...unpackTall(pack(tiles))].length).toBe(tiles.size);
});
