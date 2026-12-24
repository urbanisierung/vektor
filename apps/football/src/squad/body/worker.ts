/** Moulds beside the game, piece after piece, so that no frame waits for it. */
import { mouldPiece, type Piece } from "./mould";

const scope = self as unknown as {
  addEventListener(
    kind: "message",
    listener: (e: MessageEvent<{ id: number; piece: Piece }>) => void,
  ): void;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
scope.addEventListener("message", ({ data: { id, piece } }) => {
  const made = mouldPiece(piece);
  scope.postMessage({ id, made }, [
    made.mesh.vertices.buffer,
    made.mesh.indices.buffer,
    made.joints.buffer,
    made.weights.buffer,
  ]);
});
