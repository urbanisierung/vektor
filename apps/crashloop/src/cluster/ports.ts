/** The page and the worker in one thread, for tests. */
import type { FromWorker, Port, ToWorker } from "./protocol";

/** One direction. Messages are copied, as between threads. */
function wire<T>() {
  const listeners: ((event: MessageEvent<T>) => void)[] = [];
  return {
    send: (m: T): void => {
      const data = structuredClone(m);
      queueMicrotask(() => {
        for (const listen of listeners) listen({ data } as MessageEvent<T>);
      });
    },
    listen: (_type: "message", listener: (event: MessageEvent<T>) => void): void =>
      void listeners.push(listener),
  };
}

/** Both ends in one thread. */
export function ports(): { page: Port<ToWorker, FromWorker>; worker: Port<FromWorker, ToWorker> } {
  const [there, back] = [wire<ToWorker>(), wire<FromWorker>()];
  return {
    page: { postMessage: there.send, addEventListener: back.listen },
    worker: { postMessage: back.send, addEventListener: there.listen },
  };
}
