import { type EngineContext, type Feature, FOG_SIZE, type Lens } from "../api";
import compositeShader from "./fog-composite.wgsl?raw";
import integrateShader from "./fog-integrate.wgsl?raw";
import injectShader from "./fog.wgsl?raw";
import { computePipeline, screenPipeline, storage, texture, volume } from "./pipelines";

const [WIDTH, HEIGHT, DEPTH] = FOG_SIZE;

/** Froxel volumetric fog: inject lights, integrate into `targets.fog`, lay it over the opaque pass. A stadium has air of its own (floodair.ts). */
export function createFog(
  ctx: EngineContext,
  lens: Readonly<Pick<Lens, "cut">>,
  stadium: () => boolean,
): Feature {
  const { device } = ctx;
  const flags = `const TAA = ${ctx.quality.taa};\n`;
  const inject = computePipeline(ctx, "fog inject", flags + injectShader, [
    storage("rgba16float", "3d"),
    volume,
  ]);
  const integrate = computePipeline(ctx, "fog integrate", integrateShader, [
    volume,
    storage("rgba16float", "3d"),
  ]);
  const composite = screenPipeline(
    ctx,
    "fog composite",
    flags + compositeShader,
    [texture("depth"), volume],
    {
      format: "rgba16float",
      blend: {
        color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
        alpha: { srcFactor: "zero", dstFactor: "one" },
      },
    },
  );

  // Two froxel volumes: each frame reads the one the last frame wrote.
  const froxels = [0, 1].map(() =>
    device.createTexture({
      label: "fog froxels",
      format: "rgba16float",
      dimension: "3d",
      size: [...FOG_SIZE],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
    }),
  );
  const views = froxels.map((t) => t.createView());
  const injectGroups = views.map((view, i) => inject.bind(view, views[1 - i]!));
  // Never written, which the shader takes for "no last frame": after a cut the old scene's haze is gone.
  const nothing = device.createTexture({
    label: "fog nothing",
    format: "rgba16float",
    dimension: "3d",
    size: [1, 1, 1],
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
  const empty = nothing.createView();
  const cutGroups = views.map((view) => inject.bind(view, empty));

  const computeDesc: GPUComputePassDescriptor = { label: "fog" };
  let integrateGroups: GPUBindGroup[];
  let compositeGroup: GPUBindGroup;
  let compositeDesc: GPURenderPassDescriptor;

  return {
    name: "fog",
    resize(targets) {
      const fog = targets.fog.createView();
      integrateGroups = views.map((view) => integrate.bind(view, fog));
      compositeGroup = composite.bind(targets.depth.createView(), fog);
      compositeDesc = {
        label: "fog composite",
        colorAttachments: [{ view: targets.hdr.createView(), loadOp: "load", storeOp: "store" }],
      };
    },
    passes: {
      screen(frame) {
        if (stadium()) return;
        const side = frame.index & 1;
        Object.assign(computeDesc, frame.timestamps("fog"));
        const pass = frame.encoder.beginComputePass(computeDesc);
        pass.setBindGroup(0, frame.globals);
        pass.setPipeline(inject.pipeline);
        pass.setBindGroup(1, (lens.cut ? cutGroups : injectGroups)[side]!);
        pass.dispatchWorkgroups(Math.ceil(WIDTH / 4), Math.ceil(HEIGHT / 4), Math.ceil(DEPTH / 4));
        pass.setPipeline(integrate.pipeline);
        pass.setBindGroup(1, integrateGroups[side]!);
        pass.dispatchWorkgroups(Math.ceil(WIDTH / 8), Math.ceil(HEIGHT / 8));
        pass.end();
      },
      composite(frame) {
        if (stadium()) return;
        Object.assign(compositeDesc, frame.timestamps("fog composite"));
        const pass = frame.encoder.beginRenderPass(compositeDesc);
        pass.setPipeline(composite.pipeline);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, compositeGroup);
        pass.draw(3);
        pass.end();
      },
    },
    destroy: () => [...froxels, nothing].forEach((t) => t.destroy()),
  };
}
