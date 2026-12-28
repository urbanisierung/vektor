/**
 * The ground: patches of a quadtree picked on the GPU (terrainplan.ts), drawn inside the scene's passes, painted
 * with up to 16 materials (terrain_shade.wgsl).
 */
import {
  type EngineContext,
  type LandField,
  FieldWork,
  type MeshData,
  type Stats,
  type Terrain,
  type Tier,
} from "../api";
import { mat4 } from "../math";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer, type DrawerView } from "../renderer/drawer";
import { type Pyramid } from "../renderer/hiz";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import landShader from "./land.wgsl?raw";
import { type Scene } from "./scene";
import groundShader from "./terrain.wgsl?raw";
import bakeShader from "./terrain_bake.wgsl?raw";
import cullShader from "./terrain_cull.wgsl?raw";
import passShader from "./terrain_passes.wgsl?raw";
import fieldsShader from "./fields.wgsl?raw";
import shadeShader from "./terrain_shade.wgsl?raw";
import sunShader from "./terrain_sun.wgsl?raw";
import { flood, surfaceAt } from "./waterplan";
import { createNodes, measureNodes, type Nodes, patchIndices } from "./terrainplan";

/** The finest level reaches at least so many samples. */
const SAMPLES = 16;
/** `finest`: how far the finest level reaches, metres; `far`: where the painted patterns end. */
const TIERS: Record<Tier, { finest: number; far: number; relief: number; detail: number }> = {
  phone: { finest: 80, far: 170, relief: 0, detail: 0 },
  low: { finest: 80, far: 170, relief: 0, detail: 0 },
  medium: { finest: 110, far: 700, relief: 0, detail: 0 },
  high: { finest: 150, far: 1800, relief: 0.035, detail: 1 },
  ultra: { finest: 220, far: 2600, relief: 0.035, detail: 1 },
};
export const DRY = -100;
const MAP_FORMAT = "rgba16float";
/** Under painted streets on a phone only the normals are kept: 21 MB less. */
const NORMALS_FORMAT = "rg16float";
const VIEW_FLOATS = 64;
const LAND_FLOATS = 28;
/** `Terrain.fields`: cover values from 16 to 254 or 255. */
export const MAX_FIELDS = 240;
const FIELD_FLOATS = 8;
const ARGUMENT_WORDS = 5;
const TIDE = 24;

/** The part of a shader before one of its functions: helpers without what comes after. */
export function before(code: string, name: string): string {
  const at = code.indexOf(`\nfn ${name}(`);
  if (at < 0) throw new Error(`no fn ${name} in the shader`);
  return code.slice(0, at + 1);
}
/** `struct Name { ... }` out of a shader. */
export function structOf(code: string, name: string): string {
  const at = code.indexOf(`struct ${name} {`);
  if (at < 0) throw new Error(`no struct ${name} in the shader`);
  return `${code.slice(at, code.indexOf("\n}", at))}\n}\n`;
}

/** Of `Land.fields` in land.wgsl. */
export function packFields(
  fields: readonly LandField[],
  layers: number,
): Float32Array<ArrayBuffer> {
  if (fields.length > MAX_FIELDS)
    throw new RangeError(`a terrain has at most ${MAX_FIELDS} fields`);
  const out = new Float32Array(fields.length * FIELD_FLOATS);
  fields.forEach(({ layer, tint, rows }, i) => {
    if (!(layer >= 0 && layer < layers)) throw new RangeError(`field ${i} has no layer ${layer}`);
    out.set([...(tint ?? [1, 1, 1]), layer], i * FIELD_FLOATS);
    if (!rows) return;
    const strength = Math.min(Math.max(rows.strength, 0), 0.99);
    out.set(
      [
        Math.cos(rows.direction),
        Math.sin(rows.direction),
        rows.apart,
        FieldWork[rows.work] + strength,
      ],
      i * FIELD_FLOATS + 4,
    );
  });
  return out;
}

