/**
 * The ground of a race track, drawn inside the scene's passes: one sheet from wall to wall (`track_ground.wgsl`), and blades of grass and
 * pebbles near the camera (`track_blades.wgsl`, `trackplan.ts`). `track.wgsl` is what both know of a place. What lies where is
 * worked out per pixel from the road's own coordinates, so no edge follows the mesh. Without `set` nothing is made.
 */
import {
  type Camera,
  type EngineContext,
  isLean,
  type Stats,
  type Track,
  TRACK_STATES,
  type TrackDesc,
} from "../api";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer, type MainView } from "../renderer/drawer";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";
import trackShader from "./track.wgsl?raw";
import bladeShader from "./track_blades.wgsl?raw";
import groundShader from "./track_ground.wgsl?raw";
import {
  choose,
  PIECE,
  pieceIndices,
  planTrack,
  SQUARE_FLOATS,
  SQUARES,
  sowBeside,
  STRIDES,
  TRACK_BLADES,
  type TrackPlan,
} from "./trackplan";
import { litWithShine } from "./turf";
import {
  bladeIndices,
  CORNERS,
  countsOf,
  endsOf,
  LEVEL_AT,
  LEVELS,
  shareOf,
  zoomOf,
} from "./turfplan";

const FLOATS = 44;
/** Offsets into the uniform `Track`. */
const At = { zoom: 19, most: 23, full: 27, blades: 31, guide: 35, own: 40 } as const;

