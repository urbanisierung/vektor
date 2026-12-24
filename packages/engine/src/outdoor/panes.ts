/** Glass close to the eye with weather on it, and blades turning too fast to see. See `PaneDesc`. */
import { KEEP_DEPTH } from "../gpu/depth";
import {
  type EngineContext,
  type Feature,
  MAX_PANES,
  type Pane,
  type PaneDesc,
  type Stats,
  VERTEX_FLOATS,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import shader from "./panes.wgsl?raw";

/** Matrix and look. */
const FLOATS = 32;
const LOOK = 16;

interface Held {
  pane: Pane;
  kind: PaneDesc["kind"];
  slot: number;
  vertices: GPUBuffer;
  indices: GPUBuffer;
  count: number;
}

const textureEntry = (binding: number, viewDimension: GPUTextureViewDimension = "2d") => ({
  binding,
  visibility: GPUShaderStage.FRAGMENT,
  texture: { viewDimension },
});

export function createPanes(ctx: EngineContext, stats: Stats) {
  const { device } = ctx;
  const data = new Float32Array(MAX_PANES * FLOATS);
  const held: Held[] = [];
  /** Made with the first pane: other games never pay for it. */
  let gpu: ReturnType<typeof create> | undefined;
  let views: { hdr: GPUTextureView; depth: GPUTextureView; entries: GPUBindGroupEntry[] };
  let desc: GPURenderPassDescriptor;
  let group: GPUBindGroup | undefined;

  function create() {
    const layout = device.createBindGroupLayout({
      label: "panes",
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: "read-only-storage" },
        },
        textureEntry(1),
        textureEntry(2, "3d"),
      ],
    });
    const module = device.createShaderModule({
      label: "panes",
      code: ctx.common + brdfShader + shader,
    });
    const over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha" };
    const pipelineOf = (entryPoint: string): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `panes ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
        vertex: {
          module,
          buffers: [
            {
              arrayStride: VERTEX_FLOATS * 4,
              attributes: [
                { shaderLocation: 0, offset: 0, format: "float32x3" },
                { shaderLocation: 1, offset: 12, format: "float32x3" },
                { shaderLocation: 2, offset: 24, format: "float32x2" },
              ],
            },
          ],
        },
        fragment: {
          module,
          entryPoint,
          targets: [{ format: "rgba16float", blend: { color: over, alpha: over } }],
        },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: false,
          depthCompare: "greater-equal",
        },
      });
    return {
      layout,
      buffer: device.createBuffer({
        label: "panes",
        size: data.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      }),
      glass: pipelineOf("fs_glass"),
      blades: pipelineOf("fs_blades"),
    };
  }

  const bufferOf = (from: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>, usage: number) => {
    const made = device.createBuffer({
      label: "pane",
      size: from.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(made, 0, from);
    return made;
  };

  const feature: Feature = {
    name: "panes",
    resize(targets) {
      views = {
        hdr: targets.hdr.createView(),
        depth: targets.depth.createView(),
        entries: [
          { binding: 1, resource: targets.history.createView() },
          { binding: 2, resource: targets.fog.createView() },
        ],
      };
      desc = {
        label: "panes",
        colorAttachments: [{ view: views.hdr, loadOp: "load", storeOp: "store" }],
        depthStencilAttachment: { view: views.depth, ...KEEP_DEPTH },
      };
      group = undefined;
    },
    passes: {
      transparent(frame) {
        if (!gpu || !held.some(({ pane }) => pane.visible)) return;
        device.queue.writeBuffer(gpu.buffer, 0, data);
        group ??= device.createBindGroup({
          label: "panes",
          layout: gpu.layout,
          entries: [{ binding: 0, resource: { buffer: gpu.buffer } }, ...views.entries],
        });
        Object.assign(desc, frame.timestamps("panes"));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, group);
        for (const { pane, kind, slot, vertices, indices, count } of held) {
          if (!pane.visible) continue;
          pass.setPipeline(gpu[kind]);
          pass.setVertexBuffer(0, vertices);
          pass.setIndexBuffer(indices, "uint32");
          pass.drawIndexed(count, 1, 0, 0, slot);
          stats.drawCalls++;
        }
        pass.end();
      },
    },
    destroy() {
      gpu?.buffer.destroy();
      while (held.length > 0) held.at(-1)!.pane.remove();
    },
  };

  return {
    feature,
    add({ kind, mesh }: PaneDesc): Pane {
      let slot = 0;
      while (held.some((h) => h.slot === slot)) slot++;
      if (slot >= MAX_PANES) throw new RangeError(`more than ${MAX_PANES} panes`);
      gpu ??= create();
      const at = slot * FLOATS;
      data.fill(0, at, at + FLOATS);
      const entry: Held = {
        pane: {
          visible: true,
          matrix: data.subarray(at, at + 16),
          look: data.subarray(at + 16, at + 16 + LOOK),
          remove() {
            const i = held.indexOf(entry);
            if (i < 0) return;
            held.splice(i, 1);
            entry.vertices.destroy();
            entry.indices.destroy();
          },
        },
        kind,
        slot,
        vertices: bufferOf(mesh.vertices, GPUBufferUsage.VERTEX),
        indices: bufferOf(mesh.indices, GPUBufferUsage.INDEX),
        count: mesh.indices.length,
      };
      held.push(entry);
      return entry.pane;
    },
  };
}
