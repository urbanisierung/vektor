/** Has pieces moulded by two workers, first come, first served. */
import type { Skinned } from "@vektor/people";
import type { Piece } from "./mould";

export function createFoundry() {
  const workers = [0, 1].map(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  const waiting = new Map<number, { done(made: Skinned): void; fail(why: Error): void }>();
  for (const worker of workers) {
    worker.addEventListener("message", (e: MessageEvent<{ id: number; made: Skinned }>) => {
      waiting.get(e.data.id)?.done(e.data.made);
      waiting.delete(e.data.id);
    });
    worker.addEventListener("error", (e) => {
      for (const { fail } of waiting.values()) fail(new Error(`moulding: ${e.message}`));
      waiting.clear();
    });
  }
  let next = 0;
  return {
    mould(piece: Piece): Promise<Skinned> {
      const id = next++;
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker, not a window
      workers[id % workers.length]!.postMessage({ id, piece });
      return new Promise((done, fail) => waiting.set(id, { done, fail }));
    },
    close(): void {
      for (const worker of workers) worker.terminate();
    },
  };
}
