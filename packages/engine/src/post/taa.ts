import type { EngineContext, Feature, Lens, Targets } from "../api";
import { computePipeline, screenPipeline, storage, texture } from "../screen/pipelines";
import resampleShader from "./resample.wgsl?raw";
import shader from "./taa.wgsl?raw";

/**
 * Writes `history`. `colors()` is the picture the later post passes read in frame `index`, at
 * `index & 1`: the accumulated output, or plain `hdr` with TAA off.
 */
export function createTaa(ctx: EngineContext, lens: Lens) {
  const { device, quality } = ctx;
  const enabled = quality.taa;
  const slots = [texture(), texture("depth"), texture(), texture(), storage("rgba16float")];
  const resolve = computePipeline(ctx, "taa", shader, slots);
  // Built with the first cut. Its layout is equal, so it takes the same groups.
  let anew: GPUComputePipeline | undefined;
  const resample = screenPipeline(ctx, "taa history", resampleShader, [texture()], {
    format: "rgba16float",
  });

  let textures: GPUTexture[] = [];
  let colors: [GPUTextureView, GPUTextureView];
  let groups: GPUBindGroup[] = [];
  let resampleGroups: GPUBindGroup[] = [];
  let copies: [GPUTexelCopyTextureInfo, GPUTexelCopyTextureInfo][] = [];
  let copySize: [number, number];
  let resampleDesc: GPURenderPassDescriptor | undefined;
  let dispatch: [number, number];

  const destroyTextures = (): void => textures.forEach((t) => t.destroy());

  const resize = (targets: Targets): void => {
    destroyTextures();
    textures = [];
    groups = [];
    resampleGroups = [];
    resampleDesc = undefined;
    copySize = [targets.width, targets.height];
    const history = { texture: targets.history };
    if (!enabled) {
      const hdr = targets.hdr.createView();
      colors = [hdr, hdr];
      copies = [
        [{ texture: targets.hdr }, history],
        [{ texture: targets.hdr }, history],
      ];
      return;
    }
    const size: [number, number] = [targets.outputWidth, targets.outputHeight];
    // At full scale the last result is in `history` already, so one texture does.
    const sameSize = size[0] === targets.width && size[1] === targets.height;
    textures = (sameSize ? [0] : [0, 1]).map((i) =>
      device.createTexture({
        label: `taa ${i}`,
        format: "rgba16float",
        size,
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.STORAGE_BINDING |
          GPUTextureUsage.COPY_SRC,
      }),
    );
    const views = textures.map((t) => t.createView());
    colors = [views[0]!, views[1] ?? views[0]!];
    const previous = sameSize ? targets.history.createView() : undefined;
    const hdr = targets.hdr.createView();
    const depth = targets.depth.createView();
    const velocity = targets.velocity.createView();
    groups = [0, 1].map((i) =>
      resolve.bind(hdr, depth, velocity, previous ?? colors[1 - i]!, colors[i]!),
    );
    dispatch = [Math.ceil(size[0] / 8), Math.ceil(size[1] / 8)];
    if (sameSize) {
      copies = [
        [{ texture: textures[0]! }, history],
        [{ texture: textures[0]! }, history],
      ];
    } else {
      copies = [];
      resampleGroups = colors.map((view) => resample.bind(view));
      resampleDesc = {
        label: "taa history",
        colorAttachments: [
          { view: targets.history.createView(), loadOp: "clear", storeOp: "store" },
        ],
      };
    }
  };

  const cut = (): GPUComputePipeline =>
    computePipeline(ctx, "taa cut", shader, slots, { cut: 1 }).pipeline;
  const desc: GPUComputePassDescriptor = { label: "taa" };
  const feature: Feature = {
    name: "taa",
    prepare() {
      if (enabled) anew ??= cut();
    },
    resize,
    passes: {
      post(frame) {
        const i = frame.index & 1;
        if (enabled) {
          Object.assign(desc, frame.timestamps("taa"));
          const pass = frame.encoder.beginComputePass(desc);
          if (lens.cut) anew ??= cut();
          pass.setPipeline(lens.cut ? anew! : resolve.pipeline);
          pass.setBindGroup(0, frame.globals);
          pass.setBindGroup(1, groups[i]);
          pass.dispatchWorkgroups(dispatch[0], dispatch[1]);
          pass.end();
        }
        const copy = copies[i];
        if (copy) frame.encoder.copyTextureToTexture(copy[0], copy[1], copySize);
        else if (resampleDesc) {
          const pass = frame.encoder.beginRenderPass(resampleDesc);
          pass.setPipeline(resample.pipeline);
          pass.setBindGroup(0, frame.globals);
          pass.setBindGroup(1, resampleGroups[i]);
          pass.draw(3);
          pass.end();
        }
      },
    },
    destroy: destroyTextures,
  };
  return { feature, colors: () => colors };
}
