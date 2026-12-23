import { readFile } from "node:fs/promises";
import { COLUMNS, cornerOf, HALF, readTile, type Tile, TILE, UNIT, unpack } from "@vektor/newyork";
import { poseAt } from "@vektor/shell/bench";
import { expect, test } from "vite-plus/test";
import { POINTS } from "./bench";

const DATA = new URL("../../../packages/newyork/data/", import.meta.url);
const tiles = new Map<string, Promise<Tile>>();
const tileAt = (column: number, row: number): Promise<Tile> => {
  const key = `${column}_${row}`;
  const file = readFile(new URL(`tiles/${key}.bin`, DATA));
  if (!tiles.has(key))
    tiles.set(
      key,
      file.then(async (b) => readTile(await unpack(b))),
    );
  return tiles.get(key)!;
};

test("the flight keeps clear of every building", async () => {
  const eye = new Float32Array(3);
  const at = new Float32Array(3);
  const bad: string[] = [];
  for (let leg = 0; leg < POINTS.length - 1; leg++)
    for (let k = 0; k <= 100; k++) {
      poseAt(POINTS, leg, k / 100, eye, at);
      const [x = 0, y = 0, z = 0] = eye;
      const column = Math.floor((x + HALF) / TILE);
      const row = Math.floor((z + HALF) / TILE);
      expect(Math.min(column, row, COLUMNS - 1 - column, COLUMNS - 1 - row)).toBeGreaterThan(0);
      for (let c = column - 1; c <= column + 1; c++)
        for (let r = row - 1; r <= row + 1; r++) {
          const { buildings: b } = await tileAt(c, r);
          const [ox, oz] = cornerOf(c, r);
          let ring = 0;
          let p = 0;
          for (let i = 0; i < b.rings.length; i++) {
            let near = false;
            for (let n = 0; n < b.rings[i]!; n++)
              for (let q = b.sizes[ring++]!; q > 0; q--, p += 2)
                near ||=
                  Math.hypot(ox + b.points[p]! / UNIT - x, oz + b.points[p + 1]! / UNIT - z) < 60;
            const top = (b.ground[i]! + b.top[i]!) / 10;
            if (near && top > y - 15) bad.push(`${POINTS[leg]!.name} ${k} %: ${top} m high`);
          }
        }
    }
  expect(bad).toEqual([]);
}, 60_000);
