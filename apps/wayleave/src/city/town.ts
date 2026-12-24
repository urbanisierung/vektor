/** Streets and buildings: a tile is made anew, off the main thread, when one of the sim's chunks in it has changed. */
import type { CityBlock, StreetTile } from "@vektor/engine";
import { TILE } from "@vektor/newyork";
import { CHUNK, CHUNKS, WORLD } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import { BED, BEDS } from "./quays";
import type { Order } from "./tile";
import type { Delivery } from "./worker";

const PER = TILE / CHUNK;
const SIDE = (2 * WORLD) / TILE;

export function createTown({ engine, city }: Setup): Part & { settle(): Promise<void> } {
  const tiles = Array.from({ length: SIDE * SIDE }, () => ({
    seen: 0,
    busy: false,
    block: null as CityBlock | null,
    old: null as CityBlock | null,
    ground: null as StreetTile | null,
  }));
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  /** Orders under way. */
  const work = { busy: 0 };
  let next = 0;

  worker.addEventListener("message", ({ data }: MessageEvent<Delivery>) => {
    const tile = tiles[data.id]!;
    work.busy--;
    tile.busy = false;
    tile.old?.remove();
    tile.old = tile.block;
    tile.block = data.block && engine.addCityBlock(data.block);
    const ground = data.ground && engine.addStreetTile(data.ground);
    tile.ground?.remove();
    tile.ground = ground;
  });

  const newest = (column: number, row: number): number => {
    let sum = 0;
    for (let j = 0; j < PER; j++)
      for (let i = 0; i < PER; i++)
        sum += city.versions[(row * PER + j) * CHUNKS + column * PER + i]!;
    return sum;
  };
  const order = (id: number, seen: number): void => {
    const column = id % SIDE;
    const row = Math.floor(id / SIDE);
    const lists: Uint32Array[] = [];
    for (let j = 0; j < PER; j++)
      for (let i = 0; i < PER; i++)
        lists.push(city.buildings((row * PER + j) * CHUNKS + column * PER + i).words.slice());
    const buildings = new Uint32Array(lists.reduce((sum, l) => sum + l.length, 0));
    let at = 0;
    for (const list of lists) {
      buildings.set(list, at);
      at += list.length;
    }
    const beds = new Float32Array(BEDS * BEDS);
    for (let k = 0; k < beds.length; k++)
      beds[k] = city.height(
        column * TILE - WORLD + (k % BEDS) * BED,
        row * TILE - WORLD + Math.floor(k / BEDS) * BED,
      );
    const roads = city.roads().words.slice();
    const message: Order = { id, column, row, buildings, roads, beds };
    tiles[id]!.seen = seen;
    tiles[id]!.busy = true;
    work.busy++;
    worker.postMessage(message, []);
  };
  /** Looks at one tile. */
  const look = (id: number): void => {
    const tile = tiles[id]!;
    if (tile.old && tile.block?.ready !== false) {
      tile.old.remove();
      tile.old = null;
    }
    if (tile.busy) return;
    const seen = newest(id % SIDE, Math.floor(id / SIDE));
    if (seen !== tile.seen) order(id, seen);
  };
  return {
    update() {
      for (let k = 0; k < 4 && work.busy < 2; k++) look((next = (next + 1) % tiles.length));
    },
    async settle() {
      city.refresh();
      for (let id = 0; id < tiles.length; id++) look(id);
      while (work.busy > 0) await new Promise((done) => setTimeout(done, 20));
    },
  };
}
