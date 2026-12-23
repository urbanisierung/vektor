/** Reflection probes: captures the static scene from points, a few faces a frame, and blurs it. */
import { type EngineContext, type Frame, MAX_PROBES, type ReflectionProbe, type Rgb } from "../api";
import { type Mat4, mat4 } from "../math";
import { type DrawList } from "./cull";
import { BatchFlag } from "./geometry";
import { type GlobalsView } from "./globals";
import prefilterShader from "./prefilter.wgsl?raw";
import lookupShader from "./probes.wgsl?raw";

/** WGSL for every pass that looks into the probes (needs `probeLayoutEntries` in group 2). */
export const probeLookup = lookupShader;

export const probeLayoutEntries = (visibility: number): GPUBindGroupLayoutEntry[] => [
  { binding: 2, visibility, buffer: { type: "uniform" } },
  { binding: 3, visibility, texture: { viewDimension: "cube-array" } },
  { binding: 4, visibility, sampler: {} },
];

const FORMAT: GPUTextureFormat = "rgba16float";
const NEAR = 0.05;
const PROBE_FLOATS = 12;
const HEADER_FLOATS = 4;
/** Face size of the mip that irradiance is summed from. */
const IRRADIANCE_SOURCE = 8;
/** Right and down of each cube face's image, in WebGPU's face order; forward is the face's axis. */
const FACES = [
  { forward: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
  { forward: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },
  { forward: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  { forward: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },
  { forward: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
  { forward: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] },
] as const;

const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number =>
  a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/**
 * view_proj of one face: 90 degrees, reversed infinite depth. Cube faces are seen mirrored compared
 * with a camera, so triangles wind clockwise in them.
 */
export function faceViewProj(out: Mat4, face: number, eye: ArrayLike<number>, near: number): Mat4 {
  const { forward, right, down } = FACES[face]!;
  out.fill(0);
  for (let c = 0; c < 3; c++) {
    out[c * 4] = right[c]!;
    out[c * 4 + 1] = -down[c]!;
    out[c * 4 + 3] = forward[c]!;
  }
  out[12] = -dot(right, eye);
  out[13] = dot(down, eye);
  out[14] = near;
  out[15] = -dot(forward, eye);
  return out;
}

/** Mirrors the box projection in probes.wgsl. */
export function boxDirection(
  out: [number, number, number],
  p: ArrayLike<number>,
  r: ArrayLike<number>,
  { position, min, max }: ReflectionProbe,
): void {
  let t = Infinity;
  for (let i = 0; i < 3; i++) {
    out[i] = Math.min(Math.max(p[i]!, min[i]!), max[i]!);
    if (r[i] !== 0) t = Math.min(t, ((r[i]! > 0 ? max[i]! : min[i]!) - out[i]!) / r[i]!);
  }
  for (let i = 0; i < 3; i++) out[i] = out[i]! + r[i]! * t - position[i]!;
}

const FADE = [1.5, 0.3, 1.5] as const;

/** Mirrors the blend weight in probes.wgsl. */
export function probeWeight(p: ArrayLike<number>, { min, max }: ReflectionProbe): number {
  const beyond = FADE.map((fade, i) => Math.max(min[i]! - p[i]!, p[i]! - max[i]!, 0) / fade);
  const d = Math.min(Math.hypot(...beyond), 1);
  return 1 - d * d * (3 - 2 * d);
}

/**
 * What to capture each frame: every probe whole, nearest first, then one face per frame round robin.
 * The returned step is reused.
 */
export function createSchedule() {
  const done = new Uint8Array(MAX_PROBES);
  let probe = 0;
  let face = 0;
  const step = { probe: 0, face: 0, faces: 0, filter: false };
  return {
    restart(): void {
      done.fill(0);
      probe = 0;
      face = 0;
    },
    next(
      probes: readonly { position: ArrayLike<number> }[],
      camera: ArrayLike<number>,
    ): Readonly<typeof step> {
      let nearest = -1;
      let best = Infinity;
      for (let i = 0; i < probes.length; i++) {
        const at = probes[i]!.position;
        const d = Math.hypot(at[0]! - camera[0]!, at[1]! - camera[1]!, at[2]! - camera[2]!);
        if (!done[i] && d < best) {
          nearest = i;
          best = d;
        }
      }
      if (nearest >= 0) {
        done[nearest] = 1;
        step.probe = nearest;
        step.face = 0;
        step.faces = 6;
        step.filter = true;
        return step;
      }
      step.probe = probe;
      step.face = face;
      step.faces = 1;
      step.filter = face === 5;
      face = (face + 1) % 6;
      if (face === 0) probe = (probe + 1) % probes.length;
      return step;
    },
  };
}

export interface CaptureHost {
  createView(): GlobalsView;
  createDrawList(label: string, options: { maxViews: number }): DrawList;
  /** Group 2 of the opaque shading, with these as its occlusion and reflection maps. */
  screenGroup(occlusion: GPUTextureView, reflections: GPUTextureView): GPUBindGroup;
  /** Draws a face's list with the capture variant of the opaque pipeline. */
  draw(pass: GPURenderPassEncoder, list: DrawList): void;
}

/** Six layers of one mip level. */
const mipFaces = (of: GPUTexture, level: number, layer = 0): GPUTextureView =>
  of.createView({
    dimension: "2d-array",
    baseMipLevel: level,
    mipLevelCount: 1,
    baseArrayLayer: layer,
    arrayLayerCount: 6,
  });

/** A filter step over six square faces. */
function dispatch(pass: GPUComputePassEncoder, group: GPUBindGroup, texels: number): void {
  pass.setBindGroup(1, group);
  pass.dispatchWorkgroups(Math.ceil(texels / 8), Math.ceil(texels / 8), 6);
}

export function createProbes(ctx: EngineContext, host: CaptureHost) {
  const { device } = ctx;
  const size = ctx.quality.tier === "low" ? 64 : ctx.quality.tier === "ultra" ? 256 : 128;
  const captureMips = Math.log2(size) + 1;
  // Down to 4 texels: roughness 0 to 1, then irradiance.
  const probeMips = Math.log2(size) - 1;
  const texture = GPUTextureUsage.TEXTURE_BINDING;
  const storage = GPUTextureUsage.STORAGE_BINDING;
  const attachment = GPUTextureUsage.RENDER_ATTACHMENT;

  const sampler = device.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const data = new ArrayBuffer((HEADER_FLOATS + MAX_PROBES * PROBE_FLOATS) * 4);
  const floats = new Float32Array(data);
  const uniforms = device.createBuffer({
    label: "probes",
    size: data.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const compute = GPUShaderStage.COMPUTE;
  const stored: GPUStorageTextureBindingLayout = { format: FORMAT, viewDimension: "2d-array" };
  const faceLayout = device.createBindGroupLayout({
    label: "probe faces",
    entries: [
      { binding: 0, visibility: compute, texture: { viewDimension: "2d-array" } },
      { binding: 1, visibility: compute, storageTexture: stored },
    ],
  });
  const specularLayout = device.createBindGroupLayout({
    label: "probe specular",
    entries: [
      { binding: 1, visibility: compute, storageTexture: stored },
      { binding: 2, visibility: compute, texture: { viewDimension: "cube" } },
      { binding: 3, visibility: compute, sampler: {} },
      { binding: 4, visibility: compute, buffer: { type: "uniform" } },
    ],
  });
  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const module = device.createShaderModule({
    label: "prefilter",
    code: ctx.common + prefilterShader,
  });
  const pipelineFor = (entryPoint: string, layout: GPUBindGroupLayout): GPUComputePipeline =>
    device.createComputePipeline({
      label: `probe ${entryPoint}`,
      layout: device.createPipelineLayout({ bindGroupLayouts: [noneLayout, layout] }),
      compute: { module, entryPoint },
    });
  const downsample = pipelineFor("downsample", faceLayout);
  const irradiance = pipelineFor("irradiance", faceLayout);
  const specular = pipelineFor("specular", specularLayout);

  // One per roughness mip, written once.
  const roughness = Array.from({ length: probeMips - 1 }, (_, mip) => {
    const buffer = device.createBuffer({
      label: "probe roughness",
      size: 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(buffer, 0, new Float32Array([mip / (probeMips - 2)]));
    return buffer;
  });

  /** Everything that exists only while there are probes. */
  function createCapture(count: number, maps: GPUTexture) {
    const cube = device.createTexture({
      label: "probe capture",
      format: FORMAT,
      size: [size, size, 6],
      mipLevelCount: captureMips,
      usage: texture | storage | attachment,
    });
    const depth = device.createTexture({
      label: "probe depth",
      format: "depth32float",
      size: [size, size],
      usage: attachment,
    });
    const zero = device.createTexture({
      label: "probe blank",
      format: "rgba8unorm",
      size: [1, 1],
      usage: texture,
    });
    const group = (
      layout: GPUBindGroupLayout,
      entries: [number, GPUBindingResource][],
    ): GPUBindGroup =>
      device.createBindGroup({
        label: "probe filter",
        layout,
        entries: entries.map(([binding, resource]) => ({ binding, resource })),
      });
    const faces = (from: number, to: GPUTextureView): GPUBindGroup =>
      group(faceLayout, [
        [0, mipFaces(cube, from)],
        [1, to],
      ]);
    const source = cube.createView({ dimension: "cube" });
    const depthView = depth.createView();
    const chain = Array.from({ length: captureMips - 1 }, (_, i) =>
      faces(i, mipFaces(cube, i + 1)),
    );
    const filters = Array.from({ length: count }, (_, probe) => ({
      specular: roughness.map((buffer, level) =>
        group(specularLayout, [
          [1, mipFaces(maps, level, probe * 6)],
          [2, source],
          [3, sampler],
          [4, { buffer }],
        ]),
      ),
      irradiance: faces(
        Math.log2(size / IRRADIANCE_SOURCE),
        mipFaces(maps, probeMips - 1, probe * 6),
      ),
    }));
    const passes = Array.from({ length: 6 }, (_, face): GPURenderPassDescriptor => ({
      label: `probe face ${face}`,
      colorAttachments: [
        {
          view: cube.createView({
            dimension: "2d",
            baseMipLevel: 0,
            mipLevelCount: 1,
            baseArrayLayer: face,
            arrayLayerCount: 1,
          }),
          loadOp: "clear",
          storeOp: "store",
        },
      ],
      depthStencilAttachment: {
        view: depthView,
        depthClearValue: 0,
        depthLoadOp: "clear",
        depthStoreOp: "discard",
      },
    }));
    const blank = zero.createView();
    const screen = host.screenGroup(blank, blank);
    const views = Array.from({ length: 6 }, () => host.createView());
    const lists = Array.from({ length: 6 }, (_, i) =>
      host.createDrawList(`probe face ${i}`, { maxViews: 1 }),
    );
    return {
      chain,
      filters,
      passes,
      screen,
      views,
      lists,
      destroy(): void {
        for (const t of [cube, depth, zero]) t.destroy();
        for (const v of views) v.destroy();
        for (const l of lists) l.destroy();
      },
    };
  }

  let probes: readonly ReflectionProbe[] = [];
  let maps: GPUTexture;
  let entries: GPUBindGroupEntry[];
  let capture: ReturnType<typeof createCapture> | undefined;
  let version = 0;
  let dirty = false; // a probe became valid since the last upload
  const schedule = createSchedule();
  let step: ReturnType<typeof schedule.next> | undefined; // the next capture, once chosen
  const restart = (): void => {
    schedule.restart();
    step = undefined;
  };
  const plan = (camera: ArrayLike<number>) => (step ??= schedule.next(probes, camera));
  const viewProj = mat4();
  const filterPass: GPUComputePassDescriptor = { label: "probe filter" };

  function set(list: readonly ReflectionProbe[]): void {
    if (list.length > MAX_PROBES) throw new RangeError(`more than ${MAX_PROBES} probes`);
    capture?.destroy();
    maps?.destroy();
    probes = list.map(({ position, min, max }) => ({
      position: [...position],
      min: [...min],
      max: [...max],
    }));
    // Without probes a single texel stands in, which the lookup never reads.
    const count = probes.length;
    maps = device.createTexture({
      label: "probe maps",
      format: FORMAT,
      size: count ? [size, size, count * 6] : [1, 1, 6],
      mipLevelCount: count ? probeMips : 1,
      usage: count ? texture | storage : texture,
    });
    entries = [
      { binding: 2, resource: { buffer: uniforms } },
      { binding: 3, resource: maps.createView({ dimension: "cube-array" }) },
      { binding: 4, resource: sampler },
    ];
    floats.fill(0);
    new Uint32Array(data)[0] = count;
    floats[1] = probeMips - 2;
    probes.forEach(({ position, min, max }, i) => {
      const o = HEADER_FLOATS + i * PROBE_FLOATS;
      floats.set(position, o);
      floats.set(min, o + 4);
      floats.set(max, o + 8);
    });
    // At once, not in record(), which may be held: the old flags would point at the new, black maps.
    device.queue.writeBuffer(uniforms, 0, data);
    dirty = false;
    version++;
    // After `entries`: the capture's bind group holds them.
    capture = count ? createCapture(count, maps) : undefined;
    restart();
  }
  set([]);

  return {
    set,
    /** The scene changed: capture everything again. What is there stays in use meanwhile. */
    restart,
    /** Where the frame's `record` will capture, so that the light there can be made ready. */
    upcoming: (camera: ArrayLike<number>): Rgb | undefined =>
      capture && probes[plan(camera).probe]!.position,
    /** Bindings 2 to 4 of group 2; rebuild bind groups when `version` changes. */
    get entries(): GPUBindGroupEntry[] {
      return entries;
    },
    get version(): number {
      return version;
    },
    /** Once per frame, after the lights and the geometry are up to date. */
    record(frame: Frame, camera: ArrayLike<number>): void {
      // Flags set last frame go up only now: this frame's captures must not read an unwritten probe.
      if (dirty) {
        dirty = false;
        device.queue.writeBuffer(uniforms, 0, data);
      }
      if (!capture) return;
      const now = plan(camera);
      step = undefined;
      const { position } = probes[now.probe]!;
      const required = BatchFlag.visible | BatchFlag.opaque | BatchFlag.static;
      for (let face = now.face; face < now.face + now.faces; face++) {
        const list = capture.lists[face]!;
        const view = capture.views[face]!;
        faceViewProj(viewProj, face, position, NEAR);
        view.write(viewProj, position, size);
        list.setView(0, viewProj, position, required, 0, true);
        list.record(frame.encoder, 1);
        const desc = capture.passes[face]!;
        Object.assign(desc, frame.timestamps(desc.label!));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setBindGroup(0, view.group);
        pass.setBindGroup(2, capture.screen);
        host.draw(pass, list);
        pass.end();
      }
      if (!now.filter) return;

      Object.assign(filterPass, frame.timestamps("probe filter"));
      const pass = frame.encoder.beginComputePass(filterPass);
      pass.setBindGroup(0, none);
      pass.setPipeline(downsample);
      for (let i = 0; i < capture.chain.length; i++) {
        dispatch(pass, capture.chain[i]!, size >> (i + 1));
      }
      const filter = capture.filters[now.probe]!;
      pass.setPipeline(specular);
      for (let level = 0; level < filter.specular.length; level++) {
        dispatch(pass, filter.specular[level]!, size >> level);
      }
      pass.setPipeline(irradiance);
      dispatch(pass, filter.irradiance, size >> (probeMips - 1));
      pass.end();

      const valid = HEADER_FLOATS + now.probe * PROBE_FLOATS + 3;
      if (floats[valid] === 0) {
        floats[valid] = 1;
        dirty = true;
      }
    },
    destroy(): void {
      capture?.destroy();
      maps.destroy();
      uniforms.destroy();
      for (const b of roughness) b.destroy();
    },
  };
}
