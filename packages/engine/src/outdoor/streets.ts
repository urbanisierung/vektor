/**
 * The ground of a city, painted from the map: streets, parks, shores. What is seen is cut into square pages (streetplan.ts), each
 * painted once from the shapes of its tiles (streets_paint.wgsl) and then only read (streets.wgsl).
 */
import {
  type Camera,
  type EngineContext,
  STREET_CELLS,
  type StreetTile,
  type StreetTileDesc,
  type Tier,
} from "../api";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import { BORDER, createPages, createSpace, FINEST, PAGE } from "./streetplan";
import paintShader from "./streets_paint.wgsl?raw";
import shadeShader from "./streets.wgsl?raw";
import { type Scene } from "./scene";
import { type Ground } from "./terrain";

/** `across`: pages a side of the texture; `bias`: texels are this much larger than pixels; `words`: of all tiles. */
const TIERS: Record<Tier, { across: number; bias: number; words: number }> = {
  low: { across: 9, bias: 1.8, words: 2 ** 23 },
  medium: { across: 11, bias: 1.3, words: 2 ** 23 },
  high: { across: 15, bias: 1, words: 2 ** 24 },
  ultra: { across: 16, bias: 0.8, words: 2 ** 24 },
};
const HALF = 20480;
const TEXELS = PAGE + 2 * BORDER;
const FORMAT = "rgba8unorm";
/** Pages painted per frame in flight, and when most are missing, as after a jump. */
const STEADY = 5;
const RUSH = 48;
/** Draws with numbers of their own in one frame: tiles times pages. */
const SPOTS = 512;
const SPOT_BYTES = 256;
const CELL = 1024 / STREET_CELLS;
/** How far a piece reaches out of its cell: half its length, half a runway and what lies beside it. */
const MARGIN = 72;

interface Entry {
  desc: Pick<StreetTileDesc, "origin" | "size" | "water" | "paths" | "roadCells" | "wallCells">;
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
  green: number;
  manhattan: number;
  /** What its roads reach: min x, min z, max x, max z. */
  box: [number, number, number, number];
  drawn: number; // its place among this page's spots
}

const heightAt = ({ terrain }: Ground, x: number, z: number): number => {
  const { side, spacing, min, heights } = terrain;
  const i = Math.min(Math.max(Math.round((x - min[0]) / spacing), 0), side - 1);
  const j = Math.min(Math.max(Math.round((z - min[1]) / spacing), 0), side - 1);
  return heights[j * side + i]!;
};

