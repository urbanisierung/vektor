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
import prepassShader from "./prepass.wgsl?raw";
import { createHistory } from "./transforms";
import vertexShader from "./vertex.wgsl?raw";

interface Mesh {
  vertices: GPUBuffer;
  indices: GPUBuffer;
  count: number;
}
interface Drawable extends Batch {
  mesh: Mesh;
  group: GPUBindGroup;
  instances: number;
  opacity: number;
}

const cleared = (target: GPUTexture): GPURenderPassColorAttachment => ({
  view: target.createView(),
  loadOp: "clear",
  storeOp: "store",
});

/**
 * Meshes, materials, batches, the prepass and the opaque pass. Foundation version: one draw per batch.
 * Owner: ws/render (shadows, clustered lights, GPU culling, indirect draws, textures).
 */
export function createScene(ctx: EngineContext, stats: Stats) {
  const { device } = ctx;
  const owned: GPUBuffer[] = [];
  const meshes: Mesh[] = [];
  const materials: { buffer: GPUBuffer; opacity: number }[] = [];
  const batches: Drawable[] = [];
  const histories: (() => void)[] = [];
  const previousOf = new Map<Transforms, GPUBuffer>();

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
      { binding: 3, visibility: GPUShaderStage.VERTEX, buffer: read },
    ],
  });
  const texture: GPUTextureBindingLayout = {};
  const screenLayout = device.createBindGroupLayout({
    label: "screen inputs",
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture },
    ],
  });
  const buffers: GPUVertexBufferLayout[] = [
    {
      arrayStride: VERTEX_FLOATS * 4,
      attributes: [
        { shaderLocation: 0, offset: 0, format: "float32x3" },
        { shaderLocation: 1, offset: 12, format: "float32x3" },
        { shaderLocation: 2, offset: 24, format: "float32x2" },
      ],
    },
  ];
  const createPipeline = (
    label: string,
    code: string,
    groups: GPUBindGroupLayout[],
    targets: GPUTextureFormat[],
    depth: { write: boolean; compare: GPUCompareFunction },
  ): GPURenderPipeline => {
    const module = device.createShaderModule({ label, code: ctx.common + vertexShader + code });
    return device.createRenderPipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
      vertex: { module, buffers },
      fragment: { module, targets: targets.map((format) => ({ format })) },
      primitive: { cullMode: "back" },
      depthStencil: {
        format: "depth32float",
        depthWriteEnabled: depth.write,
        depthCompare: depth.compare,
      },
    });
  };
  const prepass = createPipeline(
    "prepass",
    prepassShader,
    [ctx.globalsLayout, layout],
    ["rgba16float", "rg16float"],
    { write: true, compare: "greater" },
  );
  const opaque = createPipeline(
    "opaque",
    shader,
    [ctx.globalsLayout, layout, screenLayout],
    ["rgba16float"],
    { write: false, compare: "equal" },
  );

  const draw = (pass: GPURenderPassEncoder): void => {
    for (const batch of batches) {
      if (!batch.visible || batch.opacity < 1) continue; // transparent ones have their own slot
      pass.setBindGroup(1, batch.group);
      pass.setVertexBuffer(0, batch.mesh.vertices);
      pass.setIndexBuffer(batch.mesh.indices, "uint32");
      pass.drawIndexed(batch.mesh.count, batch.instances);
      stats.drawCalls++;
    }
  };

  // Views, descriptors and bind groups that depend on the targets.
  let prepassDesc: GPURenderPassDescriptor;
  let opaqueDesc: GPURenderPassDescriptor;
  let screenGroup: GPUBindGroup;

  const feature: Feature = {
    name: "scene",
    resize(targets) {
      const depth = targets.depth.createView();
      prepassDesc = {
        label: "prepass",
        colorAttachments: [cleared(targets.normal), cleared(targets.velocity)],
        depthStencilAttachment: {
          view: depth,
          depthClearValue: 0,
          depthLoadOp: "clear",
          depthStoreOp: "store",
        },
      };
      opaqueDesc = {
        label: "opaque",
        colorAttachments: [cleared(targets.hdr)],
        depthStencilAttachment: { view: depth, depthLoadOp: "load", depthStoreOp: "store" },
      };
      screenGroup = device.createBindGroup({
        label: "screen inputs",
        layout: screenLayout,
        entries: [
          { binding: 0, resource: targets.occlusion.createView() },
          { binding: 1, resource: targets.reflections.createView() },
        ],
      });
    },
    passes: {
      // The first slot: every later one sees this frame's matrices.
      simulate() {
        for (const flush of histories) flush();
      },
      prepass(frame) {
        Object.assign(prepassDesc, frame.timestamps("prepass"));
        const pass = frame.encoder.beginRenderPass(prepassDesc);
        pass.setPipeline(prepass);
        pass.setBindGroup(0, frame.globals);
        draw(pass);
        pass.end();
      },
      opaque(frame) {
        Object.assign(opaqueDesc, frame.timestamps("opaque"));
        const pass = frame.encoder.beginRenderPass(opaqueDesc);
        pass.setPipeline(opaque);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(2, screenGroup);
        draw(pass);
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
      materials.push({
        buffer: upload("material", data, GPUBufferUsage.UNIFORM),
        opacity: m.opacity ?? 1,
      });
      return (materials.length - 1) as MaterialId;
    },
    createTransforms(capacity: number): Transforms {
      const create = (label: string): GPUBuffer => {
        const buffer = device.createBuffer({
          label,
          size: capacity * 64,
          usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        });
        owned.push(buffer);
        return buffer;
      };
      const buffer = create("transforms");
      const previous = create("previous transforms");
      const history = createHistory(capacity * 16);
      const send = (which: 0 | 1, data: Float32Array<ArrayBuffer>): void =>
        device.queue.writeBuffer(which === 0 ? buffer : previous, 0, data);
      histories.push(() => history.flush(send));
      const transforms: Transforms = { buffer, write: (matrices) => history.write(matrices) };
      previousOf.set(transforms, previous);
      return transforms;
    },
    addBatch(desc: BatchDesc): Batch {
      const mesh = meshes[desc.mesh];
      const material = materials[desc.material];
      const previous = previousOf.get(desc.transforms);
      if (!mesh || !material) throw new RangeError("unknown mesh or material");
      if (!previous) throw new RangeError("transforms from another engine");
      const batch: Drawable = {
        visible: true,
        mesh,
        instances: desc.instances.length,
        opacity: material.opacity,
        group: device.createBindGroup({
          layout,
          entries: [
            { binding: 0, resource: { buffer: desc.transforms.buffer } },
            {
              binding: 1,
              resource: { buffer: upload("instances", desc.instances, GPUBufferUsage.STORAGE) },
            },
            { binding: 2, resource: { buffer: material.buffer } },
            { binding: 3, resource: { buffer: previous } },
          ],
        }),
      };
      batches.push(batch);
      return batch;
    },
  };
}
