import { type EngineContext, type Feature, type Lens, MAX_HEAT } from "../api";
import { computePipeline, screenPipeline, texture } from "../screen/pipelines";
import shader from "./grade.wgsl?raw";
import meterShader from "./meter.wgsl?raw";

/** The last pass: owns `frame.output` and the adapted exposure. */
export function createGrade(
  ctx: EngineContext,
  lens: Lens,
  input: (index: number) => GPUTextureView,
  bloom: { result(): GPUTextureView; smallest(): GPUTextureView },
): Feature {
  const { device, quality } = ctx;
  const meter = computePipeline(ctx, "meter", meterShader, [
    texture(),
    { buffer: { type: "storage" } },
    { buffer: {} },
  ]);
  const grade = screenPipeline(
    ctx,
    "grade",
    `const SHARPEN = ${quality.taa ? "0.18" : "0.0"};\n${shader}`,
    [
      texture(),
      texture(),
      { buffer: { type: "read-only-storage" } },
      { buffer: {} },
      texture("unfilterable-float"),
      texture("depth"),
    ],
    { format: ctx.outputFormat },
  );
  // The adapted factor; zero until the first frame has been metered.
  const adapted = device.createBuffer({
    label: "adapted exposure",
    size: 4,
    usage: GPUBufferUsage.STORAGE,
  });

  // LensLook in grade.wgsl and meter.wgsl.
  const look = new Float32Array(12 + MAX_HEAT * 4);
  const lookBuffer = device.createBuffer({
    label: "lens look",
    size: look.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  let meterGroup: GPUBindGroup;
  let velocity: GPUTextureView;
  let depth: GPUTextureView;
  // Per picture that was read, see bloom.ts.
  let groups = new WeakMap<GPUTextureView, GPUBindGroup>();
  const attachment: GPURenderPassColorAttachment = {
    view: undefined as unknown as GPUTextureView, // the canvas, set each frame
    loadOp: "clear",
    storeOp: "store",
  };
  const desc: GPURenderPassDescriptor = { label: "grade", colorAttachments: [attachment] };
  const meterDesc: GPUComputePassDescriptor = { label: "meter" };

  return {
    name: "grade",
    resize(targets) {
      velocity = targets.velocity.createView();
      depth = targets.depth.createView();
      meterGroup = meter.bind(bloom.smallest(), { buffer: adapted }, { buffer: lookBuffer });
      groups = new WeakMap();
    },
    passes: {
      post(frame) {
        look.set(lens.shade, 0);
        look[3] = lens.contrast;
        look.set(lens.lit, 4);
        look[7] = lens.saturation;
        look[8] = lens.cut ? 1 : 0;
        // As far as things move in a sixtieth of a second, whatever the frames take.
        look[9] = lens.cut ? 0 : lens.rush / Math.max(1, frame.dt * 60);
        look[10] = Math.min(lens.heats, MAX_HEAT);
        look.set(lens.heat, 12);
        device.queue.writeBuffer(lookBuffer, 0, look);

        const color = input(frame.index);
        let group = groups.get(color);
        if (!group) {
          const resources = [{ buffer: adapted }, { buffer: lookBuffer }, velocity, depth] as const;
          groups.set(color, (group = grade.bind(color, bloom.result(), ...resources)));
        }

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
        pass.setBindGroup(1, group);
        pass.draw(3);
        pass.end();
      },
    },
    destroy() {
      adapted.destroy();
      lookBuffer.destroy();
    },
  };
}
