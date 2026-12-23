/** Loads tiles off the main thread: `new Worker(new URL("@vektor/newyork/worker"...))`. */
import type { CityBlockDesc, StreetTileDesc } from "@vektor/engine";
import { buildBlock } from "./block";
import { buildGround } from "./ground";
import { unpackTall } from "./tall";
import { COLUMNS, readTile, unpack } from "./tile";

export interface Order {
  id: number;
  url: string;
  column: number;
  row: number;
  /** How far away it is, see `buildBlock`. */
  level: 0 | 1 | 2 | 3;
  /** Send the unpacked file back too, for the sim. */
  raw: boolean;
}
/** Instead of a tile: `tall.bin`, answered by a `Skyline`. */
export interface TallOrder {
  tall: string;
}
/** The tallest buildings of all tiles, at level 3. */
export interface Skyline {
  skyline: { id: number; block: CityBlockDesc }[];
  error?: string;
}
export interface Delivery {
  id: number;
  block: CityBlockDesc | null;
  ground: StreetTileDesc | null;
  raw?: Uint8Array<ArrayBuffer>;
  error?: string;
}

const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order | TallOrder>) => void): void;
  postMessage(message: Delivery | Skyline, transfer: Transferable[]): void;
};
const deliverTall = async ({ tall }: TallOrder): Promise<void> => {
  const skyline: Skyline["skyline"] = [];
  try {
    for (const [id, tile] of unpackTall(await unpack(await fetch(tall)))) {
      const block = buildBlock(readTile(tile), id % COLUMNS, Math.floor(id / COLUMNS), 3);
      if (block) skyline.push({ id, block });
    }
    scope.postMessage(
      { skyline },
      skyline.map(({ block }) => block.data.buffer),
    );
  } catch (error) {
    scope.postMessage({ skyline: [], error: String(error) }, []);
  }
};
const deliver = async ({ id, url, column, row, level, raw }: Order): Promise<void> => {
  try {
    const bytes = await unpack(await fetch(url));
    const tile = readTile(bytes);
    const block = buildBlock(tile, column, row, level);
    const ground = level < 3 ? buildGround(tile, column, row, level === 0) : null;
    const transfer: Transferable[] = block ? [block.data.buffer] : [];
    if (ground) {
      const { areas, roads, roadCells, fields, walls, wallCells, shores, decks, tops, roofs } =
        ground;
      for (const a of [
        areas,
        roads,
        roadCells,
        fields,
        walls,
        wallCells,
        shores,
        decks,
        tops,
        roofs,
      ])
        transfer.push(a.buffer);
    }
    if (raw) transfer.push(bytes.buffer);
    scope.postMessage({ id, block, ground, ...(raw && { raw: bytes }) }, transfer);
  } catch (error) {
    scope.postMessage({ id, block: null, ground: null, error: String(error) }, []);
  }
};
scope.addEventListener(
  "message",
  ({ data }) => void ("tall" in data ? deliverTall(data) : deliver(data)),
);
