/** Makes the meshes off the main thread, one building at a time. */
import { ITEMS } from "@vektor/wayleave-wasm";
import { make, type Piece } from "./kit/model";
import { MODELS } from "./models";
import { siteOf } from "./site";
import { SIZES } from "./sizes";
import { PLOT } from "@vektor/wayleave-wasm";

/** What to make: 2 * its place in `ITEMS`, and one more for its building site. `lean`: without the finest level. */
export interface Order {
  key: number;
  lean: boolean;
}
export interface Made {
  key: number;
  parts: Piece[][];
}
const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Made, transfer: Transferable[]): void;
};
scope.addEventListener("message", ({ data: { key, lean } }) => {
  const item = key >> 1;
  let model = MODELS[item];
  if (!model) throw new Error(`no model of ${ITEMS[item]}`);
  if (key & 1) model = siteOf(model, SIZES[item]![0] * PLOT, SIZES[item]![1] * PLOT);
  const parts = make(model, lean);
  const buffers = parts.flat().flatMap((p) => [p.vertices.buffer, p.indices.buffer]);
  scope.postMessage({ key, parts }, buffers);
});
