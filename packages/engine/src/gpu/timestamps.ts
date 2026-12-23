// Pass timings through timestamp-query. Without the feature every call is a no-op.
import { type Stats } from "../api";

const PAIRS = 48;
const RING = 3;
const SMOOTHING = 0.1;
const NONE: { timestampWrites?: GPURenderPassTimestampWrites } = {};

export interface Timestamps {
  /** Spread into one render or compute pass descriptor per frame and label. */
  pass(label: string): { timestampWrites?: GPURenderPassTimestampWrites };
  /** After the last pass, before the encoder is finished. */
  resolve(encoder: GPUCommandEncoder): void;
  /** After submit. */
  read(): void;
  destroy(): void;
}

export function createTimestamps(
  device: GPUDevice,
  stats: Pick<Stats, "gpu" | "gpuFrame" | "gpuFrames" | "gpuSpan">,
): Timestamps {
  const { gpu: ms, gpuFrame } = stats;
  if (!device.features.has("timestamp-query")) {
    return { pass: () => NONE, resolve() {}, read() {}, destroy() {} };
  }
  const querySet = device.createQuerySet({ type: "timestamp", count: PAIRS * 2 });
  const size = PAIRS * 2 * 8;
  const resolved = device.createBuffer({
    label: "timestamps",
    size,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });
  const labels: string[] = [];
  const slots = new Map<string, { index: number; writes: typeof NONE }>();
  const used = new Uint8Array(PAIRS); // this frame
  let any = false;
  let destroyed = false;

  const ring = Array.from({ length: RING }, () => {
    const buffer = device.createBuffer({
      label: "timestamp readback",
      size,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    const entry = {
      buffer,
      used: new Uint8Array(PAIRS),
      busy: false,
      filled: false,
      done(): void {
        if (destroyed) return;
        const times = new BigUint64Array(buffer.getMappedRange());
        let first = 0n;
        let last = 0n;
        let spanned = false;
        labels.forEach((label, i) => {
          const begin = times[i * 2] ?? 0n;
          const end = times[i * 2 + 1] ?? 0n;
          // A pass that did not run took no time; without this its old value would stay for ever.
          const ran = entry.used[i] === 1;
          if (ran && end >= begin) {
            gpuFrame.set(label, Number(end - begin) / 1e6);
            if (!spanned || begin < first) first = begin;
            if (!spanned || end > last) last = end;
            spanned = true;
          } else gpuFrame.delete(label);
          if (ran ? end < begin : !ms.has(label)) return;
          const now = ran ? Number(end - begin) / 1e6 : 0;
          const before = ms.get(label) ?? now;
          ms.set(label, before + (now - before) * SMOOTHING);
        });
        stats.gpuSpan = Number(last - first) / 1e6;
        stats.gpuFrames++;
        buffer.unmap();
        entry.busy = false;
      },
      // Destroyed or lost device: the slot stays busy, there is nothing left to measure.
      failed(): void {},
    };
    return entry;
  });

  return {
    pass(label) {
      let slot = slots.get(label);
      if (!slot) {
        const index = labels.length;
        if (index === PAIRS) return NONE;
        slot = {
          index,
          writes: {
            timestampWrites: {
              querySet,
              beginningOfPassWriteIndex: index * 2,
              endOfPassWriteIndex: index * 2 + 1,
            },
          },
        };
        labels.push(label);
        slots.set(label, slot);
      }
      if (used[slot.index]) return NONE;
      used[slot.index] = 1;
      any = true;
      return slot.writes;
    },
    resolve(encoder) {
      const free = any && ring.find((e) => !e.busy);
      if (free) {
        encoder.resolveQuerySet(querySet, 0, labels.length * 2, resolved, 0);
        encoder.copyBufferToBuffer(resolved, 0, free.buffer, 0, size);
        free.used.set(used);
        free.busy = true;
        free.filled = true;
      }
      used.fill(0);
      any = false;
    },
    read() {
      for (const entry of ring) {
        if (!entry.filled) continue;
        entry.filled = false;
        entry.buffer.mapAsync(GPUMapMode.READ).then(entry.done, entry.failed);
      }
    },
    destroy() {
      destroyed = true;
      querySet.destroy();
      resolved.destroy();
      for (const e of ring) e.buffer.destroy();
    },
  };
}
