/** Moulds people beside the game, one after the other, so that no frame waits for it. */
import { figure, type Name } from "./cast";
import { mouldFigure } from "./figures";
import { clustered } from "@vektor/engine/meshes";

const scope = self as unknown as {
  addEventListener(
    kind: "message",
    listener: (e: MessageEvent<{ name: Name; level: number; fine: number }>) => void,
  ): void;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
scope.addEventListener("message", ({ data: { name, level, fine } }) => {
  const { rest, parts } = mouldFigure(figure(name), fine);
  const built = { rest, parts: parts.map((p) => ({ ...p, mesh: clustered(p.mesh) })) };
  const buffers = [
    built.rest.buffer,
    ...built.parts.flatMap(({ mesh, joints, weights }) => [
      mesh.vertices.buffer,
      mesh.indices.buffer,
      mesh.clusters!.data,
      joints.buffer,
      weights.buffer,
    ]),
  ];
  scope.postMessage({ name, level, built }, [...new Set(buffers)] as ArrayBuffer[]);
});
