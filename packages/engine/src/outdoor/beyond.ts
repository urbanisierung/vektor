/**
 * The land beyond the terrain, out to the horizon: a polar map baked once on the GPU (beyond_bake.wgsl) and a mesh of
 * sectors that reads it (beyond_draw.wgsl).
 */
import { type BeyondMap, type EngineContext, type Stats, type Terrain } from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import wholeShader from "./beyond.wgsl?raw";
import bakeShader from "./beyond_bake.wgsl?raw";
import drawShader from "./beyond_draw.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./cut";
import { type Ground } from "./terrain";
import passShader from "./terrain_passes.wgsl?raw";
import shadeShader from "./terrain_shade.wgsl?raw";

export const SECTORS = 64;
const SECTOR = 16;
export const COLUMNS = SECTORS * SECTOR;
/** Rows of the mesh: one inside the border, one on it, the rest out to `reach`. */
export const RINGS = 104;
export const INSET = 12;
const SPREAD = 36;
/** Texels round the horizon. */
const MAP_WIDTH = 2048;
const PHONE_WIDTH = 1024;
const MAP_HEIGHT = 512;
const MAP_FORMAT = "rgba16float";
const PEAKS = 64;
const INFO_FLOATS = 12 + PEAKS;
const SEA_BED = -40;

/** Metres from the centre of a ring of the mesh, towards `angle` (from north, clockwise). */
export function ringRadius(angle: number, ring: number, half: number, reach: number): number {
  const square = 1 / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)));
  if (ring === 0) return (half - INSET) * square;
  const t = (ring - 1) / (RINGS - 2);
  const edge = half * square;
  return edge + (reach - edge) * ((SPREAD ** t - 1) / (SPREAD - 1));
}

/** x and z, from the centre, of a vertex of a sector. */
export function sectorPoint(vertex: number, sector: number, half: number, reach: number) {
  const angle = ((sector * SECTOR + (vertex % (SECTOR + 1))) / COLUMNS) * Math.PI * 2;
  const r = ringRadius(angle, Math.floor(vertex / (SECTOR + 1)), half, reach);
  return [Math.sin(angle) * r, -Math.cos(angle) * r] as const;
}

/** Triangles of one sector, facing up. */
export function sectorIndices(): Uint16Array<ArrayBuffer> {
  const out = new Uint16Array(SECTOR * (RINGS - 1) * 6);
  let at = 0;
  for (let ring = 0; ring < RINGS - 1; ring++) {
    for (let i = 0; i < SECTOR; i++) {
      const a = ring * (SECTOR + 1) + i;
      const b = a + SECTOR + 1;
      out.set([a, a + 1, b, a + 1, b + 1, b], at);
      at += 6;
    }
  }
  return out;
}

/** Points per sector whose hull holds it: both ends of its sides and middle, low and high. */
const CORNERS = 12;

export function sectorCorners(
  centre: readonly [number, number],
  half: number,
  reach: number,
  low: number,
  high: number,
): Float32Array {
  const out = new Float32Array(SECTORS * CORNERS * 3);
  let at = 0;
  for (let s = 0; s < SECTORS; s++) {
    for (const ring of [0, RINGS - 1]) {
      for (const i of [0, SECTOR / 2, SECTOR]) {
        const [x, z] = sectorPoint(ring * (SECTOR + 1) + i, s, half, reach);
        for (const y of [low, high]) {
          out.set([centre[0] + x, y, centre[1] + z], at);
          at += 3;
        }
      }
    }
  }
  return out;
}

/** How far the arcs between the corners may stick out, metres. */
const BULGE = 10;

/** Writes the sectors inside the planes (`frustumPlanes`) to `out`, and returns how many. */
export function visibleSectors(
  out: Uint32Array,
  planes: Float32Array,
  corners: Float32Array,
): number {
  let count = 0;
  for (let s = 0; s < SECTORS; s++) {
    let inside = true;
    for (let p = 0; p < 24 && inside; p += 4) {
      inside = false;
      const end = (s + 1) * CORNERS * 3;
      for (let c = s * CORNERS * 3; c < end && !inside; c += 3) {
        inside =
          planes[p]! * corners[c]! +
            planes[p + 1]! * corners[c + 1]! +
            planes[p + 2]! * corners[c + 2]! +
            planes[p + 3]! >=
          -BULGE;
      }
    }
    if (inside) out[count++] = s;
  }
  return count;
}

