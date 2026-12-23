/** Buildings by the hundred thousand: blocks of outlines, pulled up by the GPU (city.wgsl). */
import { type CityBlock, type CityBlockDesc, type EngineContext, type Stats } from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { frustumPlanes } from "../renderer/cull";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import cityShader from "./city.wgsl?raw";
import passShader from "./city_passes.wgsl?raw";
import shadeShader from "./city_shade.wgsl?raw";
import sunShader from "./city_sun.wgsl?raw";
import { type Scene } from "./scene";
import { before, structOf } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";

const WALL_WORDS = 3;
const CORNER_WORDS = 2;

interface Entry extends CityBlock {
  walls: number;
  corners: number;
  /** min xyz, max xyz */
  box: readonly number[];
  buffers: GPUBuffer[];
  group: GPUBindGroup;
}

/** Whether a box reaches into the half spaces of `frustumPlanes`. */
export function inside(planes: Float32Array, box: readonly number[]): boolean {
  for (let p = 0; p < 24; p += 4) {
    let far = planes[p + 3]!;
    for (let c = 0; c < 3; c++) {
      const n = planes[p + c]!;
      far += n * (n > 0 ? box[c + 3]! : box[c]!);
    }
    if (far < 0) return false;
  }
  return true;
}

/** Whether a box touches the square of a sun's view, by its first two rows. */
export function shades(rows: ArrayLike<number>, box: readonly number[]): boolean {
  for (let row = 0; row < 8; row += 4) {
    let low = rows[row + 3]!;
    let high = low;
    for (let c = 0; c < 3; c++) {
      const a = rows[row + c]! * box[c]!;
      const b = rows[row + c]! * box[c + 3]!;
      low += Math.min(a, b);
      high += Math.max(a, b);
    }
    if (low > 1 || high < -1) return false;
  }
  return true;
}

