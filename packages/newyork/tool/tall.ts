/** Makes data/tall.bin from the tiles, after build.py: `node packages/newyork/tool/tall.ts`, or with `CITY=paris` */
import { readFile, writeFile } from "node:fs/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import { cutTile, pack } from "../src/tall.ts";

const data = new URL(
  process.env.CITY ? `../../cities/data/${process.env.CITY}/` : "../data/",
  import.meta.url,
);
const { columns, sizes } = JSON.parse(await readFile(new URL("index.json", data), "utf8")) as {
  columns: number;
  sizes: number[];
};
const tall = new Map<number, Uint8Array>();
for (const [id, size] of sizes.entries()) {
  if (!size) continue;
  const name = `tiles/${id % columns}_${Math.floor(id / columns)}.bin`;
  const tile = cutTile(new Uint8Array(gunzipSync(await readFile(new URL(name, data)))));
  if (tile) tall.set(id, tile);
}
const packed = gzipSync(pack(tall), { level: 9 });
await writeFile(new URL("tall.bin", data), packed);
console.log(`tall.bin: ${tall.size} tiles, ${packed.length} bytes`);
