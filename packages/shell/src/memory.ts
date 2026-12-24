/** Counts the memory a page asks the GPU for, for the speed test: browsers do not tell. */

type Size = GPUExtent3D;

const PER_BLOCK: readonly [RegExp, number][] = [
  [/^(bc[14]-|etc2-rgb8|eac-r11)/, 0.5],
  [/^(bc|etc2|eac|astc-4x4)/, 1],
  [/^astc/, 0.5],
  [/^(r8|stencil8)/, 1],
  [/^(rg8|r16|depth16)/, 2],
  [/^(rgba16|rg32)/, 8],
  [/^rgba32/, 16],
];

/** Bytes, as if nothing were compressed or left out. */
export function textureBytes(d: {
  size: Size;
  format: string;
  mipLevelCount?: number;
  sampleCount?: number;
}): number {
  const { size } = d;
  const [w = 1, h = 1, layers = 1] =
    Symbol.iterator in size
      ? [...size]
      : [size.width, size.height ?? 1, size.depthOrArrayLayers ?? 1];
  const texel = PER_BLOCK.find(([of]) => of.test(d.format))?.[1] ?? 4;
  const levels = (d.mipLevelCount ?? 1) > 1 ? 4 / 3 : 1;
  return w * h * layers * texel * levels * (d.sampleCount ?? 1);
}

export interface Memory {
  /** Bytes now, and the most there ever were. */
  now: number;
  peak: number;
}

let counted: Memory | undefined;
/** What `countMemory` counts, if it was called. */
export const countedMemory = (): Memory | undefined => counted;

/** From now on, for every device of the page. Call it once, before the engine is made. */
export function countMemory(proto: GPUDevice = GPUDevice.prototype): Memory {
  const memory: Memory = (counted = { now: 0, peak: 0 });
  const track = <T extends { destroy(): undefined }>(made: T, bytes: number): T => {
    memory.now += bytes;
    memory.peak = Math.max(memory.peak, memory.now);
    const destroy = made.destroy.bind(made);
    let gone = false;
    made.destroy = () => {
      if (!gone) memory.now -= bytes;
      gone = true;
      return destroy();
    };
    return made;
  };
  const { createBuffer, createTexture } = proto;
  proto.createBuffer = function (this: GPUDevice, d) {
    return track(createBuffer.call(this, d), d.size);
  };
  proto.createTexture = function (this: GPUDevice, d) {
    return track(createTexture.call(this, d), textureBytes(d));
  };
  return memory;
}
