/** Marks over the finished picture: shapes on the ground, outlines of what stands there, a map of values. See overlay.wgsl. */
import {
  type EngineContext,
  type Feature,
  OVERLAY_FIELD,
  OVERLAY_FLOATS,
  type OverlayField,
  type OverlayLayer,
  type Targets,
} from "../api";
import shader from "./overlay.wgsl?raw";

/** Seconds to come and to go. */
const FADE = 0.15;

const fade = (now: number, wanted: boolean, dt: number): number =>
  wanted ? Math.min(1, now + dt / FADE) : Math.max(0, now - dt / FADE);

interface Entry {
  layer: OverlayLayer;
  shown: number;
  stale: boolean;
  shapes: GPUBuffer;
  uniform: GPUBuffer;
  group: GPUBindGroup | null;
}

export function createOverlay(ctx: EngineContext) {
  const { device } = ctx;
  const entries: Entry[] = [];
  const field: OverlayField = {
    values: new Uint8Array(OVERLAY_FIELD ** 2),
    ramp: new Uint8Array(256 * 4),
    corner: [0, 0],
    side: 1,
    pale: 0.3,
    visible: false,
    changed() {
      fieldStale = true;
    },
  };
  let fieldStale = true;
  let fieldShown = 0;
  let targets: Targets | undefined;
  let made: ReturnType<typeof create> | undefined;
  let ground: ReturnType<typeof createField> | undefined;
  const numbers = new Float32Array(8);

  const attachment: GPURenderPassColorAttachment = {
    view: undefined as unknown as GPUTextureView, // the canvas, set each frame
    loadOp: "load",
    storeOp: "store",
  };
  const desc: GPURenderPassDescriptor = { label: "overlay", colorAttachments: [attachment] };

  const uniform = (label: string, size: number): GPUBuffer =>
    device.createBuffer({
      label,
      size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

  const pipeline = (
    layout: GPUBindGroupLayout,
    module: GPUShaderModule,
    name: string,
    cullMode: GPUCullMode,
  ): GPURenderPipeline =>
    device.createRenderPipeline({
      label: `overlay ${name}`,
      layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
      vertex: { module, entryPoint: `vs_${name}` },
      fragment: {
        module,
        entryPoint: `fs_${name}`,
        targets: [
          {
            format: ctx.outputFormat,
            blend: {
              color: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
              alpha: { srcFactor: "zero", dstFactor: "one" },
            },
          },
        ],
      },
      primitive: { cullMode },
    });

  /** The shapes' and the field's bindings overlap, so each gets a module without the other's. */
  const [shared, marks, values] = shader.split(/^\/\/ --- .* ---$/m) as [string, string, string];

  function create() {
    const module = device.createShaderModule({
      label: "overlay shapes",
      code: ctx.common + shared + marks,
    });
    const layout = device.createBindGroupLayout({
      label: "overlay shapes",
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: {} },
        {
          binding: 2,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: "read-only-storage" },
        },
      ],
    });
    return { layout, pipeline: pipeline(layout, module, "shape", "front") };
  }

  function createField() {
    const module = device.createShaderModule({
      label: "overlay field",
      code: ctx.common + shared + values,
    });
    const layout = device.createBindGroupLayout({
      label: "overlay field",
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: "depth" } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      ],
    });
    const texture = (label: string, format: GPUTextureFormat, size: [number, number]) =>
      device.createTexture({
        label,
        format,
        size,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
    return {
      layout,
      pipeline: pipeline(layout, module, "field", "none"),
      values: texture("overlay values", "r8unorm", [OVERLAY_FIELD, OVERLAY_FIELD]),
      ramp: texture("overlay ramp", "rgba8unorm", [256, 1]),
      layer: uniform("overlay field layer", 16),
      field: uniform("overlay field", 16),
      group: null as GPUBindGroup | null,
    };
  }

  const head = (buffer: GPUBuffer, shown: number, time: number): void => {
    numbers[0] = targets!.outputWidth;
    numbers[1] = targets!.outputHeight;
    numbers[2] = shown * shown * (3 - 2 * shown);
    numbers[3] = time % 3600;
    device.queue.writeBuffer(buffer, 0, numbers, 0, 4);
  };

  const drawField = (pass: GPURenderPassEncoder, time: number): void => {
    ground ??= createField();
    if (fieldStale) {
      fieldStale = false;
      device.queue.writeTexture(
        { texture: ground.values },
        field.values,
        { bytesPerRow: OVERLAY_FIELD },
        [OVERLAY_FIELD, OVERLAY_FIELD],
      );
      device.queue.writeTexture(
        { texture: ground.ramp },
        field.ramp,
        { bytesPerRow: 1024 },
        [256, 1],
      );
    }
    head(ground.layer, fieldShown, time);
    numbers[4] = field.corner[0]!;
    numbers[5] = field.corner[1]!;
    numbers[6] = field.side;
    numbers[7] = field.pale;
    device.queue.writeBuffer(ground.field, 0, numbers, 4, 4);
    ground.group ??= device.createBindGroup({
      label: "overlay field",
      layout: ground.layout,
      entries: [
        { binding: 0, resource: targets!.depth.createView() },
        { binding: 1, resource: { buffer: ground.layer } },
        { binding: 2, resource: { buffer: ground.field } },
        { binding: 3, resource: ground.values.createView() },
        { binding: 4, resource: ground.ramp.createView() },
      ],
    });
    pass.setPipeline(ground.pipeline);
    pass.setBindGroup(1, ground.group);
    pass.draw(3);
  };

  const drawShapes = (pass: GPURenderPassEncoder, entry: Entry, time: number): void => {
    made ??= create();
    const count = Math.min(entry.layer.count, entry.layer.data.length / OVERLAY_FLOATS);
    if (entry.stale) {
      entry.stale = false;
      device.queue.writeBuffer(entry.shapes, 0, entry.layer.data, 0, count * OVERLAY_FLOATS);
    }
    head(entry.uniform, entry.shown, time);
    entry.group ??= device.createBindGroup({
      label: "overlay shapes",
      layout: made.layout,
      entries: [
        { binding: 0, resource: targets!.depth.createView() },
        { binding: 1, resource: { buffer: entry.uniform } },
        { binding: 2, resource: { buffer: entry.shapes } },
      ],
    });
    pass.setPipeline(made.pipeline);
    pass.setBindGroup(1, entry.group);
    pass.draw(36, count);
  };

  const feature: Feature = {
    name: "overlay",
    resize(now) {
      targets = now;
      for (const entry of entries) entry.group = null;
      if (ground) ground.group = null;
    },
    passes: {
      post(frame) {
        const dt = Math.max(0, frame.dt); // the first may lie before zero
        fieldShown = fade(fieldShown, field.visible, dt);
        let any = fieldShown > 0;
        for (const entry of entries) {
          entry.shown = fade(entry.shown, entry.layer.visible, dt);
          if (entry.shown > 0 && entry.layer.count > 0) any = true;
        }
        if (!any) return;
        attachment.view = frame.output;
        Object.assign(desc, frame.timestamps("overlay"));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setBindGroup(0, frame.globals);
        if (fieldShown > 0) drawField(pass, frame.time);
        for (const entry of entries)
          if (entry.shown > 0 && entry.layer.count > 0) drawShapes(pass, entry, frame.time);
        pass.end();
      },
    },
    destroy() {
      for (const { shapes, uniform: own } of entries) {
        shapes.destroy();
        own.destroy();
      }
      ground?.values.destroy();
      ground?.ramp.destroy();
      ground?.layer.destroy();
      ground?.field.destroy();
    },
  };

  return {
    feature,
    field,
    /** Later layers lie over earlier ones, all over the field. */
    add(capacity: number): OverlayLayer {
      const data = new Float32Array(capacity * OVERLAY_FLOATS);
      const entry: Entry = {
        layer: {
          data,
          count: 0,
          visible: true,
          changed() {
            entry.stale = true;
          },
        },
        shown: 0,
        stale: false,
        shapes: device.createBuffer({
          label: "overlay shapes",
          size: data.byteLength,
          usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        }),
        uniform: uniform("overlay layer", 16),
        group: null,
      };
      entries.push(entry);
      return entry.layer;
    },
  };
}
