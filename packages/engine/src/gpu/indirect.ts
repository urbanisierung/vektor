/**
 * Arguments of several indexed indirect draws in one pass, each in a buffer of its own. Safari before 27.3 checks
 * them in one place per buffer without waiting for the draw before: two draws from one buffer can hang the GPU
 * (bugs.webkit.org 321876).
 */
export interface SplitArguments {
  readonly buffers: readonly GPUBuffer[];
  /** After the last pass that writes `from`, before the first that draws. */
  split(encoder: GPUCommandEncoder): void;
  destroy(): void;
}

/** `from` needs COPY_SRC and holds `count` lists of `words` words. */
export function splitArguments(
  device: GPUDevice,
  label: string,
  from: GPUBuffer,
  count: number,
  words = 5,
): SplitArguments {
  const size = words * 4;
  const buffers = Array.from({ length: count }, (_, i) =>
    device.createBuffer({
      label: `${label} arguments ${i}`,
      size,
      usage: GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST,
    }),
  );
  return {
    buffers,
    split(encoder) {
      for (let i = 0; i < count; i++)
        encoder.copyBufferToBuffer(from, i * size, buffers[i]!, 0, size);
    },
    destroy() {
      for (const b of buffers) b.destroy();
    },
  };
}
