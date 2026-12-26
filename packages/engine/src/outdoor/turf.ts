/**
 * The grass of a football pitch, drawn inside the scene's passes. `turf.wgsl` says what is at a place: how it is mown,
 * grown, worn, painted and trodden on. `turf_ground.wgsl` shows that on one sheet at height 0, `turf_blades.wgsl` as blades near the
 * camera (`turfplan.ts`). Marks are painted into a map that stays. Without `set` nothing is made.
 */
import {
  type Camera,
  type EngineContext,
  type Frame,
  isLean,
  MAX_TURF_MARKS,
  type Stats,
  type Turf,
  type TurfDesc,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer, type MainView } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";
import turfShader from "./turf.wgsl?raw";
import bakeShader from "./turf_bake.wgsl?raw";
import bladeShader from "./turf_blades.wgsl?raw";
import groundShader from "./turf_ground.wgsl?raw";
import traceShader from "./turf_trace.wgsl?raw";
import {
  bladeIndices,
  BLADES,
  CORNERS,
  countsOf,
  endsOf,
  LEVEL_AT,
  LEVELS,
  shareOf,
  sow,
  TILES,
  zoomOf,
} from "./turfplan";

const FLOATS = 32;
/** Offsets into the uniform `Turf`. */
const At = { wet: 13, snow: 14, zoom: 15, most: 24 } as const;
const MARK_FLOATS = 7;
const SHEET = 12 * 8 * 6;
/** Strips in which pressed blades rise again, one after the other. */
const STRIPS = 64;

/** The scene's shading with `shine` for things that hide themselves: of a lamp in one leaf the others hide the most. */
export function litWithShine(): string {
  const energy = "return 1.0 + f0 * (1.0 / clamp(terms.x + terms.y, 0.05, 1.0) - 1.0);";
  if (!brdfShader.includes(energy)) throw new Error("brdf.wgsl: compensation has changed");
  return (
    brdfShader.replace(
      energy,
      "return shine * (1.0 + f0 * (1.0 / clamp(terms.x + terms.y, 0.05, 1.0) - 1.0));",
    ) +
    probeLookup +
    mirrorLookup +
    opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "")
  );
}

