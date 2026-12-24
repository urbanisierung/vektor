/** The filter steps of prefilter.wgsl, shared by the reflection probes and the sky. */
import { type EngineContext } from "../api";
import shader from "./prefilter.wgsl?raw";

export const FILTER_FORMAT: GPUTextureFormat = "rgba16float";
/** Face size of the mip that irradiance is summed from. */
const IRRADIANCE_SOURCE = 8;

/** Mips of a filtered cube of this face size: roughness 0 to 1 down to 8 texels, then irradiance. */
export const filteredMips = (size: number): number => Math.log2(size) - 1;

/** Six layers of one mip level. */
const mipFaces = (of: GPUTexture, level: number, layer = 0): GPUTextureView =>
  of.createView({
    dimension: "2d-array",
    baseMipLevel: level,
    mipLevelCount: 1,
    baseArrayLayer: layer,
    arrayLayerCount: 6,
  });

/** A filter step over six square faces. */
function dispatch(pass: GPUComputePassEncoder, group: GPUBindGroup, texels: number): void {
  pass.setBindGroup(1, group);
  pass.dispatchWorkgroups(Math.ceil(texels / 8), Math.ceil(texels / 8), 6);
}

/** Filters cubes into maps of face size `size`. */
export function createPrefilter(ctx: EngineContext, size: number) {
  const { device } = ctx;
  const mips = filteredMips(size);
  const sampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const compute = GPUShaderStage.COMPUTE;
  const stored: GPUStorageTextureBindingLayout = {
    format: FILTER_FORMAT,
    viewDimension: "2d-array",
  };
  const faceLayout = device.createBindGroupLayout({
    label: "filter faces",
    entries: [
      { binding: 0, visibility: compute, texture: { viewDimension: "2d-array" } },
      { binding: 1, visibility: compute, storageTexture: stored },
    ],
  });
  const specularLayout = device.createBindGroupLayout({
    label: "filter specular",
    entries: [
      { binding: 0, visibility: compute, texture: { viewDimension: "2d-array" } },
      { binding: 1, visibility: compute, storageTexture: stored },
      { binding: 2, visibility: compute, texture: { viewDimension: "cube" } },
      { binding: 3, visibility: compute, sampler: {} },
      { binding: 4, visibility: compute, buffer: { type: "uniform" } },
    ],
  });
  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const module = device.createShaderModule({ label: "prefilter", code: ctx.common + shader });
  const pipelineFor = (entryPoint: string, layout: GPUBindGroupLayout): GPUComputePipeline =>
    device.createComputePipeline({
      label: `filter ${entryPoint}`,
      layout: device.createPipelineLayout({ bindGroupLayouts: [noneLayout, layout] }),
      compute: { module, entryPoint },
    });
  const downsample = pipelineFor("downsample", faceLayout);
  const irradiance = pipelineFor("irradiance", faceLayout);
  const specular = pipelineFor("specular", specularLayout);

  // One per roughness mip, written once.
  const roughness = Array.from({ length: mips - 1 }, (_, mip) => {
    const buffer = device.createBuffer({
      label: "filter roughness",
      size: 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, new Float32Array([mip / (mips - 2)]));
    return buffer;
  });

  const group = (
    layout: GPUBindGroupLayout,
    entries: [number, GPUBindingResource][],
  ): GPUBindGroup =>
    device.createBindGroup({
      label: "filter",
      layout,
      entries: entries.map(([binding, resource]) => ({ binding, resource })),
    });
  const faces = (cube: GPUTexture, from: number, to: GPUTextureView): GPUBindGroup =>
    group(faceLayout, [
      [0, mipFaces(cube, from)],
      [1, to],
    ]);

  return {
    sampler,
    /** The steps that fill all mips of `cube` below its first. */
    chain(cube: GPUTexture): GPUBindGroup[] {
      return Array.from({ length: cube.mipLevelCount - 1 }, (_, i) =>
        faces(cube, i, mipFaces(cube, i + 1)),
      );
    },
    /**
     * The steps from mip `base` of `cube`, of face size `size`, into the six layers of `maps` from
     * `layer` on.
     */
    steps(cube: GPUTexture, maps: GPUTexture, layer = 0, base = 0) {
      const source = cube.createView({ dimension: "cube", baseMipLevel: base });
      return {
        specular: roughness.map((buffer, level) =>
          group(specularLayout, [
            [0, mipFaces(cube, base)],
            [1, mipFaces(maps, level, layer)],
            [2, source],
            [3, sampler],
            [4, { buffer }],
          ]),
        ),
        irradiance: faces(
          cube,
          base + Math.log2(size / IRRADIANCE_SOURCE),
          mipFaces(maps, mips - 1, layer),
        ),
      };
    },
    /** Runs a `chain` of a cube whose first mip has faces of `from` texels. */
    downsample(pass: GPUComputePassEncoder, chain: GPUBindGroup[], from: number): void {
      pass.setBindGroup(0, none);
      pass.setPipeline(downsample);
      for (let i = 0; i < chain.length; i++) dispatch(pass, chain[i]!, from >> (i + 1));
    },
    filter(
      pass: GPUComputePassEncoder,
      steps: { specular: GPUBindGroup[]; irradiance: GPUBindGroup },
    ): void {
      pass.setBindGroup(0, none);
      pass.setPipeline(specular);
      for (let level = 0; level < steps.specular.length; level++) {
        dispatch(pass, steps.specular[level]!, size >> level);
      }
      pass.setPipeline(irradiance);
      dispatch(pass, steps.irradiance, size >> (mips - 1));
    },
    destroy(): void {
      for (const b of roughness) b.destroy();
    },
  };
}
