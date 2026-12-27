/** The sun's shade over a whole land: a sweep over its heights, for what lies beyond the shadow maps. */
import { type EngineContext } from "../api";
import { type Ground } from "../outdoor/terrain";
import { Day, type Daylight } from "./daylight";
import { type Sky } from "./sky";
import shader from "./sunland.wgsl?raw";

/** Texels a side of the map. */
const SIDE = { phone: 640, low: 1024, medium: 1024, high: 1536, ultra: 2048 } as const;
const TOP_SIDE = { phone: 1024, low: 2048, medium: 2048, high: 2048, ultra: 2048 } as const;
const CALM_SIDE = 512;
/** The ground with what stands on it, and the ground. */
const HEIGHTS_FORMAT = "rg16float";
export const TOP_FORMAT = "depth16unorm";
/** Half the angle the sun covers, radians, as in daylight.wgsl. */
const RADIUS = 0.0055;
const LOWEST = 0.003;

const steep = (angle: number): number => Math.tan(Math.min(Math.max(angle, LOWEST), 1.55));

/** Tangents of the elevation of the sun's upper and lower limb. */
export function limbs(up: number): [dark: number, lit: number] {
  const elevation = Math.asin(Math.min(Math.max(up, -1), 1));
  return [steep(elevation + RADIUS), steep(elevation - RADIUS)];
}

export type SunLand = ReturnType<typeof createSunLand>;

