/** Dust, spray, chips and trails (`Effects.plume`): particles whose look the game describes. */
import { type EngineContext, type Frame, MAX_PLUMES, type Plume, type Targets } from "../api";
import { createEmitQueue, EMISSION_FLOATS } from "./cpu";
import types from "./plumes.wgsl?raw";
import drawShader from "./plumes_draw.wgsl?raw";
import stepShader from "./plumes_step.wgsl?raw";

const PLUME_BYTES = 80;
const LOOK_FLOATS = 12;
const MAX_SOURCES = 640;
const DRAW_CLOUD = 0;
const DRAW_THIN = 16;
/** Steps kept of frames that were not drawn. */
const MAX_UNDRAWN = 240;

const entries = (list: GPUBuffer[]): GPUBindGroupEntry[] =>
  list.map((it, binding) => ({ binding, resource: { buffer: it } }));

/** What one frame throws, as `createEmitQueue` leaves it. */
interface Thrown {
  data: Float32Array<ArrayBuffer>;
  count: number;
  total: number;
  start: number;
  highWater: number;
}

/** The table of looks as plumes.wgsl reads it. */
export function packLooks(looks: readonly Plume[]): Float32Array<ArrayBuffer> {
  if (looks.length > MAX_PLUMES)
    throw new RangeError(`${looks.length} plumes, at most ${MAX_PLUMES}`);
  const data = new Float32Array(MAX_PLUMES * LOOK_FLOATS);
  const words = new Uint32Array(data.buffer);
  looks.forEach((it, i) => {
    const o = i * LOOK_FLOATS;
    const { size, grows, life, rise, drag, carry, spread } = it;
    data.set([...it.color, it.thick, size, grows, life, rise, drag, carry, spread], o);
    words[o + 11] = it.form;
  });
  return data;
}

