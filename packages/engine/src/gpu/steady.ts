/**
 * What is written to the GPU waits in a copy until the next submit. While a game loads that came to 55 MB at once,
 * and an iPhone ends a page's graphics at about 300 MB: here an empty submit sends what waits, in small parts.
 */
const MOST = 4 << 20;
/** Every write takes at least a page of memory. */
const LEAST = 1 << 14;

export function sendInParts(queue: GPUQueue, most = MOST): void {
  const submit = queue.submit.bind(queue);
  const buffer = queue.writeBuffer.bind(queue);
  const texture = queue.writeTexture.bind(queue);
  let waiting = 0;
  const wrote = (bytes: number): void => {
    waiting += Math.max(LEAST, bytes);
    if (waiting < most) return;
    waiting = 0;
    submit([]);
  };
  queue.submit = (commands) => {
    waiting = 0;
    submit(commands);
  };
  queue.writeBuffer = (
    to: GPUBuffer,
    at: number,
    data: GPUAllowSharedBufferSource,
    from?: number,
    size?: number,
  ): undefined => {
    buffer(to, at, data, from, size);
    const unit = "BYTES_PER_ELEMENT" in data ? (data as Uint8Array).BYTES_PER_ELEMENT : 1;
    wrote(size === undefined ? data.byteLength - (from ?? 0) * unit : size * unit);
  };
  queue.writeTexture = (to, data, layout, size): undefined => {
    texture(to, data, layout, size as GPUExtent3D);
    wrote(data.byteLength);
  };
}
