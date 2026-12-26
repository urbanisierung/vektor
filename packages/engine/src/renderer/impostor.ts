/**
 * Impostors: far trees as pictures that take light. The parts are photographed from around once on the
 * GPU (impostor_bake.wgsl); each instance beyond `near` is then a quad that shows one of them, lit by
 * opaque.wgsl (impostor.wgsl). Nothing is created until the first is added.
 */
import {
  type Batch,
  type EngineContext,
  type ImpostorDesc,
  type MeshData,
  type Stats,
  type Tier,
  VERTEX_FLOATS,
} from "../api";
import { before, structOf } from "../outdoor/terrain";
import brdfShader from "./brdf.wgsl?raw";
import { frustumPlanes } from "./cull";
import { type Drawer, type DrawerView } from "./drawer";
import { growBox } from "./geometry";
import { type Pyramid } from "./hiz";
import drawShader from "./impostor.wgsl?raw";
import bakeShader from "./impostor_bake.wgsl?raw";
import cullShader from "./impostor_cull.wgsl?raw";
import passShader from "./impostor_passes.wgsl?raw";
import mirrorLookup from "./mirror_lookup.wgsl?raw";
import opaqueShader from "./opaque.wgsl?raw";
import { probeLookup } from "./probes";
import { type createScene } from "./scene";
import surfaceShader from "./surface.wgsl?raw";
import vertexShader from "./vertex.wgsl?raw";

export const AZIMUTHS = 8;
/** Degrees. */
export const ELEVATIONS = [0, 20, 45, 75] as const;
const VIEWS = AZIMUTHS * ELEVATIONS.length;
/** Texels of a picture's side. */
const CELLS: Record<Tier, number> = { phone: 64, low: 64, medium: 64, high: 128, ultra: 128 };
/** Mips stop here, texels per picture. */
const SMALLEST = 4;
/** Room around the parts in their pictures. */
const MARGIN = 1.03;

type Triple = [number, number, number];

/** The frame of picture `azimuth`, `elevation` (indices). Mirrors `look` in impostor.wgsl. */
export function pictureBasis(azimuth: number, elevation: number) {
  const a = (azimuth / AZIMUTHS) * 2 * Math.PI;
  const e = (ELEVATIONS[elevation]! * Math.PI) / 180;
  const [s, c, se, ce] = [Math.sin(a), Math.cos(a), Math.sin(e), Math.cos(e)];
  return {
    right: [c, 0, -s] as Triple,
    up: [-s * se, ce, -c * se] as Triple,
    /** From the centre to the viewer. */
    toward: [s * ce, se, c * ce] as Triple,
  };
}

interface Pick {
  a: number;
  b: number;
  /** Of `b`. */
  weight: number;
}

/** The four pictures nearest to the unit direction `toward`. Mirrors `look` in impostor.wgsl. */
export function pickPictures(toward: readonly number[]): { azimuth: Pick; elevation: Pick } {
  const turns = (Math.atan2(toward[0]!, toward[2]!) / (2 * Math.PI)) * AZIMUTHS + AZIMUTHS + 1e-9;
  const a = Math.floor(turns) % AZIMUTHS;
  const degrees = (Math.asin(Math.min(1, Math.max(-1, toward[1]!))) * 180) / Math.PI;
  const rise = Math.min(Math.max(degrees, 0), ELEVATIONS[3]);
  let row = 0;
  while (row < 2 && rise > ELEVATIONS[row + 1]!) row++;
  const low = ELEVATIONS[row]!;
  return {
    azimuth: { a, b: (a + 1) % AZIMUTHS, weight: turns % 1 },
    elevation: { a: row, b: row + 1, weight: (rise - low) / (ELEVATIONS[row + 1]! - low) },
  };
}

