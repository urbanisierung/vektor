/** Loads tiles off the main thread: `new Worker(new URL("@vektor/newyork/worker"...))`. */
import type { CityBlockDesc, StreetTileDesc } from "@vektor/engine";
import { buildBlock } from "./block";
import { buildGround } from "./ground";
import { readTile, unpack } from "./tile";

export interface Order {
  id: number;
  url: string;
  column: number;
  row: number;
  /** Metres: lower buildings are left out. */
  least: number;
  /** Send the unpacked file back too, for the sim. */
  raw: boolean;
}
export interface Delivery {
  id: number;
  block: CityBlockDesc | null;
  ground: StreetTileDesc | null;
  raw?: Uint8Array<ArrayBuffer>;
  error?: string;
}

const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Delivery, transfer: Transferable[]): void;
};
const deliver = async ({
  data: { id, url, column, row, least, raw },
}: MessageEvent<Order>): Promise<void> => {
  try {
    const bytes = await unpack(await fetch(url));
    const tile = readTile(bytes);
    const block = buildBlock(tile, column, row, least);
    const ground = buildGround(tile, column, row, least === 0);
    const transfer: Transferable[] = block
      ? [block.buildings.buffer, block.walls.buffer, block.corners.buffer]
      : [];
    const { areas, roads, roadCells, fields, walls, wallCells, shores, decks, tops, roofs } =
      ground;
    for (const a of [areas, roads, roadCells, fields, walls, wallCells, shores, decks, tops, roofs])
      transfer.push(a.buffer);
    if (raw) transfer.push(bytes.buffer);
    scope.postMessage({ id, block, ground, ...(raw && { raw: bytes }) }, transfer);
  } catch (error) {
    scope.postMessage({ id, block: null, ground: null, error: String(error) }, []);
  }
};
scope.addEventListener("message", (event) => void deliver(event));
