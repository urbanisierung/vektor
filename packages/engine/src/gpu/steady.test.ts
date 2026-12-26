import { expect, test } from "vite-plus/test";
import { sendInParts } from "./steady";

test("writes are sent in parts, in their order, and a submit of the game counts as one", () => {
  const log: string[] = [];
  const queue = {
    submit: (c: unknown[]) => void log.push(`submit ${c.length}`),
    writeBuffer: (_: unknown, at: number) => void log.push(`write ${at}`),
    writeTexture: () => void log.push("texture"),
  } as unknown as GPUQueue;
  sendInParts(queue, 100_000);
  const to = {} as GPUBuffer;
  queue.writeBuffer(to, 1, new Float32Array(20_000)); // 80,000 bytes
  queue.submit([{} as GPUCommandBuffer]);
  queue.writeBuffer(to, 2, new Float32Array(20_000), 5_000); // 60,000
  queue.writeBuffer(to, 3, new Float32Array(20_000), 0, 1); // counts as a page
  queue.writeTexture({ texture: {} as GPUTexture }, new Uint8Array(30_000), {}, [1]);
  queue.writeBuffer(to, 4, new Uint8Array(4));
  expect(log).toEqual([
    "write 1",
    "submit 1",
    "write 2",
    "write 3",
    "texture",
    "submit 0",
    "write 4",
  ]);
});
