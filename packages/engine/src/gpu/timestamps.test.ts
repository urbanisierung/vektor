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
  const stats = {
    gpu: new Map<string, number>(),
    gpuFrame: new Map<string, number>(),
    gpuFrames: 0,
    gpuSpan: 0,
  };
  const timestamps = createTimestamps(device as unknown as GPUDevice, stats);
  const encoder = { resolveQuerySet() {}, copyBufferToBuffer() {} };
  /** One frame in which these labels ran, each taking `took` ms. */
  const frame = async (labels: string[], took = 2): Promise<void> => {
    for (const label of labels) {
      const writes = timestamps.pass(label).timestampWrites!;
      times[writes.beginningOfPassWriteIndex!] = 0n;
      times[writes.endOfPassWriteIndex!] = BigInt(took * 1e6);
    }
    await submit();
  };
  const submit = async (): Promise<void> => {
    timestamps.resolve(encoder as unknown as GPUCommandEncoder);
    timestamps.read();
    await Promise.resolve();
  };
  /** One frame with these begin and end times in ms per label. */
  const timed = async (passes: Record<string, [number, number]>): Promise<void> => {
    for (const [label, [begin, end]] of Object.entries(passes)) {
      const writes = timestamps.pass(label).timestampWrites!;
      times[writes.beginningOfPassWriteIndex!] = BigInt(begin * 1e6);
      times[writes.endOfPassWriteIndex!] = BigInt(end * 1e6);
    }
    await submit();
  };
  return { ms: stats.gpu, stats, frame, timed };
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

test("the newest frame is kept unsmoothed, without the passes that did not run", async () => {
  const { stats, frame } = setup();
  await frame(["opaque", "probe"], 4);
  await frame(["opaque"], 2);
  expect(stats.gpuFrames).toBe(2);
  expect([...stats.gpuFrame]).toEqual([["opaque", 2]]);
});

test("the span goes from the first begin to the last end, broken passes aside", async () => {
  const { stats, timed } = setup();
  await timed({ shadow: [10, 13], opaque: [15, 21], broken: [30, 2] });
  expect(stats.gpuSpan).toBe(11);
  expect(stats.gpuFrame.has("broken")).toBe(false);
});
