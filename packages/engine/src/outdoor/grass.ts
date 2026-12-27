/**
 * Grass, sown on the GPU around the camera each frame (grass_place.wgsl) and drawn inside the scene's passes
 * (grass.wgsl). grassplan.ts holds how thick it grows. Without `set` nothing is made.
 */
import { splitArguments } from "../gpu/indirect";
import { type EngineContext, type GrassDesc, type Stats } from "../api";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import { probeLookup } from "../renderer/probes";
import drawShader from "./grass.wgsl?raw";
import fieldShader from "./grass_field.wgsl?raw";
import placeShader from "./grass_place.wgsl?raw";
import { fieldOf, KIND_FLOATS, packKinds, reachOf, SHAPES, TILE, TILE_CAP } from "./grassplan";
import landShader from "./land.wgsl?raw";
import { type Scene } from "./scene";
import { type Ground } from "./terrain";

const FIELD_FLOATS = 76;
const RING_FLOATS = 12;
const RINGS_AT = 40;
const BLADE_BYTES = 16;
const DRAW_WORDS = 5;

export function createGrass(
  ctx: EngineContext,
  scene: Scene,
  stats: Stats,
  bend: Float32Array<ArrayBuffer>,
  groundOf: () => Ground | null,
) {
  const { device } = ctx;
  const plan = fieldOf(ctx.quality.tier);
  const { rings } = plan;
  const grid = Math.ceil((2 * reachOf(plan)) / TILE) + 2;
  const bases = rings.map((_, i) => rings.slice(0, i).reduce((sum, r) => sum + r.cap, 0));

  let desc: GrassDesc | null = null;
  let shared: ReturnType<typeof createShared> | undefined;
  let made: ReturnType<typeof create> | undefined;
  let version = 0;

  /** Pipelines and buffers that do not depend on what grows or where. */
  function createShared() {
    const { VERTEX, FRAGMENT, COMPUTE } = GPUShaderStage;
    const uniform: GPUBufferBindingLayout = {};
    const read: GPUBufferBindingLayout = { type: "read-only-storage" };
    const write: GPUBufferBindingLayout = { type: "storage" };
    const map: GPUTextureBindingLayout = { viewDimension: "2d-array" };
    const layoutOf = (
      label: string,
      visibility: number,
      entries: Record<number, Omit<GPUBindGroupLayoutEntry, "binding" | "visibility">>,
    ): GPUBindGroupLayout =>
      device.createBindGroupLayout({
        label,
        entries: Object.entries(entries).map(([binding, e]) => ({
          ...e,
          binding: Number(binding),
          visibility,
        })),
      });
    const tilesLayout = layoutOf("grass tiles", COMPUTE, {
      0: { buffer: uniform },
      1: { buffer: uniform },
      2: { texture: { sampleType: "unfilterable-float" } },
      6: { buffer: write },
      9: { buffer: write },
    });
    const sowLayout = layoutOf("grass sow", COMPUTE, {
      0: { buffer: uniform },
      1: { buffer: uniform },
      2: { texture: { sampleType: "unfilterable-float" } },
      3: { texture: map },
      4: { texture: {} },
      5: { buffer: uniform },
      7: { buffer: read },
      8: { buffer: write },
      9: { buffer: write },
      10: { sampler: {} },
    });
    const drawLayout = layoutOf("grass", VERTEX | FRAGMENT, {
      0: { buffer: uniform },
      3: { texture: map },
      5: { buffer: uniform },
      7: { buffer: read },
      11: { buffer: uniform },
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const placeModule = device.createShaderModule({
      label: "grass placing",
      code: landShader + fieldShader + placeShader,
    });
    const compute = (
      entryPoint: string,
      layout: GPUBindGroupLayout,
      constants?: Record<string, number>,
    ): GPUComputePipeline =>
      device.createComputePipeline({
        label: `grass ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
        compute: { module: placeModule, entryPoint, ...(constants && { constants }) },
      });
    const module = device.createShaderModule({
      label: "grass",
      code: ctx.common + landShader + fieldShader + probeLookup + drawShader,
    });
    const render = (
      ring: number,
      entries: [string, string],
      groups: GPUBindGroupLayout[],
      targets: GPUTextureFormat[],
      depthCompare: GPUCompareFunction,
    ): GPURenderPipeline => {
      const constants = { RING: ring };
      return device.createRenderPipeline({
        label: `grass ${entries[1]} ${ring}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: groups }),
        vertex: { module, entryPoint: entries[0], constants },
        fragment: {
          module,
          entryPoint: entries[1],
          constants,
          targets: targets.map((format) => ({ format })),
        },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: depthCompare === "greater",
          depthCompare,
        },
      });
    };
    const buffer = (label: string, size: number, usage: number): GPUBuffer =>
      device.createBuffer({ label: `grass ${label}`, size, usage });
    const { STORAGE, UNIFORM, COPY_SRC, COPY_DST, INDIRECT, INDEX } = GPUBufferUsage;
    const field = buffer("field", FIELD_FLOATS * 4, UNIFORM | COPY_DST);
    const kinds = buffer("kinds", 16 * KIND_FLOATS * 4, UNIFORM | COPY_DST);
    const work = buffer("tiles", 48 + 3 * TILE_CAP * 4, STORAGE | INDIRECT);
    const draws = buffer("draws", 3 * DRAW_WORDS * 4, STORAGE | COPY_SRC | COPY_DST);
    const drawn = splitArguments(device, "grass", draws, 3, DRAW_WORDS);
    const blades = buffer(
      "blades",
      rings.reduce((sum, r) => sum + r.cap, 0) * BLADE_BYTES,
      STORAGE,
    );
    const counts = new Uint32Array(3 * DRAW_WORDS);
    SHAPES.forEach((shape, i) => (counts[i * DRAW_WORDS] = shape.indices.length));
    device.queue.writeBuffer(draws, 0, counts);
    const indices = SHAPES.map((shape, i) => {
      const data = new Uint16Array(Math.ceil(shape.indices.length / 2) * 2);
      data.set(shape.indices);
      const index = buffer(`indices ${i}`, data.byteLength, INDEX | COPY_DST);
      device.queue.writeBuffer(index, 0, data);
      return index;
    });
    return {
      tilesLayout,
      sowLayout,
      drawLayout,
      field,
      kinds,
      work,
      draws,
      drawn,
      blades,
      indices,
      sampler: device.createSampler({ magFilter: "linear", minFilter: "linear" }),
      reset: compute("cs_reset", tilesLayout),
      tiles: compute("cs_tiles", tilesLayout),
      sow: rings.map((_, i) => compute("cs_sow", sowLayout, { RING: i })),
      clamp: compute("cs_clamp", sowLayout),
      prepass: rings.map((_, i) =>
        render(
          i,
          ["vs_prepass", "fs_prepass"],
          [ctx.globalsLayout, drawLayout, noneLayout],
          ["rgba16float", "rg16float"],
          "greater",
        ),
      ),
      opaque: rings.map((_, i) =>
        render(
          i,
          ["vs", "fs"],
          [ctx.globalsLayout, drawLayout, scene.screenLayout],
          ["rgba16float"],
          "equal",
        ),
      ),
      destroy(): void {
        for (const b of [field, kinds, work, draws, blades, ...indices]) b.destroy();
        drawn.destroy();
      },
    };
  }

  /** What holds for one ground and one `set`. */
  function create(ground: Ground, grass: GrassDesc) {
    shared ??= createShared();
    const s = shared;
    const { side } = ground.terrain;
    if (grass.density.length !== side * side)
      throw new RangeError("grass density has one byte per sample of the terrain");
    const { density: thick, height: tall } = grass;
    if (tall && tall.length !== thick.length)
      throw new RangeError("grass height has one byte per sample of the terrain");
    const both = new Uint8Array(thick.length * 2);
    for (let i = 0; i < thick.length; i++) {
      both[i * 2] = thick[i]!;
      both[i * 2 + 1] = tall?.[i] ?? 255;
    }
    const density = device.createTexture({
      label: "grass density",
      format: "rg8unorm",
      size: [side, side],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture({ texture: density }, both, { bytesPerRow: side * 2 }, [side, side]);
    device.queue.writeBuffer(s.kinds, 0, packKinds(grass.kinds));
    const group = (
      label: string,
      layout: GPUBindGroupLayout,
      entries: Record<number, GPUBindingResource>,
    ): GPUBindGroup =>
      device.createBindGroup({
        label,
        layout,
        entries: Object.entries(entries).map(([binding, resource]) => ({
          binding: Number(binding),
          resource,
        })),
      });
    const field = { buffer: s.field };
    const land = { buffer: ground.info };
    return {
      ground,
      tiles: group("grass tiles", s.tilesLayout, {
        0: field,
        1: land,
        2: ground.heights,
        6: { buffer: s.work },
        9: { buffer: s.draws },
      }),
      sow: group("grass sow", s.sowLayout, {
        0: field,
        1: land,
        2: ground.heights,
        3: ground.map,
        4: density.createView(),
        5: { buffer: s.kinds },
        7: { buffer: s.work },
        8: { buffer: s.blades },
        9: { buffer: s.draws },
        10: s.sampler,
      }),
      draw: rings.map((r, i) =>
        group(`grass ${i}`, s.drawLayout, {
          0: field,
          3: ground.map,
          5: { buffer: s.kinds },
          7: { buffer: s.blades, offset: bases[i]! * BLADE_BYTES, size: r.cap * BLADE_BYTES },
          11: land,
        }),
      ),
      destroy: () => density.destroy(),
    };
  }

  const data = new Float32Array(FIELD_FLOATS);
  const words = new Uint32Array(data.buffer);
  rings.forEach((r, i) => {
    const at = RINGS_AT + i * RING_FLOATS;
    data.set([...r.in, ...r.thin, ...r.out, r.floor, r.width], at);
    words.set([r.side, Math.ceil(r.side ** 2 / 64), r.cap, bases[i]!], at + 8);
  });
  const walked = new Float32Array(4);
  const passDesc: GPUComputePassDescriptor = { label: "grass" };

  const draw = (pass: GPURenderPassEncoder, pipelines: readonly GPURenderPipeline[]): void => {
    for (let i = 0; i < rings.length; i++) {
      pass.setPipeline(pipelines[i]!);
      pass.setBindGroup(1, made!.draw[i]!);
      pass.setIndexBuffer(shared!.indices[i]!, "uint16");
      pass.drawIndexedIndirect(shared!.drawn.buffers[i]!, 0);
      stats.drawCalls++;
    }
  };

  const drawer: Drawer = {
    get version() {
      return version;
    },
    warm() {
      const ground = groundOf();
      if (desc && ground) made ??= create(ground, desc);
    },
    cull(frame, view) {
      const ground = groundOf();
      if (made && (!desc || made.ground !== ground)) {
        made.destroy();
        made = undefined;
      }
      if (!desc || !ground) return;
      made ??= create(ground, desc);
      const s = shared!;
      const m = view.viewProj;
      frustumPlanes(data, 0, m);
      for (let c = 0; c < 3; c++) data[24 + c] = view.eye[c]!;
      data[27] = frame.time;
      data[28] = ctx.environment.wind[0];
      data[29] = ctx.environment.wind[1];
      data[30] = frame.time - frame.dt;
      // Pixels per radian: the second row of view_proj is as long as the projection's y scale.
      data[31] = (view.height / 2) * Math.hypot(m[1]!, m[5]!, m[9]!);
      data.set(bend, 32);
      data.set(walked, 36);
      walked.set(bend);
      device.queue.writeBuffer(s.field, 0, data);

      passDesc.timestampWrites = frame.timestamps("grass cull").timestampWrites;
      const pass = frame.encoder.beginComputePass(passDesc);
      pass.setBindGroup(0, made.tiles);
      pass.setPipeline(s.reset);
      pass.dispatchWorkgroups(1);
      pass.setPipeline(s.tiles);
      pass.dispatchWorkgroups(Math.ceil(grid ** 2 / 64));
      pass.setBindGroup(0, made.sow);
      for (let i = 0; i < rings.length; i++) {
        pass.setPipeline(s.sow[i]!);
        pass.dispatchWorkgroupsIndirect(s.work, i * 16);
      }
      pass.setPipeline(s.clamp);
      pass.dispatchWorkgroups(1);
      pass.end();
      s.drawn.split(frame.encoder);
    },
    prepass(pass) {
      if (made) draw(pass, shared!.prepass);
    },
    opaque(pass) {
      if (made) draw(pass, shared!.opaque);
    },
  };

  return {
    set(grass: GrassDesc | null): void {
      if (grass && !scene.drawers.includes(drawer)) scene.drawers.push(drawer);
      made?.destroy();
      made = undefined;
      desc = grass;
      version++;
    },
    destroy(): void {
      made?.destroy();
      shared?.destroy();
    },
  };
}
