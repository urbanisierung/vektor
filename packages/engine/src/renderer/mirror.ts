/** A polished floor's planar reflection: the scene once more through the camera's mirror image. */
import { type Camera, type EngineContext, type Frame, type Targets, type Tier } from "../api";
import { lookAt, mat4, type Mat4 } from "../math";
import { type DrawList } from "./cull";
import { BatchFlag } from "./geometry";
import { type GlobalsView } from "./globals";
import blurShader from "./mirror_blur.wgsl?raw";
import { mirrorMatrix, type Sight } from "./sight";

/** Internal resolution divided by the mirror's. 0: none. */
export const MIRROR_SCALE: Record<Tier, number> = {
  phone: 0,
  low: 0,
  medium: 3,
  high: 2,
  ultra: 2,
};
export const FORMAT: GPUTextureFormat = "rgba16float";
/** A mirror image winds the other way. */
export const FRONT: GPUFrontFace = "cw";
/** Of what shades over the depth pass. */
export const OVER: GPUDepthStencilState = {
  format: "depth32float",
  depthWriteEnabled: false,
  depthCompare: "equal",
};
const LEVELS = 6;
/** The floor itself and what lies flat on it stay out, metres. */
const LIFT = 0.002;
/** Background: the ambient light, this far away. */
const FAR = 30;

/**
 * Moves the near plane of `m` (reversed infinite depth) onto the plane y = height, so that nothing
 * below it is drawn. `rise` is the most a ray of the view climbs per metre of view distance.
 */
export function clipBelow(m: Mat4, height: number, rise: number): Mat4 {
  // Depth is w - a * (y - height): 1 on the plane and, with this a, never below 0 above it.
  const a = 1 / Math.max(rise, 1e-3);
  for (let c = 0; c < 4; c++) m[c * 4 + 2] = m[c * 4 + 3]!;
  m[6]! -= a;
  m[14]! += a * height;
  return m;
}

/** The steepest climb per metre of view distance of any ray after the floor has turned it upwards. */
export function steepest(view: ArrayLike<number>, fov: number, aspect: number): number {
  const up = Math.tan(fov / 2);
  // Rows of the view matrix: right, up, backwards; their y is at 4, 5, 6.
  return view[6]! + up * (Math.abs(view[5]!) + aspect * Math.abs(view[4]!));
}

export interface MirrorHost {
  createView(): GlobalsView;
  createDrawList(label: string, options: { maxViews: number }): DrawList;
  /** Whether the list's cut pieces are to be drawn too. */
  cuts(): boolean;
  /** Layouts of groups 1 to 3 of the shading. */
  layouts: readonly GPUBindGroupLayout[];
  /** With the vertex stage, for a depth pass and then the shading where the depth is equal. */
  code: string;
  /** Sets groups 2 and 3. */
  bind(pass: GPURenderPassEncoder): void;
  /** Culls the pictures for this view, before the pass. */
  pictures(frame: Frame, viewProj: ArrayLike<number>, eye: ArrayLike<number>, rooms: number): void;
  /** Pictures and beams, over the finished image. */
  finish(pass: GPURenderPassEncoder, globals: GPUBindGroup): void;
  /** The camera's jittered view_proj, as of this frame. */
  viewProj: ArrayLike<number>;
}

