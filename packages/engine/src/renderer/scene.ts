import {
  type Camera,
  type EngineContext,
  type Feature,
  type Material,
  type MaterialId,
  type BatchDesc,
  type Batch,
  type Frame,
  type MaterialTextures,
  type MeshData,
  type MeshId,
  type Mirror,
  type Stats,
  type Transforms,
} from "../api";
import { lookAt, mat4, multiply, perspective } from "../math";
import brdfShader from "./brdf.wgsl?raw";
import { createCuller, createRejectedReadback } from "./cull";
import { BatchFlag, createGeometry } from "./geometry";
import glassShader from "./glass.wgsl?raw";
import { type GlobalsView } from "./globals";
import { createMirror } from "./mirror";
import mirrorShader from "./mirror.wgsl?raw";
import mirrorLookup from "./mirror_lookup.wgsl?raw";
import { createPictures, ENTRY, SURFACE } from "./pictures";
import pictureShader from "./pictures.wgsl?raw";
import pictureFragment from "./picture_fragment.wgsl?raw";
import { createPyramid, isCameraCut } from "./hiz";
import shader from "./opaque.wgsl?raw";
import prepassShader from "./prepass.wgsl?raw";
import { createProbes, probeLayoutEntries, probeLookup } from "./probes";
import { type Sky } from "./sky";
import { type Sight } from "./sight";
import surfaceShader from "./surface.wgsl?raw";
import vertexShader from "./vertex.wgsl?raw";

const keep = (attachment: GPURenderPassColorAttachment): GPURenderPassColorAttachment => ({
  ...attachment,
  loadOp: "load",
});

const cleared = (target: GPUTexture): GPURenderPassColorAttachment => ({
  view: target.createView(),
  loadOp: "clear",
  storeOp: "store",
});

/**
 * The geometry, the prepass, the opaque pass and the glass. The main view is culled on the GPU in two
 * phases (cull.ts); the prepass and the opaque pass each draw both lists, one indirect draw per list.
 * Owner: ws/render.
 */
