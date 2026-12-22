import type { EngineContext, Feature } from "../api";
import shader from "./tonemap.wgsl?raw";

/** Foundation: exposure and tone mapping. Owner: ws/post (TAA, bloom, lens, grading). */
export function createPost(ctx: EngineContext): Feature[] {
  const { device } = ctx;
  const layout = device.createBindGroupLayout({
    label: "tonemap",
    entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }],
  });
  const module = device.createShaderModule({ label: "tonemap", code: ctx.common + shader });
  const pipeline = device.createRenderPipeline({
    label: "tonemap",
    layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
    vertex: { module },
    fragment: { module, targets: [{ format: ctx.outputFormat }] },
  });
  let group: GPUBindGroup;
  return [
    {
      name: "tonemap",
      resize(targets) {
        group = device.createBindGroup({
          layout,
          entries: [{ binding: 0, resource: targets.hdr.createView() }],
        });
      },
      passes: {
        post(frame) {
          const pass = frame.encoder.beginRenderPass({
            label: "tonemap",
            colorAttachments: [{ view: frame.output, loadOp: "clear", storeOp: "store" }],
            ...frame.timestamps("tonemap"),
          });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, frame.globals);
          pass.setBindGroup(1, group);
          pass.draw(3);
          pass.end();
        },
      },
    },
  ];
}
