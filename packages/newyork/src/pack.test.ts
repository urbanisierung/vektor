import { expect, test, vi } from "vite-plus/test";
import { packed, packOf, partOf, tileAt } from "./pack";

test("every tile comes out of its pack as it went in", () => {
  const parts = [[1, 2, 3], [], [4], [5, 6]].map((p) => new Uint8Array(p));
  const pack = packed(parts);
  for (const [i, part] of parts.entries()) expect([...partOf(pack, i)]).toEqual([...part]);
});

test("sixteen hundred tiles are four hundred packs", () => {
  const all = new Set<string>();
  const names = new Set<string>();
  for (let row = 0; row < 40; row++)
    for (let column = 0; column < 40; column++) {
      const { name, part } = packOf(column, row);
      names.add(name);
      all.add(`${name}#${part}`);
    }
  expect([names.size, all.size]).toEqual([400, 1600]);
  expect(packOf(7, 12)).toEqual({ name: "3_6.pack", part: 1 });
});

test("a tile is asked for where it lies: in a pack, or in a file of its own", async () => {
  const pack = packed([[1], [2, 2], [3], [4]].map((p) => new Uint8Array(p)));
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string | URL) => {
    asked.push(String(url));
    return new Response(pack);
  });
  const tile = await tileAt("http://here/cities/rome/", 7, 12, true);
  expect([...(tile as Uint8Array)]).toEqual([2, 2]);
  await tileAt("http://here/", 7, 12, false);
  expect(asked).toEqual(["http://here/cities/rome/tiles/3_6.pack", "http://here/tiles/7_12.bin"]);
  vi.unstubAllGlobals();
});
