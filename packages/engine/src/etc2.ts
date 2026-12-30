/** Surface textures in a quarter of the memory: ETC2, which every phone's GPU reads, packed on the GPU itself. */
import code from "./etc2.wgsl?raw";

export const PACKED_FORMAT: GPUTextureFormat = "etc2-rgba8unorm-srgb";

/** Copies all mips of `from`, an rgba8 array, into `to` of `PACKED_FORMAT`, from its layer `first` on. The caller destroys what it returns after the submit. */
export function packTexture(
  device: GPUDevice,
  encoder: GPUCommandEncoder,
  pipeline: GPUComputePipeline,
  from: GPUTexture,
  to: GPUTexture,
  first = 0,
): GPUBuffer[] {
  const layers = from.depthOrArrayLayers;
  return Array.from({ length: from.mipLevelCount }, (_, level) => {
    const across = Math.max(1, Math.ceil((from.width >> level) / 4));
    const down = Math.max(1, Math.ceil((from.height >> level) / 4));
    const row = Math.ceil(across / 16) * 16; // rows of a copy begin at 256 bytes
    const blocks = device.createBuffer({
      label: "packed blocks",
      size: row * down * layers * 16,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    const uniform = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(uniform, 0, new Uint32Array([row]));
    const pass = encoder.beginComputePass({ label: "pack textures" });
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          {
            binding: 0,
            resource: from.createView({
              dimension: "2d-array",
              baseMipLevel: level,
              mipLevelCount: 1,
            }),
          },
          { binding: 1, resource: { buffer: blocks } },
          { binding: 2, resource: { buffer: uniform } },
        ],
      }),
    );
    pass.dispatchWorkgroups(Math.ceil(across / 8), Math.ceil(down / 8), layers);
    pass.end();
    encoder.copyBufferToTexture(
      { buffer: blocks, bytesPerRow: row * 16, rowsPerImage: down },
      { texture: to, mipLevel: level, origin: [0, 0, first] },
      [across * 4, down * 4, layers],
    );
    return [blocks, uniform];
  }).flat();
}

export const packPipeline = (device: GPUDevice): GPUComputePipelineDescriptor => ({
  layout: "auto",
  compute: {
    module: device.createShaderModule({ label: "pack textures", code }),
    entryPoint: "pack",
  },
});

const STEPS = [2, 8, 5, 17, 9, 29, 13, 42, 18, 60, 24, 80, 33, 106, 47, 183];
const wide = (v: number): number => (v << 3) | (v >> 2);

/**
 * A picture without alpha as blocks for `writeTexture` into a packed array, on the CPU: for small moving ones, such as a
 * map. Each block has one colour. Sides in whole blocks; `out` has a byte for each texel. Allocates nothing.
 */
export function packPicture(
  rgba: Uint8Array,
  width: number,
  height: number,
  out: Uint8Array,
): void {
  for (let y = 0, o = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4, o += 16) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = 0; i < 16; i++) {
        const p = ((y + (i & 3)) * width + x + (i >> 2)) * 4;
        r += rgba[p]!;
        g += rgba[p + 1]!;
        b += rgba[p + 2]!;
      }
      const r5 = Math.round((r / 16) * (31 / 255));
      const g5 = Math.round((g / 16) * (31 / 255));
      const b5 = Math.round((b / 16) * (31 / 255));
      const mean = (wide(r5) + wide(g5) + wide(b5)) / 3;
      let least = Infinity;
      let table = 0;
      let bits = 0;
      for (let t = 0; t < 8; t++) {
        const small = STEPS[t * 2]!;
        const large = STEPS[t * 2 + 1]!;
        let error = 0;
        let signs = 0;
        for (let i = 0; i < 16; i++) {
          const p = ((y + (i & 3)) * width + x + (i >> 2)) * 4;
          const off = (rgba[p]! + rgba[p + 1]! + rgba[p + 2]!) / 3 - mean;
          const far = Math.abs(off) > (small + large) / 2;
          error += (Math.abs(off) - (far ? large : small)) ** 2;
          if (off < 0) signs |= 1 << (i + 16);
          if (far) signs |= 1 << i;
        }
        if (error < least) {
          least = error;
          table = t;
          bits = signs;
        }
      }
      // Alpha: 255 everywhere (the first step of the last table, up, stays at the limit).
      out[o] = 255;
      out[o + 1] = 0x1f;
      out[o + 2] = 0x92;
      out[o + 3] = 0x49;
      out[o + 4] = 0x24;
      out[o + 5] = 0x92;
      out[o + 6] = 0x49;
      out[o + 7] = 0x24;
      out[o + 8] = r5 << 3;
      out[o + 9] = g5 << 3;
      out[o + 10] = b5 << 3;
      out[o + 11] = (table << 5) | (table << 2) | 2;
      out[o + 12] = bits >>> 24;
      out[o + 13] = bits >>> 16;
      out[o + 14] = bits >>> 8;
      out[o + 15] = bits;
    }
  }
}
