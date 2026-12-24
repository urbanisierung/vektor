import type { EngineContext, Feature } from "../api";
import shader from "./bloom.wgsl?raw";
import { BLOOM_LEVELS, bloomBase } from "./sizes";

interface Step {
  pipeline: GPUComputePipeline;
  group: GPUBindGroup;
  x: number;
  y: number;
}

const mips = (texture: GPUTexture): GPUTextureView[] =>
  Array.from({ length: texture.mipLevelCount }, (_, baseMipLevel) =>
    texture.createView({ baseMipLevel, mipLevelCount: 1 }),
  );

/** `result()` is the blurred picture at half output resolution, `smallest()` the last level. */
export function createBloom(ctx: EngineContext, input: (index: number) => GPUTextureView) {
  const { device } = ctx;
  // Two entry points with different bindings: the pipeline helpers only know `main`.
  const module = device.createShaderModule({ label: "bloom", code: ctx.common + shader });
  const visibility = GPUShaderStage.COMPUTE;
  const entries: GPUBindGroupLayoutEntry[] = [
    { binding: 0, visibility, texture: {} },
    { binding: 1, visibility, storageTexture: { format: "rgba16float" } },
    { binding: 2, visibility, texture: {} },
  ];
  const stage = (label: string, entryPoint: string, count: number, first = false) => {
    const layout = device.createBindGroupLayout({ label, entries: entries.slice(0, count) });
    const pipeline = device.createComputePipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
      compute: {
        module,
        entryPoint,
        constants: entryPoint === "down" ? { first: Number(first) } : {},
      },
    });
    return { pipeline, layout };
  };
  const firstDown = stage("bloom first", "down", 2, true);
  const down = stage("bloom down", "down", 2);
  const up = stage("bloom up", "up", 3);

  let textures: GPUTexture[] = [];
  // Per picture that was read: the lens brings its own now and then.
  let steps = new WeakMap<GPUTextureView, Step[]>();
  let start: (color: GPUTextureView) => Step[];
  let result: GPUTextureView;
  let smallest: GPUTextureView;
  const destroyTextures = (): void => textures.forEach((t) => t.destroy());

  const desc: GPUComputePassDescriptor = { label: "bloom" };
  const feature: Feature = {
    name: "bloom",
    resize(targets) {
      destroyTextures();
      const size = bloomBase(targets.outputWidth, targets.outputHeight);
      const create = (label: string, mipLevelCount: number): GPUTexture =>
        device.createTexture({
          label,
          format: "rgba16float",
          size,
          mipLevelCount,
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
        });
      const downs = create("bloom down", BLOOM_LEVELS);
      const ups = create("bloom up", BLOOM_LEVELS - 1);
      textures = [downs, ups];
      const d = mips(downs);
      const u = mips(ups);
      result = u[0] as GPUTextureView;
      smallest = d[BLOOM_LEVELS - 1] as GPUTextureView;

      const step = (
        { pipeline, layout }: ReturnType<typeof stage>,
        mip: number,
        views: (GPUTextureView | undefined)[],
      ): Step => ({
        pipeline,
        group: device.createBindGroup({
          layout,
          entries: views.map((view, binding) => ({ binding, resource: view as GPUTextureView })),
        }),
        x: Math.ceil(Math.max(1, size[0] >> mip) / 8),
        y: Math.ceil(Math.max(1, size[1] >> mip) / 8),
      });
      const rest: Step[] = [];
      for (let i = 1; i < BLOOM_LEVELS; i++) rest.push(step(down, i, [d[i - 1], d[i]]));
      for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
        const below = i === BLOOM_LEVELS - 2 ? d[i + 1] : u[i + 1];
        rest.push(step(up, i, [below, u[i], d[i]]));
      }
      steps = new WeakMap();
      start = (color) => [step(firstDown, 0, [color, d[0]]), ...rest];
    },
    passes: {
      post(frame) {
        const color = input(frame.index);
        let chain = steps.get(color);
        if (!chain) steps.set(color, (chain = start(color)));
        Object.assign(desc, frame.timestamps("bloom"));
        const pass = frame.encoder.beginComputePass(desc);
        pass.setBindGroup(0, frame.globals);
        for (const s of chain) {
          pass.setPipeline(s.pipeline);
          pass.setBindGroup(1, s.group);
          pass.dispatchWorkgroups(s.x, s.y);
        }
        pass.end();
      },
    },
    destroy: destroyTextures,
  };
  return { feature, result: () => result, smallest: () => smallest };
}
