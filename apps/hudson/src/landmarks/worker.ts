/** Makes the landmarks' meshes off the main thread, in the order asked for. */
import { make, type Piece } from "./kit/model";
import { MODELS } from "./models";

export interface Made {
  id: string;
  pieces: Piece[];
}
const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<string[]>) => void): void;
  postMessage(message: Made, transfer: Transferable[]): void;
};
scope.addEventListener("message", ({ data }) => {
  for (const id of data) {
    const model = MODELS.find((m) => m.id === id)!;
    const { pieces } = make(model);
    scope.postMessage(
      { id, pieces },
      pieces.flatMap(({ vertices, indices }) => [vertices.buffer, indices.buffer]),
    );
  }
});
