/** The walls of the city's shores, down into the water, pulled up from the map's pieces by the GPU (quays.wgsl). */
import { type EngineContext, type Stats, type StreetTileDesc, type Terrain } from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import { inside } from "./boxes";
import landShader from "./land.wgsl?raw";
import quayShader from "./quays.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./cut";
import { type Ground } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";

const PIECE_WORDS = 3;
/** A wall and its coping, see quays.wgsl. */
const VERTICES = 2 * 6;
/** For each of a quad's six vertices: at the end of the piece, and at the far edge across. Front faces the water. */
export const CORNERS = { along: 0x34, across: 0x16 } as const;

/** min xyz, max xyz of all that a tile's shores draw. */
export function quayBox(desc: StreetTileDesc, terrain: Terrain | null): number[] {
  const { shores, origin } = desc;
  const box = [Infinity, -1.5, Infinity, -Infinity, -Infinity, -Infinity];
  for (let at = 0; at < shores.length; at += PIECE_WORDS) {
    for (let end = 0; end < 2; end++) {
      const word = shores[at + end]!;
      const x = origin[0] + ((word << 16) >> 16) / 8;
      const z = origin[1] + (word >> 16) / 8;
      let height = 1;
      if (terrain) {
        const { side, spacing, min, heights } = terrain;
        const i = Math.min(Math.max(Math.round((x - min[0]) / spacing), 0), side - 1);
        const j = Math.min(Math.max(Math.round((z - min[1]) / spacing), 0), side - 1);
        height = Math.max(heights[j * side + i]!, 1);
      }
      box[0] = Math.min(box[0]!, x);
      box[2] = Math.min(box[2]!, z);
      box[3] = Math.max(box[3]!, x);
      box[4] = Math.max(box[4]!, height);
      box[5] = Math.max(box[5]!, z);
    }
  }
  // Beaches reach out; the coping's lip.
  const margin = [-10, 0, -10, 10, 0.12, 10];
  return box.map((v, i) => v + margin[i]!);
}

interface Entry {
  count: number;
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
    label: `quay ${label}`,
    size: data.byteLength,
    usage: usage | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, data);
  return buffer;
};

export function createQuays(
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
      label: "quay tile",
      entries: [
        { binding: 0, visibility: VERTEX, buffer: {} },
        { binding: 1, visibility: VERTEX, buffer: { type: "read-only-storage" } },
        { binding: 2, visibility: VERTEX, buffer: {} },
        { binding: 3, visibility: VERTEX, texture: { sampleType: "unfilterable-float" } },
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const main =
      ctx.common +
      `const ALONG = ${CORNERS.along}u;\nconst ACROSS = ${CORNERS.across}u;\n` +
      landShader +
      quayShader +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface");
    const prepassModule = device.createShaderModule({
      label: "quay prepass",
      code: main + groundPasses.slice(groundPasses.indexOf("struct Prepass")),
    });
    const lit = opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "");
    const opaqueModule = device.createShaderModule({
      label: "quays",
      code: main + brdfShader + probeLookup + mirrorLookup + lit,
    });
    const pipeline = (
      module: GPUShaderModule,
      fs: string,
      group: GPUBindGroupLayout,
      targets: GPUTextureFormat[],
      write: boolean,
    ): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `quays ${fs}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [ctx.globalsLayout, tileLayout, group, scene.materialLayout],
        }),
        vertex: { module, entryPoint: "vs_quay" },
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
      prepass: pipeline(
        prepassModule,
        "fs_prepass",
        noneLayout,
        ["rgba16float", "rg16float"],
        true,
      ),
      opaque: pipeline(opaqueModule, "fs", scene.screenLayout, ["rgba16float"], false),
    };
  }

  const bind = (buffers: GPUBuffer[], land: Ground): GPUBindGroup =>
    device.createBindGroup({
      label: "quay tile",
      layout: made!.tileLayout,
      entries: [
        { binding: 0, resource: { buffer: buffers[0]! } },
        { binding: 1, resource: { buffer: buffers[1]! } },
        { binding: 2, resource: { buffer: land.info } },
        { binding: 3, resource: land.heights },
      ],
    });

  const planes = new Float32Array(24);
  const draw = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline): void => {
    pass.setPipeline(pipeline);
    for (const entry of tiles) {
      if (!inside(planes, entry.box)) continue;
      pass.setBindGroup(1, entry.group);
      pass.draw(VERTICES, entry.count);
      stats.drawCalls++;
    }
  };

  const drawer: Drawer = {
    get version() {
      return version;
    },
    cull(_frame, view) {
      frustumPlanes(planes, 0, view.viewProj);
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
      if (made) draw(pass, made.prepass);
    },
    opaque(pass) {
      if (made) draw(pass, made.opaque);
    },
  };

  return {
    add(desc: StreetTileDesc): { remove(): void } {
      // Inland tiles have none, and a buffer cannot be empty.
      if (!desc.shores.length) return { remove() {} };
      const land = ground();
      if (!land) throw new Error("quays need a terrain");
      if (!made) scene.drawers.push(drawer);
      made ??= create();
      const buffers = [
        upload(device, "tile", GPUBufferUsage.UNIFORM, new Float32Array([...desc.origin, 0, 0])),
        upload(device, "pieces", GPUBufferUsage.STORAGE, desc.shores),
      ];
      const entry: Entry = {
        count: desc.shores.length / PIECE_WORDS,
        box: quayBox(desc, land.terrain),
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
      tiles.length = 0;
    },
  };
}
