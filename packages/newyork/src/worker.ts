/** Loads tiles off the main thread: `new Worker(new URL("@vektor/newyork/worker"...))`. */
import type { CityBlockDesc } from "@vektor/engine";
import { buildBlock } from "./block";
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
    const block = buildBlock(readTile(bytes), column, row, least);
    const transfer: Transferable[] = block
      ? [block.buildings.buffer, block.walls.buffer, block.corners.buffer]
      : [];
    if (raw) transfer.push(bytes.buffer);
    scope.postMessage({ id, block, ...(raw && { raw: bytes }) }, transfer);
  } catch (error) {
    scope.postMessage({ id, block: null, error: String(error) }, []);
  }
};
scope.addEventListener("message", (event) => void deliver(event));
