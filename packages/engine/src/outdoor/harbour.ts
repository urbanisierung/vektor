/**
 * Rivers and bay of a city: one sheet at height 0, drawn inside the scene's passes as the ground is, so that the screen's
 * reflections, the sun, lamps and haze work on it. The streets' pages say where land is not (streets.wgsl leaves a hole).
 */
import {
  type EngineContext,
  type Stats,
  type StreetTileDesc,
  STREET_TOPS,
  type Tier,
} from "../api";
import brdfShader from "../renderer/brdf.wgsl?raw";
import { type Drawer } from "../renderer/drawer";
import mirrorLookup from "../renderer/mirror_lookup.wgsl?raw";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { probeLookup } from "../renderer/probes";
import surfaceShader from "../renderer/surface.wgsl?raw";
import vertexShader from "../renderer/vertex.wgsl?raw";
import harbourShader from "./harbour.wgsl?raw";
import shadeShader from "./harbour_shade.wgsl?raw";
import { type Scene } from "./scene";
import { type createStreets } from "./streets";
import pagesShader from "./streets_pages.wgsl?raw";
import { before, structOf } from "./terrain";
import groundPasses from "./terrain_passes.wgsl?raw";
import { paintWaves } from "./water";

/** Rings and spokes of the sheet, and steps through the skyline for what it mirrors. */
const TIERS: Record<Tier, readonly [number, number, number]> = {
  phone: [56, 72, 7],
  low: [56, 72, 7],
  medium: [72, 96, 10],
  high: [88, 128, 12],
  ultra: [104, 160, 14],
};
/** Metres a sample of the whole map's roofs. */
const SAMPLE = 16;
const MIPS = Math.log2(STREET_TOPS) + 1;

/** The next smaller picture of the mean of four, into `out`. */
export function halve(from: Uint8Array, side: number, out: Uint8Array): void {
  for (let j = 0; j < side / 2; j++) {
    for (let i = 0; i < side / 2; i++) {
      const at = 2 * j * side + 2 * i;
      out[(j * side) / 2 + i] =
        (from[at]! + from[at + 1]! + from[at + side]! + from[at + side + 1]! + 2) >> 2;
    }
  }
}