/** The upright cylinder around all vertices of the parts. */
export function fitParts(meshes: readonly MeshData[]) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { vertices } of meshes) {
    for (let o = 0; o < vertices.length; o += VERTEX_FLOATS) {
      for (let c = 0; c < 3; c++) {
        min[c] = Math.min(min[c]!, vertices[o + c]!);
        max[c] = Math.max(max[c]!, vertices[o + c]!);
      }
    }
  }
  if (!(min[0]! <= max[0]!)) throw new RangeError("an impostor needs parts");
  const centre = [0, 1, 2].map((c) => (min[c]! + max[c]!) / 2) as Triple;
  let radius = 0;
  for (const { vertices } of meshes) {
    for (let o = 0; o < vertices.length; o += VERTEX_FLOATS) {
      radius = Math.max(radius, Math.hypot(vertices[o]! - centre[0], vertices[o + 2]! - centre[2]));
    }
  }
  const height = (max[1]! - min[1]!) / 2;
  return { centre, radius, height, sphere: Math.hypot(radius, height), min, max };
}

/** Half the height of a picture taken from `elevation` radians. */
export const halfUp = (fit: { radius: number; height: number }, elevation: number): number =>
  fit.height * Math.cos(elevation) + fit.radius * Math.abs(Math.sin(elevation));

export const mipCount = (cell: number): number => Math.log2(cell / SMALLEST) + 1;

/** GPU memory of one impostor's pictures: two rgba8 sheets with mips. */
export function sheetBytes(tier: Tier): number {
  let texels = 0;
  for (let cell = CELLS[tier]; cell >= SMALLEST; cell /= 2) texels += VIEWS * cell * cell;
  return texels * 4 * 2;
}

/** `Cull` of impostor_cull.wgsl. */
const CULL_FLOATS = 56;
const SHOT_FLOATS = 16;
const FORMATS: GPUTextureFormat[] = ["rgba8unorm-srgb", "rgba8unorm"];
const PULLED: GPUTextureFormat[] = ["rgba16float", "rgba16float", "r16float"];

const depthState = (
  depthWriteEnabled: boolean,
  depthCompare: GPUCompareFunction,
  format: GPUTextureFormat = "depth32float",
): GPUDepthStencilState => ({ format, depthWriteEnabled, depthCompare });
const levelOf = (texture: GPUTexture, baseMipLevel: number): GPUTextureView =>
  texture.createView({ baseMipLevel, mipLevelCount: 1 });

/** Cleared colour attachments at one level. */
const into = (textures: GPUTexture[], level: number): GPURenderPassColorAttachment[] =>
  textures.map((t) => ({
    view: levelOf(t, level),
    clearValue: [0, 0, 0, 0],
    loadOp: "clear",
    storeOp: "store",
  }));

interface Impostor {
  desc: ImpostorDesc;
  handle: Batch;
  meshes: MeshData[];
  materials: number[];
  fit: ReturnType<typeof fitParts>;
  instances: GPUBuffer;
  uniforms: GPUBuffer;
  material: GPUBuffer;
  sheets: GPUTexture[];
  /** Group 3 in place of the material textures. */
  pictures: GPUBindGroup;
  baked: boolean;
  /** Main view, then one per cascade of the sun. */
  views: (View | undefined)[];
}
interface View {
  uniforms: GPUBuffer;
  arguments: GPUBuffer;
  visible: GPUBuffer;
  data: Float32Array<ArrayBuffer>;
  words: Uint32Array;
  cull?: GPUBindGroup;
  draw?: GPUBindGroup;
  geometry: number;
  pyramid: number;
}

