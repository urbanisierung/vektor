/** Nets of cord: sheets of quads whose meshes the fragment shader draws. See `NetDesc`. */
import type { EngineContext, Feature, Net, NetDesc, Stats } from "../api";
import { KEEP_DEPTH } from "../gpu/depth";
import shader from "./nets.wgsl?raw";

/** As `Net` in nets.wgsl. */
const UNIFORM_FLOATS = 12;
const WIND = 10;

/** Length of cord from 0 to `x` along one axis; cords of width `c` every `m`, one centred on 0. */
const cordTo = (x: number, m: number, c: number): number => {
  const y = x + c / 2;
  const n = Math.floor(y / m);
  return n * c + Math.min(y - n * m, c);
};
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Share of a pixel `w` wide that the cords across one axis cover, as `line_cover` in nets.wgsl. */
const lineCover = (x: number, m: number, c: number, w: number): number => {
  const box = (cordTo(x + w / 2, m, c) - cordTo(x - w / 2, m, c)) / w;
  const even = smooth(0.5, 1, w / m);
  return box + (c / m - box) * even;
};
export const netCover = (
  u: number,
  v: number,
  m: number,
  c: number,
  wu: number,
  wv: number,
): number => 1 - (1 - lineCover(u, m, c, wu)) * (1 - lineCover(v, m, c, wv));

interface Held {
  net: Net;
  points: GPUBuffer;
  indices: GPUBuffer;
  uniform: GPUBuffer;
  data: Float32Array<ArrayBuffer>;
  count: number;
  group: GPUBindGroup | undefined;
}

export function createNets(ctx: EngineContext, stats: Stats) {
  const held: Held[] = [];
  /** Made with the first net: other games never pay for it. */
  let gpu: ReturnType<typeof create> | undefined;
  let views: { hdr: GPUTextureView; depth: GPUTextureView; fog: GPUTextureView } | undefined;
  let targets: Parameters<NonNullable<Feature["resize"]>>[0] | undefined;
  let desc: GPURenderPassDescriptor | undefined;

  function create() {
    const { device } = ctx;
    const layout = device.createBindGroupLayout({
      label: "nets",
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
        { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: "read-only-storage" } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "3d" } },
      ],
    });
    const module = device.createShaderModule({ label: "nets", code: ctx.common + shader });
    const over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha" };
    return {
      layout,
      pipeline: device.createRenderPipeline({
        label: "nets",
        layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
        vertex: { module },
        fragment: {
          module,
          targets: [{ format: "rgba16float", blend: { color: over, alpha: over } }],
        },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: false,
          depthCompare: "greater-equal",
        },
      }),
    };
  }

  function view(): void {
    if (!targets) return;
    views = {
      hdr: targets.hdr.createView(),
      depth: targets.depth.createView(),
      fog: targets.fog.createView(),
    };
    desc = {
      label: "nets",
      colorAttachments: [{ view: views.hdr, loadOp: "load", storeOp: "store" }],
      depthStencilAttachment: { view: views.depth, ...KEEP_DEPTH },
    };
    for (const h of held) h.group = undefined;
  }

  const feature: Feature = {
    name: "nets",
    resize(next) {
      targets = next;
      views = undefined;
    },
    passes: {
      transparent(frame) {
        let any = false;
        for (let i = 0; i < held.length; i++) any ||= held[i]!.net.visible;
        if (!any || !gpu) return;
        if (!views) view();
        if (!views || !desc) return;
        const { device } = ctx;
        const { wind } = ctx.environment;
        Object.assign(desc, frame.timestamps("nets"));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setPipeline(gpu.pipeline);
        pass.setBindGroup(0, frame.globals);
        for (let i = 0; i < held.length; i++) {
          const h = held[i]!;
          if (!h.net.visible) continue;
          if (h.net.changed) device.queue.writeBuffer(h.points, 0, h.net.points);
          h.net.changed = false;
          if (h.data[WIND] !== wind[0] || h.data[WIND + 1] !== wind[1]) {
            h.data[WIND] = wind[0];
            h.data[WIND + 1] = wind[1];
            device.queue.writeBuffer(h.uniform, 0, h.data);
          }
          h.group ??= device.createBindGroup({
            label: "nets",
            layout: gpu.layout,
            entries: [
              { binding: 0, resource: { buffer: h.uniform } },
              { binding: 1, resource: { buffer: h.points } },
              { binding: 2, resource: views.fog },
            ],
          });
          pass.setBindGroup(1, h.group);
          pass.setIndexBuffer(h.indices, "uint32");
          pass.drawIndexed(h.count);
          stats.drawCalls++;
        }
        pass.end();
      },
    },
    destroy() {
      while (held.length > 0) held.at(-1)!.net.remove();
    },
  };

  return {
    feature,
    add({ columns, rows, cells, cord, size, color, sway = 0 }: NetDesc): Net {
      if (columns < 2 || rows < 2) throw new RangeError("a net needs at least 2 by 2 points");
      gpu ??= create();
      const { device } = ctx;
      const buffer = (length: number, usage: number): GPUBuffer =>
        device.createBuffer({ label: "net", size: length, usage: usage | GPUBufferUsage.COPY_DST });
      const index = new Uint32Array((columns - 1) * (rows - 1) * 6);
      let at = 0;
      for (let j = 0; j < rows - 1; j++)
        for (let i = 0; i < columns - 1; i++) {
          const a = j * columns + i;
          const b = a + columns;
          index.set([a, a + 1, b + 1, a, b + 1, b], at);
          at += 6;
        }
      const data = new Float32Array(UNIFORM_FLOATS);
      const whole = new Uint32Array(data.buffer);
      data.set([color[0], color[1], color[2], cord, size]);
      whole[5] = columns;
      whole[6] = rows;
      data[7] = sway;
      data[8] = cells[0];
      data[9] = cells[1];
      const points = new Float32Array(columns * rows * 3);
      const entry: Held = {
        net: {
          points,
          changed: true,
          visible: true,
          remove() {
            const i = held.indexOf(entry);
            if (i < 0) return;
            held.splice(i, 1);
            entry.points.destroy();
            entry.indices.destroy();
            entry.uniform.destroy();
          },
        },
        points: buffer(points.byteLength, GPUBufferUsage.STORAGE),
        indices: buffer(index.byteLength, GPUBufferUsage.INDEX),
        uniform: buffer(data.byteLength, GPUBufferUsage.UNIFORM),
        data,
        count: index.length,
        group: undefined,
      };
      device.queue.writeBuffer(entry.indices, 0, index);
      device.queue.writeBuffer(entry.uniform, 0, data);
      held.push(entry);
      return entry.net;
    },
  };
}
