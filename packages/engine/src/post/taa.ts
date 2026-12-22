import type { EngineContext, Feature, Targets } from "../api";
import { computePipeline, screenPipeline, storage, texture } from "../screen/pipelines";
import resampleShader from "./resample.wgsl?raw";
import { outputSize } from "./sizes";
import shader from "./taa.wgsl?raw";

/**
 * Writes `history`. `colors()` is the picture the later post passes read in frame `index`, at
 * `index & 1`: the accumulated output, or plain `hdr` with TAA off.
 */
export function createTaa(ctx: EngineContext) {
  const { device, quality } = ctx;
  const enabled = quality.taa;
  const resolve = computePipeline(ctx, "taa", shader, [
    texture(),
    texture("depth"),
    texture(),
    texture(),
    storage("rgba16float"),
  ]);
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
    const size = outputSize(targets.width, targets.height, quality.renderScale);
    textures = [0, 1].map((i) =>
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
    const [a, b] = textures as [GPUTexture, GPUTexture];
    colors = [a.createView(), b.createView()];
    const hdr = targets.hdr.createView();
    const depth = targets.depth.createView();
    const velocity = targets.velocity.createView();
    groups = [0, 1].map((i) =>
      resolve.bind(
        hdr,
        depth,
        velocity,
        colors[1 - i] as GPUTextureView,
        colors[i] as GPUTextureView,
      ),
    );
    dispatch = [Math.ceil(size[0] / 8), Math.ceil(size[1] / 8)];
    if (size[0] === targets.width && size[1] === targets.height) {
      copies = [
        [{ texture: a }, history],
        [{ texture: b }, history],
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

  const desc: GPUComputePassDescriptor = { label: "taa" };
  const feature: Feature = {
    name: "taa",
    resize,
    passes: {
      post(frame) {
        const i = frame.index & 1;
        if (enabled) {
          Object.assign(desc, frame.timestamps("taa"));
          const pass = frame.encoder.beginComputePass(desc);
          pass.setPipeline(resolve.pipeline);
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