export function createPlumes(
  { device, common, globalsLayout, quality }: EngineContext,
  looks: readonly Plume[],
  noise: GPUTexture,
  repeat: GPUSampler,
) {
  const capacity = Math.min(24_576, quality.maxParticles);
  const lives = looks.map((it) => it.life);
  const queue = createEmitQueue(capacity, undefined, lives, MAX_SOURCES);
  const table = packLooks(looks);

  const { STORAGE, UNIFORM, INDIRECT, COPY_DST } = GPUBufferUsage;
  const buffer = (label: string, size: number, usage: number): GPUBuffer =>
    device.createBuffer({ label, size, usage: usage | COPY_DST });
  const plumes = buffer("plumes", capacity * PLUME_BYTES, STORAGE);
  const sources = buffer("plume sources", queue.data.byteLength, STORAGE);
  const lists = buffer("plume lists", capacity * 2 * 4, STORAGE);
  const args = buffer("plume draws", 32, STORAGE | INDIRECT);
  const uniform = buffer("plume step", 32, UNIFORM);
  const lookBuffer = buffer("plume looks", table.byteLength, STORAGE);
  device.queue.writeBuffer(lookBuffer, 0, table);
  const resetArgs = new Uint32Array([6, 0, 0, 0, 6, 0, 0, 0]);
  const stepData = new ArrayBuffer(32);
  const stepF = new Float32Array(stepData);
  const stepU = new Uint32Array(stepData);

  const { COMPUTE: C, VERTEX: V, FRAGMENT: F } = GPUShaderStage;
  const written: GPUBufferBindingLayout = { type: "storage" };
  const read: GPUBufferBindingLayout = { type: "read-only-storage" };
  const stepLayout = device.createBindGroupLayout({
    label: "plume step",
    entries: [written, read, written, written, { type: "uniform" as const }, read].map(
      (layout, binding) => ({ binding, visibility: C, buffer: layout }),
    ),
  });
  const drawLayout = device.createBindGroupLayout({
    label: "plume draw",
    entries: [
      { binding: 0, visibility: V, buffer: read },
      { binding: 1, visibility: V, buffer: read },
      { binding: 2, visibility: V, buffer: { type: "uniform" } },
      { binding: 3, visibility: V, buffer: read },
      { binding: 4, visibility: F, texture: { sampleType: "depth" } },
      { binding: 5, visibility: F, texture: {} },
      { binding: 6, visibility: F, sampler: {} },
      { binding: 7, visibility: F, texture: { viewDimension: "3d" } },
    ],
  });
  const layoutOf = (own: GPUBindGroupLayout): GPUPipelineLayout =>
    device.createPipelineLayout({ bindGroupLayouts: [globalsLayout, own] });

  const stepModule = device.createShaderModule({
    label: "plume step",
    code: common + types + stepShader,
  });
  const stepPipelineLayout = layoutOf(stepLayout);
  const compute = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({
      label: `plume ${entryPoint}`,
      layout: stepPipelineLayout,
      compute: { module: stepModule, entryPoint },
    });
  const spawn = compute("spawn");
  const simulate = compute("simulate");

  const drawModule = device.createShaderModule({
    label: "plume draw",
    code: common + types + drawShader,
  });
  const drawPipelineLayout = layoutOf(drawLayout);
  const add: GPUBlendComponent = { srcFactor: "one", dstFactor: "one" };
  // The targets of the smoke in index.ts, so that both are blended as one.
  const pipeline = (name: "cloud" | "thin"): GPURenderPipeline =>
    device.createRenderPipeline({
      label: `plume ${name}`,
      layout: drawPipelineLayout,
      vertex: { module: drawModule, entryPoint: `${name}_vs` },
      fragment: {
        module: drawModule,
        entryPoint: `${name}_fs`,
        targets: [
          { format: "rgba16float", blend: { color: add, alpha: add } },
          {
            format: "r8unorm",
            blend: {
              color: { srcFactor: "zero", dstFactor: "one-minus-src" },
              alpha: { srcFactor: "zero", dstFactor: "one" },
            },
          },
        ],
      },
      depthStencil: {
        format: "depth32float",
        depthWriteEnabled: false,
        depthCompare: "greater",
      },
    });
  const clouds = pipeline("cloud");
  const thin = pipeline("thin");

  const stepGroup = device.createBindGroup({
    label: "plume step",
    layout: stepLayout,
    entries: entries([plumes, sources, lists, args, uniform, lookBuffer]),
  });
  let drawGroup: GPUBindGroup | undefined;
  const stepPass: GPUComputePassDescriptor = { label: "plumes" };

  let drawn = false;
  /** Seconds that the plumes have seen. */
  let clock = 0;
  const backlog: (Thrown & { dt: number })[] = [];
  const advance = (
    encoder: GPUCommandEncoder,
    globals: GPUBindGroup,
    thrown: Thrown,
    dt: number,
  ): void => {
    if (thrown.highWater === 0) return;
    if (thrown.count > 0)
      device.queue.writeBuffer(sources, 0, thrown.data, 0, thrown.count * EMISSION_FLOATS);
    stepF[0] = dt;
    stepU[1] = thrown.count;
    stepU[2] = thrown.start;
    stepU[3] = thrown.total;
    stepU[4] = capacity;
    stepU[5] = thrown.highWater;
    device.queue.writeBuffer(uniform, 0, stepData);
    device.queue.writeBuffer(args, 0, resetArgs);
    const pass = encoder.beginComputePass(stepPass);
    pass.setBindGroup(0, globals);
    pass.setBindGroup(1, stepGroup);
    if (thrown.total > 0) {
      pass.setPipeline(spawn);
      pass.dispatchWorkgroups(Math.ceil(thrown.total / 64));
    }
    pass.setPipeline(simulate);
    pass.dispatchWorkgroups(Math.ceil(thrown.highWater / 64));
    pass.end();
  };

  return {
    live: false,
    emit(
      look: number,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      amount: number,
      floor: number,
      thick = 1,
    ): void {
      if (look >= 0 && look < looks.length)
        queue.emit(look, x, y, z, vx, vy, vz, amount, floor, thick);
    },
    resize(targets: Targets): void {
      drawGroup = device.createBindGroup({
        label: "plume draw",
        layout: drawLayout,
        entries: [
          ...entries([plumes, lists, uniform, lookBuffer]),
          { binding: 4, resource: targets.sampledDepth.createView() },
          { binding: 5, resource: noise.createView() },
          { binding: 6, resource: repeat },
          { binding: 7, resource: targets.fog.createView() },
        ],
      });
    },
    /** For stills: a frame of `dt` passed and was not drawn. What it threw flies when the next one is. */
    undrawn(dt: number): void {
      if (drawn) {
        drawn = false;
        return;
      }
      clock += dt;
      queue.flush(clock);
      const { count, total, start, highWater } = queue;
      const data = queue.data.slice(0, count * EMISSION_FLOATS);
      backlog.push({ data, count, total, start, highWater, dt });
      if (backlog.length > MAX_UNDRAWN) backlog.shift();
    },
    step(frame: Frame, dt: number): void {
      drawn = true;
      // One submit each: buffer writes all land before the next submit.
      for (const it of backlog.splice(0)) {
        const encoder = device.createCommandEncoder({ label: "plumes undrawn" });
        advance(encoder, frame.globals, it, it.dt);
        device.queue.submit([encoder.finish()]);
      }
      clock += dt;
      queue.flush(clock);
      this.live = queue.highWater > 0;
      if (!this.live) return;
      const writes = frame.timestamps("plumes").timestampWrites;
      if (writes) stepPass.timestampWrites = writes as GPUComputePassTimestampWrites;
      advance(frame.encoder, frame.globals, queue, dt);
    },
    /** Into the pass of the smoke, with the globals set. */
    draw(pass: GPURenderPassEncoder): void {
      if (!drawGroup) return;
      pass.setBindGroup(1, drawGroup);
      pass.setPipeline(clouds);
      pass.drawIndirect(args, DRAW_CLOUD);
      pass.setPipeline(thin);
      pass.drawIndirect(args, DRAW_THIN);
    },
    destroy(): void {
      for (const it of [plumes, sources, lists, args, uniform, lookBuffer]) it.destroy();
    },
  };
}
