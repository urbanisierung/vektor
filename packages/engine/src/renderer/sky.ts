/** The procedural daylight sky: drawn behind everything, and filtered into the map that lights shade. */
import { type Bindings, createSteps, SAMPLED, SAMPLER, UNIFORM } from "../gpu/steps";
import { KEEP_DEPTH } from "../gpu/depth";
import { type EngineContext, type Feature, type Frame, type Tier, isLean } from "../api";
import { Day, type Daylight } from "./daylight";
import { sheetOf } from "./cloudplan";
import { createPrefilter, FILTER_FORMAT, filteredMips } from "./prefilter";
import shader from "./sky.wgsl?raw";

export type Sky = ReturnType<typeof createSky>;

/** Face sizes of the visible cube and of the filtered one that lights. */
export const skySizes = (tier: Tier): { face: number; filtered: number } =>
  isLean(tier)
    ? { face: 256, filtered: 64 }
    : { face: tier === "ultra" ? 1024 : 512, filtered: 128 };

/** Frames over which the cube is baked again when the sun has moved; the first time takes one. */
export const BAKE_FRAMES = 3;

/** Frames that a bake takes: spread, but for the first one and, in a vista, a cut: that frame is remembered. */
export const bakeSteps = (baked: boolean, cut: boolean): number =>
  baked && !cut ? BAKE_FRAMES : 1;

/** The faces that step `step` of `steps` bakes, as a range. */
export const bakedFaces = (step: number, steps: number): [number, number] => [
  (6 / steps) * step,
  (6 / steps) * (step + 1),
];

/** `FOG_FAR` in common.wgsl: how far the fog volume reaches. */
const FOG_FAR = 120;
/** The same in a flight. */
export const FLIGHT_FOG = 1500;
const TRANSMITTANCE = [256, 64] as const;
const SCATTER = [32, 32] as const;
const VIEW = [192, 128] as const;
const SHAPE = 64;
const DETAIL = 32;
/** Of the map of where clouds stand, in a vista. */
const WEATHER = 256;
/** What clouds in space are made of. `weather` is one texel where `shape` serves for it, too. */
export interface CloudNoise {
  shape: GPUTextureView;
  detail: GPUTextureView;
  weather: GPUTextureView;
}
/** Texels a side of the clouds' shade on a wide land. */
const LAND_CLOUDS = 256;

/** From `environment.clouds` to what sky.wgsl adds to its weather. */
export const coverage = (clouds: number): number =>
  clouds > 0 ? 0.14 + 0.6 * (Math.min(clouds, 1) - 0.35) : -1;

/** How much of the low clouds is above an eye at height `y`, in eighths: every change bakes the sky anew. */
export const overhead = (y: number, base: number, top: number): number =>
  Math.round(8 * Math.min(1, Math.max(0, (top - y) / Math.max(top - base, 1)))) / 8;

/** Group 1 of sky.wgsl for its compute steps. */
const VOLUME = { texture: { viewDimension: "3d" } } as const;
const BINDINGS: Bindings = {
  0: UNIFORM,
  1: UNIFORM,
  2: SAMPLED,
  3: SAMPLED,
  4: SAMPLED,
  5: VOLUME,
  6: VOLUME,
  7: SAMPLER,
  8: SAMPLER,
  9: { storageTexture: { format: FILTER_FORMAT } },
  10: { storageTexture: { format: "rgba8unorm", viewDimension: "3d" } },
  11: SAMPLED,
  13: UNIFORM,
};