/** Mean of `values` over `radius` to both sides, round the loop. */
function smoothed(values: Float32Array, radius: number): Float32Array {
  const n = values.length;
  const r = Math.min(radius, (n - 1) >> 1);
  const out = new Float32Array(n);
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += values[(i + n) % n]!;
  for (let i = 0; i < n; i++) {
    out[i] = sum / (2 * r + 1);
    sum += values[(i + r + 1) % n]! - values[(i - r + n) % n]!;
  }
  return out;
}

/**
 * Once round the terrain's edge, clockwise from the north west corner: height, height smoothed, slope
 * outwards and height smoothed widely.
 */
export function borderLoop(
  heights: Float32Array,
  side: number,
  spacing: number,
): Float32Array<ArrayBuffer> {
  const n = side - 1;
  const len = 4 * n;
  const inward = Math.min(8, n >> 1);
  const [edge, slope] = [new Float32Array(len), new Float32Array(len)];
  for (let k = 0; k < len; k++) {
    const [s, t] = [Math.floor(k / n), k % n];
    const x = [t, n, n - t, 0][s]!;
    const z = [0, t, n, n - t][s]!;
    const [dx, dz] = [
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 0],
    ][s]!;
    edge[k] = heights[z * side + x]!;
    const inner = heights[(z + dz! * inward) * side + x + dx! * inward]!;
    slope[k] = Math.max(-0.8, Math.min(0.8, (edge[k]! - inner) / (inward * spacing)));
  }
  const samples = (metres: number): number => Math.round(metres / spacing);
  const near = smoothed(edge, samples(40));
  const lean = smoothed(slope, samples(60));
  const broad = smoothed(edge, samples(200));
  const out = new Float32Array(len * 4);
  for (let k = 0; k < len; k++) out.set([edge[k]!, near[k]!, lean[k]!, broad[k]!], k * 4);
  return out;
}

interface Level {
  width: number;
  height: number;
  data: Uint8Array<ArrayBuffer>;
}
/** Half as many texels each way, four bytes each. */
export function halved({ width, height, data }: Level): Level {
  const [w, h] = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
  const out = new Uint8Array(w * h * 4);
  const [right, down] = [width > 1 ? 4 : 0, height > 1 ? width * 4 : 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = (y * (down ? 2 : 1) * width + x * (right ? 2 : 1)) * 4;
      for (let c = 0; c < 4; c++) {
        const i = from + c;
        out[(y * w + x) * 4 + c] =
          (data[i]! + data[i + right]! + data[i + down]! + data[i + right + down]! + 2) >> 2;
      }
    }
  }
  return { width: w, height: h, data: out };
}

/** `count` values around the circle from evenly spaced ones. */
export function resamplePeaks(peaks: readonly number[], count: number): Float32Array {
  return Float32Array.from({ length: count }, (_, i) => {
    const at = (i / count) * peaks.length;
    const [a, t] = [Math.floor(at), at % 1];
    return peaks[a]! * (1 - t) + peaks[(a + 1) % peaks.length]! * t;
  });
}

/** One function out of a shader. */
function functionOf(code: string, name: string): string {
  const at = code.indexOf(`\nfn ${name}(`);
  if (at < 0) throw new Error(`no fn ${name} in the shader`);
  return code.slice(at, code.indexOf("\n}\n", at) + 3);
}