export function createScene(
  ctx: EngineContext,
  stats: Stats,
  camera: Camera,
  globals: { createView: () => GlobalsView; viewProj: ArrayLike<number> },
  sight: Sight,
  /** Draws the beams into the mirror's pass. */
  mirrorBeams: (pass: GPURenderPassEncoder, globals: GPUBindGroup) => void,
  sky: Sky,
  /** Counts up when light that probes see has changed. */
  lightVersion: () => number,
  picturePages?: number,
) {
  const { createView } = globals;
  const { device } = ctx;
  const geometry = createGeometry(device);
  const culler = createCuller(ctx, geometry);
  const pyramid = createPyramid(ctx);
  const list = culler.createOccludedList("main view", pyramid);
  const glassList = culler.createDrawList("glass", { maxViews: 1 });
  const rejected = createRejectedReadback(device, (count) => (stats.culled = count));
  const view = mat4();
  const proj = mat4();
  const viewProj = mat4();
  const previousViewProj = mat4();
  const eye = new Float32Array(3);
  const forward = new Float32Array(3);
  const previousForward = new Float32Array(3);
  let size = [1, 1];
  let history = false; // the pyramid holds last frame's depth

  const texture: GPUTextureBindingLayout = {};
  const screenLayout = device.createBindGroupLayout({
    label: "screen inputs",
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture },
      ...probeLayoutEntries(GPUShaderStage.FRAGMENT),
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture },
    ],
  });
  const array: GPUTextureBindingLayout = { viewDimension: "2d-array" };
  const materialLayoutEntries: GPUBindGroupLayoutEntry[] = [
    { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: array },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: array },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
  ];
  const materialLayout = device.createBindGroupLayout({
    label: "material textures",
    entries: materialLayoutEntries,
  });
  const materialSampler = device.createSampler({
    addressModeU: "repeat",
    addressModeV: "repeat",
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
    maxAnisotropy: 8,
  });
  const materialEntriesOf = ({ albedo, surface }: MaterialTextures): GPUBindGroupEntry[] => [
    { binding: 0, resource: albedo.createView({ dimension: "2d-array" }) },
    { binding: 1, resource: surface.createView({ dimension: "2d-array" }) },
    { binding: 2, resource: materialSampler },
  ];
  const materialGroupOf = (textures: MaterialTextures): GPUBindGroup =>
    device.createBindGroup({
      label: "material textures",
      layout: materialLayout,
      entries: materialEntriesOf(textures),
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
    blend?: GPUBlendState,
  ): GPURenderPipeline => {
    const module = device.createShaderModule({
      label,
      code: ctx.common + vertexShader + code,
    });
    return device.createRenderPipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
      vertex: { module },
      fragment: {
        module,
        targets: targets.map((format) => ({ format, ...(blend && { blend }) })),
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
    surfaceShader + prepassShader,
    [ctx.globalsLayout, culler.drawLayout, noneLayout, materialLayout],
    ["rgba16float", "rg16float"],
    { write: true, compare: "greater" },
  );
  const shading = brdfShader + probeLookup + mirrorLookup;
  const lit = surfaceShader + shading + shader;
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

  const pictures = createPictures(
    ctx,
    {
      materialLayout: materialLayoutEntries,
      materialEntries: materialEntriesOf,
      createPipeline: (drawLayout, pageLayout) =>
        createPipeline(
          "pictures",
          surfaceShader.replace(SURFACE, "fn plain_surface(") +
            pictureShader +
            shading +
            shader.replace(ENTRY, "fn shade(in: Varying) -> vec4f") +
            pictureFragment,
          [ctx.globalsLayout, drawLayout, screenLayout, pageLayout],
          ["rgba16float"],
          { write: false, compare: "equal" },
          false,
          {
            color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" },
            alpha: { srcFactor: "zero", dstFactor: "one" },
          },
        ),
    },
    picturePages,
  );
  pictures.setTextures(blanks);

  const glassLayout = device.createBindGroupLayout({
    label: "glass inputs",
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "3d" } },
      ...probeLayoutEntries(GPUShaderStage.FRAGMENT),
    ],
  });
  const glassModule = device.createShaderModule({
    label: "glass",
    code: ctx.common + vertexShader + brdfShader + probeLookup + glassShader,
  });
  const over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha" };
  const glass = device.createRenderPipeline({
    label: "glass",
    layout: device.createPipelineLayout({
      bindGroupLayouts: [ctx.globalsLayout, culler.drawLayout, glassLayout],
    }),
    vertex: { module: glassModule },
    fragment: {
      module: glassModule,
      targets: [{ format: "rgba16float", blend: { color: over, alpha: over } }],
    },
    primitive: { cullMode: "back" },
    depthStencil: {
      format: "depth32float",
      depthWriteEnabled: false,
      depthCompare: "greater-equal",
    },
  });

  const screenGroupOf = (
    occlusion: GPUTextureView,
    reflections: GPUTextureView,
    mirrored: GPUTextureView,
  ): GPUBindGroup =>
    device.createBindGroup({
      label: "screen inputs",
      layout: screenLayout,
      entries: [
        { binding: 0, resource: occlusion },
        { binding: 1, resource: reflections },
        ...probes.entries,
        { binding: 5, resource: mirrored },
      ],
    });
  const probes = createProbes(ctx, {
    createView,
    createDrawList: culler.createDrawList,
    screenGroup: (occlusion, reflections) => screenGroupOf(occlusion, reflections, occlusion),
    draw(pass, faceList) {
      pass.setPipeline(captured);
      pass.setBindGroup(3, materialGroup);
      faceList.draw(pass);
      stats.drawCalls++;
      sky.drawFace(pass);
    },
  });

  const mirrorLayout = device.createBindGroupLayout({
    label: "mirror inputs",
    entries: probeLayoutEntries(GPUShaderStage.FRAGMENT),
  });
  let mirrorGroup: GPUBindGroup;
  let mirrorProbes = -1; // the probes version in mirrorGroup
  const mirror = createMirror(ctx, sight, camera, {
    createView,
    createDrawList: culler.createDrawList,
    layouts: [culler.drawLayout, mirrorLayout, materialLayout],
    code: ctx.common + vertexShader + surfaceShader + brdfShader + probeLookup + mirrorShader,
    viewProj: globals.viewProj,
    bind(pass) {
      if (mirrorProbes !== probes.version) {
        mirrorProbes = probes.version;
        mirrorGroup = device.createBindGroup({
          label: "mirror inputs",
          layout: mirrorLayout,
          entries: probes.entries,
        });
      }
      pass.setBindGroup(2, mirrorGroup);
      pass.setBindGroup(3, materialGroup);
    },
    finish: mirrorBeams,
  });

  // Views, descriptors and bind groups that depend on the targets.
  let prepassDesc: GPURenderPassDescriptor;
  let lateDesc: GPURenderPassDescriptor;
  let opaqueDesc: GPURenderPassDescriptor;
  let glassDesc: GPURenderPassDescriptor;
  let fogView: GPUTextureView;
  let glassGroup: GPUBindGroup;
  let glassProbes = -1; // the probes version in glassGroup
  const drawPrepass = (
    frame: Frame,
    desc: GPURenderPassDescriptor,
    label: string,
    phase: (pass: GPURenderPassEncoder) => void,
  ): void => {
    Object.assign(desc, frame.timestamps(label));
    const pass = frame.encoder.beginRenderPass(desc);
    pass.setPipeline(prepass);
    pass.setBindGroup(0, frame.globals);
    pass.setBindGroup(2, none);
    pass.setBindGroup(3, materialGroup);
    phase(pass);
    stats.drawCalls++;
    pass.end();
  };
  let screenViews: [GPUTextureView, GPUTextureView];
  let screenGroup: GPUBindGroup;
  let texturesVersion = 0;
  let held = false;
  let seenLight = 0;
  let boundProbes = -1; // the probes version in screenGroup
  let boundMirror = -1; // the mirror's

  const feature: Feature = {
    name: "scene",
    resize(targets) {
      size = [targets.width, targets.height];
      history = false;
      pyramid.resize(targets.depth);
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
      lateDesc = {
        label: "prepass late",
        colorAttachments: [...prepassDesc.colorAttachments].map((a) => keep(a!)),
        depthStencilAttachment: { view: depth, depthLoadOp: "load", depthStoreOp: "store" },
      };
      glassDesc = {
        label: "glass",
        colorAttachments: [{ view: targets.hdr.createView(), loadOp: "load", storeOp: "store" }],
        depthStencilAttachment: { view: depth, depthReadOnly: true },
      };
      fogView = targets.fog.createView();
      glassProbes = -1;
      opaqueDesc = {
        label: "opaque",
        colorAttachments: [cleared(targets.hdr)],
        depthStencilAttachment: { view: depth, depthLoadOp: "load", depthStoreOp: "store" },
      };
      screenViews = [targets.occlusion.createView(), targets.reflections.createView()];
      boundProbes = -1;
      mirror.resize(targets);
    },
    passes: {
      // The first slot: every later one sees this frame's matrices.
      simulate(frame) {
        geometry.update();
        // Without the sub-pixel jitter, which cluster spheres are far too coarse to notice.
        const [width, height] = size as [number, number];
        lookAt(view, camera.position, camera.target, camera.roll);
        multiply(viewProj, perspective(proj, camera.fov, width / height, camera.near), view);
        // The view matrix's third row points backwards.
        for (let i = 0; i < 3; i++) forward[i] = -view[i * 4 + 2]!;
        if (history && isCameraCut(eye, previousForward, camera.position, forward)) history = false;
        const required = BatchFlag.visible | BatchFlag.opaque;
        list.setView(
          viewProj,
          previousViewProj,
          camera.position,
          required,
          width,
          height,
          history,
          sight.seen,
        );
        list.recordEarly(frame.encoder, frame.timestamps("cull"));
        pictures.prepare(frame, viewProj, camera.position, sight.seen);
        previousViewProj.set(viewProj);
        previousForward.set(forward);
        eye.set(camera.position);
        history = true;
        if (geometry.glazed) {
          const wanted = BatchFlag.visible | BatchFlag.transparent;
          glassList.setView(0, viewProj, camera.position, wanted, 0, true, sight.seen);
          glassList.record(frame.encoder, 1, frame.timestamps("cull glass"));
        }
      },
      prepass(frame) {
        // After the shadow slot, so that captures see this frame's shadows.
        if (seenLight !== lightVersion()) {
          seenLight = lightVersion();
          probes.restart();
        }
        if (!held) probes.record(frame, camera.position);
        drawPrepass(frame, prepassDesc, "prepass", list.drawEarly);
        pyramid.record(frame.encoder, frame.timestamps("pyramid"));
        list.recordLate(frame.encoder, frame.timestamps("cull late"));
        rejected.record(frame.encoder, list);
        drawPrepass(frame, lateDesc, "prepass late", list.drawLate);
        // Again with everything in it, for the next frame.
        pyramid.record(frame.encoder, frame.timestamps("pyramid late"));
      },
      screen(frame) {
        stats.drawCalls += mirror.record(frame);
      },
      opaque(frame) {
        if (boundProbes !== probes.version || boundMirror !== mirror.version) {
          boundProbes = probes.version;
          boundMirror = mirror.version;
          screenGroup = screenGroupOf(...screenViews, mirror.view);
        }
        Object.assign(opaqueDesc, frame.timestamps("opaque"));
        const pass = frame.encoder.beginRenderPass(opaqueDesc);
        pass.setPipeline(opaque);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(2, screenGroup);
        pass.setBindGroup(3, materialGroup);
        list.drawEarly(pass);
        list.drawLate(pass);
        stats.drawCalls += 2 + pictures.draw(pass);
        pass.end();
      },
      // Before the particles, which are features further down the list.
      transparent(frame) {
        if (!geometry.glazed) return;
        if (glassProbes !== probes.version) {
          glassProbes = probes.version;
          glassGroup = device.createBindGroup({
            label: "glass inputs",
            layout: glassLayout,
            entries: [{ binding: 0, resource: fogView }, ...probes.entries],
          });
        }
        Object.assign(glassDesc, frame.timestamps("glass"));
        const pass = frame.encoder.beginRenderPass(glassDesc);
        pass.setPipeline(glass);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(2, glassGroup);
        glassList.draw(pass);
        stats.drawCalls++;
        pass.end();
      },
    },
    destroy() {
      list.destroy();
      glassList.destroy();
      pyramid.destroy();
      probes.destroy();
      mirror.destroy();
      rejected.destroy();
      pictures.destroy();
      geometry.destroy();
      blanks.albedo.destroy();
      blanks.surface.destroy();
    },
  };

  return {
    feature,
    setMaterialTextures(textures: MaterialTextures): void {
      texturesVersion++;
      materialGroup = materialGroupOf(textures);
      pictures.setTextures(textures);
      probes.restart();
    },
    setReflectionProbes: probes.set,
    /** Where a probe is captured this frame, if any. */
    upcomingProbe: () => probes.upcoming(camera.position),
    setMirror(wanted: Mirror | null): void {
      sight.mirror = wanted;
      mirror.update();
    },
    /** No captures while the light in the scene is not final. */
    holdProbes(hold: boolean): void {
      held = hold;
    },
    addMesh(data: MeshData): MeshId {
      const id = geometry.addMesh(data);
      pictures.addMesh(id, data);
      return id;
    },
    addMaterial(material: Material): MaterialId {
      probes.restart();
      const id = geometry.addMaterial(pictures.plain(material));
      pictures.addMaterial(id, material);
      return id;
    },
    createPicture: pictures.create,
    setPicture: pictures.setPicture,
    createTransforms: (capacity: number): Transforms =>
      pictures.track(geometry.createTransforms(capacity), capacity),
    addBatch(desc: BatchDesc): Batch {
      probes.restart();
      return pictures.addBatch(desc, geometry.addBatch(desc));
    },
    // For probe and shadow passes: their own lists over the same pieces.
    createDrawList: culler.createDrawList,
    drawLayout: culler.drawLayout,
    /** Group 3 of pipelines built on surface.wgsl. */
    materialLayout,
    get materialGroup(): GPUBindGroup {
      return materialGroup;
    },
    /** Counts up when the static scene looks different. */
    get pictureVersion(): number {
      return geometry.staticVersion + texturesVersion;
    },
    geometry,
  };
}
