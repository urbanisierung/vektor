/** The procedural daylight sky: drawn behind everything, and filtered into the map that lights shade. */
import { type EngineContext, type Feature, type Frame, type Tier } from "../api";
import { Day, type Daylight } from "./daylight";
import { createPrefilter, FILTER_FORMAT, filteredMips } from "./prefilter";
import shader from "./sky.wgsl?raw";

export type Sky = ReturnType<typeof createSky>;

/** Face sizes of the visible cube and of the filtered one that lights. */
export const skySizes = (tier: Tier): { face: number; filtered: number } =>
  tier === "low"
    ? { face: 256, filtered: 64 }
    : { face: tier === "ultra" ? 1024 : 512, filtered: 128 };

/** Frames over which the cube is baked again when the sun has moved; the first time takes one. */
export const BAKE_FRAMES = 3;

/** The faces that step `step` of `steps` bakes, as a range. */
export const bakedFaces = (step: number, steps: number): [number, number] => [
  (6 / steps) * step,
  (6 / steps) * (step + 1),
];

const TRANSMITTANCE = [256, 64] as const;
const SCATTER = [32, 32] as const;
const VIEW = [192, 128] as const;
const SHAPE = 64;
const DETAIL = 32;

export function createSky(ctx: EngineContext, daylight: Daylight) {
  const { device } = ctx;
  const sizes = skySizes(ctx.quality.tier);
  const sun = new Float32Array([0, 1, 0, 0]);
  let version = 0;
  let brightness = 0;
  let resources: ReturnType<typeof create> | undefined;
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
    const shape = noise("cloud shape", SHAPE);
    const detail = noise("cloud detail", DETAIL);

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
    /** A compute step with its own groups: nothing of the frame's is bound while it writes. */
    const job = (
      entryPoint: string,
      size: readonly number[],
      ...uses: [number, GPUBindingResource][][]
    ) => {
      const pipeline = device.createComputePipeline({
        label: `sky ${entryPoint}`,
        layout: "auto",
        compute: { module, entryPoint },
      });
      const none = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [] });
      const groups = uses.map((entries) =>
        device.createBindGroup({
          label: `sky ${entryPoint}`,
          layout: pipeline.getBindGroupLayout(1),
          entries: entries.map(([binding, resource]) => ({ binding, resource })),
        }),
      );
      return { pipeline, none, groups, size };
    };
    const at = { buffer: params };
    const noises = [
      job("shape", [SHAPE / 4, SHAPE / 4, SHAPE / 4], [[10, shape]]),
      job("detail", [DETAIL / 4, DETAIL / 4, DETAIL / 4], [[10, detail]]),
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
      ],
    });
    const drawGroup = device.createBindGroup({
      label: "sky draw",
      layout: drawLayout,
      entries: [
        { binding: 6, resource: detail },
        { binding: 8, resource: tiled },
        { binding: 12, resource: visible },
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
          constants: { probe: probe ? 1 : 0 },
        },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: false,
          depthCompare: "equal",
        },
      });

    return {
      maps: maps.createView({ dimension: "cube" }),
      params,
      noises,
      tables,
      bake,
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

  /** Starts a bake if the sun is elsewhere than in the last one, which is finished first. */
  function follow(): void {
    if (step !== steps) return;
    const [x, y, z] = ctx.environment.sun.direction;
    const length = Math.hypot(x, y, z) || 1;
    const nx = Math.fround(x / length);
    const ny = Math.fround(y / length);
    const nz = Math.fround(z / length);
    if (baked && nx === sun[0] && ny === sun[1] && nz === sun[2]) return;
    sun[0] = nx;
    sun[1] = ny;
    sun[2] = nz;
    device.queue.writeBuffer(resources!.params, 0, sun);
    step = 0;
    steps = baked ? BAKE_FRAMES : 1;
  }

  const feature: Feature = {
    name: "sky",
    resize(targets) {
      drawDesc = {
        label: "sky",
        colorAttachments: [{ view: targets.hdr.createView(), loadOp: "load", storeOp: "store" }],
        depthStencilAttachment: { view: targets.depth.createView(), depthReadOnly: true },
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
    destroy: () => resources?.destroy(),
  };

  return {
    feature,
    /** Before the frame's bind groups are taken: brings textures into being when the sky is turned on. */
    prepare(): void {
      const wanted = Math.max(ctx.environment.sky, 0);
      if (wanted > 0 && !resources) {
        resources = create();
        daylight.set("sky", resources.maps);
        daylight.data[Day.skyLod] = filteredMips(sizes.filtered) - 2;
      }
      daylight.data[Day.sky] = wanted;
      daylight.data[Day.night] = ctx.environment.night;
      if (wanted !== brightness) {
        brightness = wanted;
        version++;
      }
      if (wanted > 0) follow();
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
