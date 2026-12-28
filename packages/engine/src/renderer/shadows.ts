/**
 * Shadows in two depth atlases, multiplied by the shader, and the rain cover.
 *
 * - static: one low-resolution map of the static casters for every light that rests, drawn once
 * - dynamic: drawn every frame for the few lights that matter most, with whatever moves
 */
import {
  type Camera,
  type EngineContext,
  type Feature,
  type FloodsDesc,
  type Frame,
  LIGHT_FLOATS,
  LightKind,
  type Lights,
  MAX_LIGHTS,
  type Quality,
  type Stats,
} from "../api";
import { mat4 } from "../math";
import { type DrawList } from "./cull";
import { BatchFlag } from "./geometry";
import { GRID } from "./lightgrid";
import { type createScene } from "./scene";
import shader from "./shadow.wgsl?raw";
import { createNearest, createNearestMap } from "./nearest";
import clipShader from "./shadow_clip.wgsl?raw";
import {
  basisFor,
  chooseFaceSize,
  createDrawn,
  createMotion,
  createSelection,
  createTileAllocator,
  cubeScale,
  cullMatrix,
  isCube,
  spotBasis,
} from "./shadowplan";
import { type Sight } from "./sight";
import vertexShader from "./vertex.wgsl?raw";

/** Soft shadow taps per tier: filter, blocker search. */
const TAPS = { phone: [3, 3], low: [1, 0], medium: [4, 4], high: [6, 5], ultra: [10, 8] } as const;
/** Views of static maps drawn in one frame. */
const STATIC_VIEWS = 240;
/** The same once every light in sight has its map: the others get theirs ahead of time. */
const SPARE_VIEWS = 24;
/** On phones a frame tests at most so many pieces, over its views: each takes a word of the list. */
const LEAN_TESTS = 1 << 20;
const DYNAMIC_LIGHTS = 24;
/** The dynamic atlas is this many cells wide: a cube face is one. */
const DYNAMIC_CELLS = 16;
const COVER_SIZE = 1024;
/** The cover reaches this far above and below the grid: roofs can be higher than every lamp. */
const COVER_MARGIN = 16;
/** Back faces need no fine bias, and a lamp's reach is short: half the memory is enough. */
const FORMAT = "depth16unorm";
const NEAR = 0.1;
/** Headlights sit in the car's nose, which must not black out their own beam. */
const MOVING_NEAR = 0.3;
// The layout of `Shadows` in common.wgsl.
const HEADER_WORDS = 8;
const SLOT_WORDS = 16;
const STATIC_TILES = 4;
const DYNAMIC_TILES = 10;
/** `ShadowView` in shadow.wgsl. */
const VIEW_FLOATS = 20;

const enum Map {
  none = 0,
  spot = 1,
  cube = 2,
}

export type ShadowResources = ReturnType<typeof createShadowResources>;

