/** What stands at each binding of a shader's group, without who sees it. */
export type Bindings = Readonly<
  Record<number, Omit<GPUBindGroupLayoutEntry, "binding" | "visibility">>
>;

export const LOADED = { texture: { sampleType: "unfilterable-float" } } as const; // read by textureLoad only
export const SAMPLED = { texture: {} } as const;
export const SAMPLER = { sampler: {} } as const;
export const UNIFORM = { buffer: {} } as const;

/**
 * The compute steps of one shader, which has its bindings in group 1 and nothing of the frame's in group 0. Their layouts
 * are written out: to ask a pipeline for its own one has to wait until it is compiled (pipelines.ts).
 */
export function createSteps(
  device: GPUDevice,
  label: string,
  module: GPUShaderModule,
  bindings: Bindings,
) {
  const nothing = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: nothing, entries: [] });
  return {
    none,
    /** `used`: the bindings of this entry point. */
    step(entryPoint: string, used: readonly number[]) {
      const name = `${label} ${entryPoint}`;
      const layout = device.createBindGroupLayout({
        label: name,
        entries: used.map((binding) => ({
          binding,
          visibility: GPUShaderStage.COMPUTE,
          ...bindings[binding]!,
        })),
      });
      return {
        pipeline: device.createComputePipeline({
          label: name,
          layout: device.createPipelineLayout({ bindGroupLayouts: [nothing, layout] }),
          compute: { module, entryPoint },
        }),
        group: (entries: readonly (readonly [number, GPUBindingResource])[]): GPUBindGroup =>
          device.createBindGroup({
            label: name,
            layout,
            entries: entries.map(([binding, resource]) => ({ binding, resource })),
          }),
      };
    },
  };
}
