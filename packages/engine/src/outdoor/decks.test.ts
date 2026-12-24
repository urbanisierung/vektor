import { expect, test } from "vite-plus/test";
import { type StreetTileDesc, type Terrain } from "../api";
import { deckBox } from "./decks";

const terrain = {
  side: 2,
  spacing: 1000,
  min: [0, 0],
  heights: new Float32Array([10, 10, 10, 10]),
} as unknown as Terrain;

const pack = (x: number, z: number) => ((x & 0xffff) | (z << 16)) >>> 0;
const tile = (words: number[]) =>
  ({ origin: [100, 200], decks: new Uint32Array(words) }) as unknown as StreetTileDesc;

test("the box of a tile's decks holds both ends, the ground under them and the parapets", () => {
  // From (0, 0) to (32 m, 8 m), 2 m to 12 m over the sea, which is under the ground at the first.
  const desc = tile([pack(0, 0), pack(256, 64), 0, 0, 0, pack(20, 120)]);
  expect(deckBox(desc, desc.decks, terrain)).toEqual([85, 5, 185, 147, 15, 223]);
});
