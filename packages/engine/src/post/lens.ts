import type { Camera, EngineContext, Feature, Lens, Targets } from "../api";
import { texture, storage, type Slot } from "../screen/pipelines";
import shader from "./lens.wgsl?raw";
import { COC_MAX, STREAK_MAX, TILE, cocScale, lensPlan, motionScale, tapsFor } from "./lensplan";

/** Frames without use after which the textures go. */
const KEEP = 120;
/** A camera that moved further than this in one frame, in metres, was placed anew. */
const JUMP = 5;

/** The bindings of lens.wgsl, by number. */
const SLOTS: Slot[] = [
  { buffer: {} },
  texture(),
  texture("depth"),
  texture(),
  texture(),
  texture(),
  texture(),
  texture(),
  texture(),
  storage("rgba16float"),
  storage("rgba16float"),
];
const BINDINGS = {
  tile_max: [0, 2, 3, 9],
  neighbours: [0, 4, 9],
  prefilter: [0, 1, 2, 9, 10],
  gather: [0, 4, 5, 6, 9, 10],
  composite: [0, 1, 2, 7, 8, 9],
  motion: [0, 1, 2, 3, 4, 9],
};
type Entry = keyof typeof BINDINGS;
type Size = [number, number];

interface Step {
  pipeline: GPUComputePipeline;
  group: GPUBindGroup;
  size: Size;
}

/** Everything that exists only while the lens does something. */
interface Film {
  textures: GPUTexture[];
  tiles: [Step, Step];
  /** Per frame parity; without depth of field empty. `toMid` composes for the motion blur to follow. */
  dof: { prefilter: Step; gather: Step; composite: Step; toMid: Step }[];
  /** Per frame parity: from the TAA result, and from `mid`. */
  motion: { direct: Step; mid: Step | undefined }[];
  out: GPUTextureView;
  hasDof: boolean;
  hasMid: boolean;
}

const run = (pass: GPUComputePassEncoder, step: Step): void => {
  pass.setPipeline(step.pipeline);
  pass.setBindGroup(1, step.group);
  pass.dispatchWorkgroups(step.size[0], step.size[1]);
};

/**
 * Depth of field and motion blur between TAA and bloom. `input(index)` is the picture that the later
 * passes read in this frame: TAA's own while the lens does nothing.
 */
