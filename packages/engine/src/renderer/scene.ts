import {
  type Batch,
  type BatchDesc,
  type EngineContext,
  type Feature,
  type Material,
  type MaterialId,
  type MeshData,
  type MeshId,
  type Stats,
  type Transforms,
  VERTEX_FLOATS,
} from "../api";
import shader from "./opaque.wgsl?raw";

interface Mesh {
  vertices: GPUBuffer;
  indices: GPUBuffer;
  count: number;
}
interface Drawable extends Batch {
  mesh: Mesh;
  group: GPUBindGroup;
  instances: number;
}

/**
 * Meshes, materials, batches and the opaque pass. Foundation version: one draw per batch.
 * Owner: ws/render (prepass, shadows, clustered lights, GPU culling, indirect draws, textures).
 */
export function createScene(ctx: EngineContext, stats: Stats) {
  const { device } = ctx;
  const owned: GPUBuffer[] = [];
  const meshes: Mesh[] = [];
  const materials: GPUBuffer[] = [];
  const batches: Drawable[] = [];

  const upload = (
    label: string,
    data: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
    usage: number,
  ): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, data);
    owned.push(buffer);
    return buffer;
  };

  const read: GPUBufferBindingLayout = { type: "read-only-storage" };
  const layout = device.createBindGroupLayout({
    label: "batch",
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: read },
      { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: read },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
    ],
  });
  const module = device.createShaderModule({ label: "opaque", code: ctx.common + shader });
  const pipeline = device.createRenderPipeline({
    label: "opaque",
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
    fragment: { module, targets: [{ format: "rgba16float" }] },
    primitive: { cullMode: "back" },
    depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "greater" },
  });

  const feature: Feature = {
    name: "scene",
    passes: {
      opaque(frame) {
        const pass = frame.encoder.beginRenderPass({
          label: "opaque",
          colorAttachments: [
            { view: frame.targets.hdr.createView(), loadOp: "clear", storeOp: "store" },
          ],
          depthStencilAttachment: {
            view: frame.targets.depth.createView(),
            depthClearValue: 0,
            depthLoadOp: "clear",
            depthStoreOp: "store",
          },
          ...frame.timestamps("opaque"),
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, frame.globals);
        stats.drawCalls = 0;
        for (const batch of batches) {
          if (!batch.visible) continue;
          pass.setBindGroup(1, batch.group);
          pass.setVertexBuffer(0, batch.mesh.vertices);
          pass.setIndexBuffer(batch.mesh.indices, "uint32");
          pass.drawIndexed(batch.mesh.count, batch.instances);
          stats.drawCalls++;
        }
        pass.end();
      },
    },
    destroy: () => owned.forEach((b) => b.destroy()),
  };

  return {
    feature,
    addMesh(data: MeshData): MeshId {
      meshes.push({
        vertices: upload("vertices", data.vertices, GPUBufferUsage.VERTEX),
        indices: upload("indices", data.indices, GPUBufferUsage.INDEX),
        count: data.indices.length,
      });
      return (meshes.length - 1) as MeshId;
    },
    addMaterial(m: Material): MaterialId {
      const data = new Float32Array([
        ...m.baseColor,
        m.roughness ?? 0.8,
        ...(m.emissive ?? [0, 0, 0]),
        m.metallic ?? 0,
        m.clearcoat ?? 0,
        m.porosity ?? 0,
        m.tiling ?? 0,
        m.layer ?? -1,
      ]);
      materials.push(upload("material", data, GPUBufferUsage.UNIFORM));
      return (materials.length - 1) as MaterialId;
    },
    createTransforms(capacity: number): Transforms {
      const buffer = device.createBuffer({
        label: "transforms",
        size: capacity * 64,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      owned.push(buffer);
      return { buffer, write: (matrices) => device.queue.writeBuffer(buffer, 0, matrices) };
    },
    addBatch(desc: BatchDesc): Batch {
      const mesh = meshes[desc.mesh];
      const material = materials[desc.material];
      if (!mesh || !material) throw new RangeError("unknown mesh or material");
      const batch: Drawable = {
        visible: true,
        mesh,
        instances: desc.instances.length,
        group: device.createBindGroup({
          layout,
          entries: [
            { binding: 0, resource: { buffer: desc.transforms.buffer } },
            {
              binding: 1,
              resource: { buffer: upload("instances", desc.instances, GPUBufferUsage.STORAGE) },
            },
            { binding: 2, resource: { buffer: material } },
          ],
        }),
      };
      batches.push(batch);
      return batch;
    },
  };
}
