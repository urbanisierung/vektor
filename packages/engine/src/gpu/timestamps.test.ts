import { afterAll, beforeAll, expect, test, vi } from "vite-plus/test";
import { createTimestamps } from "./timestamps";

beforeAll(() => {
  vi.stubGlobal("GPUBufferUsage", {});
  vi.stubGlobal("GPUMapMode", { READ: 1 });
});
afterAll(() => void vi.unstubAllGlobals());

function setup() {
  const times = new BigUint64Array(128);
  const device = {
    features: new Set(["timestamp-query"]),
    createQuerySet: () => ({ destroy() {} }),
    createBuffer: () => ({
      getMappedRange: () => times.buffer,
      mapAsync: () => Promise.resolve(),
      unmap() {},
      destroy() {},
    }),
  };
  const ms = new Map<string, number>();
  const timestamps = createTimestamps(device as unknown as GPUDevice, ms);
  const encoder = { resolveQuerySet() {}, copyBufferToBuffer() {} };
  /** One frame in which these labels ran, each taking `took` ms. */
  const frame = async (labels: string[], took = 2): Promise<void> => {
    for (const label of labels) {
      const writes = timestamps.pass(label).timestampWrites!;
      times[writes.beginningOfPassWriteIndex!] = 0n;
      times[writes.endOfPassWriteIndex!] = BigInt(took * 1e6);
    }
    timestamps.resolve(encoder as unknown as GPUCommandEncoder);
    timestamps.read();
    await Promise.resolve();
  };
  return { ms, frame };
}

test("a pass that did not run counts as zero, smoothed like any other time", async () => {
  const { ms, frame } = setup();
  await frame(["opaque", "probe"]);
  await frame(["opaque"]);
  expect(ms.get("opaque")).toBeCloseTo(2);
  expect(ms.get("probe")).toBeCloseTo(1.8);
});

test("a label first seen after a frame was submitted gets no zero from it", async () => {
  const { ms, frame } = setup();
  await frame(["opaque"]);
  await frame(["opaque", "late"]);
  expect(ms.get("late")).toBeCloseTo(2);
});