export function createHarbour(
  ctx: EngineContext,
  scene: Scene,
  stats: Stats,
  streets: ReturnType<typeof createStreets>,
) {
  const { device } = ctx;
  const [rings, spokes, steps] = TIERS[ctx.quality.tier];
  const vertices = rings * spokes * 6;
  let made: ReturnType<typeof create> | undefined;
  const data = new Float32Array(8);
  const words = new Uint32Array(data.buffer);

  function create(half: number) {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const { TEXTURE_BINDING, COPY_DST } = GPUTextureUsage;
    const layout = device.createBindGroupLayout({
      label: "harbour",
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
        { binding: 1, visibility: FRAGMENT, texture: {} },
        { binding: 2, visibility: FRAGMENT, sampler: {} },
        { binding: 3, visibility: FRAGMENT, texture: {} },
      ],
    });
    const noneLayout = device.createBindGroupLayout({ label: "none", entries: [] });
    const main =
      ctx.common +
      harbourShader +
      structOf(vertexShader, "MaterialData") +
      before(surfaceShader, "surface") +
      pagesShader;
    const shade = shadeShader.slice(0, shadeShader.indexOf("// What the water mirrors where"));
    const fragment = groundPasses.slice(groundPasses.indexOf("struct Prepass"));
    const prepassModule = device.createShaderModule({
      label: "harbour prepass",
      code: main + shade.replace(/override SKYLINE_STEPS.*\n/, "") + fragment,
    });
    const lit = opaqueShader
      .replace(/@vertex\s+fn vs\([\s\S]*?\n}\n/, "")
      .replace("around = environment_radiance(", "around = skyline(");
    const opaqueModule = device.createShaderModule({
      label: "harbour",
      code: main + brdfShader + probeLookup + mirrorLookup + shadeShader + lit,
    });
    const pipeline = (write: boolean): GPURenderPipeline =>
      device.createRenderPipeline({
        label: write ? "harbour prepass" : "harbour",
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            ctx.globalsLayout,
            layout,
            write ? noneLayout : scene.screenLayout,
            streets.paint.layout,
          ],
        }),
        vertex: {
          module: write ? prepassModule : opaqueModule,
          entryPoint: write ? "vs_water_prepass" : "vs_water",
        },
        fragment: write
          ? {
              module: prepassModule,
              entryPoint: "fs_prepass",
              targets: [{ format: "rgba16float" }, { format: "rg16float" }],
            }
          : {
              module: opaqueModule,
              entryPoint: "fs",
              constants: { SKYLINE_STEPS: steps },
              targets: [{ format: "rgba16float" }],
            },
        primitive: { cullMode: "none" },
        depthStencil: {
          format: "depth32float",
          depthWriteEnabled: write,
          depthCompare: write ? "greater" : "equal",
        },
      });
    const info = device.createBuffer({
      label: "harbour",
      size: data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const waves = paintWaves(device);
    const roofs = device.createTexture({
      label: "skyline",
      format: "r8unorm",
      size: [(2 * half) / SAMPLE, (2 * half) / SAMPLE],
      mipLevelCount: MIPS,
      usage: TEXTURE_BINDING | COPY_DST,
    });
    return {
      half,
      info,
      waves,
      roofs,
      prepass: pipeline(true),
      opaque: pipeline(false),
      group: device.createBindGroup({
        label: "harbour",
        layout,
        entries: [
          { binding: 0, resource: { buffer: info } },
          { binding: 1, resource: waves.createView() },
          {
            binding: 2,
            resource: device.createSampler({
              addressModeU: "repeat",
              addressModeV: "repeat",
              magFilter: "linear",
              minFilter: "linear",
              mipmapFilter: "linear",
              maxAnisotropy: 8,
            }),
          },
          { binding: 3, resource: roofs.createView() },
        ],
      }),
    };
  }

  const draw = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline): void => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(1, made!.group);
    pass.setBindGroup(3, streets.paint.group());
    pass.draw(vertices);
    pass.setBindGroup(3, scene.materialGroup);
    stats.drawCalls++;
  };
  const drawer: Drawer = {
    triangles: vertices / 3,
    cull(_frame, view) {
      if (!made) return;
      data.set(ctx.environment.wind);
      words[2] = rings;
      words[3] = spokes;
      // From high above no single wave is seen: the rings may begin further out.
      data[4] = Math.max(1.2, view.eye[1]! * 0.05);
      device.queue.writeBuffer(made.info, 0, data);
    },
    prepass(pass) {
      if (made) draw(pass, made.prepass);
    },
    opaque(pass) {
      if (made) draw(pass, made.opaque);
    },
  };

  const destroy = (): void => {
    for (const it of [made?.info, made?.waves, made?.roofs]) it?.destroy();
    made = undefined;
  };

  const mips = Array.from({ length: MIPS }, (_, i) => new Uint8Array((STREET_TOPS >> i) ** 2));
  return {
    /** With a city's ground of `half` metres, and gone with null. */
    set(half: number | null): void {
      const at = scene.drawers.indexOf(drawer);
      if (half !== null) {
        if (made && made.half !== half) destroy();
        made ??= create(half);
        if (at < 0) scene.drawers.push(drawer);
      } else if (at >= 0) scene.drawers.splice(at, 1);
    },
    /** The roofs of one tile, for the reflections. */
    add({ origin, size, tops }: StreetTileDesc): void {
      if (!made) return;
      mips[0]!.set(tops);
      // Small tiles have finer tops than the map: their first pictures are not written.
      const skip = Math.log2((SAMPLE * STREET_TOPS) / size);
      for (let mip = 0; mip < MIPS; mip++) {
        const side = STREET_TOPS >> mip;
        if (mip > 0) halve(mips[mip - 1]!, side * 2, mips[mip]!);
        const mipLevel = mip - skip;
        if (mipLevel < 0) continue;
        const scale = SAMPLE << mipLevel;
        device.queue.writeTexture(
          {
            texture: made.roofs,
            mipLevel,
            origin: [(origin[0] + made.half) / scale, (origin[1] + made.half) / scale],
          },
          mips[mip]!,
          { bytesPerRow: side },
          [side, side],
        );
      }
    },
    destroy,
  };
}
