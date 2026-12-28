/**
 * Paints squares of a city's ground from the map's shapes: keeps the tiles' lists in one buffer and draws those that reach onto a
 * square, layer by layer, with streets_paint.wgsl.
 */
import { STREET_CELLS, type StreetTile, type StreetTileDesc } from "../api";
import { createSpace } from "./streetplan";
import naturalShader from "./streets_natural.wgsl?raw";
import europeShader from "./streets_europe.wgsl?raw";
import paintShader from "./streets_paint.wgsl?raw";

export const PAINT_FORMAT = "rgba8unorm";
const FORMAT = PAINT_FORMAT;
/** Draws with numbers of their own in one frame: tiles times squares. */
const SPOTS = 2048; // a coarse page draws every tile under it: 1024 of 256 m in 8 km
const SPOT_BYTES = 256;
/** How far a piece reaches out of its cell: half its length, half a runway and what lies beside it. */
const MARGIN = 72;
const PATHS = 0;
const STREETS = STREET_CELLS ** 2 + 1;

interface Entry {
  desc: Pick<
    StreetTileDesc,
    "origin" | "size" | "bare" | "water" | "paths" | "roadCells" | "wallCells"
  >;
  at: number;
  words: number;
  areas: number;
  roads: number;
  fields: number;
  walls: number;
  shores: number;
  triangles: number;
  roadCount: number;
  fieldCount: number;
  wallCount: number;
  shoreCount: number;
  whole: number;
  roofs: number;
  /** What its roads reach: min x, min z, max x, max z. */
  box: [number, number, number, number];
  drawn: number; // its place among this page's spots
}

