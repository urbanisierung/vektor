import {
  type Camera,
  type EngineContext,
  type Feature,
  type Material,
  type MaterialId,
  type BatchDesc,
  type Batch,
  type MaterialTextures,
  type Stats,
} from "../api";
import { lookAt, mat4, multiply, perspective } from "../math";
import brdfShader from "./brdf.wgsl?raw";
import { createCuller, createRejectedReadback } from "./cull";
import { BatchFlag, createGeometry } from "./geometry";
import { type GlobalsView } from "./globals";
import shader from "./opaque.wgsl?raw";
import prepassShader from "./prepass.wgsl?raw";
import { createProbes, probeLayoutEntries, probeLookup } from "./probes";
import surfaceShader from "./surface.wgsl?raw";
import vertexShader from "./vertex.wgsl?raw";

const cleared = (target: GPUTexture): GPURenderPassColorAttachment => ({
  view: target.createView(),
  loadOp: "clear",
  storeOp: "store",
});

/**
 * The geometry, the prepass and the opaque pass. Both draw the same GPU-culled list with one
 * indirect draw. Owner: ws/render.
 */
export function createScene(
  ctx: EngineContext,
  stats: Stats,
  camera: Camera,
  createView: () => GlobalsView,
) {
  const { device } = ctx;
  const geometry = createGeometry(device);
  const culler = createCuller(ctx, geometry);
  const list = culler.createDrawList("main view", { maxViews: 1 });
  const rejected = createRejectedReadback(device, (count) => (stats.culled = count));
  const view = mat4();
  const proj = mat4();
  const viewProj = mat4();
  let aspect = 1;

  const texture: GPUTextureBindingLayout = {};
  const screenLayout = device.createBindGroupLayout({
    label: "screen inputs",
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture },
      ...probeLayoutEntries(GPUShaderStage.FRAGMENT),
    ],
  });
  const array: GPUTextureBindingLayout = { viewDimension: "2d-array" };
  const materialLayout = device.createBindGroupLayout({
    label: "material textures",
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: array },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: array },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const materialSampler = device.createSampler({
    addressModeU: "repeat",
    addressModeV: "repeat",
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
    maxAnisotropy: 8,
  });
  const materialGroupOf = ({ albedo, surface }: MaterialTextures): GPUBindGroup =>
    device.createBindGroup({
      label: "material textures",
      layout: materialLayout,
      entries: [
        { binding: 0, resource: albedo.createView({ dimension: "2d-array" }) },
        { binding: 1, resource: surface.createView({ dimension: "2d-array" }) },
        { binding: 2, resource: materialSampler },
      ],
    });
  // Stand-ins until setMaterialTextures: white, mid height, flat normal.
  const blank = (format: GPUTextureFormat, texel: number[]): GPUTexture => {
    const made = device.createTexture({
      label: "blank material",
      format,
      size: [1, 1, 1],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture({ texture: made }, new Uint8Array(texel), {}, [1, 1]);
    return made;
  };
  const blanks: MaterialTextures = {
    albedo: blank("rgba8unorm-srgb", [255, 255, 255, 128]),
    surface: blank("rgba8unorm", [128, 128, 255, 255]),
  };
  let materialGroup = materialGroupOf(blanks);
  // The prepass has nothing in group 2, but the textures sit in group 3 for both passes.
  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const createPipeline = (
    label: string,
    code: string,
    groups: GPUBindGroupLayout[],
    targets: GPUTextureFormat[],
    depth: { write: boolean; compare: GPUCompareFunction },
    capture = false,
  ): GPURenderPipeline => {
    const module = device.createShaderModule({
      label,
      code: ctx.common + vertexShader + surfaceShader + code,
    });
    return device.createRenderPipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
      vertex: { module },
      fragment: {
        module,
        targets: targets.map((format) => ({ format })),
        ...(capture && { constants: { capture: 1 } }),
      },
      // Cube faces are mirror images, see faceViewProj.
      primitive: { cullMode: "back", frontFace: capture ? "cw" : "ccw" },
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
    [ctx.globalsLayout, culler.drawLayout, noneLayout, materialLayout],
    ["rgba16float", "rg16float"],
    { write: true, compare: "greater" },
  );
  const lit = brdfShader + probeLookup + shader;
  const litGroups = [ctx.globalsLayout, culler.drawLayout, screenLayout, materialLayout];
  const opaque = createPipeline("opaque", lit, litGroups, ["rgba16float"], {
    write: false,
    compare: "equal",
  });
  // The same shading for probe faces, which have their own depth and no prepass.
  const captured = createPipeline(
    "probe capture",
    lit,
    litGroups,
    ["rgba16float"],
    { write: true, compare: "greater" },
    true,
  );

  const draw = (pass: GPURenderPassEncoder): void => {
    list.draw(pass);
    stats.drawCalls++;
  };

  const screenGroupOf = (occlusion: GPUTextureView, reflections: GPUTextureView): GPUBindGroup =>
    device.createBindGroup({
      label: "screen inputs",
      layout: screenLayout,
      entries: [
        { binding: 0, resource: occlusion },
        { binding: 1, resource: reflections },
        ...probes.entries,
      ],
    });
  const probes = createProbes(ctx, {
    createView,
    createDrawList: culler.createDrawList,
    screenGroup: screenGroupOf,
    draw(pass, faceList) {
      pass.setPipeline(captured);
      pass.setBindGroup(3, materialGroup);
      faceList.draw(pass);
      stats.drawCalls++;
    },
  });

  // Views, descriptors and bind groups that depend on the targets.
  let prepassDesc: GPURenderPassDescriptor;
  let opaqueDesc: GPURenderPassDescriptor;
  let screenViews: [GPUTextureView, GPUTextureView];
  let screenGroup: GPUBindGroup;
  let held = false;
  let boundProbes = -1; // the probes version in screenGroup

  const feature: Feature = {
    name: "scene",
    resize(targets) {
      aspect = targets.width / targets.height;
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
      screenViews = [targets.occlusion.createView(), targets.reflections.createView()];
      boundProbes = -1;
    },
    passes: {
      // The first slot: every later one sees this frame's matrices.
      simulate(frame) {
        geometry.update();
        // Without the sub-pixel jitter, which cluster spheres are far too coarse to notice.
        lookAt(view, camera.position, camera.target, camera.roll);
        multiply(viewProj, perspective(proj, camera.fov, aspect, camera.near), view);
        const required = BatchFlag.visible | BatchFlag.opaque;
        list.setView(0, viewProj, camera.position, required, 0, true);
        list.record(frame.encoder, 1, frame.timestamps("cull"));
        rejected.record(frame.encoder, list);
      },
      prepass(frame) {
        // After the shadow slot, so that captures see this frame's shadows.
        if (!held) probes.record(frame, camera.position);
        Object.assign(prepassDesc, frame.timestamps("prepass"));
        const pass = frame.encoder.beginRenderPass(prepassDesc);
        pass.setPipeline(prepass);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(2, none);
        pass.setBindGroup(3, materialGroup);
        draw(pass);
        pass.end();
      },
      opaque(frame) {
        if (boundProbes !== probes.version) {
          boundProbes = probes.version;
          screenGroup = screenGroupOf(...screenViews);
        }
        Object.assign(opaqueDesc, frame.timestamps("opaque"));
        const pass = frame.encoder.beginRenderPass(opaqueDesc);
        pass.setPipeline(opaque);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(2, screenGroup);
        pass.setBindGroup(3, materialGroup);
        draw(pass);
        pass.end();
      },
    },
    destroy() {
      list.destroy();
      probes.destroy();
      rejected.destroy();
      geometry.destroy();
      blanks.albedo.destroy();
      blanks.surface.destroy();
    },
  };

  return {
    feature,
    setMaterialTextures(textures: MaterialTextures): void {
      materialGroup = materialGroupOf(textures);
      probes.restart();
    },
    setReflectionProbes: probes.set,
    /** No captures while the light in the scene is not final. */
    holdProbes(hold: boolean): void {
      held = hold;
    },
    addMesh: geometry.addMesh,
    addMaterial(material: Material): MaterialId {
      probes.restart();
      return geometry.addMaterial(material);
    },
    createTransforms: geometry.createTransforms,
    addBatch(desc: BatchDesc): Batch {
      probes.restart();
      return geometry.addBatch(desc);
    },
    // For probe and shadow passes: their own lists over the same pieces.
    createDrawList: culler.createDrawList,
    drawLayout: culler.drawLayout,
    geometry,
  };
}
