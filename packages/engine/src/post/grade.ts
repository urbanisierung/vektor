import type { EngineContext, Feature } from "../api";
import { computePipeline, screenPipeline, texture } from "../screen/pipelines";
import shader from "./grade.wgsl?raw";
import meterShader from "./meter.wgsl?raw";

/** The last pass: owns `frame.output` and the adapted exposure. */
export function createGrade(
  ctx: EngineContext,
  colors: () => [GPUTextureView, GPUTextureView],
  bloom: { result(): GPUTextureView; smallest(): GPUTextureView },
): Feature {
  const { device, quality } = ctx;
  const meter = computePipeline(ctx, "meter", meterShader, [
    texture(),
    { buffer: { type: "storage" } },
  ]);
  const grade = screenPipeline(
    ctx,
    "grade",
    `const SHARPEN = ${quality.taa ? "0.18" : "0.0"};\n${shader}`,
    [texture(), texture(), { buffer: { type: "read-only-storage" } }],
    { format: ctx.outputFormat },
  );
  // The adapted factor; zero until the first frame has been metered.
  const adapted = device.createBuffer({
    label: "adapted exposure",
    size: 4,
    usage: GPUBufferUsage.STORAGE,
  });

  let meterGroup: GPUBindGroup;
  let groups: GPUBindGroup[];
  const attachment: GPURenderPassColorAttachment = {
    view: undefined as unknown as GPUTextureView, // the canvas, set each frame
    loadOp: "clear",
    storeOp: "store",
  };
  const desc: GPURenderPassDescriptor = { label: "grade", colorAttachments: [attachment] };
  const meterDesc: GPUComputePassDescriptor = { label: "meter" };

  return {
    name: "grade",
    resize() {
      meterGroup = meter.bind(bloom.smallest(), { buffer: adapted });
      groups = colors().map((color) => grade.bind(color, bloom.result(), { buffer: adapted }));
    },
    passes: {
      post(frame) {
        Object.assign(meterDesc, frame.timestamps("meter"));
        const metering = frame.encoder.beginComputePass(meterDesc);
        metering.setPipeline(meter.pipeline);
        metering.setBindGroup(0, frame.globals);
        metering.setBindGroup(1, meterGroup);
        metering.dispatchWorkgroups(1);
        metering.end();

        attachment.view = frame.output;
        Object.assign(desc, frame.timestamps("grade"));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setPipeline(grade.pipeline);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, groups[frame.index & 1]);
        pass.draw(3);
        pass.end();
      },
    },
    destroy: () => adapted.destroy(),
  };
}
