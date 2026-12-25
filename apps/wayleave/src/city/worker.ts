/** Makes chunks of the town off the main thread. */
import { buildBlock, buildGround } from "@vektor/newyork";
import { CHUNK, CHUNKS } from "@vektor/wayleave-wasm";
import { cornerOf, type Delivery, GRID, type Order } from "./order";
import { BEDS, quays } from "./quays";
import { makeTile } from "./tile";

const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Delivery, transfer: Transferable[]): void;
};
/** No building is left out of the picture. */
const NONE: ReadonlySet<number> = new Set();

const make = (order: Order): Delivery => {
  const { tile, places } = makeTile(order);
  const place = { origin: cornerOf(order.id, CHUNKS), size: CHUNK };
  const block = buildBlock(tile, 0, 0, 0, NONE, place);
  const empty = tile.buildings.top.length + tile.roads.kind.length + tile.areas.kind.length === 0;
  // Without the row around the chunk.
  const beds = new Float32Array(BEDS * BEDS);
  for (let j = 0; j < BEDS; j++)
    beds.set(order.heights.subarray((j + 1) * GRID + 1, (j + 1) * GRID + 1 + BEDS), j * BEDS);
  const ground = empty
    ? null
    : { ...buildGround(tile, 0, 0, true, place), bare: true, shores: quays(beds, tile) };
  return { id: order.id, block, ground, places };
};
scope.addEventListener("message", ({ data }) => {
  let delivery: Delivery;
  try {
    delivery = make(data);
  } catch (error) {
    console.error(error);
    const places = { trees: new Float32Array(0), cars: new Float32Array(0) };
    delivery = { id: data.id, block: null, ground: null, places };
  }
  const { block, ground, places } = delivery;
  const transfer: Transferable[] = [places.trees.buffer, places.cars.buffer];
  if (block) transfer.push(block.data.buffer);
  if (ground) {
    const { areas, roads, roadCells, fields, walls, wallCells, shores, decks, tops, roofs } =
      ground;
    for (const a of [areas, roads, roadCells, fields, walls, wallCells, shores, decks, tops, roofs])
      transfer.push(a.buffer);
    if (ground.kerbs) transfer.push(ground.kerbs.buffer);
  }
  scope.postMessage(delivery, transfer);
});
