/** Bridges, ramps and elevated railways, pulled up from the map's pieces by the GPU (decks.wgsl). */
import {
  type EngineContext,
  type Stats,
  StreetFlag,
  type StreetTileDesc,
  type Terrain,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import { inside, shades } from "./boxes";
import deckShader from "./decks.wgsl?raw";
import shadeShader from "./decks_shade.wgsl?raw";
import landShader from "./land.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./cut";
import { type Ground } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";

const PIECE_WORDS = 6;
const RAISED = StreetFlag.raised << 16;
/** Nine boxes, see decks.wgsl. */
const VERTICES = 9 * 36;
/** Two boxes, and metres from the camera to which their 13 cm can be told from paint. */
const KERB_VERTICES = 2 * 36;
const KERBS_SEEN = 260;

/** min xyz, max xyz of all that a tile's pieces draw, but for what reaches down to the ground between their ends. */
export function deckBox(
  { origin }: StreetTileDesc,
  decks: Uint32Array,
  terrain: Terrain | null,
): number[] {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const grow = (x: number, low: number, high: number, z: number): void => {
    box[0] = Math.min(box[0]!, x);
    box[1] = Math.min(box[1]!, low);
    box[2] = Math.min(box[2]!, z);
    box[3] = Math.max(box[3]!, x);
    box[4] = Math.max(box[4]!, high);
    box[5] = Math.max(box[5]!, z);
  };
  for (let at = 0; at < decks.length; at += PIECE_WORDS) {
    for (let end = 0; end < 2; end++) {
      const word = decks[at + end]!;
      const x = origin[0] + ((word << 16) >> 16) / 8;
      const z = origin[1] + (word >> 16) / 8;
      // Raised pavements lie on the ground.
      const raised = decks[at + 4]! & RAISED;
      const level = raised ? 0 : (((decks[at + 5]! >>> (16 * end)) << 16) >> 16) / 10;
      let low = level;
      let high = level;
      if (terrain) {
        const { side, spacing, min, heights } = terrain;
        const i = Math.min(Math.max(Math.round((x - min[0]) / spacing), 0), side - 1);
        const j = Math.min(Math.max(Math.round((z - min[1]) / spacing), 0), side - 1);
        low = heights[j * side + i]!;
        high = Math.max(low, level);
      }
      grow(x, low, high, z);
    }
  }
  // Widths and supports, below, parapets.
  const margin = [-15, -5, -15, 15, 3, 15];
  return box.map((v, i) => v + margin[i]!);
}

interface Entry {
  count: number;
  kerbs: boolean;
  box: readonly number[];
  buffers: GPUBuffer[];
  heights: GPUTextureView;
  group: GPUBindGroup;
}

const upload = (
  device: GPUDevice,
  label: string,
  usage: number,
  data: GPUAllowSharedBufferSource,
): GPUBuffer => {
  const buffer = device.createBuffer({
    label: `deck ${label}`,
    size: data.byteLength,
    usage: usage | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, data);
  return buffer;
};

export function createDecks(
  ctx: EngineContext,
  scene: Scene,
  stats: Stats,
  ground: () => Ground | null,
) {
  const { device } = ctx;
  const tiles: Entry[] = [];
  let made: ReturnType<typeof create> | undefined;
  let version = 0;

  function create() {
    const { VERTEX } = GPUShaderStage;
    const tileLayout = device.createBindGroupLayout({
      label: "deck tile",
      entries: [
        { binding: 0, visibility: VERTEX, buffer: {} },
        { binding: 1, visibility: VERTEX, buffer: { type: "read-only-storage" } },
        { binding: 2, visibility: VERTEX, buffer: {} },
        { binding: 3, visibility: VERTEX, texture: { sampleType: "unfilterable-float" } },
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const viewLayout = device.createBindGroupLayout({
      label: "deck sun view",
      entries: [{ binding: 0, visibility: VERTEX, buffer: {} }],
    });
    const vertices = landShader + deckShader;
    const main =
      ctx.common +
      vertices +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      shadeShader;
    const prepassModule = device.createShaderModule({
      label: "deck prepass",
      code: main + groundPasses.slice(groundPasses.indexOf("struct Prepass")),
    });
    const lit = opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "");
    const opaqueModule = device.createShaderModule({
      label: "decks",
      code: main + brdfShader + probeLookup + mirrorLookup + lit,
    });
    const sunModule = device.createShaderModule({ label: "deck sun", code: vertices });
    const pipeline = (
      module: GPUShaderModule,
      fs: string,
      group: GPUBindGroupLayout,
      targets: GPUTextureFormat[],
      write: boolean,
    ): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `decks ${fs}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [ctx.globalsLayout, tileLayout, group, scene.materialLayout],
        }),
        vertex: { module, entryPoint: "vs_deck" },
        fragment: { module, entryPoint: fs, targets: targets.map((format) => ({ format })) },
        primitive: { cullMode: "back" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: write,
          depthCompare: write ? "greater" : "equal",
        },
      });
    return {
      tileLayout,
      viewLayout,
      prepass: pipeline(
        prepassModule,
        "fs_prepass",
        noneLayout,
        ["rgba16float", "rg16float"],
        true,
      ),
      opaque: pipeline(opaqueModule, "fs", scene.screenLayout, ["rgba16float"], false),
      sun: device.createRenderPipeline({
        label: "deck sun",
        layout: device.createPipelineLayout({
          bindGroupLayouts: [noneLayout, tileLayout, viewLayout],
        }),
        vertex: { module: sunModule, entryPoint: "vs_sun" },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth16unorm",
          depthWriteEnabled: true,
          depthCompare: "greater",
          depthBias: -1,
          depthBiasSlopeScale: -1.5,
        },
      }),
      views: [] as { buffer: GPUBuffer; group: GPUBindGroup; rows: Float32Array<ArrayBuffer> }[],
    };
  }

  const bind = (buffers: GPUBuffer[], land: Ground): GPUBindGroup =>
    device.createBindGroup({
      label: "deck tile",
      layout: made!.tileLayout,
      entries: [
        { binding: 0, resource: { buffer: buffers[0]! } },
        { binding: 1, resource: { buffer: buffers[1]! } },
        { binding: 2, resource: { buffer: land.info } },
        { binding: 3, resource: land.heights },
      ],
    });

  const planes = new Float32Array(24);
  let rows: Float32Array<ArrayBuffer>;
  const eye = [0, 0, 0];
  const away = (box: readonly number[]): number => {
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const d = Math.max(box[i]! - eye[i]!, 0, eye[i]! - box[i + 3]!);
      sum += d * d;
    }
    return Math.sqrt(sum);
  };
  const draw = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, sun: boolean): void => {
    pass.setPipeline(pipeline);
    for (const entry of tiles) {
      if (!(sun ? shades(rows, entry.box) : inside(planes, entry.box))) continue;
      if (entry.kerbs && (sun || away(entry.box) > KERBS_SEEN)) continue;
      pass.setBindGroup(1, entry.group);
      pass.draw(entry.kerbs ? KERB_VERTICES : VERTICES, entry.count);
      stats.drawCalls++;
    }
  };

  const drawer: Drawer = {
    get version() {
      return version;
    },
    cull(_frame, view) {
      frustumPlanes(planes, 0, view.viewProj);
      for (let i = 0; i < 3; i++) eye[i] = view.eye[i]!;
      const land = ground();
      if (!land) return;
      // Another terrain since the tile came.
      for (const entry of tiles) {
        if (entry.heights === land.heights) continue;
        entry.heights = land.heights;
        entry.group = bind(entry.buffers, land);
      }
    },
    prepass(pass) {
      if (made) draw(pass, made.prepass, false);
    },
    opaque(pass) {
      if (made) draw(pass, made.opaque, false);
    },
    sun: {
      cull(_encoder, view, matrix) {
        if (!made) return;
        let own = made.views[view];
        if (!own) {
          const buffer = device.createBuffer({
            label: "deck sun view",
            size: 48,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
          });
          const group = device.createBindGroup({
            layout: made.viewLayout,
            entries: [{ binding: 0, resource: { buffer } }],
          });
          made.views[view] = own = { buffer, group, rows: new Float32Array(12) };
        }
        for (let i = 0; i < 12; i++) own.rows[i] = matrix[i]!;
        device.queue.writeBuffer(own.buffer, 0, own.rows);
      },
      draw(pass, view) {
        const own = made?.views[view];
        if (!made || !own) return;
        rows = own.rows;
        pass.setBindGroup(2, own.group);
        draw(pass, made.sun, true);
      },
    },
  };

  return {
    /** `pieces`: its bridges or its raised pavements. */
    add(desc: StreetTileDesc, pieces: Uint32Array<ArrayBuffer>): { remove(): void } {
      const land = ground();
      if (!land) throw new Error("decks need a terrain");
      if (!made) scene.drawers.push(drawer);
      made ??= create();
      const buffers = [
        upload(device, "tile", GPUBufferUsage.UNIFORM, new Float32Array([...desc.origin, 0, 0])),
        upload(device, "pieces", GPUBufferUsage.STORAGE, pieces),
      ];
      const entry: Entry = {
        count: pieces.length / PIECE_WORDS,
        kerbs: (pieces[4]! & RAISED) !== 0,
        box: deckBox(desc, pieces, land.terrain),
        buffers,
        heights: land.heights,
        group: bind(buffers, land),
      };
      tiles.push(entry);
      version++;
      return {
        remove() {
          const at = tiles.indexOf(entry);
          if (at < 0) return;
          tiles.splice(at, 1);
          for (const b of buffers) b.destroy();
          version++;
        },
      };
    },
    destroy(): void {
      for (const { buffers } of tiles) for (const b of buffers) b.destroy();
      for (const { buffer } of made?.views ?? []) buffer.destroy();
      tiles.length = 0;
    },
  };
}
