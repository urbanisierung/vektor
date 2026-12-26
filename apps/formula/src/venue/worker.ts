import { type Moulded, mould, type Order } from "./mould";

const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order>) => void): void;
  postMessage(message: Moulded, transfer: Transferable[]): void;
};
scope.addEventListener("message", ({ data }) => {
  const made = mould(data);
  scope.postMessage(
    made,
    Object.values(made.models).flatMap(({ levels }) =>
      levels.flatMap(({ pieces }) =>
        pieces.flatMap(({ vertices, indices }) => [vertices.buffer, indices.buffer]),
      ),
    ),
  );
});
