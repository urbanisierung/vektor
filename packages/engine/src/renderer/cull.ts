/** GPU culling of the piece table for several views at once, ending in one indirect draw. */
import { type EngineContext } from "../api";
import shader from "./cull.wgsl?raw";
import { type Geometry } from "./geometry";
import { type Pyramid } from "./hiz";
import { CLUSTER_TRIANGLES } from "./meshlets";
import { ALL_ROOMS } from "./rooms";

/** Per view in `DrawList.views`: view_proj, camera position, cone on, two flag masks and the rooms (u32), pad. */
const VIEW_FLOATS = 24;
const GPU_VIEW_FLOATS = 32;
const ARGUMENT_WORDS = 6;
const INSTANCE_WORD = 1;
const REJECTED_WORD = 5;
const WORKGROUP = 64;
/** The visible list keeps the view in the top 8 bits. */
const MAX_VIEWS = 256;
/** The `Occlusion` struct of cull.wgsl. */
const OCCLUSION_FLOATS = 20;

/**
 * Writes the six planes (normal towards the inside, distance) of a view_proj with depth in 0..1,
 * perspective or orthographic. An infinite far plane has no normal and passes everything.
 */
export function frustumPlanes(
  out: Float32Array,
  offset: number,
  m: ArrayLike<number>,
  at = 0,
): void {
  for (let plane = 0; plane < 6; plane++) {
    const row = plane >> 1; // x, y, z
    const sign = plane & 1 ? -1 : 1;
    const o = offset + plane * 4;
    for (let c = 0; c < 4; c++) {
      const w = m[at + c * 4 + 3]!;
      const v = m[at + c * 4 + row]!;
      // x and y lie in -w..w, z in 0..w.
      out[o + c] = plane === 4 ? v : w + sign * v;
    }
    const length = Math.hypot(out[o]!, out[o + 1]!, out[o + 2]!);
    if (length > 0) {
      for (let c = 0; c < 4; c++) out[o + c]! /= length;
    } else {
      out[o + 3] = 1;
    }
  }
}

export interface DrawList {
  /** `VIEW_FLOATS` per view; `setView` fills one. */
  readonly views: Float32Array<ArrayBuffer>;
  /**
   * `cone` drops clusters facing away from `eye`: leave it off for orthographic views. `rooms` has a
   * bit per room to draw, default all.
   */
  setView(
    view: number,
    viewProj: ArrayLike<number>,
    eye: ArrayLike<number>,
    required: number,
    forbidden: number,
    cone: boolean,
    rooms?: number,
  ): void;
  /** Group 1 of a pipeline built on vertex.wgsl. Valid after `record`. */
  readonly group: GPUBindGroup;
  /** Culls the first `viewCount` views. At most once per submit. */
  record(
    encoder: GPUCommandEncoder,
    viewCount: number,
    timestamps?: { timestampWrites?: GPUComputePassTimestampWrites },
  ): void;
  /** One indirect draw of everything that survived; sets group 1. */
  draw(pass: GPURenderPassEncoder): void;
  /**
   * After `record`: the first view's rejected count into `to` at byte `at`, the number of clusters
   * drawn 8 bytes further.
   */
  copyRejected(encoder: GPUCommandEncoder, to: GPUBuffer, at?: number): void;
  destroy(): void;
}

/**
 * The main view's list, culled against the depth pyramid too: draw `recordEarly`'s pieces, build the
 * pyramid from their depth, then `recordLate` finds what was wrongly left out.
 */
export interface OccludedList {
  setView(
    viewProj: Float32Array,
    previousViewProj: Float32Array,
    eye: ArrayLike<number>,
    required: number,
    width: number,
    height: number,
    history: boolean,
    rooms: number,
  ): void;
  recordEarly(
    encoder: GPUCommandEncoder,
    timestamps?: { timestampWrites?: GPUComputePassTimestampWrites },
  ): void;
  recordLate(
    encoder: GPUCommandEncoder,
    timestamps?: { timestampWrites?: GPUComputePassTimestampWrites },
  ): void;
  drawEarly(pass: GPURenderPassEncoder): void;
  drawLate(pass: GPURenderPassEncoder): void;
  /** Both phases' counts, after `recordLate`: rejected, then drawn, one word per phase. */
  copyRejected(encoder: GPUCommandEncoder, to: GPUBuffer): void;
  destroy(): void;
}

