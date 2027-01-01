/** Makes the records of tiles off the main thread. */
import { type Land, readLand, readTile, unpack } from "@vektor/newyork";
import { tileAt } from "@vektor/newyork/pack";
import { lifeOf } from "./lives";
import { type Records, trafficOf, treesOf } from "./records";

export type Layer = "traffic" | "major" | "trees";
export interface Order {
  id: number;
  layer: Layer;
  column: number;
  row: number;
  /** `Place.sim`. */
  city: number;
  /** Address of the city's files. */
  base: string;
  /** Its tiles lie four in a file there, as the city's own worker reads them. */
  packs: boolean;
}
export interface Delivery {
  id: number;
  layer: Layer;
  records?: Records;
  error?: string;
}

const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Delivery, transfer: Transferable[]): void;
};
let land: Promise<Land> | undefined;

const deliver = async ({
  data: { id, layer, column, row, base, packs, city },
}: MessageEvent<Order>) => {
  try {
    const read = async (path: string) => unpack(await fetch(new URL(path, base)));
    land ??= read("land.bin").then(readLand);
    const [tile, ground] = await Promise.all([
      tileAt(base, column, row, packs).then(unpack).then(readTile),
      land,
    ]);
    const country = lifeOf(city);
    const records =
      layer === "trees"
        ? treesOf(tile, column, row, ground, country)
        : trafficOf(tile, column, row, ground, layer === "major", country);
    scope.postMessage({ id, layer, records }, [records.data.buffer]);
  } catch (error) {
    scope.postMessage({ id, layer, error: String(error) }, []);
  }
};
scope.addEventListener("message", (event) => void deliver(event));