export function createStreets(ctx: EngineContext, scene: Scene, camera: Camera) {
  const { device } = ctx;
  const tier = TIERS[ctx.quality.tier];
  const tiles: Entry[] = [];
  const pages = createPages(tier.across ** 2, HALF, tier.bias);
  let space: ReturnType<typeof createSpace> | undefined;
  let made: ReturnType<typeof create> | undefined;

  const { VERTEX, FRAGMENT } = GPUShaderStage;
  const layout = device.createBindGroupLayout({
    label: "street pages",
    entries: [
      { binding: 0, visibility: FRAGMENT, texture: { viewDimension: "2d-array" } },
      { binding: 1, visibility: FRAGMENT, sampler: {} },
      { binding: 2, visibility: FRAGMENT, buffer: { type: "read-only-storage" } },
      { binding: 3, visibility: FRAGMENT, buffer: {} },
    ],
  });

  function create(ground: Ground, known: Uint8Array<ArrayBuffer>) {
    const texture = device.createTexture({
      label: "street pages",
      format: FORMAT,
      size: [tier.across * TEXELS, tier.across * TEXELS, 2],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    const table = device.createBuffer({
      label: "street table",
      size: pages.table.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(table, 0, pages.table);
    const info = device.createBuffer({
      label: "street paging",
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const words = device.createBuffer({
      label: "street tiles",
      size: tier.words * 4,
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
    const paintLayout = device.createBindGroupLayout({
      label: "street paint",
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { type: "read-only-storage" } },
        { binding: 1, visibility: VERTEX | FRAGMENT, buffer: { hasDynamicOffset: true } },
        { binding: 2, visibility: FRAGMENT, texture: { sampleType: "uint" } },
      ],
    });
    const module = device.createShaderModule({ label: "street paint", code: paintShader });
    const pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [paintLayout] });
    const over: GPUBlendComponent = { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" };
    const keep: GPUBlendComponent = { srcFactor: "zero", dstFactor: "one" };
    const pipeline = (
      vs: string,
      fs: string,
      kind: "whole" | "land" | "water" | "shade" | "light" | "mark",
      marked = false,
    ): GPURenderPipeline => {
      const water: GPUBlendComponent = {
        srcFactor: kind === "water" ? "one" : "zero",
        dstFactor: "one-minus-src-alpha",
      };
      const least: GPUBlendComponent = { operation: "min", srcFactor: "one", dstFactor: "one" };
      const most: GPUBlendComponent = { operation: "max", srcFactor: "one", dstFactor: "one" };
      const extreme = kind === "shade" ? least : most;
      const targets: GPUColorTargetState[] =
        kind === "whole"
          ? [{ format: FORMAT }, { format: FORMAT }]
          : kind === "mark"
            ? [
                { format: FORMAT, writeMask: 0 },
                { format: FORMAT, writeMask: 0 },
              ]
            : kind === "shade" || kind === "light"
              ? [
                  { format: FORMAT, writeMask: 0 },
                  {
                    format: FORMAT,
                    writeMask: kind === "shade" ? GPUColorWrite.BLUE : GPUColorWrite.ALPHA,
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
        fragment: { module, entryPoint: fs, targets },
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
        size: [TEXELS, TEXELS],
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
    return {
      ground,
      texture,
      table,
      info,
      words,
      spots,
      resolved,
      desc,
      group: device.createBindGroup({
        label: "street paint",
        layout: paintLayout,
        entries: [
          { binding: 0, resource: { buffer: words } },
          { binding: 1, resource: { buffer: spots, size: 64 } },
          { binding: 2, resource: cover.createView() },
        ],
      }),
      shade: device.createBindGroup({
        label: "street pages",
        layout,
        entries: [
          { binding: 0, resource: texture.createView() },
          {
            binding: 1,
            resource: device.createSampler({
              magFilter: "linear",
              minFilter: "linear",
              mipmapFilter: "linear",
              maxAnisotropy: 4,
            }),
          },
          { binding: 2, resource: { buffer: table } },
          { binding: 3, resource: { buffer: info } },
        ],
      }),
      page: pipeline("vs_page", "fs_page", "whole"),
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
      lamps: pipeline("vs_lamps", "fs_lamps", "light"),
      destroy(): void {
        for (const t of [texture, cover, stencil, ...drawn, ...resolved]) t.destroy();
        for (const b of [table, info, words, spots]) b.destroy();
      },
    };
  }

  const spotData = new ArrayBuffer(SPOTS * SPOT_BYTES);
  const spotFloats = new Float32Array(spotData);
  const spotWords = new Uint32Array(spotData);
  let spotCount = 0;
  const infoData = new Float32Array(4);
  const infoWords = new Uint32Array(infoData.buffer);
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
      spotFloats[at + 7] = tile.green;
      spotWords[at + 8] = tile.areas;
      spotWords[at + 9] = tile.roads;
      spotWords[at + 10] = tile.fields;
      spotWords[at + 11] = tile.walls;
      spotWords[at + 12] = tile.shores;
      spotWords[at + 13] = tile.whole;
      spotFloats[at + 14] = tile.manhattan;
    }
    return at * 4;
  };
  const use = (tile: Entry): void => {
    offset[0] = tile.drawn;
    pass.setBindGroup(0, made!.group, offset);
  };
  /** Draws the pieces of the cells that reach onto the page. `from`: where the kind's cells start in `cells`. */
  const pieces = (tile: Entry, cells: Uint32Array, from: number): void => {
    const [ox, oz] = tile.desc.origin;
    const last = STREET_CELLS - 1;
    // Cells at the rim hold what lies beyond them too.
    const cell = (v: number): number => Math.min(Math.max(Math.floor(v / CELL), 0), last);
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
  const PATHS = 0;
  const STREETS = STREET_CELLS ** 2 + 1;

  function paint(encoder: GPUCommandEncoder, level: number, px: number, pz: number, slot: number) {
    const m = made!;
    texel = FINEST * 2 ** level;
    size = TEXELS * texel;
    x0 = px * PAGE * texel - HALF - BORDER * texel;
    z0 = pz * PAGE * texel - HALF - BORDER * texel;
    near.length = 0;
    const first = put(null);
    for (const tile of tiles) {
      const [a, b, c, d] = tile.box;
      if (a > x0 + size || c < x0 || b > z0 + size || d < z0 || spotCount >= SPOTS) continue;
      tile.drawn = put(tile);
      near.push(tile);
    }
    pass = encoder.beginRenderPass(m.desc);
    offset[0] = first;
    pass.setBindGroup(0, m.group, offset);
    pass.setPipeline(m.page);
    pass.draw(3);
    pass.setPipeline(m.tile);
    for (const tile of near) {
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
    const roads = (pipeline: GPURenderPipeline, cells: number): void => {
      pass.setPipeline(pipeline);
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
    roads(m.lamps, STREETS);
    pass.end();
    const origin = [
      (slot % tier.across) * TEXELS,
      Math.floor(slot / tier.across) * TEXELS,
    ] as const;
    for (let layer = 0; layer < 2; layer++) {
      encoder.copyTextureToTexture(
        { texture: m.resolved[layer]! },
        { texture: m.texture, origin: [...origin, layer] },
        [TEXELS, TEXELS],
      );
    }
  }

  const planView = {
    eye: new Float32Array(3) as ArrayLike<number>,
    height: 0,
    planes: new Float32Array(24),
    pixel: 0,
  };

  /** Draws nothing: paints the pages before the ground is drawn. */
  const drawer: Drawer = {
    cull(frame, view) {
      if (!made) return;
      planView.eye = view.eye;
      planView.height =
        view.eye[1]! - Math.max(heightAt(made.ground, view.eye[0]!, view.eye[2]!), 0);
      frustumPlanes(planView.planes, 0, view.viewProj);
      planView.pixel = (2 * Math.tan(camera.fov / 2)) / view.height;
      pages.look(planView);
      spotCount = 0;
      const budget = pages.missing > pages.wanted * 0.3 ? RUSH : STEADY;
      for (let n = 0; n < budget; n++) {
        const page = spotCount < SPOTS - 80 ? pages.take(n) : null;
        if (!page) break;
        paint(frame.encoder, page.level, page.x, page.z, page.slot);
      }
      if (spotCount > 0)
        device.queue.writeBuffer(made.spots, 0, spotData, 0, spotCount * SPOT_BYTES);
      for (const at of pages.changed)
        device.queue.writeBuffer(made.table, at * 4, pages.table, at, 1);
      pages.changed.length = 0;
      const { sun } = ctx.environment;
      const up = sun.direction[1] * (sun.color[0] + sun.color[1] > 0 ? 1 : 0);
      const t = Math.min(Math.max((0.12 - up) / 0.14, 0), 1);
      infoData[0] = pages.bias;
      infoData[1] = tier.across * TEXELS;
      infoWords[2] = tier.across;
      infoData[3] = t * t * (3 - 2 * t);
      device.queue.writeBuffer(made.info, 0, infoData);
    },
  };

  return {
    /** Takes the place of the ground's own paint, see terrain.ts. */
    paint: { shader: shadeShader, layout, group: (): GPUBindGroup => made!.shade },
    /** After the ground: null when it is no city's. */
    set(ground: Ground | null): void {
      made?.destroy();
      const cover = ground?.terrain.streets?.cover;
      made = ground && cover ? create(ground, cover) : undefined;
      if (made && !scene.drawers.includes(drawer)) scene.drawers.unshift(drawer);
      space = createSpace(tier.words);
      tiles.length = 0;
    },
    add(desc: StreetTileDesc): StreetTile {
      if (!made || !space) throw new Error("streets need a terrain with `streets`");
      const lists = [desc.areas, desc.roads, desc.fields, desc.walls, desc.shores];
      const count = lists.reduce((sum, l) => sum + l.length, 0);
      const at = space.take(count);
      if (at < 0) {
        console.warn("no room for a tile's streets");
        return { remove() {} };
      }
      const starts: number[] = [];
      let next = at;
      for (const list of lists) {
        starts.push(next);
        if (list.length > 0) device.queue.writeBuffer(made.words, next * 4, list);
        next += list.length;
      }
      const [ox, oz] = desc.origin;
      const box: Entry["box"] = [ox, oz, ox + desc.size, oz + desc.size];
      let manhattan = 0;
      for (let i = 0; i < desc.roads.length; i += 6) {
        for (let k = 0; k < 2; k++) {
          const p = desc.roads[i + k]!;
          const x = ox + ((p << 16) >> 16) / 8;
          const z = oz + (p >> 16) / 8;
          box[0] = Math.min(box[0], x - 40);
          box[1] = Math.min(box[1], z - 40);
          box[2] = Math.max(box[2], x + 40);
          box[3] = Math.max(box[3], z + 40);
        }
        manhattan += (desc.roads[i + 4]! >> 18) & 1;
      }
      let roofs = 0;
      let high = 0;
      for (const top of desc.tops) {
        if (top === 0) continue;
        roofs++;
        high += top * 2;
      }
      const low = roofs === 0 ? 0 : Math.min(Math.max((26 - high / roofs) / 14, 0), 1);
      const [areas, roads, fields, walls, shores] = starts as [
        number,
        number,
        number,
        number,
        number,
      ];
      const entry: Entry = {
        desc: {
          origin: desc.origin,
          size: desc.size,
          water: desc.water,
          paths: desc.paths,
          roadCells: desc.roadCells,
          wallCells: desc.wallCells,
        },
        at,
        words: count,
        areas,
        roads,
        fields,
        walls,
        shores,
        triangles: desc.areas.length / 4,
        roadCount: desc.roads.length / 6,
        fieldCount: desc.fields.length / 5,
        wallCount: desc.walls.length / 3,
        shoreCount: desc.shores.length / 3,
        whole: desc.walls.length > 0 ? 1 : 0,
        green: low,
        manhattan: manhattan * 12 > desc.roads.length ? 1 : 0,
        box,
        drawn: 0,
      };
      tiles.push(entry);
      pages.touch(...box);
      return {
        remove(): void {
          const i = tiles.indexOf(entry);
          if (i < 0) return;
          tiles.splice(i, 1);
          space!.give(entry.at, entry.words);
          pages.touch(...box);
        },
      };
    },
    destroy(): void {
      made?.destroy();
    },
  };
}
