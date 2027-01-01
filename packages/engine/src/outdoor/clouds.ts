/**
 * Clouds in space and fog on the water, for a flight (`Environment.air`): marched through at a quarter of the
 * resolution, gathered over frames at half of it, laid over the picture. They also throw their shade on the city.
 */
import { type EngineContext, type Feature, type Frame, isLean } from "../api";
import { meanThrough, sheetOf } from "../renderer/cloudplan";
import { Day, type Daylight } from "../renderer/daylight";
import { type Sky } from "../renderer/sky";
import { type SunCity } from "../renderer/suncity";
import cloudShader from "./clouds.wgsl?raw";
import marchShader from "./clouds_march.wgsl?raw";

const TIERS = {
  medium: { steps: 40, sun: 4, fog: 8 },
  high: { steps: 64, sun: 5, fog: 12 },
  ultra: { steps: 96, sun: 6, fog: 18 },
} as const;
/** Metres a side of the clouds' shade; frames in which it is written anew. */
const SHADE_SIZE = 24_576;
const SHADE_FRAMES = 8;
/** Per metre in the thickest fog. */
const FOG = 0.02;
const FORMAT = "rgba16float";
const WORDS = 20;

const written = (binding: number): Omit<GPUBindGroupLayoutEntry, "visibility"> => ({
  binding,
  storageTexture: { format: FORMAT },
});
const bound = (first: number, views: readonly GPUTextureView[]): GPUBindGroupEntry[] =>
  views.map((resource, i) => ({ binding: first + i, resource }));