export function createSunLand(
  ctx: EngineContext,
  daylight: Daylight,
  ground: Ground,
  sky: Pick<Sky, "coverLand">,
) {
  const { device } = ctx;
  const { data } = daylight;
  const side = ctx.quality.lean ? 448 : SIDE[ctx.quality.tier];
  const topSide = TOP_SIDE[ctx.quality.tier];
  const { min, spacing, side: samples } = ground.terrain;
  const extent = (samples - 1) * spacing;
  const { TEXTURE_BINDING, STORAGE_BINDING, RENDER_ATTACHMENT } = GPUTextureUsage;
  const map = device.createTexture({
    label: "land shade",
    format: "rgba16float",
    size: [side, side, 2],
    usage: TEXTURE_BINDING | STORAGE_BINDING,
  });
  const inner = (label: string, size: number): GPUTexture =>
    device.createTexture({
      label,
      format: "rgba16float",
      size: [size, size],
      usage: TEXTURE_BINDING | STORAGE_BINDING,
    });
  const stacked = device.createTexture({
    label: "land heights",
    format: HEIGHTS_FORMAT,
    size: [side, side],
    usage: TEXTURE_BINDING | RENDER_ATTACHMENT,
  });
  const calm = inner("land openness", CALM_SIDE);
  const layer = (baseArrayLayer: number): GPUTextureView =>
    map.createView({ dimension: "2d", baseArrayLayer, arrayLayerCount: 1 });
  const top = device.createTexture({
    label: "land from above",
    format: TOP_FORMAT,
    size: [topSide, topSide],
    usage: TEXTURE_BINDING | RENDER_ATTACHMENT,
  });
  const values = new Float32Array(16);
  values[0] = min[0] + extent / 2;
  values[1] = min[1] + extent / 2;
  values[4] = extent * Math.SQRT2;
  values[7] = spacing;
  values[8] = min[0];
  values[9] = min[1];
  values[12] = side;
  const params = device.createBuffer({
    label: "land shade",
    size: values.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const module = device.createShaderModule({ label: "land shade", code: shader });
  const job = (entryPoint: string, entries: [number, GPUBindingResource][]) => {
    const pipeline = device.createComputePipeline({
      label: `land ${entryPoint}`,
      layout: "auto",
      compute: { module, entryPoint },
    });
    const none = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [] });
    const group = device.createBindGroup({
      label: `land ${entryPoint}`,
      layout: pipeline.getBindGroupLayout(1),
      entries: entries.map(([binding, resource]) => ({ binding, resource })),
    });
    return (pass: GPUComputePassEncoder, x: number, y: number): void => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, none);
      pass.setBindGroup(1, group);
      pass.dispatchWorkgroups(x, y);
    };
  };
  const stacking = device.createRenderPipeline({
    label: "land stack",
    layout: "auto",
    vertex: { module, entryPoint: "vs_stack" },
    fragment: { module, entryPoint: "stack", targets: [{ format: HEIGHTS_FORMAT }] },
  });
  const stackGroups = [
    device.createBindGroup({ layout: stacking.getBindGroupLayout(0), entries: [] }),
    device.createBindGroup({
      label: "land stack",
      layout: stacking.getBindGroupLayout(1),
      entries: [
        { binding: 0, resource: { buffer: params } },
        { binding: 1, resource: ground.heights },
        { binding: 2, resource: top.createView() },
      ],
    }),
  ];
  const stackDesc: GPURenderPassDescriptor = {
    label: "land stack",
    colorAttachments: [{ view: stacked.createView(), loadOp: "clear", storeOp: "store" }],
  };
  const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const settle = job("settle", [
    [0, { buffer: params }],
    [1, ground.heights],
    [3, stacked.createView()],
    [4, sampler],
    [5, calm.createView()],
  ]);
  const finish = job("finish", [
    [4, sampler],
    [5, layer(1)],
    [6, calm.createView()],
    [7, sky.coverLand(min, extent)],
  ]);
  const sweep = job("sweep", [
    [0, { buffer: params }],
    [1, ground.heights],
    [3, stacked.createView()],
    [4, sampler],
    [5, layer(0)],
  ]);
  const desc: GPUComputePassDescriptor = { label: "land shade" };

  return {
    map: map.createView({ dimension: "2d-array" }),
    /** For the picture from above: what `rows` see goes here. */
    top: top.createView(),
    /** `SunView` rows that look straight down on everything between two heights. */
    rows(out: Float32Array, low: number, high: number): void {
      const range = high - low;
      const scale = 2 / extent;
      out.set([scale, 0, 0, -scale * values[0]!]);
      out.set([0, 0, -scale, scale * values[1]!], 4);
      out.set([0, 1 / range, 0, -low / range], 8);
      values[10] = low;
      values[11] = range;
    },
    /** `restack`: after a new picture from above; `clouds`: they look different. */
    record(
      encoder: GPUCommandEncoder,
      sun: ArrayLike<number>,
      restack: boolean,
      again: boolean,
      clouds: boolean,
      timestamps: { timestampWrites?: GPUComputePassTimestampWrites },
    ): void {
      if (restack || again) {
        const flat = Math.hypot(sun[0]!, sun[2]!);
        const length = Math.hypot(flat, sun[1]!) || 1;
        values[2] = flat > 1e-4 ? sun[0]! / flat : 1;
        values[3] = flat > 1e-4 ? sun[2]! / flat : 0;
        [values[5], values[6]] = limbs(sun[1]! / length);
      }
      device.queue.writeBuffer(params, 0, values);
      data.set(values.subarray(0, 4), Day.landCentre);
      data[Day.landSize] = values[4]!;
      if (restack) {
        const stack = encoder.beginRenderPass(stackDesc);
        stack.setPipeline(stacking);
        stack.setBindGroup(0, stackGroups[0]!);
        stack.setBindGroup(1, stackGroups[1]!);
        stack.draw(3);
        stack.end();
      }
      desc.timestampWrites = timestamps.timestampWrites;
      const pass = encoder.beginComputePass(desc);
      const groups = Math.ceil(side / 8);
      if (restack) {
        settle(pass, CALM_SIDE / 8, CALM_SIDE / 8);
      }
      if (restack || clouds) finish(pass, groups, groups);
      if (restack || again) sweep(pass, Math.ceil(side / 64), 1);
      pass.end();
    },
    destroy(): void {
      map.destroy();
      top.destroy();
      stacked.destroy();
      calm.destroy();
      params.destroy();
    },
  };
}
