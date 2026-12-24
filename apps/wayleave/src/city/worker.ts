/** Makes tiles off the main thread. */
import type { CityBlockDesc, StreetTileDesc } from "@vektor/engine";
import { buildBlock, buildGround, cornerOf } from "@vektor/newyork";
import { quays } from "./quays";
import { FIRST, makeTile, type Order } from "./tile";

export interface Delivery {
  id: number;
  block: CityBlockDesc | null;
  ground: StreetTileDesc | null;
}
const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Delivery): void;
};
scope.addEventListener("message", ({ data }) => {
  const tile = makeTile(data);
  const [column, row] = [data.column + FIRST, data.row + FIRST];
  const block = buildBlock(tile, column, row, 0, new Set());
  const bare = tile.buildings.top.length + tile.roads.kind.length + tile.areas.kind.length === 0;
  const ground = bare
    ? null
    : {
        ...buildGround(tile, column, row, true),
        bare: true,
        shores: quays(data.beds, tile),
      };
  if (ground && String(ground.origin) !== String(cornerOf(column, row))) throw new Error("tile");
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  scope.postMessage({ id: data.id, block, ground });
});