/** `texels`: a side of a square; `room`: words for all tiles; `half`: of the world, metres; `known`: `Terrain.streets.cover`; `beds`: of `natural`. */
export function createStreetPainter(
  device: GPUDevice,
  texels: number,
  room: number,
  half: number,
  known: Uint8Array<ArrayBuffer>,
  touch: (x0: number, z0: number, x1: number, z1: number) => void,
  beds?: Float32Array<ArrayBuffer>,
  gardens = false,
) {
  const { VERTEX, FRAGMENT } = GPUShaderStage;
  const tiles: Entry[] = [];
  const space = createSpace(room);
  const words = device.createBuffer({
    label: "street tiles",
    size: room * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  });
  const spots = device.createBuffer({
    label: "street spots",
    size: SPOTS * SPOT_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const cover = device.createTexture({
    label: "street cover",
    format: "r8uint",
    size: [2049, 2049],
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: cover }, known, { bytesPerRow: 2049 }, [2049, 2049]);
  const bedSide = beds ? Math.sqrt(beds.length) : 1;
  const bedMap = beds
    ? device.createTexture({
        label: "beds",
        format: "r32float",
        size: [bedSide, bedSide],
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      })
    : null;
  if (beds && bedMap)
    device.queue.writeTexture({ texture: bedMap }, beds, { bytesPerRow: bedSide * 4 }, [
      bedSide,
      bedSide,
    ]);
  const paintLayout = device.createBindGroupLayout({
    label: "street paint",
    entries: [
      { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { type: "read-only-storage" } },
      { binding: 1, visibility: VERTEX | FRAGMENT, buffer: { hasDynamicOffset: true } },
      { binding: 2, visibility: FRAGMENT, texture: { sampleType: "uint" } },
      ...(bedMap
        ? [
            {
              binding: 3,
              visibility: FRAGMENT,
              texture: { sampleType: "unfilterable-float" as const },
            },
          ]
        : []),
    ],
  });
  const module = device.createShaderModule({
    label: "street paint",
    code: paintShader + europeShader + (bedMap ? naturalShader : ""),
  });
  const pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [paintLayout] });
  const over: GPUBlendComponent = { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" };
  const keep: GPUBlendComponent = { srcFactor: "zero", dstFactor: "one" };
  const pipeline = (
    vs: string,
    fs: string,
    kind: "whole" | "land" | "water" | "shade" | "light" | "tide" | "mark",
    marked = false,
  ): GPURenderPipeline => {
    const water: GPUBlendComponent = {
      srcFactor: kind === "water" ? "one" : "zero",
      dstFactor: "one-minus-src-alpha",
    };
    const least: GPUBlendComponent = { operation: "min", srcFactor: "one", dstFactor: "one" };
    const most: GPUBlendComponent = { operation: "max", srcFactor: "one", dstFactor: "one" };
    const ONLY = {
      shade: GPUColorWrite.BLUE,
      light: GPUColorWrite.ALPHA,
      tide: GPUColorWrite.RED,
    };
    const extreme = kind === "shade" ? least : most;
    const targets: GPUColorTargetState[] =
      kind === "whole"
        ? [{ format: FORMAT }, { format: FORMAT }]
        : kind === "mark"
          ? [
              { format: FORMAT, writeMask: 0 },
              { format: FORMAT, writeMask: 0 },
            ]
          : kind === "shade" || kind === "light" || kind === "tide"
            ? [
                { format: FORMAT, writeMask: 0 },
                {
                  format: FORMAT,
                  writeMask: ONLY[kind],
                  blend: { color: extreme, alpha: extreme },
                },
              ]
            : [
                { format: FORMAT, blend: { color: over, alpha: water } },
                { format: FORMAT, blend: { color: over, alpha: keep } },
              ];
    const face: GPUStencilFaceState = {
      compare: marked ? "equal" : "always",
      passOp: kind === "mark" ? "replace" : "keep",
    };
    return device.createRenderPipeline({
      label: `street ${fs}`,
      layout: pipelineLayout,
      vertex: { module, entryPoint: vs },
      fragment: {
        module,
        entryPoint: fs,
        targets,
        constants: { HALF: half, COVER_STEP: half / 1024, GARDENS: Number(gardens) },
      },
      multisample: { count: 4 },
      depthStencil: {
        format: "stencil8",
        stencilFront: face,
        stencilBack: face,
      },
    });
  };
  const target = (
    sampleCount: number,
    usage: number,
    format: GPUTextureFormat = FORMAT,
  ): GPUTexture =>
    device.createTexture({
      label: "street page",
      format,
      size: [texels, texels],
      sampleCount,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | usage,
    });
  const drawn = [target(4, 0), target(4, 0)];
  const resolved = [target(1, GPUTextureUsage.COPY_SRC), target(1, GPUTextureUsage.COPY_SRC)];
  const stencil = target(4, 0, "stencil8");
  const desc: GPURenderPassDescriptor = {
    label: "street page",
    depthStencilAttachment: {
      view: stencil.createView(),
      stencilLoadOp: "clear",
      stencilStoreOp: "discard",
    },
    colorAttachments: drawn.map((t, i) => ({
      view: t.createView(),
      resolveTarget: resolved[i]!.createView(),
      loadOp: "clear" as const,
      storeOp: "discard" as const,
    })),
  };
  const m = {
    group: device.createBindGroup({
      label: "street paint",
      layout: paintLayout,
      entries: [
        { binding: 0, resource: { buffer: words } },
        { binding: 1, resource: { buffer: spots, size: 64 } },
        { binding: 2, resource: cover.createView() },
        ...(bedMap ? [{ binding: 3, resource: bedMap.createView() }] : []),
      ],
    }),
    page: pipeline("vs_page", bedMap ? "fs_natural" : "fs_page", "whole"),
    tile: pipeline("vs_tile", "fs_tile", "whole"),
    yard: pipeline("vs_yard", "fs_yard", "mark"),
    gardens: pipeline("vs_page", "fs_gardens", "land", true),
    area: pipeline("vs_area", "fs_area", "land"),
    water: pipeline("vs_area", "fs_area", "water"),
    field: pipeline("vs_field", "fs_field", "land"),
    walk: pipeline("vs_walk", "fs_walk", "land"),
    road: pipeline("vs_road", "fs_road", "land"),
    marks: pipeline("vs_road", "fs_marks", "land"),
    shore: pipeline("vs_shore", "fs_shore", "land"),
    foot: pipeline("vs_foot", "fs_foot", "shade"),
    tide: pipeline("vs_tide", "fs_tide", "tide"),
    lamps: pipeline("vs_lamps", "fs_lamps", "light"),
  };
  const spotData = new ArrayBuffer(SPOTS * SPOT_BYTES);
  const spotFloats = new Float32Array(spotData);
  const spotWords = new Uint32Array(spotData);
  let spotCount = 0;
  const near: Entry[] = []; // tiles on the page
  const offset = [0];
  let pass: GPURenderPassEncoder;
  // The page being painted, without its borders in world metres.
  let x0 = 0;
  let z0 = 0;
  let size = 0;
  let texel = 0;

  const put = (tile: Entry | null): number => {
    const at = spotCount++ * (SPOT_BYTES / 4);
    spotFloats[at] = x0;
    spotFloats[at + 1] = z0;
    spotFloats[at + 2] = size;
    spotFloats[at + 3] = texel;
    if (tile) {
      spotFloats[at + 4] = tile.desc.origin[0];
      spotFloats[at + 5] = tile.desc.origin[1];
      spotFloats[at + 6] = tile.desc.size;
      spotWords[at + 8] = tile.areas;
      spotWords[at + 9] = tile.roads;
      spotWords[at + 10] = tile.fields;
      spotWords[at + 11] = tile.walls;
      spotWords[at + 12] = tile.shores;
      spotWords[at + 13] = tile.whole;
      spotWords[at + 14] = tile.roofs;
    }
    return at * 4;
  };
  const use = (tile: Entry): void => {
    offset[0] = tile.drawn;
    pass.setBindGroup(0, m.group, offset);
  };
  /** Draws the pieces of the cells that reach onto the page. `from`: where the kind's cells start in `cells`. */
  const pieces = (tile: Entry, cells: Uint32Array, from: number): void => {
    const [ox, oz] = tile.desc.origin;
    const last = STREET_CELLS - 1;
    // Cells at the rim hold what lies beyond them too.
    const side = tile.desc.size / STREET_CELLS;
    const cell = (v: number): number => Math.min(Math.max(Math.floor(v / side), 0), last);
    const i0 = cell(x0 - MARGIN - ox);
    const i1 = cell(x0 + size + MARGIN - ox);
    const j0 = cell(z0 - MARGIN - oz);
    const j1 = cell(z0 + size + MARGIN - oz);
    let start = -1;
    let end = -1;
    for (let j = j0; j <= j1; j++) {
      const a = cells[from + j * STREET_CELLS + i0]!;
      const b = cells[from + j * STREET_CELLS + i1 + 1]!;
      if (a === end) end = b;
      else {
        if (end > start) pass.draw(6, end - start, 0, start);
        start = a;
        end = b;
      }
    }
    if (end > start) pass.draw(6, end - start, 0, start);
  };

  function paint(encoder: GPUCommandEncoder, x: number, z: number, scale: number): void {
    texel = scale;
    size = texels * texel;
    x0 = x;
    z0 = z;
    near.length = 0;
    const first = put(null);
    for (const tile of tiles) {
      const [a, b, c, d] = tile.box;
      if (a > x0 + size || c < x0 || b > z0 + size || d < z0 || spotCount >= SPOTS) continue;
      tile.drawn = put(tile);
      near.push(tile);
    }
    pass = encoder.beginRenderPass(desc);
    offset[0] = first;
    pass.setBindGroup(0, m.group, offset);
    pass.setPipeline(m.page);
    pass.draw(3);
    pass.setPipeline(m.tile);
    for (const tile of near) {
      if (tile.desc.bare) continue;
      use(tile);
      pass.draw(6);
    }
    if (texel < 3) {
      pass.setPipeline(m.yard);
      pass.setStencilReference(1);
      for (const tile of near) {
        if (tile.wallCount === 0) continue;
        use(tile);
        pieces(tile, tile.desc.wallCells, 0);
      }
      pass.setPipeline(m.gardens);
      pass.draw(3);
    }
    for (let part = 0; part < 3; part++) {
      pass.setPipeline(part === 1 ? m.water : m.area);
      for (const tile of near) {
        const [a, b] = tile.desc.water;
        const from = part === 0 ? 0 : part === 1 ? a : b;
        const to = part === 0 ? a : part === 1 ? b : tile.triangles;
        if (to <= from) continue;
        use(tile);
        pass.draw((to - from) * 3, 1, from * 3);
      }
    }
    if (texel < 5) {
      pass.setPipeline(m.shore);
      for (const tile of near) {
        if (tile.shoreCount === 0) continue;
        use(tile);
        pass.draw(6, tile.shoreCount);
      }
      pass.setPipeline(m.field);
      for (const tile of near) {
        if (tile.fieldCount === 0) continue;
        use(tile);
        pass.draw(6, tile.fieldCount);
      }
    }
    const roads = (kind: GPURenderPipeline, cells: number): void => {
      pass.setPipeline(kind);
      for (const tile of near) {
        if (tile.roadCount === 0) continue;
        use(tile);
        pieces(tile, tile.desc.roadCells, cells);
      }
    };
    if (texel < 5) roads(m.road, PATHS);
    if (texel < 5) roads(m.walk, STREETS);
    roads(m.road, STREETS);
    if (texel < 3) roads(m.marks, STREETS);
    if (texel < 3) {
      pass.setPipeline(m.foot);
      for (const tile of near) {
        if (tile.wallCount === 0) continue;
        use(tile);
        pieces(tile, tile.desc.wallCells, 0);
      }
    }
    if (texel < 5) {
      pass.setPipeline(m.tide);
      for (const tile of near) {
        if (tile.shoreCount === 0) continue;
        use(tile);
        pass.draw(6, tile.shoreCount);
      }
    }
    roads(m.lamps, STREETS);
    pass.end();
  }

  return {
    /** `beds` have changed within a box of metres. Before `cover`. */
    beds(box: readonly [number, number, number, number]): void {
      if (!beds || !bedMap) return;
      const step = (2 * half) / (bedSide - 1);
      const [i0, j0, i1, j1] = box.map((v, k) =>
        Math.min(Math.max(Math[k < 2 ? "floor" : "ceil"]((v + half) / step), 0), bedSide - 1),
      ) as [number, number, number, number];
      device.queue.writeTexture(
        { texture: bedMap, origin: [i0, j0] },
        beds,
        { bytesPerRow: bedSide * 4, offset: (j0 * bedSide + i0) * 4 },
        [i1 - i0 + 1, j1 - j0 + 1],
      );
    },
    /** `known` was replaced by `now` within a box of metres. */
    cover(now: Uint8Array<ArrayBuffer>, box: readonly [number, number, number, number]): void {
      const step = half / 1024;
      const [i0, j0, i1, j1] = box.map((v, k) =>
        Math.min(Math.max(Math[k < 2 ? "floor" : "ceil"]((v + half) / step), 0), 2048),
      ) as [number, number, number, number];
      device.queue.writeTexture(
        { texture: cover, origin: [i0, j0] },
        now,
        { bytesPerRow: 2049, offset: j0 * 2049 + i0 },
        [i1 - i0 + 1, j1 - j0 + 1],
      );
      touch(...box);
    },
    /** What was painted last: colour and water, then the rest. */
    resolved,
    /** Before the squares of a frame. */
    begin(): void {
      spotCount = 0;
    },
    /** Whether one more square fits into this frame. */
    get free(): boolean {
      return spotCount < SPOTS - 80;
    },
    /** One square with its corner at x, z and `scale` metres a texel, into `resolved`. */
    paint,
    /** After them, before the encoder is submitted. */
    finish(): void {
      if (spotCount > 0) device.queue.writeBuffer(spots, 0, spotData, 0, spotCount * SPOT_BYTES);
    },
    add(shapes: StreetTileDesc): StreetTile {
      const lists = [
        shapes.areas,
        shapes.roads,
        shapes.fields,
        shapes.walls,
        shapes.shores,
        shapes.roofs,
      ];
      const count = lists.reduce((sum, l) => sum + l.length, 0);
      const at = space.take(count);
      if (at < 0) {
        console.warn("no room for a tile's streets");
        return { remove() {} };
      }
      const starts: number[] = [];
      const all = new Uint32Array(count);
      let next = 0;
      for (const list of lists) {
        starts.push(at + next);
        all.set(list, next);
        next += list.length;
      }
      if (count > 0) device.queue.writeBuffer(words, at * 4, all);
      const [ox, oz] = shapes.origin;
      const box: Entry["box"] = [ox, oz, ox + shapes.size, oz + shapes.size];
      for (let i = 0; i < shapes.roads.length; i += 6) {
        for (let k = 0; k < 2; k++) {
          const p = shapes.roads[i + k]!;
          const x = ox + ((p << 16) >> 16) / 8;
          const z = oz + (p >> 16) / 8;
          box[0] = Math.min(box[0], x - 40);
          box[1] = Math.min(box[1], z - 40);
          box[2] = Math.max(box[2], x + 40);
          box[3] = Math.max(box[3], z + 40);
        }
      }
      const [areas, roads, fields, walls, shores, roofs] = starts as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      const entry: Entry = {
        desc: {
          origin: shapes.origin,
          size: shapes.size,
          bare: shapes.bare ?? false,
          water: shapes.water,
          paths: shapes.paths,
          roadCells: shapes.roadCells,
          wallCells: shapes.wallCells,
        },
        at,
        words: count,
        areas,
        roads,
        fields,
        walls,
        shores,
        triangles: shapes.areas.length / 4,
        roadCount: shapes.roads.length / 6,
        fieldCount: shapes.fields.length / 5,
        wallCount: shapes.walls.length / 3,
        shoreCount: shapes.shores.length / 3,
        whole: shapes.walls.length > 0 ? 1 : 0,
        roofs,
        box,
        drawn: 0,
      };
      tiles.push(entry);
      touch(...box);
      return {
        remove(): void {
          const i = tiles.indexOf(entry);
          if (i < 0) return;
          tiles.splice(i, 1);
          space.give(entry.at, entry.words);
          touch(...box);
        },
      };
    },
    destroy(): void {
      for (const t of [cover, stencil, ...drawn, ...resolved]) t.destroy();
      bedMap?.destroy();
      for (const b of [words, spots]) b.destroy();
    },
  };
}
