/**
 * Buildings by the hundred thousand: outlines, pulled up by the GPU (city.wgsl). All blocks lie in one buffer, cut
 * into pieces of some 64 walls that the GPU picks by distance, frustum and depth pyramid (city_cull.wgsl).
 */
import {
  CITY_PIECE_WALLS,
  CITY_REACH,
  type CityBlock,
  type CityBlockDesc,
  type EngineContext,
  type Stats,
} from "../api";
import { mat4 } from "../math";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { createRejectedReadback, frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import { type Pyramid } from "../renderer/hiz";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import cityShader from "./city.wgsl?raw";
import blendShader from "./city_blend.wgsl?raw";
import cullShader from "./city_cull.wgsl?raw";
import ownShader from "./city_own.wgsl?raw";
import passShader from "./city_passes.wgsl?raw";
import roofShader from "./city_roof.wgsl?raw";
import shadeShader from "./city_shade.wgsl?raw";
import sunShader from "./city_sun.wgsl?raw";
import townShader from "./city_town.wgsl?raw";
import { BLEND, createRanges } from "./cityplan";
import { type Scene } from "./scene";
import { before, structOf } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";

const PIECE_WORDS = 16;
const SORTS = { walls: 0, roofs: 1, parapets: 2 } as const;
const VERTICES = CITY_PIECE_WALLS * 6;
const VIEW_FLOATS = 64;
const DRAW_BYTES = 16;
const LISTS = 4;
/** Hidden pieces and triangles after the draws. */
const COUNTS_AT = LISTS * DRAW_BYTES;
const COUNTS_BYTES = 24;
/** Words at the start. A full buffer doubles; on phones it grows by a fifth. */
const DATA = 1 << 22;
const DATA_PHONE = 9 << 19;
const PIECES = 1 << 15;
const PIECES_PHONE = 3 << 13;
/** Bytes that go to the GPU in one frame, so that no tile is felt. */
const SLICE = 1 << 18;

interface Upload {
  buffer: () => GPUBuffer;
  /** Bytes. */
  at: number;
  data: Uint32Array<ArrayBuffer>;
  sent: number;
  entry: Entry;
}
interface Entry extends CityBlock {
  ready: boolean;
  removed: boolean;
}

/** Replaces a part of a shader that has to be there. */
const swap = (code: string, part: string, by: string): string => {
  if (!code.includes(part)) throw new Error(`no ${part} in the shader`);
  return code.replace(part, by);
};
/** The pieces' records, at places in the buffers. */
function recordsOf(desc: CityBlockDesc, at: number): Uint32Array<ArrayBuffer> {
  const ints = new Uint32Array(desc.pieces.length * PIECE_WORDS);
  const floats = new Float32Array(ints.buffer);
  desc.pieces.forEach((p, i) => {
    const o = i * PIECE_WORDS;
    floats.set(p.box.slice(0, 3), o);
    ints[o + 3] = at + p.first;
    floats.set(p.box.slice(3), o + 4);
    ints[o + 7] = p.count | (SORTS[p.kind] << 8) | (p.raised ? 0x400 : 0) | (p.cut ? 0x800 : 0);
    floats[o + 8] = desc.origin[0];
    floats[o + 9] = desc.origin[1];
    floats[o + 10] = p.from;
    floats[o + 11] = p.to;
    ints[o + 12] = at + p.buildings;
  });
  return ints;
}

export function createCity(ctx: EngineContext, scene: Scene, stats: Stats) {
  const { device } = ctx;
  const reach = CITY_REACH[ctx.quality.tier];
  let made: ReturnType<typeof create> | undefined;
  let version = 0;
  let fronts = ownShader;
  let triangles = 0;
  let culled = 0;

  function create() {
    const { VERTEX, COMPUTE } = GPUShaderStage;
    const reading: GPUBufferBindingLayout = { type: "read-only-storage" };
    const writing: GPUBufferBindingLayout = { type: "storage" };
    const drawLayout = device.createBindGroupLayout({
      label: "city",
      entries: [0, 1, 2].map((binding) => ({ binding, visibility: VERTEX, buffer: reading })),
    });
    const cullLayout = device.createBindGroupLayout({
      label: "city cull",
      entries: [
        { binding: 0, visibility: COMPUTE, buffer: {} },
        { binding: 1, visibility: COMPUTE, buffer: reading },
        ...[2, 3, 4].map((binding) => ({ binding, visibility: COMPUTE, buffer: writing })),
        { binding: 5, visibility: COMPUTE, texture: { sampleType: "unfilterable-float" } },
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const sunLayout = device.createBindGroupLayout({
      label: "city sun view",
      entries: [{ binding: 0, visibility: VERTEX, buffer: {} }],
    });
    const cullModule = device.createShaderModule({
      label: "city cull",
      code: structOf(cityShader, "Piece") + cullShader,
    });
    const cull = (entryPoint: string): GPUComputePipeline =>
      device.createComputePipeline({
        label: `city ${entryPoint}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [cullLayout] }),
        compute: { module: cullModule, entryPoint, constants: { BLEND } },
      });

    const painted =
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      shadeShader +
      roofShader +
      townShader +
      fronts;
    const main = ctx.common + cityShader + painted + passShader;
    // The ground's prepass as a function that both of the city's call.
    const shared = groundPasses
      .slice(groundPasses.indexOf("struct Prepass"))
      .replace("@fragment\nfn fs_prepass(", "fn prepassed(");
    const prepassModule = device.createShaderModule({
      label: "city prepass",
      code: `const PAINT = false;\n${main}${shared}${blendShader}`,
    });
    const lit = swap(
      opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, ""),
      "sun_light_on(p, geo).radiance",
      "(own_sun * sun_light_on(p, geo).radiance)",
    );
    const opaqueModule = device.createShaderModule({
      label: "city",
      code: `const PAINT = true;\n${main}${brdfShader}${probeLookup}${mirrorLookup}${lit}`,
    });
    const sunModule = device.createShaderModule({
      label: "city sun",
      code: cityShader + sunShader,
    });
    const pipeline = (
      label: string,
      module: GPUShaderModule,
      entryPoint: string,
      group: GPUBindGroupLayout,
      targets: GPUTextureFormat[],
      write: boolean,
      constants?: Record<string, number>,
    ): GPURenderPipeline =>
      device.createRenderPipeline({
        label,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [ctx.globalsLayout, drawLayout, group, scene.materialLayout],
        }),
        vertex: { module, entryPoint: "vs_city" },
        fragment: {
          module,
          entryPoint,
          targets: targets.map((format) => ({ format })),
          ...(constants && { constants }),
        },
        primitive: { cullMode: "back" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: write,
          depthCompare: write ? "greater" : "equal",
        },
      });
    const inPrepass: GPUTextureFormat[] = ["rgba16float", "rg16float"];

    const { STORAGE, COPY_DST, COPY_SRC, UNIFORM, INDIRECT } = GPUBufferUsage;
    const buffer = (label: string, size: number, usage: number): GPUBuffer =>
      device.createBuffer({ label: `city ${label}`, size, usage });
    const blank = device.createTexture({
      label: "no pyramid",
      format: "r32float",
      size: [1, 1],
      usage: GPUTextureUsage.TEXTURE_BINDING,
    });

    const phone = ctx.quality.tier === "phone";
    const room = phone ? DATA_PHONE : DATA;
    const wordRanges = createRanges(room);
    const pieceRoom = phone ? PIECES_PHONE : PIECES;
    const pieceRanges = createRanges(pieceRoom);
    const holding = STORAGE | COPY_DST | COPY_SRC;
    let words = buffer("words", room * 4, holding);
    let pieces = buffer("pieces", pieceRoom * PIECE_WORDS * 4, holding);
    let retest = buffer("retest", pieceRoom * 4, STORAGE);
    let generation = 0; // counts up when a buffer is replaced

    const resetData = new Uint32Array(LISTS * 4 + COUNTS_BYTES / 4);
    for (let i = 0; i < LISTS; i++) resetData[i * 4] = VERTICES;

    /** What one view draws: the main one up to four lists, the sun's one. */
    function createList(lists: number) {
      const view = buffer("view", VIEW_FLOATS * 4, UNIFORM | COPY_DST);
      const args = buffer(
        "arguments",
        resetData.byteLength,
        STORAGE | INDIRECT | COPY_DST | COPY_SRC,
      );
      const data = new Float32Array(VIEW_FLOATS);
      const ints = new Uint32Array(data.buffer);
      const passDesc: GPUComputePassDescriptor = { label: "city cull" };
      let visible: GPUBuffer | undefined;
      let groups: GPUBindGroup[] = [];
      let cullGroup: GPUBindGroup;
      let seenGeneration = -1;
      let seenPyramid: GPUTextureView | undefined;
      return {
        data,
        ints,
        args,
        /** Makes the groups anew after a buffer or the pyramid was replaced. */
        bind(pyramid: GPUTextureView): void {
          if (seenGeneration === generation && seenPyramid === pyramid) return;
          const size = pieceRanges.capacity * 4;
          if (seenGeneration !== generation) {
            visible?.destroy();
            // The shader finds the lists by quarters, also when only the first one is used.
            visible = buffer("visible", size * LISTS, STORAGE);
            groups = Array.from({ length: lists }, (_, i) =>
              device.createBindGroup({
                label: "city",
                layout: drawLayout,
                entries: [
                  { binding: 0, resource: { buffer: words } },
                  { binding: 1, resource: { buffer: pieces } },
                  { binding: 2, resource: { buffer: visible!, offset: size * i, size } },
                ],
              }),
            );
          }
          seenGeneration = generation;
          seenPyramid = pyramid;
          cullGroup = device.createBindGroup({
            label: "city cull",
            layout: cullLayout,
            entries: [
              ...[view, pieces, visible!, args, retest].map((b, binding) => ({
                binding,
                resource: { buffer: b },
              })),
              { binding: 5, resource: pyramid },
            ],
          });
        },
        /** Starts a frame of this view. */
        begin(eye: ArrayLike<number>): void {
          for (let c = 0; c < 3; c++) data[24 + c] = eye[c]!;
          data[62] = reach;
          ints[63] = pieceRanges.end;
          device.queue.writeBuffer(view, 0, data);
          device.queue.writeBuffer(args, 0, resetData);
        },
        cull(
          encoder: GPUCommandEncoder,
          stage: GPUComputePipeline,
          timestamps?: { timestampWrites?: GPUComputePassTimestampWrites },
        ): void {
          passDesc.timestampWrites = timestamps?.timestampWrites;
          const pass = encoder.beginComputePass(passDesc);
          pass.setPipeline(stage);
          pass.setBindGroup(0, cullGroup);
          pass.dispatchWorkgroups(Math.ceil(pieceRanges.end / 64));
          pass.end();
        },
        draw(pass: GPURenderPassEncoder, list: number): void {
          pass.setBindGroup(1, groups[list]!);
          pass.drawIndirect(args, list * DRAW_BYTES);
          stats.drawCalls++;
        },
        destroy(): void {
          for (const b of [view, args, visible]) b?.destroy();
        },
      };
    }

    function createSun() {
      const rows = buffer("sun view", 48, UNIFORM | COPY_DST);
      return {
        list: createList(1),
        rows,
        data: new Float32Array(12),
        group: device.createBindGroup({
          label: "city sun view",
          layout: sunLayout,
          entries: [{ binding: 0, resource: { buffer: rows } }],
        }),
      };
    }

    /** `count` free ones; the buffer grows until they fit. */
    const take = (
      ranges: ReturnType<typeof createRanges>,
      count: number,
      grow: (to: number) => void,
    ): number => {
      for (;;) {
        const at = ranges.take(count);
        if (at >= 0) return at;
        const more = phone ? Math.ceil(ranges.capacity / 5 / 64) * 64 : ranges.capacity;
        ranges.grow(ranges.capacity + more);
        grow(ranges.capacity);
        generation++;
      }
    };
    const enlarge = (old: GPUBuffer, size: number): GPUBuffer => {
      const larger = buffer(old.label.slice(5), size, old.usage);
      const encoder = device.createCommandEncoder();
      encoder.copyBufferToBuffer(old, 0, larger, 0, old.size);
      device.queue.submit([encoder.finish()]);
      old.destroy();
      return larger;
    };

    return {
      stages: { all: cull("cs"), early: cull("cs_early"), late: cull("cs_late") },
      prepass: [
        pipeline("city prepass", prepassModule, "fs_prepass", noneLayout, inPrepass, true),
        pipeline("city prepass blend", prepassModule, "fs_blend", noneLayout, inPrepass, true, {
          REACH: reach,
          BLEND,
        }),
      ] as const,
      opaque: pipeline("city", opaqueModule, "fs", scene.screenLayout, ["rgba16float"], false),
      sun: device.createRenderPipeline({
        label: "city sun",
        layout: device.createPipelineLayout({
          bindGroupLayouts: [noneLayout, drawLayout, sunLayout],
        }),
        vertex: { module: sunModule },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth16unorm",
          depthWriteEnabled: true,
          depthCompare: "greater",
          depthBias: -1,
          depthBiasSlopeScale: -1.5,
        },
      }),
      main: createList(LISTS),
      noPyramid: blank.createView(),
      wordRanges,
      pieceRanges,
      words: () => words,
      pieces: () => pieces,
      takeWords: (count: number) =>
        take(wordRanges, count, (to) => (words = enlarge(words, to * 4))),
      takePieces: (count: number) =>
        take(pieceRanges, count, (to) => {
          pieces = enlarge(pieces, to * PIECE_WORDS * 4);
          retest.destroy();
          retest = buffer("retest", to * 4, STORAGE);
        }),
      createSun,
      suns: [] as ReturnType<typeof createSun>[],
      readback: createRejectedReadback(device, (hidden, drawn) => {
        culled = hidden;
        triangles = drawn;
      }),
      destroy(): void {
        for (const b of [words, pieces, retest]) b.destroy();
        blank.destroy();
      },
    };
  }

  const uploads: Upload[] = [];
  let drawing = false; // once a frame has been drawn, uploads are spread over frames
  /** Sends up to `budget` bytes. */
  const send = (budget: number): void => {
    let left = budget;
    while (uploads.length > 0 && left > 0) {
      const u = uploads[0]!;
      const bytes = Math.min(left, u.data.byteLength - u.sent);
      device.queue.writeBuffer(u.buffer(), u.at + u.sent, u.data, u.sent / 4, bytes / 4);
      u.sent += bytes;
      left -= bytes;
      if (u.sent < u.data.byteLength) return;
      uploads.shift();
      // A block's pieces come last.
      if (u.buffer === made!.pieces) u.entry.ready = true;
    }
  };

  const clipped = mat4();
  let pyramidSeen: Pyramid | undefined;
  let pyramidVersion = -1;
  const counted = {
    copyRejected(encoder: GPUCommandEncoder, to: GPUBuffer, at = 0): void {
      encoder.copyBufferToBuffer(made!.main.args, COUNTS_AT, to, at, COUNTS_BYTES);
    },
  };

  const drawer: Drawer = {
    get version() {
      return version;
    },
    get triangles() {
      return triangles;
    },
    get culled() {
      return culled;
    },
    cull(frame, view) {
      if (!made) return;
      drawing = true;
      send(frame.dt > 0 ? SLICE : Infinity); // stills stand still
      const { main } = made;
      // After a resize the pyramid is another one and says nothing yet.
      const same = pyramidSeen !== undefined && pyramidSeen.version === pyramidVersion;
      main.bind(same ? pyramidSeen!.view : made.noPyramid);
      frustumPlanes(main.data, 0, view.viewProj);
      main.ints[27] = view.history && same ? 1 : 0;
      main.data.set(view.previousViewProj, 28);
      main.data.set(view.viewProj, 44);
      main.data[60] = view.width;
      main.data[61] = view.height;
      main.begin(view.eye);
      main.cull(frame.encoder, made.stages.early, frame.timestamps("city cull"));
    },
    prepass(pass) {
      if (!made) return;
      for (let i = 0; i < 2; i++) {
        pass.setPipeline(made.prepass[i]!);
        made.main.draw(pass, i);
      }
    },
    cullLate(frame, pyramid) {
      if (!made) return;
      pyramidSeen = pyramid;
      pyramidVersion = pyramid.version;
      made.main.bind(pyramid.view);
      made.main.cull(frame.encoder, made.stages.late, frame.timestamps("city cull late"));
      made.readback.record(frame.encoder, counted);
    },
    prepassLate(pass) {
      if (!made) return;
      for (let i = 0; i < 2; i++) {
        pass.setPipeline(made.prepass[i]!);
        made.main.draw(pass, 2 + i);
      }
    },
    opaque(pass) {
      if (!made) return;
      pass.setPipeline(made.opaque);
      for (let i = 0; i < LISTS; i++) made.main.draw(pass, i);
    },
    sun: {
      cull(encoder, view, rows, eye) {
        if (!made) return;
        const { list, data, rows: buffer } = (made.suns[view] ??= made.createSun());
        // Depth does not cull: 0.5 for every point.
        clipped.fill(0);
        for (let c = 0; c < 4; c++) {
          clipped[c * 4] = rows[c]!;
          clipped[c * 4 + 1] = rows[4 + c]!;
        }
        clipped[14] = 0.5;
        clipped[15] = 1;
        frustumPlanes(list.data, 0, clipped);
        list.bind(made.noPyramid);
        list.begin(eye);
        for (let i = 0; i < 12; i++) data[i] = rows[i]!;
        device.queue.writeBuffer(buffer, 0, data);
        list.cull(encoder, made.stages.all);
      },
      draw(pass, view) {
        const own = made?.suns[view];
        if (!made || !own) return;
        pass.setPipeline(made.sun);
        pass.setBindGroup(2, own.group);
        own.list.draw(pass, 0);
      },
    },
  };

  return {
    /** Null: the engine's own again. */
    setFronts(wgsl: string | null): void {
      if (made) throw new Error("setCityFronts comes before the first addCityBlock");
      fronts = wgsl ?? ownShader;
    },
    add(desc: CityBlockDesc): CityBlock {
      if (!made) scene.drawers.push(drawer);
      const m = (made ??= create());
      const count = desc.pieces.length;
      const at = m.takeWords(desc.data.length);
      const first = m.takePieces(count);
      const records = recordsOf(desc, at);
      const none = new Uint32Array(records.length);
      const place = first * PIECE_WORDS * 4;
      let shown = true;
      const entry: Entry = {
        ready: false,
        removed: false,
        get visible() {
          return shown;
        },
        set visible(on) {
          if (on === shown || entry.removed) return;
          shown = on;
          const waiting = uploads.find((u) => u.entry === entry && u.buffer === m.pieces);
          if (waiting) {
            waiting.data = on ? records : none;
            waiting.sent = 0;
          } else device.queue.writeBuffer(m.pieces(), place, on ? records : none);
          version++;
        },
        remove() {
          if (entry.removed) return;
          entry.removed = true;
          for (let i = uploads.length - 1; i >= 0; i--)
            if (uploads[i]!.entry === entry) uploads.splice(i, 1);
          device.queue.writeBuffer(m.pieces(), place, none);
          m.wordRanges.give(at, desc.data.length);
          m.pieceRanges.give(first, count);
          version++;
        },
      };
      uploads.push(
        { buffer: m.words, at: at * 4, data: desc.data, sent: 0, entry },
        { buffer: m.pieces, at: place, data: records, sent: 0, entry },
      );
      if (!drawing) send(Infinity);
      version++;
      return entry;
    },
    destroy(): void {
      if (!made) return;
      made.main.destroy();
      made.readback.destroy();
      for (const { list, rows } of made.suns) {
        list.destroy();
        rows.destroy();
      }
      made.destroy();
      uploads.length = 0;
    },
  };
}