/** What group 0 binds; globals.ts owns the group. */
export function createShadowResources(device: GPUDevice, quality: Readonly<Quality>) {
  const staticSide = Math.min(quality.shadowSize, device.limits.maxTextureDimension2D);
  const dynamicSide = Math.min(staticSide, 4096);
  const atlas = (label: string, side: number): GPUTexture =>
    device.createTexture({
      label,
      format: FORMAT,
      size: [side, side],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });
  const staticAtlas = atlas("static shadows", staticSide);
  const dynamicAtlas = atlas("dynamic shadows", dynamicSide);
  const cover = atlas("rain cover", COVER_SIZE);
  const nearest = createNearestMap(device, dynamicSide);
  const slots = device.createBuffer({
    label: "shadow slots",
    size: (HEADER_WORDS + MAX_LIGHTS * SLOT_WORDS) * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  return {
    staticSide,
    dynamicSide,
    slots,
    staticView: staticAtlas.createView(),
    dynamicView: dynamicAtlas.createView(),
    coverView: cover.createView(),
    nearestView: nearest.createView(),
    sampler: device.createSampler({
      compare: "greater-equal",
      magFilter: "linear",
      minFilter: "linear",
    }),
    destroy(): void {
      for (const t of [staticAtlas, dynamicAtlas, cover, nearest]) t.destroy();
      slots.destroy();
    },
  };
}

const depthPass = (
  label: string,
  view: GPUTextureView,
  depthLoadOp: GPULoadOp,
): GPURenderPassDescriptor => ({
  label,
  colorAttachments: [],
  depthStencilAttachment: { view, depthClearValue: 0, depthLoadOp, depthStoreOp: "store" },
});
export function createShadows(
  ctx: EngineContext,
  resources: ShadowResources,
  scene: ReturnType<typeof createScene>,
  lights: Lights,
  camera: Camera,
  box: Float32Array,
  stats: Stats,
  sight: Sight,
  stadium: () => FloodsDesc | null,
  /** How much of the work that comes once a frame may do, 0..1. */
  share: () => number,
) {
  const { device } = ctx;
  const { staticSide, dynamicSide } = resources;
  const clips = device.features.has("clip-distances");

  const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
  const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
  const viewLayout = device.createBindGroupLayout({
    label: "shadow views",
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: "read-only-storage" } },
    ],
  });
  const module = device.createShaderModule({
    label: "shadow",
    code:
      (clips ? "enable clip_distances;\n" : "") +
      ctx.common +
      vertexShader +
      shader +
      (clips ? clipShader : ""),
  });
  const pipeline = (
    label: string,
    groups: GPUBindGroupLayout[],
    stages: { vertex: string; fragment?: string | undefined },
    cullMode: GPUCullMode,
    depthCompare: GPUCompareFunction,
  ): GPURenderPipeline => {
    const made: GPURenderPipelineDescriptor = {
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
      vertex: { module, entryPoint: stages.vertex },
      primitive: { cullMode },
      depthStencil: { format: FORMAT, depthWriteEnabled: true, depthCompare },
    };
    if (stages.fragment) made.fragment = { module, entryPoint: stages.fragment, targets: [] };
    return device.createRenderPipeline(made);
  };
  // Back faces only: a lit surface is never its own occluder, so little bias is needed.
  const casters = pipeline(
    "shadow casters",
    [noneLayout, scene.drawLayout, viewLayout],
    clips ? { vertex: "vs_clipped" } : { vertex: "vs_discard", fragment: "fs_discard" },
    "front",
    "greater",
  );
  // For the cut list, made with the first cut-out or scattered batch. Both sides: single sheets.
  let cutCasters: GPURenderPipeline | undefined;
  const cut = (): GPURenderPipeline =>
    (cutCasters ??= device.createRenderPipeline({
      label: "shadow casters cut",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [noneLayout, scene.drawLayout, viewLayout, scene.materialLayout],
      }),
      vertex: { module, entryPoint: "vs_cut", constants: { from_end: 1 } },
      fragment: { module, entryPoint: "fs_cut", targets: [] },
      primitive: { cullMode: "none" },
      depthStencil: { format: FORMAT, depthWriteEnabled: true, depthCompare: "greater" },
    }));
  const drawCut = (pass: GPURenderPassEncoder, list: DrawList): void => {
    pass.setPipeline(cut());
    pass.setBindGroup(3, scene.materialGroup);
    list.drawCut(pass);
    stats.drawCalls++;
  };
  const clear = pipeline(
    "shadow clear",
    [noneLayout, noneLayout, viewLayout],
    { vertex: "vs_clear" },
    "none",
    "always",
  );

  const createViews = (label: string, count: number) => {
    const data = new Float32Array(count * VIEW_FLOATS);
    const buffer = device.createBuffer({
      label: `${label} views`,
      size: data.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    const group = device.createBindGroup({
      label,
      layout: viewLayout,
      entries: [{ binding: 0, resource: { buffer } }],
    });
    const list = scene.createDrawList(label, { maxViews: count });
    return { data, buffer, group, list, count: 0 };
  };
  type Views = ReturnType<typeof createViews>;
  const fixed = createViews("static shadows", STATIC_VIEWS);
  const dynamic = createViews("dynamic shadows", DYNAMIC_LIGHTS * 6);
  const cover = createViews("rain cover", 1);

  const header = new Float32Array(HEADER_WORDS + MAX_LIGHTS * SLOT_WORDS);
  const words = new Uint32Array(header.buffer);
  [words[3], words[7]] = TAPS[ctx.quality.tier]; // temporal antialiasing hides the noise

  const basis = new Float32Array(9);
  const eye = new Float32Array(3);
  const viewProj = mat4();

  /** Appends a perspective view of light `l` into the tile at texel (x, y). */
  const addView = (
    views: Views,
    l: number,
    scale: number,
    near: number,
    x: number,
    y: number,
    size: number,
    side: number,
    required: number,
    forbidden: number,
  ): void => {
    const o = l * LIGHT_FLOATS;
    const d = lights.data;
    for (let i = 0; i < 3; i++) eye[i] = d[o + i]!;
    const at = views.count * VIEW_FLOATS;
    const v = views.data;
    v.set(eye, at);
    v[at + 3] = near;
    for (let i = 0; i < 3; i++) {
      v[at + 4 + i] = basis[i]! * scale;
      v[at + 8 + i] = basis[3 + i]! * scale;
      v[at + 12 + i] = basis[6 + i]!;
    }
    v[at + 7] = 0;
    v[at + 16] = x;
    v[at + 17] = y;
    v[at + 18] = size;
    v[at + 19] = side;
    const half = d[o + 7] === LightKind.tube ? d[o + 11]! : 0;
    cullMatrix(viewProj, eye, basis, scale, near, d[o + 3]! + half);
    views.list.setView(views.count, viewProj, eye, required, forbidden, false);
    views.count++;
  };

  /** All views of light `l`, whose tiles start at word `tiles` of its slot. */
  const addLight = (
    views: Views,
    l: number,
    tiles: number,
    size: number,
    side: number,
    required: number,
    forbidden: number,
  ): void => {
    const slot = HEADER_WORDS + l * SLOT_WORDS;
    const cube = header[slot + 3] === 0;
    const near = header[slot + 2]!;
    const o = l * LIGHT_FLOATS;
    const d = lights.data;
    for (let face = 0; face < (cube ? 6 : 1); face++) {
      const tile = words[slot + tiles + face]!;
      if (cube) basisFor(basis, face);
      else {
        const length = Math.hypot(d[o + 8]!, d[o + 9]!, d[o + 10]!) || 1;
        spotBasis(basis, d[o + 8]! / length, d[o + 9]! / length, d[o + 10]! / length);
      }
      const scale = (cube ? 1 : header[slot + 3]!) * cubeScale(size);
      addView(views, l, scale, near, tile & 0xffff, tile >>> 16, size, side, required, forbidden);
    }
  };

  // --- static maps ------------------------------------------------------------------------------

  const held = new Uint8Array(MAX_LIGHTS); // Map
  const ready = new Uint8Array(MAX_LIGHTS);
  const dirty = new Uint8Array(MAX_LIGHTS);
  const drawn = createDrawn();
  const units = new Uint32Array(MAX_LIGHTS * 6); // tiles in face cells
  const queue = new Uint16Array(MAX_LIGHTS);
  const distance = new Float32Array(MAX_LIGHTS);
  let faceSize = 0;
  let allocator = createTileAllocator(1);

  const resting = (l: number): Map => {
    const o = l * LIGHT_FLOATS;
    // Empty slots are parked at a tiny range.
    if (l >= lights.count || motion.moving[l] || lights.data[o + 3]! <= 0.5) return Map.none;
    return isCube(lights.data[o + 7]!, lights.data[o + 11]!) ? Map.cube : Map.spot;
  };
  const release = (l: number): void => {
    for (let f = 0; f < (held[l] === Map.cube ? 6 : held[l]!); f++) {
      allocator.free(units[l * 6 + f]!, held[l] === Map.cube ? 1 : 2);
    }
    held[l] = Map.none;
    ready[l] = 0;
    dirty[l] = 0;
  };
  const allocate = (l: number, map: Map): boolean => {
    const faces = map === Map.cube ? 6 : 1;
    const span = map === Map.cube ? 1 : 2;
    for (let f = 0; f < faces; f++) {
      const tile = allocator.alloc(span);
      if (tile < 0) {
        while (f > 0) allocator.free(units[l * 6 + --f]!, span);
        return false;
      }
      units[l * 6 + f] = tile;
    }
    held[l] = map;
    dirty[l] = 1;
    return true;
  };
  /** Spots first: their double tiles then pack without gaps. */
  const allocateAll = (): boolean => {
    let all = true;
    for (let map = Map.spot; map <= Map.cube; map++) {
      for (let l = 0; l < lights.count; l++) {
        if (held[l] === Map.none && resting(l) === map) all = allocate(l, map) && all;
      }
    }
    return all;
  };
  const layOut = (): void => {
    let cubes = 0;
    let spots = 0;
    for (let l = 0; l < lights.count; l++) {
      const map = resting(l);
      if (map === Map.cube) cubes++;
      else if (map === Map.spot) spots++;
    }
    const size = chooseFaceSize(staticSide, cubes, spots);
    if (size === faceSize) return;
    faceSize = size;
    allocator = createTileAllocator(staticSide / size);
    held.fill(0);
    ready.fill(0);
    dirty.fill(0);
    allocateAll();
  };

  const planStatic = (casterChange: boolean): void => {
    let waiting = false;
    for (let l = 0; l < MAX_LIGHTS; l++) {
      const map = resting(l);
      if (held[l] !== map && held[l] !== Map.none) release(l);
      if (map === Map.none) continue;
      if (held[l] === Map.none) waiting = true;
      else if (drawn.changed(lights, l)) {
        // The shader projects with the light as it is now, so the old map is no use.
        ready[l] = 0;
        dirty[l] = 1;
      } else if (casterChange) dirty[l] = 1;
    }
    if (faceSize === 0 || (waiting && !allocateAll())) layOut();
  };

  /** Those in sight and then the nearest to the camera first, until the frame's views are used up. */
  const drawStatic = (): void => {
    let n = 0;
    let urgent = 0;
    for (let l = 0; l < lights.count; l++) {
      if (!dirty[l]) continue;
      const o = l * LIGHT_FLOATS;
      const d = lights.data;
      if (sight.lit[l]) urgent++;
      const far =
        (sight.lit[l] ? 0 : 1e6) +
        Math.hypot(
          d[o]! - camera.position[0]!,
          d[o + 1]! - camera.position[1]!,
          d[o + 2]! - camera.position[2]!,
        );
      let at = n++;
      while (at > 0 && distance[queue[at - 1]!]! > far) {
        queue[at] = queue[at - 1]!;
        at--;
      }
      distance[l] = far;
      queue[at] = l;
    }
    const required = BatchFlag.visible | BatchFlag.castsShadow | BatchFlag.static;
    fixed.count = 0;
    const bearable =
      ctx.quality.tier === "phone"
        ? Math.max(6, Math.floor(LEAN_TESTS / Math.max(scene.geometry.pieceBound, 1)))
        : STATIC_VIEWS;
    const views = Math.max(6, Math.floor(STATIC_VIEWS * share()));
    let done = 0;
    for (; done < n; done++) {
      const l = queue[done]!;
      const map = held[l]!;
      const most = Math.min(bearable, views, done < urgent ? STATIC_VIEWS : SPARE_VIEWS);
      if (fixed.count + (map === Map.cube ? 6 : 1) > most) break;
      const slot = HEADER_WORDS + l * SLOT_WORDS;
      const size = map === Map.cube ? faceSize : 2 * faceSize;
      const shape = lights.data[l * LIGHT_FLOATS + 11]!;
      header[slot + 2] = NEAR;
      header[slot + 3] = map === Map.cube ? 0 : shape / Math.sqrt(1 - shape * shape);
      for (let f = 0; f < (map === Map.cube ? 6 : 1); f++) {
        const tile = units[l * 6 + f]!;
        words[slot + STATIC_TILES + f] =
          ((tile & 0xffff) * faceSize) | (((tile >>> 16) * faceSize) << 16);
      }
      addLight(fixed, l, STATIC_TILES, size, staticSide, required, 0);
      drawn.record(lights, l);
      ready[l] = 1;
      dirty[l] = 0;
    }
    // Each batch, or cells would keep the bits of maps since redrawn while the queue drains.
    if (done > 0) api.visibilityDirty = true;
    // A probe captured before every map is there would keep the light that leaks through floors.
    api.waiting = done < urgent;
    scene.holdProbes(api.waiting);
  };

  // --- dynamic maps -----------------------------------------------------------------------------

  const selection = createSelection(DYNAMIC_LIGHTS);
  const cells = createTileAllocator(DYNAMIC_CELLS);
  const cellSize = dynamicSide / DYNAMIC_CELLS;
  const taken = new Int32Array(6);

  const planDynamic = (): void => {
    for (let l = 0; l < MAX_LIGHTS; l++) header[HEADER_WORDS + l * SLOT_WORDS + 1] = 0;
    cells.reset();
    dynamic.count = 0;
    selection.update(lights, camera.position, camera.target, sight.shown);
    for (let i = 0; i < selection.count; i++) {
      const l = selection.chosen[i]!;
      const o = l * LIGHT_FLOATS;
      const shape = lights.data[o + 11]!;
      const cube = isCube(lights.data[o + 7]!, shape);
      const moving = motion.moving[l] === 1;
      const faces = cube ? 6 : 1;
      let span = cube ? 1 : moving ? 4 : 2;
      let got = 0;
      while (got < faces) {
        const tile = cells.alloc(span);
        if (tile >= 0) taken[got++] = tile;
        else if (!cube && span > 1) span /= 2;
        else break;
      }
      if (got < faces) {
        while (got > 0) cells.free(taken[--got]!, span);
        continue;
      }
      const slot = HEADER_WORDS + l * SLOT_WORDS;
      header[slot + 1] = span * cellSize;
      header[slot + 2] = moving && !cube ? MOVING_NEAR : NEAR;
      header[slot + 3] = cube ? 0 : shape / Math.sqrt(1 - shape * shape);
      for (let f = 0; f < faces; f++) {
        const tile = taken[f]!;
        words[slot + DYNAMIC_TILES + f] =
          ((tile & 0xffff) * cellSize) | (((tile >>> 16) * cellSize) << 16);
      }
      // A resting light has the static casters in its static map already.
      addLight(
        dynamic,
        l,
        DYNAMIC_TILES,
        span * cellSize,
        dynamicSide,
        BatchFlag.visible | BatchFlag.castsShadow,
        moving ? 0 : BatchFlag.static,
      );
    }
  };

  // --- rain cover -------------------------------------------------------------------------------

  const builtBounds = new Float32Array(8);

  /** A view straight down on the static casters, over everything the lights reach and more. */
  const planCover = (): void => {
    let [x, y, z] = [box[0]!, box[1]! - COVER_MARGIN, box[2]!];
    let [w, d] = [box[4]! * GRID[0], box[6]! * GRID[2]];
    let h = box[5]! * GRID[1] + 2 * COVER_MARGIN;
    const built = stadium();
    if (built) {
      [x, y, z] = [built.min[0], built.min[1] - 1, built.min[2]];
      [w, h, d] = [built.max[0] - x, built.max[1] + 2 - y, built.max[2] - z];
    }
    header.set([x, y, z], 0);
    header.set([w, h, d], 4);
    const centre = [x + w / 2, y, z + d / 2];
    const v = cover.data;
    v.set([
      ...centre,
      0,
      2 / w,
      0,
      0,
      1,
      0,
      0,
      -2 / d,
      0,
      0,
      1 / h,
      0,
      0,
      0,
      0,
      COVER_SIZE,
      COVER_SIZE,
    ]);
    viewProj.fill(0);
    viewProj[0] = 2 / w;
    viewProj[9] = -2 / d;
    viewProj[6] = 1 / h;
    viewProj[12] = (-2 * centre[0]!) / w;
    viewProj[13] = (2 * centre[2]!) / d;
    viewProj[14] = -y / h;
    viewProj[15] = 1;
    const required = BatchFlag.visible | BatchFlag.castsShadow | BatchFlag.static;
    cover.list.setView(0, viewProj, centre, required, 0, false);
    cover.count = 1;
  };

  // --- passes -----------------------------------------------------------------------------------

  const staticDesc = depthPass("static shadows", resources.staticView, "load");
  const dynamicDesc = depthPass("shadow", resources.dynamicView, "clear");
  const coverDesc = depthPass("rain cover", resources.coverView, "clear");

  const prepare = (frame: Frame, views: Views): void => {
    device.queue.writeBuffer(views.buffer, 0, views.data, 0, views.count * VIEW_FLOATS);
    views.list.record(frame.encoder, views.count);
  };
  const drawCasters = (pass: GPURenderPassEncoder, views: Views): void => {
    pass.setPipeline(casters);
    pass.setBindGroup(0, none);
    pass.setBindGroup(2, views.group);
    views.list.draw(pass);
    stats.drawCalls++;
    if (scene.geometry.cuts) drawCut(pass, views.list);
  };

  const nearest = createNearest(device, dynamicSide, resources.dynamicView, resources.nearestView);
  const motion = createMotion();
  let casterVersion = -1;

  const feature: Feature = {
    name: "shadows",
    warm() {
      if (scene.geometry.survey().cut) cut();
    },
    passes: {
      // After the scene has brought the geometry up to date, before the light grid reads the maps.
      simulate(frame) {
        motion.update(lights);
        api.visibilityDirty = false;
        for (let i = 0; i < box.length; i++) {
          if (box[i] !== builtBounds[i]) api.visibilityDirty = true;
        }
        builtBounds.set(box);

        const version = scene.geometry.staticVersion;
        const casterChange = version !== casterVersion;
        casterVersion = version;
        planStatic(casterChange);
        drawStatic();
        planDynamic();
        if (casterChange) planCover();
        for (let l = 0; l < MAX_LIGHTS; l++) {
          header[HEADER_WORDS + l * SLOT_WORDS] = ready[l]
            ? held[l] === Map.cube
              ? faceSize
              : 2 * faceSize
            : 0;
        }
        device.queue.writeBuffer(resources.slots, 0, header);

        if (fixed.count > 0) {
          prepare(frame, fixed);
          const pass = frame.encoder.beginRenderPass(staticDesc);
          pass.setPipeline(clear);
          pass.setBindGroup(0, none);
          pass.setBindGroup(1, none);
          pass.setBindGroup(2, fixed.group);
          pass.draw(6, fixed.count);
          stats.drawCalls++;
          drawCasters(pass, fixed);
          pass.end();
        }
        if (casterChange) {
          prepare(frame, cover);
          const pass = frame.encoder.beginRenderPass(coverDesc);
          drawCasters(pass, cover);
          pass.end();
        }
      },
      shadow(frame) {
        if (dynamic.count > 0) prepare(frame, dynamic);
        Object.assign(dynamicDesc, frame.timestamps("shadow"));
        const pass = frame.encoder.beginRenderPass(dynamicDesc);
        if (dynamic.count > 0) drawCasters(pass, dynamic);
        pass.end();
        nearest.record(frame);
      },
    },
    destroy() {
      for (const views of [fixed, dynamic, cover]) {
        views.list.destroy();
        views.buffer.destroy();
      }
      nearest.destroy();
    },
  };
  const api = {
    feature,
    /** Set when the static maps or the grid's cells changed: the grid then asks them again. */
    visibilityDirty: false,
    /** Whether a lamp in sight has no map yet. */
    waiting: false,
  };
  return api;
}