/** What differs between the entry points of cull.wgsl. */
interface Phase {
  pipeline: GPUComputePipeline;
  layout: GPUBindGroupLayout;
  bindings: readonly number[];
  /** Bindings 8 and up. */
  extra(binding: number): GPUBindingResource;
  /** Changes whenever an `extra` resource does. */
  version(): number;
}

export function createCuller(ctx: EngineContext, scene: Geometry) {
  const { device } = ctx;
  const vertex = GPUShaderStage.VERTEX;
  const read: GPUBufferBindingLayout = { type: "read-only-storage" };
  const drawLayout = device.createBindGroupLayout({
    label: "draw list",
    entries: [
      { binding: 0, visibility: vertex, buffer: read },
      { binding: 1, visibility: vertex, buffer: read },
      { binding: 2, visibility: vertex, buffer: read },
      { binding: 3, visibility: vertex, buffer: read },
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, buffer: read },
    ],
  });
  const compute = GPUShaderStage.COMPUTE;
  const buffers: Record<number, GPUBufferBindingType> = {
    0: "read-only-storage",
    1: "read-only-storage",
    2: "read-only-storage",
    3: "read-only-storage",
    4: "read-only-storage",
    5: "storage",
    6: "storage",
    7: "uniform",
    8: "storage",
    10: "uniform",
  };
  // Group 0 stays empty, so that the globals' storage buffers do not count against this stage.
  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const module = device.createShaderModule({ label: "cull", code: ctx.common + shader });
  /** `bindings` are the ones `entryPoint` uses; at most 8 of them may be storage buffers. */
  const createStage = (entryPoint: string, bindings: readonly number[]) => {
    const layout = device.createBindGroupLayout({
      label: entryPoint,
      entries: bindings.map((binding) => {
        const type = buffers[binding];
        return type
          ? { binding, visibility: compute, buffer: { type } }
          : {
              binding,
              visibility: compute,
              texture: { sampleType: "unfilterable-float" as const },
            };
      }),
    });
    const pipeline = device.createComputePipeline({
      label: entryPoint,
      layout: device.createPipelineLayout({ bindGroupLayouts: [noneLayout, layout] }),
      compute: { module, entryPoint },
    });
    return { pipeline, layout, bindings };
  };
  const single = createStage("cs", [0, 1, 2, 3, 4, 5, 6, 7]);
  const early = createStage("cs_early", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const late = createStage("cs_late", [0, 1, 2, 5, 6, 7, 8, 9, 10]);

  /** `capacity` is the length of the visible list; by default every piece in every view fits. */
  function createDrawList(
    label: string,
    { maxViews, capacity }: { maxViews: number; capacity?: number },
    phase?: Phase,
  ): DrawList {
    if (maxViews > MAX_VIEWS) throw new RangeError("too many views");
    const buffer = (name: string, size: number, usage: number): GPUBuffer =>
      device.createBuffer({
        label: `${label} ${name}`,
        size,
        usage: usage | GPUBufferUsage.COPY_DST,
      });
    const views = new Float32Array(maxViews * VIEW_FLOATS);
    const masks = new Uint32Array(views.buffer);
    const packed = new Float32Array(maxViews * GPU_VIEW_FLOATS);
    const packedMasks = new Uint32Array(packed.buffer);
    const viewBuffer = buffer("views", packed.byteLength, GPUBufferUsage.STORAGE);
    const args = buffer(
      "arguments",
      ARGUMENT_WORDS * 4,
      GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_SRC,
    );
    const reset = new Uint32Array(ARGUMENT_WORDS);
    reset[0] = CLUSTER_TRIANGLES * 3;
    const count = buffer("piece count", 4, GPUBufferUsage.UNIFORM);
    const countData = new Uint32Array(1);
    let room = capacity ?? 256;
    const createVisible = (): GPUBuffer =>
      buffer("visible", Math.max(1, room) * 4, GPUBufferUsage.STORAGE);
    let visible = createVisible();
    let cullGroup: GPUBindGroup;
    let group: GPUBindGroup;
    let built = -1; // the geometry version the groups were made for
    let builtExtra = -1;
    const stage = phase ?? single;
    const passDesc: GPUComputePassDescriptor = { label };

    return {
      views,
      setView(view, viewProj, eye, required, forbidden, cone, rooms = ALL_ROOMS) {
        const o = view * VIEW_FLOATS;
        views.set(viewProj, o);
        for (let i = 0; i < 3; i++) views[o + 16 + i] = eye[i]!;
        views[o + 19] = cone ? 1 : 0;
        masks[o + 20] = required;
        masks[o + 21] = forbidden;
        masks[o + 22] = rooms;
      },
      get group() {
        return group;
      },
      record(encoder, viewCount, timestamps) {
        const pieces = scene.pieceCount;
        if (capacity === undefined && pieces * viewCount > room) {
          while (room < pieces * viewCount) room *= 2;
          visible.destroy();
          visible = createVisible();
          built = -1;
        }
        const extra = phase?.version() ?? 0;
        if (built !== scene.version || builtExtra !== extra) {
          built = scene.version;
          builtExtra = extra;
          const own = [
            scene.geometry,
            scene.transforms,
            scene.pieces,
            scene.batches,
            viewBuffer,
            visible,
            args,
            count,
          ];
          cullGroup = device.createBindGroup({
            label,
            layout: stage.layout,
            entries: stage.bindings.map((binding) => {
              const shared = own[binding];
              return { binding, resource: shared ? { buffer: shared } : phase!.extra(binding) };
            }),
          });
          group = device.createBindGroup({
            label,
            layout: drawLayout,
            entries: [scene.geometry, scene.transforms, scene.pieces, visible, scene.materials].map(
              (b, binding) => ({ binding, resource: { buffer: b } }),
            ),
          });
        }
        for (let view = 0; view < viewCount; view++) {
          const from = view * VIEW_FLOATS;
          const to = view * GPU_VIEW_FLOATS;
          frustumPlanes(packed, to, views, from);
          for (let i = 0; i < 4; i++) packed[to + 24 + i] = views[from + 16 + i]!;
          packedMasks[to + 28] = masks[from + 20]!;
          packedMasks[to + 29] = masks[from + 21]!;
          packedMasks[to + 30] = masks[from + 22]!;
        }
        device.queue.writeBuffer(viewBuffer, 0, packed, 0, viewCount * GPU_VIEW_FLOATS);
        device.queue.writeBuffer(args, 0, reset);
        countData[0] = pieces;
        device.queue.writeBuffer(count, 0, countData);

        passDesc.timestampWrites = timestamps?.timestampWrites;
        const pass = encoder.beginComputePass(passDesc);
        pass.setPipeline(stage.pipeline);
        pass.setBindGroup(0, none);
        pass.setBindGroup(1, cullGroup);
        pass.dispatchWorkgroups(Math.ceil(pieces / WORKGROUP), viewCount);
        pass.end();
      },
      draw(pass) {
        pass.setBindGroup(1, group);
        pass.drawIndirect(args, 0);
      },
      copyRejected(encoder, to, at = 0) {
        encoder.copyBufferToBuffer(args, REJECTED_WORD * 4, to, at, 4);
        encoder.copyBufferToBuffer(args, INSTANCE_WORD * 4, to, at + 8, 4);
      },
      destroy() {
        for (const b of [viewBuffer, args, count, visible]) b.destroy();
      },
    };
  }

  function createOccludedList(label: string, pyramid: Pyramid): OccludedList {
    // One flag per piece: what the early phase leaves for the late one.
    let room = 256;
    const createRetest = (): GPUBuffer =>
      device.createBuffer({
        label: `${label} retest`,
        size: room * 4,
        usage: GPUBufferUsage.STORAGE,
      });
    let retest = createRetest();
    let grown = 0;
    const data = new Float32Array(OCCLUSION_FLOATS);
    const words = new Uint32Array(data.buffer);
    const phaseList = (name: string, stage: typeof early) => {
      const uniforms = device.createBuffer({
        label: `${name} occlusion`,
        size: data.byteLength,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const list = createDrawList(
        name,
        { maxViews: 1 },
        {
          ...stage,
          extra: (binding) =>
            binding === 9 ? pyramid.view : { buffer: binding === 8 ? retest : uniforms },
          // Both only ever count up.
          version: () => grown + pyramid.version,
        },
      );
      return { list, uniforms };
    };
    const first = phaseList(label, early);
    const second = phaseList(`${label} late`, late);
    const reserve = (): void => {
      if (scene.pieceCount <= room) return;
      while (room < scene.pieceCount) room *= 2;
      retest.destroy();
      retest = createRetest();
      grown++;
    };

    return {
      setView(viewProj, previousViewProj, eye, required, width, height, history, rooms) {
        first.list.setView(0, viewProj, eye, required, 0, true, rooms);
        second.list.setView(0, viewProj, eye, required, 0, true, rooms);
        data[16] = width;
        data[17] = height;
        words[18] = history ? 1 : 0;
        data.set(previousViewProj);
        device.queue.writeBuffer(first.uniforms, 0, data);
        data.set(viewProj);
        device.queue.writeBuffer(second.uniforms, 0, data);
      },
      recordEarly(encoder, timestamps) {
        reserve();
        first.list.record(encoder, 1, timestamps);
      },
      recordLate(encoder, timestamps) {
        second.list.record(encoder, 1, timestamps);
      },
      drawEarly: (pass) => first.list.draw(pass),
      drawLate: (pass) => second.list.draw(pass),
      copyRejected(encoder, to) {
        first.list.copyRejected(encoder, to, 0);
        second.list.copyRejected(encoder, to, 4);
      },
      destroy() {
        for (const { list, uniforms } of [first, second]) {
          list.destroy();
          uniforms.destroy();
        }
        retest.destroy();
      },
    };
  }

  return { drawLayout, createDrawList, createOccludedList };
}

/**
 * Brings a list's rejected and drawn counts back to the CPU, a few frames late. A copy made in one
 * frame is mapped at the next call, by which time it has been submitted.
 */
export function createRejectedReadback(
  device: GPUDevice,
  report: (rejected: number, clusters: number) => void,
) {
  let destroyed = false;
  const ring = Array.from({ length: 3 }, () => {
    const buffer = device.createBuffer({
      label: "rejected readback",
      size: 16, // the second word of each pair stays zero for a list with one phase
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    const entry = {
      buffer,
      busy: false,
      filled: false,
      done(): void {
        if (destroyed) return;
        const words = new Uint32Array(buffer.getMappedRange());
        report(words[0]! + words[1]!, words[2]! + words[3]!);
        buffer.unmap();
        entry.busy = false;
      },
      // Destroyed or lost device: the slot stays busy.
      failed(): void {},
    };
    return entry;
  });
  return {
    record(encoder: GPUCommandEncoder, list: Pick<DrawList, "copyRejected">): void {
      let free: (typeof ring)[number] | undefined;
      for (const entry of ring) {
        if (entry.filled) {
          entry.filled = false;
          entry.buffer.mapAsync(GPUMapMode.READ).then(entry.done, entry.failed);
        } else if (!entry.busy) {
          free = entry;
        }
      }
      if (!free) return;
      list.copyRejected(encoder, free.buffer);
      free.busy = true;
      free.filled = true;
    },
    destroy(): void {
      destroyed = true;
      for (const e of ring) e.buffer.destroy();
    },
  };
}
