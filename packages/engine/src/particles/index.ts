import { velocityOf } from "../outdoor/fall";
import { testedDepth } from "../gpu/depth";
import type { OutdoorEffects, EngineContext, Feature, Frame, Targets } from "../api";
import compositeShader from "./composite.wgsl?raw";
import { createEmitQueue, createNoise, createSkids, SEGMENT_FLOATS, SKID_SEGMENTS } from "./cpu";
import { createDemo } from "./demo";
import { createPlumes } from "./plumes";
import drawShader from "./draw.wgsl?raw";
import simShader from "./sim.wgsl?raw";
import skidShader from "./skid.wgsl?raw";
import types from "./types.wgsl?raw";

const PARTICLE_BYTES = 128;
/** The smoke density grid of sim.wgsl. */
const CLOUD_BYTES = 64 * 16 * 64 * 4;
const DROP_BYTES = 32;
const MAX_DROPS = 4_608;
const NOISE_SIZE = 128;
/** Byte offsets of the indirect draws in `args`. */
const DRAW_SMOKE = 0;
const DRAW_SPARK = 16;
const DRAW_SPLASH = 32;
const DRAW_RAIN = 48;
const DRAW_RAIN_SPLASH = 64;
const DROPLETS = 24;
/** Vertices of one rain splash: its ring, then six crown droplets. */
const SPLASH_VERTICES = 6 * 7;
/** `?fx=demo` runs this much ahead of the first frame, so a still shows developed smoke. */
const PREWARM_SECONDS = 2.5;
const PREWARM_DT = 1 / 30;

/** Seconds, for drops of rain that a fast camera flies through. */
const SHUTTER = 1 / 60;

