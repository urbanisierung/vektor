/** Moulds people beside the game, one after the other, so that no frame waits for it. */
import { figure, type Name } from "./cast";
import { mouldFigure } from "./figures";

const scope = self as unknown as {
  addEventListener(
    kind: "message",
    listener: (e: MessageEvent<{ name: Name; levels: readonly number[] }>) => void,
  ): void;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
scope.addEventListener("message", ({ data: { name, levels } }) => {
  const built = levels.map((fine) => mouldFigure(figure(name), fine));
  const buffers = built.flatMap(({ rest, parts }) => [
    rest.buffer,
    ...parts.flatMap(({ mesh, joints, weights }) => [
      mesh.vertices.buffer,
      mesh.indices.buffer,
      joints.buffer,
      weights.buffer,
    ]),
  ]);
  scope.postMessage({ name, built }, [...new Set(buffers)] as ArrayBuffer[]);
});