export function createTurf(ctx: EngineContext, scene: Scene, camera: Camera, stats: Stats) {
  const { device } = ctx;
  const { tier } = ctx.quality;
  const plan = BLADES[tier];
  const traces = isLean(tier) ? [1024, 704] : tier === "medium" ? [2048, 1408] : [3072, 2048];
  const grown = isLean(tier) ? [512, 352] : [1024, 704];
  const values = new Float32Array(FLOATS);
  const words = new Uint32Array(values.buffer);
  const marks = new Float32Array(MAX_TURF_MARKS * MARK_FLOATS);
  let marked = 0;
  let mending = true;
  let strip = 0;
  let due = 0;
  let desc: TurfDesc | null = null;
  let made: ReturnType<typeof create> | undefined;

  const tiles = new Uint32Array(TILES);
  const counts = new Uint32Array(LEVELS);
  const planes = new Float32Array(24);
  const ends = plan ? endsOf(plan) : [];
  const perTile = plan ? countsOf(plan) : [];
  let triangles = 0;
  let share = 1; // of the blades of a square

  function create({ grass }: TurfDesc) {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const { TEXTURE_BINDING, RENDER_ATTACHMENT } = GPUTextureUsage;
    const { UNIFORM, COPY_DST, STORAGE, INDEX, VERTEX: VERTICES } = GPUBufferUsage;
    const buffer = (label: string, size: number, usage: number): GPUBuffer =>
      device.createBuffer({ label: `turf ${label}`, size, usage: usage | COPY_DST });
    const info = buffer("info", FLOATS * 4, UNIFORM);
    const sown = buffer("tiles", TILES * 4, STORAGE);
    const markBuffer = buffer("marks", marks.byteLength, VERTICES);
    const traceInfo = buffer("trace", 16, UNIFORM);
    device.queue.writeBuffer(
      traceInfo,
      0,
      new Float32Array([...grass, (2 * grass[0]) / traces[0]!, 0]),
    );

    // The map of growth, with its smaller pictures.
    const levels = 6;
    const growth = device.createTexture({
      label: "turf growth",
      format: "rgba8unorm",
      size: grown,
      mipLevelCount: levels,
      usage: TEXTURE_BINDING | RENDER_ATTACHMENT,
    });
    const trace = device.createTexture({
      label: "turf traces",
      format: "rgba8unorm",
      size: traces,
      usage: TEXTURE_BINDING | RENDER_ATTACHMENT,
    });
    const head = structOf(turfShader, "Turf");
    const bakeModule = device.createShaderModule({ label: "turf growth", code: head + bakeShader });
    const bake = (entryPoint: string): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `turf ${entryPoint}`,
        layout: "auto",
        vertex: { module: bakeModule },
        fragment: { module: bakeModule, entryPoint, targets: [{ format: "rgba8unorm" }] },
      });
    const [grow, halve] = [bake("fs_grow"), bake("fs_halve")];
    const bakeAll = (encoder: GPUCommandEncoder): void => {
      for (let level = 0; level < levels; level++) {
        const pipeline = level ? halve : grow;
        const pass = encoder.beginRenderPass({
          label: "turf growth",
          colorAttachments: [
            {
              view: growth.createView({ baseMipLevel: level, mipLevelCount: 1 }),
              loadOp: "clear",
              storeOp: "store",
            },
          ],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(
          0,
          device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: [
              level
                ? {
                    binding: 1,
                    resource: growth.createView({ baseMipLevel: level - 1, mipLevelCount: 1 }),
                  }
                : { binding: 0, resource: { buffer: info } },
            ],
          }),
        );
        pass.draw(3);
        pass.end();
      }
    };

    const traceModule = device.createShaderModule({ label: "turf traces", code: traceShader });
    const keep: GPUBlendComponent = { operation: "max", srcFactor: "one", dstFactor: "one" };
    const less: GPUBlendComponent = {
      operation: "reverse-subtract",
      srcFactor: "one",
      dstFactor: "one",
    };
    const paint = device.createRenderPipeline({
      label: "turf marks",
      layout: "auto",
      vertex: {
        module: traceModule,
        entryPoint: "vs",
        buffers: [
          {
            arrayStride: MARK_FLOATS * 4,
            stepMode: "instance",
            attributes: [
              { shaderLocation: 0, offset: 0, format: "float32x4" },
              { shaderLocation: 1, offset: 16, format: "float32x3" },
            ],
          },
        ],
      },
      fragment: {
        module: traceModule,
        entryPoint: "fs",
        targets: [{ format: "rgba8unorm", blend: { color: keep, alpha: keep } }],
      },
      primitive: { topology: "triangle-strip" },
    });
    const rise = device.createRenderPipeline({
      label: "turf rises",
      layout: "auto",
      vertex: { module: traceModule, entryPoint: "vs_rise" },
      fragment: {
        module: traceModule,
        entryPoint: "fs_rise",
        targets: [{ format: "rgba8unorm", blend: { color: less, alpha: less } }],
      },
    });
    const traceView = trace.createView();
    const pass = (loadOp: GPULoadOp): GPURenderPassDescriptor => ({
      label: "turf traces",
      colorAttachments: [{ view: traceView, loadOp, storeOp: "store" }],
    });

    // Ground and blades: the engine's own shading over surfaces of our own.
    const layout = device.createBindGroupLayout({
      label: "turf",
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
        { binding: 1, visibility: VERTEX | FRAGMENT, texture: {} },
        { binding: 2, visibility: VERTEX | FRAGMENT, texture: {} },
        { binding: 3, visibility: VERTEX, buffer: { type: "read-only-storage" } },
        { binding: 4, visibility: VERTEX | FRAGMENT, sampler: {} },
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const main =
      ctx.common +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      turfShader;
    const fragment = groundPasses.slice(groundPasses.indexOf("struct Prepass"));
    const lit = litWithShine();
    const modulesOf = (label: string, own: string) => ({
      prepass: device.createShaderModule({
        label: `${label} prepass`,
        code: main + own + fragment,
      }),
      opaque: device.createShaderModule({ label, code: main + own + lit }),
    });
    const pipelineOf = (
      modules: ReturnType<typeof modulesOf>,
      vertex: string,
      kind: "prepass" | "opaque" | "face",
      constants?: Record<string, number>,
    ): GPURenderPipeline => {
      const early = kind === "prepass";
      const module = early ? modules.prepass : modules.opaque;
      return device.createRenderPipeline({
        label: `${vertex} ${kind}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            layout,
            early ? noneLayout : scene.screenLayout,
            scene.materialLayout,
          ],
        }),
        vertex: {
          module,
          entryPoint: early ? `${vertex}_prepass` : vertex,
          ...(constants && { constants }),
        },
        fragment: early
          ? {
              module,
              entryPoint: "fs_prepass",
              targets: [{ format: "rgba16float" }, { format: "rg16float" }],
            }
          : {
              module,
              entryPoint: "fs",
              targets: [{ format: "rgba16float" }],
              ...(kind === "face" && { constants: { capture: 1 } }),
            },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: kind !== "opaque",
          depthCompare: kind === "opaque" ? "equal" : "greater",
        },
      });
    };
    const sheet = modulesOf("turf", groundShader);
    const blades = plan && modulesOf("blades", bladeShader);
    const shapes = blades
      ? [...new Set<number>(CORNERS)].map((corners) => ({
          corners,
          prepass: pipelineOf(blades, "vs_blade", "prepass", { CORNERS: corners }),
          opaque: pipelineOf(blades, "vs_blade", "opaque", { CORNERS: corners }),
        }))
      : [];
    const levelsOf = shapes.length
      ? CORNERS.map((corners, i) => {
          const data = bladeIndices(corners, perTile[i]!);
          const index = buffer(`blades ${i}`, data.byteLength, INDEX);
          device.queue.writeBuffer(index, 0, data);
          return {
            shape: shapes.find((s) => s.corners === corners)!,
            index,
            triangles: perTile[i]! * (corners - 2),
          };
        })
      : [];
    return {
      info,
      sown,
      markBuffer,
      growth,
      trace,
      bakeAll,
      baked: false,
      clear: pass("clear"),
      load: pass("load"),
      paint,
      rise,
      paintGroup: device.createBindGroup({
        label: "turf marks",
        layout: paint.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: traceInfo } }],
      }),
      prepass: pipelineOf(sheet, "vs_turf", "prepass"),
      opaque: pipelineOf(sheet, "vs_turf", "opaque"),
      face: pipelineOf(sheet, "vs_turf", "face"),
      levels: levelsOf,
      group: device.createBindGroup({
        label: "turf",
        layout,
        entries: [
          { binding: 0, resource: { buffer: info } },
          { binding: 1, resource: growth.createView() },
          { binding: 2, resource: traceView },
          { binding: 3, resource: { buffer: sown } },
          {
            binding: 4,
            resource: device.createSampler({
              magFilter: "linear",
              minFilter: "linear",
              mipmapFilter: "linear",
            }),
          },
        ],
      }),
      destroy() {
        for (const it of [info, sown, markBuffer, traceInfo, growth, trace]) it.destroy();
        for (const { index } of levelsOf) index.destroy();
      },
    };
  }

  const drawSheet = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(1, made!.group);
    pass.setBindGroup(3, scene.materialGroup);
    pass.draw(SHEET);
    stats.drawCalls++;
  };
  const drawBlades = (pass: GPURenderPassEncoder, kind: "prepass" | "opaque"): void => {
    const { levels } = made!;
    for (let i = 0; i < levels.length; i++) {
      if (!counts[i]) continue;
      const { shape, index, triangles: whole } = levels[i]!;
      pass.setPipeline(shape[kind]);
      pass.setIndexBuffer(index, "uint16");
      pass.drawIndexed(Math.ceil(whole * share) * 3, counts[i], 0, 0, LEVEL_AT[i]);
      stats.drawCalls++;
    }
  };

  const turf: Turf = {
    wet: 0,
    snow: 0,
    mark(kind, x0, z0, x1, z1, radius, strength) {
      if (marked === MAX_TURF_MARKS) return;
      const o = marked++ * MARK_FLOATS;
      marks[o] = x0;
      marks[o + 1] = z0;
      marks[o + 2] = x1;
      marks[o + 3] = z1;
      marks[o + 4] = radius;
      marks[o + 5] = strength;
      marks[o + 6] = kind;
    },
    mend() {
      marked = 0;
      mending = true;
    },
  };

  const drawer: Drawer = {
    get triangles() {
      return triangles;
    },
    version: 1,
    cull(_frame, view: MainView) {
      if (!made || !desc) return;
      const zoom = zoomOf(camera.fov);
      values[At.wet] = turf.wet;
      values[At.snow] = turf.snow;
      values[At.zoom] = zoom;
      share = shareOf(zoom);
      values[At.most] = (plan?.most ?? 0) * share;
      device.queue.writeBuffer(made.info, 0, values);
      triangles = SHEET / 3;
      if (!plan) return;
      frustumPlanes(planes, 0, view.viewProj);
      sow(tiles, counts, ends, zoom, view.eye, planes, desc.grass);
      for (let i = 0; i < LEVELS; i++) {
        if (!counts[i]) continue;
        const at = LEVEL_AT[i]!;
        device.queue.writeBuffer(made.sown, at * 4, tiles, at, counts[i]);
        triangles += counts[i]! * Math.ceil(made.levels[i]!.triangles * share);
      }
    },
    prepass(pass) {
      if (!made) return;
      // Blades first: they hide most of the sheet close by.
      pass.setBindGroup(1, made.group);
      pass.setBindGroup(3, scene.materialGroup);
      drawBlades(pass, "prepass");
      drawSheet(pass, made.prepass);
    },
    opaque(pass) {
      if (!made) return;
      drawSheet(pass, made.opaque);
      drawBlades(pass, "opaque");
    },
    face: {
      cull() {},
      draw(pass) {
        if (made) drawSheet(pass, made.face);
      },
    },
    bounds(box) {
      if (!desc) return;
      for (const [axis, half] of [
        [0, desc.around[0]],
        [2, desc.around[1]],
      ] as const) {
        box[axis] = Math.min(box[axis]!, -half);
        box[axis + 3] = Math.max(box[axis + 3]!, half);
      }
      box[1] = Math.min(box[1]!, 0);
      box[4] = Math.max(box[4]!, 0);
    },
  };

  return {
    /** Paints this frame's marks. Before the scene. */
    update({ encoder, dt, timestamps }: Frame): void {
      if (!made) return;
      if (!made.baked) {
        made.baked = true;
        device.queue.writeBuffer(made.info, 0, values);
        made.bakeAll(encoder);
      }
      due = Math.min(due + dt * 60, 4);
      if (!mending && marked === 0 && due < 1) return;
      const passDesc = mending ? made.clear : made.load;
      mending = false;
      Object.assign(passDesc, timestamps("turf traces"));
      const pass = encoder.beginRenderPass(passDesc);
      if (due >= 1) {
        const rows = traces[1]! / STRIPS;
        pass.setPipeline(made.rise);
        for (; due >= 1; due--) {
          pass.setScissorRect(0, strip * rows, traces[0]!, rows);
          pass.draw(3);
          strip = (strip + 1) % STRIPS;
        }
        pass.setScissorRect(0, 0, traces[0]!, traces[1]!);
      }
      if (marked > 0) {
        device.queue.writeBuffer(made.markBuffer, 0, marks, 0, marked * MARK_FLOATS);
        pass.setPipeline(made.paint);
        pass.setBindGroup(0, made.paintGroup);
        pass.setVertexBuffer(0, made.markBuffer);
        pass.draw(4, marked);
        marked = 0;
      }
      pass.end();
    },
    set(wanted: TurfDesc): Turf {
      if (made) throw new Error("There is one pitch at most.");
      desc = wanted;
      values.set(wanted.half, 0);
      values.set(wanted.grass, 2);
      values.set(wanted.around, 4);
      values[6] = wanted.repeat;
      values[7] = wanted.stripe;
      values.set(wanted.color, 8);
      words[11] = wanted.mow;
      values[12] = wanted.wear;
      values[At.zoom] = 1;
      (wanted.areas ?? []).slice(0, 2).forEach((area, i) => values.set(area, 16 + i * 4));
      values[25] = plan?.full ?? 1;
      values[26] = plan?.reach ?? 0;
      values[27] = wanted.seed;
      values[28] = wanted.layer;
      made = create(wanted);
      scene.drawers.push(drawer);
      return turf;
    },
    destroy: () => made?.destroy(),
  };
}
