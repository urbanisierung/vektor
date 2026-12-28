/** Makes the records of tiles off the main thread. */
import { type Land, readLand, readTile, unpack } from "@vektor/newyork";
import { KARLSRUHE } from "./karlsruhe";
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

const deliver = async ({ data: { id, layer, column, row, base, city } }: MessageEvent<Order>) => {
  try {
    const read = async (path: string) => unpack(await fetch(new URL(path, base)));
    land ??= read("land.bin").then(readLand);
    const [tile, ground] = await Promise.all([
      read(`tiles/${column}_${row}.bin`).then(readTile),
      land,
    ]);
    const country = city ? KARLSRUHE : undefined;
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
