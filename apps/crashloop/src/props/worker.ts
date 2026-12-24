/** Makes the bodies of the props and paints their drawings, so that no frame waits for either. */
import { coarsen } from "@vektor/shell";
import { placeProps } from "./make";
import { createPainter } from "./painter";
import { type Plan, planProps } from "./plan";

export interface Ask {
  index: number;
  width: number;
  height: number;
  time: number;
}
/** First the plan, then a picture for each `Ask`, in their order. */
export type Answer = { plan: Plan } | { picture: ImageBitmap };

const scope = self as unknown as {
  postMessage(answer: Answer, transfer: Transferable[]): void;
  addEventListener(type: "message", listener: (e: MessageEvent<Ask>) => void): void;
};

coarsen(self.name === "coarse");
const { plan, brushes } = planProps(placeProps());
const paint = createPainter(brushes);
scope.addEventListener("message", ({ data: { index, width, height, time } }) =>
  paint(index, width, height, time, (source) => {
    const picture = (source as OffscreenCanvas).transferToImageBitmap();
    scope.postMessage({ picture }, [picture]);
  }),
);
const buffers = new Set<ArrayBuffer>();
for (const { mesh } of [...plan.solids, ...plan.sheets]) {
  buffers.add(mesh.vertices.buffer);
  buffers.add(mesh.indices.buffer);
}
scope.postMessage({ plan }, [...buffers]);
