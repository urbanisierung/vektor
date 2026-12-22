import type { EngineContext, Feature } from "../api";
import upsampleShader from "./occlusion.upsample.wgsl?raw";
import shader from "./occlusion.wgsl?raw";
import { computePipeline, storage, texture } from "./pipelines";
import { halfSize } from "./sizes";
import view from "./view.wgsl?raw";

export function createOcclusion(ctx: EngineContext): Feature {
  const { device } = ctx;
  const depth = texture("depth");
  const trace = computePipeline(
    ctx,
    "occlusion",
    view + shader,
    [depth, texture(), storage("rg32float")],
    { ANIMATE: ctx.quality.taa ? 1 : 0 },
  );
  const upsample = computePipeline(ctx, "occlusion upsample", view + upsampleShader, [
    depth,
    texture(),
    texture("unfilterable-float"),
    storage("rgba8unorm"),
  ]);
  const desc: GPUComputePassDescriptor = { label: "occlusion" };
  let half: GPUTexture | undefined;
  let traceGroup: GPUBindGroup;
  let upsampleGroup: GPUBindGroup;
  let halfGroups: [number, number];
  let fullGroups: [number, number];

  return {
    name: "occlusion",
    resize(targets) {
      half?.destroy();
      const size = halfSize(targets.width, targets.height);
      half = device.createTexture({
        label: "occlusion half",
        format: "rg32float",
        size,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
      });
      const halfView = half.createView();
      const depthView = targets.depth.createView();
      const normalView = targets.normal.createView();
      traceGroup = trace.bind(depthView, normalView, halfView);
      upsampleGroup = upsample.bind(
        depthView,
        normalView,
        halfView,
        targets.occlusion.createView(),
      );
      halfGroups = [Math.ceil(size[0] / 8), Math.ceil(size[1] / 8)];
      fullGroups = [Math.ceil(targets.width / 8), Math.ceil(targets.height / 8)];
    },
    passes: {
      screen(frame) {
        Object.assign(desc, frame.timestamps("occlusion"));
        const pass = frame.encoder.beginComputePass(desc);
        pass.setBindGroup(0, frame.globals);
        pass.setPipeline(trace.pipeline);
        pass.setBindGroup(1, traceGroup);
        pass.dispatchWorkgroups(...halfGroups);
        pass.setPipeline(upsample.pipeline);
        pass.setBindGroup(1, upsampleGroup);
        pass.dispatchWorkgroups(...fullGroups);
        pass.end();
      },
    },
    destroy: () => half?.destroy(),
  };
}