export function createClouds(
  ctx: EngineContext,
  daylight: Daylight,
  sky: Pick<Sky, "noise" | "blankNoise">,
  camera: { position: ArrayLike<number> },
  city: () => SunCity | undefined,
  lens?: { cut: boolean },
) {
  const { device, environment } = ctx;
  const { tier } = ctx.quality;
  const values = new Float32Array(WORDS);
  let made: ReturnType<typeof create> | undefined;
  let shades: { of: SunCity; group: GPUBindGroup } | undefined;
  let targets: Parameters<NonNullable<Feature["resize"]>>[0] | undefined;
  let sized: ReturnType<typeof createSized> | undefined;
  /** Place, cover, base and sun of the shade that lies there now. */
  const shaded = new Float32Array(6).fill(Infinity);

  function create(noise: NonNullable<Sky["noise"]>) {
    const { steps, sun, fog } = TIERS[isLean(tier) ? "medium" : tier];
    const counts = `const STEPS = ${steps};\nconst SUN_STEPS = ${sun};\nconst FOG_STEPS = ${fog};\n`;
    const vista = `const VISTA = ${environment.air?.vista ?? false};\n`;
    const shadeModule = device.createShaderModule({
      label: "cloud shade",
      code: vista + cloudShader,
    });
    const module = device.createShaderModule({
      label: "clouds",
      code: ctx.common + vista + counts + cloudShader + marchShader,
    });
    const { COMPUTE, FRAGMENT } = GPUShaderStage;
    const uniform = (label: string, size: number): GPUBuffer =>
      device.createBuffer({
        label,
        size,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
    const params = uniform("clouds", WORDS * 4);
    const sunBuffer = uniform("cloud sun", 16);
    const sampler = device.createSampler({
      magFilter: "linear",
      minFilter: "linear",
      addressModeU: "repeat",
      addressModeV: "repeat",
      addressModeW: "repeat",
    });
    const solid: Omit<GPUBindGroupLayoutEntry, "visibility">[] = [
      { binding: 0, buffer: {} },
      { binding: 1, texture: { viewDimension: "3d" } },
      { binding: 2, texture: { viewDimension: "3d" } },
      { binding: 3, sampler: {} },
      { binding: 14, texture: {} },
    ];
    const cloudEntries: GPUBindGroupEntry[] = [
      { binding: 0, resource: { buffer: params } },
      { binding: 1, resource: noise.shape },
      { binding: 2, resource: noise.detail },
      { binding: 3, resource: sampler },
      { binding: 14, resource: noise.weather },
    ];
    const depth = { binding: 6, texture: { sampleType: "depth" } } as const;
    const layoutOf = (
      label: string,
      visibility: number,
      entries: Omit<GPUBindGroupLayoutEntry, "visibility">[],
    ): GPUBindGroupLayout =>
      device.createBindGroupLayout({
        label,
        entries: entries.map((entry) => ({ ...entry, visibility })),
      });
    const none = device.createBindGroupLayout({ label: "none", entries: [] });
    const compute = (
      entryPoint: string,
      from: GPUShaderModule,
      first: GPUBindGroupLayout,
      layout: GPUBindGroupLayout,
    ): GPUComputePipeline =>
      device.createComputePipeline({
        label: `cloud ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [first, layout] }),
        compute: { module: from, entryPoint },
      });
    const shadeLayout = layoutOf("cloud shade", COMPUTE, [
      ...solid,
      written(4),
      { binding: 5, buffer: {} },
    ]);
    const marchLayout = layoutOf("cloud march", COMPUTE, [...solid, depth, written(7), written(8)]);
    const read = [9, 10, 11, 12].map((binding) => ({ binding, texture: {} }));
    const gatherLayout = layoutOf("cloud gather", COMPUTE, [
      solid[0]!,
      depth,
      written(7),
      written(8),
      ...read,
    ]);
    const drawLayout = layoutOf("cloud draw", FRAGMENT, [depth, ...read.slice(2)]);
    return {
      params,
      sunBuffer,
      cloudEntries,
      shadeLayout,
      marchLayout,
      gatherLayout,
      drawLayout,
      none: device.createBindGroup({ label: "none", layout: none, entries: [] }),
      shade: compute("shade", shadeModule, none, shadeLayout),
      march: compute("march", module, ctx.globalsLayout, marchLayout),
      gather: compute("gather", module, ctx.globalsLayout, gatherLayout),
      draw: device.createRenderPipeline({
        label: "clouds",
        layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, drawLayout] }),
        vertex: { module, entryPoint: "vs" },
        fragment: {
          module,
          entryPoint: "fs",
          targets: [
            {
              format: "rgba16float",
              blend: {
                color: { srcFactor: "one", dstFactor: "src-alpha" },
                alpha: { srcFactor: "zero", dstFactor: "one" },
              },
            },
          ],
        },
      }),
    };
  }

  const group = (layout: GPUBindGroupLayout, entries: GPUBindGroupEntry[]): GPUBindGroup =>
    device.createBindGroup({ label: "clouds", layout, entries });

  /** What depends on the size of the picture. */
  function createSized(m: NonNullable<typeof made>, t: NonNullable<typeof targets>) {
    const half = [Math.ceil(t.width / 2), Math.ceil(t.height / 2)] as const;
    const quarter = [Math.ceil(half[0] / 2), Math.ceil(half[1] / 2)] as const;
    const textures: GPUTexture[] = [];
    const pair = (label: string, size: readonly [number, number]) =>
      [0, 1].map((i) => {
        const texture = device.createTexture({
          label: `${label} ${i}`,
          format: FORMAT,
          size: [...size],
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
        });
        textures.push(texture);
        return texture.createView();
      }) as [GPUTextureView, GPUTextureView];
    const fresh = pair("clouds marched", quarter);
    // Light and place of two frames: one is read while the other is written.
    const kept = [pair("clouds", half), pair("clouds", half)] as const;
    const depth = { binding: 6, resource: t.depth.createView() };
    return {
      half,
      quarter,
      march: group(m.marchLayout, [...m.cloudEntries, depth, ...bound(7, fresh)]),
      gather: [0, 1].map((i) =>
        group(m.gatherLayout, [
          m.cloudEntries[0]!,
          depth,
          ...bound(7, kept[i]!),
          ...bound(9, fresh),
          ...bound(11, kept[1 - i]!),
        ]),
      ),
      draw: [0, 1].map((i) => group(m.drawLayout, [depth, ...bound(11, kept[i]!)])),
      desc: {
        label: "clouds draw",
        colorAttachments: [{ view: t.hdr.createView(), loadOp: "load", storeOp: "store" }],
      } as GPURenderPassDescriptor,
      destroy: () => textures.forEach((x) => x.destroy()),
    };
  }

  /** Whether there is anything to do, with everything made for it. */
  const ready = (): boolean => {
    if (!environment.air || isLean(tier) || !sky.noise) return false;
    made ??= create(sky.noise);
    return true;
  };

  const shadeDesc: GPUComputePassDescriptor = { label: "cloud shade" };
  const marchDesc: GPUComputePassDescriptor = { label: "clouds" };
  const sunData = new Float32Array(4);

  /** Everything for this frame, before anything is recorded that reads it. */
  const write = (frame: Frame, side: number): void => {
    const air = environment.air!;
    const x = camera.position[0]!;
    const z = camera.position[2]!;
    values[0] = environment.drift[0];
    values[1] = environment.drift[1];
    values[2] = air.cover;
    values[3] = sheetOf(air.cover);
    values[4] = air.base;
    values[5] = Math.max(air.top, air.base + 50);
    values[6] = air.fog * FOG;
    values[7] = air.fogTop;
    values[8] = x;
    values[9] = z;
    values[10] = SHADE_SIZE;
    values[11] = frame.time;
    const sun = environment.sun.direction;
    // Another hour or another sky at once: rows of the old one would leave a straight edge on the city.
    const jumped =
      !(Math.hypot(x - shaded[0]!, z - shaded[1]!) <= SHADE_SIZE / SHADE_FRAMES) ||
      Math.abs(air.cover - shaded[2]!) > 0.02 ||
      Math.abs(air.base - shaded[3]!) > 20 ||
      Math.hypot(sun[0]! - shaded[4]!, sun[2]! - shaded[5]!) > 0.01;
    values[13] = jumped ? side : Math.ceil(side / SHADE_FRAMES / 8) * 8;
    values[12] = jumped ? 0 : (frame.index % SHADE_FRAMES) * values[13];
    values[14] = side;
    values[15] = [0, 3, 1, 2][frame.index & 3]!;
    values[16] = air.vista ? 1 : 0;
    // Another picture: in a vista its clouds owe nothing to those before.
    values[17] = air.vista && lens?.cut ? 1 : 0;
    shaded[0] = x;
    shaded[1] = z;
    shaded[2] = air.cover;
    shaded[3] = air.base;
    shaded[4] = sun[0]!;
    shaded[5] = sun[2]!;
    device.queue.writeBuffer(made!.params, 0, values);
    sunData.set(sun);
    device.queue.writeBuffer(made!.sunBuffer, 0, sunData);
  };

  /** In the shadow slot, after the sun has made its maps: later passes look the shade up. */
  const shadeFeature: Feature = {
    name: "cloud shade",
    passes: {
      shadow(frame) {
        const on = city();
        if (!on || !ready()) return;
        const { data } = daylight;
        const { air } = environment;
        const side = on.side / 2;
        write(frame, side);
        if (shades?.of !== on) {
          shades = {
            of: on,
            group: device.createBindGroup({
              label: "cloud shade",
              layout: made!.shadeLayout,
              entries: [
                ...made!.cloudEntries,
                { binding: 4, resource: on.clouds },
                { binding: 5, resource: { buffer: made!.sunBuffer } },
              ],
            }),
          };
        }
        data[Day.cloudCentre] = values[8]!;
        data[Day.cloudCentre + 1] = values[9]!;
        data[Day.cloudSize] = SHADE_SIZE;
        data[Day.cloudMean] = meanThrough(air!.cover);
        data[Day.cloudBase] = values[4]!;
        data[Day.cloudTop] = values[5]!;
        Object.assign(shadeDesc, frame.timestamps("cloud shade"));
        const pass = frame.encoder.beginComputePass(shadeDesc);
        pass.setPipeline(made!.shade);
        pass.setBindGroup(0, made!.none);
        pass.setBindGroup(1, shades.group);
        pass.dispatchWorkgroups(Math.ceil(side / 8), Math.ceil(values[13]! / 8));
        pass.end();
      },
    },
  };

  const feature: Feature = {
    name: "clouds",
    warm() {
      if (environment.air && !isLean(tier) && sky.blankNoise) made ??= create(sky.blankNoise);
    },
    resize(t) {
      targets = t;
      sized?.destroy();
      sized = undefined;
    },
    passes: {
      // Over the water, under the glass.
      transparent(frame) {
        if (!made || !targets || !shades || environment.sky <= 0) return;
        if (values[2] === 0 && values[6] === 0) return;
        sized ??= createSized(made, targets);
        const side = frame.index & 1;
        Object.assign(marchDesc, frame.timestamps("clouds"));
        const pass = frame.encoder.beginComputePass(marchDesc);
        pass.setBindGroup(0, frame.globals);
        pass.setPipeline(made.march);
        pass.setBindGroup(1, sized.march);
        pass.dispatchWorkgroups(Math.ceil(sized.quarter[0] / 8), Math.ceil(sized.quarter[1] / 8));
        pass.setPipeline(made.gather);
        pass.setBindGroup(1, sized.gather[side]!);
        pass.dispatchWorkgroups(Math.ceil(sized.half[0] / 8), Math.ceil(sized.half[1] / 8));
        pass.end();
        Object.assign(sized.desc, frame.timestamps("clouds draw"));
        const draw = frame.encoder.beginRenderPass(sized.desc);
        draw.setPipeline(made.draw);
        draw.setBindGroup(0, frame.globals);
        draw.setBindGroup(1, sized.draw[side]!);
        draw.draw(3);
        draw.end();
      },
    },
    destroy() {
      sized?.destroy();
      made?.params.destroy();
      made?.sunBuffer.destroy();
    },
  };
  return { feature, shade: shadeFeature };
}