export function createLens(
  ctx: EngineContext,
  lens: Lens,
  camera: Camera,
  colors: () => [GPUTextureView, GPUTextureView],
) {
  const { device, quality } = ctx;
  const taps = tapsFor(quality.tier);
  const values = new Float32Array(8);
  const last = new Float32Array(3);
  let placed = false;

  let targets: Targets;
  let film: Film | undefined;
  let idle = 0;
  let result: GPUTextureView | undefined; // of this frame
  // Built with the first use: other games compile and allocate nothing.
  let stages: Record<Entry, { pipeline: GPUComputePipeline; layout: GPUBindGroupLayout }>;
  let uniform: GPUBuffer | undefined;

  const build = (): void => {
    uniform = device.createBuffer({
      label: "lens",
      size: values.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const module = device.createShaderModule({ label: "lens", code: ctx.common + shader });
    stages = {} as typeof stages;
    for (const entryPoint of Object.keys(BINDINGS) as Entry[]) {
      const label = `lens ${entryPoint}`;
      const layout = device.createBindGroupLayout({
        label,
        entries: BINDINGS[entryPoint].map((binding) => ({
          ...SLOTS[binding],
          binding,
          visibility: GPUShaderStage.COMPUTE,
        })),
      });
      const constants: Record<string, number> = {};
      if (entryPoint === "gather") constants.GATHER_TAPS = taps.gather;
      if (entryPoint === "motion") constants.MOTION_TAPS = taps.motion;
      const pipeline = device.createComputePipeline({
        label,
        layout: device.createPipelineLayout({ bindGroupLayouts: [ctx.globalsLayout, layout] }),
        compute: { module, entryPoint, constants },
      });
      stages[entryPoint] = { pipeline, layout };
    }
  };

  const drop = (): void => {
    film?.textures.forEach((t) => t.destroy());
    film = undefined;
  };

  const allocate = (hasDof: boolean, hasMid: boolean): Film => {
    if (!uniform) build();
    const textures: GPUTexture[] = [];
    const create = (label: string, size: Size): GPUTextureView => {
      const sheet = device.createTexture({
        label: `lens ${label}`,
        format: "rgba16float",
        size,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
      });
      textures.push(sheet);
      return sheet.createView();
    };
    const step = (entry: Entry, size: Size, resources: Record<number, GPUTextureView>): Step => ({
      pipeline: stages[entry].pipeline,
      group: device.createBindGroup({
        label: `lens ${entry}`,
        layout: stages[entry].layout,
        entries: BINDINGS[entry].map((binding) => ({
          binding,
          resource: binding === 0 ? { buffer: uniform! } : resources[binding]!,
        })),
      }),
      size: [Math.ceil(size[0] / 8), Math.ceil(size[1] / 8)],
    });

    const full: Size = [targets.outputWidth, targets.outputHeight];
    const half: Size = [Math.ceil(full[0] / 2), Math.ceil(full[1] / 2)];
    const small: Size = [Math.ceil(full[0] / TILE), Math.ceil(full[1] / TILE)];
    const depth = targets.depth.createView();
    const velocity = targets.velocity.createView();
    const sources = colors();
    const out = create("out", full);
    const mid = hasMid ? create("focus", full) : undefined;
    const raw = create("tiles", small);
    const tiles = create("neighbours", small);
    const next: Film = {
      textures,
      out,
      hasDof,
      hasMid,
      tiles: [
        step("tile_max", small, { 2: depth, 3: velocity, 9: raw }),
        step("neighbours", small, { 4: raw, 9: tiles }),
      ],
      dof: [],
      motion: sources.map((source) => ({
        direct: step("motion", full, { 1: source, 2: depth, 3: velocity, 4: tiles, 9: out }),
        mid: mid && step("motion", full, { 1: mid, 2: depth, 3: velocity, 4: tiles, 9: out }),
      })),
    };
    if (!hasDof) return next;
    const near = create("near", half);
    const far = create("far", half);
    const nearBlur = create("near blur", half);
    const farBlur = create("far blur", half);
    const gather = step("gather", half, { 4: tiles, 5: near, 6: far, 9: nearBlur, 10: farBlur });
    next.dof = sources.map((source) => {
      const to = (target: GPUTextureView): Step =>
        step("composite", full, { 1: source, 2: depth, 7: nearBlur, 8: farBlur, 9: target });
      const direct = to(out);
      return {
        prefilter: step("prefilter", half, { 1: source, 2: depth, 9: near, 10: far }),
        gather,
        composite: direct,
        toMid: mid ? to(mid) : direct,
      };
    });
    return next;
  };

  const desc: GPUComputePassDescriptor = { label: "lens" };
  const feature: Feature = {
    name: "lens",
    prepare() {
      if (!uniform) build();
    },
    resize(next) {
      targets = next;
      drop();
      result = undefined;
    },
    passes: {
      post(frame) {
        const p = camera.position;
        const dx = p[0]! - last[0]!;
        const dy = p[1]! - last[1]!;
        const dz = p[2]! - last[2]!;
        const jumped = lens.cut || !placed || dx * dx + dy * dy + dz * dz > JUMP * JUMP;
        last.set(p);
        placed = true;

        const { dof, motion } = lensPlan(lens, frame.dt, jumped);
        result = undefined;
        if (!dof && !motion) {
          if (film && ++idle > KEEP) drop();
          return;
        }
        idle = 0;
        const both = dof && motion;
        if (!film || (dof && !film.hasDof) || (both && !film.hasMid)) {
          const hasDof = dof || (film?.hasDof ?? false);
          const hasMid = both || (film?.hasMid ?? false);
          drop();
          film = allocate(hasDof, hasMid);
        }

        const width = targets.outputWidth;
        const height = targets.outputHeight;
        const motionMax = 0.5 * STREAK_MAX * width;
        const cocMax = COC_MAX * height;
        values[0] = dof ? 1 / lens.focus : 0;
        values[1] = dof ? cocScale(lens.aperture, camera.fov, height) : 0;
        values[2] = cocMax;
        values[3] = motion ? motionScale(lens.shutter, lens.speed, frame.dt) : 0;
        values[4] = motionMax;
        values[5] = Math.ceil(Math.max(motion ? motionMax : 0, dof ? cocMax : 0) / TILE);
        values[6] = width;
        values[7] = height;
        device.queue.writeBuffer(uniform!, 0, values);

        const i = frame.index & 1;
        Object.assign(desc, frame.timestamps("lens"));
        const pass = frame.encoder.beginComputePass(desc);
        pass.setBindGroup(0, frame.globals);
        run(pass, film.tiles[0]);
        run(pass, film.tiles[1]);
        if (dof) {
          const d = film.dof[i]!;
          run(pass, d.prefilter);
          run(pass, d.gather);
          run(pass, motion ? d.toMid : d.composite);
        }
        if (motion) run(pass, dof ? film.motion[i]!.mid! : film.motion[i]!.direct);
        pass.end();
        result = film.out;
      },
    },
    destroy() {
      drop();
      uniform?.destroy();
    },
  };
  return { feature, input: (index: number): GPUTextureView => result ?? colors()[index & 1]! };
}