export function createMirror(ctx: EngineContext, sight: Sight, camera: Camera, host: MirrorHost) {
  const { device } = ctx;
  const scale = MIRROR_SCALE[ctx.quality.tier];
  // What the shading binds while there is no mirror.
  const blank = device.createTexture({
    label: "blank mirror",
    format: FORMAT,
    size: [1, 1],
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
  const blankView = blank.createView();

  function createImage(targets: Targets, pipelines: ReturnType<typeof createPipelines>) {
    const width = Math.max(1, Math.ceil(targets.width / scale));
    const height = Math.max(1, Math.ceil(targets.height / scale));
    const levels = Math.min(LEVELS, Math.floor(Math.log2(Math.max(width, height))) + 1);
    const image = device.createTexture({
      label: "mirror",
      format: FORMAT,
      size: [width, height],
      mipLevelCount: levels,
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.STORAGE_BINDING,
    });
    const depth = device.createTexture({
      label: "mirror depth",
      format: "depth32float",
      size: [width, height],
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    const level = (baseMipLevel: number): GPUTextureView =>
      image.createView({ baseMipLevel, mipLevelCount: 1 });
    const clearValue = { r: 0, g: 0, b: 0, a: FAR };
    const desc: GPURenderPassDescriptor = {
      label: "mirror",
      colorAttachments: [{ view: level(0), clearValue, loadOp: "clear", storeOp: "store" }],
      depthStencilAttachment: {
        view: depth.createView(),
        depthClearValue: 0,
        depthLoadOp: "clear",
        depthStoreOp: "discard",
      },
    };
    const blurs = Array.from({ length: levels - 1 }, (_, i) =>
      device.createBindGroup({
        label: "mirror blur",
        layout: pipelines.blur.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: level(i) },
          { binding: 1, resource: level(i + 1) },
          { binding: 2, resource: pipelines.sampler },
        ],
      }),
    );
    return {
      width,
      height,
      view: image.createView(),
      desc,
      clearValue,
      blurs,
      destroy(): void {
        image.destroy();
        depth.destroy();
      },
    };
  }

  /** Made with the first mirror: a game without one pays nothing. */
  function createPipelines() {
    const module = device.createShaderModule({ label: "mirror", code: host.code });
    const layout = device.createPipelineLayout({
      bindGroupLayouts: [ctx.globalsLayout, ...host.layouts],
    });
    const pipeline = (label: string, shaded: boolean, cut = false): GPURenderPipeline =>
      device.createRenderPipeline({
        label,
        layout,
        vertex: { module, ...(cut && { constants: { from_end: 1 } }) },
        // The depth pass keeps a colour target it does not write: both share one render pass.
        fragment: {
          module,
          entryPoint: shaded ? "fs" : cut ? "fs_none_cut" : "fs_none",
          targets: [{ format: FORMAT, writeMask: shaded ? GPUColorWrite.ALL : 0 }],
        },
        primitive: { cullMode: cut ? "none" : "back", frontFace: FRONT },
        depthStencil: shaded
          ? OVER
          : { format: "depth32float", depthWriteEnabled: true, depthCompare: "greater" },
      });
    // Made with the first cut-out or scattered batch.
    let cut: { depth: GPURenderPipeline; shade: GPURenderPipeline } | undefined;
    return {
      cut: () =>
        (cut ??= {
          depth: pipeline("mirror depth cut", false, true),
          shade: pipeline("mirror cut", true, true),
        }),
      depth: pipeline("mirror depth", false),
      shade: pipeline("mirror", true),
      blur: device.createComputePipeline({
        label: "mirror blur",
        layout: "auto",
        compute: { module: device.createShaderModule({ label: "mirror blur", code: blurShader }) },
      }),
      sampler: device.createSampler({ magFilter: "linear", minFilter: "linear" }),
      list: host.createDrawList("mirror", { maxViews: 1 }),
      globals: host.createView(),
    };
  }

  let pipelines: ReturnType<typeof createPipelines> | undefined;
  let image: ReturnType<typeof createImage> | undefined;
  let targets: Targets | undefined;
  let version = 0;
  const viewProj = mat4();
  const view = mat4();
  const eye = new Float32Array(3);
  const blurDesc: GPUComputePassDescriptor = { label: "mirror blur" };

  const rebuild = (): void => {
    image?.destroy();
    image = undefined;
    version++;
    if (!sight.mirror || !scale || !targets) return;
    pipelines ??= createPipelines();
    image = createImage(targets, pipelines);
  };

  return {
    /** For the shading of the floor; bind it anew when `version` changes. */
    get view(): GPUTextureView {
      return image?.view ?? blankView;
    },
    get version(): number {
      return version;
    },
    blankView,
    resize(to: Targets): void {
      targets = to;
      if (image || sight.mirror) rebuild();
    },
    /** `cut`: something is cut out or scattered. */
    warm(cut: boolean): void {
      if (cut) pipelines?.cut();
    },
    /** After `sight.mirror` changed. */
    update(): void {
      if (!image !== !sight.mirror) rebuild();
    },
    /** After the shadow maps, before the opaque pass. Returns the draw calls made. */
    record(frame: Frame): number {
      const { mirror } = sight;
      if (!mirror || !sight.mirrored || !image || !pipelines) return 0;
      const { list, globals } = pipelines;
      const { width, height, desc, clearValue } = image;
      eye.set(camera.position);
      eye[1] = 2 * mirror.height - eye[1]!;
      mirrorMatrix(viewProj, host.viewProj, mirror.height);
      lookAt(view, camera.position, camera.target, camera.roll, camera.up);
      // A little more than needed, for the jitter.
      const rise = 1.02 * steepest(view, camera.fov, width / height) + 0.01;
      clipBelow(viewProj, mirror.height + LIFT, rise);
      globals.write(viewProj, eye, width, height);
      list.setView(0, viewProj, eye, BatchFlag.visible | BatchFlag.opaque, 0, true, sight.mirrored);
      list.record(frame.encoder, 1);
      host.pictures(frame, viewProj, eye, sight.mirrored);
      const { ambient } = ctx.environment;
      clearValue.r = ambient[0];
      clearValue.g = ambient[1];
      clearValue.b = ambient[2];
      Object.assign(desc, frame.timestamps("mirror"));
      const pass = frame.encoder.beginRenderPass(desc);
      pass.setBindGroup(0, globals.group);
      host.bind(pass);
      // Depth first: shading with every lamp is what costs.
      pass.setPipeline(pipelines.depth);
      list.draw(pass);
      pass.setPipeline(pipelines.shade);
      list.draw(pass);
      if (host.cuts()) {
        const cut = pipelines.cut();
        pass.setPipeline(cut.depth);
        list.drawCut(pass);
        pass.setPipeline(cut.shade);
        list.drawCut(pass);
      }
      host.finish(pass, globals.group);
      pass.end();

      Object.assign(blurDesc, frame.timestamps("mirror blur"));
      const blur = frame.encoder.beginComputePass(blurDesc);
      blur.setPipeline(pipelines.blur);
      for (let i = 0; i < image.blurs.length; i++) {
        blur.setBindGroup(0, image.blurs[i]!);
        blur.dispatchWorkgroups(
          Math.ceil(Math.max(1, width >> (i + 1)) / 8),
          Math.ceil(Math.max(1, height >> (i + 1)) / 8),
        );
      }
      blur.end();
      return 2;
    },
    destroy(): void {
      image?.destroy();
      pipelines?.list.destroy();
      pipelines?.globals.destroy();
      blank.destroy();
    },
  };
}
