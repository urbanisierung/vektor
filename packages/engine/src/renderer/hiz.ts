/**
 * The depth pyramid for occlusion culling: every texel holds the farthest depth under it. Also the
 * CPU mirrors of the test in cull.wgsl.
 */
import { type EngineContext } from "../api";
import shader from "./hiz.wgsl?raw";

/** Mip sizes: half the depth buffer (rounded up), then WebGPU's rounding down to one texel. */
export function pyramidSizes(width: number, height: number): [number, number][] {
  const sizes: [number, number][] = [[Math.ceil(width / 2), Math.ceil(height / 2)]];
  for (;;) {
    const [w, h] = sizes.at(-1)!;
    if (w === 1 && h === 1) return sizes;
    sizes.push([Math.max(1, w >> 1), Math.max(1, h >> 1)]);
  }
}

/** The mip and texels covering the pixel rectangle first..last with at most 2x2 loads. */
export function pyramidTexels(
  sizes: readonly (readonly [number, number])[],
  first: readonly [number, number],
  last: readonly [number, number],
) {
  let level = 0;
  const wide = (axis: 0 | 1): boolean =>
    (last[axis] >> (level + 1)) - (first[axis] >> (level + 1)) > 1;
  while (level + 1 < sizes.length && (wide(0) || wide(1))) level++;
  const [w, h] = sizes[level]!;
  const texel = (p: readonly [number, number]): [number, number] => [
    Math.min(p[0] >> (level + 1), w - 1),
    Math.min(p[1] >> (level + 1), h - 1),
  ];
  return { level, first: texel(first), last: texel(last) };
}

/**
 * Pixel rectangle and closest (largest) depth of the box around a sphere, or null when it reaches
 * the near plane. Reversed infinite depth: z is the near distance, w the view distance.
 */
export function screenBounds(
  m: ArrayLike<number>,
  centre: ArrayLike<number>,
  radius: number,
  width: number,
  height: number,
) {
  const min: [number, number] = [Infinity, Infinity];
  const max: [number, number] = [-Infinity, -Infinity];
  let depth = 0;
  for (let i = 0; i < 8; i++) {
    const x = centre[0]! + (i & 1 ? radius : -radius);
    const y = centre[1]! + (i & 2 ? radius : -radius);
    const z = centre[2]! + (i & 4 ? radius : -radius);
    const row = (r: number): number => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!;
    const w = row(3);
    const cz = row(2);
    if (w <= cz) return null;
    const px = ((row(0) / w) * 0.5 + 0.5) * width;
    const py = ((row(1) / w) * -0.5 + 0.5) * height;
    min[0] = Math.min(min[0], px);
    min[1] = Math.min(min[1], py);
    max[0] = Math.max(max[0], px);
    max[1] = Math.max(max[1], py);
    depth = Math.max(depth, cz / w);
  }
  return { min, max, depth };
}

/** A jump too large for last frame's picture to say anything about this one. */
export function isCameraCut(
  fromEye: ArrayLike<number>,
  fromForward: ArrayLike<number>,
  eye: ArrayLike<number>,
  forward: ArrayLike<number>,
): boolean {
  const moved = Math.hypot(eye[0]! - fromEye[0]!, eye[1]! - fromEye[1]!, eye[2]! - fromEye[2]!);
  let along = 0;
  for (let i = 0; i < 3; i++) along += forward[i]! * fromForward[i]!;
  return moved > 8 || along < 0.7;
}

const FROM_DEPTH = `
@group(1) @binding(0) var source: texture_depth_2d;
fn load(p: vec2u) -> f32 { return textureLoad(source, p, 0); }
`;
const FROM_MIP = `
@group(1) @binding(0) var source: texture_2d<f32>;
fn load(p: vec2u) -> f32 { return textureLoad(source, p, 0).r; }
`;

export function createPyramid(ctx: EngineContext) {
  const { device } = ctx;
  const visibility = GPUShaderStage.COMPUTE;
  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const make = (label: string, prefix: string, sampleType: GPUTextureSampleType) => {
    const layout = device.createBindGroupLayout({
      label,
      entries: [
        { binding: 0, visibility, texture: { sampleType } },
        { binding: 1, visibility, storageTexture: { format: "r32float" } },
      ],
    });
    const module = device.createShaderModule({ label, code: ctx.common + prefix + shader });
    const pipeline = device.createComputePipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: [noneLayout, layout] }),
      compute: { module },
    });
    return { layout, pipeline };
  };
  const first = make("pyramid from depth", FROM_DEPTH, "depth");
  const reduce = make("pyramid reduce", FROM_MIP, "unfilterable-float");
  const passDesc: GPUComputePassDescriptor = { label: "depth pyramid" };
  let texture: GPUTexture | undefined;
  let all: GPUTextureView;
  let version = 0;
  let groups: GPUBindGroup[] = [];
  let sizes: [number, number][] = [];

  return {
    /** Changes with `view`. */
    get version(): number {
      return version;
    },
    /** All mips; valid after `resize`. */
    get view(): GPUTextureView {
      return all;
    },
    resize(depth: GPUTexture): void {
      texture?.destroy();
      sizes = pyramidSizes(depth.width, depth.height);
      texture = device.createTexture({
        label: "depth pyramid",
        format: "r32float",
        size: sizes[0]!,
        mipLevelCount: sizes.length,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
      });
      all = texture.createView();
      version++;
      const views = sizes.map((_, baseMipLevel) =>
        texture!.createView({ baseMipLevel, mipLevelCount: 1 }),
      );
      groups = views.map((view, i) =>
        device.createBindGroup({
          label: "depth pyramid",
          layout: (i === 0 ? first : reduce).layout,
          entries: [
            { binding: 0, resource: i === 0 ? depth.createView() : views[i - 1]! },
            { binding: 1, resource: view },
          ],
        }),
      );
    },
    record(
      encoder: GPUCommandEncoder,
      timestamps: { timestampWrites?: GPUComputePassTimestampWrites },
    ): void {
      passDesc.timestampWrites = timestamps.timestampWrites;
      const pass = encoder.beginComputePass(passDesc);
      pass.setBindGroup(0, none);
      for (let i = 0; i < groups.length; i++) {
        const [w, h] = sizes[i]!;
        pass.setPipeline((i === 0 ? first : reduce).pipeline);
        pass.setBindGroup(1, groups[i]!);
        pass.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
      }
      pass.end();
    },
    destroy: () => texture?.destroy(),
  };
}

export type Pyramid = ReturnType<typeof createPyramid>;
