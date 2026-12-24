/** Moulds beside the game, piece after piece, so that no frame waits for it. */
import { parseAnatomy, setAnatomy } from "./anatomy";
import file from "./anatomy.bin?url";
import { mouldPiece, type Piece } from "./mould";

const scope = self as unknown as {
  addEventListener(
    kind: "message",
    listener: (e: MessageEvent<{ id: number; piece: Piece }>) => void,
  ): void;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
const ready = fetch(file)
  .then((answer) => answer.arrayBuffer())
  .then((buffer) => setAnatomy(parseAnatomy(buffer)));
scope.addEventListener("message", async ({ data: { id, piece } }) => {
  await ready;
  const made = mouldPiece(piece);
  scope.postMessage({ id, made }, [
    made.mesh.vertices.buffer,
    made.mesh.indices.buffer,
    made.joints.buffer,
    made.weights.buffer,
  ]);
});