export function createImpostors(
  ctx: EngineContext,
  scene: ReturnType<typeof createScene>,
  stats: Stats,
) {
  const { device } = ctx;
  const all: Impostor[] = [];
  let shared: ReturnType<typeof createShared> | undefined;
  let bakes = 0;
  let bakedWith: GPUBindGroup | undefined; // the material textures in the pictures

  function createShared() {
    const { VERTEX, FRAGMENT, COMPUTE } = GPUShaderStage;
    const read: GPUBufferBindingLayout = { type: "read-only-storage" };
    const storage: GPUBufferBindingLayout = { type: "storage" };
    const unfiltered: GPUTextureBindingLayout = { sampleType: "unfilterable-float" };
    const layout = (label: string, entries: GPUBindGroupLayoutEntry[]) =>
      device.createBindGroupLayout({ label: `impostor ${label}`, entries });
    const noneLayout = layout("none", []);
    const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
    const drawLayout = layout("draw", [
      { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
      { binding: 1, visibility: VERTEX | FRAGMENT, buffer: read },
      { binding: 2, visibility: VERTEX, buffer: read },
      { binding: 3, visibility: VERTEX | FRAGMENT, buffer: read },
    ]);
    // The layout of the sun's view in sun.ts, whose group stays bound.
    const sunLayout = layout("sun view", [
      { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { type: "uniform" } },
    ]);
    const cullLayout = layout("cull", [
      { binding: 0, visibility: COMPUTE, buffer: {} },
      { binding: 1, visibility: COMPUTE, buffer: read },
      { binding: 2, visibility: COMPUTE, buffer: read },
      { binding: 3, visibility: COMPUTE, buffer: storage },
      { binding: 4, visibility: COMPUTE, buffer: storage },
      { binding: 5, visibility: COMPUTE, texture: unfiltered },
    ]);
    const materialsLayout = layout("bake materials", [
      { binding: 4, visibility: FRAGMENT, buffer: read },
    ]);
    const shotLayout = layout("shots", [
      { binding: 0, visibility: VERTEX | FRAGMENT, buffer: read },
    ]);
    const inputLayout = layout(
      "reduce",
      [5, 6, 7].map((binding) => ({ binding, visibility: FRAGMENT, texture: unfiltered })),
    );
    const pipelineLayout = (...bindGroupLayouts: GPUBindGroupLayout[]) =>
      device.createPipelineLayout({ bindGroupLayouts });
    const module = (label: string, code: string) =>
      device.createShaderModule({ label: `impostor ${label}`, code });

    const helpers = structOf(vertexShader, "MaterialData") + before(surfaceShader, "surface");
    const own = ctx.common + helpers + drawShader;
    const passes = module("passes", own + passShader);
    const lit = module("opaque", own + brdfShader + probeLookup + mirrorLookup + opaqueShader);
    const bake = module("bake", ctx.common + vertexShader + surfaceShader + bakeShader);
    const reduce = (entryPoint: string, targets: GPUTextureFormat[], level?: number) =>
      device.createRenderPipeline({
        label: `impostor ${entryPoint}`,
        layout: pipelineLayout(noneLayout, inputLayout),
        vertex: { module: bake, entryPoint: "vs_full" },
        fragment: {
          module: bake,
          entryPoint,
          targets: targets.map((format) => ({ format })),
          ...(level !== undefined && { constants: { level } }),
        },
      });
    const blank = device.createTexture({
      label: "no pyramid",
      format: "r32float",
      size: [1, 1],
      usage: GPUTextureUsage.TEXTURE_BINDING,
    });
    const cell = CELLS[ctx.quality.tier] >> (ctx.quality.lean ? 1 : 0);
    return {
      cell,
      none,
      drawLayout,
      cullLayout,
      materialsLayout,
      shotLayout,
      inputLayout,
      blank,
      noPyramid: blank.createView(),
      sampler: device.createSampler({
        magFilter: "linear",
        minFilter: "linear",
        mipmapFilter: "linear",
      }),
      cull: device.createComputePipeline({
        label: "impostor cull",
        layout: pipelineLayout(cullLayout),
        compute: { module: module("cull", cullShader) },
      }),
      prepass: device.createRenderPipeline({
        label: "impostor prepass",
        layout: pipelineLayout(ctx.globalsLayout, drawLayout, noneLayout, scene.materialLayout),
        vertex: { module: passes, entryPoint: "vs_prepass" },
        fragment: {
          module: passes,
          entryPoint: "fs_prepass",
          targets: [{ format: "rgba16float" }, { format: "rg16float" }],
        },
        depthStencil: depthState(true, "greater"),
      }),
      opaque: device.createRenderPipeline({
        label: "impostor opaque",
        layout: pipelineLayout(
          ctx.globalsLayout,
          drawLayout,
          scene.screenLayout,
          scene.materialLayout,
        ),
        vertex: { module: lit },
        fragment: { module: lit, targets: [{ format: "rgba16float" }] },
        depthStencil: depthState(false, "equal"),
      }),
      sun: device.createRenderPipeline({
        label: "impostor sun",
        layout: pipelineLayout(noneLayout, drawLayout, sunLayout, scene.materialLayout),
        vertex: { module: passes, entryPoint: "vs_sun" },
        fragment: { module: passes, entryPoint: "fs_sun", targets: [] },
        depthStencil: depthState(true, "greater", "depth16unorm"),
      }),
      shot: device.createRenderPipeline({
        label: "impostor shot",
        layout: pipelineLayout(
          ctx.globalsLayout,
          materialsLayout,
          shotLayout,
          scene.materialLayout,
        ),
        vertex: {
          module: bake,
          entryPoint: "vs_shot",
          buffers: [
            {
              arrayStride: VERTEX_FLOATS * 4,
              attributes: [
                { shaderLocation: 0, offset: 0, format: "float32x3" },
                { shaderLocation: 1, offset: 12, format: "float32x3" },
                { shaderLocation: 2, offset: 24, format: "float32x2" },
              ],
            },
          ],
        },
        fragment: {
          module: bake,
          entryPoint: "fs_shot",
          targets: PULLED.map((format) => ({ format })),
        },
        depthStencil: depthState(true, "greater"),
      }),
      pull: reduce("fs_pull", PULLED),
      // Level 0 of the pictures is level 1 of what was taken, twice as large.
      keep: Array.from({ length: mipCount(cell) }, (_, mip) => reduce("fs_keep", FORMATS, mip + 1)),
    };
  }

  /** Photographs the parts, in a submit of its own, so that what it needs can go at once. */
  function photograph(imp: Impostor, globals: GPUBindGroup): void {
    const s = shared!;
    const { cell } = s;
    const { TEXTURE_BINDING, RENDER_ATTACHMENT } = GPUTextureUsage;
    const trash: (GPUBuffer | GPUTexture)[] = [];
    const filled = (label: string, data: Float32Array | Uint32Array, usage: number): GPUBuffer => {
      const made = device.createBuffer({
        label: `impostor ${label}`,
        size: data.byteLength,
        usage: usage | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(made, 0, data as Float32Array<ArrayBuffer>);
      trash.push(made);
      return made;
    };
    const { fit } = imp;
    const shots = new Float32Array(imp.meshes.length * VIEWS * SHOT_FLOATS);
    const words = new Uint32Array(shots.buffer);
    imp.materials.forEach((material, part) => {
      for (let v = 0; v < VIEWS; v++) {
        const elevation = Math.floor(v / AZIMUTHS);
        const { right, up, toward } = pictureBasis(v % AZIMUTHS, elevation);
        const tall = halfUp(fit, (ELEVATIONS[elevation]! * Math.PI) / 180);
        const o = (part * VIEWS + v) * SHOT_FLOATS;
        shots.set(
          [...right, fit.radius * MARGIN, ...up, tall * MARGIN, ...toward, fit.sphere * MARGIN],
          o,
        );
        shots.set(fit.centre, o + 12);
        words[o + 15] = material;
      }
    });
    const shotGroup = device.createBindGroup({
      label: "impostor shots",
      layout: s.shotLayout,
      entries: [
        { binding: 0, resource: { buffer: filled("shots", shots, GPUBufferUsage.STORAGE) } },
      ],
    });
    const materials = device.createBindGroup({
      label: "impostor bake materials",
      layout: s.materialsLayout,
      entries: [{ binding: 4, resource: { buffer: scene.geometry.materials } }],
    });
    // What is taken, down to one texel per picture.
    const levels = Math.log2(cell * 2) + 1;
    const size: [number, number] = [AZIMUTHS * cell * 2, ELEVATIONS.length * cell * 2];
    const taken = PULLED.map((format) => {
      const made = device.createTexture({
        label: "impostor taken",
        format,
        size,
        mipLevelCount: levels,
        usage: TEXTURE_BINDING | RENDER_ATTACHMENT,
      });
      trash.push(made);
      return made;
    });
    const depth = device.createTexture({
      label: "impostor taken depth",
      format: "depth32float",
      size,
      usage: RENDER_ATTACHMENT,
    });
    trash.push(depth);
    const inputs = (views: GPUTextureView[]) =>
      device.createBindGroup({
        label: "impostor reduce",
        layout: s.inputLayout,
        entries: views.map((resource, i) => ({ binding: 5 + i, resource })),
      });

    const encoder = device.createCommandEncoder({ label: "impostor bake" });
    const shoot = encoder.beginRenderPass({
      label: "impostor shots",
      colorAttachments: into(taken, 0),
      depthStencilAttachment: {
        view: depth.createView(),
        depthClearValue: 0,
        depthLoadOp: "clear",
        depthStoreOp: "discard",
      },
    });
    shoot.setPipeline(s.shot);
    shoot.setBindGroup(0, globals);
    shoot.setBindGroup(1, materials);
    shoot.setBindGroup(2, shotGroup);
    shoot.setBindGroup(3, scene.materialGroup);
    imp.meshes.forEach(({ vertices, indices }, part) => {
      shoot.setVertexBuffer(0, filled("vertices", vertices, GPUBufferUsage.VERTEX));
      shoot.setIndexBuffer(filled("indices", indices, GPUBufferUsage.INDEX), "uint32");
      for (let v = 0; v < VIEWS; v++) {
        const [x, y] = [v % AZIMUTHS, Math.floor(v / AZIMUTHS)];
        shoot.setViewport(x * cell * 2, y * cell * 2, cell * 2, cell * 2, 0, 1);
        shoot.drawIndexed(indices.length, 1, 0, 0, part * VIEWS + v);
      }
    });
    shoot.end();
    const reduce = (
      pipeline: GPURenderPipeline,
      group: GPUBindGroup,
      attachments: GPURenderPassColorAttachment[],
    ): void => {
      const pass = encoder.beginRenderPass({
        label: "impostor reduce",
        colorAttachments: attachments,
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, s.none);
      pass.setBindGroup(1, group);
      pass.draw(3);
      pass.end();
    };
    for (let k = 1; k < levels; k++) {
      reduce(s.pull, inputs(taken.map((t) => levelOf(t, k - 1))), into(taken, k));
    }
    const pulled = inputs(taken.map((t) => t.createView()));
    s.keep.forEach((pipeline, level) => reduce(pipeline, pulled, into(imp.sheets, level)));
    device.queue.submit([encoder.finish()]);
    for (const t of trash) t.destroy();
    imp.baked = true;
    bakes++;
  }

  function create(desc: ImpostorDesc): Impostor {
    shared ??= createShared();
    const s = shared;
    const { geometry } = scene;
    const span = geometry.span(desc.transforms);
    if (desc.parts.length === 0) throw new RangeError("an impostor needs parts");
    if (!(desc.near > 0)) throw new RangeError("an impostor needs a near limit");
    if (desc.instances.some((i) => i >= span.size)) {
      throw new RangeError("instance beyond the transforms");
    }
    const meshes = desc.parts.map((p) => geometry.meshOf(p.mesh));
    const kinds = desc.parts.map((p) => geometry.materialOf(p.material));
    const fit = fitParts(meshes);
    const filled = (label: string, data: Float32Array | Uint32Array, usage: number): GPUBuffer => {
      const made = device.createBuffer({
        label: `impostor ${label}`,
        size: Math.max(4, data.byteLength),
        usage: usage | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(made, 0, data as Float32Array<ArrayBuffer>);
      return made;
    };
    const instances = filled(
      "instances",
      desc.instances.map((i) => span.at + i),
      GPUBufferUsage.STORAGE,
    );
    const uniforms = filled(
      "uniforms",
      new Float32Array([
        ...fit.centre,
        fit.radius * MARGIN,
        fit.height * MARGIN,
        fit.sphere * MARGIN,
        s.cell,
        0,
      ]),
      GPUBufferUsage.UNIFORM,
    );
    // One MaterialData: white, the pictures carry the colour.
    const leaves = kinds.find((m) => (m.translucency ?? 0) > 0) ?? kinds[0]!;
    const data = new Float32Array(16);
    data.set([1, 1, 1, leaves.roughness ?? 0.8]);
    data[12] = 1; // opacity
    data[14] = desc.translucency ?? leaves.translucency ?? 0;
    const material = filled("material", data, GPUBufferUsage.STORAGE);
    const sheets = FORMATS.map((format) =>
      device.createTexture({
        label: "impostor pictures",
        format,
        size: [AZIMUTHS * s.cell, ELEVATIONS.length * s.cell],
        mipLevelCount: mipCount(s.cell),
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
      }),
    );
    const pictures = device.createBindGroup({
      label: "impostor pictures",
      layout: scene.materialLayout,
      entries: [
        { binding: 0, resource: sheets[0]!.createView({ dimension: "2d-array" }) },
        { binding: 1, resource: sheets[1]!.createView({ dimension: "2d-array" }) },
        { binding: 2, resource: s.sampler },
      ],
    });
    return {
      desc: { ...desc, instances: desc.instances.slice() },
      handle: { visible: true },
      meshes,
      materials: desc.parts.map((p) => p.material),
      fit,
      instances,
      uniforms,
      material,
      sheets,
      pictures,
      baked: false,
      views: [],
    };
  }

  function viewOf(imp: Impostor, index: number): View {
    const found = imp.views[index];
    if (found) return found;
    const { COPY_DST, UNIFORM, STORAGE, INDIRECT } = GPUBufferUsage;
    const data = new Float32Array(CULL_FLOATS);
    const made: View = {
      uniforms: device.createBuffer({
        label: "impostor cull",
        size: CULL_FLOATS * 4,
        usage: UNIFORM | COPY_DST,
      }),
      arguments: device.createBuffer({
        label: "impostor arguments",
        size: 16,
        usage: STORAGE | INDIRECT | COPY_DST,
      }),
      visible: device.createBuffer({
        label: "impostor visible",
        size: Math.max(1, imp.desc.instances.length) * 8,
        usage: STORAGE,
      }),
      data,
      words: new Uint32Array(data.buffer),
      geometry: -1,
      pyramid: -1,
    };
    imp.views[index] = made;
    return made;
  }

  // Reused every frame.
  const reset = new Uint32Array([6, 0, 0, 0]);
  const clipped = new Float32Array(16);
  const passDesc: GPUComputePassDescriptor = { label: "impostor cull" };
  const mainEye = new Float32Array(3);

  /** Fills in what every view needs, and its bind groups. */
  function prepare(
    imp: Impostor,
    view: View,
    eye: ArrayLike<number>,
    pyramid: Pyramid | undefined,
  ): void {
    const s = shared!;
    const { geometry } = scene;
    const { data, words } = view;
    for (let c = 0; c < 3; c++) {
      data[40 + c] = eye[c]!;
      data[44 + c] = imp.fit.centre[c]!;
    }
    data[43] = imp.desc.near;
    data[47] = imp.fit.sphere;
    words[51] = imp.desc.instances.length;
    device.queue.writeBuffer(view.uniforms, 0, data);
    device.queue.writeBuffer(view.arguments, 0, reset);
    const seen = pyramid?.version ?? 0;
    if (view.geometry === geometry.version && view.pyramid === seen) return;
    view.geometry = geometry.version;
    view.pyramid = seen;
    view.cull = device.createBindGroup({
      label: "impostor cull",
      layout: s.cullLayout,
      entries: [
        ...[view.uniforms, imp.instances, geometry.transforms, view.visible, view.arguments].map(
          (buffer, binding) => ({ binding, resource: { buffer } }),
        ),
        { binding: 5, resource: pyramid?.view ?? s.noPyramid },
      ],
    });
    view.draw = device.createBindGroup({
      label: "impostor draw",
      layout: s.drawLayout,
      entries: [imp.uniforms, geometry.transforms, view.visible, imp.material].map(
        (buffer, binding) => ({ binding, resource: { buffer } }),
      ),
    });
  }

  const dispatch = (pass: GPUComputePassEncoder, imp: Impostor, view: View): void => {
    pass.setBindGroup(0, view.cull!);
    pass.dispatchWorkgroups(Math.ceil(imp.desc.instances.length / 64));
  };

  const casts = (imp: Impostor): boolean => imp.handle.visible && imp.desc.castsShadow !== false;

  const draw = (
    pass: GPURenderPassEncoder,
    pipeline: GPURenderPipeline,
    index: number,
    wanted: (imp: Impostor) => boolean,
  ): void => {
    pass.setPipeline(pipeline);
    for (const imp of all) {
      const view = imp.views[index];
      if (!wanted(imp) || !view?.draw) continue;
      pass.setBindGroup(1, view.draw);
      pass.setBindGroup(3, imp.pictures);
      pass.drawIndirect(view.arguments, 0);
      stats.drawCalls++;
    }
  };
  const shown = (imp: Impostor): boolean => imp.handle.visible;

  const sun: DrawerView<Float32Array<ArrayBuffer>> = {
    cull(encoder, index, rows, eye) {
      // Depth does not cull: 0.5 for every point.
      clipped.fill(0);
      for (let c = 0; c < 4; c++) {
        clipped[c * 4] = rows[c]!;
        clipped[c * 4 + 1] = rows[4 + c]!;
      }
      clipped[14] = 0.5;
      clipped[15] = 1;
      for (const imp of all) {
        if (!casts(imp)) continue;
        const view = viewOf(imp, 1 + index);
        frustumPlanes(view.data, 0, clipped);
        prepare(imp, view, eye, undefined);
      }
      passDesc.timestampWrites = undefined;
      const pass = encoder.beginComputePass(passDesc);
      pass.setPipeline(shared!.cull);
      for (const imp of all) if (casts(imp)) dispatch(pass, imp, imp.views[1 + index]!);
      pass.end();
    },
    draw(pass, index) {
      draw(pass, shared!.sun, 1 + index, casts);
    },
  };

  const drawer: Drawer = {
    get version() {
      let visible = 0;
      for (const imp of all) if (imp.handle.visible) visible++;
      return all.length + visible + bakes;
    },
    cull(frame, main) {
      mainEye.set(main.eye);
      if (bakedWith !== scene.materialGroup) {
        bakedWith = scene.materialGroup;
        for (const imp of all) imp.baked = false;
      }
      for (const imp of all) {
        if (!imp.baked) photograph(imp, frame.globals);
        const view = viewOf(imp, 0);
        const { data, words } = view;
        const m = main.viewProj;
        frustumPlanes(data, 0, m);
        data.set(m, 24);
        data[48] = main.width;
        data[49] = main.height;
        // The length of the y row is cot(fov / 2).
        data[50] = (Math.hypot(m[1]!, m[5]!, m[9]!) * main.height) / 2;
        words[52] = 1;
      }
    },
    // Late only: after the pyramid of the meshes and the ground, to be tested against it.
    cullLate(frame, pyramid) {
      passDesc.timestampWrites = frame.timestamps("cull impostors").timestampWrites as
        | GPUComputePassTimestampWrites
        | undefined;
      for (const imp of all) {
        if (imp.handle.visible) prepare(imp, imp.views[0]!, mainEye, pyramid);
      }
      const pass = frame.encoder.beginComputePass(passDesc);
      pass.setPipeline(shared!.cull);
      for (const imp of all) if (imp.handle.visible) dispatch(pass, imp, imp.views[0]!);
      pass.end();
    },
    prepassLate(pass) {
      draw(pass, shared!.prepass, 0, shown);
    },
    opaque(pass) {
      draw(pass, shared!.opaque, 0, shown);
    },
    sun,
    bounds(box) {
      for (const imp of all) {
        if (!casts(imp)) continue;
        const span = scene.geometry.span(imp.desc.transforms);
        if (!span.isStatic()) continue;
        for (const i of imp.desc.instances) {
          growBox(box, span.matrices, i * 16, imp.fit.min, imp.fit.max);
        }
      }
    },
  };

  return {
    add(desc: ImpostorDesc): Batch {
      const made = create(desc);
      if (all.length === 0) scene.drawers.push(drawer);
      all.push(made);
      return made.handle;
    },
    destroy(): void {
      for (const imp of all) {
        for (const b of [imp.instances, imp.uniforms, imp.material]) b.destroy();
        for (const t of imp.sheets) t.destroy();
        for (const v of imp.views) {
          v?.uniforms.destroy();
          v?.arguments.destroy();
          v?.visible.destroy();
        }
      }
      shared?.blank.destroy();
    },
  };
}
