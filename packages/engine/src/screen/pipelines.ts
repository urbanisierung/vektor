import type { EngineContext } from "../api";

/** What a shader binds at 0, 1, 2 ... of group 1. */
export type Slot = Omit<GPUBindGroupLayoutEntry, "binding" | "visibility">;
export const texture = (sampleType: GPUTextureSampleType = "float"): Slot => ({
  texture: { sampleType },
});
export const volume: Slot = { texture: { viewDimension: "3d" } };
export const storage = (
  format: GPUTextureFormat,
  viewDimension: GPUTextureViewDimension = "2d",
): Slot => ({ storageTexture: { format, viewDimension } });

export interface Pipeline<P> {
  readonly pipeline: P;
  /** Resources in the order of the slots. */
  bind(...resources: GPUBindingResource[]): GPUBindGroup;
}

function prepare(ctx: EngineContext, label: string, code: string, slots: Slot[], stage: number) {
  const { device } = ctx;
  const layout = device.createBindGroupLayout({
    label,
    entries: slots.map((slot, binding) => ({ ...slot, binding, visibility: stage })),
  });
  return {
    module: device.createShaderModule({ label, code: ctx.common + code }),
    layout: device.createPipelineLayout({ label, bindGroupLayouts: [ctx.globalsLayout, layout] }),
    bind: (...resources: GPUBindingResource[]): GPUBindGroup =>
      device.createBindGroup({
        label,
        layout,
        entries: resources.map((resource, binding) => ({ binding, resource })),
      }),
  };
}

/** A compute pipeline with the globals as group 0 and `slots` as group 1. Entry point `main`. */
export function computePipeline(
  ctx: EngineContext,
  label: string,
  code: string,
  slots: Slot[],
  constants: Record<string, number> = {},
): Pipeline<GPUComputePipeline> {
  const { module, layout, bind } = prepare(ctx, label, code, slots, GPUShaderStage.COMPUTE);
  const compute = { module, entryPoint: "main", constants };
  return { pipeline: ctx.device.createComputePipeline({ label, layout, compute }), bind };
}

/** A fullscreen render pipeline with the same groups. Entry points `vs` and `fs`. */
export function screenPipeline(
  ctx: EngineContext,
  label: string,
  code: string,
  slots: Slot[],
  target: GPUColorTargetState,
): Pipeline<GPURenderPipeline> {
  const { module, layout, bind } = prepare(ctx, label, code, slots, GPUShaderStage.FRAGMENT);
  const pipeline = ctx.device.createRenderPipeline({
    label,
    layout,
    vertex: { module, entryPoint: "vs" },
    fragment: { module, entryPoint: "fs", targets: [target] },
  });
  return { pipeline, bind };
}
