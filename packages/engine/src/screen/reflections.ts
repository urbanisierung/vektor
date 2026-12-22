import type { EngineContext, Feature } from "../api";
import type { HiZ } from "./hiz";
import { computePipeline, storage, texture } from "./pipelines";
import spatialShader from "./reflections.spatial.wgsl?raw";
import temporalShader from "./reflections.temporal.wgsl?raw";
import traceShader from "./reflections.trace.wgsl?raw";
import shared from "./reflections.wgsl?raw";
import { halfSize } from "./sizes";
import view from "./view.wgsl?raw";

/** Half-res stochastic screen-space reflections into `targets.reflections`, reading `hiz`. */
export function createReflections(ctx: EngineContext, hiz: HiZ): Feature {
  const { device } = ctx;
  const code = view + shared;
  const animate = { ANIMATE: ctx.quality.taa ? 1 : 0 };
  const raw = texture("unfilterable-float");
  const color = storage("rgba16float");
  const trace = computePipeline(
    ctx,
    "reflections trace",
    code + traceShader,
    [texture("depth"), texture(), texture(), texture(), raw, storage("rg32uint"), color, color],
    animate,
  );
  const spatial = computePipeline(
    ctx,
    "reflections spatial",
    code + spatialShader,
    [texture("uint"), texture(), texture(), color, storage("r32float")],
    animate,
  );
  const temporal = computePipeline(ctx, "reflections temporal", code + temporalShader, [
    texture("uint"),
    texture(),
    texture(),
    raw,
    texture(),
    raw,
    color,
    storage("r32float"),
  ]);
  const desc: GPUComputePassDescriptor = { label: "reflections" };
  let owned: GPUTexture[] = [];
  let traceGroup: GPUBindGroup;
  let spatialGroup: GPUBindGroup;
  let temporalGroups: GPUBindGroup[];
  let result: GPUTexelCopyTextureInfo;
  let target: GPUTexelCopyTextureInfo;
  let copySize: [number, number];
  let workgroups: [number, number];
  const destroy = (): void => owned.forEach((t) => t.destroy());

  return {
    name: "reflections",
    resize(targets) {
      destroy();
      owned = [];
      const size = halfSize(targets.width, targets.height);
      const make = (label: string, format: GPUTextureFormat): GPUTexture => {
        const made = device.createTexture({
          label: `reflections ${label}`,
          format,
          size,
          usage:
            GPUTextureUsage.TEXTURE_BINDING |
            GPUTextureUsage.STORAGE_BINDING |
            GPUTextureUsage.COPY_SRC,
        });
        owned.push(made);
        return made;
      };
      const surface = make("surface", "rg32uint").createView();
      const rays = make("radiance", "rgba16float");
      result = { texture: rays };
      const radiance = rays.createView();
      const ray = make("ray", "rgba16float").createView();
      const filtered = make("filtered", "rgba16float").createView();
      const hit = make("hit distance", "r32float").createView();
      const distances = [0, 1].map(() => make("distance", "r32float").createView());
      const velocity = targets.velocity.createView();
      const out = targets.reflections.createView();
      traceGroup = trace.bind(
        targets.depth.createView(),
        targets.normal.createView(),
        velocity,
        targets.history.createView(),
        hiz.view(),
        surface,
        radiance,
        ray,
      );
      spatialGroup = spatial.bind(surface, radiance, ray, filtered, hit);
      temporalGroups = [0, 1].map((i) =>
        temporal.bind(
          surface,
          velocity,
          filtered,
          hit,
          out,
          distances[1 - i]!,
          // Its rays are used up by now.
          radiance,
          distances[i]!,
        ),
      );
      copySize = size;
      target = { texture: targets.reflections };
      workgroups = [Math.ceil(size[0] / 8), Math.ceil(size[1] / 8)];
    },
    passes: {
      screen(frame) {
        Object.assign(desc, frame.timestamps("reflections"));
        const pass = frame.encoder.beginComputePass(desc);
        pass.setBindGroup(0, frame.globals);
        pass.setPipeline(trace.pipeline);
        pass.setBindGroup(1, traceGroup);
        pass.dispatchWorkgroups(...workgroups);
        pass.setPipeline(spatial.pipeline);
        pass.setBindGroup(1, spatialGroup);
        pass.dispatchWorkgroups(...workgroups);
        pass.setPipeline(temporal.pipeline);
        pass.setBindGroup(1, temporalGroups[frame.index & 1]!);
        pass.dispatchWorkgroups(...workgroups);
        pass.end();
        // The target itself is the history.
        frame.encoder.copyTextureToTexture(result, target, copySize);
      },
    },
    destroy,
  };
}