export function createTrack(ctx: EngineContext, scene: Scene, camera: Camera, stats: Stats) {
  const { device } = ctx;
  const { tier } = ctx.quality;
  const lean = isLean(tier);
  const sowing = TRACK_BLADES[tier];
  const ends = sowing ? endsOf(sowing) : [];
  const perSquare = sowing ? countsOf(sowing) : [];
  const values = new Float32Array(FLOATS);
  const squares = new Float32Array(sowing ? SQUARES * SQUARE_FLOATS : 0);
  const counts = new Uint32Array(LEVELS);
  const planes = new Float32Array(24);
  let desc: TrackDesc | null = null;
  let plan: TrackPlan;
  let shown = new Uint8Array(0);
  let made: ReturnType<typeof create> | undefined;
  let triangles = 0;
  let share = 1; // of the blades of a square

  function create(it: TrackDesc) {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const { UNIFORM, COPY_DST, STORAGE, INDEX, VERTEX: VERTICES } = GPUBufferUsage;
    const buffer = (label: string, size: number, usage: number, data?: BufferSource) => {
      const out = device.createBuffer({ label: `track ${label}`, size, usage: usage | COPY_DST });
      if (data) device.queue.writeBuffer(out, 0, data as GPUAllowSharedBufferSource);
      return out;
    };
    const info = buffer("info", FLOATS * 4 + track.state.byteLength, UNIFORM);
    // Place and d, normal and s: the shader's order.
    const sorted = new Float32Array(it.points.length);
    for (let o = 0; o < sorted.length; o += 8) {
      for (let k = 0; k < 3; k++) {
        sorted[o + k] = it.points[o + k]!;
        sorted[o + 4 + k] = it.points[o + 3 + k]!;
      }
      sorted[o + 3] = it.points[o + 6]!;
      sorted[o + 7] = it.points[o + 7]!;
    }
    const points = buffer("points", sorted.byteLength, STORAGE, sorted);
    const sown = buffer("squares", Math.max(squares.byteLength, 64), VERTICES);
    const levels = STRIDES.map((stride) => {
      const data = pieceIndices(it.columns, stride);
      return { index: buffer(`level ${stride}`, data.byteLength, INDEX, data), count: data.length };
    });
    const texture = (
      label: string,
      format: GPUTextureFormat,
      width: number,
      height: number,
      bytes: number,
      data: BufferSource,
    ): GPUTexture => {
      const out = device.createTexture({
        label: `track ${label}`,
        format,
        size: [width, height],
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      });
      device.queue.writeTexture(
        { texture: out },
        data as GPUAllowSharedBufferSource,
        { bytesPerRow: width * bytes },
        [width, height],
      );
      return out;
    };
    const facts = texture("facts", "rgba32float", it.facts.length / 8, 2, 16, it.facts);
    const { cover: map } = it;
    const cover = texture("cover", "rgba8unorm", map.width, map.height, 4, map.data);
    track.changed = true;

    const visibility = VERTEX | FRAGMENT;
    const layout = device.createBindGroupLayout({
      label: "track",
      entries: [
        { binding: 0, visibility, buffer: {} },
        { binding: 1, visibility, texture: { sampleType: "unfilterable-float" } },
        { binding: 2, visibility, texture: {} },
        { binding: 3, visibility, sampler: {} },
        { binding: 4, visibility: VERTEX, buffer: { type: "read-only-storage" } },
      ],
    });
    const none = device.createBindGroupLayout({ label: "none", entries: [] });
    const main =
      ctx.common +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      trackShader;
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
      corners?: number,
    ): GPURenderPipeline => {
      const early = kind === "prepass";
      const module = early ? modules.prepass : modules.opaque;
      const constants: Record<string, number> = corners ? { CORNERS: corners } : {};
      const own: Record<string, number> = corners ? {} : { lean: lean ? 1 : 0 };
      return device.createRenderPipeline({
        label: `${vertex} ${kind}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            layout,
            early ? none : scene.screenLayout,
            scene.materialLayout,
          ],
        }),
        vertex: {
          module,
          entryPoint: early ? `${vertex}_prepass` : vertex,
          constants,
          ...(corners && {
            buffers: [
              {
                arrayStride: SQUARE_FLOATS * 4,
                stepMode: "instance" as const,
                attributes: [0, 1, 2, 3].map((i) => ({
                  shaderLocation: i,
                  offset: i * 16,
                  format: "float32x4" as const,
                })),
              },
            ],
          }),
        },
        fragment: early
          ? {
              module,
              entryPoint: "fs_prepass",
              targets: [{ format: "rgba16float" }, { format: "rg16float" }],
              constants: own,
            }
          : {
              module,
              entryPoint: "fs",
              targets: [{ format: "rgba16float" }],
              constants: kind === "face" ? { ...own, capture: 1 } : own,
            },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: kind !== "opaque",
          depthCompare: kind === "opaque" ? "equal" : "greater",
        },
      });
    };
    const sheet = modulesOf("track", groundShader);
    const blades = sowing && modulesOf("track blades", bladeShader);
    const shapes = blades
      ? [...new Set<number>(CORNERS)].map((corners) => ({
          corners,
          prepass: pipelineOf(blades, "vs_blade", "prepass", corners),
          opaque: pipelineOf(blades, "vs_blade", "opaque", corners),
        }))
      : [];
    const grown = shapes.length
      ? CORNERS.map((corners, i) => {
          const data = bladeIndices(corners, perSquare[i]!);
          return {
            shape: shapes.find((s) => s.corners === corners)!,
            index: buffer(`blades ${i}`, data.byteLength, INDEX, data),
            triangles: perSquare[i]! * (corners - 2),
          };
        })
      : [];
    return {
      info,
      sown,
      levels,
      grown,
      prepass: pipelineOf(sheet, "vs_track", "prepass"),
      opaque: pipelineOf(sheet, "vs_track", "opaque"),
      face: pipelineOf(sheet, "vs_track", "face"),
      group: device.createBindGroup({
        label: "track",
        layout,
        entries: [
          { binding: 0, resource: { buffer: info } },
          { binding: 1, resource: facts.createView() },
          { binding: 2, resource: cover.createView() },
          {
            binding: 3,
            resource: device.createSampler({
              addressModeU: "repeat",
              magFilter: "linear",
              minFilter: "linear",
            }),
          },
          { binding: 4, resource: { buffer: points } },
        ],
      }),
      destroy() {
        for (const thing of [info, points, sown, facts, cover]) thing.destroy();
        for (const { index } of [...levels, ...grown]) index.destroy();
      },
    };
  }

  const drawSheet = (
    pass: GPURenderPassEncoder,
    pipeline: GPURenderPipeline,
    whole = false,
  ): void => {
    const { group, levels } = made!;
    pass.setPipeline(pipeline);
    pass.setBindGroup(1, group);
    pass.setBindGroup(3, scene.materialGroup);
    const base = PIECE * desc!.columns;
    for (let level = 0; level < levels.length; level++) {
      const { index, count } = levels[level]!;
      let bound = false;
      for (let i = 0; i < plan.pieces; i++) {
        if (whole ? level !== levels.length - 1 : shown[i] !== level + 1) continue;
        if (!bound) pass.setIndexBuffer(index, "uint16");
        bound = true;
        pass.drawIndexed(count, 1, 0, i * base);
        stats.drawCalls++;
      }
    }
  };
  const drawBlades = (pass: GPURenderPassEncoder, kind: "prepass" | "opaque"): void => {
    const { grown, group, sown } = made!;
    if (!grown.length) return;
    pass.setBindGroup(1, group);
    pass.setBindGroup(3, scene.materialGroup);
    pass.setVertexBuffer(0, sown);
    for (let i = 0; i < grown.length; i++) {
      if (!counts[i]) continue;
      const { shape, index, triangles: all } = grown[i]!;
      pass.setPipeline(shape[kind]);
      pass.setIndexBuffer(index, "uint16");
      pass.drawIndexed(Math.ceil(all * share) * 3, counts[i], 0, 0, LEVEL_AT[i]);
      stats.drawCalls++;
    }
  };

  const track: Track = {
    state: new Uint8Array(TRACK_STATES * 4),
    changed: false,
    guide: { on: 0, s: 0, speed: 0 },
  };
  const drawer: Drawer = {
    get triangles() {
      return triangles;
    },
    version: 1,
    cull(_frame, view: MainView) {
      if (!made || !desc) return;
      const zoom = zoomOf(camera.fov);
      share = shareOf(zoom);
      values[At.zoom] = zoom;
      values[At.most] = (sowing?.most ?? 0) * share;
      values[At.guide] = track.guide.on;
      values[At.own] = track.guide.s;
      values[At.own + 1] = track.guide.speed;
      device.queue.writeBuffer(made.info, 0, values);
      if (track.changed) {
        track.changed = false;
        device.queue.writeBuffer(made.info, FLOATS * 4, track.state);
      }
      frustumPlanes(planes, 0, view.viewProj);
      choose(shown, plan, planes, view.eye, Math.max(zoom, 1));
      triangles = 0;
      for (let i = 0; i < plan.pieces; i++)
        if (shown[i]) triangles += made.levels[shown[i]! - 1]!.count / 3;
      if (!sowing) return;
      sowBeside(squares, counts, desc, plan, ends, zoom, view.eye, planes);
      for (let i = 0; i < LEVELS; i++) {
        if (!counts[i]) continue;
        const at = LEVEL_AT[i]! * SQUARE_FLOATS;
        device.queue.writeBuffer(made.sown, at * 4, squares, at, counts[i]! * SQUARE_FLOATS);
        triangles += counts[i]! * Math.ceil(made.grown[i]!.triangles * share);
      }
    },
    prepass(pass) {
      if (!made) return;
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
        if (made) drawSheet(pass, made.face, true);
      },
    },
  };

  return {
    set(wanted: TrackDesc): Track {
      if (made) throw new Error("There is one track at most.");
      desc = wanted;
      plan = planTrack(wanted);
      shown = new Uint8Array(plan.pieces);
      const { cover, grid } = wanted;
      values.set([wanted.length, wanted.kerb, wanted.line, cover.reach], 0);
      values.set(wanted.layers, 4);
      values.set(wanted.repeats, 8);
      values.set([...wanted.grass, wanted.seed], 12);
      values.set([...wanted.gravel, 1], 16);
      values.set(wanted.kerbs[0], 20);
      values.set([...wanted.kerbs[1], sowing?.full ?? 1], 24);
      values.set([...wanted.paint[0], sowing?.reach ?? 0], 28);
      values.set(wanted.paint[1], 32);
      if (grid) values.set([grid.first, grid.step, grid.d, grid.side], 36);
      values.set([0, 0, grid?.places ?? 0, 0], At.own);
      made = create(wanted);
      scene.drawers.push(drawer);
      return track;
    },
    destroy: () => made?.destroy(),
  };
}
