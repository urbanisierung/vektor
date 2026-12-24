import { KEEP_DEPTH } from "../gpu/depth";
import { BEAM_FLOATS, type Beams, type EngineContext, type Feature, MAX_BEAMS } from "../api";
import shader from "./beams.wgsl?raw";

/** A quad along the beam and one for the dot. */
const VERTICES = 12;

/** Glowing lines through the air, added over the glass. */
export function createBeams(ctx: EngineContext) {
  const { device } = ctx;
  const beams: Beams = { data: new Float32Array(MAX_BEAMS * BEAM_FLOATS), count: 0 };
  const buffer = device.createBuffer({
    label: "beams",
    size: beams.data.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const storage: GPUBindGroupLayoutEntry = {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: "read-only-storage" },
  };
  const layout = device.createBindGroupLayout({
    label: "beams",
    entries: [
      storage,
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "3d" } },
    ],
  });
  // The mirror has no fog volume.
  const mirroredLayout = device.createBindGroupLayout({
    label: "beams mirrored",
    entries: [storage],
  });
  const beamsEntry: GPUBindGroupEntry = { binding: 0, resource: { buffer } };
  const mirroredGroup = device.createBindGroup({
    label: "beams mirrored",
    layout: mirroredLayout,
    entries: [beamsEntry],
  });
  const module = device.createShaderModule({ label: "beams", code: ctx.common + shader });
  const pipelineOf = (inputs: GPUBindGroupLayout, entryPoint: string): GPURenderPipeline =>
    device.createRenderPipeline({
      label: "beams",
      layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, inputs] }),
      vertex: { module },
      fragment: {
        module,
        entryPoint,
        targets: [
          {
            format: "rgba16float",
            blend: {
              color: { srcFactor: "one", dstFactor: "one" },
              alpha: { srcFactor: "zero", dstFactor: "one" },
            },
          },
        ],
      },
      // Both windings: a mirrored view flips them.
      primitive: { cullMode: "none" },
      depthStencil: {
        format: "depth32float",
        depthWriteEnabled: false,
        depthCompare: "greater-equal",
      },
    });
  const pipeline = pipelineOf(layout, "fs");
  const mirrored = pipelineOf(mirroredLayout, "fs_mirrored");

  const count = (): number => Math.min(beams.count, MAX_BEAMS);
  const draw = (
    pass: GPURenderPassEncoder,
    used: GPURenderPipeline,
    globals: GPUBindGroup,
    inputs: GPUBindGroup,
  ): void => {
    pass.setPipeline(used);
    pass.setBindGroup(0, globals);
    pass.setBindGroup(1, inputs);
    pass.draw(VERTICES, count());
  };

  // Both depend on the targets.
  let desc: GPURenderPassDescriptor;
  let group: GPUBindGroup;

  const upload = (): void => {
    if (count() > 0) device.queue.writeBuffer(buffer, 0, beams.data, 0, count() * BEAM_FLOATS);
  };
  const destroy = (): void => buffer.destroy();

  const feature: Feature = {
    name: "beams",
    resize(targets) {
      desc = {
        label: "beams",
        colorAttachments: [{ view: targets.hdr.createView(), loadOp: "load", storeOp: "store" }],
        depthStencilAttachment: { view: targets.depth.createView(), ...KEEP_DEPTH },
      };
      group = device.createBindGroup({
        label: "beams",
        layout,
        entries: [beamsEntry, { binding: 1, resource: targets.fog.createView() }],
      });
    },
    passes: {
      simulate: upload,
      transparent(frame) {
        if (count() <= 0) return;
        Object.assign(desc, frame.timestamps("beams"));
        const pass = frame.encoder.beginRenderPass(desc);
        draw(pass, pipeline, frame.globals, group);
        pass.end();
      },
    },
    destroy,
  };

  return {
    beams,
    feature,
    /** Into a pass of your own with rgba16float colour and depth32float (writes off), e.g. the mirror's; `globals` is group 0. No-op without beams. */
    drawMirrored(pass: GPURenderPassEncoder, globals: GPUBindGroup): void {
      if (count() > 0) draw(pass, mirrored, globals, mirroredGroup);
    },
    /** Once per frame before any draw; the feature's `simulate` pass calls it. */
    upload,
    destroy,
  };
}