export function createSky(
  ctx: EngineContext,
  daylight: Daylight,
  camera: { position: ArrayLike<number> },
  lens?: { cut: boolean },
) {
  const { device } = ctx;
  const sizes = skySizes(ctx.quality.tier);
  /** The low clouds stand in space (clouds.ts); the baked ones only light and are mirrored. */
  const real = (): boolean => ctx.environment.air !== null && !isLean(ctx.quality.tier);
  const sun = new Float32Array([0, 1, 0, 0, 0, 0, 0, 0]); // `SkyParams`
  const wanted = new Float32Array(8);
  let covered: { area: Float32Array<ArrayBuffer>; map: GPUTexture } | undefined;
  let cloudVersion = 0;
  let version = 0;
  let brightness = 0;
  let resources: ReturnType<typeof create> | undefined;
  let shadeLand: ReturnType<ReturnType<typeof create>["overLand"]> | undefined;
  /** The next step to record, out of `steps`; none left when they are equal. */
  let step = 0;
  let steps = 0;
  let baked = false;

  /** Everything, made when a scene first has a sky. */
  function create() {
    const texture = GPUTextureUsage.TEXTURE_BINDING;
    const storage = GPUTextureUsage.STORAGE_BINDING;
    const made: GPUTexture[] = [];
    const make = (desc: GPUTextureDescriptor): GPUTexture => {
      const t = device.createTexture(desc);
      made.push(t);
      return t;
    };
    const table = (label: string, size: readonly [number, number]): GPUTextureView =>
      make({
        label,
        format: FILTER_FORMAT,
        size: [...size],
        usage: texture | storage,
      }).createView();
    const transmittance = table("sky transmittance", TRANSMITTANCE);
    const scatter = table("sky multiple scattering", SCATTER);
    const view = table("sky view", VIEW);
    const around = table("sky around", [2, 1]);
    const noise = (label: string, size: number): GPUTextureView =>
      make({
        label,
        format: "rgba8unorm",
        dimension: "3d",
        size: [size, size, size],
        usage: texture | storage,
      }).createView();
    // At 64 a texel is 60 m of a cloud, and its edges are seen as steps.
    const finer = real() && ctx.environment.air!.vista ? 2 : 1;
    const grain = { shape: SHAPE * finer, detail: DETAIL * finer };
    const shape = noise("cloud shape", grain.shape);
    const detail = noise("cloud detail", grain.detail);
    const places = finer > 1 ? WEATHER : 1;
    const weather = make({
      label: "cloud weather",
      format: FILTER_FORMAT,
      size: [places, places],
      usage: texture | storage,
    }).createView();

    const cube = make({
      label: "sky",
      format: FILTER_FORMAT,
      size: [sizes.face, sizes.face, 6],
      mipLevelCount: Math.log2(sizes.face) + 1,
      usage: texture | storage,
    });
    const maps = make({
      label: "sky light",
      format: FILTER_FORMAT,
      size: [sizes.filtered, sizes.filtered, 6],
      mipLevelCount: filteredMips(sizes.filtered),
      usage: texture | storage,
    });
    const visible = cube.createView({ dimension: "cube" });

    const uniform = (label: string, data: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>) => {
      const buffer = device.createBuffer({
        label,
        size: data.byteLength,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(buffer, 0, data);
      return buffer;
    };
    const params = uniform("sky params", sun);
    const faceIndices = Array.from({ length: 6 }, (_, i) =>
      uniform("sky face", new Uint32Array([i])),
    );

    const clamped = device.createSampler({ magFilter: "linear", minFilter: "linear" });
    const tiled = device.createSampler({
      magFilter: "linear",
      minFilter: "linear",
      addressModeU: "repeat",
      addressModeV: "repeat",
      addressModeW: "repeat",
    });

    const module = device.createShaderModule({ label: "sky", code: ctx.common + shader });
    const own = createSteps(device, "sky", module, BINDINGS);
    /** A compute step with its own groups: nothing of the frame's is bound while it writes. */
    const job = (
      entryPoint: string,
      size: readonly number[],
      ...uses: [number, GPUBindingResource][][]
    ) => {
      const { pipeline, group } = own.step(
        entryPoint,
        uses[0]!.map(([binding]) => binding),
      );
      return { pipeline, none: own.none, groups: uses.map(group), size };
    };
    const at = { buffer: params };
    const noises = [
      job("shape", Array<number>(3).fill(grain.shape / 4), [[10, shape]]),
      job("detail", Array<number>(3).fill(grain.detail / 4), [[10, detail]]),
      ...(finer > 1 ? [job("weather", [WEATHER / 8, WEATHER / 8], [[9, weather]])] : []),
    ];
    // Of the sun's direction only through `params`; the first two would not even need that.
    const tables = [
      job("transmittance", [TRANSMITTANCE[0] / 8, TRANSMITTANCE[1] / 8], [[9, transmittance]]),
      job(
        "multiscatter",
        [SCATTER[0] / 8, SCATTER[1] / 8],
        [
          [2, transmittance],
          [7, clamped],
          [9, scatter],
        ],
      ),
      job(
        "view_radiance",
        [VIEW[0] / 8, VIEW[1] / 8],
        [
          [0, at],
          [2, transmittance],
          [3, scatter],
          [7, clamped],
          [9, view],
        ],
      ),
      job(
        "around",
        [1, 1],
        [
          [0, at],
          [4, view],
          [7, clamped],
          [9, around],
        ],
      ),
    ];
    const bake = job(
      "bake",
      [sizes.face / 8, sizes.face / 8],
      ...faceIndices.map((buffer, face): [number, GPUBindingResource][] => [
        [0, at],
        [1, { buffer }],
        [2, transmittance],
        [4, view],
        [5, shape],
        [6, detail],
        [7, clamped],
        [8, tiled],
        [
          9,
          cube.createView({
            dimension: "2d",
            baseMipLevel: 0,
            mipLevelCount: 1,
            baseArrayLayer: face,
            arrayLayerCount: 1,
          }),
        ],
        [11, around],
      ]),
    );

    const overLand = (area: Float32Array<ArrayBuffer>, map: GPUTexture) => {
      const buffer = uniform("land under clouds", area);
      return {
        buffer,
        run: job(
          "land_clouds",
          [LAND_CLOUDS / 8, LAND_CLOUDS / 8],
          [
            [0, at],
            [5, shape],
            [6, detail],
            [8, tiled],
            [9, map.createView()],
            [13, { buffer }],
          ],
        ),
      };
    };

    const prefilter = createPrefilter(ctx, sizes.filtered);
    const chain = prefilter.chain(cube);
    const filter = prefilter.steps(cube, maps, 0, Math.log2(sizes.face / sizes.filtered));

    const drawLayout = device.createBindGroupLayout({
      label: "sky draw",
      entries: [
        {
          binding: 6,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { viewDimension: "3d" },
        },
        { binding: 8, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
        { binding: 12, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: "cube" } },
        // For the sky without low clouds.
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
        { binding: 11, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      ],
    });
    const drawGroup = device.createBindGroup({
      label: "sky draw",
      layout: drawLayout,
      entries: [
        { binding: 6, resource: detail },
        { binding: 8, resource: tiled },
        { binding: 12, resource: visible },
        { binding: 0, resource: at },
        { binding: 2, resource: transmittance },
        { binding: 4, resource: view },
        { binding: 7, resource: clamped },
        { binding: 11, resource: around },
      ],
    });
    const layout = device.createPipelineLayout({
      bindGroupLayouts: [ctx.globalsLayout, drawLayout],
    });
    // At depth 0, where the reversed buffer was cleared and nothing has drawn since.
    const pipeline = (probe: boolean): GPURenderPipeline =>
      device.createRenderPipeline({
        label: probe ? "sky capture" : "sky",
        layout,
        vertex: { module },
        fragment: {
          module,
          targets: [{ format: "rgba16float" }],
          constants: { probe: probe ? 1 : 0, clear: !probe && real() ? 1 : 0 },
        },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: false,
          depthCompare: "equal",
        },
      });

    return {
      maps: maps.createView({ dimension: "cube" }),
      noise: { shape, detail, weather },
      params,
      noises,
      tables,
      bake,
      overLand,
      prefilter,
      chain,
      filter,
      drawGroup,
      draw: pipeline(false),
      capture: pipeline(true),
      destroy(): void {
        for (const t of made) t.destroy();
        for (const b of [params, ...faceIndices]) b.destroy();
        prefilter.destroy();
      },
    };
  }

  const computeDesc: GPUComputePassDescriptor = { label: "sky bake" };
  let drawDesc: GPURenderPassDescriptor | undefined;

  function run(
    pass: GPUComputePassEncoder,
    job: ReturnType<typeof create>["bake"],
    group = 0,
  ): void {
    pass.setPipeline(job.pipeline);
    pass.setBindGroup(0, job.none);
    pass.setBindGroup(1, job.groups[group]!);
    pass.dispatchWorkgroups(job.size[0]!, job.size[1]!, job.size[2] ?? 1);
  }

  function record(frame: Frame): void {
    if (brightness === 0 || step === steps) return;
    const r = resources!;
    Object.assign(computeDesc, frame.timestamps("sky bake"));
    const pass = frame.encoder.beginComputePass(computeDesc);
    if (step === 0) {
      if (!baked) for (const job of r.noises) run(pass, job);
      for (const job of r.tables) run(pass, job);
    }
    if (step === 0 && covered) {
      shadeLand ??= r.overLand(covered.area, covered.map);
      run(pass, shadeLand.run);
      cloudVersion++;
    }
    const [from, to] = bakedFaces(step, steps);
    for (let face = from; face < to; face++) run(pass, r.bake, face);
    if (++step === steps) {
      r.prefilter.downsample(pass, r.chain, sizes.face);
      r.prefilter.filter(pass, r.filter);
      baked = true;
      version++;
    }
    pass.end();
  }

  /** Starts a bake if sun or clouds are elsewhere than in the last one, which is finished first. */
  function follow(): void {
    const cut = !!lens?.cut && !!ctx.environment.air?.vista;
    if (step !== steps && !cut) return;
    const { sun: light, clouds, drift, air } = ctx.environment;
    const [x, y, z] = light.direction;
    const length = Math.hypot(x, y, z) || 1;
    wanted[0] = x / length;
    wanted[1] = y / length;
    wanted[2] = z / length;
    const above = air && real() ? overhead(camera.position[1]!, air.base, air.top) : 1;
    wanted[3] = coverage(air ? air.cover * above : clouds);
    wanted[6] = air ? sheetOf(air.cover) * above : 0;
    wanted[7] = air ? clouds : 0;
    // Clouds in space move by themselves; a bake for each metre would never end.
    wanted[4] = air && real() ? 0 : drift[0] / 1000;
    wanted[5] = air && real() ? 0 : drift[1] / 1000;
    // A bake that a cut meets on its way begins anew.
    let same = baked && step === steps;
    for (let i = 0; same && i < wanted.length; i++) same = wanted[i] === sun[i];
    if (same) return;
    sun.set(wanted);
    device.queue.writeBuffer(resources!.params, 0, sun);
    step = 0;
    steps = bakeSteps(baked, cut);
  }

  /** Brings textures and pipelines into being when the sky is turned on. */
  const begin = (): void => {
    if (ctx.environment.sky <= 0) return;
    if (!resources) {
      resources = create();
      daylight.set("sky", resources.maps);
      daylight.data[Day.skyLod] = filteredMips(sizes.filtered) - 2;
    }
  };

  const feature: Feature = {
    name: "sky",
    warm() {
      begin();
      if (resources && covered) shadeLand ??= resources.overLand(covered.area, covered.map);
    },
    resize(targets) {
      drawDesc = {
        label: "sky",
        colorAttachments: [{ view: targets.hdr.createView(), loadOp: "load", storeOp: "store" }],
        depthStencilAttachment: { view: targets.depth.createView(), ...KEEP_DEPTH },
      };
    },
    passes: {
      // Before the prepass slot, where probes are captured.
      shadow: record,
      // After the scene's opaque pass.
      opaque(frame) {
        if (brightness === 0) return;
        const r = resources!;
        Object.assign(drawDesc!, frame.timestamps("sky"));
        const pass = frame.encoder.beginRenderPass(drawDesc!);
        pass.setPipeline(r.draw);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, r.drawGroup);
        pass.draw(3);
        pass.end();
      },
    },
    destroy(): void {
      resources?.destroy();
      shadeLand?.buffer.destroy();
      covered?.map.destroy();
    },
  };

  return {
    feature,
    /** Before the frame's bind groups are taken. */
    prepare(): void {
      const light = Math.max(ctx.environment.sky, 0);
      begin();
      daylight.data[Day.sky] = light;
      daylight.data[Day.night] = ctx.environment.night;
      if (light !== brightness) {
        brightness = light;
        version++;
      }
      if (light > 0) follow();
      const { fogDensity, mist } = ctx.environment;
      daylight.data[Day.haze] = fogDensity;
      const { air } = ctx.environment;
      daylight.data[Day.hazeFrom] = ctx.quality.volumetrics ? (air ? FLIGHT_FOG : FOG_FAR) : 0;
      daylight.data[Day.airOn] = air ? 1 : 0;
      daylight.data[Day.vista] = air?.vista ? 1 : 0;
      if (air) {
        daylight.data[Day.hazeDepth] = air.hazeDepth;
        daylight.data[Day.lying] = air.lying;
        daylight.data[Day.glow] = air.glow;
        daylight.data[Day.dome] = air.dome ?? 0;
      } else daylight.data[Day.glow] = daylight.glow();
      daylight.data[Day.mist] = mist.density;
      daylight.data[Day.mist + 1] = mist.height;
      daylight.data[Day.mist + 2] = mist.depth;
      if (air) {
        // Where clouds stand in space, clouds.ts has the fog too.
        daylight.data[Day.mist] = real() ? 0 : air.fog * 0.016;
        daylight.data[Day.mist + 1] = air.fogTop * 0.5;
        daylight.data[Day.mist + 2] = air.fogTop * 0.25;
      }
    },
    /**
     * The clouds then throw their shade over this square. The map (red: what they let through, 0 before the
     * first time) is written with every bake.
     */
    coverLand(min: readonly [number, number], side: number): GPUTextureView {
      covered?.map.destroy();
      shadeLand?.buffer.destroy();
      shadeLand = undefined;
      const map = device.createTexture({
        label: "clouds over land",
        format: FILTER_FORMAT,
        size: [LAND_CLOUDS, LAND_CLOUDS],
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
      });
      covered = {
        area: new Float32Array([min[0] / 1000, min[1] / 1000, side / 1000, 0]),
        map,
      };
      sun[3] = Number.NaN; // bakes again
      return map.createView();
    },
    /** `noise` before it is baked, to make bind groups of. */
    get blankNoise(): CloudNoise | undefined {
      return resources?.noise;
    },
    /** What clouds are made of, once it is baked; see `shape` and `detail` in sky.wgsl. */
    get noise(): CloudNoise | undefined {
      return baked ? resources?.noise : undefined;
    },
    /** Counts up when the clouds' shade on the land has changed. */
    get cloudVersion(): number {
      return cloudVersion;
    },
    /** Counts up when the light of the sky has changed: probes are then captured again. */
    get version(): number {
      return version;
    },
    /** Fills the pixels of a probe face that nothing covers; group 0 is the face's globals. */
    drawFace(pass: GPURenderPassEncoder): void {
      if (brightness === 0) return;
      pass.setPipeline(resources!.capture);
      pass.setBindGroup(1, resources!.drawGroup);
      pass.draw(3);
    },
  };
}