/** GPU particles, rain and skid marks. */
export function createParticles(
  ctx: EngineContext,
  stadium: () => boolean = () => false,
  camera?: { readonly position: ArrayLike<number> },
): { effects: OutdoorEffects; feature: Feature } {
  const { device } = ctx;
  const capacity = ctx.quality.maxParticles;
  const rainCount = Math.min(MAX_DROPS, capacity >> 2);
  const queue = createEmitQueue(capacity, seeded(9));
  const skids = createSkids();
  let now = 0;
  const velocity = new Float64Array(3);
  const last = new Float64Array(3).fill(Number.NaN);
  let plumes: ReturnType<typeof createPlumes> | undefined;
  let sizedFor: Targets | undefined;

  const effects: OutdoorEffects = {
    emit: queue.emit,
    skid(wheel, x, y, z, strength, mark) {
      if (mark) {
        const { width, step: least, hold } = mark;
        skids.add(wheel, x, y, z, strength, now, width / 2, least, hold);
      } else skids.add(wheel, x, y, z, strength, now);
    },
    plumes(looks) {
      plumes?.destroy();
      plumes = createPlumes(ctx, looks, noise, repeat);
      if (sizedFor) plumes.resize(sizedFor);
    },
    undrawn(dt) {
      // Sparks live shorter than a still takes to settle; kept, those of all skipped ticks would fly at once.
      queue.drop();
      plumes?.undrawn(dt);
    },
    // Named one by one: collecting them would allocate.
    plume(look, x, y, z, vx, vy, vz, amount, floor, thick) {
      plumes?.emit(look, x, y, z, vx, vy, vz, amount, floor, thick);
    },
  };
  const demo =
    new URLSearchParams(globalThis.location?.search).get("fx") === "demo"
      ? createDemo(effects)
      : null;

  const owned: (GPUBuffer | GPUTexture)[] = [];
  const buffer = (label: string, size: number, usage: number): GPUBuffer => {
    const made = device.createBuffer({ label, size, usage: usage | GPUBufferUsage.COPY_DST });
    owned.push(made);
    return made;
  };
  const { STORAGE, UNIFORM, INDIRECT } = GPUBufferUsage;
  const particles = buffer("particles", capacity * PARTICLE_BYTES, STORAGE);
  const emissions = buffer("emissions", queue.data.byteLength, STORAGE);
  const lists = buffer("particle lists", capacity * 3 * 4, STORAGE);
  const drops = buffer("rain", rainCount * DROP_BYTES, STORAGE);
  const args = buffer("particle draws", 80, STORAGE | INDIRECT);
  const uniform = buffer("particle sim", 48, UNIFORM);
  const cloud = buffer("smoke density", CLOUD_BYTES, STORAGE);
  const segments = buffer("skid marks", skids.data.byteLength, STORAGE);

  const noise = device.createTexture({
    label: "particle noise",
    size: [NOISE_SIZE, NOISE_SIZE],
    format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  owned.push(noise);
  device.queue.writeTexture(
    { texture: noise },
    createNoise(NOISE_SIZE),
    { bytesPerRow: NOISE_SIZE * 4 },
    [NOISE_SIZE, NOISE_SIZE],
  );
  const repeat = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    addressModeU: "repeat",
    addressModeV: "repeat",
  });

  // Vertex and instance count of each draw; the compute passes count the instances.
  const resetArgs = new Uint32Array(
    [6, 6, 6 * DROPLETS, 6, SPLASH_VERTICES].flatMap((vertices) => [vertices, 0, 0, 0]),
  );
  const simData = new ArrayBuffer(48);
  const simF = new Float32Array(simData);
  const simU = new Uint32Array(simData);

  // Layouts.
  const C = GPUShaderStage.COMPUTE;
  const V = GPUShaderStage.VERTEX;
  const F = GPUShaderStage.FRAGMENT;
  const storage: GPUBufferBindingLayout = { type: "storage" };
  const readOnly: GPUBufferBindingLayout = { type: "read-only-storage" };
  const depthTexture: GPUTextureBindingLayout = { sampleType: "depth" };
  const simLayout = device.createBindGroupLayout({
    label: "particle sim",
    entries: [
      { binding: 0, visibility: C, buffer: storage },
      { binding: 1, visibility: C, buffer: readOnly },
      { binding: 2, visibility: C, buffer: storage },
      { binding: 3, visibility: C, buffer: storage },
      { binding: 4, visibility: C, buffer: { type: "uniform" } },
      { binding: 5, visibility: C, texture: depthTexture },
      { binding: 6, visibility: C, buffer: storage },
      { binding: 7, visibility: C, buffer: storage },
    ],
  });
  const drawLayout = device.createBindGroupLayout({
    label: "particle draw",
    entries: [
      { binding: 0, visibility: V, buffer: readOnly },
      { binding: 1, visibility: V, buffer: readOnly },
      { binding: 2, visibility: V, buffer: { type: "uniform" } },
      { binding: 3, visibility: F, texture: depthTexture },
      { binding: 4, visibility: F, texture: {} },
      { binding: 5, visibility: F, sampler: {} },
      { binding: 6, visibility: V, buffer: readOnly },
      { binding: 7, visibility: F, texture: { viewDimension: "3d" } },
    ],
  });
  const skidLayout = device.createBindGroupLayout({
    label: "skid",
    entries: [
      { binding: 0, visibility: V, buffer: readOnly },
      { binding: 1, visibility: F, texture: {} },
      { binding: 2, visibility: F, sampler: {} },
    ],
  });
  const compositeLayout = device.createBindGroupLayout({
    label: "particle composite",
    entries: [
      { binding: 0, visibility: F, texture: { sampleType: "unfilterable-float" } },
      { binding: 1, visibility: F, texture: { sampleType: "unfilterable-float" } },
    ],
  });

  const pipelineLayout = (own: GPUBindGroupLayout): GPUPipelineLayout =>
    device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, own] });
  const shader = (label: string, code: string): GPUShaderModule =>
    device.createShaderModule({ label, code: ctx.common + code });

  const simModule = shader("particle sim", types + simShader);
  const simPipelineLayout = pipelineLayout(simLayout);
  const compute = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({
      label: `particle ${entryPoint}`,
      layout: simPipelineLayout,
      compute: { module: simModule, entryPoint },
    });
  const spawnPipeline = compute("spawn");
  const simulatePipeline = compute("simulate");
  const rainPipeline = compute("rain");
  const splatPipeline = compute("splat");

  const drawModule = shader("particle draw", types + drawShader);
  const drawPipelineLayout = pipelineLayout(drawLayout);
  const readDepth: GPUDepthStencilState = {
    format: "depth32float",
    depthWriteEnabled: false,
    depthCompare: "greater",
  };
  const add: GPUBlendComponent = { srcFactor: "one", dstFactor: "one" };
  const keep: GPUBlendComponent = { srcFactor: "zero", dstFactor: "one" };
  const rgb = GPUColorWrite.RED | GPUColorWrite.GREEN | GPUColorWrite.BLUE;
  const puff = (kind: number): GPURenderPipeline =>
    device.createRenderPipeline({
      label: "puffs",
      layout: drawPipelineLayout,
      vertex: { module: drawModule, entryPoint: "puff_vs", constants: { KIND: kind } },
      fragment: {
        module: drawModule,
        entryPoint: "puff_fs",
        constants: { KIND: kind },
        targets: [
          { format: "rgba16float", blend: { color: add, alpha: add } },
          {
            format: "r8unorm",
            blend: {
              color: { srcFactor: "zero", dstFactor: "one-minus-src" },
              alpha: keep,
            },
          },
        ],
      },
      depthStencil: readDepth,
    });
  const smokePipeline = puff(0);
  const splashPipeline = puff(2);
  const streaks = (entryPoint: string, shade = "streak_fs"): GPURenderPipeline =>
    device.createRenderPipeline({
      label: entryPoint,
      layout: drawPipelineLayout,
      vertex: { module: drawModule, entryPoint },
      fragment: {
        module: drawModule,
        entryPoint: shade,
        targets: [{ format: "rgba16float", blend: { color: add, alpha: keep }, writeMask: rgb }],
      },
      depthStencil: readDepth,
    });
  const sparkPipeline = streaks("spark_vs");
  const sprayPipeline = streaks("spray_vs");
  const rainDrawPipeline = streaks("rain_vs");
  const rainSplashPipeline = streaks("splash_vs", "splash_fs");

  const compositeModule = shader("particle composite", compositeShader);
  const over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha" };
  const compositePipeline = device.createRenderPipeline({
    label: "particle composite",
    layout: pipelineLayout(compositeLayout),
    vertex: { module: compositeModule },
    fragment: {
      module: compositeModule,
      targets: [{ format: "rgba16float", blend: { color: over, alpha: keep }, writeMask: rgb }],
    },
    depthStencil: { ...readDepth, depthCompare: "always" },
  });

  const skidModule = shader("skid marks", skidShader);
  const multiplyBlend: GPUBlendComponent = { srcFactor: "zero", dstFactor: "src" };
  const skidPipeline = device.createRenderPipeline({
    label: "skid marks",
    layout: pipelineLayout(skidLayout),
    vertex: { module: skidModule },
    fragment: {
      module: skidModule,
      targets: [
        { format: "rgba16float", blend: { color: multiplyBlend, alpha: keep }, writeMask: rgb },
      ],
    },
    depthStencil: readDepth,
  });
  const skidGroup = device.createBindGroup({
    label: "skid",
    layout: skidLayout,
    entries: [
      { binding: 0, resource: { buffer: segments } },
      { binding: 1, resource: noise.createView() },
      { binding: 2, resource: repeat },
    ],
  });

  // Everything that depends on the size of the targets, rebuilt by resize.
  let sized: ReturnType<typeof createSized> | undefined;
  function createSized(targets: Targets) {
    const oit = (format: GPUTextureFormat): GPUTexture =>
      device.createTexture({
        label: "particle oit",
        size: [targets.width, targets.height],
        format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
    const accum = oit("rgba16float");
    const reveal = oit("r8unorm");
    const accumView = accum.createView();
    const revealView = reveal.createView();
    const hdr = targets.hdr.createView();
    const depth = targets.depth.createView();
    const hdrLoad: GPURenderPassColorAttachment = { view: hdr, loadOp: "load", storeOp: "store" };
    const depthAttachment = testedDepth(targets);
    const onHdr = (label: string): GPURenderPassDescriptor => ({
      label,
      colorAttachments: [hdrLoad],
      depthStencilAttachment: depthAttachment,
    });
    return {
      textures: [accum, reveal],
      simGroup: device.createBindGroup({
        label: "particle sim",
        layout: simLayout,
        entries: [
          ...buffers([particles, emissions, lists, args, uniform]),
          { binding: 5, resource: depth },
          { binding: 6, resource: { buffer: drops } },
          { binding: 7, resource: { buffer: cloud } },
        ],
      }),
      drawGroup: device.createBindGroup({
        label: "particle draw",
        layout: drawLayout,
        entries: [
          ...buffers([particles, lists, uniform]),
          { binding: 3, resource: targets.sampledDepth.createView() },
          { binding: 4, resource: noise.createView() },
          { binding: 5, resource: repeat },
          { binding: 6, resource: { buffer: drops } },
          { binding: 7, resource: targets.fog.createView() },
        ],
      }),
      compositeGroup: device.createBindGroup({
        label: "particle composite",
        layout: compositeLayout,
        entries: [
          { binding: 0, resource: accumView },
          { binding: 1, resource: revealView },
        ],
      }),
      simPass: { label: "particles" } as GPUComputePassDescriptor,
      skidPass: onHdr("skid marks"),
      addPass: onHdr("particles add"),
      oitPass: {
        label: "particles oit",
        colorAttachments: [
          { view: accumView, loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] },
          { view: revealView, loadOp: "clear", storeOp: "store", clearValue: [1, 1, 1, 1] },
        ],
        depthStencilAttachment: depthAttachment,
      } as GPURenderPassDescriptor,
    };
  }

  let puffsLive = false;
  let rainOn = false;

  const uploadSkids = (): void => {
    if (skids.dirtyCount === 0) return;
    const first = Math.min(skids.dirtyCount, SKID_SEGMENTS - skids.dirtyStart);
    const bytes = SEGMENT_FLOATS * 4;
    device.queue.writeBuffer(
      segments,
      skids.dirtyStart * bytes,
      skids.data,
      skids.dirtyStart * SEGMENT_FLOATS,
      first * SEGMENT_FLOATS,
    );
    if (skids.dirtyCount > first) {
      const rest = (skids.dirtyCount - first) * SEGMENT_FLOATS;
      device.queue.writeBuffer(segments, 0, skids.data, 0, rest);
    }
    skids.uploaded();
  };

  let prewarmed = false;
  /** Spawns what was emitted and advances everything by `dt`. */
  function step(
    encoder: GPUCommandEncoder,
    globals: GPUBindGroup,
    time: number,
    dt: number,
    rain: boolean,
    frame?: Frame,
  ): void {
    if (!sized) return;
    queue.flush(time);
    puffsLive = queue.highWater > 0;
    // A flight and a stadium have their own rain (outdoor/fall.ts).
    rainOn = rain && ctx.environment.rain > 0 && !ctx.environment.air && !stadium();
    if (!puffsLive && !rainOn) return;

    if (queue.count > 0) {
      device.queue.writeBuffer(emissions, 0, queue.data, 0, queue.count * 12);
    }
    simF[0] = dt;
    simU[1] = queue.count;
    simU[2] = queue.start;
    simU[3] = queue.total;
    simU[4] = capacity;
    simU[5] = queue.highWater;
    simU[6] = rainCount;
    // Paused, the drops keep their streaks.
    if (camera && dt > 0) velocityOf(velocity, last, camera.position, dt);
    for (let c = 0; c < 3; c++) simF[8 + c] = velocity[c]! * SHUTTER;
    device.queue.writeBuffer(uniform, 0, simData);
    device.queue.writeBuffer(args, 0, resetArgs);

    encoder.clearBuffer(cloud);
    if (frame) stamp(frame, sized.simPass);
    const pass = encoder.beginComputePass(sized.simPass);
    pass.setBindGroup(0, globals);
    pass.setBindGroup(1, sized.simGroup);
    if (queue.total > 0) {
      pass.setPipeline(spawnPipeline);
      pass.dispatchWorkgroups(Math.ceil(queue.total / 64));
    }
    if (puffsLive) {
      pass.setPipeline(splatPipeline);
      pass.dispatchWorkgroups(Math.ceil(queue.highWater / 64));
      pass.setPipeline(simulatePipeline);
      pass.dispatchWorkgroups(Math.ceil(queue.highWater / 64));
    }
    if (rainOn) {
      pass.setPipeline(rainPipeline);
      pass.dispatchWorkgroups(Math.ceil(rainCount / 64));
    }
    pass.end();
  }

  const feature: Feature = {
    name: "particles",
    resize(targets) {
      sized?.textures.forEach((t) => t.destroy());
      sized = createSized(targets);
      sizedFor = targets;
      plumes?.resize(targets);
    },
    passes: {
      simulate(frame) {
        if (!sized) return;
        now = frame.time;
        const dt = Math.min(frame.dt, 0.1);
        if (demo && !prewarmed) {
          prewarmed = true;
          // One submit per step: buffer writes all land before the next submit.
          for (let t = frame.time - PREWARM_SECONDS; t < frame.time - dt; t += PREWARM_DT) {
            const encoder = device.createCommandEncoder({ label: "particle prewarm" });
            now = t;
            demo(t, PREWARM_DT);
            step(encoder, frame.globals, t, PREWARM_DT, false);
            device.queue.submit([encoder.finish()]);
          }
          now = frame.time;
        }
        demo?.(frame.time, dt);
        uploadSkids();
        step(frame.encoder, frame.globals, frame.time, dt, true, frame);
        plumes?.step(frame, dt);
      },

      opaque(frame) {
        const count = skids.visible(frame.time);
        if (!sized || count === 0) return;
        stamp(frame, sized.skidPass);
        const pass = frame.encoder.beginRenderPass(sized.skidPass);
        pass.setPipeline(skidPipeline);
        pass.setBindGroup(0, frame.globals);
        pass.setBindGroup(1, skidGroup);
        pass.draw(6, count);
        pass.end();
      },

      transparent(frame) {
        const flying = plumes?.live ?? false;
        if (!sized || (!puffsLive && !rainOn && !flying)) return;
        if (puffsLive || flying) {
          stamp(frame, sized.oitPass);
          const oit = frame.encoder.beginRenderPass(sized.oitPass);
          oit.setBindGroup(0, frame.globals);
          if (puffsLive) {
            oit.setBindGroup(1, sized.drawGroup);
            oit.setPipeline(smokePipeline);
            oit.drawIndirect(args, DRAW_SMOKE);
            oit.setPipeline(splashPipeline);
            oit.drawIndirect(args, DRAW_SPLASH);
          }
          if (flying) plumes!.draw(oit);
          oit.end();
        }
        stamp(frame, sized.addPass);
        const pass = frame.encoder.beginRenderPass(sized.addPass);
        pass.setBindGroup(0, frame.globals);
        if (puffsLive || flying) {
          pass.setPipeline(compositePipeline);
          pass.setBindGroup(1, sized.compositeGroup);
          pass.draw(3);
        }
        pass.setBindGroup(1, sized.drawGroup);
        if (puffsLive) {
          pass.setPipeline(sparkPipeline);
          pass.drawIndirect(args, DRAW_SPARK);
          pass.setPipeline(sprayPipeline);
          pass.drawIndirect(args, DRAW_SPLASH);
        }
        if (rainOn) {
          pass.setPipeline(rainDrawPipeline);
          pass.drawIndirect(args, DRAW_RAIN);
          pass.setPipeline(rainSplashPipeline);
          pass.drawIndirect(args, DRAW_RAIN_SPLASH);
        }
        pass.end();
      },
    },
    destroy() {
      plumes?.destroy();
      sized?.textures.forEach((t) => t.destroy());
      owned.forEach((r) => r.destroy());
    },
  };

  return { effects, feature };
}

const buffers = (list: GPUBuffer[]): GPUBindGroupEntry[] =>
  list.map((b, binding) => ({ binding, resource: { buffer: b } }));

const stamp = (frame: Frame, pass: GPURenderPassDescriptor | GPUComputePassDescriptor): void => {
  const writes = frame.timestamps(pass.label ?? "particles").timestampWrites;
  if (writes) pass.timestampWrites = writes;
};

/** Deterministic randomness, so a shot URL always gives the same picture. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