/** What others read of the ground; `land.wgsl` explains it. */
export interface Ground {
  /** r32float, one texel per sample. */
  readonly heights: GPUTextureView;
  /** rgba16float array of two layers. */
  readonly map: GPUTextureView;
  /** The uniform `Land`. */
  readonly info: GPUBuffer;
  readonly terrain: Terrain;
}

/** What paints the ground instead of terrain_shade.wgsl: its shader, and what that binds as group 3. */
export interface GroundPaint {
  shader: string;
  layout: GPUBindGroupLayout;
  group(): GPUBindGroup;
}

const setEye = (data: Float32Array, eye: ArrayLike<number>): void => {
  for (let c = 0; c < 3; c++) data[24 + c] = eye[c]!;
};

export function createTerrain(ctx: EngineContext, scene: Scene, stats: Stats, paint?: GroundPaint) {
  const { device } = ctx;
  const tier = TIERS[ctx.quality.tier];
  const storage: GPUBufferBindingLayout = { type: "read-only-storage" };
  const unfiltered: GPUTextureBindingLayout = { sampleType: "unfilterable-float" };

  let made: ReturnType<typeof create> | undefined;
  let shared: ReturnType<typeof createShared> | undefined;
  let version = 0;

  /** What does not depend on the terrain. */
  function createShared() {
    const { VERTEX, FRAGMENT, COMPUTE } = GPUShaderStage;
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
    // Another paint needs the room: a stage binds 16 textures at most.
    const seen = paint ? VERTEX : VERTEX | FRAGMENT;
    const landLayout = device.createBindGroupLayout({
      label: "ground",
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
        { binding: 1, visibility: VERTEX, buffer: {} },
        { binding: 2, visibility: seen, texture: unfiltered },
        { binding: 3, visibility: VERTEX, buffer: storage },
        { binding: 4, visibility: seen, texture: { viewDimension: "2d-array" } },
        { binding: 5, visibility: FRAGMENT, buffer: storage },
      ],
    });
    const depthLayout = device.createBindGroupLayout({
      label: "ground depth",
      entries: [
        { binding: 0, visibility: VERTEX, buffer: {} },
        { binding: 1, visibility: VERTEX, buffer: {} },
        { binding: 2, visibility: VERTEX, texture: unfiltered },
        { binding: 3, visibility: VERTEX, buffer: storage },
      ],
    });
    const cullLayout = device.createBindGroupLayout({
      label: "ground cull",
      entries: [
        { binding: 0, visibility: COMPUTE, buffer: {} },
        { binding: 1, visibility: COMPUTE, buffer: {} },
        { binding: 2, visibility: COMPUTE, buffer: storage },
        { binding: 3, visibility: COMPUTE, buffer: { type: "storage" } },
        { binding: 4, visibility: COMPUTE, buffer: { type: "storage" } },
        { binding: 5, visibility: COMPUTE, buffer: { type: "storage" } },
        { binding: 6, visibility: COMPUTE, texture: unfiltered },
      ],
    });
    const cullModule = device.createShaderModule({
      label: "ground cull",
      code: landShader + cullShader,
    });
    const cullStage = (entryPoint: string): GPUComputePipeline =>
      device.createComputePipeline({
        label: `ground ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [cullLayout] }),
        compute: { module: cullModule, entryPoint },
      });

    const ground = landShader + groundShader;
    const helpers = before(surfaceShader, "surface");
    const painted = structOf(vertexShader, "MaterialData") + helpers + fieldsShader + shadeShader;
    const shown = paint ? structOf(vertexShader, "MaterialData") + helpers + paint.shader : painted;
    const lit =
      ctx.common + ground + shown + brdfShader + probeLookup + mirrorLookup + opaqueShader;
    const prepassModule = device.createShaderModule({
      label: "ground prepass",
      code: ctx.common + ground + shown + passShader,
    });
    const litModule = device.createShaderModule({ label: "ground", code: lit });
    const pipeline = (
      label: string,
      module: GPUShaderModule,
      groups: GPUBindGroupLayout[],
      targets: GPUTextureFormat[],
      depthCompare: GPUCompareFunction,
      entries: { vs: string; fs: string },
      capture = false,
    ): GPURenderPipeline =>
      device.createRenderPipeline({
        label,
        layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
        vertex: { module, entryPoint: entries.vs },
        fragment: {
          module,
          entryPoint: entries.fs,
          targets: targets.map((format) => ({ format })),
          ...(capture && { constants: { capture: 1 } }),
        },
        primitive: { cullMode: "back", frontFace: capture ? "cw" : "ccw" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: depthCompare === "greater",
          depthCompare,
        },
      });
    const own = [ctx.globalsLayout, landLayout];
    const paintLayout = paint?.layout ?? scene.materialLayout;
    const litGroups = [...own, scene.screenLayout, paintLayout];
    const main = { vs: "vs", fs: "fs" };

    const bakeLayout = device.createBindGroupLayout({
      label: "ground bake",
      entries: [
        { binding: 0, visibility: FRAGMENT, buffer: {} },
        { binding: 2, visibility: FRAGMENT, texture: unfiltered },
        { binding: 5, visibility: FRAGMENT, buffer: storage },
      ],
    });
    const inputLayout = device.createBindGroupLayout({
      label: "ground bake inputs",
      entries: [
        { binding: 0, visibility: FRAGMENT, texture: { sampleType: "uint" } },
        { binding: 1, visibility: FRAGMENT, texture: unfiltered },
      ],
    });
    const mipLayout = device.createBindGroupLayout({
      label: "ground mips",
      entries: [{ binding: 2, visibility: FRAGMENT, texture: { viewDimension: "2d-array" } }],
    });
    const bakeModule = device.createShaderModule({
      label: "ground bake",
      code: ctx.common + ground + painted + bakeShader,
    });
    const bake = (fs: string, groups: GPUBindGroupLayout[], normals: boolean): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `ground ${fs}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
        vertex: { module: bakeModule, entryPoint: "vs_bake" },
        fragment: {
          module: bakeModule,
          entryPoint: fs,
          targets: normals
            ? [{ format: NORMALS_FORMAT }]
            : [{ format: MAP_FORMAT }, { format: MAP_FORMAT }],
        },
      });
    const sunModule = device.createShaderModule({
      label: "ground sun",
      code: ctx.common + ground + sunShader,
    });
    const indexData = patchIndices();
    const indices = device.createBuffer({
      label: "ground indices",
      size: indexData.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(indices, 0, indexData);
    const blank = device.createTexture({
      label: "no pyramid",
      format: "r32float",
      size: [1, 1],
      usage: GPUTextureUsage.TEXTURE_BINDING,
    });
    return {
      none,
      landLayout,
      depthLayout,
      cullLayout,
      bakeLayout,
      inputLayout,
      mipLayout,
      indices,
      indexCount: indexData.length,
      blank,
      noPyramid: blank.createView(),
      all: cullStage("cs"),
      early: cullStage("cs_early"),
      late: cullStage("cs_late"),
      prepass: pipeline(
        "ground prepass",
        prepassModule,
        [...own, noneLayout, paintLayout],
        ["rgba16float", "rg16float"],
        "greater",
        { vs: "vs_prepass", fs: "fs_prepass" },
      ),
      opaque: pipeline("ground", litModule, litGroups, ["rgba16float"], "equal", main),
      capture: pipeline(
        "ground capture",
        litModule,
        litGroups,
        ["rgba16float"],
        "greater",
        main,
        true,
      ),
      bakers: (normals: boolean) => ({
        bake: bake(
          "fs_bake",
          [ctx.globalsLayout, bakeLayout, inputLayout, scene.materialLayout],
          normals,
        ),
        mip: bake("fs_mip", [ctx.globalsLayout, noneLayout, mipLayout], normals),
      }),
      sun: (format: GPUTextureFormat): GPURenderPipeline =>
        device.createRenderPipeline({
          label: "ground sun",
          layout: device.createPipelineLayout({ bindGroupLayouts: [noneLayout, depthLayout] }),
          vertex: { module: sunModule },
          primitive: { cullMode: "none" },
          // Away from the sun: the smooth normals that the shading goes by are not those of the triangles.
          depthStencil: {
            format,
            depthWriteEnabled: true,
            depthCompare: "greater",
            depthBias: -1,
            depthBiasSlopeScale: -1.5,
          },
        }),
      destroy(): void {
        indices.destroy();
        blank.destroy();
      },
    };
  }

  /** The culled patches of one view. */
  function createList(nodes: Nodes, land: GPUBuffer, bounds: GPUBuffer, heights: GPUTextureView) {
    const s = shared!;
    const buffer = (label: string, size: number, usage: number): GPUBuffer =>
      device.createBuffer({ label: `ground ${label}`, size, usage });
    const view = buffer("view", VIEW_FLOATS * 4, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    const patches = buffer("patches", nodes.count * 4, GPUBufferUsage.STORAGE);
    const args = buffer(
      "arguments",
      ARGUMENT_WORDS * 4,
      GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST,
    );
    const reset = new Uint32Array(ARGUMENT_WORDS);
    reset[0] = s.indexCount;
    const data = new Float32Array(VIEW_FLOATS);
    const words = new Uint32Array(data.buffer);
    const passDesc: GPUComputePassDescriptor = { label: "ground cull" };
    const depthGroup = device.createBindGroup({
      label: "ground depth",
      layout: s.depthLayout,
      entries: [
        { binding: 0, resource: { buffer: land } },
        { binding: 1, resource: { buffer: view } },
        { binding: 2, resource: heights },
        { binding: 3, resource: { buffer: patches } },
      ],
    });
    return {
      view,
      patches,
      args,
      /** `LandView`; write it before `cull`. */
      data,
      words,
      depthGroup,
      cullGroup: (retest: GPUBuffer, pyramid: GPUTextureView): GPUBindGroup =>
        device.createBindGroup({
          label: "ground cull",
          layout: s.cullLayout,
          entries: [
            ...[land, view, bounds, patches, args, retest].map((b, binding) => ({
              binding,
              resource: { buffer: b },
            })),
            { binding: 6, resource: pyramid },
          ],
        }),
      cull(
        encoder: GPUCommandEncoder,
        pipeline: GPUComputePipeline,
        group: GPUBindGroup,
        timestamps?: { timestampWrites?: GPUComputePassTimestampWrites },
      ): void {
        device.queue.writeBuffer(view, 0, data);
        device.queue.writeBuffer(args, 0, reset);
        passDesc.timestampWrites = timestamps?.timestampWrites;
        const pass = encoder.beginComputePass(passDesc);
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(Math.ceil(nodes.count / 64));
        pass.end();
      },
      draw(pass: GPURenderPassEncoder): void {
        pass.setIndexBuffer(s.indices, "uint16");
        pass.drawIndexedIndirect(args, 0);
        stats.drawCalls++;
      },
      destroy(): void {
        for (const b of [view, patches, args]) b.destroy();
      },
    };
  }

  function create(terrain: Terrain) {
    const { side, spacing, min, heights, cover, layers } = terrain;
    if (layers.length < 1 || layers.length > 16)
      throw new RangeError("a terrain has 1 to 16 layers");
    shared ??= createShared();
    const s = shared;
    const nodes = createNodes(terrain);
    const { TEXTURE_BINDING, COPY_DST, RENDER_ATTACHMENT } = GPUTextureUsage;
    const normals = terrain.streets !== undefined && ctx.quality.tier === "phone";
    const bakers = s.bakers(normals);
    const grid = (label: string, format: GPUTextureFormat, across = side): GPUTexture =>
      device.createTexture({
        label: `ground ${label}`,
        format,
        size: [across, across],
        usage: TEXTURE_BINDING | COPY_DST,
      });
    const fill = (texture: GPUTexture, data: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>) =>
      device.queue.writeTexture({ texture }, data, { bytesPerRow: side * data.BYTES_PER_ELEMENT }, [
        side,
        side,
      ]);
    const heightMap = grid("heights", "r32float");
    const coverMap = grid("cover", "r8uint");
    const halved = !!terrain.halved && !terrain.streets;
    // Streets know their own water.
    const dry = normals || halved;
    const waterMap = grid("water", "r32float", dry ? 1 : side);
    fill(heightMap, heights);
    fill(coverMap, cover);
    if (dry) device.queue.writeTexture({ texture: waterMap }, new Float32Array([DRY]), {}, [1]);
    else fill(waterMap, new Float32Array(side * side).fill(DRY));
    const across = halved ? (side - 1) / 2 + 1 : side;
    const mips = Math.floor(Math.log2(across)) + 1;
    const map = device.createTexture({
      label: "ground map",
      format: normals ? NORMALS_FORMAT : MAP_FORMAT,
      size: [across, across, normals ? 1 : 2],
      mipLevelCount: mips,
      usage: TEXTURE_BINDING | RENDER_ATTACHMENT,
    });
    const mapView = map.createView({ dimension: "2d-array" });
    const heightView = heightMap.createView();
    const bounds = device.createBuffer({
      label: "ground bounds",
      size: nodes.bounds.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(bounds, 0, nodes.bounds);
    const info = new Float32Array(LAND_FLOATS + MAX_FIELDS * FIELD_FLOATS);
    info.set(packFields(terrain.fields ?? [], layers.length), LAND_FLOATS);
    const infoWords = new Uint32Array(info.buffer);
    info.set([min[0], min[1], spacing]);
    infoWords[3] = side;
    // Hills seen from above show every coarse triangle, and the sun's shade over the land (suncity.ts) knows the true height.
    // Land with samples far apart needs few triangles, and one step coarser it would swallow roads and walls that lie on it.
    // Mountains show their outline against the sky: a coarse one would be a cone.
    const reach = terrain.streets?.peaks
      ? tier.finest < 100
        ? 32
        : 40
      : terrain.streets?.natural
        ? 3
        : 1;
    info[4] = Math.max(tier.finest * reach, SAMPLES * spacing);
    infoWords[5] = nodes.levels;
    info[6] = tier.far;
    info[7] = tier.relief;
    infoWords.set(layers, 8);
    info[TIDE + 1] = tier.detail;
    infoWords[TIDE + 2] = halved ? 2 : 1;
    const land = device.createBuffer({
      label: "land",
      size: info.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(land, 0, info);
    const retest = device.createBuffer({
      label: "ground retest",
      size: nodes.count * 4,
      usage: GPUBufferUsage.STORAGE,
    });

    const list = () => createList(nodes, land, bounds, heightView);
    const early = list();
    const late = list();
    // Each view that is only culled by its frustum gets its list with its first use.
    const plain = () => {
      const l = list();
      return { ...l, group: l.cullGroup(retest, s.noPyramid) };
    };
    const suns: ReturnType<typeof plain>[] = [];
    const faces: ReturnType<typeof plain>[] = [];

    const inputs = device.createBindGroup({
      label: "ground bake inputs",
      layout: s.inputLayout,
      entries: [
        { binding: 0, resource: coverMap.createView() },
        { binding: 1, resource: waterMap.createView() },
      ],
    });
    const attachment = (baseMipLevel: number): GPURenderPassDescriptor => ({
      label: "ground bake",
      colorAttachments: (normals ? [0] : [0, 1]).map((baseArrayLayer) => ({
        view: map.createView({
          dimension: "2d",
          baseMipLevel,
          mipLevelCount: 1,
          baseArrayLayer,
          arrayLayerCount: 1,
        }),
        loadOp: "clear" as const,
        storeOp: "store" as const,
      })),
    });
    const mipGroups = Array.from({ length: mips - 1 }, (_, baseMipLevel) =>
      device.createBindGroup({
        label: "ground mips",
        layout: s.mipLayout,
        entries: [
          {
            binding: 2,
            resource: map.createView({ dimension: "2d-array", baseMipLevel, mipLevelCount: 1 }),
          },
        ],
      }),
    );

    return {
      ground: { heights: heightView, map: mapView, info: land, terrain } satisfies Ground,
      terrain,
      nodes,
      land,
      info,
      early,
      late,
      earlyGroup: early.cullGroup(retest, s.noPyramid),
      lateGroup: late.cullGroup(retest, s.noPyramid),
      retest,
      suns,
      faces,
      plain,
      heights: heightView,
      map: mapView,
      /** Group 1 of a painted pass over `from`. */
      group: (from: { view: GPUBuffer; patches: GPUBuffer }): GPUBindGroup =>
        device.createBindGroup({
          label: "ground",
          layout: s.landLayout,
          entries: [
            { binding: 0, resource: { buffer: land } },
            { binding: 1, resource: { buffer: from.view } },
            { binding: 2, resource: heightView },
            { binding: 3, resource: { buffer: from.patches } },
            { binding: 4, resource: mapView },
            { binding: 5, resource: { buffer: scene.geometry.materials } },
          ],
        }),
      /** The heights and the cover from column i0, row j0 to i1, j1. */
      resend(i0: number, j0: number, i1: number, j1: number): void {
        for (const [texture, data] of [
          [heightMap, heights],
          [coverMap, cover],
        ] as const) {
          const bytesPerRow = side * data.BYTES_PER_ELEMENT;
          device.queue.writeTexture(
            { texture, origin: [i0, j0] },
            data,
            { bytesPerRow, offset: j0 * bytesPerRow + i0 * data.BYTES_PER_ELEMENT },
            [i1 - i0 + 1, j1 - j0 + 1],
          );
        }
        measureNodes(nodes, terrain, i0, j0, i1, j1);
        device.queue.writeBuffer(bounds, 0, nodes.bounds);
      },
      sendWater: (depth: Float32Array<ArrayBuffer>): void => {
        if (!dry) fill(waterMap, depth);
      },
      bake(encoder: GPUCommandEncoder, globals: GPUBindGroup): void {
        const group = device.createBindGroup({
          label: "ground bake",
          layout: s.bakeLayout,
          entries: [
            { binding: 0, resource: { buffer: land } },
            { binding: 2, resource: heightView },
            { binding: 5, resource: { buffer: scene.geometry.materials } },
          ],
        });
        const first = encoder.beginRenderPass(attachment(0));
        first.setPipeline(bakers.bake);
        first.setBindGroup(0, globals);
        first.setBindGroup(1, group);
        first.setBindGroup(2, inputs);
        first.setBindGroup(3, scene.materialGroup);
        first.draw(3);
        first.end();
        mipGroups.forEach((from, i) => {
          const pass = encoder.beginRenderPass(attachment(i + 1));
          pass.setPipeline(bakers.mip);
          pass.setBindGroup(0, globals);
          pass.setBindGroup(1, s.none);
          pass.setBindGroup(2, from);
          pass.draw(3);
          pass.end();
        });
      },
      destroy(): void {
        for (const t of [heightMap, coverMap, waterMap, map]) t.destroy();
        for (const b of [bounds, land, retest]) b.destroy();
        for (const l of [early, late, ...suns, ...faces]) l.destroy();
      },
    };
  }

  let sunPipeline: GPURenderPipeline | undefined;
  // The painted passes' groups, made again when the materials' buffer is replaced.
  let builtFor = -1;
  let painted = {
    early: undefined as GPUBindGroup | undefined,
    late: undefined as GPUBindGroup | undefined,
  };
  let pyramidVersion = -1;
  let pyramidSeen: Pyramid | undefined;
  let earlyCull: GPUBindGroup | undefined;
  let lateCull: GPUBindGroup | undefined;
  let bakedWith: GPUBindGroup | undefined; // the material textures in the map
  let bakedMaterials: GPUBuffer | undefined;
  let baked = false;
  const clipped = mat4();

  const refresh = (): void => {
    if (!made || builtFor === scene.geometry.version) return;
    builtFor = scene.geometry.version;
    painted = { early: made.group(made.early), late: made.group(made.late) };
  };
  const bindPainted = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(3, paint?.group() ?? scene.materialGroup);
  };

  /** Whoever draws next expects the materials there. */
  const release = (pass: GPURenderPassEncoder): void => {
    if (paint) pass.setBindGroup(3, scene.materialGroup);
  };

  const sun: DrawerView<Float32Array<ArrayBuffer>> = {
    cull(encoder, view, rows, eye) {
      if (!made) return;
      const l = (made.suns[view] ??= made.plain());
      // Depth does not cull: 0.5 for every point.
      clipped.fill(0);
      for (let c = 0; c < 4; c++) {
        clipped[c * 4] = rows[c]!;
        clipped[c * 4 + 1] = rows[4 + c]!;
      }
      clipped[14] = 0.5;
      clipped[15] = 1;
      frustumPlanes(l.data, 0, clipped);
      setEye(l.data, eye);
      l.data.set(rows, 28);
      l.cull(encoder, shared!.all, l.group);
    },
    draw(pass, view) {
      if (!made) return;
      sunPipeline ??= shared!.sun("depth16unorm");
      const l = made.suns[view]!;
      pass.setPipeline(sunPipeline);
      pass.setBindGroup(1, l.depthGroup);
      l.draw(pass);
    },
  };
  const face: DrawerView<Float32Array<ArrayBuffer>> = {
    cull(encoder, view, viewProj, eye) {
      if (!made) return;
      const l = (made.faces[view] ??= made.plain());
      frustumPlanes(l.data, 0, viewProj);
      setEye(l.data, eye);
      l.cull(encoder, shared!.all, l.group);
    },
    draw(pass, view) {
      if (!made) return;
      const l = made.faces[view]!;
      bindPainted(pass, shared!.capture);
      pass.setBindGroup(1, made.group(l)); // rare enough
      l.draw(pass);
    },
  };

  const drawer: Drawer = {
    ground: true,
    get version() {
      return version;
    },
    cull(frame, view) {
      if (!made) return;
      refresh();
      // A resize has destroyed the pyramid these groups hold: without them until `cullLate` has the new one.
      if (pyramidSeen && pyramidSeen.version !== pyramidVersion) earlyCull = lateCull = undefined;
      if (
        !baked ||
        bakedWith !== scene.materialGroup ||
        bakedMaterials !== scene.geometry.materials
      ) {
        baked = true;
        bakedWith = scene.materialGroup;
        bakedMaterials = scene.geometry.materials;
        made.bake(frame.encoder, frame.globals);
      }
      for (const { data, words } of [made.early, made.late]) {
        frustumPlanes(data, 0, view.viewProj);
        setEye(data, view.eye);
        words[27] = view.history && earlyCull ? 1 : 0;
        data.set(view.previousViewProj, 28);
        data.set(view.viewProj, 44);
        data[60] = view.width;
        data[61] = view.height;
      }
      made.early.cull(
        frame.encoder,
        shared!.early,
        earlyCull ?? made.earlyGroup,
        frame.timestamps("ground cull"),
      );
    },
    prepass(pass) {
      if (!made) return;
      bindPainted(pass, shared!.prepass);
      pass.setBindGroup(1, painted.early!);
      made.early.draw(pass);
      release(pass);
    },
    cullLate(frame, pyramid: Pyramid) {
      if (!made) return;
      pyramidSeen = pyramid;
      if (pyramidVersion !== pyramid.version || !earlyCull) {
        pyramidVersion = pyramid.version;
        earlyCull = made.early.cullGroup(made.retest, pyramid.view);
        lateCull = made.late.cullGroup(made.retest, pyramid.view);
      }
      made.late.cull(frame.encoder, shared!.late, lateCull!, frame.timestamps("ground cull late"));
    },
    prepassLate(pass) {
      if (!made) return;
      bindPainted(pass, shared!.prepass);
      pass.setBindGroup(1, painted.late!);
      made.late.draw(pass);
      release(pass);
    },
    opaque(pass) {
      if (!made) return;
      bindPainted(pass, shared!.opaque);
      pass.setBindGroup(1, painted.early!);
      made.early.draw(pass);
      pass.setBindGroup(1, painted.late!);
      made.late.draw(pass);
      release(pass);
    },
    sun,
    face,
    bounds(box) {
      if (!made) return;
      const { min, side, spacing } = made.terrain;
      const root = made.nodes.count - 1;
      const size = (side - 1) * spacing;
      const [low, high] = [made.nodes.bounds[root * 2]!, made.nodes.bounds[root * 2 + 1]!];
      const corner = [min[0], low, min[1], min[0] + size, high, min[1] + size];
      for (let c = 0; c < 3; c++) {
        box[c] = Math.min(box[c]!, corner[c]!);
        box[c + 3] = Math.max(box[c + 3]!, corner[c + 3]!);
      }
    },
  };

  let depth: Float32Array<ArrayBuffer> | undefined; // of water over the ground
  const time = new Float32Array(1);
  return {
    /** Tells the ground where water lies, for wet shores and light on its bed. */
    flood(meshes: readonly MeshData[]): void {
      if (!made) return;
      depth = flood(made.terrain, meshes, DRY);
      made.sendWater(depth);
      baked = false;
      version++;
    },
    /** Height of the water over a place, null where there is none. */
    waterAt: (x: number, z: number): number | null =>
      made && depth ? surfaceAt(made.terrain, depth, x, z) : null,
    /** Seconds that the light on the beds has moved. */
    setTide(seconds: number): void {
      if (!made || time[0] === seconds) return;
      time[0] = seconds;
      device.queue.writeBuffer(made.land, TIDE * 4, time);
    },
    /** Heights and cover of `Terrain` were written anew within a box of metres. */
    reshape(x0: number, z0: number, x1: number, z1: number): void {
      if (!made) return;
      const { min, spacing, side } = made.terrain;
      const at = (v: number, c: 0 | 1, round: (v: number) => number) =>
        Math.min(Math.max(round((v - min[c]) / spacing), 0), side - 1);
      made.resend(
        at(x0, 0, Math.floor),
        at(z0, 1, Math.floor),
        at(x1, 0, Math.ceil),
        at(z1, 1, Math.ceil),
      );
      baked = false;
      version++;
    },
    set(terrain: Terrain | null): void {
      if (terrain && !scene.drawers.includes(drawer)) scene.drawers.push(drawer);
      made?.destroy();
      made = terrain ? create(terrain) : undefined;
      builtFor = -1;
      earlyCull = lateCull = undefined;
      baked = false;
      depth = undefined;
      version++;
    },
    /** Null without a terrain. Its views change with `version`. */
    get ground(): Ground | null {
      return made?.ground ?? null;
    },
    get version(): number {
      return version;
    },
    destroy(): void {
      made?.destroy();
      shared?.destroy();
    },
  };
}
