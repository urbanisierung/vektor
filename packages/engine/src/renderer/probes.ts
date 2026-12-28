/** Reflection probes: captures the static scene from points, a few faces a frame, and blurs it. */
import {
  type EngineContext,
  type Frame,
  MAX_PROBES,
  type ReflectionProbe,
  type Rgb,
  isLean,
} from "../api";
import { type Mat4, mat4 } from "../math";
import { type DrawList } from "./cull";
import { BatchFlag } from "./geometry";
import { type GlobalsView } from "./globals";
import { createPrefilter, FILTER_FORMAT, filteredMips } from "./prefilter";
import lookupShader from "./probes.wgsl?raw";

/** WGSL for every pass that looks into the probes (needs `probeLayoutEntries` in group 2). */
export const probeLookup = lookupShader;

export const probeLayoutEntries = (visibility: number): GPUBindGroupLayoutEntry[] => [
  { binding: 2, visibility, buffer: { type: "uniform" } },
  { binding: 3, visibility, texture: { viewDimension: "cube-array" } },
  { binding: 4, visibility, sampler: {} },
];

const FORMAT = FILTER_FORMAT;
const NEAR = 0.05;
const PROBE_FLOATS = 12;
const HEADER_FLOATS = 4;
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
 * What to capture each frame: every probe once, nearest first and whole unless `most` allows fewer faces, then one face per frame round robin.
 * The returned step is reused.
 */
export function createSchedule() {
  const done = new Uint8Array(MAX_PROBES);
  let begun = -1; // the probe of which some faces are there
  let faces = 0;
  let stale = false; // some of its faces are of before the last restart
  let probe = 0;
  let face = 0;
  const step = { probe: 0, face: 0, faces: 0, filter: false };
  return {
    /** Whether each of `count` probes was captured once. */
    whole(count: number): boolean {
      const missing = done.indexOf(0);
      return missing < 0 || missing >= count;
    },
    /** Everything again. A probe that is half captured is finished first: `restart` may come every frame. */
    restart(): void {
      done.fill(0);
      stale = begun >= 0;
      probe = 0;
      face = 0;
    },
    next(
      probes: readonly { position: ArrayLike<number> }[],
      camera: ArrayLike<number>,
      most = 6,
    ): Readonly<typeof step> {
      let nearest = begun;
      let best = Infinity;
      const open = begun < 0 ? probes.length : 0;
      for (let i = 0; i < open; i++) {
        const at = probes[i]!.position;
        const d = Math.hypot(at[0]! - camera[0]!, at[1]! - camera[1]!, at[2]! - camera[2]!);
        if (!done[i] && d < best) {
          nearest = i;
          best = d;
        }
      }
      if (nearest >= 0) {
        step.probe = nearest;
        step.face = faces;
        step.faces = Math.min(most, 6 - faces);
        faces += step.faces;
        step.filter = faces === 6;
        begun = step.filter ? -1 : nearest;
        if (step.filter) {
          done[nearest] = +!stale;
          faces = 0;
          stale = false;
        }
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
  draw(pass: GPURenderPassEncoder, list: DrawList, face: number): void;
  /** Before the face's pass, for what is not in the list. */
  cull(
    encoder: GPUCommandEncoder,
    face: number,
    viewProj: Float32Array<ArrayBuffer>,
    position: Rgb,
  ): void;
}

export function createProbes(ctx: EngineContext, host: CaptureHost, share: () => number) {
  const { device } = ctx;
  const size = isLean(ctx.quality.tier) ? 64 : ctx.quality.tier === "ultra" ? 256 : 128;
  const captureMips = Math.log2(size) + 1;
  // Down to 4 texels: roughness 0 to 1, then irradiance.
  const probeMips = filteredMips(size);
  const texture = GPUTextureUsage.TEXTURE_BINDING;
  const storage = GPUTextureUsage.STORAGE_BINDING;
  const attachment = GPUTextureUsage.RENDER_ATTACHMENT;

  const prefilter = createPrefilter(ctx, size);
  const { sampler } = prefilter;
  const data = new ArrayBuffer((HEADER_FLOATS + MAX_PROBES * PROBE_FLOATS) * 4);
  const floats = new Float32Array(data);
  const uniforms = device.createBuffer({
    label: "probes",
    size: data.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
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
    const depthView = depth.createView();
    const chain = prefilter.chain(cube);
    const filters = Array.from({ length: count }, (_, probe) =>
      prefilter.steps(cube, maps, probe * 6),
    );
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
  let schedule = createSchedule();
  let step: ReturnType<typeof schedule.next> | undefined; // the next capture, once chosen
  const restart = (): void => {
    schedule.restart();
    step = undefined;
  };
  const plan = (camera: ArrayLike<number>) =>
    (step ??= schedule.next(probes, camera, share() < 1 ? 1 : 6));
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
    schedule = createSchedule();
    step = undefined;
  }
  set([]);

  return {
    set,
    /** The scene changed: capture everything again. What is there stays in use meanwhile. */
    restart,
    /** Whether some probe shows nothing yet. */
    get waiting(): boolean {
      return !schedule.whole(probes.length);
    },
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
        host.cull(frame.encoder, face, viewProj, position);
        const desc = capture.passes[face]!;
        Object.assign(desc, frame.timestamps(desc.label!));
        const pass = frame.encoder.beginRenderPass(desc);
        pass.setBindGroup(0, view.group);
        pass.setBindGroup(2, capture.screen);
        host.draw(pass, list, face);
        pass.end();
      }
      if (!now.filter) return;

      Object.assign(filterPass, frame.timestamps("probe filter"));
      const pass = frame.encoder.beginComputePass(filterPass);
      prefilter.downsample(pass, capture.chain, size);
      prefilter.filter(pass, capture.filters[now.probe]!);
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
      prefilter.destroy();
    },
  };
}