export function createBeyond(
  ctx: EngineContext,
  scene: Scene,
  stats: Stats,
  ground: () => Ground | null,
) {
  const { device } = ctx;
  const mapWidth = ctx.quality.tier === "phone" ? PHONE_WIDTH : MAP_WIDTH;
  const landShader = wholeShader.replace(`vec2u(${MAP_WIDTH}u`, `vec2u(${mapWidth}u`);
  let made: ReturnType<typeof create> | undefined;
  let shared: ReturnType<typeof createShared> | undefined;
  let version = 0;

  /** What does not depend on the terrain. */
  function createShared() {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const storage: GPUBufferBindingLayout = { type: "read-only-storage" };
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const none = device.createBindGroup({ label: "none", layout: noneLayout, entries: [] });
    const layout = device.createBindGroupLayout({
      label: "beyond",
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
        { binding: 1, visibility: VERTEX, buffer: storage },
        { binding: 2, visibility: VERTEX | FRAGMENT, texture: {} },
        { binding: 3, visibility: VERTEX, texture: { viewDimension: "2d-array" } },
        { binding: 4, visibility: FRAGMENT, buffer: storage },
        { binding: 5, visibility: FRAGMENT, texture: {} },
      ],
    });
    const painted =
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      functionOf(shadeShader, "weathered") +
      landShader +
      drawShader;
    const { common } = ctx;
    const prepassModule = device.createShaderModule({
      label: "beyond prepass",
      code: common + painted + passShader,
    });
    const litModule = device.createShaderModule({
      label: "beyond",
      code: common + painted + brdfShader + probeLookup + mirrorLookup + opaqueShader,
    });
    const pipeline = (
      label: string,
      module: GPUShaderModule,
      group2: GPUBindGroupLayout,
      targets: GPUTextureFormat[],
      depthCompare: GPUCompareFunction,
      entries: { vs: string; fs: string },
      capture = false,
    ): GPURenderPipeline =>
      device.createRenderPipeline({
        label,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [ctx.globalsLayout, layout, group2, scene.materialLayout],
        }),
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
    const bakeModule = device.createShaderModule({
      label: "beyond bake",
      code: landShader + bakeShader,
    });
    const bake = (fs: string, format: GPUTextureFormat): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `beyond ${fs}`,
        layout: "auto",
        vertex: { module: bakeModule, entryPoint: "vs_bake" },
        fragment: { module: bakeModule, entryPoint: fs, targets: [{ format }] },
      });
    const main = { vs: "vs", fs: "fs" };
    const indexData = sectorIndices();
    const indices = device.createBuffer({
      label: "beyond indices",
      size: indexData.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(indices, 0, indexData);
    return {
      none,
      layout,
      indices,
      indexCount: indexData.length,
      prepass: pipeline(
        "beyond prepass",
        prepassModule,
        noneLayout,
        ["rgba16float", "rg16float"],
        "greater",
        { vs: "vs_prepass", fs: "fs_prepass" },
      ),
      opaque: pipeline("beyond", litModule, scene.screenLayout, ["rgba16float"], "equal", main),
      capture: pipeline(
        "beyond capture",
        litModule,
        scene.screenLayout,
        ["rgba16float"],
        "greater",
        main,
        true,
      ),
      height: bake("fs_height", "r32float"),
      real: bake("fs_real", "r32float"),
      shape: bake("fs_shape", MAP_FORMAT),
      mip: bake("fs_mip", MAP_FORMAT),
    };
  }

  const filled = (label: string, data: Float32Array | Uint32Array, usage: number): GPUBuffer => {
    const out = device.createBuffer({
      label: `beyond ${label}`,
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(out, 0, data as Float32Array<ArrayBuffer>);
    return out;
  };

  /** The heights of a `BeyondMap`, every so many columns. */
  function heightMap({ columns, rows, heights }: BeyondMap, width: number): GPUTexture {
    const texture = device.createTexture({
      label: "beyond given heights",
      format: "r32float",
      size: [width, rows],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    const step = columns / width;
    const data = step === 1 ? heights : new Float32Array(width * rows);
    if (step !== 1) for (let i = 0; i < data.length; i++) data[i] = heights[i * step]!;
    device.queue.writeTexture({ texture }, data, { bytesPerRow: width * 4 }, [width, rows]);
    return texture;
  }

  /** Its cover with mips; without a map one empty texel. */
  function coverMap(map: BeyondMap | undefined, width: number): GPUTexture {
    if (map && (map.columns !== MAP_WIDTH || map.rows !== MAP_HEIGHT))
      throw new RangeError(`a map of the land beyond has ${MAP_WIDTH} x ${MAP_HEIGHT} places`);
    let level = map
      ? { width: map.columns, height: map.rows, data: map.cover }
      : { width: 1, height: 1, data: new Uint8Array(4) };
    if (map && width < map.columns) level = halved(level);
    const texture = device.createTexture({
      label: "beyond cover",
      format: "rgba8unorm",
      size: [level.width, level.height],
      mipLevelCount: Math.floor(Math.log2(level.width)) + 1,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    for (let mipLevel = 0; mipLevel < texture.mipLevelCount; mipLevel++) {
      if (mipLevel) level = halved(level);
      device.queue.writeTexture(
        { texture, mipLevel },
        level.data,
        { bytesPerRow: level.width * 4 },
        [level.width, level.height],
      );
    }
    return texture;
  }

  function create(terrain: Terrain) {
    const { side, spacing, min } = terrain;
    // Under water a coast goes on as sea.
    const heights = terrain.streets?.natural?.beds ?? terrain.heights;
    const { reach, peaks, layers, snow, map: real } = terrain.beyond!;
    const half = ((side - 1) * spacing) / 2;
    if (peaks.length < 1) throw new RangeError("beyond needs a peak");
    if (reach <= half * Math.SQRT2) throw new RangeError("beyond must reach past the terrain");
    shared ??= createShared();
    const s = shared;
    const info = new Float32Array(INFO_FLOATS);
    const words = new Uint32Array(info.buffer);
    const centre = [min[0] + half, min[1] + half] as const;
    info.set([centre[0], centre[1], half, reach]);
    const material = (layer: number) => terrain.layers[layer]!;
    words.set([layers.low, layers.steep, layers.high, layers.wood].map(material), 4);
    info.set([snow, spacing], 8);
    words[10] = side - 1;
    info[11] = real ? 2 : terrain.streets?.natural ? 1 : 0;
    info.set(resamplePeaks(peaks, PEAKS), 12);
    const uniforms = filled("info", info, GPUBufferUsage.UNIFORM);
    const border = filled("border", borderLoop(heights, side, spacing), GPUBufferUsage.STORAGE);

    let highest = Math.max(...peaks) * 1.15;
    for (const h of heights) highest = Math.max(highest, h);
    for (const h of real?.heights ?? []) highest = Math.max(highest, h);
    const corners = sectorCorners(centre, half, reach, SEA_BED, highest);

    const texture = (label: string, format: GPUTextureFormat, mips: number): GPUTexture =>
      device.createTexture({
        label: `beyond ${label}`,
        format,
        size: [mapWidth, MAP_HEIGHT],
        mipLevelCount: mips,
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
      });
    const mips = Math.floor(Math.log2(mapWidth)) + 1;
    const cover = coverMap(real, mapWidth);
    const coverView = cover.createView();
    const raw = texture("heights", "r32float", 1);
    const map = texture("map", MAP_FORMAT, mips);
    const mapView = map.createView();
    const level = (mip: number): GPUTextureView =>
      map.createView({ baseMipLevel: mip, mipLevelCount: 1 });

    const planes = new Float32Array(24);
    const inView = new Uint32Array(SECTORS);
    const sent = new Uint32Array(SECTORS);
    let count = 0;
    const list = filled("sectors", sent, GPUBufferUsage.STORAGE);
    const every = filled(
      "all sectors",
      Uint32Array.from({ length: SECTORS }, (_, i) => i),
      GPUBufferUsage.STORAGE,
    );

    const draw = (pass: GPURenderPassEncoder, instances: number): void => {
      pass.setIndexBuffer(s.indices, "uint16");
      pass.drawIndexed(s.indexCount, instances);
      stats.drawCalls++;
    };

    return {
      /** Once, on its own: the raw heights are only for this and are given back with it. */
      bake(): void {
        const encoder = device.createCommandEncoder({ label: "beyond bake" });
        const run = (
          target: GPUTextureView,
          pipeline: GPURenderPipeline,
          resources: [number, GPUBindingResource][],
        ): void => {
          const pass = encoder.beginRenderPass({
            label: "beyond bake",
            colorAttachments: [{ view: target, loadOp: "clear", storeOp: "store" }],
          });
          pass.setPipeline(pipeline);
          pass.setBindGroup(
            0,
            device.createBindGroup({
              label: "beyond bake",
              layout: pipeline.getBindGroupLayout(0),
              entries: resources.map(([binding, resource]) => ({ binding, resource })),
            }),
          );
          pass.draw(3);
          pass.end();
        };
        const rawView = raw.createView();
        const given = real && heightMap(real, mapWidth);
        run(rawView, given ? s.real : s.height, [
          [0, { buffer: uniforms }],
          [1, { buffer: border }],
          ...(given ? [[3, given.createView()] as [number, GPUBindingResource]] : []),
        ]);
        run(level(0), s.shape, [
          [0, { buffer: uniforms }],
          [2, rawView],
        ]);
        for (let mip = 1; mip < mips; mip++) run(level(mip), s.mip, [[2, level(mip - 1)]]);
        device.queue.submit([encoder.finish()]);
        raw.destroy();
        given?.destroy();
      },
      cull(viewProj: Float32Array): void {
        frustumPlanes(planes, 0, viewProj);
        const next = visibleSectors(inView, planes, corners);
        let changed = next !== count;
        for (let i = 0; i < next && !changed; i++) changed = inView[i] !== sent[i];
        if (!changed) return;
        count = next;
        sent.set(inView);
        device.queue.writeBuffer(list, 0, sent);
      },
      /** Group 1, with the sectors in view or all of them. */
      group(all: boolean, near: GPUTextureView): GPUBindGroup {
        return device.createBindGroup({
          label: "beyond",
          layout: s.layout,
          entries: [
            { binding: 0, resource: { buffer: uniforms } },
            { binding: 1, resource: { buffer: all ? every : list } },
            { binding: 2, resource: mapView },
            { binding: 3, resource: near },
            { binding: 4, resource: { buffer: scene.geometry.materials } },
            { binding: 5, resource: coverView },
          ],
        });
      },
      draw: (pass: GPURenderPassEncoder) => draw(pass, count),
      drawAll: (pass: GPURenderPassEncoder) => draw(pass, SECTORS),
      destroy(): void {
        map.destroy();
        cover.destroy();
        for (const b of [uniforms, border, list, every]) b.destroy();
      },
    };
  }

  // The groups, made again when the materials' buffer is replaced.
  let builtFor = -1;
  let seen: GPUBindGroup | undefined;
  let whole: GPUBindGroup | undefined;
  let baked = false;

  const refresh = (): void => {
    if (!made || builtFor === scene.geometry.version) return;
    builtFor = scene.geometry.version;
    const near = ground()!.map;
    seen = made.group(false, near);
    whole = made.group(true, near);
  };
  const prepass = (pass: GPURenderPassEncoder): void => {
    if (!made) return;
    pass.setPipeline(shared!.prepass);
    pass.setBindGroup(1, seen!);
    pass.setBindGroup(2, shared!.none);
    pass.setBindGroup(3, scene.materialGroup);
    made.draw(pass);
  };

  const drawer: Drawer = {
    get version() {
      return version;
    },
    cull(frame, view) {
      if (!made) return;
      refresh();
      if (!baked) {
        baked = true;
        made.bake();
      }
      made.cull(view.viewProj);
    },
    prepassLate: prepass,
    opaque(pass) {
      if (!made) return;
      pass.setPipeline(shared!.opaque);
      pass.setBindGroup(1, seen!);
      pass.setBindGroup(3, scene.materialGroup);
      made.draw(pass);
    },
    face: {
      cull() {},
      draw(pass) {
        if (!made) return;
        refresh();
        pass.setPipeline(shared!.capture);
        pass.setBindGroup(1, whole!);
        pass.setBindGroup(3, scene.materialGroup);
        made.drawAll(pass);
      },
    },
  };

  return {
    /** After the terrain's. */
    set(terrain: Terrain | null): void {
      made?.destroy();
      made = terrain?.beyond ? create(terrain) : undefined;
      if (made && !scene.drawers.includes(drawer)) scene.drawers.push(drawer);
      builtFor = -1;
      baked = false;
      version++;
    },
    destroy(): void {
      made?.destroy();
      shared?.indices.destroy();
    },
  };
}
