/** Makes landmarks' meshes off the main thread, in the order asked for: a worker calls `serve` with its city's models. */
import { make, type Model, type Piece } from "./kit/model";

/** Which pieces: every one, only those seen from close by, or all others. */
export type Share = "all" | "near" | "rest";
export interface Order {
  ids: string[];
  share: Share;
}
export interface Made {
  id: string;
  share: Share;
  pieces: Piece[];
}
const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Made, transfer: Transferable[]): void;
};
export function serve(models: readonly Model[]): void {
  scope.addEventListener("message", ({ data }) => {
    const { ids, share } = data;
    for (const id of ids) {
      const model = models.find((m) => m.id === id)!;
      const pieces = make(model).pieces.filter(
        ({ level }) => share === "all" || (level === "near") === (share === "near"),
      );
      scope.postMessage(
        { id, share, pieces },
        pieces.flatMap(({ vertices, indices }) => [vertices.buffer, indices.buffer]),
      );
    }
  });
}
