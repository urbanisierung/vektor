import type { EngineContext, Feature } from "../api";
import shader from "./hiz.wgsl?raw";
import { computePipeline, storage, texture } from "./pipelines";
import { halfSize, mipCount } from "./sizes";

const FROM_DEPTH = `
@group(1) @binding(0) var source: texture_depth_2d;
fn load(p: vec2u) -> f32 { return textureLoad(source, p, 0); }
`;
const FROM_MIP = `
@group(1) @binding(0) var source: texture_2d<f32>;
fn load(p: vec2u) -> f32 { return textureLoad(source, p, 0).r; }
`;

export interface HiZ {
  readonly feature: Feature;
  /** All mips; replaced on resize. */
  view(): GPUTextureView;
}

/** A depth pyramid from half internal resolution down, for marching rays. */
export function createHiZ(ctx: EngineContext): HiZ {
  const { device } = ctx;
  const out = storage("r32float");
  const first = computePipeline(ctx, "hiz depth", FROM_DEPTH + shader, [texture("depth"), out]);
  const reduce = computePipeline(ctx, "hiz reduce", FROM_MIP + shader, [
    texture("unfilterable-float"),
    out,
  ]);
  const desc: GPUComputePassDescriptor = { label: "hiz" };
  let pyramid: GPUTexture | undefined;
  let all: GPUTextureView;
  let groups: GPUBindGroup[] = [];
  let sizes: [number, number][] = [];

  const feature: Feature = {
    name: "hiz",
    resize(targets) {
      pyramid?.destroy();
      let size = halfSize(targets.width, targets.height);
      const mips = mipCount(...size);
      pyramid = device.createTexture({
        label: "hiz",
        format: "r32float",
        size,
        mipLevelCount: mips,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
      });
      all = pyramid.createView();
      const views = Array.from({ length: mips }, (_, baseMipLevel) =>
        pyramid!.createView({ baseMipLevel, mipLevelCount: 1 }),
      );
      sizes = [];
      groups = views.map((view, i) => {
        sizes.push(size);
        // WebGPU mip sizes round down.
        size = [Math.max(1, size[0] >> 1), Math.max(1, size[1] >> 1)];
        return i === 0
          ? first.bind(targets.depth.createView(), view)
          : reduce.bind(views[i - 1]!, view);
      });
    },
    passes: {
      screen(frame) {
        Object.assign(desc, frame.timestamps("hiz"));
        const pass = frame.encoder.beginComputePass(desc);
        pass.setBindGroup(0, frame.globals);
        for (let i = 0; i < groups.length; i++) {
          const size = sizes[i]!;
          pass.setPipeline((i === 0 ? first : reduce).pipeline);
          pass.setBindGroup(1, groups[i]!);
          pass.dispatchWorkgroups(Math.ceil(size[0] / 8), Math.ceil(size[1] / 8));
        }
        pass.end();
      },
    },
    destroy: () => pyramid?.destroy(),
  };
  return { feature, view: () => all };
}