export function createCity(ctx: EngineContext, scene: Scene, stats: Stats) {
  const { device } = ctx;
  const blocks: Entry[] = [];
  let made: ReturnType<typeof create> | undefined;
  let version = 0;
  let triangles = 0;

  function create() {
    const { VERTEX } = GPUShaderStage;
    const buffer: GPUBufferBindingLayout = { type: "read-only-storage" };
    const blockLayout = device.createBindGroupLayout({
      label: "city block",
      entries: [
        { binding: 0, visibility: VERTEX, buffer: {} },
        ...[1, 2, 3].map((binding) => ({ binding, visibility: VERTEX, buffer })),
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const viewLayout = device.createBindGroupLayout({
      label: "city sun view",
      entries: [{ binding: 0, visibility: VERTEX, buffer: {} }],
    });
    const painted =
      structOf(vertexShader, "MaterialData") + before(surfaceShader, "surface") + shadeShader;
    const main = ctx.common + cityShader + painted;
    const fragment = groundPasses.slice(groundPasses.indexOf("struct Prepass"));
    const prepassModule = device.createShaderModule({
      label: "city prepass",
      code: main + passShader + fragment,
    });
    const lit = opaqueShader.replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "");
    const opaqueModule = device.createShaderModule({
      label: "city",
      code: main + brdfShader + probeLookup + mirrorLookup + lit + passShader,
    });
    const sunModule = device.createShaderModule({
      label: "city sun",
      code: cityShader + sunShader,
    });
    const pipeline = (
      module: GPUShaderModule,
      entryPoint: string,
      fs: string,
      group: GPUBindGroupLayout,
      targets: GPUTextureFormat[],
      write: boolean,
    ): GPURenderPipeline =>
      device.createRenderPipeline({
        label: `city ${entryPoint}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [ctx.globalsLayout, blockLayout, group, scene.materialLayout],
        }),
        vertex: { module, entryPoint },
        fragment: { module, entryPoint: fs, targets: targets.map((format) => ({ format })) },
        primitive: { cullMode: "back" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: write,
          depthCompare: write ? "greater" : "equal",
        },
      });
    const pre = (entry: string) =>
      pipeline(prepassModule, entry, "fs_prepass", noneLayout, ["rgba16float", "rg16float"], true);
    const shaded = (entry: string) =>
      pipeline(opaqueModule, entry, "fs", scene.screenLayout, ["rgba16float"], false);
    const sun = (entryPoint: string) =>
      device.createRenderPipeline({
        label: `city sun ${entryPoint}`,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [noneLayout, blockLayout, viewLayout],
        }),
        vertex: { module: sunModule, entryPoint },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth16unorm",
          depthWriteEnabled: true,
          depthCompare: "greater",
          depthBias: -1,
          depthBiasSlopeScale: -1.5,
        },
      });
    return {
      blockLayout,
      prepass: [pre("vs_wall"), pre("vs_roof")] as const,
      opaque: [shaded("vs_wall"), shaded("vs_roof")] as const,
      sun: [sun("vs_wall"), sun("vs_roof")] as const,
      viewLayout,
      views: [] as { buffer: GPUBuffer; group: GPUBindGroup; rows: Float32Array<ArrayBuffer> }[],
    };
  }

  const planes = new Float32Array(24);
  const draw = (
    pass: GPURenderPassEncoder,
    pipelines: readonly [GPURenderPipeline, GPURenderPipeline],
    wanted: (entry: Entry) => boolean,
  ): number => {
    let drawn = 0;
    for (let kind = 0; kind < 2; kind++) {
      pass.setPipeline(pipelines[kind]!);
      for (const entry of blocks) {
        const count = kind === 0 ? entry.walls : entry.corners;
        if (count === 0 || !entry.visible || !wanted(entry)) continue;
        pass.setBindGroup(1, entry.group);
        if (kind === 0) pass.draw(6, count);
        else pass.draw(count);
        stats.drawCalls++;
        drawn += kind === 0 ? count * 2 : count / 3;
      }
    }
    return drawn;
  };
  const seen = (entry: Entry): boolean => inside(planes, entry.box);
  let rows: Float32Array<ArrayBuffer>;
  const shading = (entry: Entry): boolean => shades(rows, entry.box);

  const drawer: Drawer = {
    get version() {
      return version;
    },
    get triangles() {
      return triangles;
    },
    cull(_frame, view) {
      frustumPlanes(planes, 0, view.viewProj);
    },
    prepass(pass) {
      if (made) triangles = draw(pass, made.prepass, seen);
    },
    opaque(pass) {
      if (made) draw(pass, made.opaque, seen);
    },
    sun: {
      cull(_encoder, view, matrix) {
        if (!made) return;
        let own = made.views[view];
        if (!own) {
          const buffer = device.createBuffer({
            label: "city sun view",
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
        draw(pass, made.sun, shading);
      },
    },
  };

  return {
    add(desc: CityBlockDesc): CityBlock {
      if (!made) scene.drawers.push(drawer);
      made ??= create();
      const upload = (
        label: string,
        usage: number,
        data: GPUAllowSharedBufferSource,
      ): GPUBuffer => {
        const buffer = device.createBuffer({
          label: `city ${label}`,
          size: Math.max(data.byteLength, 16),
          usage: usage | GPUBufferUsage.COPY_DST,
        });
        device.queue.writeBuffer(buffer, 0, data);
        return buffer;
      };
      const { STORAGE, UNIFORM } = GPUBufferUsage;
      const buffers = [
        upload("block", UNIFORM, new Float32Array([...desc.origin, 0, 0])),
        upload("buildings", STORAGE, desc.buildings),
        upload("walls", STORAGE, desc.walls),
        upload("corners", STORAGE, desc.corners),
      ];
      const entry: Entry = {
        visible: true,
        walls: desc.walls.length / WALL_WORDS,
        corners: desc.corners.length / CORNER_WORDS,
        box: [...desc.min, ...desc.max],
        buffers,
        group: device.createBindGroup({
          label: "city block",
          layout: made.blockLayout,
          entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
        }),
        remove() {
          const at = blocks.indexOf(entry);
          if (at < 0) return;
          blocks.splice(at, 1);
          for (const b of buffers) b.destroy();
          version++;
        },
      };
      blocks.push(entry);
      version++;
      return entry;
    },
    destroy(): void {
      for (const { buffers } of blocks) for (const b of buffers) b.destroy();
      for (const { buffer } of made?.views ?? []) buffer.destroy();
      blocks.length = 0;
    },
  };
}
